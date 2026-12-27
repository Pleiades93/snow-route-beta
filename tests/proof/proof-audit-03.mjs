import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractFn } from '../browser/extract-fn.mjs';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const part = name => read('parts/' + name + '.js');

const a = part('app4'), b = part('app5');
const manifest = extractFn(a, 'async function freshPackManifest(');
const migrate = extractFn(b, 'async function migratePack(');
const assess = extractFn(a, 'async function bodyIsHtml(') + '\n' + extractFn(a, 'async function assessPackBody('); // 1.347: migratePack judges bodies through the shared assessment, so the world carries it like the handler's other helpers
const known = 'https://example.org/5w', north = 'https://example.org/north';
const tiles = new Set([known, north]);
let stored = null, releases = 0, flags = 0, locked = false, registered = [known];
const cache = {
  keys: async () => [...tiles].map(url => ({url})), delete: async url => tiles.delete(url),
  match: async url => tiles.has(url.url || url) ? new Response('tile') : undefined
};
let initCalls = 0;
const boot = {state:'done', fromLegacy:3, drained:3, migrated:true, legacyDeleted:true};
const run = Function('env', 'with(env){' + manifest + assess + migrate + ';return migratePack}')({
  window: { caches: {}, __userPacksReady: Promise.resolve(boot) }, caches: {open: async () => cache}, noop(){},
  takePackWriteTurn: async () => { locked = true; return () => { locked = false; releases++; }; },
  initUserPacks: async () => { initCalls++; return {state:'done'}; },
  upGetAll: async () => { assert(locked); return stored; }, readUserPacks: () => ({}),
  normalizePack: raw => ({ok:true,pack:raw}), packTileUrls: pack => [pack.url],
  preloadUrlList: () => registered, hrefOf: u => u, packMigFingerprint: () => 'fp',
  anyPreloadRecord: () => true, lsGet: () => null, PACKMIG_KEY:'flag', PACKSIZE_KEY:'sizes',
  PACKMIG_CENSUS_KEY:'counts', PACKPROOF_KEY:'proof', lsSet: () => {flags++; return true;}, lsDel(){},
  packSizesLoad: () => new Map(), packSizesSave(){}, packProofLoad: () => new Set(), packProofSave(){}, OFFLINE_PACK_CAP_BYTES:1000
});
assert.equal((await run()).why, 'registration');
stored = {north:{url:north}};
assert.equal((await run()).why, 'registration');
assert.deepEqual([...tiles], [known,north]);
assert.equal(flags, 0);
registered = [known,north];
tiles.add('https://example.org/obsolete');
const result = await run();
assert.equal(result.ok, true, JSON.stringify(result));
assert.deepEqual([...tiles], [known,north]);
assert.equal(releases, 3);
assert.equal(flags, 1);
assert.equal(initCalls, 0, 'migration must not rerun boot registration');
boot.state = 'failed';
tiles.add('https://example.org/other-tab');
assert.equal((await run()).why, 'registration');
assert(tiles.has('https://example.org/other-tab'));
assert.equal(flags, 1);
assert.equal(releases, 4);

console.log('PASS: migration preserves unproven tiles and prunes verified orphans');

// 1.347 (Codex round 7): deleting an invalid entry releases its weight before the replacement is judged
{
  const BAD = 'https://example.org/bad';
  const goodBody = new Blob([new Uint8Array(250).fill(2)]);
  const badBody = new Blob(['<html>' + 'x'.repeat(236) + '</html>']); // 250 bytes of maintenance page
  const knownBody = new Blob([new Uint8Array(600).fill(1)]);
  boot.state = 'done';
  stored = { 'route-a': { url: known }, 'route-b': { url: BAD } };
  registered = [known, BAD];
  tiles.clear(); tiles.add(known); tiles.add(BAD);
  let badReads = 0;
  const puts = [];
  cache.put = async (url) => { puts.push(url.url || url); };
  cache.match = async url => { const u = url.url || url;
    if (u === BAD) { badReads++; return new Response(badReads <= 2 ? badBody : goodBody); } // census + existing-check reads see the pack's invalid copy; the tiles-cache read sees the usable replacement
    if (u === known) return new Response(knownBody);
    return undefined; };
  const healed = await run();
  assert.equal(healed.ok, true, 'the replacement fits once the deleted entry stops charging the budget: ' + JSON.stringify(healed));
  assert.deepEqual(puts, [BAD], 'the usable replacement was promoted into the pack: ' + JSON.stringify(puts));
  console.log('PASS: migration releases a deleted entry\'s weight before judging its replacement');
}

