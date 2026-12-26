// Shared browser-drive harness (Phase 1 of the 2026-11-02 architecture
// program, candidate 7): the CDP/Fetch-interception preamble that every
// file:// drive used to embed as a ~100-line copy. Extracted VERBATIM from
// drive143's preamble - same spawn flags, same devtools handshake, same
// fulfil behaviour (sw.js 404'd for hermetic runs, remote map requests
// fulfilled through Node fetch), same evaluate/shot/poll semantics - so a
// migrated drive behaves identically to its copied-preamble original.
// Contract with run.mjs is unchanged: the drive prints one JSON block
// { checks, exceptions } last and exits 0; finish() performs that tail.
// Options: failWhen(url) fails matching requests instead of fulfilling
// them (drive115's basemap-outage simulation); logDomain enables the CDP
// Log domain into consoleLog as { type: 'LOG' } entries (drive116's CSP
// violation capture). Both are opt-in; defaults reproduce the plain
// preamble exactly.
// Harness fix (2026-11-17): the one deliberate deviation from the
// verbatim preamble - when the environment carries an authenticated
// egress proxy, Chromium launches through the localhost CONNECT bridge
// (proxy-bridge.mjs) because the browser cannot authenticate to that
// proxy itself; with no authenticated proxy the spawn flags are the
// preamble's, unchanged. See the launch site in launchDrive.
// The http-origin drives (117/119/121) run a different preamble family
// (local origin + SRI mirror) and are NOT on this harness yet.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureProxyBridge } from './proxy-bridge.mjs';

export const sleep = ms => new Promise(r => setTimeout(r, ms));
// Tranche 1 (2026-11-07) cleanup ownership: every browser this harness
// launches is registered here, and a process-exit hook kills whatever is
// still registered. Before this, a drive that threw mid-run (or was
// killed) left its Chrome running - orphan browsers accumulated across
// a battery and starved later drives (flake log, 2026-11-07 night).
// finish() and the launch-retry loop still kill their own browsers
// explicitly; this hook is the net under every other exit path.
const liveProcs = new Set();
process.on('exit', () => { for (const p of liveProcs) { try { p.kill('SIGKILL'); } catch (e) {} } });
const CHROME = process.env.CHROME_BIN || (fs.existsSync('/opt/meta-chromium/chrome') ? '/opt/meta-chromium/chrome' : 'google-chrome');
// the probe and the drives spawn from this one list, so the probe tests the drives' own configuration
function chromeArgs(profileDir, proxyArgs) {
  return [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', ...proxyArgs,
    '--enable-unsafe-swiftshader', // Chromium 159+ gates software WebGL behind this flag; without it contexts fail on GPU-less runners
    '--remote-debugging-port=0', '--disable-features=LocalNetworkAccessChecks', '--user-data-dir=' + profileDir,
    '--window-size=420,900', 'about:blank'
  ];
}
// The launch handshake both harnesses share: wait for the DevTools line, reject early on exit.
function waitForDevtools(proc, withBuf) {
  return new Promise((res, rej) => {
    let buf = ''; let settled = false;
    const to = setTimeout(() => { if (!settled) { settled = true; rej(new Error(withBuf ? 'no devtools url: ' + buf.slice(0, 500) : 'no devtools url')); } }, 25000);
    proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\S+)/); if (m && !settled) { settled = true; clearTimeout(to); res(m[1]); } });
    proc.on('exit', (code, sig) => { if (!settled) { settled = true; clearTimeout(to); rej(new Error('chrome exited before devtools (code ' + code + ', signal ' + sig + ')' + (withBuf ? ': ' + buf.slice(0, 500) : ''))); } });
  });
}

