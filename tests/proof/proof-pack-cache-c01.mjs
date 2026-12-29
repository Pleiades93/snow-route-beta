import { readFileSync } from 'node:fs';
import { extractTurn } from '../pack-turn.mjs';
import vm from 'node:vm';

// Pack-cache orphan proof (fix_id: pack-cache-c01-c02, finding C-01, 2026-11-15).
//
// The defect: the offline download handler (parts/app4.js, the xPre
// click handler) is one of the pack cache's writers, but it only ever
// PUTs manifest URLs - it never deletes a stored entry the current
// manifest no longer names. Entries orphaned by a route deletion or
// update (deleteRoute never touches the pack cache) therefore survive
// every same-session download, and because the handler's opening census
// weighs EVERY stored byte against OFFLINE_PACK_CAP_BYTES, the orphans
// eat the pack budget: a later download can stop at the cap early and
// report a partial pack while dead tiles hold the space. The only
// prune in the app is migratePack's, and it runs at boot only. The fix
// prunes off-manifest entries inside the download handler, right after
// its census, while it already holds the pack writers' turn - the same
// prune migratePack performs, moved to the other writer, comparing
// URL-normalized hrefs on both sides (the 1.95 lesson: stored keys are
// normalized, so a raw-string comparison would delete the pack's own
// glyph files).
//
// This proof extracts the shipped xPre handler, takePackWriteTurn and
// packMigFingerprint verbatim from parts/app4.js and runs the handler
// against a stub Cache Storage / fetch / DOM. The manifest is a
// three-file stand-in (one entry a glyph URL whose name contains a
// literal space, like the real 'Noto Sans Regular' ranges), the pack
// starts with two manifest files plus one orphan, and the cap constant
// is supplied by the harness at a small value so the census arithmetic
// is observable in the outcome (the shipped value, 250 MB, is not
// touched - the handler reads the constant from its scope, and the
// harness is that scope here, the same way the sibling proofs supply
// stub state). On unmodified main the orphan survives, the download
// stops at the cap with 2 of 3 saved and no completion fingerprint;
// with the fix the orphan is pruned, all 3 files save, and the
// fingerprint is written.
//
// The Codex P2 on PR #69 added one more requirement the harness pins:
// the prune is destructive, so the manifest it judges against must be
// built from the device's CURRENT persisted route definitions, not
// this page's boot picture (a route created in another tab since boot
// is persisted but unregistered here, and its tiles would read as
// orphans). The handler therefore awaits initUserPacks() - the boot's
// own registration - before preloadUrlList(). The harness stubs both
// and records their call order: the refresh must precede the manifest.
// (The registration's own behaviour is the create battery's subject;
// what is pinned here is the wiring - that the shipped handler
// refreshes before it builds, the DA-07 lesson applied to this door.)
//
// The Codex P2 on PR #70 sharpened it once more: initUserPacks treats
// a FAILED store read (upGetAll null) as a best-effort outcome and
// still resolves 'done' with the store's routes unregistered, so the
// refresh alone does not prove the manifest complete. The shipped
// handler therefore gates the prune on a proof of its own - a fresh
// full store read plus a content comparison (next paragraph) - and
// the harness runs the scenarios below against the same seeded pack:
// a proven manifest (prune runs, the seven outcome checks), a failed
// read (null: cache preserved whole, orphan survives), and reads
// whose stored routes reach outside the manifest (cache preserved
// whole) - because on any doubt the safe act is the pre-C-01 status
// quo, never a destructive guess.
//
// Two further PR #70 P2s closed the remaining gaps in that gate, and
// the harness pins both. (a) Definitions, not IDs: a route deleted in
// another tab and recreated under the same name in a different area
// REUSES the id, and fill-only registration keeps this page's older
// definition - so the proof compares CONTENT: every persisted route,
// normalized as the boot normalizes it, must have its whole tile set
// (packTileUrls) inside the manifest. Scenario 4 is that recreation:
// same id, tiles outside the manifest - the cache must be preserved.
// (b) Freshness inside the turn: the registration snapshot and the
// manifest are worthless if a preceding writer's completed download
// lands between the snapshot and this handler's turn, so the handler
// acquires takePackWriteTurn() FIRST and refreshes/builds inside it.
// The harness's Web-Lock stub records the acquisition in the same
// call order as the refresh and the manifest: turn, refresh, manifest.