// 1.347 (Codex round 16): an unreadable existing body is judged and replaced, never an abort for the whole migration
{
  const BAD2 = 'https://example.org/bad2';
  const goodBody2 = new Blob([new Uint8Array(120).fill(3)]);
  boot.state = 'done';
  stored = { 'route-a': { url: known }, 'route-c': { url: BAD2 } };
  registered = [known, BAD2];
  tiles.clear(); tiles.add(known); tiles.add(BAD2);
  let bad2Reads = 0;
  const puts2 = [];
  cache.put = async (url) => { puts2.push(url.url || url); };
  cache.match = async url => { const u = url.url || url;
    if (u === BAD2) { bad2Reads++; if (bad2Reads <= 2) return { blob: async () => { throw new Error('rig: body unreadable'); } }; return new Response(goodBody2); } // census + existing-check reads reject; the tiles read succeeds
    if (u === known) return new Response(new Blob([new Uint8Array(600).fill(1)]));
    return undefined; };
  const healed2 = await run();
  assert.equal(healed2.ok, true, 'one unreadable entry does not abort the migration: ' + JSON.stringify(healed2));
  assert.deepEqual(puts2, [BAD2], 'the unreadable entry was replaced from the browsing cache: ' + JSON.stringify(puts2));
  console.log('PASS: migration judges an unreadable body instead of aborting');
}

// 1.347 (Codex round, delete-failure accounting): a failed deletion keeps the entry's weight; a replacement is charged by delta
{
  const BAD3 = 'https://example.org/bad3';
  const badBody3 = new Blob(['<html>' + 'x'.repeat(887) + '</html>']); // 900 bytes of maintenance page
  const goodBody3 = new Blob([new Uint8Array(200).fill(4)]);
  boot.state = 'done';
  stored = { 'route-a': { url: known }, 'route-d': { url: BAD3 } };
  registered = [known, BAD3];
  tiles.clear(); tiles.add(known); tiles.add(BAD3);
  let bad3Reads = 0;
  const puts3 = [];
  cache.put = async (url) => { puts3.push(url.url || url); };
  cache.delete = async url => { if ((url.url || url) === BAD3) throw new Error('rig: delete fails'); return tiles.delete(url.url || url); };
  cache.match = async url => { const u = url.url || url;
    if (u === BAD3) { bad3Reads++; return new Response(bad3Reads <= 2 ? badBody3 : goodBody3); } // census + existing-check reads see the invalid copy; the tiles read sees the replacement
    if (u === known) return new Response(new Blob([new Uint8Array(50).fill(1)]));
    return undefined; };
  const healed3 = await run();
  assert.equal(healed3.ok, true, 'the migration completes with the undeletable entry retained in the accounting: ' + JSON.stringify(healed3));
  assert.deepEqual(puts3, [BAD3], 'the replacement was promoted over the retained entry: ' + JSON.stringify(puts3));
  // and in a fresh world at the Codex scale (cap 100), the retained weight still binds
  const LATE = 'https://example.org/late';
  const badBody3s = new Blob(['<html>' + 'x'.repeat(77) + '</html>']); // 90 bytes of maintenance page
  const goodBody3s = new Blob([new Uint8Array(20).fill(4)]);
  const tiles2 = new Set([known, BAD3]);
  const puts3b = [];
  const cache2 = {
    keys: async () => [...tiles2].map(url => ({ url })), delete: async url => { if ((url.url || url) === BAD3) throw new Error('rig: delete fails'); return tiles2.delete(url.url || url); },
    put: async (url) => { puts3b.push(url.url || url); },
    match: async url => { const u = url.url || url;
      if (u === BAD3) return new Response(badBody3s);
      if (u === LATE) return new Response(goodBody3s);
      if (u === known) return new Response(new Blob([new Uint8Array(10).fill(1)]));
      return undefined; }
  };
  const run2 = Function('env', 'with(env){' + manifest + assess + migrate + ';return migratePack}')({
    window: { caches: {}, __userPacksReady: Promise.resolve(boot) }, caches: { open: async () => cache2 }, noop(){},
    takePackWriteTurn: async () => () => {},
    initUserPacks: async () => ({ state: 'done' }),
    upGetAll: async () => ({ 'route-a': { url: known }, 'route-d': { url: BAD3 }, 'route-e': { url: LATE } }), readUserPacks: () => ({}),
    normalizePack: raw => ({ ok: true, pack: raw }), packTileUrls: pack => [pack.url],
    preloadUrlList: () => [known, BAD3, LATE], hrefOf: u => u, packMigFingerprint: () => 'fp2',
    anyPreloadRecord: () => true, lsGet: () => null, PACKMIG_KEY: 'flag', PACKSIZE_KEY: 'sizes',
    PACKMIG_CENSUS_KEY: 'counts', PACKPROOF_KEY: 'proof', lsSet: () => true, lsDel(){},
    packSizesLoad: () => new Map(), packSizesSave(){}, packProofLoad: () => new Set(), packProofSave(){}, OFFLINE_PACK_CAP_BYTES: 100
  });
  const healed3b = await run2();
  assert.equal(healed3b.ok, false, 'the retained 90 still binds: the late 20 cannot fit and the migration reports it: ' + JSON.stringify(healed3b));
  assert.deepEqual(puts3b, [], 'nothing was promoted past the retained weight: ' + JSON.stringify(puts3b));
  console.log('PASS: migration keeps a failed deletion\'s weight and charges replacements by delta');
}