// The retry loop both harnesses share: three attempts, a failed browser killed before the next.
export async function launchWithRetry(spawnAttempt, withBuf = true) {
  let proc = null, wsUrl = null, lastLaunchErr = null;
  for (let attempt = 1; attempt <= 3 && !wsUrl; attempt++) {
    proc = spawnAttempt(attempt);
    try { wsUrl = await waitForDevtools(proc, withBuf); } catch (e) {
      lastLaunchErr = e;
      console.error('CHROME LAUNCH attempt ' + attempt + ' of 3 failed: ' + String((e && e.message) || e).slice(0, 220));
      try { proc.kill('SIGKILL'); } catch (e2) {}
      proc = null;
      if (attempt < 3) await new Promise(r => setTimeout(r, 300));
    }
  }
  if (!wsUrl) throw lastLaunchErr || new Error('chrome launch failed after 3 attempts');
  return { proc, wsUrl };
}

// one browser bootstrap for the drives and the WebGL probe: a cold-start failure retries before anything is judged
async function launchBrowser(profilePrefix, proxyArgs, profileBase = os.tmpdir()) {
  // the profile lives under this process's TMPDIR, the runner's per-drive dir, never shared /tmp
  return launchWithRetry(attempt => spawn(CHROME, chromeArgs(path.join(profileBase, profilePrefix + Date.now() + '-a' + attempt), proxyArgs), { stdio: ['ignore', 'pipe', 'pipe'] }));
}

