// E2E v2 (Beta 1.53 diagnosis): real service worker + real Cache Storage over
// http://127.0.0.1:8077. The browser has no direct internet locally, so ALL
// network legs are fulfilled through Node fetch (working egress) - including
// the service worker's OWN fetches, via Target auto-attach: each target
// (page, service worker) gets Fetch interception on its own session, and a
// request pauses in exactly the session whose context issued it.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { isRaceLoss } from './race-loss.mjs'; // the E17 race judge - fixture-proven by selftest-race-loss.mjs (test-change gate, docs/TESTING.md)
// Phase 5 (architecture C4, Offline Contract v1): the migration checks below take their
// EXPECTED manifest + fingerprint from the frozen contract fixture, NEVER from the app's
// own preloadUrlList()/packMigFingerprint() evaluated in the page - a bug that moved the
// app's list and the test's expectation together used to pass silently. migratePack itself
// is still driven directly (it is the unit under test); only the expectations moved.
// Blast radius of this change: expectation SOURCES only - no setup, seed, wipe or wait in
// this file changes, and no later check reads page-side manifest values anymore.
const OFFLINE_FIXTURE = JSON.parse(fs.readFileSync(new URL('./fixtures/offline-pack.json', import.meta.url), 'utf8'));
const FIX_SET = new Set(OFFLINE_FIXTURE.urls.map(u => new URL(u).href)); // cache keys are URL-normalized hrefs (the glyph stack's spaces are stored %20-encoded)
const FIX_FP = OFFLINE_FIXTURE.fingerprint;
const CHROME = process.env.CHROME_BIN || (fs.existsSync('/opt/meta-chromium/chrome') ? '/opt/meta-chromium/chrome' : 'google-chrome');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PROFILE = '/tmp/e2e2profile-' + Date.now(); // Beta 1.73 (audit C02): a NAMED profile, so E14 can kill the browser and relaunch on the same one - a true cold-process boot, not a reload
let proc = null, ws = null, PAGE_S = null;
let nextId = 1; const pending = new Map(); const consoleLog = []; const sessions = new Set();
function send(method, params = {}, sessionId) { const id = nextId++; return new Promise(res => { pending.set(id, res); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); }); }
let netOff = false; // Phase 3 (Beta 1.72): when true, every intercepted request fails - a true dead-zone simulation for the page AND the worker's own fetches
let tileDelayMs = 0; // Beta 1.73 (audit C01): slows tile responses so a download can be caught genuinely mid-flight
const tileReqs = []; // Beta 1.73 (audit C03): every tile request that reached the network leg, with its outcome
function noteTile(url, failed) { const tm = /\/(\d+)\/(\d+)\/(\d+)\.mvt/.exec(url); if (tm) tileReqs.push({ z: +tm[1], x: +tm[2], y: +tm[3], failed: !!failed }); }
const tileX = (lng, z) => Math.floor((lng + 180) / 360 * Math.pow(2, z));
const tileY = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z)); };
const inBox = (t) => t.x >= tileX(-79.75, t.z) && t.x <= tileX(-79.35, t.z) && t.y >= tileY(44.05, t.z) && t.y <= tileY(43.70, t.z); // the preload box (Vaughan + nearby): tiles outside it were never promised
const inPreload = (t) => t.z >= 8 && t.z <= 14 && inBox(t); // the preload contract: box tiles at z8-14 (probe-verified: the map also asks for edge tiles outside the box and z7 parents below the app's own min zoom - those render blank offline by design and are not failures)
const SPRITE_DIR = new URL('./fixtures/protomaps/sprites/v4/', import.meta.url).pathname; // hermetic: the protomaps sprites are mirrored in the repo
const spriteFile = (url) => { const m = /^https:\/\/protomaps\.github\.io\/basemaps-assets\/sprites\/v4\/([A-Za-z0-9@.]+)$/.exec(url); if (!m) return null; const f = SPRITE_DIR + m[1]; return fs.existsSync(f) ? f : null; };
async function fulfil(sessionId, p) {
  const url = p.request.url;
  const local = spriteFile(url);
  if (local && !netOff) {
    const buf = fs.readFileSync(local);
    const ct = local.endsWith('.png') ? 'image/png' : 'application/json';
    await send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: ct }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: buf.toString('base64') }, sessionId);
    return;
  }
  if (tileDelayMs && url.includes('cartocdn')) await sleep(tileDelayMs); // on BOTH paths: a dead-network burst must not burn the whole list at full speed either (E15)
  if (netOff) { noteTile(url, true); await send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'InternetDisconnected' }, sessionId); return; }
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' } });
    const buf = Buffer.from(await r.arrayBuffer());
    const ct = r.headers.get('content-type') || 'application/octet-stream';
    noteTile(url, r.status >= 400);
    await send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: r.status, responseHeaders: [{ name: 'Content-Type', value: ct }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: buf.toString('base64') }, sessionId);
  } catch (e) { noteTile(url, true); await send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'Failed' }, sessionId); }
}
// Signal restore (F2): E11/E25 rewrite sw.js and index.html in
// place; a caught signal restores both files before exit.
const SW_FILE = new URL('../../sw.js', import.meta.url);
const IDX_FILE = new URL('../../index.html', import.meta.url);
const SW_ORIG = fs.readFileSync(SW_FILE, 'utf8');
const IDX_ORIG = fs.readFileSync(IDX_FILE, 'utf8');
const restoreRepoFiles = () => {
  try { if (fs.readFileSync(SW_FILE, 'utf8') !== SW_ORIG) fs.writeFileSync(SW_FILE, SW_ORIG); } catch (e) {}
  try { if (fs.readFileSync(IDX_FILE, 'utf8') !== IDX_ORIG) fs.writeFileSync(IDX_FILE, IDX_ORIG); } catch (e) {}
};
for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143]]) process.on(sig, () => { restoreRepoFiles(); process.exit(code); });
async function launchBrowser() {
  // Browser STARTUP gets the harness's bounded retry: a cold
  // runner's first launch can die with no DevTools URL while
  // later launches work. Startup only - a dead browser fails.
  let wsUrl = null, lastLaunchErr = null;
  for (let attempt = 1; attempt <= 3 && !wsUrl; attempt++) {
    proc = spawn(CHROME, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--no-proxy-server',
      '--remote-debugging-port=0', '--disable-features=LocalNetworkAccessChecks', '--user-data-dir=' + PROFILE,
      '--window-size=420,900', 'about:blank'
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    try {
      wsUrl = await new Promise((res, rej) => {
        let buf = ''; let settled = false;
        const to = setTimeout(() => { if (!settled) { settled = true; rej(new Error('no devtools url')); } }, 25000);
        proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m && !settled) { settled = true; clearTimeout(to); res(m[1]); } });
        proc.on('exit', (code, sig) => { if (!settled) { settled = true; clearTimeout(to); rej(new Error('chrome exited before devtools (code ' + code + ', signal ' + sig + ')')); } });
      });
    } catch (e) {
      lastLaunchErr = e;
      console.log('CHROME LAUNCH attempt ' + attempt + ' of 3 failed: ' + String((e && e.message) || e).slice(0, 200));
      try { proc.kill('SIGKILL'); } catch (e2) {}
      if (attempt < 3) await sleep(300);
    }
  }
  if (!wsUrl) throw lastLaunchErr || new Error('chrome launch failed after 3 attempts');
  ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', async ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
    if (msg.method === 'Target.attachedToTarget') {
      const sid = msg.params.sessionId, type = msg.params.targetInfo.type;
      if (!sessions.has(sid)) {
        sessions.add(sid);
        const pats = type === 'service_worker'
          ? [{ urlPattern: '*cartocdn*', requestStage: 'Request' }, { urlPattern: '*github.io*', requestStage: 'Request' }, { urlPattern: '*jsdelivr*', requestStage: 'Request' }, { urlPattern: '*127.0.0.1:8077*', requestStage: 'Request' }]
          : [{ urlPattern: '*jsdelivr*', requestStage: 'Request' }, { urlPattern: '*cartocdn*', requestStage: 'Request' }, { urlPattern: '*github.io*', requestStage: 'Request' }];
        await send('Fetch.enable', { patterns: pats }, sid);
        console.log('attached:', type, 'fetch interception on');
      }
      return;
    }
    if (msg.method === 'Fetch.requestPaused') { fulfil(msg.sessionId, msg.params); return; }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.sessionId === PAGE_S) { consoleLog.push((msg.params.args || []).map(a => a.value !== undefined ? String(a.value) : (a.description || a.type)).join(' ')); }
    if (msg.method === 'Runtime.exceptionThrown' && msg.sessionId === PAGE_S) { const d = msg.params.exceptionDetails; consoleLog.push('EXCEPTION: ' + ((d.exception && d.exception.description) || d.text)); }
  });
  await send('Target.setAutoAttach', { autoAttach: true, flatten: true, waitForDebuggerOnStart: false });
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const att = await send('Target.attachToTarget', { targetId, flatten: true });
  PAGE_S = att.result.sessionId;
  await send('Page.enable', {}, PAGE_S);
  await send('Runtime.enable', {}, PAGE_S);
  await send('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 2, mobile: true }, PAGE_S);
  await send('Page.navigate', { url: 'http://127.0.0.1:8077/index.html' }, PAGE_S);
}
await launchBrowser();
async function evaluate(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, PAGE_S); if (r.result && r.result.exceptionDetails) return { error: JSON.stringify(r.result.exceptionDetails).slice(0, 300) }; return r.result && r.result.result ? r.result.result.value : undefined; }
const ev2 = async (code) => evaluate(code);
const poll = async (expr, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 30000)) { const v = await ev2(expr); if (v === true) return true; await sleep(500); } return false; };
// Settle core for every pack census: poll until the read holds
// still - mid-put copies are invisible to keys().
const SETTLE_CORE = `const settlePoll = async (read) => { let last = null, stableSince = 0, reads = 0; const t0 = Date.now();
  while (Date.now() - t0 < 30000) { const key = await read(); reads++; const now = Date.now();
  if (key !== last) { last = key; stableSince = now; }
  else if (now - t0 >= 3000 && now - stableSince >= 1000) return { key, settled: true, reads };
  await new Promise((res) => setTimeout(res, 200)); } return { key: last, settled: false, reads }; };
  const settledCount = async (oc) => { const r = await settlePoll(async () => String((await oc.keys()).length));
  return { n: Number(r.key), settled: r.settled, reads: r.reads }; };
  const settledState = async (oc) => { const read = async () => { const ks = await oc.keys();
  return JSON.stringify({ n: ks.length, flag: localStorage.getItem('snowroute.v5.packmig') }); };
  const r = await settlePoll(read); const v = JSON.parse(r.key); return { n: v.n, flag: v.flag, settled: r.settled, reads: r.reads }; };
  const settledKeys = async (oc) => { const read = async () => JSON.stringify((await oc.keys()).map((q) => q.url).sort());
  const r = await settlePoll(read); return { keys: JSON.parse(r.key), settled: r.settled, reads: r.reads }; };
  const settledCensus = async (oc) => { const read = async () => { const ks = (await oc.keys()).map((q) => q.url).sort();
  return JSON.stringify({ ks, flag: localStorage.getItem('snowroute.v5.packmig') }); };
  const r = await settlePoll(read); const v = JSON.parse(r.key); return { keys: v.ks, flag: v.flag, settled: r.settled, reads: r.reads }; };`;