const src = readFileSync('parts/app4.js', 'utf8') + '\n' + readFileSync('parts/app5.js', 'utf8'); // Arch-1: the handlers this proof extracts now span the split - the xPre handler stayed in app4.js, the write turn / migration / delete handlers moved with app4's tail into app5.js; the two parts are read in assembly order
const lines = src.split('\n');

function extractHandler(marker) {
  const start = lines.findIndex(l => l.includes(marker));
  if (start < 0) throw new Error('handler not found: ' + marker);
  let end = -1;
  for (let i = start + 1; i < lines.length; i++) { if (lines[i] === '});') { end = i; break; } }
  if (end < 0) throw new Error('handler end not found: ' + marker);
  return lines.slice(start, end + 1).join('\n');
}
function extractFn(marker) {
  const start = lines.findIndex(l => l.includes(marker));
  if (start < 0) throw new Error('function not found: ' + marker);
  let end = -1;
  for (let i = start + 1; i < lines.length; i++) { if (lines[i] === '}') { end = i; break; } }
  if (end < 0) throw new Error('function end not found: ' + marker);
  return lines.slice(start, end + 1).join('\n');
}
const turnLine = extractTurn(lines);
const handlerSrc = extractHandler("$('xPre').addEventListener('click'");
const fingerprintSrc = extractFn('function packMigFingerprint');
const sizeLine = marker => { const l = lines.find(x => x.includes(marker)); if (!l) throw new Error('size helper not found: ' + marker); return l; };
const sizesSrc = [sizeLine('const PACKSIZE_KEY ='), extractFn('function packSizesLoad'), extractFn('function packSizesSave')].join('\n'); // the handler's size-map helpers (the save slice also carries the proof helpers)
const hrefSrc = sizeLine('function hrefOf(u)'); // the handler's shared helpers, hoisted out of the handler
const swWaitSrc = sizeLine('function swControlWait()');
if (!handlerSrc.includes('takePackWriteTurn') || !handlerSrc.includes('packCache.keys()') || !handlerSrc.includes('OFFLINE_PACK_CAP_BYTES')) {
  throw new Error('extracted xPre handler does not look like the download handler');
}

// ---- Stub Cache Storage: keys are URL-normalized, as the real one stores them.
function makeResponse(size) {
  return { size, clone() { return makeResponse(size); }, async blob() { return new Blob([new Uint8Array(size).fill(7)]); } }; // a real Blob: the assessor reads bodies before judging them
}
class FakeCache {
  constructor() { this.map = new Map(); }
  norm(u) { return new URL(typeof u === 'string' ? u : u.url).href; }
  async put(u, res) { opsLog.push(['put', this.norm(u)]); this.map.set(this.norm(u), res); }
  async match(u) { return this.map.get(this.norm(u)); }
  async delete(u) { if (failDeleteFor && this.norm(u) === failDeleteFor) throw new Error('rig: delete fails'); return this.map.delete(this.norm(u)); }
  async keys() { return [...this.map.keys()].map(url => ({ url })); }
}
const stores = new Map();
const fakeCaches = {
  async open(name) { if (!stores.has(name)) stores.set(name, new FakeCache()); return stores.get(name); },
  async delete(name) { return stores.delete(name); },
  async has(name) { return stores.has(name); },
  async match(u) { for (const c of stores.values()) { const r = await c.match(u); if (r) return r; } return undefined; }
};

// ---- The scenarios. Each run re-seeds the same pack (two manifest
// files plus one orphan) and differs only in what the handler's fresh
// store read finds.
const A = 'https://tiles.example.test/tiles/1/2/3.png';
const G = 'https://tiles.example.test/fonts/Noto Sans Regular/0-255.pbf'; // literal space, like the real glyph ranges
const C = 'https://tiles.example.test/tiles/4/5/6.png';
const ORPHAN = 'https://tiles.example.test/tiles/9/9/9.png';
const SIZES = { [new URL(A).href]: 100, [new URL(G).href]: 50, [new URL(C).href]: 200, [new URL(ORPHAN).href]: 999 };
const LIST = [A, G, C];