// one CDP client for the drives and the WebGL probe: socket, request transport, target session
async function connectCDP(wsUrl, onEvent = null) {
  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else if (onEvent) onEvent(msg);
  });
  const send = (method, params = {}, sessionId) => new Promise(res => { const id = nextId++; pending.set(id, res); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  return { ws, send, sessionId };
}

// can this runner's Chrome create a WebGL context under the drives' own launch flags
export async function probeWebGL() {
  const bridge = await ensureProxyBridge();
  const proxyArgs = bridge
    ? ['--proxy-server=http://127.0.0.1:' + bridge.port, '--ignore-certificate-errors']
    : ['--no-proxy-server'];
  // the probe owns its temp dir: every attempt's profile lives under it and is removed with it, failed launches included
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glprobe-'));
  let proc = null;
  try {
    const launched = await launchBrowser('p-', proxyArgs, dir);
    proc = launched.proc;
    const wsUrl = launched.wsUrl;
    // the deadline bounds every wait below: a stalled socket or CDP reply must still resolve as infrastructure
    const work = (async () => {
      const { send, sessionId } = await connectCDP(wsUrl);
      const expr = `(() => new Promise(res => { let err = '';`
        + ` const mk = kind => { const c = document.createElement('canvas'); c.addEventListener('webglcontextcreationerror', e => { err = e.statusMessage || 'webglcontextcreationerror'; }); return c.getContext(kind); };`
        + ` const rend = gl => { if (!gl) return null; const d = gl.getExtension('WEBGL_debug_renderer_info'); return d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER)); };`
        + ` const g2 = mk('webgl2'); const g1 = mk('webgl'); res({ webgl2: rend(g2), webgl: rend(g1), error: err }); }))()`;
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
      if (r.result && r.result.exceptionDetails) throw new Error('probe evaluation threw');
      const v = (r.result && r.result.result && r.result.result.value) || {};
      return { ok: !!(v.webgl2 || v.webgl), webgl2: v.webgl2 || null, webgl: v.webgl || null, error: v.error || '' };
    })();
    work.catch(() => {});
    const deadline = new Promise((_, rej) => setTimeout(() => rej(new Error('the WebGL probe passed its 30 s deadline without a verdict')), 30000));
    return await Promise.race([work, deadline]);
  } finally {
    if (proc) try { proc.kill('SIGKILL'); } catch (e) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
  }
}
const DIR = new URL('../../src/', import.meta.url).pathname;
export const PATTERNS_DEFAULT = [
  { urlPattern: '*jsdelivr*', requestStage: 'Request' },
  { urlPattern: '*openfreemap*', requestStage: 'Request' },
  { urlPattern: '*arcgisonline*', requestStage: 'Request' },
  { urlPattern: '*unpkg*', requestStage: 'Request' },
  { urlPattern: '*cartocdn*', requestStage: 'Request' },
  { urlPattern: '*sw.js', requestStage: 'Request' }
];
export const PATTERNS_GITHUB_IO = [
  { urlPattern: '*jsdelivr*', requestStage: 'Request' },
  { urlPattern: '*openfreemap*', requestStage: 'Request' },
  { urlPattern: '*arcgisonline*', requestStage: 'Request' },
  { urlPattern: '*unpkg*', requestStage: 'Request' },
  { urlPattern: '*cartocdn*', requestStage: 'Request' },
  { urlPattern: '*github.io*', requestStage: 'Request' },
  { urlPattern: '*sw.js', requestStage: 'Request' }
];
export const PATTERNS_PROTOMAPS = [
  { urlPattern: '*jsdelivr*', requestStage: 'Request' },
  { urlPattern: '*openfreemap*', requestStage: 'Request' },
  { urlPattern: '*protomaps*', requestStage: 'Request' },
  { urlPattern: '*unpkg*', requestStage: 'Request' },
  { urlPattern: '*cartocdn*', requestStage: 'Request' },
  { urlPattern: '*sw.js', requestStage: 'Request' }
];

export async function launchDrive({ patterns = PATTERNS_DEFAULT, page = process.argv[2] || 'tracker-source.html', failWhen = null, logDomain = false } = {}) {
  //  remote map requests are still fulfilled through Node fetch below.)
    // Beta 1.96 (deep audit SR-195-09): browser STARTUP gets a bounded retry - nothing else does.
  // The scheduled run 41859112876 lost shard 1 twice to a cold runner whose FIRST Chrome launch
  // never printed its DevTools line ('no devtools url'), while every later launch on the same
  // runner worked. A launch failure happens before any page exists, so retrying it can never
  // mask a test result: after 3 failed attempts the drive still crashes and FAILs (never a
  // pass), each attempt's stderr is logged to the drive's stderr for diagnosis, a browser that
  // EXITS is rejected at once instead of burning the 25 s timeout, and every attempt gets a
  // fresh profile dir where the harness uses one per launch.
  // Harness fix (2026-11-17): when the environment carries an
  // AUTHENTICATED egress proxy (the maintainer's VM), the browser's own
  // requests die on it - Chromium cannot authenticate the proxy tunnel
  // and rejects its re-signed certificates - so the launch goes through
  // the localhost CONNECT bridge (proxy-bridge.mjs) instead. When no
  // authenticated proxy is present (CI), bridge is null and the spawn
  // args are exactly the pre-fix args, '--no-proxy-server' included.
  const bridge = await ensureProxyBridge();
  const proxyArgs = bridge
    ? ['--proxy-server=http://127.0.0.1:' + bridge.port, '--ignore-certificate-errors']
    : ['--no-proxy-server'];
  const { proc, wsUrl } = await launchBrowser('v6profile-', proxyArgs);
  liveProcs.add(proc);
  proc.on('exit', () => liveProcs.delete(proc));
  const consoleLog = [];
  const onEvent = msg => {
    if (msg.method === 'Runtime.consoleAPICalled') {
      consoleLog.push({ type: msg.params.type, text: (msg.params.args || []).map(a => a.value !== undefined ? String(a.value) : (a.description || a.type)).join(' ') });
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      consoleLog.push({ type: 'EXCEPTION', text: (d.exception && d.exception.description) || d.text });
    } else if (msg.method === 'Log.entryAdded') {
      consoleLog.push({ type: 'LOG', text: (msg.params.entry && msg.params.entry.text) || '' });
    } else if (msg.method === 'Fetch.requestPaused') {
      handlePaused(msg.params);
    }
  };
  const { send, sessionId } = await connectCDP(wsUrl, onEvent);
  const S = sessionId;
  const throttle = Number(process.env.SNOW_CPU_THROTTLE);
  if (throttle > 0) await send('Emulation.setCPUThrottlingRate', { rate: throttle }, S);

  async function handlePaused(p) {
    const url = p.request.url;
    try {
      if (failWhen && failWhen(url)) { await send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'Failed' }, S); return; }
      if (url.endsWith('/sw.js')) {
        await send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 404, body: '' }, S);
        return;
      }
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' } });
      const buf = Buffer.from(await r.arrayBuffer());
      const ct = r.headers.get('content-type') || 'application/octet-stream';
      await send('Fetch.fulfillRequest', {
        requestId: p.requestId, responseCode: r.status,
        responseHeaders: [{ name: 'Content-Type', value: ct }, { name: 'Access-Control-Allow-Origin', value: '*' }],
        body: buf.toString('base64')
      }, S);
    } catch (e) {
      // Testing-efficiency rollout (2026-11-23): a failed fulfil used to be
      // swallowed silently, so CDN/network trouble was invisible in the logs
      // (0 of 50 failed attempts looked network-caused, but the evidence was
      // being thrown away here). Print the URL and the error; run.mjs
      // forwards these lines into the run log. The hermetic-fixture question
      // is decided on what these lines show over the coming weeks.
      console.error('[harness fetch-fail] ' + url + ' :: ' + ((e && e.message) || e));
      await send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'Failed' }, S);
    }
  }
  await send('Fetch.enable', { patterns }, S);
  await send('Page.enable', {}, S);
  await send('Runtime.enable', {}, S);
  if (logDomain) await send('Log.enable', {}, S);
  await send('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 2, mobile: true }, S);
  await send('Page.navigate', { url: 'file://' + DIR + '/' + page }, S);

  async function evaluate(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, S);
    if (r.result && r.result.exceptionDetails) { const d = r.result.exceptionDetails; const what = (d.exception && (d.exception.description || d.exception.value)) || d.text || 'unknown page error'; throw new Error('page evaluation threw: ' + String(what).slice(0, 300)); } // Beta 1.95 (deep audit SR-194-07): an evaluation error FAILS the drive - 1.94 returned a truthy {error} object that a bare ok(name, await ev(expr)) read as a PASS when the expression threw
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  async function shot(name) {
    const r = await send('Page.captureScreenshot', { format: 'png' }, S);
    fs.writeFileSync(name, Buffer.from(r.result.data, 'base64'));
    console.log('saved', name);
  }
  const ev = async (code) => evaluate(code);
  // A throwing expression reads as not-yet, never as a crash: the
  // wait exists to outlast in-between states (window.map stays
  // truthy while the map binding sits at null between rebuilds).
  // A permanently throwing expression still times out to false.
  const poll = async (expr, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 30000)) { let v = false; try { v = await ev(expr); } catch (e) { v = false; } if (v === true) return true; await sleep(300); } return false; };
  return { proc, send, S, evaluate, ev, shot, poll, consoleLog, sleep, url: 'file://' + DIR + '/' + page };
}
export const RESULT_BEGIN = '__SNOW_RESULT_BEGIN__';
export const RESULT_END = '__SNOW_RESULT_END__';
// run.mjs finds the block between these markers, never by brace hunting.
export function printResultBlock(R, pretty = true) {
  console.log(RESULT_BEGIN);
  console.log(pretty ? JSON.stringify(R, null, 1) : JSON.stringify(R));
  console.log(RESULT_END);
}
export function finish(R, proc) { printResultBlock(R); proc.kill('SIGKILL'); process.exit(0); }