const packState = extractFn(a, 'async function packState(');
const bodyIsHtml = extractFn(a, 'async function bodyIsHtml(');
const status = a.slice(a.indexOf('async function renderStatus('), a.indexOf('  // HEALTH - each row')) + '}';
const previous = JSON.stringify({at:1620000000000, saved:2, total:2, routeSaved:2});
const element = () => ({textContent:'', innerHTML:'', style:{},classList:{remove(){}}});
const nodes = Object.fromEntries(['stMapsLine','stMapsSub','xPre','xPreStat','xPreBar','xPreFill','stDel'].map(id=>[id,element()]));
const route = {id:'5w', name:'5W'};
let keys = null;
const cacheApi = {open:async()=>({keys:async()=>keys.map(url=>({url})),match:async()=>new Response('x')})};
const env = {
  window:{caches:cacheApi},caches:cacheApi,preloadUrlList:()=>[known,north],packTileUrls:()=>new Set([north]),
  reqUrl:r=>r.url, hrefOf:u=>u,activeRoute:route,ROUTE_PACKS:[route],LS:{pre:'saved'},routeKeys:()=>({pre:'saved'}),
  lsGet:()=>previous,parseJ:JSON.parse,fmtStoreSize:()=>'',preloadRunning:false,$:id=>nodes[id]
};
const ui = Function('env','with(env){'+bodyIsHtml+extractFn(a, 'async function assessPackBody(')+packState+status+'; return {packState,renderStatus}}')(env); // 1.347: packState judges through the shared assessment too
assert.equal((await ui.packState()).complete, false, 'unavailable cache cannot verify a prior count');
await ui.renderStatus(true);
assert.match(nodes.stMapsLine.textContent,/Unverified/);
assert(nodes.xPreStat.textContent.includes(new Date(JSON.parse(previous).at).toLocaleDateString()));
keys = [known,'https://example.org/old'];
const changed = await ui.packState();
assert.equal(changed.complete,false);
assert.equal(changed.cached,1);
await ui.renderStatus(true);
assert.match(nodes.stMapsLine.textContent,/Partial/);
keys = [known,north];
assert.equal((await ui.packState()).complete,true);
await ui.renderStatus(true);
assert.match(nodes.stMapsLine.innerHTML,/Downloaded/);
console.log('PASS: status verifies current URLs and preserves historical dates');