const lsWrites = [];
const lsDels = []; let failSizeSave = false;
const opsLog = []; let storedMapRaw = null; let failBlobFor = null; let failDeleteFor = null;
const callOrder = [];
const harness = { click: null };
const elements = {
  xPre: { addEventListener(ev, fn) { harness.click = fn; } },
  xPreStat: { textContent: '' },
  xPreBar: { classList: { add() {}, remove() {} } },
  xPreFill: { style: {} },
  setStatusPane: { classList: { contains: () => false } }
};
const sandbox = {
  URL, Set, Map, Promise, setTimeout, clearTimeout, setInterval, clearInterval, AbortController,
  $: id => elements[id],
  tapGuard: () => true,
  preloadRunning: false,
  location: { protocol: 'file:' }, // the shipped test-rig path: no service-worker gate
  navigator: { locks: { request: async (name, cb) => { callOrder.push('turn'); return cb(); } } }, // grants at once, records the acquisition: the shipped turn's Web-Lock path is the one under test for ORDER (turn before refresh before manifest)
  caches: fakeCaches,
  fetch: async u => { const href = new URL(u).href; if (failBlobFor === href) return { ok: true, clone() { return { async blob() { throw new Error('rig: size read fails'); } }; } };
    const sz = SIZES[href]; return sz === undefined ? { ok: false } : { ok: true, clone() { return makeResponse(sz); } }; },
  preloadUrlList: () => { callOrder.push('manifest'); return LIST.slice(); },
  initUserPacks: async () => { callOrder.push('refresh'); return { state: 'done' }; },
  readUserPacks: () => ({}),
  upGetAll: async () => ({ 'route-a': {} }), // scenario-controlled below
  ROUTE_PACKS: [{ id: 'route-a' }], // scenario-controlled below
  normalizePack: raw => (raw && typeof raw === 'object' && !raw.__bad) ? { ok: true, pack: { ...raw } } : { ok: false, error: 'stub rejects' }, // the boot's validator, stubbed to its contract: a stored record the validator refuses must fail the proof, never be waved through
  OFFLINE_PACK_CAP_BYTES: 1200, // harness-scaled so the census arithmetic is observable (shipped: 250 MB)
  PACKMIG_KEY: 'snowroute.v5.packmig',
  LS: { pre: 'test.pre' },
  lsSet: (k, v) => { opsLog.push(['set', k]); lsWrites.push([k, v]); return !(failSizeSave && k === 'snowroute.v5.packsizes'); },
  lsDel: (k) => { opsLog.push(['del', k]); lsDels.push(k); return true; },
  lsGet: (k) => (k === 'snowroute.v5.packsizes' ? storedMapRaw : null), // the size map starts empty unless a scenario seeds one
  parseJ: (raw, fb) => { if (raw == null) return fb; try { const v = JSON.parse(raw); return v == null ? fb : v; } catch (e) { return fb; } },
  activeRoute: null,
  packTileUrls: pk => new Set((pk && pk.__tiles) || []), // a stored pack carries its tile set as __tiles in this harness; the shipped enumeration's geometry is the NV battery's subject - what is pinned here is that the handler PROVES coverage with it
  fmtStoreSize: () => 'TESTCAP',
  toast: () => {},
  renderStatus: () => {},
  syncWake: () => {}, // #176: the handler syncs the wake want at its running flips; the wake gate itself is app3's, judged by drive123 A8e
  noop: () => {}, // app1's shared empty callback, stubbed to its contract: it does nothing by definition
  __harness: harness
};
sandbox.window = sandbox;
const ctx = vm.createContext(sandbox);
vm.runInContext(turnLine + '\n' + fingerprintSrc + '\n' + sizesSrc + '\n' + hrefSrc + '\n' + swWaitSrc + '\n' + extractFn('async function freshPackManifest(')
  + '\n' + 'const decodePhoto = async () => ({ src: {} });' // this world's bodies are modelled readable bytes: the decode seam stands at its contract
  + '\n' + extractFn('async function photoBlobUsable(')
  + '\n' + extractFn('async function bodyIsHtml(') + '\n' + extractFn('async function assessPackBody(') + '\n' + handlerSrc, ctx); // the handler judges through the shared assessment, so the world carries it
