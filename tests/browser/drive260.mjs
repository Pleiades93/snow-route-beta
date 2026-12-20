import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startCreateRig, serveRepo, makeResults, finishCreate } from './harness-create.mjs';

// drive260: real-404 pack handling (F3).

// drive151's always200 rig turns its pack 404 into a 200.

// This drive's coded rig serves true 404s on every /packs/* path.

// It locks in the app's answer: no catalogue, pack HTTP 404, no cache.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { R, ok } = makeResults();
const { server, ORIGIN } = await serveRepo(REPO);
const wire = [];
async function fulfil(sessionId, p, H) {
  const url = p.request.url;
  const json = (obj, code) => H.json(sessionId, p, obj, code);
  try {
    if (new URL(url).pathname.indexOf('/packs/') >= 0) { wire.push(url); return await json('nf', 404); }
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' } });
    const buf = Buffer.from(await r.arrayBuffer());
    await H.send('Fetch.fulfillRequest', {
      requestId: p.requestId, responseCode: r.status,
      responseHeaders: [{ name: 'Content-Type', value: r.headers.get('content-type') || 'application/octet-stream' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
      body: buf.toString('base64')
    }, sessionId);
  } catch (e) { console.error('[harness fetch-fail] ' + url + ' :: ' + ((e && e.message) || e)); try { await H.send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'Failed' }, sessionId); } catch (e2) {} }
}
const rig = await startCreateRig({ profile: '/tmp/d260profile-' + Date.now(), fulfil, jsonMode: 'coded' });
const { proc, send, PAGE_S, ev2, consoleLog, bootRoute, sleep } = rig;
try {
  await send('Page.navigate', { url: ORIGIN + '/index.html' }, PAGE_S);
  await bootRoute();
  for (let i = 0; i < 50 && !wire.some(u => u.endsWith('/packs/index.json')); i++) await sleep(200);
  ok('P1 the app boots and loads Route 5W while the pack catalogue answers a real 404 | pack requests: ' + wire.length,
    wire.some(u => u.endsWith('/packs/index.json')));
  const PACK_URLS = ['packs/index.json', 'packs/vaughan.json', 'packs/no-such-city.json'];
  const fetchAll = `(async () => { const out = {}; for (const u of ${JSON.stringify(PACK_URLS)}) { const r = await fetch(u, { cache: 'no-cache' }); out[u] = { status: r.status, ok: r.ok }; } return JSON.stringify(out); })()`;
  const direct = JSON.parse(await ev2(fetchAll));
  ok('P2 a real HTTP 404 reaches the page on the catalogue, pack and missing-pack paths | ' + JSON.stringify(direct),
    PACK_URLS.every(u => direct[u] && direct[u].status === 404 && direct[u].ok === false));
  const probeApp = `(async () => { crPackIndexP = null; crPackIndexKnown = false; const ix = await crPackIndexLoad(); let dl = ''; try { await crPackDownload('vaughan'); } catch (e) { dl = String(e && e.message || e); }` +
    ` let ld = ''; try { await crPackLoad('missing-city'); } catch (e) { ld = String(e && e.message || e); }` +
    ` return JSON.stringify({ ix, known: crPackIndexKnown, dl, ld, cached: Object.prototype.hasOwnProperty.call(crPackLoads, 'missing-city') }); })()`;
  const app = JSON.parse(await ev2(probeApp));
  ok('P3 the catalogue load answers null and claims no knowledge on a 404 | ' + JSON.stringify(app),
    app.ix === null && app.known === false);
  ok('P4 the pack download and load reject with "pack HTTP 404" and cache nothing | ' + JSON.stringify(app),
    app.dl === 'pack HTTP 404' && app.ld === 'pack HTTP 404' && app.cached === false);
} catch (e) {
  R.fatal = String(e && e.message || e);
}
R.exceptions = consoleLog.filter(l => l.indexOf('EXCEPTION') === 0);
finishCreate(R, proc, server);