// a body that cannot be read is not downloaded: missing is a gap,
// rejected lookups and unreadable bodies are unverified
{
  let mode = 'ok';
  const faultCache = {open:async()=>({keys:async()=>[known,north].map(url=>({url})),
    match:async()=> mode === 'missing' ? undefined : mode === 'rejected' ? Promise.reject(new Error('lookup')) :
      {blob:async()=> mode === 'unreadable' ? Promise.reject(new Error('body')) : new Blob(['x'])}})};

  const fenv = {
    window:{caches:faultCache},caches:faultCache,preloadUrlList:()=>[known,north],packTileUrls:()=>new Set([north]),
    reqUrl:r=>r.url, hrefOf:u=>u,ROUTE_PACKS:[route]
  };
  const fui = Function('env','with(env){'+bodyIsHtml+extractFn(a, 'async function assessPackBody(')+packState+'; return {packState}}')(fenv);
  mode = 'ok';
  const okState = await fui.packState();
  assert.equal(okState.complete, true); assert.equal(okState.bytes, 2);
  mode = 'missing';
  const gapState = await fui.packState();
  assert.equal(gapState.cached, 0); assert.equal(gapState.complete, false);
  mode = 'rejected';
  assert.equal((await fui.packState()).cached, -1, 'a rejected lookup is unverified, never counted');
  mode = 'unreadable';
  assert.equal((await fui.packState()).cached, -1, 'an unreadable body is unverified, never counted');
  console.log('PASS: status counts only bodies it actually read');
}

// a readable HTML page is not a downloaded map file, whatever its type header says; an empty body still counts
{
  let body = new Blob(['tile']);
  const htmlCache = {open:async()=>({keys:async()=>[known,north].map(url=>({url})),
    match:async()=>({blob:async()=>body})})};
  const henv = {
    window:{caches:htmlCache},caches:htmlCache,preloadUrlList:()=>[known,north],packTileUrls:()=>new Set([north]),
    reqUrl:r=>r.url, hrefOf:u=>u,ROUTE_PACKS:[route]
  };
  const hui = Function('env','with(env){'+bodyIsHtml+extractFn(a, 'async function assessPackBody(')+packState+'; return {packState}}')(henv);
  body = new Blob(['<!doctype html><html><head><title>Maintenance</title></head></html>'], {type:'text/html'});
  const htmlState = await hui.packState();
  assert.equal(htmlState.cached, 0, 'an HTML maintenance page must not count as a downloaded map file');
  assert.equal(htmlState.complete, false);
  body = new Blob(['<html><body>Service temporarily unavailable</body></html>']); // no declared type: the bytes themselves give it away
  assert.equal((await hui.packState()).cached, 0, 'a typeless HTML body must not count either');
  body = new Blob([]);
  const emptyState = await hui.packState();
  assert.equal(emptyState.cached, 2, 'an empty body is a valid empty tile and still counts');
  assert.equal(emptyState.complete, true);
  console.log('PASS: status refuses HTML bodies and still counts empty tiles');
}

const probe = extractFn(b,'async function bootUpdateCheck(');
async function delayed(start) {
  const events = [];
  let probed = false;
  const page = {
    bootUpdateStarted:false, DP:{lastInteractAt:0},creating:false,runStart:0,routeLoaded:false,phCaptureStreet:null,
    navigator:{serviceWorker:{getRegistration:async()=>({update:async()=>{}})},userActivation:{hasBeenActive:false}},
    document:{hidden:false},sessionStorage:{getItem:()=>null,setItem:()=>events.push('marked')},
    location:{pathname:'/',replace:()=>events.push('reload')},$:()=>({textContent:'1'}),
    parseVerLabel:v=>[1,Number(v)],probeServedVer:async()=>{start(page);probed=true;return '2';}
  };
  await Function('env','with(env){'+probe+';return bootUpdateCheck()}')(page);
  assert(probed);
  return events;
}
assert.deepEqual(await delayed(()=>{}),['marked','reload']);
for (const start of [p=>p.creating=true,p=>p.phCaptureStreet='Velmar',p=>p.runStart=1,p=>p.DP.lastInteractAt=1,
  p=>p.navigator.userActivation.hasBeenActive=true,p=>p.routeLoaded=true,p=>p.document.hidden=true]) {
  assert.deepEqual(await delayed(start),[], 'delayed automatic update defers after '+start);
}
console.log('PASS: delayed automatic update defers after interaction and during work');