// Node-side twin of the page settle core: same rule over an async read.
const settleRead = async (read, keyOf) => { let lastKey = null, lastValue, stableSince = 0, reads = 0; const t0 = Date.now();
  while (Date.now() - t0 < 30000) { const value = await read(); reads++; const key = keyOf(value); const now = Date.now();
    if (key !== lastKey) { lastKey = key; lastValue = value; stableSince = now; }
    else if (now - t0 >= 3000 && now - stableSince >= 1000) return { value, settled: true, reads }; await sleep(200); }
  return { value: lastValue, settled: false, reads }; };
await sleep(2000);
// Beta 1.53 (audit gap B08, closed): the battery's drives load the app from
// file:// where NO service worker can ever register, so the entire offline
// pipeline (worker, caches, preload counting) shipped untested end-to-end -
// which is how a CSP that blocked the worker reached Andrew's phone and his
// preload saved 0 of 894. This check serves the REAL built app over http,
// lets the REAL worker run, and proves the download actually stores files.
// Requires a server on 127.0.0.1:8077 serving the repo root (CI starts one).
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === 'UNSETTLED' ? 'UNSETTLED' : cond === true]);
console.log('boot glOk:', await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000));
ok('E1 app boots with the map active (http, real worker present)', await poll(`typeof glOk !== 'undefined' && glOk === true`, 5000));
ok('E2 service worker controls the page', await poll(`!!navigator.serviceWorker.controller`, 30000));
const swState = await ev2(`(async () => { const reg = await navigator.serviceWorker.getRegistration(); return JSON.stringify({ reg: !!reg, active: !!(reg && reg.active), swErr: window.__swErr || null }); })()`);
ok('E3 registration active, no registration error | ' + swState, (() => { try { const d = JSON.parse(swState); return d.reg && d.active && !d.swErr; } catch (e) { return false; } })());
await ev2(`document.getElementById('xPre').click()`);
ok('E4 preload completes with a saved count', await poll(`document.getElementById('xPreStat').textContent.includes('Offline maps: saved')`, 420000));
const stat = await ev2(`document.getElementById('xPreStat').textContent`);
const m = /saved (\d+) of (\d+)/.exec(stat || '');
ok('E5 saved >= 883 of 897 (the 2026-11-01 regression saved 0) | ' + stat, !!m && +m[1] >= OFFLINE_FIXTURE.count - 14 && +m[2] === OFFLINE_FIXTURE.count);
const countsOf = async () => ev2(`(async () => { const out = {}; for (const k of await caches.keys()) { const c = await caches.open(k); out[k] = (await c.keys()).length; } return JSON.stringify(out); })()`);
const counts = (await settleRead(countsOf, (s) => { try { return String(JSON.parse(s)['snowroute-offline-v1']); } catch (e) { return String(s); } })).value;
const packKeysExpr = `(async () => { const c = await caches.open('snowroute-offline-v1'); const ks = await c.keys(); return JSON.stringify(ks.map(r => r.url).sort()); })()`;
const capturePackKeysOnce = async () => JSON.parse(await ev2(packKeysExpr));
const capturePackKeys = async () => (await settleRead(capturePackKeysOnce, (ks) => JSON.stringify(ks))).value; // one pack-census capture, shared by E6b and its completion path (keysOf is defined further down)
let baseKeys = await capturePackKeys(); // the pristine post-preload PACK key set, captured before any zooming.
// Beta 1.94 (audit F-03): the preload writes into its own cache
// (snowroute-offline-v1), so this set is exactly the 897-file
// manifest - 633 tiles + 256 Noto Sans Regular glyph ranges + 8
// sprites. (Through 1.93 the pack shared snowroute-tiles-v1 and
// this census read 899: the manifest plus 2 opportunistic glyph
// files the live map fetched for boot-view labels - PROVEN
// 2026-11-03, work/e12b-probe. Those fetches now fall through
// to the browsing cache, so the pack census is exact.)
ok('E6 the offline pack cache really holds the files | ' + counts, (() => { try { return JSON.parse(counts)['snowroute-offline-v1'] >= OFFLINE_FIXTURE.count - 14; } catch (e) { return false; } })());
// E6b completion: a partial pack is a designed state (E5's
// bar), so a short first pass names its missing files and
// completes through the app's own re-press before exactness
// is judged. A file unreachable on both passes fails by name.
const missingOf = (ks) => { const have = new Set(ks); return [...FIX_SET].filter(u => !have.has(u)); };
let missing6 = missingOf(baseKeys);
if (missing6.length) {
  console.log('E6b first pass short by ' + missing6.length + ' of ' + OFFLINE_FIXTURE.count + ': ' + missing6.join(' , '));
  await ev2(`document.getElementById('xPre').click()`);
  await poll(`document.getElementById('xPreStat').textContent.includes('Offline maps: saved')`, 420000);
  baseKeys = await capturePackKeys();
  missing6 = missingOf(baseKeys);
}
ok('E6b the downloaded pack equals the Offline Contract v1 fixture set exactly (Phase 5: the app must match the contract, not itself) | base '
  + baseKeys.length + ' fixture ' + OFFLINE_FIXTURE.count + (missing6.length ? ' | still missing after the completion re-press: ' + missing6.join(' , ') : ''),
  baseKeys.length === FIX_SET.size && baseKeys.every(u => FIX_SET.has(u)));
