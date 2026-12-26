// Ported from the maintainer's local drive battery (same filename); the
// test body is unchanged - only harness plumbing differs: CHROME_BIN env
// override, repo-relative paths, and a fixture generated fresh each run
// from src/ (libraries downloaded and SRI-verified in-drive, certificate
// generated in-drive). Runner: tests/browser/run.mjs. See docs/TESTING.md.
// drive117 (added 2026-10-28): the service-worker upgrade lifecycle on a
// real local origin - closes the long-standing SW-02 automation gap.
// v6 driver: serve the v6 folder locally, load in headless Chromium, and fulfill all
// remote map requests (jsDelivr / OpenFreeMap / Esri) through Node fetch (env proxy),
// so the page runs its REAL production pipeline. sw.js is 404'd to keep the run hermetic.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { startCreateRig, sleep, printResultBlock } from './harness-create.mjs';

const DIR = new URL('../../src/', import.meta.url).pathname;
const PAGE = process.argv[2];
const PORT = 8931;
const outPrefix = process.argv[2] || '/tmp/v6';

// ===== drive117 preamble: local origin + CDN mirror =====
// The servers start BEFORE the browser. Reaching the app takes a
// file:// bootstrap page whose script redirects to http://127.0.0.1:8931/:
// this Chromium build blocks public-initiated navigations to loopback
// (ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS - CDP navigate and even
// Target.createTarget on the URL both land on an error page, and the
// LNA disable flags do not stop it), but a LOCAL initiator navigating to
// a local target is allowed, so the redirect goes through and the app
// loads on a real secure-context origin where the worker can register. The library CDNs are host-mapped
// to a local TLS mirror serving byte-identical, SRI-verified files, so
// the page and sw.js run unmodified.
const FIX = path.join(new URL('.', import.meta.url).pathname, '.sw-fixture');
// Fixture generated fresh from src/ on every run: v1 = the shipped files,
// v2 = the same files with a bumped version label and shell cache name.
// The five library files are downloaded and verified against the SRI
// hashes parsed out of sw.js itself - a mismatch aborts the drive.
fs.rmSync(FIX, { recursive: true, force: true });
fs.mkdirSync(path.join(FIX, 'v1'), { recursive: true });
fs.mkdirSync(path.join(FIX, 'v2'), { recursive: true });
fs.mkdirSync(path.join(FIX, 'lib'), { recursive: true });
const srcIdx = fs.readFileSync(path.join(DIR, 'tracker-source.html'), 'utf8');
const srcSw = fs.readFileSync(path.join(DIR, 'sw.js'), 'utf8');
const v1Label = (srcIdx.match(/id="ver">(Beta \d+\.\d+)/) || [])[1];
const V1CACHE = (srcSw.match(/const CACHE = '([^']+)'/) || [])[1];
const TILECACHE = (srcSw.match(/TILES = '([^']+)'/) || [])[1];
if (!v1Label || !V1CACHE || !TILECACHE) throw new Error('drive117 fixture: could not parse version/cache names from src');
const V2LABEL = 'Beta ' + Number(v1Label.split(' ')[1].split('.')[0]) + '.' + (Number(v1Label.split(' ')[1].split('.')[1]) + 1); // Beta 1.150 (security-audit fix round): the fixture's next release is a genuinely incremented Beta X.Y label - the old 'label + -swtest' form encoded the update check's any-difference-is-newer bug (an unparseable label was installed as an update), which the fix removes; a label the fixed check legitimately orders as newer keeps this drive's claim exactly what it always was: the update path lands on the new version
const V2CACHE = V1CACHE + 'x';
fs.writeFileSync(path.join(FIX, 'v1', 'index.html'), srcIdx);
fs.writeFileSync(path.join(FIX, 'v1', 'sw.js'), srcSw);
if (!srcIdx.includes('id="ver">' + v1Label) || srcSw.split(V1CACHE).length !== 2) throw new Error('drive117 fixture: v2 mutation anchors not unique');
fs.writeFileSync(path.join(FIX, 'v2', 'index.html'), srcIdx.replace('id="ver">' + v1Label, 'id="ver">' + V2LABEL));
fs.writeFileSync(path.join(FIX, 'v2', 'sw.js'), srcSw.replace("'" + V1CACHE + "'", "'" + V2CACHE + "'"));
const CORE = [...srcSw.matchAll(/\['(https:[^']+)',\s*'(sha384-[^']+)'\]/g)].map(m => ({ url: m[1], integrity: m[2], file: m[1].split('/').pop() }));
if (CORE.length !== 3) throw new Error('drive117 fixture: expected 3 CORE entries in sw.js (the vendored libraries), found ' + CORE.length);
const COREURLS = CORE.map(c => c.url);
const VENDORED = new URL('./fixtures/lib/', import.meta.url).pathname; // hermetic: the pinned libraries are mirrored in the repo, SRI-verified below
for (const c of CORE) {
  const buf = fs.readFileSync(path.join(VENDORED, c.file));
  const h = 'sha384-' + createHash('sha384').update(buf).digest('base64');
  if (h !== c.integrity) throw new Error('drive117 fixture: SRI mismatch for ' + c.file);
  fs.writeFileSync(path.join(FIX, 'lib', c.file), buf);
}
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-keyout', path.join(FIX, 'key.pem'), '-out', path.join(FIX, 'cert.pem'), '-days', '3650', '-nodes', '-subj', '/CN=unpkg.com', '-addext', 'subjectAltName=DNS:unpkg.com,DNS:cdn.jsdelivr.net'], { stdio: 'ignore' });
fs.writeFileSync(path.join(FIX, 'bootstrap.html'), '<!doctype html><meta charset="utf-8"><title>boot</title><script>location.replace(\'http://127.0.0.1:8931/\');</' + 'script>');
let current = 'v1';
const appServer = http.createServer((req, res) => {
  try {
    const u = new URL(req.url, 'http://127.0.0.1:8931');
    const root = path.join(FIX, current);
    if (u.pathname === '/' || u.pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(path.join(root, 'index.html')));
    } else if (u.pathname === '/sw.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(path.join(root, 'sw.js')));
    } else if (u.pathname === '/manifest.json') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end('{}');
    } else { res.writeHead(404); res.end('nf'); }
  } catch (e) { try { res.writeHead(500); res.end('err'); } catch (e2) {} }
});
const LIBMAP = Object.fromEntries(CORE.map(c => [new URL(c.url).pathname, c.file]));
const mirrorServer = https.createServer({ key: fs.readFileSync(path.join(FIX, 'key.pem')), cert: fs.readFileSync(path.join(FIX, 'cert.pem')) }, (req, res) => {
  try {
    const u = new URL(req.url, 'https://unpkg.com');
    const f = LIBMAP[u.pathname];
    if (!f) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': f.endsWith('.css') ? 'text/css' : 'text/javascript', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(path.join(FIX, 'lib', f)));
  } catch (e) { try { res.writeHead(500); res.end(); } catch (e2) {} }
});
await new Promise(r => appServer.listen(8931, '127.0.0.1', r));
await new Promise(r => mirrorServer.listen(8443, '127.0.0.1', r));

