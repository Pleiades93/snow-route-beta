// Run from the repo root with node --test tests/route-identity.mjs.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

function section(part, start, end = '\n}') {
  const source = readFileSync('parts/' + part + '.js', 'utf8');
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, start);
  return source.slice(a, b + (end === '\n}' ? 2 : 0));
}

function scenario(failedReads = 0) {
  const db = new Map(), slots = new Map(), routes = [], banners = [];
  const init = Function('db','slots','ROUTE_PACKS','banners','failedReads', `
    const SHIPPED_PACK_IDS = new Set(['5w']), activeRoute = null, routeLoaded = true;
    const showBanner = (...args) => banners.push(args), idEq = id => p => p.id === id;
    const $ = () => ({value:'North'}), draft = {primaries:[],osmNames:{}}, crCov = null;
    const crFilteredRoads = () => ({ 'Main St': [[[43, -79], [43.001, -79]]] });
    const lsSet = (k,v) => !!slots.set(k,v), lsDel = k => slots.delete(k), lsGet = k => slots.get(k) ?? null;
    const parseJ = (s,d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch { return d; } }; // the instance witness (create-packs) reads its registry through app1's parser: the world supplies it
    const USERPACKS_KEY = 'legacy', localStorage = {getItem:k=>slots.get(k) ?? null};
    const rawRead = localStorage.getItem, RAW_READ_FAILED = {};
    const txDel = k => { if (k === 'north.notes') return {ok:false}; slots.delete(k); return {ok:true}; };
    const routeKeys = id => ({notes:id+'.notes',pre:id+'.pre'});
    const noop = () => {}, renderRouteLists = noop, exitCreate = noop, openRouteMenu = noop;
    const showRmPane = noop, LS_GLOBAL = {}, preloadUrlList = () => [], packTileUrls = () => new Set();
    const upTx = async (mode,f) => {
      const req = f({
        getAll:()=>[...db.values()], add:r=>db.has(r.id)?UP_TX_FAILED:db.set(r.id,r),
        put:r=>db.set(r.id,r), delete:k=>db.delete(k),
        get:k=>mode === 'readwrite' ? {result:db.get(k)} : failedReads-- > 0 ? UP_TX_FAILED : db.get(k)
      });
      if (req?.onsuccess) { req.onsuccess(); return req.result; }
      return req;
    };
    ${section('app1','const MLAT', '\n')}
    ${section('app1','const PACK_FIELDS', '\n')}
    ${section('app1','const PACK_NAME_MAX', '\n')}
    ${section('app1','const PACK_STREETS_MAX', '\n')}
    ${section('app1','const PACK_TILENAME_MAX', '\n')}
    ${section('app1','const PACK_BOX_MAX_DEG', '\n')}
    ${section('app1','function distM(', '\n')}
    ${section('app1','function computeRouteBox(')}
    ${section('create-packs','function readUserPacks()', '// ===== created routes')}
    ${section('create-packs','function normalizePack(')}
    ${section('create-packs','function mergeUserPacks()')}
    ${section('create-packs','const UP_READ_FAILED', 'function upIdbOpen')}
    ${section('create-packs','async function upGetAll()', 'async function upDel(id, expected)')}
    ${section('create-packs','async function upDel(id, expected)', '// ===== photo files')}
    ${section('create-packs','function uniqueRouteId')}
    ${section('create-save','let crSaveInFlight')}
    ${section('app5','function unloadRouteToBoot', 'function askDeleteRoute')}
    ${section('create-packs','async function initUserPacks')}
    ${section('create-packs','async function refreshPickerFromStore')}
    return {init:initUserPacks,boot:mergeUserPacks,save:saveDraftRoute,remove:deleteRoute,upPut,upDel,refresh:refreshPickerFromStore};
  `);
  return {db,slots,routes,banners,...init(db,slots,routes,banners,failedReads)};
}

test('an unseen stored route survives a same-name save and a retry succeeds', async () => {
  const {db,routes,save,upPut} = scenario();
  db.set('north',{id:'north',name:'Original'});
  await save();
  assert.equal(db.get('north').name,'Original');
  assert.equal(routes.length,0);
  db.clear();
  await save();
  assert.equal(routes.length,1);
  assert.ok(await upPut('north',{name:'Updated'}));
  assert.equal(db.get('north').name,'Updated');
});

test('overlapping deletes preserve the third row and both legacy removals', async () => {
  const {db,routes,slots,remove} = scenario();
  for (const id of ['a','b','c']) { db.set(id,{id}); routes.push({id}); }
  slots.set('legacy',JSON.stringify(Object.fromEntries(db)));
  await Promise.all([remove('a'),remove('b')]);
  assert.deepEqual(routes,[{id:'c'}]);
  assert.deepEqual(JSON.parse(slots.get('legacy')),{c:{id:'c'}});
});

test('a failed wipe cannot give a new route old notes', async () => {
  const {db,routes,slots,remove,save,banners} = scenario();
  db.set('north',{id:'north'});
  routes.push({id:'north'});
  slots.set('north.notes','old');
  await remove('north');
  assert.equal(banners.length,0);
  await save();
  assert.equal(db.has('north'),false);
  assert.equal(banners[0][0],"Route not saved");
  assert.equal(routes.length,0);
});