// ---- Phase 3 (Beta 1.72): E1-E6 prove the files land in the cache. These
// prove the app actually LIVES on them: renders with the network dead, at
// every zoom it allows, across a worker upgrade and a mid-download death.
// E8: cold boot offline - shell, scripts, styles and tiles all from cache.
netOff = true;
await send('Page.reload', { ignoreCache: false }, PAGE_S);
ok('E8 offline cold boot renders the map from cache alone', (await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000)) && (await poll(`typeof tilesOk !== 'undefined' && tilesOk > 0`, 30000)));
// E9/E10: the wide zooms offline (the R04 gap: minZoom is 8, the preload
// stopped at z10 until 1.72). New tile data must still arrive - from cache.
const zoomProbe = async (z) => { const before = await ev2(`typeof tilesOk !== 'undefined' ? tilesOk : -1`); await ev2(`(() => { map.jumpTo({ zoom: ${z} }); return true; })()`); await sleep(5000); const after = await ev2(`typeof tilesOk !== 'undefined' ? tilesOk : -1`); const zoomNow = await ev2(`typeof map !== 'undefined' && map ? map.getZoom() : -1`); return [before, after, zoomNow]; }; // Beta 1.73 fix: GLM is the engine's CLOSURE variable, not a page global - the 1.72 probe's jumpTo silently threw on every run and the checks passed on load-settling alone. The probe now drives the real `map` global and reports the zoom it actually reached
// Beta 1.73 (audit C03): tilesOk rising proves tile EVENTS, not that the RIGHT
// tiles are cached. coverCheck computes the exact tiles covering the current
// view at the zoom band on screen and requires every one to be in the cache.
const coverCheck = async (z) => {
  const expr = '(async () => { const zz = [' + Math.floor(z) + ', ' + Math.ceil(z) + ']; const b = map.getBounds(); const tc = await caches.open(\'snowroute-offline-v1\'); const bc = await caches.open(\'snowroute-tiles-v1\'); const tpl = \'https://tiles.basemaps.cartocdn.com/v/20261026-01/vectortiles/carto.streets/v2/{z}/{x}/{y}.mvt\'; const xOf = (lng, k) => Math.floor((lng + 180) / 360 * Math.pow(2, k)); const yOf = (lat, k) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, k)); }; let need = 0, have = 0; for (const k of zz) { const xa = Math.max(xOf(b.getWest(), k), xOf(-79.75, k)), xb = Math.min(xOf(b.getEast(), k), xOf(-79.35, k)), ya = Math.max(yOf(b.getNorth(), k), yOf(44.05, k)), yb = Math.min(yOf(b.getSouth(), k), yOf(43.70, k)); for (let x = xa; x <= xb; x++) for (let y = ya; y <= yb; y++) { need++; const U = tpl.replace(\'{z}\', k).replace(\'{x}\', x).replace(\'{y}\', y); if (await tc.match(U) || await bc.match(U)) have++; } } return JSON.stringify({ need, have }); })()'; // Beta 1.94: a covering tile counts when it is in EITHER cache - the worker serves the pack first and the browsing cache second, so coverage is the union
  try { return JSON.parse(await ev2(expr)); } catch (e) { return { need: -1, have: -1 }; }
};
const keysOf = async () => { const s = await ev2(`(async () => { const tc = await caches.open('snowroute-offline-v1'); const ks = await tc.keys(); return JSON.stringify(ks.map(k => k.url).sort()); })()`); try { return JSON.parse(s); } catch (e) { return []; } }; // Beta 1.94: the pack census - the preload's own cache (E12/E15/E16 partial-and-resume arithmetic is about the pack)
tileReqs.length = 0;
const zp9 = await zoomProbe(8.4);
ok('E9 offline at zoom 8.4, basemap tiles still arrive (from cache) | tilesOk ' + zp9[0] + ' -> ' + zp9[1] + ' zoomNow ' + zp9[2], zp9[1] > zp9[0] && Math.abs(zp9[2] - 8.4) < 0.3);
const cov9 = await coverCheck(8.4); const fail9 = tileReqs.filter(t => t.failed && inPreload(t)).length;
ok('E9b (C03) every in-box tile the z8.4 view needs is in the offline cache and no in-box tile request failed | need ' + cov9.need + ' have ' + cov9.have + ' failedPreload ' + fail9, cov9.need > 0 && cov9.have === cov9.need && fail9 === 0);
// (E10 reload-isolates like E9's fresh boot did: chained off E9 instead, the
// z9 tiles E9 loaded would still cover the view and no new arrival could ever
// be observed - the first local run failed exactly that way, 4 -> 4, with the
// map rendering fine throughout.)
await send('Page.reload', { ignoreCache: false }, PAGE_S);
await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000);
tileReqs.length = 0;
const zp10 = await zoomProbe(9.4);
ok('E10 offline at zoom 9.4, basemap tiles still arrive (from cache) | tilesOk ' + zp10[0] + ' -> ' + zp10[1] + ' zoomNow ' + zp10[2], zp10[1] > zp10[0] && Math.abs(zp10[2] - 9.4) < 0.3);
const cov10 = await coverCheck(9.4); const fail10 = tileReqs.filter(t => t.failed && inPreload(t)).length;
ok('E10b (C03) every in-box tile the z9.4 view needs is in the offline cache and no in-box tile request failed | need ' + cov10.need + ' have ' + cov10.have + ' failedPreload ' + fail10, cov10.need > 0 && cov10.have === cov10.need && fail10 === 0);
// E10c (audit section 11): the day/night swap is a local style change over
// embedded styles (Beta 1.33) - prove it also works with the network dead.
tileReqs.length = 0;
const nightWas = await ev2(`document.body.classList.contains('night')`);
await ev2(`document.getElementById('nightBtn').click()`);
await sleep(3000);
const nightNow = await ev2(`document.body.classList.contains('night')`);
const themeFail = tileReqs.filter(t => t.failed && inPreload(t)).length;
ok('E10c day/night switch works fully offline | night ' + nightWas + ' -> ' + nightNow + ' failedPreloadReqs ' + themeFail, nightWas !== nightNow && themeFail === 0 && (await ev2(`typeof glOk !== 'undefined' && glOk === true`)) === true);
await ev2(`document.getElementById('nightBtn').click()`);
await sleep(1500);
// E11: a worker upgrade takes over without taking the saved maps with it.
netOff = false;
const swFile = new URL('../../sw.js', import.meta.url);
const swOrig = fs.readFileSync(swFile, 'utf8');
let upgraded = false;
try {
  fs.writeFileSync(swFile, swOrig + '\n// e2e phase-3 upgrade probe (byte change only)\n');
  await ev2(`(() => { window.__ctl = false; navigator.serviceWorker.addEventListener('controllerchange', () => { window.__ctl = true; }); return true; })()`);
  await ev2(`(async () => { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); return true; })()`);
  upgraded = await poll(`window.__ctl === true`, 45000);
} finally { fs.writeFileSync(swFile, swOrig); }
const counts2 = await ev2(`(async () => { const out = {}; for (const k of await caches.keys()) { const c = await caches.open(k); out[k] = (await c.keys()).length; } return JSON.stringify(out); })()`);
ok('E11 worker upgrade takes over and the offline pack cache survives (the 1.94 keep-list) | upgraded ' + upgraded + ' ' + counts2, upgraded && (() => { try { return JSON.parse(counts2)['snowroute-offline-v1'] >= 883; } catch (e) { return false; } })());
// E14 (Beta 1.73, audit C02): a TRUE cold boot offline. E8 reloads inside a
// live browser; this kills the process entirely and relaunches on the SAME
// persisted profile with the network dead from the first instant - the
// closest a test rig gets to a phone cold-starting in a dead zone.
netOff = true;
proc.kill('SIGKILL');
await sleep(1500);
for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) { try { fs.rmSync(PROFILE + '/' + f, { force: true }); } catch (e) {} }
await launchBrowser();
ok('E14 cold-process offline boot renders the map from the persisted profile alone', (await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000)) && (await poll(`typeof tilesOk !== 'undefined' && tilesOk > 0`, 30000)) && (await poll(`!!navigator.serviceWorker.controller`, 30000)));
netOff = false;