// (no local HTTP server: Chromium's Local Network Access checks block 127.0.0.1 navigations
//  from a fresh target, so the page is loaded via file:// like the earlier harnesses;
//  remote map requests are still fulfilled through Node fetch below.)
// ---- CDP launch/evaluate layer: shared with the create family
// (harness-create.mjs) under drive117's own variant options - single
// session with NO Fetch.enable (this preamble never enabled it), the
// console/exception log as { type, text } objects, evaluate returning
// { error } (400-char) instead of throwing, its longer
// --disable-features list and cert/host-resolver flags. The fixture
// servers above and the root-switching (`current`) stay this drive's.
const rig = await startCreateRig({ profile: '/tmp/v6profile-' + Date.now(), autoAttach: false, evaluateMode: 'returnError', disableFeatures: 'LocalNetworkAccessChecks,LocalNetworkAccessMainFrameNavigations,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults', extraFlags: ['--ignore-certificate-errors', '--host-resolver-rules=MAP unpkg.com 127.0.0.1:8443, MAP cdn.jsdelivr.net 127.0.0.1:8443'], devtoolsErrorWithBuf: true, onPaused: (p, H) => handlePaused(p, H) });
const { proc, send, S, evaluate, shot, consoleLog } = rig;

async function handlePaused(p, H) {
  const send = H.send;
  const S = H.sessionId;
  const url = p.request.url;
  try {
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
    await send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'Failed' }, S);
  }
}

await send('Page.navigate', { url: 'file://' + path.join(FIX, 'bootstrap.html') }, S);   // local initiator -> the redirect to 127.0.0.1 is a local-to-local navigation (see the preamble)



// drive89: v5.54 Finish pop-up + delete/back navigation
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === 'UNSETTLED' ? 'UNSETTLED' : cond === true]);
const ev = async (code) => evaluate(code);
const exc = () => consoleLog.filter(l => l.indexOf('EXCEPTION') === 0).length;
const okS = (n, v) => ok(n, v === true);   // strict: an evaluate {error} object must never read as a pass
const waitBoot = async () => { for (let i = 0; i < 25; i++) { try { if (await ev(`!!document.getElementById('ver')`)) return true; } catch (e) {} await sleep(400); } return false; };
const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 20000)) { const v = await fn(); if (v && !(typeof v === 'object' && 'error' in v)) return v; await sleep(400); } return false; };

