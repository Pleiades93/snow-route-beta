// Proof — route lookup: the delete ask, the delete and the
// planner must each select exactly their own route.

// Boot registration must seat each id exactly once.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadChromium, chromiumExe, serveRepo } from '../browser/proof-bootstrap.mjs';

// Run from the repo root; PLAYWRIGHT_CORE / CHROME_BIN env
// vars override the VM's known locations.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const chromium = loadChromium();
if (!chromium) { console.error('FAIL: playwright-core not resolvable'); process.exit(2); }
const EXE = chromiumExe();
if (!EXE) { console.error('FAIL: no Chromium executable found'); process.exit(2); }
const { server, pageUrl: PAGE_URL } = await serveRepo(ROOT);

const results = [];
function ok(name, cond, detail) {
  results.push({ name, pass: cond === true });
  console.log(`${cond === true ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

const PACK = (name, street) => ({ name, area: 'Vaughan', primaries: [], roads: { [street]: [[[43.8, -79.57], [43.801, -79.571]]] }, reference: {} });
const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(PAGE_URL, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.evaluate(({ a, b }) => {
    localStorage.setItem('snowroute.v2.userpacks', JSON.stringify({ 'route-a': a, 'route-b': b }));
  }, { a: PACK('Route A', 'Alpha Street'), b: PACK('Route B', 'Beta Street') });
  await page.reload({ waitUntil: 'load' });
  await page.evaluate(() => window.__userPacksReady);
  await page.waitForTimeout(400);
  const seeded = await page.evaluate(() => ROUTE_PACKS.map(p => p.id).sort());
  ok('setup: both seeded routes register', seeded.includes('route-a') && seeded.includes('route-b'), seeded.join(','));

  const l1 = await page.evaluate(() => {
    askDeleteRoute('witness-missing');
    return document.getElementById('crModal').classList.contains('hidden');
  });
  ok('L1 an unknown id opens no delete ask', l1 === true);

  const l2 = await page.evaluate(() => {
    askDeleteRoute('route-b');
    const m = document.getElementById('crModal');
    const title = document.getElementById('crModalTitle').textContent;
    const shown = !m.classList.contains('hidden');
    crConfirmDismiss();
    return { shown, title };
  });
  ok('L2 the ask names the route its id selects', l2.shown === true && l2.title === 'Delete Route B?', JSON.stringify(l2));

  const l3 = await page.evaluate(async () => {
    const before = ROUTE_PACKS.map(p => p.id).sort().join(',');
    await deleteRoute('witness-missing');
    const after = ROUTE_PACKS.map(p => p.id).sort().join(',');
    return { before, after };
  });
  ok('L3 an unknown id deletes nothing', l3.before === l3.after, `${l3.before} -> ${l3.after}`);

  const l4 = await page.evaluate(async () => {
    await deleteRoute('route-b');
    return ROUTE_PACKS.map(p => p.id).sort();
  });
  ok('L4 a known id deletes exactly its own route', !l4.includes('route-b') && l4.includes('route-a'), l4.join(','));

  await page.evaluate(() => {
    restoreBackup({ app: 'snowroute-backup', v: 2, routes: { 'route-x': { done: '["Alpha Street"]' } },
      userpacks: { 'route-x': { name: 'Route X', area: 'Vaughan', primaries: [], roads: { 'Alpha Street': [[[43.8, -79.57], [43.801, -79.571]]] }, reference: {} } } });
  });
  await page.waitForFunction(() => typeof ROUTE_PACKS !== 'undefined' && ROUTE_PACKS.some(p => p.id === 'route-x'), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  const r1 = await page.evaluate(() => ({
    registered: typeof ROUTE_PACKS !== 'undefined' && ROUTE_PACKS.some(p => p.id === 'route-x'),
    done: localStorage.getItem(routeKeys('route-x').done),
  })).catch(() => ({ registered: false, done: null }));
  ok('R1 a created route restores from its carried definition', r1.registered === true && r1.done === '["Alpha Street"]', JSON.stringify(r1));

  const l5 = await page.evaluate(() => {
    loadRoute('route-a');
    return activeRoute && activeRoute.id;
  });
  ok('L5 a pick loads exactly the route its id selects', l5 === 'route-a', String(l5));
  await ctx.close();

  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page2 = await ctx2.newPage();
  await page2.goto(PAGE_URL, { waitUntil: 'load' });
  await page2.evaluate(({ o, a }) => {
    localStorage.setItem('snowroute.v2.userpacks', JSON.stringify({ '5w': o, 'route-a': a }));
  }, { o: PACK('Override Five', 'Gamma Street'), a: PACK('Route A', 'Alpha Street') });
  await page2.evaluate(async (a) => {
    const db = await new Promise((res, rej) => { const rq = indexedDB.open('snowroute-userdata', 2); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
    await new Promise((res, rej) => { const tx = db.transaction('packs', 'readwrite'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.objectStore('packs').put({ ...a, id: 'route-a' }); });
    db.close();
  }, PACK('Route A', 'Alpha Street'));
  await page2.reload({ waitUntil: 'load' });
  await page2.evaluate(() => window.__userPacksReady);
  await page2.waitForTimeout(400);
  const s1 = await page2.evaluate(() => ROUTE_PACKS.filter(p => p.id === '5w').map(p => p.name));
  ok('S1 a created pack wins its id collision with a shipped pack, exactly once', s1.length === 1 && s1[0] === 'Override Five', JSON.stringify(s1));
  const s2 = await page2.evaluate(() => ROUTE_PACKS.filter(p => p.id === 'route-a').length);
  ok('S2 a stored pack already registered from legacy is not registered twice', s2 === 1, String(s2));
  await ctx2.close();
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter(r => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) { console.log('FAILED:', failed.map(f => f.name).join(' | ')); process.exit(1); }