test('corrupt legacy bytes survive an independent save', async () => {
  const {db,slots,save} = scenario();
  slots.set('legacy','{');
  await save();
  assert.equal(slots.get('legacy'),'{');
  assert.equal(db.get('north').name,'North');
});

test('legacy migration cannot replace a concurrently inserted pack', async () => {
  const {db,slots,init} = scenario();
  db.set('north',{id:'north',name:'Current'});
  slots.set('legacy',JSON.stringify({north:{id:'north',name:'Legacy'}}));
  const status = await init();
  assert.equal(status.state,'done');
  assert.equal(status.drained,0);
  assert.equal(db.get('north').name,'Current');
  assert.ok(slots.has('legacy'));
});

test('duplicate deletion and legacy write failure preserve the pack', async () => {
  const {db,routes,slots,remove} = scenario();
  db.set('north',{id:'north'});
  routes.push({id:'north'});
  slots.set('legacy',JSON.stringify(Object.fromEntries(db)));
  const first = remove('north');
  const second = remove('north');
  slots.set('legacy','{');
  await Promise.all([first,second]);
  assert.deepEqual(db.get('north'),{id:'north'});
  assert.equal(routes.length,1);
});

test('retry verifies a committed insert after a read failure without rewriting it', async () => {
  const {db,routes,save} = scenario(1);
  await save();
  const inserted = db.get('north');
  assert.ok(inserted);
  assert.equal(routes.length,0);
  await save();
  assert.equal(routes.length,1);
  assert.equal(db.get('north'),inserted);
});

test('retry refuses a different route that replaced the unverified insert', async () => {
  const {db,routes,save} = scenario(1);
  await save();
  db.set('north',{id:'north',name:'Other'});
  await save();
  assert.equal(routes.length,0);
  assert.equal(db.get('north').name,'Other');
});

test('a valid legacy route still reserves its name', async () => {
  const {db,slots,save} = scenario();
  slots.set('legacy',JSON.stringify({north:{name:'Existing'}}));
  await save();
  assert.equal(db.size,0);
  assert.equal(JSON.parse(slots.get('legacy')).north.name,'Existing');
});

test('a stale picker delete leaves a replacement route and its data untouched', async () => {
  const {db,routes,slots,remove,banners} = scenario();
  const replacement = {id:'north',name:'North',roads:{'Main St':[[[43,-79],[43.002,-79]]]}};
  db.set('north',replacement);
  routes.push({id:'north',name:'North',roads:{'Main St':[[[43,-79],[43.001,-79]]]}});
  slots.set('legacy',JSON.stringify({north:replacement}));
  slots.set('north.notes','replacement notes');
  await remove('north');
  assert.deepEqual(db.get('north'),replacement);
  assert.equal(slots.get('north.notes'),'replacement notes');
  assert.equal(routes.length,1);
  assert.equal(banners[0][0],'Route not deleted');
});

test('a delete whose verification read fails is reported unverified, never as not-deleted', async () => {
  const {db,routes,slots,remove,banners} = scenario(1);
  const pack = {id:'north',name:'Original',roads:{'Main St':[[[43,-79],[43.001,-79]]]}};
  db.set('north',pack);
  routes.push({...pack});
  slots.set('legacy',JSON.stringify({north:pack}));
  await remove('north');
  assert.equal(banners[0][0],'Delete not verified');
  assert.equal(db.has('north'),false);
  assert.equal(routes.length,1); // the legacy home still holds the route: the refreshed row is its legacy copy
});

test('an unverified delete with no legacy copy leaves no row after the refresh', async () => {
  const {db,routes,remove,banners} = scenario(1);
  db.set('north',{id:'north',name:'Original'});
  routes.push({id:'north',name:'Original'});
  await remove('north');
  assert.equal(banners[0][0],'Delete not verified');
  assert.equal(db.has('north'),false);
  assert.equal(routes.length,0);
});

test('deleting the exact stored definition still removes it and wipes its slots', async () => {
  const {db,routes,slots,remove,banners} = scenario();
  db.set('south',{id:'south',name:'South',roads:{A:[9,9]}});
  routes.push({id:'south',name:'South',roads:{A:[9,9]}});
  slots.set('legacy',JSON.stringify({south:{id:'south',name:'South',roads:{A:[9,9]}}}));
  slots.set('south.notes','old notes');
  await remove('south');
  assert.equal(db.has('south'),false);
  assert.equal(slots.has('south.notes'),false);
  assert.equal(routes.length,0);
  assert.equal(banners.length,0);
});

test('a raw legacy record deletes against its own normalized picker row', async () => {
  const {db,routes,slots,remove,banners,init,boot} = scenario();
  const raw = {name:'Raw Route',roads:{'Main St':[[[43,-79],[43.001,-79]]]}};
  slots.set('legacy',JSON.stringify({raw}));
  boot();
  await init();
  assert.equal(routes.length,1);
  assert.ok(db.has('raw'));
  await remove('raw');
  assert.equal(db.has('raw'),false);
  assert.equal(routes.length,0);
  assert.equal(banners.length,0);
});