// Scenario layer (Improvement Tranche 4 / T3, 2026-11-08): named helpers
// over the five mechanical ev()/poll() patterns - tap by id/selector,
// expect visible/text, mark calls, load-and-settle, theme pin. Each
// helper takes the drive's own ev/poll as a parameter (the bootThrough
// shape - no new global state) and is a THIN wrapper: a page-side throw
// propagates as the harness's evaluate throw (never caught, never
// converted to a value), and an expectation result is returned
// verbatim, so the drive's ok() (pass only on literal true) judges it
// exactly as it would judge the raw ev() result. Helpers never coerce
// a truthy value to true. Arguments enter page expressions only via
// JSON.stringify. Proven - positive AND negative fixtures - by
// tests/browser/selftest-scenario.mjs (the adjudication's condition:
// failed-click / absent-element / evaluation-exception / timeout /
// strict-boolean semantics must survive the layer exactly).
export async function tapById(ev, id) {
  return await ev(`(() => { const el = document.getElementById(${JSON.stringify(id)}); if (el && el.disabled) return false; el.click(); return true; })()`);
}
export async function tapSelector(ev, selector) {
  return await ev(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (el && el.disabled) return false; el.click(); return true; })()`);
}
export async function expectVisible(ev, selector) {
  return await ev(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); })()`);
}
export async function expectText(ev, selector, text) {
  return await ev(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); return !!el && el.textContent.trim() === ${JSON.stringify(text)}; })()`);
}
export async function expectStrict(ev, expr) {
  return await ev(expr);
}
export async function markDone(ev, name, via) {
  return await ev(`(() => { markDone(${JSON.stringify(name)}, ${JSON.stringify(via)}); return true; })()`);
}
export async function markUndone(ev, name) {
  return await ev(`(() => { markUndone(${JSON.stringify(name)}); return true; })()`);
}
export async function waitTrue(poll, expr, ms) {
  return await poll(expr, ms);
}
export async function waitAbsent(poll, id, ms) {
  return await waitTrue(poll, `!document.getElementById(${JSON.stringify(id)})`, ms);
}
export async function pinDayTheme(ev) {
  // Test-suite restructure (2026-11-09): the basemap rebuild is CONDITIONAL.
  // This used to call setBasemap() unconditionally, and bootThrough calls
  // pinDayTheme on every boot - so nearly every drive started while the map
  // style was mid-rebuild (the systemic "Style is not done loading" flake
  // family). Now the day override is still always pinned (deterministic
  // theme for the whole drive) and applyNight() still always runs (DOM-only,
  // idempotent), but setBasemap() runs ONLY when the effective theme
  // actually changes (night -> day). When it does run, the expression
  // returns a promise that resolves once the new style reports loaded (or a
  // 20 s bound passes), and evaluate() awaits promises - so the drive never
  // walks into a half-loaded style, and a day boot pays nothing at all.
  return await ev(`(function(){ if (typeof setThemeOverride === 'function') { const wasNight = (typeof isNight === 'function') ? isNight() : false; setThemeOverride(false); if (typeof applyNight === 'function') applyNight(); if (wasNight && typeof map !== 'undefined' && map && typeof setBasemap === 'function') { setBasemap(); return new Promise(res => { const t0 = Date.now(); (function chk(){ let loaded = false; try { loaded = !map || map.isStyleLoaded(); } catch (e) {} if (loaded || Date.now() - t0 > 20000) res(true); else setTimeout(chk, 200); })(); }); } } return true; })()`);
}

// Titles ship ON behind the flags.js switch (Beta 1.294); these set the switch either way, restacking when a route is already loaded.
async function forceRouteTitles(ev, poll, on, settled, what) {
  const loaded = await ev(`(() => { ROUTE_TITLES_ON = ${on}; return typeof routeLoaded !== 'undefined' && routeLoaded === true && !!window.map; })()`);
  if (!loaded) return true; // no stack exists yet: the coming route load builds it with the flag as set
  await ev(`(() => { setBasemap(); return true; })()`);
  if (!await poll(settled, 45000)) throw new Error(what);
  return true;
}

export async function forceRouteTitlesOn(ev, poll) {
  return forceRouteTitles(ev, poll, true,
    `!!(window.map && map.getLayer && map.getLayer('streetnamespt1') && map.isStyleLoaded())`,
    'forceRouteTitlesOn: the titles never appeared on the basemap restack');
}

export async function forceRouteTitlesOff(ev, poll) {
  return forceRouteTitles(ev, poll, false,
    `!!(window.map && map.getLayer && !map.getLayer('streetnamespt1') && !map.getLayer('roads_labels_major-route') && map.isStyleLoaded())`,
    'forceRouteTitlesOff: the titles or clones never left on the basemap restack');
}

// T4/T7 (Tranche 4): scoped per-scenario reset. Deletes exactly the keys
// the named route owns, derived page-side from the app's OWN routeKeys(id)
// — never a copied key list in the test, so the reset cannot drift from the
// app's scheme (the slotKeys caution: a hand enumeration is a backup list,
// not a wipe). extraKeys names documented scenario-owned extras (e.g. a
// created-routes record key) at the call site. Returns the deletion list so
// the caller (and the selftest fixture) can see exactly what was removed.
// A route with no stored keys is a no-op success.
export async function resetRoute(ev, routeId, extraKeys = []) {
  return await ev(`(() => { const ks = Object.values(routeKeys(${JSON.stringify(routeId)})).concat(${JSON.stringify(extraKeys)}); for (const k of ks) localStorage.removeItem(k); return ks; })()`);
}

// Beta 1.76: every cold boot now ends at the route menu - drives that need a
// loaded route click through it (Choose -> first route row) and wait for the
// splash to be removed, exactly the state pre-1.76 boots ended in.
// Poll-with-load: keep asking the page to load the route until it reports loaded, instead of racing the parse.
export async function loadRoutePolled(ev, sleep, settleMs = 600) {
  // Wait out the boot tail first: loadRoute before bootMap skips the engine rebuild (drive224's 'cuts' race).
  let booted = false;
  for (let i = 0; i < 100 && !booted; i++) { booted = await ev(`!!window.__bootAt`); if (!booted) await sleep(300); }
  if (!booted) throw new Error('loadRoutePolled: the app never booted (__bootAt) within 30s - refusing to load a route into a half-booted page');
  for (let i = 0; i < 40; i++) { await ev(`(function(){ if (typeof routeLoaded !== 'undefined' && !routeLoaded && typeof loadRoute === 'function') { try { loadRoute('5w'); } catch (e) {} } return true; })()`); const rl = await ev(`typeof routeLoaded !== 'undefined' && routeLoaded === true`); if (rl === true) break; await sleep(300); }
  await sleep(settleMs);
}
export async function bootThrough(ev, poll, opts = {}) {
  // Tranche 1 (2026-11-07) asserted readiness: these polls ARE the boot
  // contract, and their booleans used to be ignored - an expired window
  // let the drive walk into scenario checks that then failed with
  // misleading names (or, worse, read unsettled state). Now an expired
  // readiness fails the drive HERE, naming which readiness and how long
  // it waited. Proven by tests/browser/selftest-readiness.mjs.
  const ready = async (expr, ms, name) => { if (!await poll(expr, ms)) throw new Error('bootThrough: readiness "' + name + '" not met within ' + ms + 'ms (poll: ' + expr + ')'); };
  await ready(`typeof loadRoute === 'function'`, 20000, 'loadRoute defined');
  await ready(`!!window.__bootAt`, 30000, 'app booted (__bootAt)'); // Beta 1.76: wait until bootMap has actually run - a route pick before the map exists is unreachable for a real user (the menu only appears at the readiness gate, after the boot tail) and loadRoute's paint calls need the map
  await ev(`document.getElementById('rmChoose') && document.getElementById('rmChoose').click()`);
  await ev(`(() => { const r = document.querySelector('#rmRoutes .routeRow'); if (r) { r.click(); const b = r.nextElementSibling && r.nextElementSibling.querySelector('.dropLoad'); if (b) b.click(); } return true; })()`);
  await ready(`typeof routeLoaded !== 'undefined' && routeLoaded === true`, 20000, 'route loaded (routeLoaded)');
  await ready(`!document.getElementById('splash')`, 20000, 'splash removed');
  await ready(`typeof map === 'undefined' || !map || !map.isMoving()`, 25000, 'map settled'); // Beta 1.77: the pick's intro flight settles on the fitted view - geometry checks must wait for the landing
  // Beta 1.77: the theme is automatic by the sun now, so an unpinned boot is
  // day or night depending on the hour the battery happens to run. Pin a day
  // override so theme-blind checks are deterministic; drives that test the
  // theme itself set their own state after this. A drive whose fixture seeds
  // its own theme state passes { pinTheme: false } and keeps it.
  if (opts.pinTheme !== false) await pinDayTheme(ev);
}