if (typeof harness.click !== 'function') throw new Error('xPre click handler was not registered');

let failures = 0;
function check(desc, ok) {
  console.log((ok ? 'PASS: ' : 'FAIL: ') + desc);
  if (!ok) failures++;
}

async function runScenario(stored, seeds = [A, G, ORPHAN]) {
  stores.clear();
  const pack = await fakeCaches.open('snowroute-offline-v1');
  for (const u of seeds) await pack.put(u, makeResponse(SIZES[new URL(u).href]));
  lsWrites.length = 0;
  lsDels.length = 0;
  callOrder.length = 0;
  elements.xPreStat.textContent = '';
  sandbox.preloadRunning = false;
  sandbox.upGetAll = async () => stored;
  opsLog.length = 0;
  await harness.click();
  return pack;
}

// Scenario 1: the fresh store read succeeds and the one stored
// route's whole tile set sits inside the manifest - the manifest is
// proven, so the prune runs.
{
  const pack = await runScenario({ 'route-a': { __tiles: [A, G, C] } });
  const remaining = (await pack.keys()).map(r => r.url).sort();
  check('pack turn acquired before the registration refresh and the manifest build', callOrder[0] === 'turn' && callOrder[1] === 'refresh' && callOrder[2] === 'manifest');
  check('orphaned entry is pruned by the download', !remaining.includes(new URL(ORPHAN).href));
  check('pack holds exactly the manifest set after the download', JSON.stringify(remaining) === JSON.stringify(LIST.map(u => new URL(u).href).sort()));
  check("glyph entry survived under its normalized (%20) key", remaining.includes(new URL(G).href));
  check('all 3 manifest files saved (no early cap stop)', elements.xPreStat.textContent.includes('saved 3 of 3'));
  check('completion line reports no cap stop', !elements.xPreStat.textContent.includes('stopped at'));
  check('completion fingerprint written for the healed pack', lsWrites.some(([k]) => k === 'snowroute.v5.packmig'));
  check('refresh invalidates the persisted size map before replacing bodies', lsDels.includes('snowroute.v5.packsizes'));
  const delAt = opsLog.findIndex(([op, k]) => op === 'del' && k === 'snowroute.v5.packsizes');
  const putAt = opsLog.findIndex(([op]) => op === 'put');
  check('the invalidation precedes the first cache replacement (op order)', delAt >= 0 && putAt >= 0 && delAt < putAt);
  check('the completed refresh re-persists the size map', lsWrites.some(([k]) => k === 'snowroute.v5.packsizes'));
}

// Scenario 2: the fresh store read FAILS (upGetAll null - the outcome
// initUserPacks swallows). The registration is unproven, so the prune
// must not run: the cache is preserved whole.
{
  sandbox.readUserPacks = () => ({ legacy: { __tiles: [ORPHAN] } });
  const legacy = await runScenario({});
  check('legacy route outside the manifest keeps its tile', (await legacy.keys()).some(r => r.url === new URL(ORPHAN).href));
  sandbox.readUserPacks = () => ({});
  const pack = await runScenario(null);
  const remaining = (await pack.keys()).map(r => r.url);
  check('failed store read: orphan survives (prune skipped, cache preserved)', remaining.includes(new URL(ORPHAN).href));
  check('failed store read: no completion fingerprint for the unhealed pack', !lsWrites.some(([k]) => k === 'snowroute.v5.packmig'));
}