// E12 (REBUILT Beta 1.73, audit C01): the 1.72 version of this test ran against
// the cache E4 had ALREADY filled, so its "interruption" proved nothing about
// a partial cache. Now the download starts from an EMPTY tile cache with tile
// responses throttled, a PARTIAL count is verified on disk, the page dies, and
// the resume must restore the full PRELOAD MANIFEST (897 files) and lose nothing the interrupted download had already stored. (Since Beta 1.94 baseKeys IS the manifest exactly - the pack has its own cache; through 1.93 the census ran 899 with 2 opportunistic glyph fetches mixed in. E15b asserts this same contract shape.)
const waitPartial = async () => { let n = 0; const t0 = Date.now(); while (Date.now() - t0 < 300000) { n = (await keysOf()).length; if (n >= 600) break; await sleep(700); } return n; };
await ev2(`(async () => { await caches.delete('snowroute-tiles-v1'); await caches.delete('snowroute-offline-v1'); return true; })()`);
tileDelayMs = 150;
await ev2(`document.getElementById('xPre').click()`);
const partial = await waitPartial();
const partialKeys = await keysOf();
ok('E12a the download was verifiably partial when the page died | cached ' + partial + ' of ' + baseKeys.length, partial >= 300 && partial <= baseKeys.length - 150);
await send('Page.reload', { ignoreCache: false }, PAGE_S);
await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000);
tileDelayMs = 0;
await ev2(`document.getElementById('xPre').click()`);
ok('E12 preload interrupted by a page death still completes afterwards', await poll(`document.getElementById('xPreStat').textContent.includes('Offline maps: saved')`, 420000));
const stat2 = await ev2(`document.getElementById('xPreStat').textContent`);
const m2 = /saved (\d+) of (\d+)/.exec(stat2 || '');
const keysAfter = (await settleRead(keysOf, (ks) => JSON.stringify(ks))).value;
const noLoss12 = partialKeys.every(u => keysAfter.includes(u));
ok('E12b the resumed download restores the full preload set (897) and loses nothing the interruption stored | ' + stat2 + ' | keys ' + keysAfter.length + ' (base ' + baseKeys.length + ' = the pack exactly)', !!m2 && +m2[1] === OFFLINE_FIXTURE.count && +m2[2] === OFFLINE_FIXTURE.count && noLoss12 && keysAfter.length >= OFFLINE_FIXTURE.count);
// E15 (audit C01-T4): a dead-network BURST mid-download. The app's per-file
// failure handling skips what it cannot fetch and reports the short count
// honestly; a clean re-run must then restore the exact full set.
await ev2(`(async () => { await caches.delete('snowroute-tiles-v1'); await caches.delete('snowroute-offline-v1'); return true; })()`);
tileDelayMs = 150;
await ev2(`document.getElementById('xPre').click()`);
const partial15 = await waitPartial();
netOff = true;
await sleep(6000);
netOff = false;
tileDelayMs = 0;
await poll(`document.getElementById('xPreStat').textContent.includes('Offline maps: saved')`, 420000);
const statF = await ev2(`document.getElementById('xPreStat').textContent`);
const mF = /saved (\d+) of (\d+)/.exec(statF || '');
ok('E15a a dead-network burst leaves the download short, honestly reported | partial ' + partial15 + ' then ' + statF, !!mF && +mF[1] < OFFLINE_FIXTURE.count && +mF[2] === OFFLINE_FIXTURE.count);
const keysMid = (await settleRead(keysOf, (ks) => JSON.stringify(ks))).value;
await ev2(`document.getElementById('xPre').click()`);
const rerunOk = await poll(`document.getElementById('xPreStat').textContent.includes('saved ' + ${OFFLINE_FIXTURE.count} + ' of ' + ${OFFLINE_FIXTURE.count})`, 420000);
const keysFinal = (await settleRead(keysOf, (ks) => JSON.stringify(ks))).value;
const noLoss = keysMid.every(u => keysFinal.includes(u));
ok('E15b the re-run restores the full preload set and loses nothing | rerun ' + rerunOk + ' keys ' + keysFinal.length + ' burst survivors ' + keysMid.length, rerunOk && noLoss && keysFinal.length >= OFFLINE_FIXTURE.count); // the preload's contract is the 897 files (baseKeys, exactly, since the 1.94 pack cache), and this section's page never reloads, so the sound claims are: full 897 restored, nothing the burst left behind lost
// E16 (Beta 1.74, audit D02): PROCESS death mid-download. E12 kills the page
// (a navigation); this kills the whole browser while the download is
// genuinely incomplete, relaunches on the SAME persisted profile, and the
// resumed download must restore the full set - the saved maps and the app's
// state have to survive a process kill, not just a reload.
await ev2(`(async () => { await caches.delete('snowroute-tiles-v1'); await caches.delete('snowroute-offline-v1'); return true; })()`);
tileDelayMs = 150;
await ev2(`document.getElementById('xPre').click()`);
const partial16 = await waitPartial();
const partialKeys16 = await keysOf();
ok('E16a the download was verifiably partial when the process died | cached ' + partial16 + ' of ' + baseKeys.length, partial16 >= 300 && partial16 <= baseKeys.length - 150);
tileDelayMs = 0;
proc.kill('SIGKILL');
await sleep(1500);
for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) { try { fs.rmSync(PROFILE + '/' + f, { force: true }); } catch (e) {} }
await launchBrowser();
const backOk = (await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000)) && (await poll(`!!navigator.serviceWorker.controller`, 30000));
await ev2(`document.getElementById('xPre').click()`);
const stat16 = await poll(`document.getElementById('xPreStat').textContent.includes('saved ' + ${OFFLINE_FIXTURE.count} + ' of ' + ${OFFLINE_FIXTURE.count})`, 420000);
const keysAfter16 = (await settleRead(keysOf, (ks) => JSON.stringify(ks))).value;
const noLoss16 = partialKeys16.every(u => keysAfter16.includes(u));
ok('E16 process killed mid-download: relaunch on the same profile and the resumed download restores the full preload set (897) and loses nothing the kill left stored | back ' + backOk + ' keys ' + keysAfter16.length + ' (base ' + baseKeys.length + ' = the pack exactly)', backOk && stat16 && noLoss16 && keysAfter16.length >= OFFLINE_FIXTURE.count);
// E18 (Beta 1.94, audit F-03): the browsing cache's FIFO eviction can never
// evict the downloaded pack. Flood snowroute-tiles-v1 past its 3000 cap from
// the page, then fetch fresh tiles THROUGH the worker in small batches,
// reading the count after each batch: the worker's trim fires at least every
// 25 puts and cuts to exactly 3000, so a reading at/under 3024 must appear
// within a few batches (a single end-state reading is racy - the trim can
// fire mid-flood while the page-side puts keep landing, as the first CI run
// of this check showed: pack intact at 897/897, count caught at 3126).
// Beta 1.285 (issue #175): the cap counts VECTOR TILES ONLY, so the flood
// uses the realistic CARTO .mvt shape (the same correction F-03's fixture
// took in sw.test) and the reading below counts tile keys - the quantity
// the policy actually caps; glyphs/sprites/styles resident in the cache
// are exempt from the trim and no longer pollute the observation. With
// the old extensionless flood this check failed on the 1.285 worker
// (trim observed at -1: exempt entries are never counted or cut, so the
// total count never fell to the threshold). The flood's y (2000) is
// DISJOINT from the trigger loop's template (y=1490): a first attempt
// flooded the template's own row, so every trigger fetch was a cache
// hit - cacheFirst returns hits before bumpTileCount, no trim could
// ever fire, and the check failed at -1 again (gate attempt 2; Codex
// flagged the same collision as a P1 on that head).
await ev2(`(async () => { const tc = await caches.open('snowroute-tiles-v1'); const res = new Response('x'); for (let i = 0; i < 3100; i++) await tc.put('https://tiles.basemaps.cartocdn.com/v/20261026-01/vectortiles/carto.streets/v2/12/' + i + '/2000.mvt', res.clone()); return true; })()`);
let trimSeen = -1;
for (let batch = 0; batch < 60 && trimSeen < 0; batch++) {
  await ev2(`(async () => { const tpl = 'https://tiles.basemaps.cartocdn.com/v/20261026-01/vectortiles/carto.streets/v2/12/{x}/1490.mvt'; for (let i = 0; i < 5; i++) { try { await fetch(tpl.replace('{x}', ${1140 + batch * 5} + i)); } catch (e) {} } return true; })()`);
  const n = JSON.parse(await ev2(`(async () => { const tc = await caches.open('snowroute-tiles-v1'); return JSON.stringify((await tc.keys()).filter(k => new URL(k.url).pathname.endsWith('.mvt')).length); })()`));
  if (n <= 3024) trimSeen = n;
}
const e18 = JSON.parse(await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); const base = ${JSON.stringify(baseKeys)}; let have = 0; for (const u of base) { if (await oc.match(u)) have++; } return JSON.stringify({ have }); })()`));
ok('E18 browsing-cache eviction (flooded past its tile cap, tile trim observed at ' + trimSeen + ') leaves the downloaded pack untouched | pack ' + e18.have + ' of ' + baseKeys.length, e18.have === baseKeys.length && trimSeen > 0);
// E17 (Beta 1.74 audit E02): process death vs APP STATE. E14/E16 prove the
// map cache survives a kill; this proves the WORK does: an open clean, its
// session marker, marked streets and the GPS trail, all written through the
// app's own entry points (startClean, markDone, togglePiece, saveTrail),
// must come back byte-for-byte after the process dies - the phone case is
// iOS killing the app mid-clean. E17b is the audit's caveat made concrete:
// a marker whose write FAILED just before the kill was never persisted, so
// it is expected lost - what must survive is a consistent app that boots
// clean and saves normally afterwards (the sess flush retries every 15 s,
// so the kill lands well inside that window, before any retry can succeed).
// Both kills wait 10 s after the writes: browser local storage commits to
// disk asynchronously, and a kill inside the commit window loses writes
// that were correctly made - the first version of this test killed at
// 0.5 s and measured exactly that. A real clean runs for tens of minutes
// before any kill, so its writes are long committed; the wait models that,
// it does not hide an app defect (verified by probe: with the settle, every
// key survives byte-for-byte; without it, the browser had not yet stored
// them at all).
const loadRouteE2E = async () => { await poll(`(function(){ if (typeof routeLoaded !== 'undefined' && !routeLoaded && typeof loadRoute === 'function') { try { loadRoute('5w'); } catch (e) {} } return typeof routeLoaded !== 'undefined' && routeLoaded === true; })()`, 60000); await poll(`typeof map === 'undefined' || !map || !map.isMoving()`, 25000); }; // Beta 1.76: app state loads when a route is picked - E17's entry points (startClean, markDone) and state reads need the route loaded, including after each process-kill relaunch. Beta 1.77: also wait out the pick's intro flight.
const snapState = async () => JSON.parse(await ev2(`(() => { const out = {}; for (const k of ['start', 'sess', 'sides', 'done', 'times', 'via', 'trail']) out[k] = lsGet(LS[k]); out.app = JSON.stringify({ run: runStart, sess: trailSessions.slice(), velmar: pieces.Velmar[0], astona: pieces.Astona[0], done: Array.from(doneSet).sort(), trailN: trail.length }); return JSON.stringify(out); })()`));
// Phase 1 hygiene (architecture scan 2026-11-04, N4): the scenario runs as an
// attempt, and a failed attempt earns exactly ONE retry when - and only when -
// its failure carries the kill-vs-commit race signature: MONOTONE LOSS. Every
// differing key is absent, emptied, or a strict prefix of its pre-kill value,
// and the app summary's counts only ever drop (its run stamp surviving or itself lost) - the
// two signatures the flake log documents (partial last-writes loss on
// 2026-11-04 run 41885400454 attempt 1; wholesale-empty on attempt 2). A
// mutation, a gain, a changed run, or a second failure is a hard FAIL: the
// retry exists so the platform's asynchronous storage commit stops blocking
// release gates, never to forgive an app defect. Each attempt starts from a
// wiped localStorage so attempts are independent and self-relative.
const attemptE17 = async () => {
  await ev2(`(() => { try { const ks = []; for (let i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i)); for (const k of ks) if (k && k.startsWith('snowroute.5w.') && k !== LS.pre) localStorage.removeItem(k); } catch (e) {} return true; })()`); // wipe ONLY this route's state keys: a blanket localStorage.clear() also killed the preload record (LS.pre), which silently disabled migratePack for the rest of the run and failed E19/E20/E21 on run 41920672848 - the migration is gated on that record (app4 migratePack: no record = skip)
  await send('Page.reload', { ignoreCache: false }, PAGE_S);
  await sleep(1200);
  await loadRouteE2E();
  await ev2(`(() => { startClean(); markDone('Velmar', 'tap'); togglePiece('Astona', 0, 0); const t0 = Math.floor(Date.now() / 1000); trail = [[43.82, -79.56, t0], [43.8201, -79.56, t0 + 30], [43.8202, -79.56, t0 + 60]]; saveTrail(); return true; })()`);
  await ev2(`(() => { try { flushAux(true); } catch (e) {} return true; })()`); // quiesce the app's writers first (the flake-log prescription after E17's repeated kill-vs-commit races: settle BEFORE the snapshot, not after)
  await sleep(10000); // storage-commit settle BEFORE snapBefore (Beta 1.95 hardening; the snapshot is then read from committed storage and the kill follows immediately)
  const before = await snapState();
  const aOk = !!before.start && JSON.parse(before.sess).length >= 1 && JSON.parse(before.app).velmar === 3 && JSON.parse(before.app).astona === 1 && JSON.parse(before.app).done.includes('Velmar') && JSON.parse(before.app).trailN === 3;
  proc.kill('SIGKILL');
  await sleep(1500);
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) { try { fs.rmSync(PROFILE + '/' + f, { force: true }); } catch (e) {} }
  await launchBrowser();
  const backOk = (await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000)) && (await poll(`!!navigator.serviceWorker.controller`, 30000));
  await loadRouteE2E();
  const after = await snapState();
  const diag = JSON.parse(await ev2(`(() => JSON.stringify({ lsStart: LS.start, mig: localStorage.getItem('snowroute.5w.v2.migrated'), slotStart: localStorage.getItem('snowroute.5w.v5.start'), legacyStart: localStorage.getItem('snowroute.v5.start'), slotSides: (localStorage.getItem('snowroute.5w.v5.sides') || '').length, legacySides: (localStorage.getItem('snowroute.v5.sides') || '').length }))()`));
  const keys = ['start', 'sess', 'sides', 'done', 'times', 'via', 'trail'];
  const diff = keys.filter(k => before[k] !== after[k]).map(k => k + '[' + (before[k] || '').length + '->' + (after[k] || '').length + ']').join(' ') + (before.app !== after.app ? ' appDIFF before=' + before.app + ' after=' + after.app : '');
  const pass = backOk && keys.every(k => before[k] === after[k]) && before.app === after.app;
  const lossOnly = isRaceLoss(before, after, backOk, aOk); // the judge lives in race-loss.mjs and is fixture-proven by selftest-race-loss.mjs before it may judge a run (its first version misjudged the wholesale-empty signature on run 41919355118 - the run stamp is itself lost there; fixture F2 is that case's regression test)
  return { before, after, diag, diff, aOk, pass, lossOnly };
};
const e17r1 = await attemptE17();
ok('E17a the clean state was persisted through the app save paths before the kill | sess ' + e17r1.before.sess + ' app ' + e17r1.before.app, e17r1.aOk);
if (e17r1.pass) {
  ok('E17 persisted app state survives process death byte-for-byte and reloads identically | back true', true);
} else if (e17r1.lossOnly) {
  const e17r2 = await attemptE17();
  ok('E17 persisted app state survives process death byte-for-byte and reloads identically | attempt 1 carried the kill-vs-commit race signature (monotone loss: ' + e17r1.diff + '), retried once per the Phase 1 N4 rule | attempt 2 ' + (e17r2.pass ? 'clean' : 'FAILED | DIFF ' + e17r2.diff + ' | DIAG ' + JSON.stringify(e17r2.diag)), e17r2.pass);
} else {
  ok('E17 persisted app state survives process death byte-for-byte and reloads identically | back ' + e17r1.pass + (e17r1.diff ? ' | DIFF ' + e17r1.diff : '') + ' | DIAG ' + JSON.stringify(e17r1.diag), false);
}
const e17b = JSON.parse(await ev2(`(() => { window.__lsSet = lsSet; lsSet = (k, v) => k === LS.sess ? false : window.__lsSet(k, v); startClean(); return JSON.stringify({ marker: Math.floor(runStart / 1000), run: runStart, dirty: writePending('sess'), stored: JSON.parse(lsGet(LS.sess) || '[]') }); })()`));
ok('E17b setup: the marker write failed pre-kill, retry armed, marker not persisted | marker ' + e17b.marker + ' dirty ' + e17b.dirty, e17b.dirty === true && !e17b.stored.includes(e17b.marker));
await sleep(10000); // commit settle for the run state the start DID save (the marker's 15 s retry stays stubbed and keeps failing, so it remains unpersisted)
proc.kill('SIGKILL');
await sleep(1500);
for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) { try { fs.rmSync(PROFILE + '/' + f, { force: true }); } catch (e) {} }
await launchBrowser();
const backOk17b = (await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000)) && (await poll(`!!navigator.serviceWorker.controller`, 30000));
await loadRouteE2E();
const e17bAfter = JSON.parse(await ev2(`(() => { const before = { run: runStart, sess: JSON.parse(lsGet(LS.sess) || '[]') }; startClean(); const after = { sess: JSON.parse(lsGet(LS.sess) || '[]'), marker: Math.floor(runStart / 1000), dirty: writePending('sess') }; return JSON.stringify({ before, after }); })()`));
ok('E17b after the kill: persisted run state intact, the never-persisted marker absent (expected loss), and a fresh start saves cleanly | ' + JSON.stringify(e17bAfter), backOk17b && e17bAfter.before.run === e17b.run && !e17bAfter.before.sess.includes(e17b.marker) && e17bAfter.after.sess.includes(e17bAfter.after.marker) && e17bAfter.after.dirty === false);
// E24 (test-suite restructure, 2026-11-09): drive119's coverage, folded in -
// 119 was deleted on the strength of this block existing. What 119 alone
// proved: a mark MADE while offline survives another browser-process
// restart. E14 cold-relaunches offline but marks nothing; E17's marks are
// made ONLINE before its kill. So: cold-relaunch OFFLINE on this profile,
// mark through the app's own save path (togglePiece), SIGKILL, relaunch
// OFFLINE again - the offline-made mark must be present, in memory and in
// storage. (119's other claims - offline boot, seeded progress visible
// offline, completion offline - are E14/E17's and this block's premise.)
netOff = true;
proc.kill('SIGKILL');
await sleep(1500);
for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) { try { fs.rmSync(PROFILE + '/' + f, { force: true }); } catch (e) {} }
await launchBrowser();
const backOff24 = (await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000)) && (await poll(`!!navigator.serviceWorker.controller`, 30000));
await loadRouteE2E();
const mark24 = JSON.parse(await ev2(`(() => { const n = STREETNAMES.find(x => STRETCH[x].parts.length === 1); const before = pieces[n][0]; togglePiece(n, 0, 0); const stored = (JSON.parse(localStorage.getItem(LS.sides))).p[n][0]; return JSON.stringify({ n, before, expected: before ^ 1, stored }); })()`));
ok('E24a (ex-drive119) cold-booted OFFLINE on the persisted profile, a mark made through the app save path lands in storage | ' + JSON.stringify(mark24), backOff24 === true && mark24.stored === mark24.expected);
await ev2(`(() => { try { flushAux(true); } catch (e) {} return true; })()`); // quiesce the writers, then the E17 commit settle, before the kill
await sleep(10000);
proc.kill('SIGKILL');
await sleep(1500);
for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) { try { fs.rmSync(PROFILE + '/' + f, { force: true }); } catch (e) {} }
await launchBrowser();
const backOff24b = (await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000)) && (await poll(`!!navigator.serviceWorker.controller`, 30000));
await loadRouteE2E();
const after24 = JSON.parse(await ev2(`(() => { const n = ${JSON.stringify(mark24.n)}; return JSON.stringify({ v: pieces[n][0], stored: (JSON.parse(localStorage.getItem(LS.sides))).p[n][0] }); })()`));
ok('E24b (ex-drive119) the OFFLINE-MADE mark survives a second process restart, still offline - in the loaded state and in storage | ' + JSON.stringify(after24), backOff24b === true && after24.v === mark24.expected && after24.stored === mark24.expected);
netOff = false;
// ---- E19/E20 (Beta 1.95, deep audit SR-194-05/06): the one-time pack
// migration copies ONLY the deterministic preload manifest, verifies the
// destination before it may call itself done, and retries on a later
// attempt when a copy fails. 1.94 copied EVERY browsing-cache key (strays
// included) through a catch-all that set the completion flag
// unconditionally, so a partial copy was marked complete forever.
try {
  await ev2(`(async () => { const sample = ${JSON.stringify(baseKeys.filter(u => u.includes('tiles.basemaps.cartocdn.com')).slice(0, 3))}; const junk = ['https://tiles.basemaps.cartocdn.com/junk/e19-a', 'https://tiles.basemaps.cartocdn.com/junk/e19-b']; await caches.delete('snowroute-offline-v1'); const tc = await caches.open('snowroute-tiles-v1'); for (const u of sample.concat(junk)) await tc.put(u, new Response('x')); localStorage.removeItem('snowroute.v5.packmig'); return true; })()`);
  await send('Page.reload', { ignoreCache: false }, PAGE_S); await sleep(1200);
  await sleep(1500);
  await loadRouteE2E();
  const mig19 = JSON.parse(await ev2(`(async () => JSON.stringify(await migratePack()))()`)); // Phase 1 (2026-11-04): drive the migration EXPLICITLY and await its return (E20's pattern) instead of censusing the fire-and-forget boot migration mid-flight. The boot pass over ~897 manifest entries against a flooded ~3,000-entry browsing cache (E18's eviction flood leaves only a few dozen manifest tiles in TILES) outlasted every poll window on the 2026-11-04 branch runs - n=3 / flag-null on 41920672848 + 41921688086; a diagnostic explicit call on 41924197280 completed and set the flag at once, proving the migration contract sound and the OBSERVATION racy. The seeded tiles make n >= 3 deterministic; the flag still follows verification.
  let mig19b = null;
  if (!mig19.ok) {
    await settleRead(keysOf, (ks) => JSON.stringify(ks)); // quiesce: the failed pass's commits land before the retry (E20's completion pattern)
    mig19b = JSON.parse(await ev2(`(async () => JSON.stringify(await migratePack()))()`));
  }
  const flag19 = await poll(`localStorage.getItem('snowroute.v5.packmig') === ${JSON.stringify(FIX_FP)}`, 30000);
  const e19 = JSON.parse(await ev2(`(async () => { ${SETTLE_CORE} const oc = await caches.open('snowroute-offline-v1'); const c = await settledCensus(oc);
    const man = new Set(${JSON.stringify([...FIX_SET])}); return JSON.stringify({ n: c.keys.length, outside: c.keys.filter(k => !man.has(k)).length,
    junk: c.keys.filter(k => k.includes('/junk/')).length, flag: c.flag, fp: ${JSON.stringify(FIX_FP)}, settled: c.settled, reads: c.reads }); })()`));
  ok('E19 pack migration is bounded by the manifest: every pack entry is a manifest URL, seeded strays stay out, the seeded manifest tiles arrive, the flag follows verification (Beta 1.95, SR-194-05/06) | '
    + JSON.stringify(e19) + ' | mig ' + JSON.stringify(mig19) + (mig19b ? ' retry ' + JSON.stringify(mig19b) : '') + ' flagPoll ' + flag19,
    e19.outside === 0 && e19.junk === 0 && e19.n >= 3 && e19.flag === e19.fp && (mig19.ok === true || (mig19b !== null && mig19b.ok === true)));
} catch (e) { ok('E19 pack migration manifest-bounded + verified (Beta 1.95, SR-194-05/06) | threw ' + String(e).slice(0, 150), false); }
try {
  const hasFn = await ev2(`typeof migratePack === 'function'`);
  // E20 hardening (2026-11-04, flake-log root cause): QUIESCE the pack migration
  // before this scenario touches anything. The boot pass fired by E19's reload
  // is a slow full sweep (~897 manifest URLs against the flooded browsing cache)
  // and was still in its copy phase during r1/r2 in the three recorded flakes:
  // a URL mid-put reads as TILES-present / OFFLINE-absent to r2's verify sweep,
  // which honestly returns not-ok (everything landed, flag null). Clear the
  // flag, reload so exactly one boot pass runs, and wait for ITS completion
  // signal - the flag is written only at the very end of a verified pass, so
  // flag === fingerprint here proves no pass is in flight and r1/r2 run
  // deterministically. A timeout fails E20 naming the quiesce, not a phantom r2.
  await ev2(`(() => { localStorage.removeItem('snowroute.v5.packmig'); return true; })()`);
  await send('Page.reload', { ignoreCache: false }, PAGE_S); await sleep(1200);
  await loadRouteE2E();
  const q20 = await poll(`localStorage.getItem('snowroute.v5.packmig') === ${JSON.stringify(FIX_FP)}`, 300000);
  await ev2(`(async () => { const sample = ${JSON.stringify(baseKeys.filter(u => u.includes('tiles.basemaps.cartocdn.com')).slice(0, 3))}; await caches.delete('snowroute-offline-v1'); const tc = await caches.open('snowroute-tiles-v1'); for (const u of sample) { if (!(await tc.match(u))) await tc.put(u, new Response('x')); } localStorage.removeItem('snowroute.v5.packmig'); return true; })()`);
  await ev2(`(() => { const realOpen = CacheStorage.prototype.open.bind(caches); let n = 0; window.__e20FailedUrl = null;
    caches.open = async (name) => { const c = await realOpen(name); if (name !== 'snowroute-offline-v1') return c;
    return new Proxy(c, { get(t, p) { if (p === 'put') return async (rq, rs) => { n++;
    if (n === 2) { try { window.__e20FailedUrl = new URL(typeof rq === 'string' ? rq : rq.url).href; } catch (e) {} throw new Error('injected pack write failure'); }
    return t.put(rq, rs); }; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } }); };
    window.__restoreOpen = () => { caches.open = realOpen; }; return true; })()`);
  const r1 = JSON.parse(await ev2(`(async () => { ${SETTLE_CORE} const r = await migratePack(); const oc = await caches.open('snowroute-offline-v1');
    const c = await settledCensus(oc); return JSON.stringify({ ok: !!(r && r.ok), why: (r && r.why) || null, failed: (r && r.failed) || 0,
    keys: c.keys, settled: c.settled, reads: c.reads, flag: c.flag, failedUrl: window.__e20FailedUrl || null }); })()`));
  await ev2(`(() => { window.__restoreOpen(); return true; })()`);
  const t1raw = JSON.parse(await ev2(`(async () => { ${SETTLE_CORE} const tc = await caches.open('snowroute-tiles-v1'); const k = await settledKeys(tc);
    return JSON.stringify({ keys: k.keys, settled: k.settled, reads: k.reads }); })()`));
  const t1 = t1raw.keys.filter(u => FIX_SET.has(u)); // the recoverable set, censused before the retry: everything the retry must land
  const r2 = JSON.parse(await ev2(`(async () => { ${SETTLE_CORE} const r = await migratePack(); const oc = await caches.open('snowroute-offline-v1');
    const c = await settledCensus(oc); return JSON.stringify({ ok: !!(r && r.ok), why: (r && r.why) || null, failed: (r && r.failed) || 0,
    keys: c.keys, settled: c.settled, reads: c.reads, flag: c.flag, fp: ${JSON.stringify(FIX_FP)} }); })()`));
  const set1 = new Set(r1.keys), set2 = new Set(r2.keys);
  const lost = r1.keys.filter(u => !set2.has(u));
  const unrecovered = t1.filter(u => !set2.has(u));
  const extras = r2.keys.filter(u => !set1.has(u) && u !== r1.failedUrl);
  const outside = r2.keys.filter(u => !FIX_SET.has(u));
  const extraInTiles = extras.length === 0 ? {} : JSON.parse(await ev2(`(async () => { const tc = await caches.open('snowroute-tiles-v1'); const out = {};
    for (const u of ${JSON.stringify(extras)}) out[u] = !!(await tc.match(u)); return JSON.stringify(out); })()`));
  const extrasUnaccounted = extras.filter(u => !FIX_SET.has(u) || !extraInTiles[u]);
  // Live map fetches can grow the recoverable set between passes.
  const cl = { quiesced: q20 === true, fn: hasFn === true, failUnset: r1.ok === false && r1.failed === 1 && r1.flag === null,
    bitExactly: !!r1.failedUrl && FIX_SET.has(r1.failedUrl) && !set1.has(r1.failedUrl) && t1.includes(r1.failedUrl),
    retryVerified: r2.ok === true && r2.flag === r2.fp, noneLost: lost.length === 0,
    recovered: !!r1.failedUrl && set2.has(r1.failedUrl), allRecoverable: unrecovered.length === 0,
    extrasAccounted: extrasUnaccounted.length === 0, manifestBounded: outside.length === 0,
    settled: r1.settled === true && r2.settled === true && t1raw.settled === true };
  const e20pass = Object.values(cl).every(v => v === true);
  ok('E20 a failed pack copy leaves the flag UNSET and a retry completes the migration: nothing landed is lost, the failed copy recovers, '
    + 'every recoverable entry lands, and extras are manifest tiles the live map fetched meanwhile (Beta 1.95, SR-194-05) | clauses ' + JSON.stringify(cl)
    + ' | r1 {ok:' + r1.ok + ', failed:' + r1.failed + ', n:' + r1.keys.length + ', flag:' + r1.flag + ', failedUrl:' + r1.failedUrl + '}'
    + ' r2 {ok:' + r2.ok + ', n:' + r2.keys.length + ', flag:' + r2.flag + ', extras:' + extras.length + '}'
    + ' lost ' + JSON.stringify(lost) + ' unrecovered ' + JSON.stringify(unrecovered) + ' extrasUnaccounted ' + JSON.stringify(extrasUnaccounted)
    + ' outside ' + JSON.stringify(outside), e20pass);
} catch (e) { ok('E20 pack migration failure leaves flag unset, retry completes (Beta 1.95, SR-194-05) | threw ' + String(e).slice(0, 150), false); }

// E21 (Beta 1.96, audit-2 N-1): the download cleanup must delete a browsing
// copy ONLY when the pack copy is confirmed. 1.95 deleted every manifest URL
// from the browsing cache unconditionally - a failed pack write (quota) lost
// BOTH copies of a fetched file. Force one pack put to fail during a real
// re-download: the file must stay out of the pack, the count must say so,
// and its browsing copy must SURVIVE.
try {
  await loadRouteE2E();
  const target = JSON.parse(await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); const ks = (await oc.keys()).map(r => r.url); return JSON.stringify(ks.find(u => u.includes('tiles.basemaps.cartocdn.com')) || null); })()`));
  if (!target) throw new Error('no pack tile available to target');
  await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); const tc = await caches.open('snowroute-tiles-v1'); const hit = await oc.match(${JSON.stringify(target)}); if (hit) await tc.put(${JSON.stringify(target)}, hit); await oc.delete(${JSON.stringify(target)}); return true; })()`);
  await ev2(`(() => { window.__realOpen = caches.open.bind(caches); caches.open = async (name) => { const c = await window.__realOpen(name); if (name !== 'snowroute-offline-v1') return c; return new Proxy(c, { get(t, p) { if (p === 'put') return async (u, res) => { const url = typeof u === 'string' ? u : u.url; if (url === ${JSON.stringify(target)}) throw new Error('injected pack put failure'); return t.put(u, res); }; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } }); }; return true; })()`);
  await ev2(`(() => { document.getElementById('xPre').click(); return true; })()`);
  const statOk = await poll(`document.getElementById('xPreStat').textContent.includes('saved ' + ${OFFLINE_FIXTURE.count - 1} + ' of ' + ${OFFLINE_FIXTURE.count})`, 300000);
  const e21 = JSON.parse(await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); const tc = await caches.open('snowroute-tiles-v1'); return JSON.stringify({ inPack: !!(await oc.match(${JSON.stringify(target)})), inTiles: !!(await tc.match(${JSON.stringify(target)})), stat: document.getElementById('xPreStat').textContent }); })()`));
  await ev2(`(() => { caches.open = window.__realOpen; return true; })()`);
  ok('E21 a failed pack write keeps the browsing copy: cleanup deletes only confirmed pack entries (Beta 1.96, audit-2 N-1) | statOk ' + statOk + ' ' + JSON.stringify(e21), statOk === true && e21.inPack === false && e21.inTiles === true);
} catch (e) { ok('E21 download cleanup deletes only confirmed entries (Beta 1.96, N-1) | threw ' + String(e).slice(0, 150), false); }