test('a legacy copy that disagrees with the row stops the delete before the store is touched', async () => {
  const {db,routes,slots,remove,banners} = scenario();
  const row = {id:'north',name:'North',roads:{'Main St':[[[43,-79],[43.001,-79]]]}};
  const replacement = {id:'north',name:'North',roads:{'Main St':[[[43,-79],[43.002,-79]]]}};
  db.set('north',structuredClone(row));
  routes.push(structuredClone(row));
  slots.set('legacy',JSON.stringify({north:replacement}));
  slots.set('north.notes','replacement notes');
  await remove('north');
  assert.deepEqual(db.get('north'),row); // the store record is untouched: the delete stopped whole
  assert.deepEqual(JSON.parse(slots.get('legacy')).north,replacement);
  assert.equal(slots.get('north.notes'),'replacement notes');
  assert.equal(banners[0][0],'Route not deleted');
  assert.equal(routes.length,1);
  assert.equal(routes[0].roads['Main St'][0][1][0],43.002); // the refresh shows the legacy instance, which wins its id
});

test('a route held only in the legacy store deletes when the legacy copy matches the row', async () => {
  const {db,routes,slots,remove,banners} = scenario();
  const pack = {id:'south',name:'South',roads:{'Main St':[[[43,-79],[43.001,-79]]]}};
  routes.push(structuredClone(pack));
  slots.set('legacy',JSON.stringify({south:pack}));
  slots.set('south.notes','legacy notes');
  await remove('south');
  assert.equal(db.has('south'),false);
  assert.equal(slots.has('legacy'),false); // the legacy home is emptied by the verified shadow removal, not by the absent store verdict
  assert.equal(slots.has('south.notes'),false);
  assert.equal(routes.length,0);
  assert.equal(banners.length,0);
});

test('an absent store record with no legacy copy refuses the delete and claims nothing', async () => {
  const {db,routes,slots,remove,banners} = scenario();
  routes.push({id:'north',name:'North',roads:{'Main St':[[[43,-79],[43.001,-79]]]}});
  slots.set('north.notes','orphaned notes');
  await remove('north');
  assert.equal(banners[0][0],'Route not deleted');
  assert.equal(slots.get('north.notes'),'orphaned notes'); // no wipe rides an unvouched delete
  assert.equal(routes.length,0); // the refresh drops a row no home holds
});

test('an identical recreation with a different generation survives a stale delete', async () => {
  const {db,routes,slots,remove,banners} = scenario();
  const base = {id:'north',name:'North',roads:{'Main St':[[[43,-79],[43.001,-79]]]}};
  db.set('north',{...structuredClone(base),gen:'g2'});
  routes.push({...structuredClone(base),gen:'g1'});
  slots.set('legacy',JSON.stringify({north:{...base,gen:'g2'}}));
  slots.set('north.notes','recreated instance notes');
  await remove('north');
  assert.equal(db.get('north').gen,'g2');
  assert.equal(JSON.parse(slots.get('legacy')).north.gen,'g2');
  assert.equal(slots.get('north.notes'),'recreated instance notes');
  assert.equal(banners[0][0],'Route not deleted');
});

test('the same generation on an identical route still deletes', async () => {
  const {db,routes,slots,remove,banners} = scenario();
  const base = {id:'north',name:'North',roads:{'Main St':[[[43,-79],[43.001,-79]]]}};
  db.set('north',{...structuredClone(base),gen:'g1'});
  routes.push({...structuredClone(base),gen:'g1'});
  slots.set('legacy',JSON.stringify({north:{...base,gen:'g1'}}));
  await remove('north');
  assert.equal(db.has('north'),false);
  assert.equal(slots.has('legacy'),false);
  assert.equal(routes.length,0);
  assert.equal(banners.length,0);
});

test('a save mints a generation and a recreation under the same name gets a different one', async () => {
  const {db,routes,remove,save} = scenario();
  await save();
  const first = db.get('north');
  assert.ok(first && typeof first.gen === 'string' && first.gen.length > 0);
  await remove('north');
  assert.equal(db.has('north'),false);
  assert.equal(routes.length,0);
  await save();
  const second = db.get('north');
  assert.ok(second && typeof second.gen === 'string' && second.gen.length > 0);
  assert.notEqual(second.gen,first.gen);
});

test('a picker refresh keeps the legacy definition where legacy and store differ', async () => {
  const {db,routes,slots,refresh} = scenario();
  db.set('dual',{id:'dual',name:'Store Copy',roads:{'Main St':[[[43,-79],[43.001,-79]]]}});
  slots.set('legacy',JSON.stringify({dual:{name:'Legacy Copy',roads:{'Main St':[[[43,-79],[43.002,-79]]]}}}));
  routes.push({id:'dual',name:'Store Copy'});
  await refresh();
  assert.equal(routes.length,1);
  assert.equal(routes[0].name,'Legacy Copy');
});