// Scenario 3: the read succeeds but holds a route whose tiles the
// manifest does not cover (created in another tab, unregistered
// here) - unproven, so the prune must not run.
{
  const pack = await runScenario({ 'route-a': { __tiles: [A, G, C] }, 'route-b': { __tiles: [ORPHAN] } });
  const remaining = (await pack.keys()).map(r => r.url);
  check('stored route outside the manifest: orphan survives (prune skipped, cache preserved)', remaining.includes(new URL(ORPHAN).href));
}

// Scenario 4: the recreation - the stored route carries the SAME id
// this page registered, but its area moved, so part of its tile set
// sits outside the manifest this page built from its older
// definition. An id-level proof would bless the prune; the content
// proof must refuse it.
{
  const pack = await runScenario({ 'route-a': { __tiles: [A, ORPHAN] } });
  const remaining = (await pack.keys()).map(r => r.url);
  check('recreated route, same id, moved area: orphan survives (prune skipped, cache preserved)', remaining.includes(new URL(ORPHAN).href));
}

// Scenario 5: the size map's write path - a landed write stands; a failed write deletes the persisted map.
{
  lsWrites.length = 0; lsDels.length = 0;
  vm.runInContext(`packSizesSave(new Map([['https://tiles.example/a', 5]]))`, ctx);
  check('landed size-map write stands (no delete)', lsWrites.some(([k]) => k === 'snowroute.v5.packsizes') && lsDels.length === 0);
  failSizeSave = true;
  vm.runInContext(`packSizesSave(new Map([['https://tiles.example/a', 9]]))`, ctx);
  check('failed size-map write deletes the persisted map', lsDels.includes('snowroute.v5.packsizes'));
  failSizeSave = false;
}

// Scenario 6 (re-judged for 1.347): an unreadable refresh never replaces the working entry
{
  storedMapRaw = JSON.stringify({ [new URL(A).href]: 999, [new URL(G).href]: 50, [new URL(C).href]: 200 });
  failBlobFor = new URL(A).href;
  const pack = await runScenario({ 'route-a': { __tiles: [A, G, C] } }, [A, G, C]); // a complete pack: the press is the full refresh, so the measured A is re-fetched
  const savedMaps = lsWrites.filter(([k]) => k === 'snowroute.v5.packsizes');
  const finalMap = savedMaps.length ? JSON.parse(savedMaps[savedMaps.length - 1][1]) : {};
  const standingA = await pack.match(A);
  check('the unreadable refresh never replaced the working entry', !!standingA && (await standingA.blob()).size === SIZES[new URL(A).href]);
  check('the persisted map re-measures the standing body, never the stale 999', finalMap[new URL(A).href] === SIZES[new URL(A).href]);
  storedMapRaw = null; failBlobFor = null;
}

// Scenario 7 (1.347, Codex round 7): an entry unreadable at the weigh pass keeps its persisted weight in the budget
{
  stores.clear();
  const pack = await fakeCaches.open('snowroute-offline-v1');
  const unreadable = { size: 1000, clone() { return unreadable; }, async blob() { throw new Error('rig: body unreadable'); } };
  await pack.put(A, unreadable); // a 1000-byte entry (cap 1200) whose body cannot be read this press
  await pack.put(G, makeResponse(SIZES[new URL(G).href]));
  storedMapRaw = JSON.stringify({ [new URL(A).href]: 1000, [new URL(G).href]: 50 });
  failBlobFor = new URL(A).href; // the refresh of A also fails to produce a readable body
  lsWrites.length = 0; lsDels.length = 0; callOrder.length = 0; elements.xPreStat.textContent = '';
  sandbox.preloadRunning = false;
  sandbox.upGetAll = async () => ({ 'route-a': { __tiles: [A, G, C] } });
  opsLog.length = 0;
  await harness.click();
  const remaining = (await pack.keys()).map(r => r.url);
  check('the unreadable entry is retained, never replaced by its failed refresh', remaining.includes(new URL(A).href));
  check('the retained weight binds the budget: the 200-byte newcomer does not fit beside it and is not stored', !remaining.includes(new URL(C).href));
  const savedMaps7 = lsWrites.filter(([k]) => k === 'snowroute.v5.packsizes');
  const persisted7 = savedMaps7.length ? JSON.parse(savedMaps7[savedMaps7.length - 1][1]) : {};
  check('the retained weight persists in the size map for the next press', persisted7[new URL(A).href] === 1000);
  storedMapRaw = JSON.stringify(persisted7); // the next press loads the persisted map, as a later boot does
  lsWrites.length = 0; lsDels.length = 0; callOrder.length = 0; elements.xPreStat.textContent = '';
  sandbox.preloadRunning = false;
  opsLog.length = 0;
  await harness.click();
  const remaining2 = (await pack.keys()).map(r => r.url);
  check('on the next press the retained weight still binds: the newcomer is still not stored', !remaining2.includes(new URL(C).href));
  storedMapRaw = null; failBlobFor = null;
}