// E22 (Beta 1.96, deep audit SR-195-03/07): with a healthy pack and the
// completion fingerprint stored, migratePack must take the fast path - a
// census, not another ~1,800-match sweep on every cold start. 1.95 never
// read its own flag and re-verified the whole pack at every boot.
try {
  const heal = JSON.parse(await ev2(`(async () => { const r = await migratePack(); return JSON.stringify({ ok: !!(r && r.ok) }); })()`)); // heal E21's missing file from its surviving browsing copy and re-earn the fingerprint
  await ev2(`(() => { window.__realOpen2 = caches.open.bind(caches); window.__matchN = 0; caches.open = async (name) => { const c = await window.__realOpen2(name); if (name !== 'snowroute-offline-v1') return c; return new Proxy(c, { get(t, p) { if (p === 'match') return async (...a) => { window.__matchN++; return t.match(...a); }; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } }); }; return true; })()`);
  const e22 = JSON.parse(await ev2(`(async () => { const r = await migratePack(); return JSON.stringify({ ok: !!(r && r.ok), skipped: !!(r && r.skipped), matches: window.__matchN }); })()`));
  await ev2(`(() => { caches.open = window.__realOpen2; return true; })()`);
  ok('E22 a healthy migrated pack takes the fast path on the next migration call: skipped, zero cache matches (Beta 1.96, SR-195-03) | heal ' + JSON.stringify(heal) + ' ' + JSON.stringify(e22), heal.ok === true && e22.ok === true && e22.skipped === true && e22.matches === 0);
} catch (e) { ok('E22 pack migration fast path (Beta 1.96, SR-195-03) | threw ' + String(e).slice(0, 150), false); }