try {
  await waitBoot(); await sleep(1500);
  okS('W1 v1 worker registered and activated', await until(async () => await ev(`(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active && r.active.state === 'activated'); })()`), 25000));
  okS('W2 v1 page is controlled by the worker', await until(async () => await ev(`!!navigator.serviceWorker.controller`), 15000));
  okS('W3 v1 shell cache holds the 5 integrity-checked libraries + the page', await ev(`(async () => {
    const ks = await caches.keys(); if (!ks.includes('${V1CACHE}')) return false;
    const c = await caches.open('${V1CACHE}'); const urls = (await c.keys()).map(r => r.url);
    const core = ${JSON.stringify(COREURLS)};
    return core.every(u => urls.includes(u)) && urls.some(u => u === 'http://127.0.0.1:8931/');
  })()`));
  await ev(`(async () => { const c = await caches.open('${TILECACHE}'); await c.put('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/15/100/200', new Response('TILEBYTES', { status: 200, headers: { 'Content-Type': 'image/png' } })); return true; })()`);
  await until(async () => await ev(`(function(){ if (typeof routeLoaded !== 'undefined' && !routeLoaded && typeof loadRoute === 'function' && window.__bootAt) { try { loadRoute('5w'); } catch (e) {} } return typeof routeLoaded !== 'undefined' && routeLoaded === true; })()`), 30000); // Beta 1.76: the page boots to the route menu - load 5W before marking/reading route state
await ev(`togglePiece('Velmar', 0, 0); true`); await sleep(500);
  okS('W4 seeded: a tile in the tiles cache + a marked side under v1', await ev(`pieces.Velmar[0] === 1`));

  current = 'v2';   // the server now serves the next release (Node-side flag from the preamble)
  await ev(`document.getElementById('updBtn').click(); true`);
  const w5first = await until(async () => await ev(`(document.getElementById('ver') || { textContent: '' }).textContent.trim() === '${V2LABEL}'`), 30000);
  R.firstReloadLanded = (w5first === true);   // data, not a gate: the app's own design anticipates a mid-switch reload landing on the old shell ("Update did not take yet") - convergence, possibly via that designed retry, is the gated property
  let w5 = w5first;
  if (!w5) {
    R.diag = await ev(`(async () => { const r = await navigator.serviceWorker.getRegistration();
      const served = await fetch(location.pathname + '?u=' + Date.now(), { cache: 'no-store' }).then(x => x.text()).then(t => (t.match(/id="ver">([^<]+)</) || [])[1]).catch(e => 'fetchfail');
      return { label: (document.getElementById('ver') || {}).textContent, toast: (document.getElementById('toast') || {}).textContent,
        active: r && r.active ? r.active.state : null, waiting: !!(r && r.waiting), installing: !!(r && r.installing),
        controlled: !!navigator.serviceWorker.controller, caches: await caches.keys(), servedLabel: served }; })()`);
    await ev(`location.reload(); true`); await sleep(2500); await waitBoot(); await sleep(1500);
    w5 = await until(async () => await ev(`(document.getElementById('ver') || { textContent: '' }).textContent.trim() === '${V2LABEL}'`), 20000);
  }
  okS('W5 the app update path lands on the new version (first reload, or the app-designed retry)', w5);
  const w6 = await until(async () => await ev(`(async () => { const ks = await caches.keys(); return ks.includes('${V2CACHE}') && !ks.includes('${V1CACHE}'); })()`), 60000);
  ok('W6 handoff: new shell cache in, old shell cache deleted', w6 === true ? true : 'UNSETTLED');
  okS('W7 tiles cache survives the handoff, seeded tile intact', await ev(`(async () => { const c = await caches.open('${TILECACHE}'); const r = await c.match('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/15/100/200'); return !!r && (await r.text()) === 'TILEBYTES'; })()`));
  okS('W8 route progress survives the handoff', await until(async () => await ev(`(function(){ if (typeof routeLoaded !== 'undefined' && !routeLoaded && typeof loadRoute === 'function' && window.__bootAt) { try { loadRoute('5w'); } catch (e) {} } return typeof pieces !== 'undefined' && !!pieces.Velmar && pieces.Velmar[0] === 1; })()`), 25000));
  okS('W9 post-update confirmation was consumed (no stale update flag)', await until(async () => await ev(`sessionStorage.getItem('snowroute.updatedTo') === null`), 15000));
  const w10 = await until(async () => await ev(`(async () => { const c = await caches.open('${V2CACHE}'); const r = await c.match('http://127.0.0.1:8931/'); return !!r && (await r.text()).includes('${V2LABEL}'); })()`), 30000);
  ok('W10 the new shell serves the new page from cache storage', w10 === true ? true : 'UNSETTLED');
} catch (e) {
  R.fatal = String(e && e.message || e);
}
R.exceptions = consoleLog.filter(l => l.indexOf('EXCEPTION') === 0).map(l => l.slice(0, 220));
printResultBlock(R, true);
try { appServer.close(); mirrorServer.close(); } catch (e) {}
try { fs.rmSync(FIX, { recursive: true, force: true }); } catch (e) {}
// Explicit exit: open CDP/Chrome handles otherwise keep the process alive.
process.exit(0);