// Scenario 8 (1.347, Codex round 11): replacing the retained unreadable entry charges only the size delta
{
  stores.clear();
  const pack = await fakeCaches.open('snowroute-offline-v1');
  const unreadable = { size: 1000, clone() { return unreadable; }, async blob() { throw new Error('rig: body unreadable'); } };
  await pack.put(A, unreadable); // the same retained entry, but this press the network copy reads fine
  await pack.put(G, makeResponse(SIZES[new URL(G).href]));
  await pack.put(C, makeResponse(SIZES[new URL(C).href])); // a complete pack: the press is the full refresh, so the retained entry is re-fetched
  storedMapRaw = JSON.stringify({ [new URL(A).href]: 1000, [new URL(G).href]: 50, [new URL(C).href]: 200 });
  lsWrites.length = 0; lsDels.length = 0; callOrder.length = 0; elements.xPreStat.textContent = '';
  sandbox.preloadRunning = false;
  sandbox.upGetAll = async () => ({ 'route-a': { __tiles: [A, G, C] } });
  const realFetch = sandbox.fetch; // this scenario's network copy of A is a readable 1000 bytes, the retained entry's own size
  sandbox.fetch = async u => { if (new URL(u).href === new URL(A).href) return { ok: true, clone() { return makeResponse(1000); } }; return realFetch(u); };
  opsLog.length = 0;
  await harness.click();
  sandbox.fetch = realFetch;
  const standingA = await pack.match(A);
  let readBack = -1;
  try { readBack = (await standingA.blob()).size; } catch (e) { readBack = -1; }
  check('the same-size readable replacement lands: only the delta was charged, so the cap never refused it', readBack === 1000);
  storedMapRaw = null; failBlobFor = null;
}

// Scenario 9 (1.347, Codex round 13): an invalid entry whose deletion FAILS keeps its weight in the budget
{
  stores.clear();
  const pack = await fakeCaches.open('snowroute-offline-v1');
  const htmlBody = { size: 1000, clone() { return htmlBody; }, async blob() { return new Blob(['<html>' + 'x'.repeat(987) + '</html>']); } };
  await pack.put(A, htmlBody); // a 1000-byte maintenance page (cap 1200): invalid, and this press cannot delete it
  await pack.put(G, makeResponse(SIZES[new URL(G).href]));
  storedMapRaw = JSON.stringify({ [new URL(A).href]: 1000, [new URL(G).href]: 50 });
  failDeleteFor = new URL(A).href;
  failBlobFor = new URL(A).href; // the refresh of A also fails: the invalid body stays
  lsWrites.length = 0; lsDels.length = 0; callOrder.length = 0; elements.xPreStat.textContent = '';
  sandbox.preloadRunning = false;
  sandbox.upGetAll = async () => ({ 'route-a': { __tiles: [A, G, C] } });
  opsLog.length = 0;
  await harness.click();
  const remaining = (await pack.keys()).map(r => r.url);
  check('the undeletable invalid entry remains stored', remaining.includes(new URL(A).href));
  check('its weight still binds the budget: the 200-byte newcomer is not stored past the cap', !remaining.includes(new URL(C).href));
  storedMapRaw = null; failBlobFor = null; failDeleteFor = null;
}

if (failures > 0) process.exit(1);