// E26: unchanged partial packs skip weighing; healable gaps and changed key sets require migration.
try {
  const pick26 = baseKeys.filter(u => u.includes('tiles.basemaps.cartocdn.com')).slice(20, 25); // 5 real manifest tiles
  const countedMig = async () => JSON.parse(await ev2(`(async () => { ${SETTLE_CORE} window.__blobN = 0; window.__realBlob = Response.prototype.blob;
    Response.prototype.blob = function (...a) { window.__blobN++; return window.__realBlob.apply(this, a); }; const r = await migratePack(); const oc = await caches.open('snowroute-offline-v1');
    const c = await settledState(oc); const out = { ok: !!(r && r.ok), skipped: !!(r && r.skipped), fast: !!(r && r.fast), partial: !!(r && r.partial),
    n: c.n, flag: c.flag, blobs: window.__blobN, settled: c.settled, reads: c.reads }; Response.prototype.blob = window.__realBlob; return JSON.stringify(out); })()`));
  await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); const st = await caches.open('e26-stash-v1'); for (const u of ${JSON.stringify(pick26)}) { const r = await oc.match(u); if (r) await st.put(u, r); } return true; })()`); // stash the five so the section can restore the exact state E25 expects
  const setup26 = JSON.parse(await ev2(`(async () => { ${SETTLE_CORE} const oc = await caches.open('snowroute-offline-v1'); const tc = await caches.open('snowroute-tiles-v1');
    for (const u of ${JSON.stringify(pick26)}) { await oc.delete(u); await tc.delete(u); } localStorage.removeItem('snowroute.v5.packmig'); localStorage.removeItem('snowroute.v5.packmigcensus');
    const r = await migratePack(); const c = await settledState(oc); const cen = localStorage.getItem('snowroute.v5.packmigcensus');
    return JSON.stringify({ ok: !!(r && r.ok), n: c.n, flag: c.flag, cen: cen ? JSON.parse(cen) : null, settled: c.settled, reads: c.reads }); })()`));
  ok('E26 setup: a real partial pack (5 manifest tiles deleted from both caches) earns the flag and persists its census | ' + JSON.stringify(setup26), setup26.ok === true && setup26.n === OFFLINE_FIXTURE.count - 5 && setup26.flag === FIX_FP && !!setup26.cen && setup26.cen.fp === FIX_FP && setup26.cen.n === OFFLINE_FIXTURE.count - 5 && setup26.cen.bytes > 0);
  const a26 = await countedMig();
  ok('E26a an unchanged partial pack is recognized from its census: skipped as partial with ZERO byte-weigh reads | ' + JSON.stringify(a26), a26.ok === true && a26.skipped === true && a26.partial === true && a26.blobs === 0 && a26.n === OFFLINE_FIXTURE.count - 5);
  await ev2(`(async () => { const st = await caches.open('e26-stash-v1'); const tc = await caches.open('snowroute-tiles-v1'); const r = await st.match(${JSON.stringify(pick26[0])}); if (r) await tc.put(${JSON.stringify(pick26[0])}, r); return true; })()`); // one missing file becomes healable
  const b26 = await countedMig();
  const b26healed = await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); return !!(await oc.match(${JSON.stringify(pick26[0])})); })()`);
  ok('E26b a healable gap earns the full pass (weighing resumes) and heals from the browsing cache | ' + JSON.stringify(b26) + ' healed ' + b26healed, b26.ok === true && b26.partial === false && b26.blobs > 0 && b26.n === OFFLINE_FIXTURE.count - 4 && b26healed === true);
  const b26r = await countedMig();
  ok('E26b2 recognition is re-earned after the heal: the new partial state is recognized with zero reads | ' + JSON.stringify(b26r), b26r.ok === true && b26r.partial === true && b26r.blobs === 0 && b26r.n === OFFLINE_FIXTURE.count - 4);
  const victim26 = JSON.parse(await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); const tc = await caches.open('snowroute-tiles-v1'); const st = await caches.open('e26-stash-v1'); const ks = (await oc.keys()).map(r => r.url).filter(u => u.includes('tiles.basemaps.cartocdn.com')); let v = null; for (const u of ks) { if (!(await tc.match(u))) { v = u; break; } } if (v) { const r = await oc.match(v); if (r) await st.put(v, r); await oc.delete(v); } return JSON.stringify(v); })()`)); // a pack-only entry is removed (stashed first, for the restore)
  const c26 = await countedMig();
  ok('E26c a removal earns the full pass (the persisted census no longer matches the live set) and weighs nothing '
    + '- every live size is in the pack size map since Beta 1.312 | victim ' + victim26 + ' ' + JSON.stringify(c26), !!victim26 && c26.ok === true && c26.partial === false && c26.blobs === 0 && c26.n === OFFLINE_FIXTURE.count - 5);
  const c26r = await countedMig();
  ok('E26c2 recognition is re-earned after the removal | ' + JSON.stringify(c26r), c26r.ok === true && c26r.partial === true && c26r.blobs === 0 && c26r.n === OFFLINE_FIXTURE.count - 5);
  const savedRec26 = await ev2(`localStorage.getItem(LS.pre)`);
  await ev2(`(async () => { for (const p of ROUTE_PACKS) localStorage.removeItem(routeKeys(p.id).pre); localStorage.removeItem('snowroute.v5.packmig'); localStorage.removeItem('snowroute.v5.packmigcensus'); const st = await caches.open('e26-stash-v1'); const tc = await caches.open('snowroute-tiles-v1'); const r0 = await st.match(${JSON.stringify(pick26[1])}); if (r0) await tc.put(${JSON.stringify(pick26[1])}, r0); return true; })()`);
  await send('Page.reload', { ignoreCache: false }, PAGE_S); await sleep(1500); // the boot path itself must migrate: no direct call here
  let d26flag = null; for (let i = 0; i < 30 && d26flag !== FIX_FP; i++) { await sleep(1000); d26flag = await ev2(`localStorage.getItem('snowroute.v5.packmig')`); }
  const d26 = JSON.parse(await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); return JSON.stringify({ healed: !!(await oc.match(${JSON.stringify(pick26[1])})), n: (await oc.keys()).length, flag: localStorage.getItem('snowroute.v5.packmig') }); })()`));
  ok('E26d a recordless all-manifest partial pack migrates at boot: the healable gap is healed and the flag is earned (the interrupted first download) | ' + JSON.stringify(d26), d26.healed === true && d26.n === OFFLINE_FIXTURE.count - 4 && d26.flag === FIX_FP);
  const junk26 = 'https://tiles.basemaps.cartocdn.com/junk/e26-leftover';
  const e26 = JSON.parse(await ev2(`(async () => { ${SETTLE_CORE} const oc = await caches.open('snowroute-offline-v1'); await oc.put(${JSON.stringify(junk26)}, new Response('x'));
    localStorage.removeItem('snowroute.v5.packmig'); localStorage.removeItem('snowroute.v5.packmigcensus'); const before = (await oc.keys()).length; const r = await migratePack();
    const sk = await settledKeys(oc); const ks = sk.keys; return JSON.stringify({ skipped: !!(r && r.skipped), junkKept: ks.includes(${JSON.stringify(junk26)}), n: ks.length, before, settled: sk.settled, reads: sk.reads }); })()`));
  ok('E26e a recordless pack holding an off-manifest entry is left alone: the skip stands and the entry survives (the deleted-route contract) | ' + JSON.stringify(e26), e26.skipped === true && e26.junkKept === true && e26.n === e26.before);
  const restored26 = JSON.parse(await ev2(`(async () => { ${SETTLE_CORE} const oc = await caches.open('snowroute-offline-v1'); await oc.delete(${JSON.stringify(junk26)}); const st = await caches.open('e26-stash-v1');
    for (const u of ${JSON.stringify(pick26.concat([victim26]))}) { if (u && !(await oc.match(u))) { const r = await st.match(u); if (r) await oc.put(u, r); } }
    if (${JSON.stringify(savedRec26)}) localStorage.setItem(LS.pre, ${JSON.stringify(savedRec26)}); localStorage.removeItem('snowroute.v5.packmig'); localStorage.removeItem('snowroute.v5.packmigcensus');
    const r = await migratePack(); await caches.delete('e26-stash-v1'); const c = await settledState(oc);
    return JSON.stringify({ ok: !!(r && r.ok), n: c.n, flag: c.flag, cen: localStorage.getItem('snowroute.v5.packmigcensus'), rec: anyPreloadRecord(), settled: c.settled, reads: c.reads }); })()`));
  ok('E26 restore: the full pack is rebuilt, the record is back, the flag is earned and no census remains (the state E25 expects) | ' + JSON.stringify(restored26), restored26.ok === true && restored26.n === OFFLINE_FIXTURE.count && restored26.flag === FIX_FP && restored26.cen === null && restored26.rec === true);
} catch (e) { ok('E26 partial-pack migration census recognition (#180 spin-out) | threw ' + String(e).slice(0, 150), false); }

