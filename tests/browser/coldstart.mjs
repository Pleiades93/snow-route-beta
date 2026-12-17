// Cold-start measurement: throttled and control boots of
// the shipped app over local HTTP, observed from outside
// (docs/COLD-START-BASELINE.md owns the protocol).
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { ensureProxyBridge } from './proxy-bridge.mjs';
import { launchCdp } from './cdp-client.mjs';

const pickerBudgetMs = null; // Fill from the measured baseline after Andrew accepts the budget.
const slow3G = { offline: false, latency: 2000, downloadThroughput: 50000, uploadThroughput: 50000 };
const profile = process.argv.includes('--profile');
const baseline = !profile && process.argv.includes('--baseline');
const waterfall = !profile && !baseline && process.argv.includes('--waterfall');
const probeSeat = !profile && !baseline && !waterfall && process.argv.includes('--probe');
const libwait = !profile && !baseline && !waterfall && !probeSeat && process.argv.includes('--libwait');
const results = { networkProfile: { name: 'slow-3g', ...slow3G }, cpuRate: 4, budgetMs: pickerBudgetMs, checks: [], exceptions: [], runs: [] };
const check = (name, passed) => results.checks.push([name, passed === true]);

const files = new Map();
for (const [path, type] of [
  ['src/sw.js', 'text/javascript'],
  ['manifest.json', 'application/json'],
  ['packs/index.json', 'application/json'],
  ['favicon.svg', 'image/svg+xml'],
  ...['icon-16.png', 'icon-32.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'].map(path => [path, 'image/png'])
]) {
  const body = readFileSync(new URL('../../' + path, import.meta.url));
  files.set('/' + path.replace(/^src\//, ''), { body, type });
}
let shell;
try {
  shell = gzipSync(readFileSync(new URL('../../index.html', import.meta.url)));
} catch {
  console.error('coldstart: index.html missing - run python3 scripts/build-pages.py first');
  process.exit(2);
}
const index = { body: shell, type: 'text/html; charset=utf-8', encoding: 'gzip' };
files.set('/', index);
files.set('/index.html', index);
const server = createServer((req, res) => {
  const file = files.get(new URL(req.url, 'http://localhost').pathname);
  if (!file) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', file.type);
  res.setHeader('Content-Length', file.body.length);
  if (file.encoding) res.setHeader('Content-Encoding', file.encoding);
  res.end(file.body);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';

// Start at the app-owned reveal and timestamp the frame after its paint.
function observePicker() {
  document.addEventListener('DOMContentLoaded', () => {
    const menu = document.getElementById('routeMenu');
    const observer = new MutationObserver(onReveal);
    observer.observe(menu, { attributes: true, attributeFilter: ['class'] });
    onReveal();
    const mapPoll = setInterval(() => {
      try {
        if (glOk && tilesOk > 0) { window.__mapReadyAt = performance.now(); clearInterval(mapPoll); }
      } catch {}
    }, 100);
    setTimeout(() => clearInterval(mapPoll), 120000);

    function onReveal() {
      if (!menu.matches('.boot.show')) return;
      observer.disconnect();
      const pane = menu.querySelector('#rmMain.on');
      const shownAt = performance.now();
      const mapReadyAtShow = glOk && tilesOk > 0;
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      void (async () => {
        await frame();
        await Promise.all([...menu.getAnimations(), ...pane.getAnimations()].map(animation => animation.finished));
        await frame();
        await frame();
        const readyAt = performance.now();
        const button = pane.querySelector('#rmChoose');
        const rect = button.getBoundingClientRect();
        const x = rect.x + rect.width / 2;
        const y = rect.y + rect.height / 2;
        if (getComputedStyle(menu).opacity === '1' && getComputedStyle(pane).opacity === '1' &&
            !button.disabled && button.contains(document.elementFromPoint(x, y))) {
          const paint = Object.fromEntries(performance.getEntriesByType('paint').map(e => [e.name, e.startTime]));
          window.__pickerAt = {
            readyAt, shownAt, mapReadyAtShow, x, y, timeOrigin: performance.timeOrigin,
            tailAt: window.__tailAt - performance.timeOrigin,
            mapAt: window.__bootAt - performance.timeOrigin,
            mapReadyAt: window.__mapReadyAt ?? null,
            firstPaint: paint['first-paint'] ?? null,
            firstContentfulPaint: paint['first-contentful-paint'] ?? null
          };
        }
      })();
    }
  }, { once: true });
}

// Waterfall mode only: keep the page's longtask entries so
// main-thread busy spans can be charged to a boot phase.
function observeWaterfall() {
  window.__longTasks = [];
  try {
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) window.__longTasks.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
}

// One request's waterfall family (docs/BOOT-WATERFALL.md).
function requestCategory(request) {
  const u = request.url;
  if (u.includes('updprobe=1')) return 'update-probe';
  if (request.type === 'Document') return 'shell-document';
  if (u.includes('maplibre-gl')) return request.type === 'Script' ? 'maplibre-js' : 'maplibre-css';
  if (u.includes('.mvt')) return 'tiles';
  if (u.includes('/sprites/')) return 'sprites';
  if (u.includes('/fonts/')) return 'glyphs';
  if (u.includes('/packs/')) return 'city-catalogue';
  if (u.includes('manifest.json') || u.includes('icon') || u.includes('favicon')) return 'icons-manifest';
  if (u.endsWith('/sw.js')) return 'service-worker';
  return 'other';
}
const categoryNeed = {
  'shell-document': 'needed-before-picker', 'maplibre-js': 'needed-before-picker',
  'maplibre-css': 'needed-before-picker', 'tiles': 'needed-before-map',
  'sprites': 'needed-before-map', 'glyphs': 'needed-before-map',
  'update-probe': 'not-needed-at-boot', 'city-catalogue': 'not-needed-at-boot',
  'icons-manifest': 'not-needed-at-boot', 'service-worker': 'not-needed-at-boot',
  'other': 'not-needed-at-boot'
};

// Phase rows and a byte account over one run's request table.
function deriveWaterfall(run) {
  const reqs = run.requests || [];
  const byCat = {};
  for (const r of reqs) {
    const cat = requestCategory(r);
    const row = byCat[cat] ||= { category: cat, need: categoryNeed[cat], requests: 0, bytes: 0, urls: [] };
    row.requests++; row.bytes += r.bytes; if (row.urls.length < 6) row.urls.push(r.url);
  }
  const byteAccount = Object.values(byCat).sort((a, b) => b.bytes - a.bytes);
  const spans = {};
  for (const cat of Object.keys(byCat)) {
    const rs = reqs.filter(r => requestCategory(r) === cat);
    spans[cat] = { startMs: Math.min(...rs.map(r => r.startMs)),
      endMs: rs.every(r => r.endMs !== undefined) ? Math.max(...rs.map(r => r.endMs)) : null };
  }
  const probeReq = reqs.find(r => requestCategory(r) === 'update-probe') || null;
  const probe = probeReq ? { startMs: probeReq.startMs, endMs: probeReq.endMs ?? null,
    durationMs: probeReq.endMs !== undefined ? probeReq.endMs - probeReq.startMs : null,
    bytes: probeReq.bytes,
    outcome: probeReq.failure === 'net::ERR_ABORTED' ? 'aborted' : probeReq.failure ? 'failed' :
      probeReq.endMs !== undefined ? 'completed' : 'in-flight' } : null;
  const s = run.splitsMs || {};
  const phase = (id, startMs, endMs, waitedOn) => ({ id, startMs: startMs ?? null, endMs: endMs ?? null,
    durationMs: (startMs != null && endMs != null) ? endMs - startMs : null, waitedOn });
  const phases = [
    phase('document', 0, s.responseEnd, 'the shell response on the profiled link'),
    phase('maplibre-css', spans['maplibre-css']?.startMs, spans['maplibre-css']?.endMs, 'the CDN; the bundle script waits behind it in parser order'),
    phase('maplibre-js', spans['maplibre-js']?.startMs, spans['maplibre-js']?.endMs, 'the CDN; the inline bundle waits behind it in parser order'),
    phase('bundle-eval', s.responseEnd, s.bootTail, 'document parse, bundle evaluation, synchronous storage reads'),
    phase('intro-tail-wait', s.bootTail, s.mapBoot, 'the splash icon animation end + 700 ms, or the 2,600 ms fallback'),
    phase('map-to-reveal', s.mapBoot, run.revealAtMs, 'map construction and first render; style, sprite, glyph and tile fetches run inside it'),
    phase('reveal-to-settled', run.revealAtMs, run.navigationToPickerMs, 'the reveal transitions and paint'),
    phase('picker-total', 0, run.navigationToPickerMs, 'the primary interval: navigation to settled picker paint'),
    phase('map-ready-branch', s.mapBoot, s.mapReady ?? run.mapReadyFinalMs, 'style load plus the first parsed tile; parallel to the picker, never gates it'),
    phase('update-probe', probe?.startMs, probe?.endMs, 'nothing: it launches from the worker block and races the boot for the link'),
    phase('catalogue-warm', spans['city-catalogue']?.startMs, spans['city-catalogue']?.endMs, 'the arm moment; the picker neither needs nor uses it'),
    phase('idb-hydration', null, null, 'unobservable from outside: no stamp exists, and a fresh profile holds no user packs')
  ];
  // Only tasks inside the picker window count: the observer keeps
  // recording through the tap proof and the map-ready wait.
  const tasks = (run.longTasks || []).filter(task => task.start < run.navigationToPickerMs);
  return { phases, byteAccount, probe,
    accountBytes: byteAccount.reduce((t, r) => t + r.bytes, 0),
    longTaskSummary: tasks.length ? { count: tasks.length,
      totalMs: tasks.reduce((t, x) => t + x.duration, 0),
      longestMs: Math.max(...tasks.map(x => x.duration)) } : null };
}

async function launch(proxyArg, fixedProfileDir) {
  let rig = null, lastErr = null;
  for (let attempt = 0; attempt < 3 && !rig; attempt++) {
    const profileDir = fixedProfileDir || fs.mkdtempSync(path.join(os.tmpdir(), 'coldstart-'));
    const args = ['--disable-gpu', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--user-data-dir=' + profileDir, '--window-size=420,900'];
    if (proxyArg) args.push('--ignore-certificate-errors', '--proxy-server=' + proxyArg);
    else args.push('--no-proxy-server');
    const network = [], exceptions = [], fetchPaused = [];
    try {
      rig = await launchCdp({
        args,
        onEvent(msg) {
          if (!msg.method) return;
          if (msg.method.startsWith('Network.')) network.push({ method: msg.method, params: msg.params });
          if (msg.method === 'Fetch.requestPaused') fetchPaused.push(msg.params);
          if (msg.method === 'Runtime.exceptionThrown' || (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error')) {
            exceptions.push({ method: msg.method, timestamp: msg.params.timestamp, text: msg.params.exceptionDetails?.exception?.description ??
              msg.params.exceptionDetails?.text ??
              msg.params.args.map(arg => arg.value ?? arg.description ?? arg.type).join(' ') });
          }
        }
      });
      rig.profileDir = profileDir;
      rig.network = network;
      rig.exceptions = exceptions;
      rig.fetchPaused = fetchPaused;
    } catch (e) { lastErr = e; if (!fixedProfileDir) { try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {} } }
  }
  if (!rig) throw lastErr || new Error('chrome launch failed');
  return rig;
}

// One CDP command wrapper for every measurement mode.
function commandFor(rig) {
  return async (method, params) => {
    const response = await rig.send(method, params, rig.S);
    if (response.error) throw new Error(method + ': ' + response.error.message);
    return response.result;
  };
}

async function measure(throttled, run, bridge) {
  const name = run.leg + ' #' + run.number;
  let rig;
  let command;
  let cutoff = Infinity;
  try {
    rig = await launch(bridge && 'http://127.0.0.1:' + bridge.port);
    command = commandFor(rig);
    await command('Network.enable');
    await command('Page.enable');
    await command('Runtime.enable');
    await command('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 2, mobile: true });
    await command('Emulation.setTouchEmulationEnabled', { enabled: true });
    if (throttled) {
      await command('Network.emulateNetworkConditions', slow3G);
      await command('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    await command('Page.addScriptToEvaluateOnNewDocument', { source: '(' + observePicker.toString() + ')()' });
    if (waterfall) await command('Page.addScriptToEvaluateOnNewDocument', { source: '(' + observeWaterfall.toString() + ')()' });
    if (profile) {
      await command('Profiler.enable');
      await command('Profiler.start');
    }
    await command('Page.navigate', { url });

    if (!await rig.poll('!!window.__pickerAt', 90000)) throw new Error('picker never reached settled paint and hit-test readiness');
    const ready = await rig.ev('window.__pickerAt');
    cutoff = ready.timeOrigin + ready.readyAt;
    run.navigationToPickerMs = ready.readyAt;
    run.mapBootToPickerMs = ready.readyAt - ready.mapAt;
    run.phasesMs = {
      navigationToBootTail: ready.tailAt,
      introToMapBoot: ready.mapAt - ready.tailAt,
      mapBootToReveal: ready.shownAt - ready.mapAt,
      revealToSettledPaint: ready.readyAt - ready.shownAt
    };
    run.splitsMs = {
      firstPaint: ready.firstPaint,
      firstContentfulPaint: ready.firstContentfulPaint,
      bootTail: ready.tailAt,
      mapBoot: ready.mapAt,
      mapReady: ready.mapReadyAt,
      reveal: ready.shownAt
    };
    run.mapReadyAtReveal = ready.mapReadyAtShow;
    run.revealAtMs = ready.shownAt;
    run.navigation = await rig.ev(`(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      return { responseStart: nav.responseStart, responseEnd: nav.responseEnd,
        encodedBodySize: nav.encodedBodySize, transferSize: nav.transferSize,
        workerStart: nav.workerStart };
    })()`);
    run.splitsMs.responseStart = run.navigation.responseStart;
    run.splitsMs.responseEnd = run.navigation.responseEnd;
    if (profile) {
      const { profile: capture } = await command('Profiler.stop');
      run.hotV8Frames = capture.nodes.filter(node => node.hitCount > 0)
        .sort((a, b) => b.hitCount - a.hitCount).slice(0, 10)
        .map(({ callFrame, hitCount }) => ({ ...callFrame, hitCount }));
    }

    const { x, y } = ready;
    if (await rig.ev("document.querySelector('#rmListPane.on') !== null")) {
      throw new Error('route list opened before the touch');
    }
    await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    run.tapOpenedRouteList = await rig.poll(
      "document.querySelector('#rmListPane.on #rmRoutes .routeRow') !== null", 5000);
    if (waterfall) {
      await rig.poll('window.__mapReadyAt != null', 10000);
      run.mapReadyFinalMs = await rig.ev('window.__mapReadyAt ?? null');
      run.longTasks = await rig.ev('window.__longTasks || []');
    }
  } catch (error) {
    run.error = String(error);
  } finally {
    if (!rig) {
      run.requests = []; run.requestCount = 0; run.encodedBytes = 0;
      run.failedRequests = 0; run.exceptions = 0; run.consoleErrors = 0;
      check(name + ' transferred cold shell and MapLibre through Chromium', false);
      check(name + ' reached picker after map boot and a real touch opened the populated route list', false);
      check(name + ' boot completed without errors', false);
      run.valid = false;
    }
    if (rig) {
      const network = rig.network, exceptions = rig.exceptions;
      rig.close();
      try { fs.rmSync(rig.profileDir, { recursive: true, force: true }); } catch {}
      const requests = new Map();
      const nav = network.find(({ method, params }) =>
        method === 'Network.requestWillBeSent' && params.type === 'Document' && params.request.url === url)?.params;
      if (nav) {
        const toWall = timestamp => (nav.wallTime + timestamp - nav.timestamp) * 1000;
        for (const { method, params } of network) {
          if (!params.timestamp || toWall(params.timestamp) > cutoff) continue;
          const id = params.requestId;
          if (method === 'Network.requestWillBeSent') {
            requests.set(id, { url: params.request.url, type: params.type, startMs: (params.timestamp - nav.timestamp) * 1000, bytes: 0 });
          }
          const request = requests.get(id);
          if (!request) continue;
          if (method === 'Network.responseReceived') {
            request.status = params.response.status;
            request.cached = Boolean(params.response.fromDiskCache || params.response.fromServiceWorker);
          }
          if (method === 'Network.dataReceived') request.bytes += params.encodedDataLength;
          if (method === 'Network.loadingFinished') {
            request.bytes = Math.max(request.bytes, params.encodedDataLength);
            request.endMs = (params.timestamp - nav.timestamp) * 1000;
          }
          if (method === 'Network.loadingFailed') {
            request.failure = params.errorText;
            request.endMs = (params.timestamp - nav.timestamp) * 1000;
          }
        }
      }
      run.requests = [...requests.values()];
      run.requestCount = run.requests.length;
      run.encodedBytes = run.requests.reduce((total, request) => total + request.bytes, 0);
      // The boot update probe aborts itself at 1.5 s by
      // design (app5's controller); its abort is not a failure.
      const probeAborted = request => request.url.includes('updprobe=1') && request.failure === 'net::ERR_ABORTED';
      run.updateProbeAborted = run.requests.some(probeAborted);
      run.failedRequests = run.requests.filter(request => !probeAborted(request) && (request.failure || request.status >= 400)).length;
      const bootErrors = exceptions.filter(error => error.timestamp <= cutoff);
      run.exceptions = bootErrors.filter(error => error.method === 'Runtime.exceptionThrown').length;
      run.consoleErrors = bootErrors.length - run.exceptions;
      results.exceptions.push(...bootErrors.map(error => name + ': ' + error.text));

      const n = run.navigation;
      const freshShell = Boolean(n && n.workerStart === 0 && n.transferSize > 0 && n.encodedBodySize === shell.length);
      const library = run.requests.filter(request =>
        request.url.startsWith('https://cdn.jsdelivr.net/npm/maplibre-gl@') &&
        request.status === 200 && !request.cached && request.bytes > 0 && request.endMs !== undefined);
      const coldLibrary = ['Script', 'Stylesheet'].every(type => library.some(request => request.type === type));
      const throttledShell = !throttled || (freshShell && n.responseEnd >= shell.length / slow3G.downloadThroughput * 1000);
      if (n) {
        run.limiterEvidence = {
          longestPhase: Object.entries(run.phasesMs).sort((a, b) => b[1] - a[1])[0][0],
          shellResponseEndMs: n.responseEnd,
          libraryResponseEndMs: coldLibrary ? Math.max(...library.map(request => request.endMs)) : null,
          tileResponsesBeforeReveal: run.requests.filter(request => request.url.includes('.mvt') &&
            request.endMs <= run.revealAtMs).length,
          revealGate: run.mapReadyAtReveal ? 'map ready by reveal' : 'reveal without map readiness'
        };
      }
      const transferred = freshShell && coldLibrary && throttledShell;
      const interacted = run.mapBootToPickerMs > 0 && run.tapOpenedRouteList === true;
      const healthy = !run.error && !run.failedRequests && !bootErrors.length;
      check(name + ' transferred cold shell and MapLibre through Chromium', transferred);
      check(name + ' reached picker after map boot and a real touch opened the populated route list', interacted);
      check(name + ' boot completed without errors', healthy);
      run.valid = transferred && interacted && healthy;
      if (waterfall) run.waterfall = deriveWaterfall(run);
      if (!baseline && !profile && pickerBudgetMs !== null) {
        check(name + ' met accepted navigation-to-picker budget (observed ' + run.navigationToPickerMs + ' ms)',
          run.valid && run.navigationToPickerMs <= pickerBudgetMs);
      }
    }
  }
}

// Probe-seat mode: warmed-profile boots read the boot update
// probe's start against the picker settle stamp.
async function measureProbe(run, throttled, proxyArg, profileDir) {
  const name = run.leg + ' #' + run.number;
  let rig = null;
  try {
    rig = await launch(proxyArg, profileDir);
    const command = commandFor(rig);
    await command('Network.enable');
    await command('Page.enable');
    await command('Runtime.enable');
    await command('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 2, mobile: true });
    await command('Emulation.setTouchEmulationEnabled', { enabled: true });
    if (throttled) {
      await command('Network.emulateNetworkConditions', slow3G);
      await command('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    await command('Page.addScriptToEvaluateOnNewDocument', { source: '(' + observePicker.toString() + ')()' });
    await command('Page.navigate', { url });
    if (!await rig.poll('!!window.__pickerAt', 90000)) throw new Error('picker never reached settled paint');
    const ready = await rig.ev('window.__pickerAt');
    run.settleMs = ready.readyAt;
    const probeStarts = () => rig.network.filter(({ method, params }) =>
      method === 'Network.requestWillBeSent' && params.request.url.includes('updprobe=1'));
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      const starts = probeStarts();
      if (starts.length) {
        const id = starts[0].params.requestId;
        const done = rig.network.some(({ method, params }) =>
          (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') && params.requestId === id);
        if (done) break;
      }
      await new Promise(r => setTimeout(r, 250));
    }
    const nav = rig.network.find(({ method, params }) =>
      method === 'Network.requestWillBeSent' && params.type === 'Document' && params.request.url === url)?.params;
    const starts = probeStarts();
    run.probeCount = starts.length;
    run.probeStartMs = starts.length && nav ? (starts[0].params.timestamp - nav.timestamp) * 1000 : null;
    if (starts.length) {
      const fin = rig.network.find(({ method, params }) =>
        (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') && params.requestId === starts[0].params.requestId);
      run.probeOutcome = fin ? (fin.method === 'Network.loadingFailed' ? fin.params.errorText : 'completed') : 'in-flight';
    }
    check(name + ' boot update probe fired exactly once', run.probeCount === 1);
    check(name + ' boot update probe started at or after picker settle',
      run.probeStartMs !== null && run.settleMs !== undefined && run.probeStartMs >= run.settleMs);
  } catch (error) {
    run.error = String(error);
    check(name + ' boot update probe fired exactly once', false);
    check(name + ' boot update probe started at or after picker settle', false);
  } finally {
    if (rig) rig.close();
  }
}

async function runProbeSeat(bridge) {
  const proxyArg = bridge && 'http://127.0.0.1:' + bridge.port;
  let warm = await launch(proxyArg);
  const profileDir = warm.profileDir;
  try {
    const command = commandFor(warm);
    await command('Page.enable');
    await command('Runtime.enable');
    await command('Page.addScriptToEvaluateOnNewDocument', { source: '(' + observePicker.toString() + ')()' });
    await command('Page.navigate', { url });
    if (!await warm.poll('!!window.__pickerAt', 90000)) throw new Error('warm-up boot never settled');
    if (!await warm.poll(`(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active && r.active.state === 'activated'); })()`, 30000)) {
      throw new Error('warm-up boot never activated the worker');
    }
    warm.close();
    warm = null;
    await new Promise(r => setTimeout(r, 500));
    for (let number = 1; number <= 3; number++) {
      for (const leg of ['slow-3g-cpu4', 'control']) {
        const run = { leg, number, mode: 'probe-seat' };
        results.runs.push(run);
        await measureProbe(run, leg !== 'control', proxyArg, profileDir);
      }
    }
    results.probeSeat = ['slow-3g-cpu4', 'control'].map(leg => {
      const runs = results.runs.filter(run => run.leg === leg);
      return { leg, runs: runs.length,
        allExactlyOnce: runs.every(run => run.probeCount === 1),
        allAfterSettle: runs.every(run => run.probeStartMs !== null && run.probeStartMs >= run.settleMs),
        probeStartsMs: runs.map(run => run.probeStartMs), settlesMs: runs.map(run => run.settleMs),
        outcomes: runs.map(run => run.probeOutcome ?? null) };
    });
  } finally {
    if (warm) warm.close();
    try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
}

// Libwait mode: the library request is held or failed;
// the picker must settle first, the failure must surface.
async function measureLibwait(run, bridge) {
  const name = run.scenario + ' #' + run.number;
  let rig = null;
  try {
    rig = await launch(bridge && 'http://127.0.0.1:' + bridge.port);
    const command = commandFor(rig);
    await command('Network.enable');
    await command('Page.enable');
    await command('Runtime.enable');
    await command('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 2, mobile: true });
    await command('Emulation.setTouchEmulationEnabled', { enabled: true });
    await command('Fetch.enable', { patterns: [{ urlPattern: '*maplibre-gl.js*', requestStage: 'Request' }] });
    await command('Page.addScriptToEvaluateOnNewDocument', { source: '(' + observePicker.toString() + ')()' });
    const navAt = Date.now();
    await command('Page.navigate', { url });
    let libRequestId = null, libNetworkId = null, libPausedAt = null, libHandled = false, libDoneAt = null, picked = false;
    const surface = { bannerAt: null, noteAt: null };
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      for (const p of rig.fetchPaused) {
        if (libRequestId !== null) break;
        libRequestId = p.requestId; libNetworkId = p.networkId || p.requestId; libPausedAt = Date.now();
        if (run.scenario === 'absent') {
          await command('Fetch.failRequest', { requestId: p.requestId, errorReason: 'Failed' });
          libHandled = true;
        }
      }
      if (run.scenario === 'delayed' && libRequestId !== null && !libHandled && Date.now() - libPausedAt >= 10000) {
        await command('Fetch.continueRequest', { requestId: libRequestId });
        libHandled = true;
      }
      if (run.scenario === 'absent') {
        const s = await rig.ev(`(() => ({ head: (document.getElementById('bannerHead') || {}).textContent || '',
          note: !(document.getElementById('mapNote') || { classList: { contains: () => true } }).classList.contains('hidden') }))()`).catch(() => null);
        if (s && typeof s === 'object') {
          if (surface.bannerAt === null && s.head === 'Map failed to load') surface.bannerAt = Date.now() - navAt;
          if (surface.noteAt === null && s.note) surface.noteAt = Date.now() - navAt;
        }
      }
      const settled = await rig.ev('!!window.__pickerAt').catch(() => false);
      if (run.scenario === 'delayed' && !picked && settled && !libHandled) {
        await rig.ev("loadRoute('5w'); true").catch(() => null);
        picked = true;
      }
      const libDone = libNetworkId !== null && rig.network.some(({ method, params }) =>
        (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') && params.requestId === libNetworkId);
      if (libDone && libDoneAt === null) libDoneAt = Date.now() - navAt;
      const done = run.scenario === 'delayed'
        ? settled && libDone && (await rig.ev("typeof map !== 'undefined' && map !== null").catch(() => false))
        : settled && surface.bannerAt !== null && surface.noteAt !== null;
      if (done) break;
      await new Promise(r => setTimeout(r, 150));
    }
    run.libEndMs = libDoneAt;
    run.libOutcome = libNetworkId !== null ? (rig.network.find(({ method, params }) =>
      (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') && params.requestId === libNetworkId)?.method ?? null) : null;
    const ready = await rig.ev('window.__pickerAt ?? null').catch(() => null);
    run.settleMs = ready ? ready.readyAt : null;
    run.mapBooted = await rig.ev("typeof map !== 'undefined' && map !== null").catch(() => false);
    run.surface = surface;
    run.exceptions = rig.exceptions.filter(e => e.method === 'Runtime.exceptionThrown').length;
    if (run.scenario === 'delayed' && picked) {
      run.paintedAfterLatePick = false;
      for (let i = 0; i < 100 && !run.paintedAfterLatePick; i++) {
        run.paintedAfterLatePick = await rig.ev("(() => { try { return !!(window.GLP && typeof map !== 'undefined' && map && map.getSource('centres')); } catch (e) { return false; } })()").catch(() => false);
        if (!run.paintedAfterLatePick) await new Promise(r => setTimeout(r, 150));
      }
      run.framedAfterLatePick = false;
      for (let i = 0; i < 80 && !run.framedAfterLatePick; i++) {
        run.framedAfterLatePick = await rig.ev("(() => { try { return typeof map !== 'undefined' && map && map.getZoom() >= 12.6; } catch (e) { return false; } })()").catch(() => false);
        if (!run.framedAfterLatePick) await new Promise(r => setTimeout(r, 150));
      }
      run.exceptions = rig.exceptions.filter(e => e.method === 'Runtime.exceptionThrown').length;
    }
    if (run.scenario === 'delayed') {
      check(name + ' picker settled before the held library landed',
        run.settleMs !== null && run.libEndMs !== null && run.settleMs < run.libEndMs);
      check(name + ' map booted once the library arrived', run.mapBooted === true);
      check(name + ' route picked during the wait paints once the library lands',
        picked && run.paintedAfterLatePick === true);
      check(name + ' route picked during the wait is framed once the library lands',
        picked && run.framedAfterLatePick === true);
    } else {
      check(name + ' picker settled with the library absent', run.settleMs !== null);
      check(name + ' failure surfaced loudly within the bound (banner + persistent note)',
        surface.bannerAt !== null && surface.noteAt !== null && surface.noteAt <= 25000 && surface.bannerAt <= 25000);
    }
    check(name + ' boot completed without page exceptions', run.exceptions === 0);
  } catch (error) {
    run.error = String(error);
    check(name + ' scenario completed', false);
  } finally {
    if (rig) { rig.close(); try { fs.rmSync(rig.profileDir, { recursive: true, force: true }); } catch {} }
  }
}

async function runLibwait(bridge) {
  for (const scenario of ['delayed', 'absent']) {
    for (let number = 1; number <= 2; number++) {
      const run = { leg: 'control', number, mode: 'libwait', scenario };
      results.runs.push(run);
      await measureLibwait(run, bridge);
    }
  }
  results.libwait = ['delayed', 'absent'].map(scenario => {
    const runs = results.runs.filter(run => run.scenario === scenario);
    return { scenario, runs: runs.length,
      settlesMs: runs.map(run => run.settleMs ?? null),
      libEndsMs: runs.map(run => run.libEndMs ?? null),
      mapBooted: runs.map(run => run.mapBooted ?? null),
      paintedAfterLatePick: runs.map(run => run.paintedAfterLatePick ?? null),
      framedAfterLatePick: runs.map(run => run.framedAfterLatePick ?? null),
      surfaces: runs.map(run => run.surface ?? null),
      exceptions: runs.map(run => run.exceptions ?? null) };
  });
}

try {
  const bridge = await ensureProxyBridge();
  if (probeSeat) await runProbeSeat(bridge);
  if (libwait) await runLibwait(bridge);
  for (let number = 1; number <= ((probeSeat || libwait) ? 0 : (baseline || waterfall) ? 5 : 1); number++) {
    for (const leg of (baseline || waterfall) ? ['slow-3g-cpu4', 'control'] : ['slow-3g-cpu4']) {
      const run = { leg, number };
      results.runs.push(run);
      await measure(leg !== 'control', run, bridge);
    }
  }
  const valueStats = values => {
    const times = values.filter(v => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
    if (!times.length) return null;
    const middle = Math.floor(times.length / 2);
    return { median: (times[middle] + times[Math.floor((times.length - 1) / 2)]) / 2,
      min: times[0], max: times.at(-1), samples: times.length };
  };
  if (baseline) {
    results.verdict = 'inconclusive';
    results.verdictReason = 'Review both ranges and establish the limiter from the request timeline and a separate diagnostic capture.';
    const statKeys = ['navigationToPickerMs', 'mapBootToPickerMs',
      'splitsMs.responseEnd', 'splitsMs.firstContentfulPaint', 'splitsMs.bootTail',
      'splitsMs.mapBoot', 'splitsMs.mapReady', 'splitsMs.reveal'];
    const read = (run, key) => key.split('.').reduce((o, part) => o?.[part], run);
    results.baseline = ['slow-3g-cpu4', 'control'].map(leg => {
      const runs = results.runs.filter(run => run.leg === leg);
      const stats = key => valueStats(runs.filter(run => run.valid).map(run => read(run, key)));
      return { leg, attempted: runs.length, valid: runs.filter(run => run.valid).length,
        failedRequests: runs.reduce((sum, run) => sum + (run.failedRequests || 0), 0),
        exceptions: runs.reduce((sum, run) => sum + (run.exceptions || 0), 0),
        consoleErrors: runs.reduce((sum, run) => sum + (run.consoleErrors || 0), 0),
        milestonesMs: Object.fromEntries(statKeys.map(key => [key, stats(key)])) };
    });
  }
  if (waterfall) {
    const stats = valueStats;
    results.waterfall = ['slow-3g-cpu4', 'control'].map(leg => {
      const runs = results.runs.filter(run => run.leg === leg && run.valid && run.waterfall);
      const phaseIds = [...new Set(runs.flatMap(run => run.waterfall.phases.map(p => p.id)))];
      const cats = [...new Set(runs.flatMap(run => run.waterfall.byteAccount.map(c => c.category)))];
      const catStat = (cat, field) => stats(runs.map(run => run.waterfall.byteAccount.find(x => x.category === cat)?.[field] ?? 0));
      return { leg, validRuns: runs.length,
        phases: Object.fromEntries(phaseIds.map(id => [id,
          stats(runs.map(run => run.waterfall.phases.find(p => p.id === id)?.durationMs))])),
        byteAccount: Object.fromEntries(cats.map(cat => [cat,
          { bytes: catStat(cat, 'bytes'), requests: catStat(cat, 'requests'),
            need: runs[0]?.waterfall.byteAccount.find(x => x.category === cat)?.need }])),
        totalBytes: stats(runs.map(run => run.encodedBytes)),
        accountMatchesTotal: runs.every(run => run.waterfall.accountBytes === run.encodedBytes),
        probe: { seen: runs.filter(run => run.waterfall.probe).length,
          aborted: runs.filter(run => run.waterfall.probe?.outcome === 'aborted').length,
          bytes: stats(runs.map(run => run.waterfall.probe?.bytes)),
          durationMs: stats(runs.map(run => run.waterfall.probe?.durationMs)) },
        longTasks: { totalMs: stats(runs.map(run => run.waterfall.longTaskSummary?.totalMs)),
          longestMs: stats(runs.map(run => run.waterfall.longTaskSummary?.longestMs)) },
        mapReadyMs: stats(runs.map(run => run.mapReadyFinalMs ?? run.splitsMs.mapReady)) };
    });
  }
} finally {
  server.closeAllConnections();
  server.close();
}
console.log(JSON.stringify(results, null, 1));
if (results.checks.some(([, passed]) => !passed)) process.exitCode = 1;