// E23 (Beta 1.143, DA-07): the boot pack migration must capture its manifest
// AFTER created packs register. Through 1.142 the migration fired during
// app4's evaluation - before create.js ran mergeUserPacks - so its manifest
// was the shipped packs only (the 897 fixture set): a created route's
// downloaded tiles were pruned at the next cold boot and the flag certified
// the smaller set. Here a created pack is seeded into the userpacks record,
// its union-only tiles are placed in the pack cache (as its own download
// left them), the flag is removed (the stale/absent state), and the page
// cold-boots: the created tiles must survive and the flag must certify the
// UNION. The wait polls the flag's terminal value - the migration sets it
// only at the end of its pass (E20's terminal-signal rule).
try {
  const SEED23 = { name: 'E23 Test Route', area: 'E23', roads: { 'E23 Test Street': [[[43.83, -79.44], [43.831, -79.439]]] }, primaries: [], tileNames: [], box: { w: -79.47, s: 43.815, e: -79.41, n: 43.845 } };
  await ev2(`(() => { localStorage.setItem('snowroute.v2.userpacks', ${JSON.stringify(JSON.stringify({ 'e23-test': SEED23 }))}); return true; })()`);
  await send('Page.reload', { ignoreCache: false }, PAGE_S); // the registration boot: both trees register the seeded pack here
  await poll(`typeof migratePack === 'function' && typeof preloadUrlList === 'function'`, 90000);
  await sleep(1500);
  const info23 = JSON.parse(await ev2(`(async () => { const list = preloadUrlList(); const hrefs = list.map(u => { try { return new URL(u).href; } catch (e) { return u; } }); const fix = new Set(${JSON.stringify([...FIX_SET])}); const extras = hrefs.filter(h => !fix.has(h)); return JSON.stringify({ total: list.length, extras, fp: packMigFingerprint(list), registered: ROUTE_PACKS.some(p => p.id === 'e23-test') }); })()`));
  if (!info23.registered || !(info23.extras.length >= 1)) throw new Error('seeded pack did not register a union: ' + JSON.stringify(info23));
  await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); for (const u of ${JSON.stringify(info23.extras)}) { if (!(await oc.match(u))) await oc.put(u, new Response('x')); } localStorage.removeItem('snowroute.v5.packmig'); return true; })()`);
  await send('Page.reload', { ignoreCache: false }, PAGE_S); // THE measured cold boot
  const settled23 = await poll(`localStorage.getItem('snowroute.v5.packmig') === ${JSON.stringify(info23.fp)} || localStorage.getItem('snowroute.v5.packmig') === ${JSON.stringify(FIX_FP)}`, 300000);
  await sleep(1000);
  const census23 = async () => JSON.parse(await ev2(`(async () => { const oc = await caches.open('snowroute-offline-v1'); const ks = new Set((await oc.keys()).map(r => r.url)); const extras = ${JSON.stringify(info23.extras)};
    return JSON.stringify({ flag: localStorage.getItem('snowroute.v5.packmig'), extrasSurviving: extras.filter(u => ks.has(u)).length }); })()`));
  const e23s = await settleRead(census23, (v) => JSON.stringify(v));
  const e23 = { ...e23s.value, settled: e23s.settled, reads: e23s.reads };
  ok('E23 boot migration certifies the UNION with created packs registered: created tiles survive, flag = union fingerprint (Beta 1.143, DA-07) | settled ' + settled23 + ' union ' + JSON.stringify(info23) + ' after ' + JSON.stringify(e23),
    settled23 === true && e23.flag === info23.fp && e23.extrasSurviving === info23.extras.length);
  await ev2(`(async () => { localStorage.removeItem('snowroute.v2.userpacks'); await upDel('e23-test'); const r = await migratePack(); return JSON.stringify({ ok: !!(r && r.ok) }); })()`); // cleanup: with the definition gone from BOTH homes (Beta 1.166: the legacy record - already drained away by the measured boot - and the IndexedDB store) the explicit pass re-certifies the 897 state E22 left
} catch (e) { ok('E23 boot migration union certification (Beta 1.143, DA-07) | threw ' + String(e).slice(0, 150), false); }

// E25 (Beta 1.183, storage audit §3 item 4): the offline pack is BUDGETED at
// OFFLINE_PACK_CAP_BYTES (250 MB) - far too large to reach against a real
// 897-file pack, so the check builds a VARIANT page (the E11 in-place
// rewrite pattern; shipped code carries no test-only seam): the built
// index.html's cap literal becomes 512 KB and sw.js takes a byte change so
// the new worker installs and re-fetches the shell (its install fetch is a
// reload and navigations are net-first, so the relaunched browser runs the
// variant shell - proven directly by reading the constant in the page
// before anything else is believed). The rewrite also restamps the
// variant's CSP script hash (scripts/csp_stamp.py's computation, applied
// to the script-src entry only): the cap literal sits inside the stamped
// inline script, so an unrestamped variant's own policy blocks its script
// and the constant never exists (Codex P1, PR #21). The download must then stop at the
// cap, name the limit in its completion line, leave the stored pack at or
// under the cap, and Status must read Partial with the measured bytes.
try {
  const idxFile = new URL('../../index.html', import.meta.url);
  const idxOrig = fs.readFileSync(idxFile, 'utf8');
  const NEEDLE = 'OFFLINE_PACK_CAP_BYTES=250*1024*1024';
  if (!idxOrig.includes(NEEDLE)) throw new Error('the cap literal was not found in the built page - the variant cannot be built');
  const swF25 = new URL('../../sw.js', import.meta.url);
  const swO25 = fs.readFileSync(swF25, 'utf8');
  let e25 = null;
  try {
    const variant25 = idxOrig.replace(NEEDLE, 'OFFLINE_PACK_CAP_BYTES=512*1024');
    if (variant25 === idxOrig) throw new Error('the variant rewrite did not change the page');
    // Restamp (Codex P1, PR #21): recompute the script hashes from
    // the variant's own inline scripts, as csp_stamp.py does.
    const scripts25 = [...variant25.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)];
    if (!scripts25.length) throw new Error('the variant page has no inline script to restamp');
    const hashes25 = scripts25.map(m => createHash('sha384').update(m[1], 'utf8').digest('base64'));
    const variantStamped = variant25.replace(/(script-src )(?:'sha384-[^']+' )*'sha384-[^']+'/, (whole, p1) => p1 + hashes25.map(h => `'sha384-${h}'`).join(' '));
    if (variantStamped === variant25) throw new Error('the variant CSP restamp did not change the page');
    fs.writeFileSync(idxFile, variantStamped);
    fs.writeFileSync(swF25, swO25 + '\n// e2e E25 variant probe (byte change only)\n');
    proc.kill('SIGKILL');
    await launchBrowser();
    const variantLive = await poll(`typeof OFFLINE_PACK_CAP_BYTES !== 'undefined' && OFFLINE_PACK_CAP_BYTES === 512 * 1024`, 120000);
    if (!variantLive) throw new Error('the variant page never became live after relaunch');
    await poll(`typeof glOk !== 'undefined' && glOk === true`, 90000);
    await poll(`!!navigator.serviceWorker.controller`, 30000);
    await ev2(`(async () => { const r = await migratePack(); return !!(r && r.ok); })()`); // quiesce the boot migration (E19's explicit-call pattern) before the pack is emptied, so no migration copy can land mid-download
    await ev2(`(async () => { await caches.delete('snowroute-offline-v1'); return true; })()`);
    await ev2(`document.getElementById('xPre').click()`);
    const stopped = await poll(`document.getElementById('xPreStat').textContent.includes('Stopped at the')`, 420000);
    const stat25 = await ev2(`document.getElementById('xPreStat').textContent`);
    await ev2(`document.getElementById('setBtn').click(); true`);
    await ev2(`document.getElementById('stBtn').click(); true`);
    await poll(`document.getElementById('stMapsSub').textContent.includes('files · ')`, 30000);
    e25 = JSON.parse(await ev2(`(async () => { const c = await caches.open('snowroute-offline-v1'); let b = 0, n = 0; for (const r of await c.keys()) { const resp = await c.match(r); if (resp) { b += (await resp.blob()).size; n++; } } const ps = await packState(); return JSON.stringify({ bytes: b, n, psBytes: ps.bytes, fmt: fmtStoreSize(ps.bytes), line: document.getElementById('stMapsLine').textContent, sub: document.getElementById('stMapsSub').textContent }); })()`));
    ok('E25 the download stops at the cap, names the limit, and the stored pack stays at or under it | ' + stat25 + ' | pack ' + JSON.stringify(e25), stopped && /saved \d+ of \d+ files. Stopped at the 512 KB storage limit/.test(stat25 || '') && e25.n >= 1 && e25.n < OFFLINE_FIXTURE.count && e25.bytes > 0 && e25.bytes <= 512 * 1024);
    ok('E25b Status reads the capped pack as Partial with its measured bytes | ' + JSON.stringify(e25), e25.line === 'Offline maps: Partial' && e25.psBytes === e25.bytes && e25.sub.includes(' · ' + e25.fmt + ' · '));
    // E25c (Codex P2, PR #21): the download is not the pack's only write path - migratePack (the
    // boot heal) copies missing manifest responses from the browsing cache into the pack. The same
    // budget binds that door: with the pack at the variant cap and the browsing cache holding
    // pass-through copies of the very files the cap refused, a heal pass must leave the pack at
    // or under the cap (unguarded, it would copy the manifest in and land far over the limit).
    const after25 = JSON.parse(await ev2(`(async () => { ${SETTLE_CORE} await migratePack(); const c = await caches.open('snowroute-offline-v1'); const sk = await settledKeys(c);
      let b = 0; for (const u of sk.keys) { const resp = await c.match(u); if (resp) b += (await resp.blob()).size; } return JSON.stringify({ bytes: b, n: sk.keys.length, settled: sk.settled, reads: sk.reads }); })()`));
    ok('E25c the boot migration/healing copy honours the same cap (the healed pack stays at or under it) | ' + JSON.stringify(after25), after25.bytes <= 512 * 1024);
  } finally { fs.writeFileSync(idxFile, idxOrig); fs.writeFileSync(swF25, swO25); }
} catch (e) { ok('E25 the pack download stops at the storage cap (Beta 1.183) | threw ' + String(e).slice(0, 150), false); }

ok('E13 no page exceptions across the whole run', consoleLog.filter(c => String(c).startsWith('EXCEPTION')).length === 0);
const fails = R.checks.filter(c => c[1] !== true);
for (const c of R.checks) console.log((c[1] === true ? 'PASS ' : (c[1] === 'UNSETTLED' ? 'UNSETTLED-FAIL ' : 'FAIL ')) + c[0]);
console.log('e2e-offline:', R.checks.length - fails.length + '/' + R.checks.length);
proc.kill('SIGKILL'); process.exit(fails.length ? 1 : 0);
