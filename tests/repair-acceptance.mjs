// The repair plan's acceptance rows, extraction half: G1, P1, R1.3-R1.4, R2, R3.1 (drive261 carries the rest)
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractFn } from './browser/extract-fn.mjs';

function section(part, start, end = '\n}') {
  const source = readFileSync('parts/' + part + '.js', 'utf8');
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'section: ' + start);
  return source.slice(a, b + (end === '\n}' ? 2 : 0));
}
function seg(part, start, end) {
  const source = readFileSync('parts/' + part + '.js', 'utf8');
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'seg: ' + start);
  return source.slice(a, b);
}

// ================= GPS world (the stage-gps shape) =================
const app3src = readFileSync('parts/app3.js', 'utf8');
const app1src = readFileSync('parts/app1.js', 'utf8');
const app4src = readFileSync('parts/app4.js', 'utf8');
const gpsConstants = ['MLAT', 'GPS_ACCURACY_M', 'GPS_STILL_MPS', 'TRAIL_WINDOW_S', 'COV_RADIUS_M']
  .map(k => app1src.split('\n').find(l => l.startsWith('const ' + k + ' ='))).join('\n');
const gpsRun = Function('points', 'sideLat', 'failLeft', 'activeInstanceStale = () => false', gpsConstants + '\n'
  + extractFn(app1src, 'function distM(') + extractFn(app1src, 'function trailSegments(') + extractFn(app1src, 'function saveSess(')
  + extractFn(app3src, 'function trailKm(') + extractFn(app3src, 'function buildSnap(') + extractFn(app4src, 'function buildGpx(')
  + app3src.slice(app3src.indexOf('let kf = null'), app3src.indexOf('let facingDeg'))
  + app3src.slice(app3src.indexOf('let covSetsFor'), app3src.indexOf('let weakToastAt'))
  + extractFn(app3src, 'function acceptFix(') + `
const noop=()=>{},fixLogRaw=noop,fixLogOut=noop,stopGps=noop,showBanner=noop,
  renderTick=noop,startRenderLoop=noop,updateHeading=noop,dispHoldFix=noop,snapFix=noop,setSpdNum=noop,map=null,routeBox=null,PERSIST={flush:noop,fenced:()=>false},markDirty=noop,streetComplete=()=>false;
let lastFixTs=0,lastGood,lastFixAt,gpsAccM,gpsDenied,lastFixSpd,gpsPos,dispPos,dispOff,offRouteArmed,runStart=1000000,gpsFromRun=true,trail=[],coveredIdx={},STREETNAMES=['Main','Side'],SAMPLES={Main:[[44,-79]],Side:[[sideLat,-79]]};
let clock=runStart; class Date extends globalThis.Date {static now(){return clock;}}
let trailSessions=[],saved=[],attempts=0;
const lsGet=()=>null,LS={sess:'sess'}, storeOk=()=>({ok:true}), storeFail=()=>({ok:false});
function lsSet(k,v){ attempts++; if (failLeft > 0) { failLeft--; return false; } saved=JSON.parse(v); return true; }
const RUNDIST={cur:{run:runStart,m:0,end:null},bank:noop,${extractFn(app3src, 'record(newPt) {')},${extractFn(app3src, 'adopt() {')},${extractFn(app3src, 'distance() {')},${extractFn(app3src, 'reset() {')}};
let runSnap=null,histOpen=false,cleanIdx=null,cleanDelArmed=false,cleanDelArmedAt=NaN,cleanDelTimer=0,noteFor=null;
const $=()=>({classList:{add:noop}});
const RUN={${extractFn(app3src, 'switchReset() {')}};
for(const st of points){
  const [dt,latitude,accuracy,speed=null,fixTime=dt,lng=-79]=st;
  clock=1000000+dt;
  acceptFix({timestamp:1000000+fixTime,coords:{latitude,longitude:lng,accuracy,speed,heading:null}});
}
trailSessions=saved;
const meters=RUNDIST.cur.m;
RUNDIST.adopt();
const doneSet=new Set(['Main']),doneTsSorted=()=>[],doneVia={},doneTimes={},notes={},BOARD={sidesCopy:()=>({p:{}})},totalWorkM=()=>0,geoFingerprint=()=>'',gpsGapRuns=new Map();
return {trail,meters,coveredIdx,gpsPos,restored:RUNDIST.cur.m,gpx:buildGpx(),archive:buildSnap().km,saved};`);
const START = [0, 44, 5];
const side = r => !!(r.coveredIdx.Side && r.coveredIdx.Side.length);

test('G1.1 a stationary bounce below the jump threshold earns no distance and no coverage', () => {
  for (const off of [0.0006, 0.00067, 0.00068, 0.001]) { // 66.79 m, 74.58 m, 75.70 m, 111.32 m
    for (const weakAt of [9999, 10000]) {
      const dLat = 44 + off;
      const r = gpsRun([START, [weakAt, dLat, 180], [12000, dLat, 5], [13000, 44, 5]], dLat);
      assert.equal(+r.meters.toFixed(2), 0, 'displacement ' + off + ' weak@' + weakAt);
      assert.equal(side(r), false, 'no Side credit at ' + off);
    }
  }
});

test('G1.2 the verdict survives the no-weak-callback, duplicate-stamp and backward-stamp variants', () => {
  const dLat = 44.0006; // 66.79 m
  const silence = gpsRun([START, [12000, dLat, 5], [13000, 44, 5]], dLat); // no weak fix at all: the gap alone must convict
  assert.equal(+silence.meters.toFixed(2), 0); assert.equal(side(silence), false);
  const fast = gpsRun([START, [1000, dLat, 5], [2000, 44, 5]], dLat); // 66.79 m in 1 s: impossible speed, far under any duration test
  assert.equal(+fast.meters.toFixed(2), 0); assert.equal(side(fast), false);
  const dup = gpsRun([START, [12000, dLat, 5, null, 12000], [12500, dLat, 5, null, 12000], [13000, 44, 5]], dLat); // one measurement delivered twice confirms nothing
  assert.equal(+dup.meters.toFixed(2), 0); assert.equal(side(dup), false);
  const dupJump = gpsRun([START, [0, 44.001, 5, null, 0], [1000, 44, 5]], 44.001); // a 111 m displacement carrying the anchor's own timestamp: no measurable interval, no commit
  assert.equal(+dupJump.meters.toFixed(2), 0); assert.equal(side(dupJump), false);
  const back = gpsRun([START, [5000, dLat, 5, null, -1000], [6000, 44, 5]], dLat); // a backward measurement stamp contributes nothing
  assert.equal(+back.meters.toFixed(2), 0); assert.equal(side(back), false);
});

test('G1.2 a confirmed sub-threshold relocation opens its segment at the measured position, never a blend', () => {
  const r = gpsRun([START, [1000, 44, 180], [2000, 44.0006, 5], [3500, 44.0006, 5]], 44.0003); // weak fix, then two agreeing fixes 1.5 s apart
  assert.equal(+r.meters.toFixed(2), 0, 'the relocation leg is never priced');
  assert.equal(side(r), false, 'no coverage at the never-measured intermediate latitude');
  assert.ok(r.trail.some(p => p[0] === 44.0006), 'the new segment records the confirming fix itself');
});

test('G1.2 a genuine relocation confirms as a new segment: post-move travel counts, the jump never does', () => {
  const dLat = 44.0006;
  const r = gpsRun([START, [12000, dLat, 5], [13500, dLat, 5], [14500, dLat + 0.00004, 5], [15500, dLat + 0.00004, 5]], dLat + 0.001);
  assert.ok(r.meters > 3.5 && r.meters < 6, 'only the slow post-relocation move counts, got ' + r.meters);
  assert.ok(r.saved.length >= 1, 'the confirmation committed a segment boundary');
});

test('G1.3 trace families: slow plowing, stop-and-go, turning, gap, sustained driving, parallel jitter', () => {
  const seq = (stepLat, n, dt = 1000, acc = 5) => Array.from({ length: n + 1 }, (_, i) => [i * dt, 44 + stepLat * i, acc]);
  const plow = gpsRun(seq(0.0000135, 20), 44.01); // ~1.5 m/s for 20 s
  assert.ok(plow.meters > 25 && plow.meters < 36, 'plowing: ' + plow.meters);
  const stopGo = gpsRun([[0, 44, 5], [1000, 44.000045, 5], [2000, 44.000045, 5], [12000, 44.000045, 5, 0], [13000, 44.00009, 5], [14000, 44.00009, 5]], 44.01);
  assert.ok(stopGo.meters > 7 && stopGo.meters < 13, 'stop-and-go: ' + stopGo.meters);
  const turnPts = []; for (let i = 0; i <= 10; i++) turnPts.push([i * 1000, 44, 5, null, i * 1000, -79 + 0.000025 * i]); // leg 1: east, ~2 m steps
  for (let i = 1; i <= 10; i++) turnPts.push([(10 + i) * 1000, 44 + 0.000018 * i, 5, null, (10 + i) * 1000, -78.99975]); // leg 2: north from the corner
  const turn = gpsRun(turnPts, 44.01);
  assert.ok(turn.meters > 30 && turn.meters < 48, 'turning: both legs count, got ' + turn.meters);
  const lastPt = turn.trail[turn.trail.length - 1];
  assert.ok(lastPt && lastPt[0] > 44.00015 && lastPt[1] > -78.9998, 'the recorded path ends past the corner on both axes: ' + JSON.stringify(lastPt));
  const gap = gpsRun([[0, 44, 5], [5000, 44.00009, 5], [40000, 44.00027, 5], [41500, 44.00027, 5], [42500, 44.00031, 5], [43500, 44.00031, 5]], 44.01);
  assert.ok(gap.meters > 12 && gap.meters < 20, 'gap: no bridge across the silence, got ' + gap.meters);
  const drive = gpsRun(seq(0.00009, 20), 44.01); // ~10 m/s sustained
  assert.ok(drive.meters > 150, 'sustained driving: ' + drive.meters);
  const fast = gpsRun(Array.from({ length: 11 }, (_, i) => [i * 5000, 44 + 0.0009 * i, 5]), 44.01); // ~100 m legs every 5 s: plausible speed, supra-threshold legs
  assert.ok(fast.meters > 800 && fast.trail.length >= 10, 'sustained supra-threshold travel prices every leg: ' + fast.meters + ' m over ' + fast.trail.length + ' points');
  assert.equal(fast.saved.length, 0, 'plausible travel inserts no relocation boundary');
  const jitter = []; for (let i = 0; i <= 20; i++) jitter.push([i * 1000, 44 + 0.000018 * i + (i % 2 ? 0.000135 : 0), 5]); // progress plus a 15 m side-to-side jitter
  const par = gpsRun(jitter, 44.01);
  assert.ok(par.meters > 20 && par.meters < 100, 'parallel jitter stays near the true path, got ' + par.meters);
});

test('G1.4 every recording consumer reads the same accepted decision, and the slow controls stay exact', () => {
  const dLat = 44.0006;
  const r = gpsRun([START, [9999, dLat, 180], [12000, dLat, 5], [13000, 44, 5]], dLat);
  assert.equal(+r.restored.toFixed(2), +r.meters.toFixed(2), 'the reloaded counter agrees with the live one');
  assert.equal(+r.archive.toFixed(3), +(r.meters / 1000).toFixed(3), 'the archive snapshot agrees');
  assert.ok(!r.gpx.includes('44.0006'), 'the export carries no displaced point');
  const slow = gpsRun([START, [5000, 44.00004, 5], [10000, 44.00004, 5]], 44.001);
  assert.equal(+slow.meters.toFixed(2), 4.79, 'the slow genuine move baseline is unchanged');
  const proof = gpsRun([[0, 44, 5], [5000, 44.00004, 5], [4000, 44.001, 5], [6000, 44.00004, 5, 0]], 44.001);
  assert.equal(+proof.meters.toFixed(2), 4.01, 'the slow-motion proof baseline is unchanged');
});

// ================= Routes world (the stage-routes shape, shareable stores) =================
function makeRoutesWorld(shared = {}, opts = {}) {
  const db = shared.db || new Map(), slots = shared.slots || new Map(), routes = shared.routes || [], banners = [];
  const geoNames = opts.names || ['Main St'];
  const geoLit = JSON.stringify(geoNames) + ', STRETCH = ' + JSON.stringify(Object.fromEntries(geoNames.map(n => [n, { parts: [0, 0] }])));
  const calls = [];
  const session = { active: null, loaded: false };
  const hook = { onStoreDelete: null, arrival: null }; // the R2 interleaving: arrival fires inside the first legacy read after the IDB step
  const gateRef = { current: null };
  const init = Function('db', 'slots', 'ROUTE_PACKS', 'banners', 'session', 'calls', 'gateRef', 'hook', 'LEGACY_MODE', `
    let activeRoute = session.active, routeLoaded = session.loaded;
    const showBanner = (...args) => banners.push(args);
    const $ = () => ({ value: 'North', classList: { add(){}, remove(){} }, style: {} });
    const fireLsSet = k => { if (hook.onLsSet && k.startsWith('snowroute.v2.retset.')) { const h = hook.onLsSet; hook.onLsSet = null; h(); } };
    const lsSet = (k, v) => { if (hook.failKeys && hook.failKeys.has(k)) return false; fireLsSet(k); slots.set(k, String(v)); return true; }, lsGet = k => slots.get(k) ?? null;
    const lsDel = k => { if (hook.failDelKeys && hook.failDelKeys.has(k)) return false; slots.delete(k); return true; };
    const localStorage = { getItem: k => { if (hook.failReadKeys && hook.failReadKeys.has(k)) throw new Error('storage read denied');
        if (hook.arrival && k === 'snowroute.v2.userpacks') { const a = hook.arrival; hook.arrival = null; a(); }
        if (hook.stageArrival && hook.getDone && k === 'snowroute.v2.userpacks') { const a = hook.stageArrival; hook.stageArrival = null; a(); }
        return slots.get(k) ?? null; }, setItem: (k, v) => slots.set(k, String(v)), removeItem: k => slots.delete(k),
      get length() { return slots.size; }, key: i => [...slots.keys()][i] ?? null };
    const rawRead = k => { try { return localStorage.getItem(k); } catch (e) { return RAW_READ_FAILED; } }, RAW_READ_FAILED = {};
    const parseJ = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch { return d; } };
    const noop = () => {}, renderRouteLists = noop, liftChromeHold = noop, hideConfirm = noop;
    const buildGeometry = () => { calls.push('buildGeometry'); }, loadRouteState = () => { calls.push('loadRouteState'); };
    const pickOpeningFilter = noop, refreshAll = noop, checkStale = noop, syncWake = noop, startGps = noop;
    const document = { documentElement: { classList: { remove(){} } } };
    const window = {};
    let notes = {}, notesAside = {};
    const STREETNAMES = ${geoLit};
    const SAMPLES = Object.fromEntries(STREETNAMES.map(n => [n, [0, 0]])); // two coverage samples per street, matching the stub geometry's part counts
    let loadInGen = 0; const map = null;
    const staleRefreshTried = new Set();
    let runStart = 0, watchId = null, gpsFromRun = false;
    let __writePending = false;
    const writePending = () => __writePending, resetSwitchSession = noop, renderIcons = noop, collapseNoteEditor = noop;
    const HIST = { current: () => true, pending: false, save: () => true, unload: noop,
      stored: null, serialise: l => JSON.stringify(l),
      appended: snap => { const cur = HIST.stored ? JSON.parse(HIST.stored) : []; return [...cur, snap]; },
      replaceView: noop };
    let boardZeroed = false;
    const BOARD = { serialiseLive: () => { const b = hook.boardSer || { sides: 's', done: 'd', times: 't', via: 'v', cov: 'c' };
        return boardZeroed ? { ...b, sides: JSON.stringify(hook.cleared || {}) } : b; }, serialiseCov: () => hook.covSer || 'c', emptyBoard: noop,
      clearedSides: () => hook.cleared || {}, zeroMarks: () => { boardZeroed = true; } };
    const northUp = noop, stopGps = noop, deselect = noop, finishChange = noop, onFinishFeedback = noop;
    const buildSnap = () => hook.snap || { streets: {} };
    const willArchiveClean = () => true;
    const RUN = { end: () => { calls.push('end'); }, begin: () => { calls.push('begin'); } };
    let trailSessions = [], runSnap = {};
    BOARD.restore = noop;
    const renderPanel = noop, renderStreets = noop, updateCount = noop;
    const snapReset = noop;
    ${extractFn(app3src, 'function startClean(')}
    ${extractFn(app3src, 'function cancelStart(')}
    let trail = [];
    const saveStart = () => ({ ok: true });
    const markDirty = k => PERSIST.markDirty(k), markClean = k => PERSIST.markClean(k);
    const upTx = async (mode, f) => {
      let lastKey = null;
      const store = {
        getAll: () => { const snap = [...db.values()]; hook.getAllCount = (hook.getAllCount || 0) + 1;
          if (hook.onGetAll1 && hook.getAllCount === 1) { const h = hook.onGetAll1; hook.onGetAll1 = null; h(); }
          if (hook.onGetAll && hook.getAllCount === 2) { const h = hook.onGetAll; hook.onGetAll = null; h(); }
          if (hook.failGetAllAt === hook.getAllCount) return null; return snap; },
        add: r => db.has(r.id) ? UP_TX_FAILED : db.set(r.id, r),
        put: r => { if (hook.failGenPut && r && typeof r.gen === 'string' && r.gen) throw new Error('injected anchor failure'); return db.set(r.id, r); },
        delete: k => { const r = db.delete(k); if (hook.onStoreDelete) { const h = hook.onStoreDelete; hook.onStoreDelete = null; queueMicrotask(h); } return r; },
        get: k => { lastKey = k; const r = mode === 'readwrite' ? { result: db.get(k) } : db.get(k); hook.getDone = true; hook.getCount = (hook.getCount || 0) + 1;
          if (hook.onGet) { const h = hook.onGet; hook.onGet = null; h(); } if (hook.onGetN && hook.getCount === hook.onGetAt) { const h = hook.onGetN; hook.onGetN = null; h(); } return r; }
      };
      const req = f(store);
      if (req && req.onsuccess) {
        if (gateRef.current && mode === 'readwrite' && lastKey === gateRef.current.key) await gateRef.current.promise;
        req.onsuccess();
        return req.result;
      }
      return req;
    };
    ${seg('create-packs', 'const USERPACKS_KEY', '// ===== created routes in IndexedDB')}
    ${section('create-packs', 'const UP_MIG_KEY', '\n')}
    ${section('app1', 'const MLAT', '\n')}
    ${seg('app1', 'function idEq(', 'function routeKeys(')}
    ${seg('app1', 'function routeKeys(', 'const LS_GLOBAL')}
    const LS_GLOBAL = { night: 'snowroute.v2.night', nightExp: 'snowroute.v2.nightExp', exp: 'snowroute.v5.export', lastArea: 'snowroute.v2.lastarea', fixlog: 'snowroute.v1.fixlog', dp: 'snowroute.v1.dp' };
    ${section('app1', 'const LEGACY_KEYS', '\n')}
    let LS = LEGACY_MODE ? { ...LEGACY_KEYS, ...LS_GLOBAL, rev: routeKeys('5w').rev } : routeKeys('north');
    ${section('app1', 'const PACK_FIELDS', '\n')}
    ${section('app1', 'const PACK_NAME_MAX', '\n')}
    ${section('app1', 'const PACK_STREETS_MAX', '\n')}
    ${section('app1', 'const PACK_TILENAME_MAX', '\n')}
    ${section('app1', 'const PACK_BOX_MAX_DEG', '\n')}
    ${section('app1', 'function distM(')}
    ${section('app1', 'function computeRouteBox(')}
    ${section('app1', 'function storeOk(', '\n')}
    ${section('app1', 'function storeFail(', '\n')}
    ${section('app1', 'function txSet(', '\n')}
    ${section('app1', 'function txDel(', '\n')}
    ${section('create-packs', 'function normalizePack(')}
    ${section('create-packs', 'function mergeUserPacks()')}
    ${section('create-packs', 'const UP_READ_FAILED', 'function upIdbOpen')}
    ${section('create-packs', 'async function upGetAll()', 'async function upDel(id, expected)')}
    ${section('create-packs', 'async function upDel(id, expected)', '// ===== photo files')}
    ${section('create-packs', 'async function initUserPacks')}
    ${section('create-packs', 'async function refreshPickerFromStore')}
    const TRAIL_FLUSH_MS = 45000, COV_SAVE_MS = 15000, RETRY_MS = 15000;
    ${section('app1', 'function sanitizePieceTimes(', '\n}')}
    ${extractFn(app1src, 'function cmpAsc(')}
    ${seg('app1', 'function serialiseNotes()', '// dirty-flag access')}
    ${extractFn(readFileSync('parts/app1.js', 'utf8'), 'function runTx(')}
    ${extractFn(app3src, 'function finishRun()')}
    const saveAllWarned = () => saveAll();
    ${seg('app3', 'function isNoteEntry(', '/** @param {any} f')}
    ${seg('app5', 'function loadRoute(', 'function unloadRouteToBoot')}
    ${section('app5', 'function unloadRouteToBoot', 'function askDeleteRoute')}
    return { startClean, cancelStart, resume: ms => { runStart = slotStartSeen = ms; },
      remove: deleteRoute, refresh: refreshPickerFromStore, upPut, upDel, upBackfillGen: typeof upBackfillGen === 'function' ? upBackfillGen : () => null,
      noteRetired: typeof retiredNote === 'function' ? retiredNote : () => false, init: initUserPacks, load: loadRoute,
      flushCov: () => { PERSIST.markDirty('aux'); PERSIST.flush(true); },
      markAux: () => { PERSIST.markDirty('aux'); },
      setWritePending: v => { __writePending = v; },
      setNote: setNoteText, saveAll, captureSlotBase: typeof captureSlotBase === 'function' ? captureSlotBase : () => {}, peekDraft: peekStaleNoteDraft, stale: activeInstanceStale,
      setSessionNotes: o => { notes = o; }, getSessionNotes: () => notes,
      setActive: (pack, loaded) => { activeRoute = pack; routeLoaded = loaded; },
      moved: () => slotRevisionMoved(), LSactual: () => LS, finish: () => finishRun(),
      getActive: () => activeRoute, LS: routeKeys('north') };
  `);
  const api = init(db, slots, routes, banners, session, calls, gateRef, hook, !!opts.legacy);
  return { db, slots, routes, banners, calls, session, gateRef, hook, ...api };
}
const OLD_PACK = { id: 'north', name: 'North', roads: { 'Main St': [[[43, -79], [43.001, -79]]] } };
const NEW_PACK = { id: 'north', name: 'North', roads: { 'Main St': [[[43, -79], [43.002, -79]]] } };

test('R2.1 a legacy replacement arriving after the verified removal survives with definition and data', async () => {
  const w = makeRoutesWorld();
  w.db.set('north', structuredClone(OLD_PACK));
  w.routes.push(structuredClone(OLD_PACK));
  w.slots.set(w.LS.notes, 'old notes');
  w.hook.onStoreDelete = () => { w.hook.arrival = () => {
    w.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: NEW_PACK }));
    w.slots.set(w.LS.notes, 'mid-delete replacement notes');
  }; };
  await w.remove('north');
  const legacy = JSON.parse(w.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal('north' in legacy, true, 'the replacement definition survives');
  assert.equal(w.slots.get(w.LS.notes), 'mid-delete replacement notes', 'the replacement data survives');
});

test('R2.2 a store replacement with a fresh generation arriving mid-delete survives; the early-arrival control still refuses', async () => {
  const w = makeRoutesWorld();
  w.db.set('north', structuredClone(OLD_PACK));
  w.routes.push(structuredClone(OLD_PACK));
  w.slots.set(w.LS.notes, 'old notes');
  const NEWGEN = { ...structuredClone(NEW_PACK), gen: 'newgen-1' };
  w.hook.onStoreDelete = () => { w.hook.arrival = () => {
    w.db.set('north', structuredClone(NEWGEN));
    w.slots.set(w.LS.notes, 'mid-delete replacement notes');
  }; };
  await w.remove('north');
  assert.equal(w.db.has('north'), true, 'the replacement definition survives in the store');
  assert.equal((w.db.get('north') || {}).gen, 'newgen-1');
  assert.equal(w.slots.get(w.LS.notes), 'mid-delete replacement notes', 'the replacement data survives');
  // control: an ordinary delete still removes everything
  const c = makeRoutesWorld();
  c.db.set('north', structuredClone(OLD_PACK));
  c.routes.push(structuredClone(OLD_PACK));
  c.slots.set(c.LS.notes, 'old notes');
  await c.remove('north');
  assert.equal(c.db.has('north'), false);
  assert.equal(c.slots.get(c.LS.notes) ?? null, null);
  assert.equal(c.routes.length, 0);
});

test('R2.4 a legacy recreation landing during the final store read survives with definition and data', async () => {
  const w = makeRoutesWorld();
  w.db.set('north', structuredClone(OLD_PACK));
  w.routes.push(structuredClone(OLD_PACK));
  w.slots.set(w.LS.notes, 'old notes');
  w.hook.stageArrival = () => { // the recreation lands while the final upGet is in flight: that read still returns absent
    w.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: NEW_PACK }));
    w.slots.set(w.LS.notes, 'final-window replacement notes');
  };
  await w.remove('north');
  const legacy = JSON.parse(w.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal('north' in legacy, true, 'the replacement definition survives');
  assert.equal(w.slots.get(w.LS.notes), 'final-window replacement notes', 'the replacement data survives the wipe decision');
});

test('R2.5 a picker refresh whose legacy read fails certifies nothing and drops no route', async () => {
  const w = makeRoutesWorld();
  w.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: OLD_PACK }));
  await w.init();
  await w.init(); // the second boot registers the drained route from the store
  assert.equal(w.routes.some(p => p.id === 'north'), true, 'the legacy route registered at boot');
  w.db.delete('north'); // the route now lives ONLY in the legacy home (its store copy never landed)
  w.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: OLD_PACK }));
  w.slots.delete('snowroute.v2.userpacks.migrated');
  w.slots.set('snowroute.v2.userpacks', '{corrupt json');
  await w.refresh();
  assert.equal(w.routes.some(p => p.id === 'north'), true, 'the unreadable legacy home is not an empty one: the route stands');
});

test('R2.3 legacy migration drains once with parity, is idempotent, and leaves a conflict intact', async () => {
  const w = makeRoutesWorld();
  w.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: OLD_PACK }));
  await w.init();
  assert.equal(w.db.has('north'), true, 'the legacy route drained into the store');
  assert.equal(w.slots.get('snowroute.v2.userpacks.migrated'), '1', 'the marker committed after parity');
  assert.equal(w.slots.get('snowroute.v2.userpacks') ?? null, null, 'the legacy copy retired after verified parity');
  const afterFirst = JSON.stringify(w.db.get('north'));
  await w.init();
  assert.equal(JSON.stringify(w.db.get('north')), afterFirst, 'a second boot mints nothing and duplicates nothing');
  assert.equal(w.routes.filter(p => p.id === 'north').length, 1);
  const bad = makeRoutesWorld();
  bad.slots.set('snowroute.v2.userpacks', '{corrupt json'); // an unreadable legacy record: the drain's conflict case
  await bad.init();
  assert.equal(bad.db.size, 0, 'an unreadable legacy record is never drained blind');
  assert.equal(bad.slots.get('snowroute.v2.userpacks'), '{corrupt json', 'the conflicted legacy record is left intact and recoverable');
  assert.notEqual(bad.slots.get('snowroute.v2.userpacks.migrated'), '1');
});

test('R3.1 overlapping deletes: no ghost row, the third route intact, both orders', async () => {
  const A_OLD = { id: 'a', name: 'A', roads: { 'Main St': [[[43, -79], [43.001, -79]]] } };
  const A_NEW = { id: 'a', name: 'A', roads: { 'Main St': [[[43, -79], [43.002, -79]]] } };
  const B = { id: 'b', name: 'B', roads: { 'Main St': [[[43, -79], [43.001, -79]]] } };
  const C = { id: 'c', name: 'C', roads: { 'Main St': [[[43, -79], [43.001, -79]]] } };
  const w = makeRoutesWorld();
  w.db.set('a', structuredClone(A_NEW)); w.db.set('b', structuredClone(B)); w.db.set('c', structuredClone(C));
  w.routes.push(structuredClone(A_OLD), structuredClone(B), structuredClone(C));
  let release;
  w.gateRef.current = { key: 'b', promise: new Promise(r => { release = r; }) };
  const pB = w.remove('b');
  await new Promise(r => setTimeout(r, 20));
  await w.remove('a'); // stale delete: refreshes the picker mid-flight of B's delete
  release();
  await pB;
  assert.deepEqual(w.routes.map(p => p.id), ['a', 'c'], 'picker holds the recreated A and the untouched C, B gone, no ghost row');
  assert.deepEqual([...w.db.keys()], ['a', 'c'], 'store holds the recreated A and the untouched C');
  const w2 = makeRoutesWorld();
  w2.db.set('a', structuredClone(A_NEW)); w2.db.set('b', structuredClone(B));
  w2.routes.push(structuredClone(A_OLD), structuredClone(B));
  await w2.remove('b');
  await w2.remove('a');
  assert.deepEqual(w2.routes.map(p => p.id), ['a'], 'reverse order: the recreated A is kept, B is gone');
  assert.deepEqual([...w2.db.keys()], ['a']);
});

test('R1.4 disjoint note edits in two sessions merge; a same-street conflict refuses and quarantines the draft', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS; // key layout only
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }], 'Second St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base second' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], { done: 'd', times: 't', sides: 's', via: 'v', cov: 'c' }[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  const rb = B.setNote('Second St', 'B second edit');
  assert.equal(rb.ok, true, 'the first session saves');
  const ra = A.setNote('Main St', 'A main edit');
  assert.equal(ra.ok, true, 'the disjoint edit merges instead of overwriting');
  const stored = JSON.parse(shared.slots.get(rk.notes));
  assert.equal(stored['Main St'][0].text, 'A main edit');
  assert.equal(stored['Second St'][0].text, 'B second edit', 'both edits survive');
  // same-street conflict: C's older-based edit of Main St must refuse and keep its words
  const C = makeRoutesWorld(shared);
  C.setActive(pack, true);
  C.setSessionNotes(JSON.parse(shared.slots.get(rk.notes)));
  C.captureSlotBase();
  const D = makeRoutesWorld(shared);
  D.setActive(pack, true);
  D.setSessionNotes(JSON.parse(shared.slots.get(rk.notes)));
  D.captureSlotBase();
  const rd = D.setNote('Main St', 'D main overwrite');
  assert.equal(rd.ok, true);
  const rc = C.setNote('Main St', 'C conflicting edit');
  assert.equal(rc.ok, false, 'the conflicting edit is refused, never silently last-writer');
  const stored2 = JSON.parse(shared.slots.get(rk.notes));
  assert.equal(stored2['Main St'][0].text, 'D main overwrite', 'the stored note is the landed one');
  const draft = C.peekDraft('north', 'Main St');
  assert.ok(draft && draft.text === 'C conflicting edit', 'the refused words wait as a recoverable draft');
});

test('R1.14 a session\'s own coverage flush is not a board conflict: a disjoint note edit still merges after it', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS; // key layout only
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }], 'Second St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base second' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const board0 = { done: '{"a":1}', times: '{"a":2}', sides: '{"a":3}', via: '{"a":4}', cov: '{"Main St":[0]}' }; // non-empty JSON: the board comparison reads content, not placeholders
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  B.hook.boardSer = { sides: board0.sides, done: board0.done, times: board0.times, via: board0.via, cov: board0.cov }; // a note-only save rewrites the board as loaded
  const rb = B.setNote('Second St', 'B second edit');
  assert.equal(rb.ok, true, 'the other session\'s note-only save lands first');
  A.hook.covSer = '{"Main St":[0,1]}'; // the recording session's own coverage, flushed by its own PERSIST
  A.flushCov();
  assert.equal(shared.slots.get(rk.cov), '{"Main St":[0,1]}', 'the coverage flush landed');
  A.hook.boardSer = { sides: board0.sides, done: board0.done, times: board0.times, via: board0.via, cov: '{"Main St":[0,1]}' };
  const ra = A.setNote('Main St', 'A main edit');
  assert.equal(ra.ok, true, 'the disjoint edit merges: the only board movement is the session\'s own flush');
  const stored = JSON.parse(shared.slots.get(rk.notes));
  assert.equal(stored['Main St'][0].text, 'A main edit');
  assert.equal(stored['Second St'][0].text, 'B second edit', 'both edits survive');
});

test('R1.15 a legacy-fallback session keeps its revision on the live slot key: its own save is not a foreign move', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const lk = makeRoutesWorld(shared, { legacy: true }).LSactual(); // the fallback key set, as loadRouteState builds it
  const board0 = { done: '{"a":1}', times: '{"a":2}', sides: '{"a":3}', via: '{"a":4}', cov: '{"a":5}' };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(lk[k], board0[k]);
  shared.slots.set(lk.notes, JSON.stringify({ 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] }));
  const w = makeRoutesWorld(shared, { legacy: true });
  w.setActive({ id: '5w', name: '5W', gen: 'g1' }, true);
  w.setSessionNotes({ 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] });
  w.captureSlotBase();
  w.hook.boardSer = { ...board0 };
  const r = w.setNote('Main St', 'fallback edit');
  assert.equal(r.ok, true, 'the fallback session\'s save lands');
  assert.equal(w.moved(), false, 'its own save does not read back as a foreign revision move');
  assert.equal(shared.slots.get('snowroute.5w.v5.rev'), '1', 'the revision landed on the live slot key, where a later migrated boot reads it');
  assert.equal([...shared.slots.keys()].some(k => k === 'undefined' || k === undefined), false, 'nothing was written under an undefined key');
});

test('R1.16 a finish after another tab\'s note save resolves the revision first: the cleanup lands and saves work after', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const board0 = { done: '{"a":1}', times: '{"a":2}', sides: '{"a":3}', via: '{"a":4}', cov: '{"a":5}' };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  B.hook.boardSer = { ...board0 };
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  A.hook.boardSer = { ...board0 };
  A.hook.cleared = { 'Main St': [0, 0] };
  A.hook.snap = { streets: { 'Main St': {} } };
  const snap = A.finish();
  assert.ok(snap, 'the finish completes rather than stopping');
  assert.equal(A.banners.some(b => b[0] === 'Finish stopped'), false, 'no Finish stopped banner');
  assert.ok(shared.slots.get(rk.finclean) == null, 'the cleanup obligation is discharged by the trailing save');
  assert.equal(shared.slots.get(rk.sides), JSON.stringify({ 'Main St': [0, 0] }), 'the cleared sides stand');
  assert.equal(JSON.parse(shared.slots.get(rk.hist)).length, 1, 'the archive landed exactly once');
  const after = A.setNote('Second St', 'after finish');
  assert.equal(after.ok, true, 'saves work again after the finish');
});

test('R1.17 a finish facing a real board conflict stops before its transaction: no archive, no cleanup armed', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const board0 = { done: '{"a":1}', times: '{"a":2}', via: '{"a":4}', cov: '{"a":5}',
    sides: JSON.stringify({ p: { 'Main St': [3, 0] }, t: {} }) };
  const boardMovedSides = JSON.stringify({ p: { 'Main St': [1, 0] }, t: {} });
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  B.hook.boardSer = { ...board0, sides: boardMovedSides }; // the other tab moved the board itself, not just notes
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s board save lands (revision 1)');
  A.hook.boardSer = { ...board0 };
  A.hook.cleared = { 'Main St': [0, 0] };
  A.finish();
  assert.equal(A.banners.some(b => b[0] === 'Finish stopped'), true, 'the finish stops on the conflict');
  assert.ok(shared.slots.get(rk.hist) == null, 'no archive was written');
  assert.ok(shared.slots.get(rk.finclean) == null, 'no cleanup obligation was armed');
  assert.equal(shared.slots.get(rk.sides), boardMovedSides, 'the other tab\'s board stands untouched');
});

test('R1.18 a partially failed save adopts its landed board fields: the retry does not refuse its own writes', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }], 'Second St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base second' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const board0 = { done: '{"a":1}', times: '{"a":2}', sides: '{"a":3}', via: '{"a":4}', cov: '{"a":5}' };
  const board1 = { done: '{"b":1}', times: '{"b":2}', sides: '{"b":3}', via: '{"b":4}', cov: '{"b":5}' };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  A.hook.boardSer = { ...board1 };
  A.hook.failKeys = new Set([rk.notes]); // the board fields land; the notes write fails
  const r1 = A.setNote('Main St', 'A main edit');
  assert.equal(r1.ok, false, 'the first save reports its partial failure');
  assert.equal(r1.retryPending, true, 'the failure is the retryable kind');
  A.hook.failKeys = null;
  B.captureSlotBase(); // the second session opens the persisted board as it stands
  B.hook.boardSer = { ...board1 }; // its own save rewrites the same board, notes only
  B.setSessionNotes(JSON.parse(shared.slots.get(rk.notes)));
  const rb = B.setNote('Second St', 'B second edit');
  assert.equal(rb.ok, true, 'the second session\'s disjoint note edit lands (revision 1)');
  A.hook.boardSer = { ...board1 };
  const r2 = A.setNote('Main St', 'A main edit');
  assert.equal(r2.ok, true, 'the retry merges: the board it meets is its own landed write, not a foreign change');
});

test('R1.19 a save whose notes land but whose revision fails adopts its notes baseline: the retry does not refuse its own note', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }], 'Second St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base second' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const board0 = { done: '{"a":1}', times: '{"a":2}', sides: '{"a":3}', via: '{"a":4}', cov: '{"a":5}' };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  A.hook.boardSer = { ...board0 };
  A.hook.failKeys = new Set([rk.rev]); // every field lands; only the revision counter fails
  const r1 = A.setNote('Main St', 'A main edit');
  assert.equal(r1.ok, false, 'the first save reports the revision failure');
  A.hook.failKeys = null;
  B.captureSlotBase(); // the second session opens the persisted notes, A's landed edit among them
  B.hook.boardSer = { ...board0 };
  B.setSessionNotes(JSON.parse(shared.slots.get(rk.notes)));
  const rb = B.setNote('Second St', 'B second edit');
  assert.equal(rb.ok, true, 'the second session\'s disjoint note edit lands (revision 1)');
  A.hook.boardSer = { ...board0 };
  const r2 = A.saveAll(); // the retry itself, not the editor's no-change shortcut: the persisted note already matches memory
  assert.equal(r2.ok, true, 'the retry merges: its own landed note is not a conflicting foreign edit');
});

test('R1.6 after a revision conflict, re-picking the route reloads it and saves work again', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], { done: 'd', times: 't', sides: 's', via: 'v', cov: 'c' }[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.load('north');
  A.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase();
  B.setActive(pack, true);
  B.setSessionNotes(structuredClone(seedNotes));
  B.captureSlotBase();
  assert.equal(B.setNote('Main St', 'B overwrite').ok, true, 'the other session saves first');
  const ra = A.setNote('Main St', 'A conflicting edit');
  assert.equal(ra.ok, false, 'the conflict refuses and tells the user to reopen the route');
  const loadsBefore = A.calls.filter(c => c === 'loadRouteState').length;
  A.load('north'); // the advertised recovery action: re-pick the route
  const loadsAfter = A.calls.filter(c => c === 'loadRouteState').length;
  assert.ok(loadsAfter > loadsBefore, 'the re-pick actually reloads the route instead of no-oping');
  A.setSessionNotes(JSON.parse(shared.slots.get(rk.notes)));
  A.captureSlotBase(); // the reload's own baseline capture, as loadRouteState performs it
  assert.equal(A.setNote('Main St', 'A post-reload edit').ok, true, 'after the reload the session saves on the fresh baseline');
});

test('R1.7 re-picking a generation-replaced route reloads the STORED definition, not the stale entry', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const G1 = { ...structuredClone(OLD_PACK), gen: 'g1' };
  const G2 = { ...structuredClone(NEW_PACK), gen: 'g2' };
  shared.db.set('north', structuredClone(G1));
  const A = makeRoutesWorld(shared); // built before the pack registers: the world's shipped-id capture must not mistake it for a shipped route
  shared.routes.push(structuredClone(G1));
  A.load('north');
  assert.equal(A.getActive().gen, 'g1');
  assert.equal(A.stale(), false);
  shared.db.set('north', structuredClone(G2)); // another tab recreates the route in the store and announces g2
  shared.slots.set('snowroute.v2.instreg.north', 'g2');
  assert.equal(A.stale(), true, 'the witness fences the old session');
  A.load('north'); // the recovery action: re-pick the route
  for (let i = 0; i < 50 && A.getActive().gen !== 'g2'; i++) await new Promise(r => setImmediate(r));
  assert.equal(A.getActive().gen, 'g2', 'the reload took the stored definition, not the stale entry');
  assert.equal(A.stale(), false, 'the session is current again after the reload');
});

test('R1.8 a newer pick during the stale-route refresh retires the refresh\'s re-dispatch', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const G1 = { ...structuredClone(OLD_PACK), gen: 'g1' };
  const G2 = { ...structuredClone(NEW_PACK), gen: 'g2' };
  const SOUTH = { id: 'south', name: 'South', roads: { 'Main St': [[[43, -79], [43.001, -79]]] } };
  shared.db.set('north', structuredClone(G1));
  const A = makeRoutesWorld(shared);
  shared.routes.push(structuredClone(G1), structuredClone(SOUTH));
  A.load('north');
  shared.db.set('north', structuredClone(G2));
  shared.slots.set('snowroute.v2.instreg.north', 'g2');
  A.load('north'); // generation-stale: the store refresh starts, its re-dispatch pending
  A.load('south'); // the user picks another route before the refresh lands
  for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r));
  assert.equal(A.getActive().id, 'south', 'the newer selection stands: the stale refresh never loads its route over it');
});

test('R1.9 a save whose revision write fails reports failure, and the retry completes the commit', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }], 'Second St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base second' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], { done: 'd', times: 't', sides: 's', via: 'v', cov: 'c' }[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  A.hook.failKeys = new Set([rk.rev]); // only the counter write fails: the notes themselves land
  const r1 = A.setNote('Main St', 'A edit under a failing counter');
  assert.equal(r1.ok, false, 'a commit whose revision never advanced is reported as failed, never blessed');
  A.setWritePending(true); // the failed commit leaves the primary write armed (the real markDirty does this in saveAll)
  const r1b = A.setNote('Main St', 'A edit under a failing counter'); // same words again: the incomplete commit must not be blessed by the no-change shortcut
  assert.equal(r1b.ok, false, 're-committing while the counter is still failing retries and reports failure again');
  A.hook.failKeys = new Set();
  const r2 = A.setNote('Main St', 'A edit under a failing counter');
  assert.equal(r2.ok, true, 'the retry completes the commit once the counter write lands');
  assert.equal(shared.slots.get(rk.rev), '1', 'the shared revision advanced exactly once');
  const rb = B.setNote('Second St', 'B disjoint edit');
  assert.equal(rb.ok, true, 'the other session still merges against the advanced revision');
  const stored = JSON.parse(shared.slots.get(rk.notes));
  assert.equal(stored['Main St'][0].text, 'A edit under a failing counter');
  assert.equal(stored['Second St'][0].text, 'B disjoint edit', 'both edits survive: no silent overwrite');
});

test('R1.10 two sessions on an untouched route: a note-only save materializing the empty board is not a board conflict', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes)); // no board keys at all: the route was never touched
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const EMPTY_SER = { sides: '{"p":{},"t":{}}', done: '[]', times: '{}', via: '{}', cov: '{}' };
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.hook.boardSer = EMPTY_SER; B.hook.boardSer = EMPTY_SER;
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  assert.equal(A.setNote('Main St', 'A note').ok, true, 'the first note-only save lands and materializes the empty board');
  const rb = B.setNote('Second St', 'B note');
  assert.equal(rb.ok, true, 'the disjoint note edit merges: absent and materialized-empty are the same board');
  const stored = JSON.parse(shared.slots.get(rk.notes));
  assert.equal(stored['Main St'][0].text, 'A note');
  assert.equal(stored['Second St'][0].text, 'B note', 'both edits survive');
});

test('R1.11 an announcement landing during the reconcile\'s fresh read is never overwritten by it', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const G1 = { ...structuredClone(OLD_PACK), gen: 'g1' };
  const G2 = { ...structuredClone(NEW_PACK), gen: 'g2' };
  shared.db.set('north', structuredClone(G1));
  const A = makeRoutesWorld(shared);
  A.hook.onGetAll = () => { // the recreation lands while the reconcile's fresh read is in flight: its snapshot holds g1, its announcement says g2
    shared.db.set('north', structuredClone(G2));
    shared.slots.set('snowroute.v2.instreg.north', 'g2');
  };
  await A.init();
  assert.equal(shared.slots.get('snowroute.v2.instreg.north'), 'g2', 'the announcement wins over the stale read');
});

test('R1.12 a legacy replacement landing during the first store read is never resurrected by the reconcile', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const G1 = { ...structuredClone(OLD_PACK), gen: 'g1' };
  const G2 = { ...structuredClone(NEW_PACK), gen: 'g2' };
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: G1 }));
  const A = makeRoutesWorld(shared);
  A.hook.onGetAll1 = () => { // the recreation lands while the first store read is in flight: legacy, store and registry all move to g2
    shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: G2 }));
    shared.db.set('north', structuredClone(G2));
    shared.slots.set('snowroute.v2.instreg.north', 'g2');
  };
  await A.init();
  assert.equal(shared.slots.get('snowroute.v2.instreg.north'), 'g2', 'the reconcile judges the legacy home as it stands at reconcile time');
});

test('R2.6 a null member in the legacy definitions never rejects boot registration', async () => {
  const w = makeRoutesWorld();
  w.slots.set('snowroute.v2.userpacks', JSON.stringify({ broken: null, north: OLD_PACK }));
  const res = await w.init();
  assert.ok(res && typeof res === 'object', 'initUserPacks returns its status instead of rejecting');
  assert.equal(w.db.has('north'), true, 'the well-formed route still drains');
});

test('R1.13 an ordinary pick of a route whose entry went stale refreshes its definition first', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const S1 = { id: 'south', name: 'South', roads: { 'Main St': [[[43, -79], [43.001, -79]]] }, gen: 'g1' };
  const S2 = { id: 'south', name: 'South', roads: { 'Main St': [[[43, -79], [43.002, -79]]] }, gen: 'g2' };
  shared.db.set('south', structuredClone(S2)); // the store and the witness already hold the replacement
  shared.slots.set('snowroute.v2.instreg.south', 'g2');
  const A = makeRoutesWorld(shared);
  shared.routes.push(structuredClone(S1)); // this tab's picker entry is still the old instance
  A.load('south');
  for (let i = 0; i < 50 && (!A.getActive() || A.getActive().gen !== 'g2'); i++) await new Promise(r => setImmediate(r));
  assert.equal(A.getActive().gen, 'g2', 'the pick loaded the stored definition, not the stale entry');
  assert.equal(A.stale(), false, 'the session is current on the replacement');
});

test('R1.3 a no-change commit writes nothing, a landed save keeps the draft, a fenced edit quarantines with its generation', async () => {
  const w = makeRoutesWorld();
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  w.routes.push(pack);
  w.setActive(pack, true);
  w.setSessionNotes({ 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'hello' }] });
  w.slots.set(w.LS.notes, JSON.stringify({ 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'hello' }] }));
  const before = w.slots.get(w.LS.notes);
  const r0 = w.setNote('Main St', 'hello'); // open + blur without typing: no commit
  assert.equal(r0.ok, true);
  assert.equal(w.slots.get(w.LS.notes), before, 'a no-change commit rewrites nothing, not even the timestamp');
  // a landed save no longer clears a quarantined draft: only the editor's explicit Discard does
  const { stashNote } = (() => ({ stashNote: null }))();
  w.setNote('Main St', 'hello'); // still no change
  const slots2 = w.slots;
  slots2.set('snowroute.v2.staledraft', JSON.stringify({ 'north\nMain St': { text: 'kept words', gen: 'g0', at: 1 } }));
  const r1 = w.setNote('Main St', 'a real edit');
  assert.equal(r1.ok, true);
  const d1 = w.peekDraft('north', 'Main St');
  assert.ok(d1 && d1.text === 'kept words', 'the draft survives a landed save');
  // a fenced session's edit quarantines under its own generation
  slots2.set('snowroute.v2.instreg.north', 'g2');
  assert.equal(w.stale(), true, 'the witness sees the replacement');
  const r2 = w.setNote('Main St', 'fenced words');
  assert.equal(r2.ok, false, 'the fenced edit is refused');
  const d2 = w.peekDraft('north', 'Main St');
  assert.ok(d2 && d2.text === 'fenced words' && d2.gen === 'g1', 'the draft carries the generation it was written against');
});

test('R1.5 a re-run of initUserPacks never overwrites a newer witness with a stale in-memory generation', async () => {
  const w = makeRoutesWorld();
  const G1 = { ...structuredClone(OLD_PACK), gen: 'g1' };
  w.db.set('north', structuredClone(G1));
  await w.init();
  assert.equal(w.slots.get('snowroute.v2.instreg.north'), 'g1', 'the first boot reconciles the witness to g1');
  const G2 = { ...structuredClone(NEW_PACK), gen: 'g2' };
  w.db.set('north', structuredClone(G2)); // another tab replaced the route and announced g2
  w.slots.set('snowroute.v2.instreg.north', 'g2');
  await w.init(); // this tab re-runs boot registration; its in-memory pack is still g1
  assert.equal(w.slots.get('snowroute.v2.instreg.north'), 'g2', 'the re-run leaves the newer witness standing');
});

// ================= Photos world (the stage-photos shape, fault-injectable) =================
function photoStoreSrc() { // the production photo-store primitives, whole: the guarded delete is exercised, not modelled
  const src = readFileSync('parts/create-packs.js', 'utf8');
  const a = src.indexOf('let phDbPromise'), b = src.indexOf('async function phGetAll(');
  if (a < 0 || b < 0) throw new Error('photoStoreSrc: markers not found');
  return src.slice(a, b) + extractFn(src, 'async function phGetAll(');
}
function photoMachinerySeg() { // on the pre-fix tree the machinery is absent: inert stubs keep the controls runnable
  const source = readFileSync('parts/app3.js', 'utf8');
  if (!source.includes('const PHOTO_ORPHANS_KEY')) return `
    const photoOpBegin = () => true, photoOpEnd = () => {}, queuePhotoReclaim = () => {};
    const recoverPhotoOps = async () => {}, runPhotoReclaim = async () => {};
  `;
  return seg('create-packs', 'function isStrVal', '/** @returns {string[]|null} */')
    + seg('app3', 'const PHOTO_ORPHANS_KEY', '/** @param {string} n @returns {NoteEntry[]} */');
}
function makePhotosWorld(shared, shouldFault) {
  const slots = shared.slots, banners = shared.banners, photoStore = shared.photoStore;
  const init = Function('slots', 'banners', 'photoStore', 'shouldFault', `
    const localStorage = {
      getItem: k => slots.has(k) ? slots.get(k) : null,
      setItem: (k, v) => { if (shouldFault(k)) throw new Error('injected write failure: ' + k); slots.set(k, String(v)); },
      removeItem: k => slots.delete(k),
      get length() { return slots.size; },
      key: i => [...slots.keys()][i] ?? null
    };
    const rawRead = k => slots.has(k) ? slots.get(k) : null;
    const RAW_READ_FAILED = {};
    const flagStorage = () => {}, showBanner = (...a) => banners.push(a);
    const markDirty = () => {}, markClean = () => {};
    const PERSIST = { fenced: () => false };
    let upStoreComplete = true; // the world models a boot whose store read completed
    const activeInstanceStale = () => false;
    const HIST = { current: () => true, pending: false, save: () => true };
    const BOARD = { serialiseLive: () => ({ sides: 's', done: 'd', times: 't', via: 'v', cov: 'c' }) };
    const saveStart = () => ({ ok: true });
    const stashStaleNoteDraft = () => {}, noteTextOf = () => '';
    const activeRoute = { id: 'north', gen: 'g1' };
    const ROUTE_PACKS = [{ id: 'north' }];
    let userPackCache = {}; // the world's definition cache holds no unregistered definitions; the scan still enumerates it
    const upCanon = v => JSON.stringify(v); // the world's stores are flat: stringify distinguishes every change its tests stage
    const upGetAll = async () => upStoreComplete ? {} : null; // the world's IDB definition store is empty; its read fails exactly when the world marks the inventory incomplete
    const readUserPacks = () => ({});
    let refreshHook = null;
    const refreshPickerFromStore = async () => { if (refreshHook) await refreshHook(); };
    const restoreInFlight = false;
    let notes = {}, notesAside = {}, history = [];
    const phDelCalls = [];
    let phDelHook = null;
    let phGuardHook = null;
    const UP_READ_FAILED = {};
    const fakeDb = { transaction: () => { const txs = { pending: 0, done: false };
      const tx = { objectStore: () => store, oncomplete: null, onerror: null, onabort: null };
      const settle = () => { if (!txs.done && txs.pending === 0) { txs.done = true;
        if (store.__fail) { if (tx.onerror) tx.onerror(); } else if (tx.oncomplete) tx.oncomplete(); } };
      const mkReq = result => { txs.pending++; const req = { result };
        queueMicrotask(() => { if (req.onsuccess) req.onsuccess(); txs.pending--; queueMicrotask(settle); });
        return req; };
      const mkPutReq = rec => { // a real put snapshots the blob's bytes: an unreadable blob fails the request
        if (!rec.blob || typeof rec.blob.arrayBuffer !== 'function') { photoStore.set(rec.id, rec.blob); return mkReq(rec.id); }
        txs.pending++; const req = { result: rec.id };
        rec.blob.arrayBuffer().then(() => { photoStore.set(rec.id, rec.blob); if (req.onsuccess) req.onsuccess(); txs.pending--; queueMicrotask(settle); },
          () => { store.__fail = true; if (req.onerror) req.onerror(); txs.pending--; queueMicrotask(settle); });
        return req; };
      const store = { __fail: false,
        get: id => mkReq(photoStore.has(id) ? { id, blob: photoStore.get(id) } : undefined),
        getAll: () => mkReq([...photoStore.entries()].map(([id, blob]) => ({ id, blob }))),
        put: rec => mkPutReq(rec),
        add: rec => { if (photoStore.has(rec.id)) { store.__fail = true; return mkReq(undefined); } return mkPutReq(rec); },
        delete: id => { phDelCalls.push(id); if (phDelHook) phDelHook(id); photoStore.delete(id); return mkReq(undefined); } };
      queueMicrotask(settle);
      return tx; } };
    const upIdbOpen = async () => { if (phGuardHook) { const h = phGuardHook; phGuardHook = null; h(); } return fakeDb; }; // the guard hook fires inside the database wait, where the finding's window lives
    ${constLine(readFileSync('parts/create-packs.js', 'utf8'), 'const PH_IDB_STORE')}
    ${constLine(readFileSync('parts/create-packs.js', 'utf8'), 'const UP_TX_FAILED')}
    ${photoStoreSrc()}
    ${section('app1', 'function lsGet(', '\n')}
    ${section('app1', 'function lsSet(', '\n')}
    ${section('app1', 'function lsDel(', '\n')}
    ${section('app1', 'function parseJ(', '\n')}
    ${seg('app1', 'function routeKeys(', 'const LS_GLOBAL')}
    ${section('app1', 'const LEGACY_KEYS', '\n')}
    const LS = routeKeys('north');
    const UP_MIG_KEY = 'snowroute.v2.userpacks.migrated';
    ${section('app1', 'function storeOk(', '\n')}
    ${section('app1', 'function storeFail(', '\n')}
    ${seg('app1', 'function serialiseNotes()', 'const PERSIST = {')}
    const saveAllWarned = () => saveAll();
    ${section('app3', 'function photoRefs(')}
    ${section('app3', 'function withoutPhoto(')}
    ${section('app3', 'function allPhotoIds()')}
    ${photoMachinerySeg()}
    ${section('app3', 'async function deleteLivePhoto(')}
    let phSeq = 0;
    let decodeHook = null;
    const decodePhoto = async blob => { if (decodeHook) { const h = decodeHook; decodeHook = null; h(); } return (blob && (await blob.text()).includes('broken')) ? null : { src: {} }; };
    const restoreFenceDown = () => {};
    const abortRestoreWithPacks = async () => {};
    const histId = () => '';
    ${extractFn(readFileSync('parts/app3.js', 'utf8'), 'function newPhotoId(')}
    ${extractFn(readFileSync('parts/app4.js', 'utf8'), 'function photoRecordUsable(')}
    ${extractFn(readFileSync('parts/app4.js', 'utf8'), 'async function photoBlobUsable(')}
    ${extractFn(readFileSync('parts/app4.js', 'utf8'), 'async function blobsEqual(')}
    ${extractFn(readFileSync('parts/app4.js', 'utf8'), 'async function stageFreshPhoto(')}
    const stageBlock = async (plan, snap) => { let phFailed = 0; const lateRemap = new Map(); const entries = plan.entries; const leaseTok = 'tok';
      await (async () => {
      if (plan.photos && plan.photos.size) {
      ${seg('app4', 'for (const [pid, pblob] of plan.photos) {', 'const rollback = ')}
      })();
      return { phFailed, lateRemap }; };
    const revalBlock = async plan => { let aborted = false;
      const abortRestoreWithPacks = async () => { aborted = true; };
      await (async () => {
      ${seg('app4', 'if ((plan.photos && plan.photos.size) || (plan.reusedPhotos && plan.reusedPhotos.size)) {', 'if (scopeMoved())')}
      })();
      return { aborted }; };
    return { del: deleteLivePhoto, recover: recoverPhotoOps, reclaim: runPhotoReclaim, LS, phDelCalls, stage: stageBlock, reval: revalBlock, setDecodeHook: fn => { decodeHook = fn; },
      packs: ROUTE_PACKS, setRefreshHook: fn => { refreshHook = fn; }, setPhDelHook: fn => { phDelHook = fn; }, setPhGuardHook: fn => { phGuardHook = fn; },
      setStoreComplete: v => { upStoreComplete = v; },
      setNotes: o => { notes = o; }, getNotes: () => notes };
  `);
  return init(slots, banners, photoStore, shouldFault);
}
const PHOTO_REF = { k: 'photo', id: 'p1', at: '2026-12-23T00:00:00.000Z', gps: null };
function seededPhotos(faultFn) {
  const shared = { slots: new Map(), banners: [], photoStore: new Map() };
  const probe = makePhotosWorld(shared, () => false);
  const w = makePhotosWorld(shared, faultFn(probe.LS));
  w.setNotes({ 'Main St': [structuredClone(PHOTO_REF)] });
  shared.slots.set(probe.LS.notes, JSON.stringify({ 'Main St': [PHOTO_REF] }));
  shared.photoStore.set('p1', new Blob(['bytes']));
  return { shared, w, LS: probe.LS };
}
const persistedRef = (shared, LS) => ((JSON.parse(shared.slots.get(LS.notes) || '{}')['Main St']) || []).some(f => f.id === 'p1');

test('P1.1 the double fault reconciles at restart: persisted reference, file and memory agree after reopen', async () => {
  let notesWrites = 0;
  const { shared, w, LS } = seededPhotos(LSx => k => {
    if (k === LSx.cov) return true; // the coverage write never lands
    if (k === LSx.notes) { notesWrites++; return notesWrites >= 2; } // the delete's notes write lands; the compensating re-save fails
    return false;
  });
  await w.del('Main St', 'p1');
  assert.equal(w.getNotes()['Main St'], undefined, 'the pending removal stays out of subsequent note saves');
  assert.equal(persistedRef(shared, LS), false, 'the persisted reference is already gone: the outcome is undecided without a durable record');
  assert.equal(shared.photoStore.has('p1'), true, 'the file is still present before recovery');
  const ops = JSON.parse(shared.slots.get('snowroute.v2.photoops') || '[]');
  assert.equal(ops.length, 1, 'the durable op record survives the session');
  // restart: a fresh world over the same stores; recovery runs before any cleanup
  const w2 = makePhotosWorld(shared, () => false);
  await w2.recover();
  await w2.reclaim();
  assert.equal(persistedRef(shared, LS), false);
  assert.equal(shared.photoStore.has('p1'), false, 'recovery completes the landed delete: the orphaned file is reclaimed');
  assert.equal(JSON.parse(shared.slots.get('snowroute.v2.photoops') || '[]').length, 0, 'the op record is spent');
  assert.equal(w2.phDelCalls.filter(id => id === 'p1').length, 1, 'exactly one deletion, no duplicates');
});

test('P1.1 controls: single faults keep the photo, its reference and its file together', async () => {
  for (const faultAt of ['cov', 'notes']) {
    const { shared, w, LS } = seededPhotos(LSx => k => k === LSx[faultAt]);
    await w.del('Main St', 'p1');
    const w2 = makePhotosWorld(shared, () => false);
    await w2.recover();
    await w2.reclaim();
    assert.equal(persistedRef(shared, LS), true, faultAt + ': the reference survives');
    assert.equal(shared.photoStore.has('p1'), true, faultAt + ': the file survives');
  }
});

test('P1.2 recovery is idempotent across ops and never touches another operation\u2019s file', async () => {
  const shared = { slots: new Map(), banners: [], photoStore: new Map() };
  const probe = makePhotosWorld(shared, () => false);
  const LS = probe.LS;
  const REF2 = { k: 'photo', id: 'p2', at: '2026-12-23T00:00:00.000Z', gps: null };
  shared.slots.set(LS.notes, JSON.stringify({ 'Second St': [REF2] })); // p1's delete landed (its reference is gone from the persisted notes); p2's never did (its reference stands)
  shared.photoStore.set('p1', new Blob(['a'])); shared.photoStore.set('p2', new Blob(['b']));
  shared.slots.set('snowroute.v2.photoops', JSON.stringify([
    { kind: 'live', route: 'north', gen: 'g1', street: 'Main St', photo: 'p1', at: 1 },
    { kind: 'live', route: 'north', gen: 'g1', street: 'Second St', photo: 'p2', at: 2 }
  ]));
  const w = makePhotosWorld(shared, () => false);
  await w.recover();
  await w.reclaim();
  assert.equal(shared.photoStore.has('p1'), false, 'the landed delete completes');
  assert.equal(shared.photoStore.has('p2'), true, 'the unlanded delete\u2019s file is untouched');
  const p2calls = w.phDelCalls.filter(id => id === 'p2').length;
  assert.equal(p2calls, 0);
  const slotsAfter = JSON.stringify([...shared.slots.entries()].sort());
  const w3 = makePhotosWorld(shared, () => false);
  await w3.recover();
  await w3.reclaim();
  assert.equal(JSON.stringify([...shared.slots.entries()].sort()), slotsAfter, 'a second recovery changes nothing');
  assert.equal(w3.phDelCalls.length, 0, 'a second recovery deletes nothing');
});

test('P2.3 an incomplete route inventory defers reclamation: nothing is deleted on partial evidence', async () => {
  const { shared, w } = seededPhotos(() => () => false);
  shared.photoStore.set('orphan', new Blob(['x']));
  shared.slots.set('snowroute.v2.photoorphans', JSON.stringify(['orphan']));
  w.setStoreComplete(false); // the boot store read failed: store-only routes are unlisted and unscanned
  await w.reclaim(true);
  assert.equal(shared.photoStore.has('orphan'), true, 'the ownerless file is kept while the inventory is incomplete');
  assert.equal(w.phDelCalls.length, 0, 'no deletion is attempted on partial evidence');
  w.setStoreComplete(true);
  await w.reclaim(true);
  assert.equal(shared.photoStore.has('orphan'), false, 'once the inventory is complete the ownerless file is reclaimed');
  assert.equal(shared.photoStore.has('p1'), true, 'the referenced file survives both passes');
});

test('P2.5 a fresh restore lease defers reclamation; an expired one does not', async () => {
  const { shared, w } = seededPhotos(() => () => false);
  shared.photoStore.set('staged', new Blob(['x']));
  shared.slots.set('snowroute.v2.photoorphans', JSON.stringify(['staged']));
  shared.slots.set('snowroute.v2.lease.tokA', String(Date.now())); // another tab is mid-restore: its staged photos have no references yet
  await w.reclaim(true);
  assert.equal(shared.photoStore.has('staged'), true, 'nothing is reclaimed under a fresh restore lease');
  assert.equal(w.phDelCalls.length, 0);
  shared.slots.set('snowroute.v2.lease.tokA', String(Date.now() - 121000)); // the lease expired: a crashed restore never blocks reclamation forever
  await w.reclaim(true);
  assert.equal(shared.photoStore.has('staged'), false, 'once the lease expires the ownerless file is reclaimed');
  // a lease landing MID-LOOP stops the remaining deletions
  const s2 = seededPhotos(() => () => false);
  s2.shared.photoStore.set('gone1', new Blob(['x']));
  s2.shared.photoStore.set('kept2', new Blob(['x']));
  s2.shared.slots.set('snowroute.v2.photoorphans', JSON.stringify(['gone1', 'kept2']));
  s2.w.setPhDelHook(() => { s2.shared.slots.set('snowroute.v2.lease.tokB', String(Date.now())); });
  await s2.w.reclaim(true);
  assert.equal(s2.shared.photoStore.has('gone1'), false, 'the file judged before the lease landed was already reclaimed');
  assert.equal(s2.shared.photoStore.has('kept2'), true, 'no further file is deleted once the lease lands');
});

// ---- the restore photo planner world: planner and mint extracted
// whole; the mint's clock, counter and random are scripted.
const plannerWorld = () => {
  const app3 = readFileSync(new URL('../parts/app3.js', import.meta.url), 'utf8');
  const app4 = readFileSync(new URL('../parts/app4.js', import.meta.url), 'utf8');
  const mintState = { ms: 1000, rand: 0.5 };
  let stageFreshSrc = 'const stageFreshPhoto = null;';
  try { stageFreshSrc = extractFn(app4, 'async function stageFreshPhoto('); } catch (e) { /* absent pre-fix: the case reports it */ }
  const script = `
    const UP_READ_FAILED = { failed: true };
    let phSeq = 0;
    const store = new Map();
    const phGet = async id => store.has(id) ? store.get(id) : null;
    const phPut = async (id, blob) => { store.set(id, { id, blob }); return true; };
    const phPutNew = async (id, blob) => { if (store.has(id)) return 'occupied'; store.set(id, { id, blob }); return true; };
    const decodePhoto = async blob => (blob && blob.size ? { src: {} } : null);
    ${extractFn(app3, 'function newPhotoId(')}
    ${extractFn(app4, 'function photoRecordUsable(')}
    ${extractFn(app4, 'async function photoBlobUsable(')}
    ${extractFn(app4, 'async function blobsEqual(')}
    ${extractFn(app4, 'async function planRestorePhotos(')}
    ${stageFreshSrc}
    return { store,
      setSeq: s => { phSeq = s; },
      mint: () => newPhotoId(),
      plan: (members, referenced) => planRestorePhotos(members, referenced),
      stageFresh: typeof stageFreshPhoto === 'function' ? stageFreshPhoto : null };`;
  const DateShim = { now: () => mintState.ms };
  const MathShim = Object.create(Math); MathShim.random = () => mintState.rand;
  const factory = new Function('Date', 'Math', script);
  const w = factory(DateShim, MathShim);
  w.mintState = mintState;
  return w;
};

test('P1.3 a remapped photo never stages over a resident one: a colliding fresh id is re-rolled', async () => {
  const w = plannerWorld();
  const clash = w.mint(); // the id this tab's next mint repeats: another tab already holds a photo under it
  w.store.set(clash, { id: clash, blob: new Blob(['resident-bytes']) });
  w.store.set('ph-orig', { id: 'ph-orig', blob: new Blob(['local-bytes']) });
  w.setSeq(0); // replay the mint inputs (same clock, counter and random): the planner's first fresh id IS the clash
  const plan = await w.plan(new Map([['ph-orig', new Blob(['imported-bytes'])]]), ['ph-orig']);
  const target = plan.remap.get('ph-orig');
  assert.ok(target && target !== clash && target !== 'ph-orig', 'the remap lands on a genuinely free id, not the colliding mint');
  assert.equal(plan.staged.has(clash), false, 'nothing is staged under the resident photo\'s id');
  assert.equal(await plan.staged.get(target).text(), 'imported-bytes');
  assert.equal(await w.store.get(clash).blob.text(), 'resident-bytes', 'the resident photo is untouched');
  assert.ok(w.stageFresh, 'the create-only fresh staging exists');
  const fresh = await w.stageFresh(new Blob(['late-bytes']));
  assert.ok(fresh && fresh !== clash, 'the create-only staging reserves a free id');
  assert.equal(await w.store.get(fresh).blob.text(), 'late-bytes');
});

test('P1.4 a repair landing during the broken-occupant decode is never overwritten: the recovery copy stages fresh and remaps', async () => {
  const { shared, w } = seededPhotos(() => () => false);
  shared.photoStore.set('rec1', new Blob(['broken-bytes'])); // the occupied recovery id holds an undecodable copy
  w.setDecodeHook(() => { shared.photoStore.set('rec1', new Blob(['repaired-bytes'])); }); // another tab repairs the id while this restore decodes the broken occupant
  const plan = { photos: new Map([['rec1', new Blob(['recovered-bytes'])]]), recoveredIds: new Set(['rec1']), entries: [] };
  const r = await w.stage(plan, {});
  assert.equal(r.phFailed, 0, 'the staging completes: the changed occupant is judged, not fought');
  assert.equal(await shared.photoStore.get('rec1').text(), 'repaired-bytes', 'the newer repair stands: the inspected broken copy was the only one the replacement could overwrite');
  const nid = r.lateRemap.get('rec1');
  assert.ok(nid && nid !== 'rec1', 'the recovery copy remapped to a fresh id');
  assert.equal(await shared.photoStore.get(nid).text(), 'recovered-bytes', 'the fresh id holds the recovery bytes');
});

test('P1.4b a same-size replacement during the decode is a different occupant: identity is bytes, not size and type', async () => {
  const { shared, w } = seededPhotos(() => () => false);
  shared.photoStore.set('rec2', new Blob(['broken-bytes'])); // 12 bytes, undecodable
  w.setDecodeHook(() => { shared.photoStore.set('rec2', new Blob(['repair-bytes'])); }); // also 12 bytes, usable, different image
  const plan = { photos: new Map([['rec2', new Blob(['recovered-12'])]]), recoveredIds: new Set(['rec2']), entries: [] };
  const r = await w.stage(plan, {});
  assert.equal(r.phFailed, 0, 'the staging completes: the changed occupant is judged, not fought');
  assert.equal(await shared.photoStore.get('rec2').text(), 'repair-bytes', 'the same-size replacement stands: size and type alone never proved identity');
  const nid = r.lateRemap.get('rec2');
  assert.ok(nid && nid !== 'rec2', 'the recovery copy remapped to a fresh id');
  assert.equal(await shared.photoStore.get(nid).text(), 'recovered-12');
});

test('P1.5 a reused photo replaced by different bytes mid-restore refuses the commit: presence is not identity', async () => {
  const { shared, w } = seededPhotos(() => () => false);
  shared.photoStore.set('ru1', new Blob(['other-bytes'])); // another tab reclaimed the id and restored a different image under it
  const plan = { photos: null, reusedPhotos: new Map([['ru1', new Blob(['backup-bytes'])]]) };
  const r = await w.reval(plan);
  assert.equal(r.aborted, true, 'the restore stops before committing references against the wrong image');
  assert.equal(await shared.photoStore.get('ru1').text(), 'other-bytes', 'the resident image is untouched: refusal, not overwrite');
  const s2 = seededPhotos(() => () => false);
  s2.shared.photoStore.set('ru1', new Blob(['backup-bytes'])); // the resident copy still holds the planned bytes
  const r2 = await s2.w.reval(plan);
  assert.equal(r2.aborted, false, 'identical resident bytes commit as planned');
  const s3 = seededPhotos(() => () => false); // the reused file was swept entirely: it re-stages from the kept member
  const r3 = await s3.w.reval(plan);
  assert.equal(r3.aborted, false, 'a swept reused file re-stages and commits');
  assert.equal(await s3.shared.photoStore.get('ru1').text(), 'backup-bytes');
});

test('P2.4 the sweep refreshes the route inventory first: a route created after boot keeps its photos', async () => {
  const { shared, w, LS } = seededPhotos(() => () => false);
  const lateNotesKey = LS.notes.replace('north', 'late');
  shared.slots.set(lateNotesKey, JSON.stringify({ 'Main St': [{ k: 'photo', id: 'late', at: '2026-12-23T00:00:00.000Z', gps: null }] }));
  shared.photoStore.set('late', new Blob(['x']));
  w.setRefreshHook(async () => { w.packs.push({ id: 'late' }); }); // the refresh lists the route another tab created after this tab booted
  await w.reclaim(true);
  assert.equal(shared.photoStore.has('late'), true, 'the late-created route\'s photo survives: the sweep scanned its slot');
  assert.equal(w.phDelCalls.filter(id => id === 'late').length, 0);
});

// ---- the pack migration world: migratePack and the assessment
// extracted whole; caches and storage are Maps, the manifest stubbed.
const constLine = (src, sig) => { const i = src.indexOf(sig); if (i < 0) throw new Error('constLine: ' + sig); return src.slice(i, src.indexOf('\n', i)); };
const packWorld = () => {
  const app4 = readFileSync(new URL('../parts/app4.js', import.meta.url), 'utf8');
  const app5 = readFileSync(new URL('../parts/app5.js', import.meta.url), 'utf8');
  let proofSrc = '';
  try { proofSrc = extractFn(app5, 'function packProofLoad(') + '\n' + extractFn(app5, 'function packProofSave('); } catch (e) { /* absent pre-fix: the case reports it */ }
  const script = `
    const slots = new Map();
    const lsGet = k => slots.get(k) ?? null, lsSet = (k, v) => { slots.set(k, String(v)); return true; }, lsDel = k => { slots.delete(k); return true; };
    const parseJ = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch { return d; } };
    const noop = () => {};
    const OFFLINE_PACK_CAP_BYTES = 250 * 1024 * 1024;
    let packWriteChain = Promise.resolve();
    const makeCache = () => { const m = new Map(); const c = { _m: m, failDelete: new Set(),
      keys: async () => [...m.keys()].map(url => ({ url })),
      match: async u => { const b = m.get(typeof u === 'string' ? u : u.url); return b ? { blob: async () => b, clone() { return this; } } : undefined; },
      put: async (u, resp) => { m.set(typeof u === 'string' ? u : u.url, await resp.blob()); },
      delete: async u => { const k = typeof u === 'string' ? u : u.url; if (c.failDelete.has(k)) return false; return m.delete(k); } }; return c; };
    const cacheStore = new Map();
    const caches = { open: async name => { if (!cacheStore.has(name)) cacheStore.set(name, makeCache()); return cacheStore.get(name); } };
    const window = { caches, __userPacksReady: Promise.resolve() };
    const navigator = {};
    let manifestList = [];
    const freshPackManifest = async () => ({ list: manifestList, pruneProven: true });
    const anyPreloadRecord = () => true;
    ${extractFn(app4, 'function hrefOf(')}
    ${extractFn(app4, 'function reqUrl(')}
    const decodePhoto = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); return (u[0] === 0x89 && u[1] === 0x50) ? { src: {} } : null; }; // the decode seam at its contract: PNG magic decides
    ${extractFn(app4, 'async function photoBlobUsable(')}
    ${extractFn(app4, 'async function bodyIsHtml(')}
    ${extractFn(app4, 'async function assessPackBody(')}
    ${extractFn(app5, 'async function takePackWriteTurn()')}
    ${extractFn(app5, 'function packMigFingerprint(')}
    ${extractFn(app5, 'function packCensusFingerprint(')}
    ${constLine(app5, 'const PACKMIG_KEY')}
    ${constLine(app5, 'const PACKMIG_CENSUS_KEY')}
    ${constLine(app5, 'const PACKSIZE_KEY')}
    ${(() => { try { return constLine(app5, 'const PACKPROOF_KEY'); } catch (e) { return "const PACKPROOF_KEY = 'snowroute.v5.packproof';"; } })()}
    ${extractFn(app5, 'function packSizesLoad(')}
    ${extractFn(app5, 'function packSizesSave(')}
    ${proofSrc}
    ${extractFn(app5, 'async function migratePack()')}
    return { slots, caches, setList: l => { manifestList = l; }, migrate: () => migratePack(), assess: (u, b) => assessPackBody(u, b),
      proof: typeof packProofLoad === 'function' ? () => packProofLoad() : null,
      packMigKey: PACKMIG_KEY };`;
  const factory = new Function(script);
  return factory();
};

test('R3.2 a persisted size is not proof of a body: migration assesses an unproven entry and heals it', async () => {
  const w = packWorld();
  const A = 'https://tiles.example/a.mvt', B = 'https://tiles.example/b.json';
  w.setList([A, B]);
  const pack = await w.caches.open('snowroute-offline-v1');
  const tiles = await w.caches.open('snowroute-tiles-v1');
  const html = new Blob(['<html><head><title>Maintenance</title></head><body>down</body></html>'], { type: 'text/html' });
  pack._m.set(A, html); // the maintenance page sits in the pack under a real manifest URL
  pack._m.set(B, new Blob(['{"ok":true}'], { type: 'application/json' }));
  tiles._m.set(A, new Blob(['real-tile-bytes'], { type: 'application/octet-stream' })); // a usable browsing copy waits to heal it
  w.slots.set('snowroute.v5.packsizes', JSON.stringify({ [A]: html.size, [B]: 11 })); // both sizes persisted, as the weigh pass leaves an invalid entry whose deletion failed
  const r = await w.migrate();
  assert.equal(r.ok, true, 'the migration completes');
  assert.equal(await pack._m.get(A).text(), 'real-tile-bytes', 'the unproven entry was assessed, found invalid and healed from the browsing cache');
  assert.equal(w.slots.get(w.packMigKey) != null, true, 'the migration flag landed only after the healed pack verified');
  if (w.proof) { const p = w.proof(); assert.ok(p.has(A) && p.has(B), 'both bodies now carry an actual usability proof'); }
});

test('P2.6 a reference committed inside the reclaim proof keeps its file: the lease epoch defers the rest of the pass', async () => {
  const { shared, w, LS } = seededPhotos(() => () => false);
  shared.photoStore.set('decoy', new Blob(['x']));
  shared.photoStore.set('victim', new Blob(['x']));
  shared.slots.set('snowroute.v2.photoorphans', JSON.stringify(['decoy', 'victim']));
  w.setPhDelHook(id => { if (id !== 'decoy') return;
    shared.slots.set('snowroute.v2.lease.tokB', String(Date.now())); // the other tab's writer takes its lease
    shared.slots.set(LS.notes, JSON.stringify({ 'Main St': [{ k: 'photo', id: 'victim', at: '2026-12-23T00:00:00.000Z', gps: null }] })); // its reference commits
    shared.slots.delete('snowroute.v2.lease.tokB'); // and the lease is released, all inside this pass's proof window
    shared.slots.set('snowroute.v2.leaseepoch', '1'); });
  await w.reclaim(false);
  assert.equal(shared.photoStore.has('decoy'), false, 'the genuinely orphaned file is still reclaimed');
  assert.equal(shared.photoStore.has('victim'), true, 'the file whose reference committed mid-pass survives');
  assert.equal(w.phDelCalls.filter(id => id === 'victim').length, 0);
});

// ---- the late-remap walk world: the restore's resident test and
// reference walk extracted whole, over plain parsed values.
const remapWalkWorld = () => {
  const app4 = readFileSync(new URL('../parts/app4.js', import.meta.url), 'utf8');
  const sliceTo = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); if (a < 0 || b < 0) throw new Error('remapWalkWorld slice: ' + from); return src.slice(a, b); };
  const script = `
    const parseJ = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch { return d; } };
    const histId = h => (h && h._cid) || '';
    let snap = {};
    let lateRemap = new Map();
    ${sliceTo(app4, 'const residentRefs = ', '\n        const walkRefs = ')}
    ${sliceTo(app4, 'const walkRefs = ', '\n        for (const pair of entries)')}
    return { run: (snapObj, key, value, remap) => { snap = snapObj; lateRemap = remap; const resident = residentRefs(key); walkRefs(value, resident); return value; } };`;
  return new Function(script)();
};

test('R3.3 the late remap rewrites imported live references and keeps resident ones, street by street', async () => {
  const w = remapWalkWorld();
  const ref = id => ({ k: 'photo', id, at: '2026-12-23T00:00:00.000Z', gps: null });
  const snap = { notes: JSON.stringify({ 'Main St': [ref('p')] }) };
  const value = { 'Main St': [ref('p')], 'Side St': [ref('p')] }; // the imported Side reference shares the resident Main one's id and timestamp
  const out = w.run(snap, 'notes', value, new Map([['p', 'fresh']]));
  assert.equal(out['Main St'][0].id, 'p', 'the resident reference keeps the occupying photo');
  assert.equal(out['Side St'][0].id, 'fresh', 'the imported live reference is remapped to its staged copy');
  const snapH = { hist: JSON.stringify([{ _cid: 'c1', notes: { 'Main St': [ref('p')] } }]) };
  const valueH = [{ _cid: 'c1', notes: { 'Main St': [ref('p')] } }, { _cid: 'c2', notes: { 'Main St': [ref('p')] } }];
  const outH = w.run(snapH, 'hist', valueH, new Map([['p', 'fresh']]));
  assert.equal(outH[0].notes['Main St'][0].id, 'p', 'the resident archived reference keeps the occupying photo');
  assert.equal(outH[1].notes['Main St'][0].id, 'fresh', 'the imported archived reference is remapped');
});

test('R3.4 migration refuses certification while an unusable pack entry remains, replacement or none', async () => {
  const w = packWorld();
  const A = 'https://tiles.example/a.mvt', B = 'https://tiles.example/b.json';
  w.setList([A, B]);
  const pack = await w.caches.open('snowroute-offline-v1');
  pack._m.set(A, new Blob(['<html><body>maintenance</body></html>'], { type: 'text/html' })); // an invalid body sits under a manifest URL, and no browsing copy exists to heal it
  pack.failDelete.add(A); // and its deletion is failing for now, so the body remains in place at verification
  pack._m.set(B, new Blob(['{"ok":true}'], { type: 'application/json' }));
  const r = await w.migrate();
  assert.equal(r.ok, false, 'the migration does not certify a pack holding an unusable entry');
  assert.equal(w.slots.get(w.packMigKey), undefined, 'no migration flag is written');
});

test('R1.20 a same-route pick after another tab\'s note save still flushes this session\'s buffered coverage before reloading', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const board0 = { done: '{"a":1}', times: '{"a":2}', sides: '{"a":3}', via: '{"a":4}', cov: '{"a":5}' };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  A.hook.covSer = '{"a":6}'; // this session's buffered coverage, not yet flushed
  A.markAux();
  B.hook.boardSer = { ...board0 };
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  A.load('north');
  assert.equal(shared.slots.get(rk.cov), '{"a":6}', 'the buffered coverage landed in the slot before the reload, not discarded with the dirty flags');
});

test('R1.21 a same-route pick after another tab\'s board change does not flush this session\'s stale coverage over it', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const board0 = { done: '{"a":1}', times: '{"a":2}', via: '{"a":4}',
    sides: JSON.stringify({ p: { 'Main St': [3, 0] }, t: {} }), cov: JSON.stringify({ 'Main St': [0, 1] }) };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  A.hook.covSer = '{"a":6}'; // this session's buffered coverage, earned against the pre-clear board
  A.markAux();
  B.hook.boardSer = { ...board0, sides: JSON.stringify({ p: { 'Main St': [0, 0] }, t: {} }), cov: '{}' }; // the other tab cleared the board: sides zeroed, coverage emptied
  const rb = B.saveAll();
  assert.equal(rb.ok, true, 'the other tab\'s board save lands (revision 1)');
  assert.equal(shared.slots.get(rk.cov), '{}', 'the foreign clear emptied the stored coverage');
  A.load('north');
  assert.equal(shared.slots.get(rk.cov), '{}', 'the stale buffered coverage never landed over the cleared board');
  assert.ok(A.calls.includes('loadRouteState'), 'the pick still reloads the route');
});

test('R1.22 a board re-serialized in the other representation is not a board change: a disjoint note edit still merges', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const ts = '2026-12-20T01:00:00.000Z';
  // the object form a Clear-then-mark session writes: numeric keys on the stamp map (pieces stay arrays)
  const objSides = JSON.stringify({ p: { 'Main St': [3, 0] }, t: { 'Main St': { 0: [ts, null] } } });
  // the array form a load-then-save session writes for the same board
  const arrSides = JSON.stringify({ p: { 'Main St': [3, 0] }, t: { 'Main St': [[ts, null]] } });
  const board0 = { done: '[]', times: '{}', sides: objSides, via: '{}', cov: '{}' };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  B.hook.boardSer = { ...board0, sides: arrSides }; // B's note save re-serializes the same board in array form
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  const ra = A.setNote('Side St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: the representation change is not a board change');
  const stored = JSON.parse(shared.slots.get(rk.notes));
  assert.equal(stored['Main St'].at(-1).text, 'B edit', 'the merge carries the other tab\'s street');
  assert.equal(stored['Side St'].at(-1).text, 'A edit', 'the merge carries this session\'s street');
});

test('R1.23 canonicalization is bounded to the street geometry: a sparse millionth index is not board content', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  // an imported sides object carrying a huge sparse index the loader bounds away on read
  const sparseSides = JSON.stringify({ p: { 'Main St': { 1000000: 1 } }, t: {} });
  const board0 = { done: '[]', times: '{}', sides: sparseSides, via: '{}', cov: '{}' };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  // the other tab loaded that board (bounded to zero marks) and its note save materializes the bounded form
  B.hook.boardSer = { ...board0, sides: JSON.stringify({ p: { 'Main St': [0, 0] }, t: {} }) };
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  const ra = A.setNote('Side St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: the sparse index canonicalizes away at the real part count');
});

test('R1.24 a legacy board with no sides record derives like the loader: materializing it is not a board change', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const ts = '2026-12-20T01:00:00.000Z';
  shared.slots.set(rk.done, JSON.stringify(['Main St']));
  shared.slots.set(rk.times, JSON.stringify({ 'Main St': ts }));
  shared.slots.set(rk.via, '{}');
  shared.slots.set(rk.cov, '{}');
  // no sides key at all: the legacy shape loadSides derives from done/times
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  // the other tab's note save materializes exactly the derived board: full marks, done-time stamps
  B.hook.boardSer = { done: JSON.stringify(['Main St']), times: JSON.stringify({ 'Main St': ts }), via: '{}', cov: '{}',
    sides: JSON.stringify({ p: { 'Main St': [3, 3] }, t: { 'Main St': [[ts, ts], [ts, ts]] } }) };
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  const ra = A.setNote('Side St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: the materialized derivation is the same board');
});

test('R1.25 a present sides record inherits done-time stamps like the loader: materializing them is not a board change', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const ts = '2026-12-20T01:00:00.000Z';
  shared.slots.set(rk.done, JSON.stringify(['Main St']));
  shared.slots.set(rk.times, JSON.stringify({ 'Main St': ts }));
  shared.slots.set(rk.via, '{}');
  shared.slots.set(rk.cov, '{}');
  shared.slots.set(rk.sides, JSON.stringify({ p: { 'Main St': [3, 3] }, t: {} })); // full marks, stamps not yet materialized
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  // the other tab's note save materializes exactly the loader's inheritance: the done-time on every marked side
  B.hook.boardSer = { done: JSON.stringify(['Main St']), times: JSON.stringify({ 'Main St': ts }), via: '{}', cov: '{}',
    sides: JSON.stringify({ p: { 'Main St': [3, 3] }, t: { 'Main St': [[ts, ts], [ts, ts]] } }) };
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  const ra = A.setNote('Side St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: inherited stamps materialized are the same board');
});

test('R1.26 a wrong-length pieces list is the loader\'s derived board: materializing the derivation is not a board change', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  shared.slots.set(rk.done, '[]');
  shared.slots.set(rk.times, '{}');
  shared.slots.set(rk.via, '{}');
  shared.slots.set(rk.cov, '{}');
  shared.slots.set(rk.sides, JSON.stringify({ p: { 'Main St': [3] }, t: {} })); // one entry on a two-part street: the loader discards it and derives [0, 0]
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  B.hook.boardSer = { done: '[]', times: '{}', via: '{}', cov: '{}',
    sides: JSON.stringify({ p: { 'Main St': [0, 0] }, t: {} }) }; // the first tab's save materializes the loader's derived empty board
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  const ra = A.setNote('Side St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: the discarded list and its derivation are the same board');
});

test('R1.27 a wrong-length pieces list on a completed street derives full marks: materializing them is not a board change', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const ts = '2026-12-20T01:00:00.000Z';
  shared.slots.set(rk.done, JSON.stringify(['Main St']));
  shared.slots.set(rk.times, JSON.stringify({ 'Main St': ts }));
  shared.slots.set(rk.via, '{}');
  shared.slots.set(rk.cov, '{}');
  shared.slots.set(rk.sides, JSON.stringify({ p: { 'Main St': [3] }, t: {} })); // wrong length again: the loader derives full marks from done, stamps inherited
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  B.hook.boardSer = { done: JSON.stringify(['Main St']), times: JSON.stringify({ 'Main St': ts }), via: '{}', cov: '{}',
    sides: JSON.stringify({ p: { 'Main St': [3, 3] }, t: { 'Main St': [[ts, ts], [ts, ts]] } }) };
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  const ra = A.setNote('Side St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: the derived full board and its materialization are the same board');
});

test('R1.28 a legacy board with several completed streets derives in sorted order: materializing it is not a board change', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Z St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base z' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const ts = '2026-12-20T01:00:00.000Z';
  shared.slots.set(rk.done, JSON.stringify(['Z St', 'A St']));
  shared.slots.set(rk.times, JSON.stringify({ 'Z St': ts, 'A St': ts }));
  shared.slots.set(rk.via, '{}');
  shared.slots.set(rk.cov, '{}');
  // no sides key: geometry order is Z St before A St, the reverse of sorted order
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const geo = { names: ['Z St', 'A St'] };
  const A = makeRoutesWorld(shared, geo), B = makeRoutesWorld(shared, geo);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  B.hook.boardSer = { done: JSON.stringify(['Z St', 'A St']), times: JSON.stringify({ 'Z St': ts, 'A St': ts }), via: '{}', cov: '{}',
    sides: JSON.stringify({ p: { 'A St': [3, 3], 'Z St': [3, 3] }, t: { 'A St': [[ts, ts], [ts, ts]], 'Z St': [[ts, ts], [ts, ts]] } }) };
  const rb = B.setNote('Z St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  const ra = A.setNote('A St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: the derived board and its materialization are the same board');
});

test('R1.29 completion metadata compares as the loader derives it: materializing a derived completion is not a board change', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const ts = '2026-12-20T01:00:00.000Z';
  shared.slots.set(rk.done, '[]'); // a partial save left full marks in sides with the completion unrecorded
  shared.slots.set(rk.times, JSON.stringify({ 'Main St': ts }));
  shared.slots.set(rk.via, '{}');
  shared.slots.set(rk.cov, '{}');
  shared.slots.set(rk.sides, JSON.stringify({ p: { 'Main St': [3, 3] }, t: { 'Main St': [[ts, ts], [ts, ts]] } }));
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  B.hook.boardSer = { done: JSON.stringify(['Main St']), times: JSON.stringify({ 'Main St': ts }), via: '{}', cov: '{}',
    sides: JSON.stringify({ p: { 'Main St': [3, 3] }, t: { 'Main St': [[ts, ts], [ts, ts]] } }) }; // the loader-derived completion, materialized by a note-only save
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the other tab\'s note save lands (revision 1)');
  const ra = A.setNote('Side St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: both tabs loaded the same completed board');
});

test('R1.30 coverage compares as the loader sanitizes it: materializing bounded indexes is not a board change', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  shared.slots.set(rk.done, '[]'); shared.slots.set(rk.times, '{}'); shared.slots.set(rk.via, '{}'); shared.slots.set(rk.sides, '{}');
  shared.slots.set(rk.cov, JSON.stringify({ 'Main St': [-1, 0, 999] })); // an imported record the loader bounds to [0]
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  const boardSer = { done: '[]', times: '{}', via: '{}', sides: '{}', cov: JSON.stringify({ 'Main St': [0] }) };
  B.hook.boardSer = { ...boardSer }; // the first tab's save materializes the sanitized coverage
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the first tab\'s note save lands (revision 1)');
  A.hook.boardSer = { ...boardSer };
  const ra = A.setNote('Side St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: both tabs loaded the same sanitized coverage');
});

test('R1.31 an unacknowledged note commit survives another tab\'s overwrite of the same street', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }], 'Second St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base second' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const board0 = { done: '{"a":1}', times: '{"a":2}', sides: '{"a":3}', via: '{"a":4}', cov: '{"a":5}' };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase(); // both sessions open before the failure
  A.hook.boardSer = { ...board0 };
  A.hook.failKeys = new Set([rk.rev]); // A's notes land; the revision that would announce them fails
  const r1 = A.setNote('Main St', 'A main edit');
  assert.equal(r1.ok, false, 'the first save reports the revision failure');
  A.hook.failKeys = null;
  B.hook.boardSer = { ...board0 };
  const rb = B.setNote('Second St', 'B second edit'); // B's save carries B's stale Main note back over A's landed edit
  assert.equal(rb.ok, true, 'the second tab\'s save lands (revision 1)');
  A.hook.boardSer = { ...board0 };
  const r2 = A.saveAll();
  assert.equal(r2.ok, true, 'A\'s retry merges instead of adopting the overwrite');
  const final = JSON.parse(shared.slots.get(rk.notes));
  assert.equal(final['Main St'][0].text, 'A main edit', 'the unacknowledged edit is preserved through the merge');
  assert.equal(final['Second St'][0].text, 'B second edit', 'the other tab\'s disjoint edit joins it');
});

test('R1.32 an unacknowledged board commit survives another tab\'s stale-board overwrite', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const board0 = { done: '[]', times: '{}', sides: '{}', via: '{}', cov: '{}' };
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase(); // both sessions open before the failure
  const marked = { ...board0, sides: JSON.stringify({ p: { 'Main St': [1, 0] }, t: {} }) };
  A.hook.boardSer = { ...marked };
  A.hook.failKeys = new Set([rk.rev]); // A's board fields land; the revision that would announce them fails
  const r1 = A.saveAll();
  assert.equal(r1.ok, false, 'the first save reports the revision failure');
  A.hook.failKeys = null;
  B.hook.boardSer = { ...board0 }; // B's note-only save carries B's stale board back over A's marks
  const rb = B.setNote('Main St', 'B note edit');
  assert.equal(rb.ok, true, 'the second tab\'s save lands (revision 1)');
  assert.equal(shared.slots.get(rk.sides), '{}', 'the stale board overwrote the marks in storage');
  A.hook.boardSer = { ...marked };
  const r2 = A.saveAll();
  assert.equal(r2.ok, true, 'A\'s retry is not refused: the stored board is the shared base its commit built on');
  assert.equal(shared.slots.get(rk.sides), marked.sides, 'the unacknowledged marks are re-asserted by the retry');
});

test('R1.33 completion metadata compares with the loader\'s value validation: materializing sanitized metadata is not a board change', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
  shared.slots.set(rk.notes, JSON.stringify(seedNotes));
  const ts = '2026-12-20T01:00:00.000Z';
  shared.slots.set(rk.done, JSON.stringify(['Main St']));
  shared.slots.set(rk.times, JSON.stringify({ 'Main St': ts }));
  shared.slots.set(rk.via, JSON.stringify({ 'Main St': 42 })); // a non-string via the loader deletes on load
  shared.slots.set(rk.cov, '{}');
  shared.slots.set(rk.sides, JSON.stringify({ p: { 'Main St': [3, 3] }, t: { 'Main St': [[ts, ts], [ts, ts]] } }));
  const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.routes.push(pack);
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  A.setActive(pack, true); B.setActive(pack, true);
  A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
  A.captureSlotBase(); B.captureSlotBase();
  const boardSer = { done: JSON.stringify(['Main St']), times: JSON.stringify({ 'Main St': ts }), via: '{}', cov: '{}',
    sides: JSON.stringify({ p: { 'Main St': [3, 3] }, t: { 'Main St': [[ts, ts], [ts, ts]] } }) };
  B.hook.boardSer = { ...boardSer }; // the first tab's save materializes the sanitized metadata
  const rb = B.setNote('Main St', 'B edit');
  assert.equal(rb.ok, true, 'the first tab\'s note save lands (revision 1)');
  A.hook.boardSer = { ...boardSer };
  const ra = A.setNote('Side St', 'A edit');
  assert.equal(ra.ok, true, 'the disjoint note edit merges: both tabs loaded the same sanitized board');
});

test('P1.6 an occupant whose bytes cannot be read fails the staging write, never the restore itself', async () => {
  const { shared, w } = seededPhotos(() => () => false);
  const unreadable = { size: 12, type: '', text: async () => 'broken-bytes',
    arrayBuffer: async () => { throw new Error('NotReadableError'); } };
  shared.photoStore.set('rec9', unreadable); // judged broken by the decode, and its bytes refuse to read at all
  const plan = { photos: new Map([['rec9', new Blob(['recovered-bytes'])]]), recoveredIds: new Set(['rec9']), entries: [] };
  const r = await w.stage(plan, {}); // must resolve, not reject: an escaping rejection would leave the restore fenced
  assert.equal(r.phFailed, 1, 'the staging reports the failed write through its normal channel');
  assert.equal(shared.photoStore.get('rec9'), unreadable, 'the occupant is untouched');
});

test('P1.7 a reused photo whose backup bytes cannot be read refuses the restore instead of escaping it', async () => {
  const shared = { slots: new Map(), banners: [], photoStore: new Map() };
  const w = makePhotosWorld(shared, () => false);
  shared.photoStore.set('rec1', new Blob(['resident-bytes!']));
  const unreadable = { size: 15, type: '', arrayBuffer: async () => { throw new Error('NotReadableError'); } };
  const plan = { photos: null, reusedPhotos: new Map([['rec1', unreadable]]) };
  const r = await w.reval(plan); // must resolve, not reject: an escaping rejection would leave the restore fenced
  assert.equal(r.aborted, true, 'the restore refuses: reuse was never proven and the unreadable member cannot be staged');
  assert.equal(await shared.photoStore.get('rec1').text(), 'resident-bytes!', 'the resident photo is untouched');
  assert.equal(shared.photoStore.size, 1, 'nothing was staged over or beside it');
});

test('P1.8 a staged photo replaced by different bytes mid-restore refuses the commit: presence is not identity', async () => {
  const shared = { slots: new Map(), banners: [], photoStore: new Map() };
  const w = makePhotosWorld(shared, () => false);
  shared.photoStore.set('rec9', new Blob(['different-byte'])); // reclaimed and occupied by an unrelated image during the wait
  const plan = { photos: new Map([['rec9', new Blob(['staged-bytes'])]]), reusedPhotos: null };
  const r = await w.reval(plan);
  assert.equal(r.aborted, true, 'the restore stops before committing references against the wrong image');
  assert.equal(await shared.photoStore.get('rec9').text(), 'different-byte', 'the resident image is untouched: refusal, not overwrite');
});

test('P2.7 a reference committed inside the deletion wait keeps its file: the guard is judged with the database in hand', async () => {
  const { shared, w, LS } = seededPhotos(() => () => false);
  shared.photoStore.set('victim', new Blob(['x']));
  shared.slots.set('snowroute.v2.photoorphans', JSON.stringify(['victim']));
  w.setPhGuardHook(() => { // the whole cycle lands while this delete waits for its database: lease taken, reference committed, lease released
    shared.slots.set('snowroute.v2.lease.tokB', String(Date.now()));
    shared.slots.set(LS.notes, JSON.stringify({ 'Main St': [{ k: 'photo', id: 'victim', at: '2026-12-23T00:00:00.000Z', gps: null }] }));
    shared.slots.delete('snowroute.v2.lease.tokB');
    shared.slots.set('snowroute.v2.leaseepoch', '1'); });
  await w.reclaim(false);
  assert.equal(shared.photoStore.has('victim'), true, 'the deletion was refused by the in-transaction guard, so the file survives');
  assert.equal(w.phDelCalls.filter(id => id === 'victim').length, 0);
});

// ================= 1.348 round: the six audit shapes, at the suite level =================

test('R1.34 the background flush takes the same board decision as a save: a foreign board change refuses the buffered coverage, a note-only save does not', async () => {
  const mk = () => {
    const shared = { db: new Map(), slots: new Map(), routes: [] };
    const rk = makeRoutesWorld().LS;
    const seedNotes = { 'Main St': [{ k: 'note', at: '2026-12-20T00:00:00.000Z', text: 'base main' }] };
    shared.slots.set(rk.notes, JSON.stringify(seedNotes));
    const board0 = { done: '{"a":1}', times: '{"a":2}', via: '{"a":4}',
      sides: JSON.stringify({ p: { 'Main St': [3, 0] }, t: {} }), cov: JSON.stringify({ 'Main St': [0, 1] }) };
    for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], board0[k]);
    const pack = { ...structuredClone(OLD_PACK), gen: 'g1' };
    shared.routes.push(pack);
    const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
    A.setActive(pack, true); B.setActive(pack, true);
    A.setSessionNotes(structuredClone(seedNotes)); B.setSessionNotes(structuredClone(seedNotes));
    A.captureSlotBase(); B.captureSlotBase();
    A.hook.covSer = '{"a":6}'; // this session's buffered coverage, earned against the pre-change board
    return { shared, rk, board0, A, B };
  };
  { // Neither background flush increments the primary revision.
    const { shared, rk, A, B } = mk();
    shared.slots.set(rk.cov, '{}'); A.captureSlotBase(); B.captureSlotBase();
    A.hook.covSer = '{"Main St":[0]}';
    B.hook.covSer = '{"Main St":[1]}';
    B.flushCov();
    assert.equal(B.moved(), false);
    assert.equal(A.moved(), true);
    A.flushCov();
    assert.equal(shared.slots.get(rk.cov), B.hook.covSer);
    assert.equal(A.saveAll().ok, false);
    assert.equal(shared.slots.get(rk.cov), B.hook.covSer);
  }
  { // the other tab changed the board: the pagehide flush must not land the stale coverage
    const { shared, rk, board0, A, B } = mk();
    B.hook.boardSer = { ...board0, sides: JSON.stringify({ p: { 'Main St': [0, 0] }, t: {} }), cov: '{}' };
    const rb = B.saveAll();
    assert.equal(rb.ok, true, 'the other tab\'s board save lands');
    A.flushCov(); // the pagehide doorway itself, no loadRoute pre-clean in front of it
    assert.equal(shared.slots.get(rk.cov), '{}', 'the stale buffered coverage never landed over the changed board');
  }
  { // the other tab saved notes only: the flush still lands, exactly as before
    const { shared, rk, board0, A, B } = mk();
    B.hook.boardSer = { ...board0 };
    const rb = B.setNote('Main St', 'B edit');
    assert.equal(rb.ok, true, 'the other tab\'s note save lands');
    A.flushCov();
    assert.equal(shared.slots.get(rk.cov), '{"a":6}', 'a revision move without a board move does not refuse the flush');
  }
});

test('R1.35 a verified delete retires its generation: the stale session can neither save nor flush the route back, and a recreated generation is unaffected', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const pack = { ...structuredClone(OLD_PACK), gen: 'gD' };
  shared.db.set('north', structuredClone(pack));
  shared.routes.push(structuredClone(pack));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  shared.slots.set(rk.trail, JSON.stringify([[44.5, -79.5, 2000]]));
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], '{}');
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  await A.load('north');
  assert.equal(A.getActive().gen, 'gD');
  assert.equal(A.stale(), false, 'the live session starts current');
  A.hook.covSer = '{"stale":1}';
  await B.remove('north'); // the other tab deletes the route, verified in both stores
  assert.equal(shared.slots.get(rk.trail) ?? null, null, 'the delete wiped the trail slot');
  assert.equal(A.stale(), true, 'the tombstone marks the deleted session stale in its own tab');
  const ra = A.saveAll();
  assert.equal(ra.ok, false, 'the stale session\'s save is refused');
  A.flushCov();
  assert.equal(shared.slots.get(rk.cov) ?? null, null, 'the stale session\'s flush repopulates nothing');
  assert.equal(shared.slots.get(rk.trail) ?? null, null, 'the trail slot stays wiped');
  // recreation: a fresh generation of the same id loads and saves normally
  const pack2 = { ...structuredClone(OLD_PACK), gen: 'gNew' };
  shared.db.set('north', structuredClone(pack2));
  shared.routes.push(structuredClone(pack2));
  const C = makeRoutesWorld(shared);
  await C.load('north');
  for (let i = 0; i < 50 && (!C.getActive() || C.getActive().gen !== 'gNew'); i++) await new Promise(r => setImmediate(r));
  assert.equal(C.getActive().gen, 'gNew', 'the recreated route loads');
  assert.equal(C.stale(), false, 'the tombstone retires the old generation only, not the id');
  C.captureSlotBase();
  const rc = C.saveAll();
  assert.equal(rc.ok, true, 'the recreated generation saves');
  await B.remove('north');
  assert.equal(C.stale(), true);
  assert.equal(A.stale(), true, 'a second retirement must not unblock the oldest session');
  A.flushCov();
  assert.equal(shared.slots.has(rk.cov), false);
});

test('G1.5 a fix carrying the anchor\'s own stamp never commits at a new position; the same stamp at the anchor, and a later-confirmed relocation, behave as before', () => {
  const dLat = 44 + 35 / 111317; // the audit's 35 m duplicate-stamp shape
  assert.deepEqual(gpsRun([START, [50, dLat, 5, null, 0]], dLat).gpsPos, gpsRun([START], dLat).gpsPos);
  const dup = gpsRun([START, [12000, dLat, 5, null, 0], [13000, 44, 5, null, 1000]], dLat);
  assert.equal(+dup.meters.toFixed(2), 0, 'the duplicate-stamp displacement prices nothing');
  assert.equal(side(dup), false, 'no Side credit from the duplicate stamp');
  const same = gpsRun([START, [12000, 44, 5, null, 0], [13000, 44, 5]], 44);
  assert.equal(+same.meters.toFixed(2), 0, 'a true duplicate at the same position stays a no-op');
  const conf = gpsRun([START, [12000, dLat, 5, null, 0], [13500, dLat, 5, null, 1500], [14500, dLat + 0.00004, 5, null, 2500]], dLat);
  assert.ok(conf.meters > 0 && conf.meters < 6, 'a relocation first delivered with a stale stamp still confirms on a fresh one: post-move travel counts, got ' + conf.meters);
});

test('G1.6 the half-gap line: a sub-jump bounce after more than half the gap must confirm like a reacquisition; at or under half the gap the normal-cadence arm stands, and sparse genuine travel still records', () => {
  const dLat = 44.00067; // 74.58 m, inside the jump threshold
  for (const dt of [5001, 7500, 9999]) {
    const r = gpsRun([START, [dt, dLat, 5], [dt + 1000, 44, 5]], dLat);
    assert.equal(+r.meters.toFixed(2), 0, 'silence ' + dt + ' ms: the bounce prices nothing');
    assert.equal(side(r), false, 'silence ' + dt + ' ms: no Side credit');
  }
  for (const dt of [4999, 5000]) { // the named boundary: indistinguishable from genuine 5 s-cadence travel, which G1.3 pins to price
    const r = gpsRun([START, [dt, dLat, 5], [dt + 1000, 44, 5]], dLat);
    assert.ok(r.meters > 50, 'silence ' + dt + ' ms: the cadence arm stands (accepted boundary), got ' + r.meters);
  }
  const supra = gpsRun([START, [9999, 44.0009, 5], [10999, 44, 5]], 44.0009); // 100 m after the same silence: the vehicular signature G1.3 pins to price on plausibility
  assert.ok(supra.meters > 90, 'a supra-jump displacement after a sub-gap silence prices on plausibility (accepted boundary), got ' + supra.meters);
  const L40 = 40 / 111317; // genuine sparse travel: 40 m legs every 6 s, continuing in one direction
  const drive = gpsRun([START, [6000, 44 + L40, 5], [12000, 44 + 2 * L40, 5], [18000, 44 + 3 * L40, 5]], 44 + 3 * L40);
  assert.ok(Math.abs(drive.meters - 120) < 2.4, 'all three continuous legs count, got ' + drive.meters);
});

test('G1.7 a far in-envelope fix under doubt records the anchor, across the accuracy sweep; a small in-envelope move under doubt still prices, and without raised doubt the envelope judgement stands', () => {
  const dLat = 44 + 35 / 111317; // the audit's 35 m accuracy shape
  for (const acc of [5, 20, 40]) {
    const r = gpsRun([START, [9999, dLat, 180], [12000, dLat, acc], [13000, 44, 5]], dLat);
    assert.equal(+r.meters.toFixed(2), 0, 'weak fix then displaced fix at accuracy ' + acc + ': nothing prices');
    assert.equal(side(r), false, 'no Side credit at accuracy ' + acc);
  }
  const rev = gpsRun([[0, 44, 5], [11000, 44.001, 180], [12000, 43.99996, 5], [13000, 44, 5]], 44.001); // proof-audit-04's reverse: a 4.45 m move against the weak fix's direction
  assert.ok(rev.meters > 0 && rev.meters < 10, 'the small in-envelope move under doubt still prices, got ' + rev.meters);
  const open = gpsRun([START, [12000, dLat, 40], [13000, 44, 5]], dLat); // no weak fix, no doubt raised: the envelope commit is the design's standing judgement (accepted boundary)
  assert.ok(open.meters > 60, 'without raised doubt the 40 m-accuracy envelope commit prices as before, got ' + open.meters);
});

test('P1.9 the double-fault delete reports pending, not unsaved: the banner agrees with the recovery that completes it; single faults keep the unsaved report', async () => {
  let notesWrites = 0;
  const dbl = seededPhotos(LSx => k => {
    if (k === LSx.cov) return true; // the coverage write never lands
    if (k === LSx.notes) { notesWrites++; return notesWrites >= 2; } // the delete's notes write lands; the compensating re-save fails
    return false;
  });
  await dbl.w.del('Main St', 'p1');
  const recovered = makePhotosWorld(dbl.shared, () => false);
  await recovered.recover();
  await recovered.reclaim();
  assert.equal(dbl.shared.photoStore.has('p1'), false);
  const next = [...(dbl.w.getNotes()['Main St'] || []), { k: 'note', text: 'after recovery' }];
  assert.deepEqual(next, [{ k: 'note', text: 'after recovery' }], 'the old page cannot reattach the removed photo');
  const heads = dbl.shared.banners.map(b => b[0]);
  assert.ok(heads.includes('Delete pending'), 'the double fault is reported as pending: ' + JSON.stringify(heads));
  assert.ok(!heads.includes('Delete not saved'), 'the report never claims unsaved for a delete recovery will complete');
  for (const faultAt of ['cov', 'notes']) {
    const s = seededPhotos(LSx => k => k === LSx[faultAt]);
    await s.w.del('Main St', 'p1');
    const hs = s.shared.banners.map(b => b[0]);
    assert.ok(hs.includes('Delete not saved'), faultAt + ': the single fault keeps the unsaved report: ' + JSON.stringify(hs));
    assert.ok(!hs.includes('Delete pending'), faultAt + ': no pending claim where the reference stands');
  }
});

test('R3.5 an image body counts only as bytes this device can decode: the assessment refuses text under an image name, and migration heals a poisoned sprite from a decodable copy', async () => {
  const w = packWorld();
  const png = new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')], { type: 'image/png' });
  const text = new Blob(['Service unavailable'], { type: 'image/png' });
  assert.equal(await w.assess('https://tiles.example/sprite.png', text), 'invalid', 'a text body under an image name is not a usable asset');
  assert.equal(await w.assess('https://tiles.example/sprite.png', png), 'usable', 'decodable image bytes pass');
  assert.equal(await w.assess('https://tiles.example/a.mvt', new Blob(['Service unavailable'])), 'usable', 'the tile family keeps its existing judgement');
  assert.equal(await w.assess('https://tiles.example/b.json', new Blob(['not json'])), 'invalid', 'the JSON rule is untouched');
  const P = 'https://tiles.example/sprite.png', B = 'https://tiles.example/b.json';
  w.setList([P, B]);
  const pack = await w.caches.open('snowroute-offline-v1');
  const tiles = await w.caches.open('snowroute-tiles-v1');
  pack._m.set(P, new Blob(['Service unavailable'], { type: 'image/png' })); // the poisoned sprite the audit staged
  pack._m.set(B, new Blob(['{"ok":true}'], { type: 'application/json' }));
  tiles._m.set(P, png); // a decodable browsing copy waits to heal it
  w.slots.set('snowroute.v5.packsizes', JSON.stringify({ [P]: 21, [B]: 11 }));
  const r = await w.migrate();
  assert.equal(r.ok, true, 'the migration completes');
  const healed = new Uint8Array(await pack._m.get(P).arrayBuffer());
  assert.ok(healed[0] === 0x89 && healed[1] === 0x50, 'the pack now holds the decodable sprite, not the text body');
});

// ---- the plain-backup import world: importBackup and the photo
// planner extracted whole; the restore doorway is a capture stub.
const makeImportWorld = () => {
  const script = `
    const UP_READ_FAILED = { failed: true };
    const LEGACY_KEYS = { notes: 'snowroute.v4.notes', hist: 'snowroute.v2.history' };
    const store = new Map(); const confirms = []; const restores = []; const env = { text: '' };
    const parseJ = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch { return d; } };
    const decodePhoto = async blob => { const t = await blob.text(); return t.includes('valid-image') ? { src: {} } : null; };
    const phGet = async id => store.has(id) ? store.get(id) : null;
    const phPutNew = async () => true;
    const newPhotoId = () => 'fresh-x';
    const $ = () => ({ value: env.text });
    const zipRead = async () => null;
    const closeSetMenu = () => {};
    const showConfirm = o => { confirms.push(o); };
    const PERSIST = { fenced: () => false };
    const restoreBackup = (...args) => { restores.push(args); return Promise.resolve(); };
    let restoreInFlight = false;
    let pendingRestoreConfirm = false;
    ${extractFn(app4src, 'function backupPhotoIds(')}
    ${extractFn(app4src, 'function photoRecordUsable(')}
    ${extractFn(app4src, 'async function photoBlobUsable(')}
    ${extractFn(app4src, 'async function blobsEqual(')}
    ${extractFn(app4src, 'async function planRestorePhotos(')}
    ${extractFn(app4src, 'async function importBackup(')}
    return { store, confirms, restores, env, importBackup, UP_READ_FAILED };`;
  return new Function(script)();
};
const plainBackup = id => JSON.stringify({ app: 'snowroute-backup', v: 2, routes: { north: { notes: JSON.stringify({ 'Main St': [{ k: 'photo', id, at: '2026-12-23T00:00:00.000Z', gps: null }] }), hist: '[]' } } });

test('P1.10 a plain backup referencing a missing photo discloses before restoring, through the same choice as the package path; a locally valid reference restores without a question', async () => {
  { // file entry: the referenced photo exists nowhere
    const w = makeImportWorld();
    await w.importBackup(new Blob([plainBackup('p-missing')]));
    assert.equal(w.confirms.length, 1, 'the disclosure is shown before anything restores');
    assert.equal(w.confirms[0].title, 'Some photos cannot be restored as-is');
    assert.match(w.confirms[0].sub, /1 photo has no usable copy anywhere/);
    assert.equal(w.restores.length, 0, 'nothing imports before the operator chooses');
    w.confirms[0].onDanger();
    assert.equal(w.restores.length, 1, 'the restore proceeds on the explicit choice');
    assert.equal(w.restores[0][2], 1, 'the missing photo is counted for the drop report');
    assert.equal(w.restores[0][3], 0, 'no kept wording is claimed for a format that carries no copies');
  }
  { // pasted-text entry: the same tail, the same disclosure; cancelling imports nothing
    const w = makeImportWorld();
    w.env.text = plainBackup('p-missing');
    await w.importBackup(null);
    assert.equal(w.confirms.length, 1, 'the pasted-text path discloses identically');
    w.confirms[0].onKeep();
    assert.equal(w.restores.length, 0, 'a cancelled disclosure imports nothing');
  }
  { // the local copy cannot even be read: the unknown arm discloses in its own words
    const w = makeImportWorld();
    w.store.set('p-unknown', w.UP_READ_FAILED);
    await w.importBackup(new Blob([plainBackup('p-unknown')]));
    assert.equal(w.confirms.length, 1, 'an unreadable local copy discloses before restoring');
    assert.match(w.confirms[0].sub, /1 photo's copy on this phone could not be read/);
    assert.equal(w.restores.length, 0, 'nothing imports before the operator chooses');
    w.confirms[0].onKeep();
    assert.equal(w.restores.length, 0, 'a cancelled disclosure imports nothing');
  }
  { // the referenced photo is present and decodable on this phone: no question, the local copy is reused
    const w = makeImportWorld();
    w.store.set('p-local', { id: 'p-local', blob: new Blob(['valid-image']) });
    await w.importBackup(new Blob([plainBackup('p-local')]));
    assert.equal(w.confirms.length, 0, 'a fully covered restore asks nothing');
    assert.equal(w.restores.length, 1, 'the restore proceeds at once');
    assert.equal(w.restores[0][2], 0, 'nothing is missing');
    assert.ok(w.restores[0][5] && w.restores[0][5].has('p-local'), 'the local copy rides as reused, to be re-proved at commit');
  }
  { // no references at all: the doorway call is byte-for-byte the old one
    const w = makeImportWorld();
    await w.importBackup(new Blob([JSON.stringify({ app: 'snowroute-backup', v: 2, routes: { north: { notes: '{}', hist: '[]' } } })]));
    assert.equal(w.confirms.length, 0);
    assert.equal(w.restores.length, 1);
    assert.equal(w.restores[0].length, 3, 'a reference-free plain restore keeps its original call shape');
    assert.equal(w.restores[0][1], null);
    assert.equal(w.restores[0][2], 0);
  }
  { // no backup envelope: the planner refuses these in production, so no disclosure may precede the refusal
    const w = makeImportWorld();
    const bare = JSON.stringify({ routes: { north: { notes: JSON.stringify({ 'Main St': [{ k: 'photo', id: 'p-missing', at: '2026-12-23T00:00:00.000Z', gps: null }] }), hist: '[]' } } });
    await w.importBackup(new Blob([bare]));
    assert.equal(w.confirms.length, 0, 'an envelope-less file gets no disclosure: the restore stays the silent refusal it always was');
    assert.equal(w.restores.length, 1, 'the doorway call is still made, for the planner to refuse');
    assert.equal(w.restores[0].length, 3, 'the refusal path keeps the original call shape');
  }
});

test('G1.8 duplicate measurements inside a wide accuracy envelope cannot advance the recorder', () => {
  const lat = 44 + 35 / 111320;
  for (const accuracy of [35, 40, 60]) {
    const r = gpsRun([START, [12000, lat, accuracy, null, 0], [13000, 44, 5, null, 1000]], lat);
    assert.equal(r.meters, 0);
    assert.equal(r.restored, 0);
    assert.equal(side(r), false);
    assert.ok(r.trail.every(p => p[0] === 44));
  }
});

test('G1.9 steady travel keeps full distance across sparse sampling intervals without artificial segments', () => {
  for (const dt of [4999, 5000, 5001, 6000, 9999]) for (const step of [20, 40, 70, 80]) {
    const points = Array.from({length: 11}, (_, i) => [dt * i, 44 + i * step / 111320, 5]);
    const r = gpsRun(points, 44.01);
    assert.ok(Math.abs(r.meters - step * 10) < step * 0.2, [dt, step, r.meters].join(' '));
    assert.equal(r.restored, r.meters);
    assert.equal(r.trail.length, 11);
    assert.deepEqual(r.saved, []);
  }
  const gap = gpsRun([START, [11000, 44.0004, 5], [17000, 44.0008, 5]], 44.01);
  assert.equal(gap.saved.length, 1);
  const weak = gpsRun([START, [4000, 44.0004, 180], [6000, 44.0004, 5], [12000, 44.0008, 5]], 44.01);
  assert.equal(weak.saved.length, 1);
});

test('G1.10 a stopped device earns nothing through the corroborated-leg bridge: aligned wander at reported speed zero prices zero', () => {
  const L12 = 12 / 111320; // 12 m of latitude: the staged displacement step
  const r = gpsRun([START, [6000, 44 + L12, 5, 0], [12000, 44 + 2 * L12, 5, 0]], 44.01);
  assert.equal(+r.meters.toFixed(2), 0, 'stationary drift through the bridge prices nothing, got ' + r.meters);
  assert.equal(r.restored, 0, 'the restored distance agrees: nothing was recorded');
});

test('G1.11 a redelivered measurement changes no recording decision: the guide duplicate, every index, degraded accuracy, a same-stamp conflict', () => {
  const mk = (n, dt, ft, acc = 5, spd = 6.67) => [dt, 44 + n / 111320, acc, spd, ft, -79];
  const control = [mk(0, 0, 0), mk(40, 6000, 6000), mk(80, 12000, 12000), mk(120, 18000, 18000)];
  const c = gpsRun(control, 44.01);
  assert.equal(+c.meters.toFixed(2), 120.34, 'the control prices the full sparse run');
  const same = (pts, label) => {
    const r = gpsRun(pts, 44.01);
    assert.equal(+r.meters.toFixed(2), +c.meters.toFixed(2), label + ': metres identical to the control');
    assert.equal(r.restored, r.meters, label + ': the reloaded counter agrees');
    assert.equal(r.trail.length, c.trail.length, label + ': trail points identical');
    assert.equal(r.saved.length, c.saved.length, label + ': segment boundaries identical');
  };
  same([mk(0, 0, 0), mk(40, 6000, 6000), mk(80, 12000, 12000), mk(80, 12050, 12000), mk(120, 18000, 18000)], 'the guide duplicate at 12 s, 50 ms late');
  for (let i = 0; i < control.length; i++) {
    const pts = control.slice();
    const src = control[i];
    pts.splice(i + 1, 0, [src[0] + 50, src[1], src[2], src[3], src[4], src[5]]);
    same(pts, 'a duplicate of point ' + i);
  }
  same([mk(0, 0, 0), mk(40, 6000, 6000), mk(80, 12000, 12000), mk(80, 12050, 12000), mk(80, 12100, 12000), mk(80, 12150, 12000), mk(120, 18000, 18000)], 'three redeliveries of the 12 s point');
  same([mk(0, 0, 0), mk(40, 6000, 6000), mk(80, 12000, 12000), mk(80, 12050, 12000, 180), mk(120, 18000, 18000)], 'the 12 s point redelivered with degraded accuracy');
  same([mk(0, 0, 0), mk(40, 6000, 6000), mk(40, 6050, 6000, 180), mk(80, 12000, 12000), mk(120, 18000, 18000)], 'the candidate redelivered with degraded accuracy');
  same([mk(0, 0, 0), mk(40, 6000, 6000), mk(80, 12000, 12000), mk(80, 18000, 12000), mk(120, 18000, 18000)], 'the duplicate delivered in the same batch as the next fix');
  const weakBase = [mk(0, 0, 0), mk(40, 6000, 6000), mk(40, 9000, 9000, 180), mk(80, 12000, 12000), mk(120, 18000, 18000)];
  const w0 = gpsRun(weakBase, 44.01);
  const w1 = gpsRun([mk(0, 0, 0), mk(40, 6000, 6000), mk(40, 9000, 9000, 180), mk(80, 12000, 12000), mk(80, 12050, 12000), mk(120, 18000, 18000)], 44.01);
  assert.equal(+w1.meters.toFixed(2), +w0.meters.toFixed(2), 'a duplicate after a genuine weak fix changes nothing either');
  assert.equal(w1.trail.length, w0.trail.length, 'weak-fix run: trail identical with the duplicate');
  assert.equal(w1.saved.length, w0.saved.length, 'weak-fix run: boundaries identical with the duplicate');
  const c30 = gpsRun([mk(0, 0, 0, 5, null), mk(30, 6000, 6000, 5, null), mk(60, 12000, 12000, 5, null)], 44.01);
  assert.equal(+c30.meters.toFixed(2), 60, 'the 30 m control prices both legs through the bridge');
  const conf = gpsRun([mk(0, 0, 0, 5, null), mk(30, 6000, 6000, 5, null), mk(0, 6050, 6000, 5, null), mk(60, 12000, 12000, 5, null)], 44.01);
  assert.equal(+conf.meters.toFixed(2), +c30.meters.toFixed(2), 'a conflicting fix at the candidate\'s own stamp cancels nothing');
  assert.equal(conf.trail.length, c30.trail.length, 'the conflict leaves the trail identical');
});

// Guide replay coordinates are north/east metres; reported speed is the previous leg's average.
const guidePt = (n, e) => [44 + n / 111320, -79 + e / 80300];
function guideRun(path, interval, withSpeed = true) {
  return gpsRun(path.map((p, i) => {
    const [lat, lng] = guidePt(p[0], p[1]);
    let spd = null;
    if (withSpeed && i > 0) spd = Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) / (interval / 1000);
    return [interval * i, lat, 5, spd, interval * i, lng];
  }), 44.01);
}
const GUIDE_TURN = [[0, 0], [40, 0], [40, 40], [40, 80], [40, 120]];
const GUIDE_BRAKE = [[0, 0], [40, 0], [65, 0], [80, 0], [95, 0]];
const GUIDE_STOP = [[0, 0], [40, 0], [40, 0], [40, 0]];
const GUIDE_REVERSE = [[0, 0], [40, 0], [0, 0], [40, 0], [0, 0], [40, 0], [0, 0], [40, 0], [0, 0], [40, 0], [0, 0]];

test('G1.12 a change in motion is not a loss of signal: the guide turn, brake and stop record at 5,001 ms what they record at 5,000 ms', () => {
  for (const [path, nominal, label] of [[GUIDE_TURN, 160, 'turn'], [GUIDE_BRAKE, 95, 'brake']]) {
    const base = guideRun(path, 5000);
    assert.ok(Math.abs(base.meters - nominal) <= nominal * 0.05, label + ' at 5,000 ms inside 5% of nominal: ' + base.meters);
    for (const dt of [5001, 6000]) {
      const r = guideRun(path, dt);
      assert.ok(Math.abs(r.meters - base.meters) <= 2, label + ' at ' + dt + ' ms within 2 m of its 5,000 ms value: ' + r.meters + ' vs ' + base.meters);
      assert.deepEqual(r.saved, [], label + ' at ' + dt + ' ms: no artificial segment boundary');
      assert.equal(r.trail.length, base.trail.length, label + ' at ' + dt + ' ms: every point recorded');
    }
  }
  const stopBase = guideRun(GUIDE_STOP, 5000);
  for (const dt of [5001, 6000]) {
    const r = guideRun(GUIDE_STOP, dt);
    assert.ok(Math.abs(r.meters - stopBase.meters) <= 2, 'stop at ' + dt + ' ms within 2 m of its 5,000 ms value: ' + r.meters + ' vs ' + stopBase.meters);
    assert.deepEqual(r.saved, [], 'stop at ' + dt + ' ms: no artificial segment boundary');
  }
  const longer = guideRun([[0, 0], [40, 0], [40, 0], [40, 0], [40, 0], [40, 0]], 5001);
  assert.equal(+longer.meters.toFixed(2), +guideRun(GUIDE_STOP, 5001).meters.toFixed(2), 'later stationary repeats add nothing');
});

test('G1.13 credible reversals price both legs past the half-gap line; an impossible return still cancels, and a weak fix still costs its passes', () => {
  const base = guideRun(GUIDE_REVERSE, 5000);
  assert.ok(Math.abs(base.meters - 400) <= 40, 'ten 40 m passes stay within 10% of surveyed distance: ' + base.meters);
  for (const dt of [5001, 6000]) {
    const r = guideRun(GUIDE_REVERSE, dt);
    assert.ok(Math.abs(r.meters - base.meters) <= 2, 'reversals at ' + dt + ' ms within 2 m of the 5,000 ms value: ' + r.meters);
    assert.deepEqual(r.saved, [], 'reversals at ' + dt + ' ms: no artificial segment boundary');
  }
  const imp = gpsRun([START, [5001, 44 + 40 / 111320, 5, 8], [6001, 44, 5, 8]], 44.01); // 40 m out, back 1 s later: no leg can be that fast
  assert.equal(+imp.meters.toFixed(2), 0, 'an impossible return still cancels the excursion');
  const home = gpsRun([START, [5001, 44 + 40 / 111320, 5, 8], [10002, 44, 5, 0]], 44.01); // out at pace, back at pace, already stopped on arrival
  const homeBase = gpsRun([START, [5000, 44 + 40 / 111320, 5, 8], [10000, 44, 5, 0]], 44.01);
  assert.equal(+home.meters.toFixed(2), +homeBase.meters.toFixed(2), 'the stopped-arrival pass prices its out leg exactly as at 5,000 ms cadence: ' + home.meters);
  assert.deepEqual(home.saved, [], 'the stopped-arrival pass opens no boundary');
  const weak = gpsRun(GUIDE_REVERSE.map((p, i) => {
    const [lat, lng] = guidePt(p[0], p[1]);
    return [5001 * i, lat, i === 2 ? 180 : 5, i === 0 ? null : 40 / 5.001, 5001 * i, lng];
  }), 44.01);
  assert.ok(weak.meters > 100 && weak.meters < base.meters - 60, 'the weak fix costs its own passes and no more: travel resumes, got ' + weak.meters);
});

test('G1.14 the sparse family beyond the guide stagings: acceleration, an S-curve, missing speed, a weak fix mid-turn, and the true-gap boundary', () => {
  const accel = [[0, 0], [15, 0], [40, 0], [80, 0], [120, 0]];
  const ab = guideRun(accel, 5000);
  assert.ok(Math.abs(guideRun(accel, 5001).meters - ab.meters) <= 2, 'acceleration from rest: 5,001 ms matches 5,000 ms');
  const scurve = [[0, 0], [40, 0], [75, 10], [105, 25], [130, 45]];
  const sb = guideRun(scurve, 5000);
  assert.ok(Math.abs(sb.meters - 141.96) <= 141.96 * 0.05, 'the S-curve at 5,000 ms inside 5% of nominal: ' + sb.meters);
  assert.ok(Math.abs(guideRun(scurve, 5001).meters - sb.meters) <= 2, 'the S-curve: 5,001 ms matches 5,000 ms');
  const nsb = guideRun(GUIDE_TURN, 5000, false);
  assert.ok(Math.abs(guideRun(GUIDE_TURN, 5001, false).meters - nsb.meters) <= 2, 'the turn with no reported speed: positions and time decide, 5,001 ms matches');
  const nss = guideRun(GUIDE_STOP, 5000, false);
  assert.ok(Math.abs(guideRun(GUIDE_STOP, 5001, false).meters - nss.meters) <= 2, 'the stop with no reported speed: 5,001 ms matches 5,000 ms');
  const weakTurn = gpsRun([
    [0, 44, 5, null, 0, -79],
    [5001, ...(() => { const [lat, lng] = guidePt(40, 0); return [lat, 180, 8, 5001, lng]; })()],
    [10002, ...(() => { const [lat, lng] = guidePt(40, 40); return [lat, 5, 8, 10002, lng]; })()],
    [15003, ...(() => { const [lat, lng] = guidePt(40, 80); return [lat, 5, 8, 15003, lng]; })()],
    [20004, ...(() => { const [lat, lng] = guidePt(40, 120); return [lat, 5, 8, 20004, lng]; })()],
  ], 44.01);
  assert.equal(+weakTurn.meters.toFixed(2), 35.69, 'floor pin: a weak fix mid-turn stays a reacquisition - nothing prices across it, travel resumes after the boundary');
  assert.equal(weakTurn.saved.length, 1, 'the weak mid-turn confirmation is a saved boundary, as before');
  const atGap = guideRun(GUIDE_TURN, 10000);
  assert.equal(+atGap.meters.toFixed(2), 71.38, 'boundary pin: at the true gap the turn is a reacquisition - the pre-gap leg stays unpriced');
  assert.equal(atGap.saved.length, 2, 'boundary pin: the at-gap turn keeps its two boundaries');
  assert.equal(+guideRun(GUIDE_TURN, 10001).meters.toFixed(2), 0, 'boundary pin: past the true gap the first leg stays unproven');
});

test('G1.15 a failed segment save leaves the candidate pending and the anchor unmoved; the retry lands the boundary exactly once', () => {
  const dLat = 44.0006, step = 0.00004; // the G1.2 genuine-relocation shape: the jump never prices, post-move travel does
  const pts = [START, [12000, dLat, 5], [13500, dLat, 5], [14500, dLat + step, 5], [15500, dLat + step, 5]];
  const control = gpsRun(pts, dLat + 0.001, 0);
  assert.ok(control.meters > 3.5 && control.meters < 6, 'the control prices only the post-move travel: ' + control.meters);
  assert.equal(control.saved.length, 1, 'the control lands exactly one boundary');
  const stalled = gpsRun(pts.slice(0, 3), dLat + 0.001, 1);
  assert.equal(+stalled.meters.toFixed(2), 0, 'while the save fails, nothing prices and the anchor does not advance');
  assert.equal(stalled.trail.length, 1, 'while the save fails, only the anchor point stands');
  assert.equal(stalled.saved.length, 0, 'the failed save publishes no boundary');
  const retried = gpsRun(pts, dLat + 0.001, 1);
  assert.ok(retried.meters > 3.5 && retried.meters < 6, 'the retry prices the same post-move travel, in the control band: ' + retried.meters);
  assert.ok(Math.abs(retried.meters - control.meters) <= 1, 'the retry stays within a metre of the control (the failed attempt consumed one filter feed at the candidate position): ' + retried.meters + ' vs ' + control.meters);
  assert.equal(retried.saved.length, 1, 'the boundary lands exactly once across the failure and the retry');
  assert.equal(retried.trail.length, control.trail.length - 1, 'the confirming fix\'s own point is the only one the failed attempt consumes - it stood at the candidate, so no travel is lost or doubled');
});

test('G1.16 a stopped device earns nothing through the corner either: wander settling beside its own candidate prices zero', () => {
  const L12 = 12 / 111320, L14 = 14 / 111320;
  const r = gpsRun([START, [6000, 44 + L12, 5, 0], [12000, 44 + L14, 5, 0]], 44.01); // the second reading agrees with the candidate's position - but both report the device stopped
  assert.equal(+r.meters.toFixed(2), 0, 'agreement between two stopped readings confirms nothing, got ' + r.meters);
  assert.equal(r.restored, 0, 'the restored distance agrees: nothing was recorded');
  assert.equal(r.saved.length, 1, 'the candidate still opens its own segment: the corner never fired');
});

test('R1.36 both retired user route generations stay fenced after double recreation', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const a = makeRoutesWorld(shared), b = makeRoutesWorld(shared);
  for (const gen of ['first', 'second']) {
    const row = { ...structuredClone(OLD_PACK), gen };
    shared.routes.push(row);
    shared.db.set(row.id, structuredClone(row));
    if (gen === 'first') await a.load(row.id);
    await b.remove(row.id);
    assert.equal(shared.db.has(row.id), false);
    assert.equal(a.stale(), true);
  }
  a.flushCov();
  assert.equal(shared.slots.has(a.LS.cov), false);
});

test('G1.17 a return after a genuine gap confirms nothing: the stale candidate is replaced, not routed to a boundary', () => {
  const out = 44 + 40 / 111320;
  const r = gpsRun([START, [6000, out, 5, null], [30000, 44, 5, null]], out); // 40 m out at 6 s, home at 30 s: the candidate is 24 s old
  assert.equal(+r.meters.toFixed(2), 0, 'a return a genuine gap after the excursion prices nothing, got ' + r.meters);
  assert.ok(r.trail.every(p => Math.abs(p[0] - 44) < 0.0001), 'no trail point stands at the excursion: the return fix records at the anchor only');
  assert.equal(side(r), false, 'no coverage is credited at the excursion');
});

test('G1.18 an excursion reported as stopped still cancels on return: stopped evidence routes nowhere', () => {
  const out = 44 + 40 / 111320;
  const r = gpsRun([START, [6000, out, 5, 0], [12000, 44, 5, 0]], out); // out and back at 6 s intervals, every fix reporting speed zero
  assert.equal(+r.meters.toFixed(2), 0, 'a stopped excursion prices nothing, got ' + r.meters);
  assert.equal(r.trail.length, 1, 'the excursion point never enters the trail');
  assert.equal(side(r), false, 'no coverage is credited at the excursion');
});

// Stop-then-resume shapes carry explicit stamps: the pause is the variable under test.
function resumeRun(fixes) {
  return gpsRun(fixes.map(([dt, n, e, spd = 6.67]) => {
    const [lat, lng] = guidePt(n, e);
    return [dt, lat, 5, spd, dt, lng];
  }), 44.01);
}

test('G1.19 a pause at a confirmed point does not strand the onward leg: the re-check staging, a short pause, a long dwell, no reported speed', () => {
  const s0 = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [18000, 80, 0]]);
  assert.ok(s0.meters >= 70 && s0.meters <= 82, 'the stop-then-resume shape prices both legs (the 75.47 class): ' + s0.meters);
  assert.deepEqual(s0.saved, [], 'no artificial segment boundary');
  assert.equal(s0.trail.length, 4, 'every fix recorded: the onward leg is not left pending');
  const short = resumeRun([[0, 0, 0], [6000, 40, 0], [8000, 40, 0], [14000, 80, 0]]);
  assert.ok(short.meters >= 70 && short.meters <= 82, 'a 2 s pause prices both legs: ' + short.meters);
  assert.equal(short.trail.length, 4, 'the short-pause onward leg records');
  const dwell = resumeRun([[0, 0, 0], [6000, 40, 0], [15999, 40, 0], [21999, 80, 0]]);
  assert.ok(dwell.meters >= 70 && dwell.meters <= 82, 'a 9,999 ms dwell prices both legs: ' + dwell.meters);
  assert.equal(dwell.trail.length, 4, 'the long-dwell onward leg records');
  const ns = resumeRun([[0, 0, 0, null], [6000, 40, 0, null], [12000, 40, 0, null], [18000, 80, 0, null]]);
  assert.ok(ns.meters >= 70 && ns.meters <= 82, 'with no reported speed the shape prices both legs: ' + ns.meters);
  assert.equal(ns.trail.length, 4, 'the speed-less onward leg records');
});

test('G1.20 the pause family around the confirmed point: repeated dwell fixes, a corner resume, a reversal resume, stopping for good, a slow resume', () => {
  const dwell = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [18000, 40, 0], [24000, 80, 0]]);
  assert.ok(dwell.meters >= 70 && dwell.meters <= 82, 'repeated dwell fixes at the point do not strand the onward leg: ' + dwell.meters);
  assert.equal(dwell.trail.length, 5, 'the dwell fixes and the onward leg all record');
  const corner = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [18000, 40, 40]]);
  assert.ok(corner.meters < 50, 'the turn leg alone is still a candidate: one displaced fix is unproven, got ' + corner.meters);
  const cornerFull = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [18000, 40, 40], [24000, 40, 80]]);
  assert.ok(cornerFull.meters >= 112, 'the turn leg prices in full on its own confirmation: ' + cornerFull.meters);
  assert.deepEqual(cornerFull.saved, [], 'the corner resume opens no boundary');
  const back = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [18000, 0, 0]]);
  assert.ok(back.meters < 50, 'the return leg alone is still a candidate: ' + back.meters);
  const backFull = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [18000, 0, 0], [24000, 0, 0]]);
  assert.ok(backFull.meters >= 84 && backFull.meters <= 96, 'the return leg prices through its confirmation and the confirmed leg stands: ' + backFull.meters);
  const stopped = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [18000, 40, 0], [24000, 40, 0]]);
  assert.ok(stopped.meters < 52, 'stopping for good adds no leg-scale credit: ' + stopped.meters);
  assert.ok(stopped.trail.every(p => p[0] <= 44 + 40 / 111320 + 0.0001), 'no trail point stands past the confirmed point');
  const slow = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [21999, 80, 0]]);
  assert.ok(slow.meters < 50, 'a resume leg 9,999 ms after the confirm takes the candidate route: ' + slow.meters);
  const slowFull = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [21999, 80, 0], [27999, 120, 0]]);
  assert.ok(slowFull.meters >= 112, 'its continuation prices it through the onward arm: ' + slowFull.meters);
  assert.deepEqual(slowFull.saved, [], 'the slow resume opens no boundary');
});

test('G1.21 a stopped reading past a confirmed point routes nowhere: the wander excursion cancels and the anchor stands', () => {
  const r = resumeRun([[0, 0, 0], [6000, 40, 0], [12000, 40, 0], [18000, 80, 0, 0], [24000, 40, 0]]);
  assert.ok(r.meters >= 40 && r.meters <= 50, 'only the confirmed leg prices: ' + r.meters);
  assert.ok(r.trail.every(p => p[0] <= 44 + 40 / 111320 + 0.0001), 'no trail point stands at the stopped excursion');
  assert.equal(r.trail.length, 4, 'the fix back at the point records at the anchor: the excursion never moved it');
});

// ================= Deletion pending fence (guide Commit 3) =================
const DELPEND_KEY = 'snowroute.v2.delpend.north';
const TOMB_KEY = 'snowroute.v2.instomb.north';
const retiredK = gen => 'snowroute.v2.retired.' + JSON.stringify(['north', gen]);

test('R1.37 a failed tombstone write no longer unfences the deleted instance: the pending record fences the stale session until reconciliation finishes the retirement', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared), C = makeRoutesWorld(shared);
  const pack = { ...structuredClone(OLD_PACK), gen: 'gD' };
  shared.db.set('north', structuredClone(pack));
  shared.routes.push(structuredClone(pack));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  shared.slots.set(rk.trail, JSON.stringify([[43, -79, 1200]]));
  for (const k of ['done', 'times', 'sides', 'via', 'cov']) shared.slots.set(rk[k], '{}');
  await A.load('north');
  assert.equal(A.getActive().gen, 'gD');
  A.setSessionNotes({ 'Main St': [] });
  A.captureSlotBase();
  A.hook.covSer = '{"stale":1}';
  B.hook.failKeys = new Set([TOMB_KEY]); // only the tombstone write fails
  await B.remove('north');
  assert.equal(shared.db.has('north'), false, 'the definition is deleted');
  assert.equal(shared.slots.get(rk.trail) ?? null, null, 'the delete wiped the trail slot');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'the tombstone never landed');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands as the fence');
  assert.equal(A.stale(), true, 'the pending record fences the stale session');
  const rn = A.setNote('Main St', 'stale edit');
  assert.equal(rn.ok, false, 'the stale session\'s note edit is refused, not landed');
  assert.equal(shared.slots.get(rk.notes) ?? null, null, 'the refused edit does not recreate the wiped notes slot');
  const ra = A.saveAll();
  assert.equal(ra.ok, false, 'the stale session\'s save is refused');
  A.flushCov();
  assert.equal(shared.slots.get(rk.cov) ?? null, null, 'the stale flush repopulates nothing');
  assert.equal(shared.slots.get(rk.trail) ?? null, null, 'the trail slot stays wiped');
  A.finish();
  assert.ok(A.banners.some(b => b[0] === 'Finish stopped'), 'the finish doorway is fenced too');
  // storage heals; the next launch finishes the retirement and retires the pending record
  B.hook.failKeys = null;
  await C.init();
  assert.equal(shared.slots.get(TOMB_KEY), 'gD', 'reconciliation writes the retired marker');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'reconciliation retires the pending record');
  assert.equal(A.stale(), true, 'the finished retirement still fences the stale session');
});

test('R1.38 a deletion whose preparation cannot be verified never proceeds: the route stands intact and a retry succeeds', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  const pack = { ...structuredClone(OLD_PACK), gen: 'gD' };
  shared.db.set('north', structuredClone(pack));
  shared.routes.push(structuredClone(pack));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  shared.slots.set(rk.trail, JSON.stringify([[43, -79, 1200]]));
  await A.load('north');
  A.setSessionNotes({ 'Main St': [] });
  A.captureSlotBase();
  B.hook.failKeys = new Set([DELPEND_KEY]); // the pending record cannot be written
  await B.remove('north');
  assert.ok(B.banners.some(b => b[0] === 'Route not deleted'), 'the failure is reported, not hidden');
  assert.equal(shared.db.has('north'), true, 'the definition survives');
  assert.equal(shared.slots.get(rk.trail), JSON.stringify([[43, -79, 1200]]), 'no key was wiped');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'no fence stands against a live route');
  assert.equal(A.stale(), false, 'the live session is not fenced');
  const ra = A.saveAll();
  assert.equal(ra.ok, true, 'the route stays fully writable');
  B.hook.failKeys = null;
  await B.remove('north'); // the retry succeeds whole
  assert.equal(shared.db.has('north'), false, 'the retry deletes');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'a clean delete leaves no pending record');
  assert.equal(A.stale(), true, 'the completed delete fences the stale session');
});

test('R1.39 an interrupted deletion reconciles around a replacement: the old generation retires, the new one keeps its data and stays writable', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const C = makeRoutesWorld(shared); // created before any route stands: its shipped set is captured at eval
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  const A = makeRoutesWorld(shared);
  await A.load('north');
  assert.equal(A.getActive().gen, 'first');
  // the crash state: the first generation's definition is gone, its deletion pending, a replacement standing
  shared.db.delete('north');
  shared.routes.splice(shared.routes.findIndex(p => p.id === 'north'), 1); // a fresh launch rebuilds its picker from the store: the gone definition has no row
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-crash', at: 1 }));
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(second));
  shared.routes.push(structuredClone(second));
  const replNotes = JSON.stringify({ 'Main St': [{ k: 'note', at: '2026-12-30T00:00:00.000Z', text: 'replacement note' }] });
  shared.slots.set(rk.notes, replNotes);
  await C.init(); // the next launch reconciles before anything loads
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record is retired');
  assert.equal(shared.slots.get(TOMB_KEY), 'first', 'the old generation is durably retired');
  assert.equal(shared.db.get('north').gen, 'second', 'the replacement definition is untouched');
  assert.equal(shared.slots.get(rk.notes), replNotes, 'the replacement data is untouched: no id-wide cleanup ran');
  assert.equal(A.stale(), true, 'the retired generation\'s session stays fenced');
  const D = makeRoutesWorld(shared);
  await D.load('north');
  for (let i = 0; i < 50 && (!D.getActive() || D.getActive().gen !== 'second'); i++) await new Promise(r => setImmediate(r));
  assert.equal(D.getActive().gen, 'second', 'the replacement loads');
  assert.equal(D.stale(), false, 'the pending fence named the old generation only');
  D.setSessionNotes(JSON.parse(replNotes));
  D.captureSlotBase();
  const rd = D.saveAll();
  assert.equal(rd.ok, true, 'the replacement is fully writable');
});

test('R1.40 a generation-less route fences through the pending record exactly as a generated one', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared), C = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK)); // no gen: a pre-generation route
  shared.routes.push(structuredClone(OLD_PACK));
  shared.slots.set(rk.trail, JSON.stringify([[43, -79, 1200]]));
  await A.load('north');
  A.hook.covSer = '{"stale":1}';
  B.hook.failKeys = new Set([TOMB_KEY]); // the 'legacy' tombstone write fails
  await B.remove('north');
  assert.equal(shared.db.has('north'), false, 'the definition is deleted');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands');
  assert.equal(JSON.parse(shared.slots.get(DELPEND_KEY)).gen, '', 'the pending record names the legacy class');
  assert.equal(A.stale(), true, 'the generation-less session is fenced');
  A.flushCov();
  assert.equal(shared.slots.get(rk.cov) ?? null, null, 'the stale flush repopulates nothing');
  assert.equal(shared.slots.get(rk.trail) ?? null, null, 'the trail slot stays wiped');
  B.hook.failKeys = null;
  await C.init();
  assert.equal(shared.slots.get(TOMB_KEY), 'legacy', 'reconciliation retires the legacy marker');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record is retired');
  assert.equal(A.stale(), true, 'the finished retirement still fences the session');
});

test('R1.41 marker rotation under failure: a failed record write fences through the pending record; a failed tombstone write defers the rotation to the next launch', async () => {
  const rk = makeRoutesWorld().LS;
  const setup = async () => {
    const shared = { db: new Map(), slots: new Map(), routes: [] };
    const B = makeRoutesWorld(shared); // created before any route stands: its shipped set is captured at eval
    const first = { ...structuredClone(OLD_PACK), gen: 'first' };
    shared.db.set('north', structuredClone(first));
    shared.routes.push(structuredClone(first));
    await B.remove('north');
    assert.equal(shared.slots.get(TOMB_KEY), 'first', 'the first retirement stands');
    const second = { ...structuredClone(OLD_PACK), gen: 'second' };
    shared.db.set('north', structuredClone(second));
    shared.routes.push(structuredClone(second));
    const A = makeRoutesWorld(shared);
    await A.load('north');
    assert.equal(A.getActive().gen, 'second');
    A.setSessionNotes({ 'Main St': [] });
    A.captureSlotBase();
    A.hook.covSer = '{"stale":1}';
    return { shared, A, B };
  };
  { // the retired-record write fails: archive and fallback are one write now, so the pending record is the fence
    const { shared, A, B } = await setup();
    B.hook.failKeys = new Set([RETSET_KEY]);
    await B.remove('north');
    assert.equal(shared.db.has('north'), false, 'the definition is deleted');
    assert.equal(shared.slots.get(TOMB_KEY), 'first', 'the standing marker still names the first generation');
    assert.equal(shared.slots.has(RETSET_KEY), false, 'the archive never landed');
    assert.equal(shared.slots.has('snowroute.v2.retarm.' + JSON.stringify(['north', 'first'])), false, 'a failed note leaves no durable arm behind either');
    assert.equal(shared.slots.has('snowroute.v2.retarm.' + JSON.stringify(['north', 'second'])), false);
    assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record is retained as the fence');
    assert.equal(A.stale(), true, 'the pending record fences the second generation\'s session');
    const ra = A.saveAll();
    assert.equal(ra.ok, false, 'the stale session\'s save is refused');
    A.flushCov();
    assert.equal(shared.slots.get(rk.cov) ?? null, null, 'the stale flush repopulates nothing');
    B.hook.failKeys = null;
    const C = makeRoutesWorld(shared);
    await C.init();
    assert.equal(shared.slots.get(TOMB_KEY), 'second', 'reconciliation completes the rotation');
    assert.deepEqual(retsetGens(shared.slots), ['first'], 'the prior generation is archived into the record on completion');
    assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record is retired');
    assert.equal(A.stale(), true, 'the completed rotation still fences the session');
  }
  { // the tombstone write fails alone: the archive lands in the record, the rotation defers to the next launch
    const { shared, A, B } = await setup();
    B.hook.failKeys = new Set([TOMB_KEY]);
    await B.remove('north');
    assert.equal(shared.db.has('north'), false, 'the definition is deleted');
    assert.deepEqual(retsetGens(shared.slots), ['first'], 'the archive lands in the record');
    assert.equal(shared.slots.get(TOMB_KEY), 'first', 'the tombstone could not rotate');
    assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record is retained: the marker cannot be verified');
    assert.equal(A.stale(), true, 'the pending record fences the session');
    B.hook.failKeys = null;
    const C = makeRoutesWorld(shared);
    await C.init();
    assert.equal(shared.slots.get(TOMB_KEY), 'second', 'the next launch completes the rotation');
    assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record is retired');
    assert.equal(A.stale(), true, 'the completed rotation still fences the session');
  }
});

test('R1.42 an interrupted deletion fences before any launch and reconciles idempotently across two restarts', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const pack = { ...structuredClone(OLD_PACK), gen: 'gD' };
  shared.db.set('north', structuredClone(pack));
  shared.routes.push(structuredClone(pack));
  shared.slots.set(rk.trail, JSON.stringify([[43, -79, 1200]]));
  const A = makeRoutesWorld(shared);
  await A.load('north');
  assert.equal(A.getActive().gen, 'gD');
  A.setSessionNotes({ 'Main St': [] });
  A.captureSlotBase();
  // the crash state: definition and row gone, the wipe half done, no tombstone anywhere
  shared.db.delete('north');
  shared.routes.splice(shared.routes.findIndex(p => p.id === 'north'), 1);
  shared.slots.delete(rk.trail);
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [{ k: 'note', at: '2026-12-30T00:00:00.000Z', text: 'residue' }] }));
  shared.slots.set(rk.cov, '{"residue":1}');
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'gD', op: 'op-crash', at: 1 }));
  assert.equal(A.stale(), true, 'the pending record fences the crashed deletion\'s session at once');
  const ra = A.saveAll();
  assert.equal(ra.ok, false, 'the crashed deletion\'s session cannot save');
  const C = makeRoutesWorld(shared);
  await C.init(); // the first restart finishes the retirement
  assert.equal(shared.slots.get(TOMB_KEY), 'gD', 'the retirement is finished');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record is retired');
  assert.equal(shared.slots.get(rk.notes) ?? null, null, 'the residue notes are cleaned');
  assert.equal(shared.slots.get(rk.cov) ?? null, null, 'the residue coverage is cleaned');
  assert.equal(A.stale(), true, 'the finished retirement fences the session');
  const snap1 = JSON.stringify([...shared.slots.entries()].sort());
  const D = makeRoutesWorld(shared);
  await D.init(); // the second restart changes nothing
  assert.equal(JSON.stringify([...shared.slots.entries()].sort()), snap1, 'repeated recovery converges to the same state');
});


test('R1.44 reconciliation rechecks ownership on a last-word read before wiping', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const C = makeRoutesWorld(shared); // created before any route stands: its shipped set is captured at eval
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  const A = makeRoutesWorld(shared);
  await A.load('north');
  assert.equal(A.getActive().gen, 'first');
  // the crash state: definition and row gone, no tombstone, a pending record standing
  shared.db.delete('north');
  shared.routes.splice(shared.routes.findIndex(p => p.id === 'north'), 1);
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-crash', at: 1 }));
  const replNotes = JSON.stringify({ 'Main St': [{ k: 'note', at: '2026-12-30T00:00:00.000Z', text: 'replacement note' }] });
  C.hook.onGetAll = () => { // the replacement lands during the recovery's ownership read, after its snapshot
    const second = { ...structuredClone(NEW_PACK), gen: 'second' };
    shared.db.set('north', structuredClone(second));
    shared.routes.push(structuredClone(second));
    shared.slots.set(rk.notes, replNotes);
    shared.slots.set('snowroute.v2.instreg.north', 'second');
  };
  await C.init();
  assert.equal(shared.db.get('north').gen, 'second', 'the replacement definition stands');
  assert.equal(shared.slots.get(rk.notes), replNotes, 'the replacement data survives the recovery');
  assert.equal(shared.slots.get('snowroute.v2.instreg.north'), 'second', 'the replacement registration survives');
  assert.equal(shared.slots.get(TOMB_KEY), 'first', 'the pending generation is retired');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record is cleared');
  assert.equal(A.stale(), true, 'the retired generation stays fenced');
});

test('R1.45 a new deletion preserves an unresolved earlier fence before overwriting the record', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared), C = makeRoutesWorld(shared);
  const pack = { ...structuredClone(OLD_PACK), gen: 'gD' };
  shared.db.set('north', structuredClone(pack));
  shared.routes.push(structuredClone(pack));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A.load('north');
  A.setSessionNotes({ 'Main St': [] });
  A.captureSlotBase();
  B.hook.failKeys = new Set([TOMB_KEY]); // the first deletion's tombstone write fails
  await B.remove('north');
  B.hook.failKeys = null;
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no tombstone landed for the first deletion');
  assert.equal(JSON.parse(shared.slots.get(DELPEND_KEY)).gen, 'gD', 'the pending record fences the first generation');
  assert.equal(A.stale(), true, 'the first session is fenced');
  // the id is recreated and the replacement deleted cleanly
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(second));
  shared.routes.push(structuredClone(second));
  const L = makeRoutesWorld(shared);
  await L.load('north');
  assert.equal(L.getActive().gen, 'second');
  await C.remove('north');
  assert.equal(shared.slots.get(TOMB_KEY), 'second', 'the replacement deletion completes');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'no pending record remains');
  assert.equal(A.stale(), true, 'the first session stays fenced after the replacement deletion');
  // and when the earlier fence cannot be preserved, the new deletion does not proceed
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const A2 = makeRoutesWorld(shared2), B2 = makeRoutesWorld(shared2), C2 = makeRoutesWorld(shared2);
  shared2.db.set('north', structuredClone(pack));
  shared2.routes.push(structuredClone(pack));
  shared2.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A2.load('north');
  A2.setSessionNotes({ 'Main St': [] });
  A2.captureSlotBase();
  B2.hook.failKeys = new Set([TOMB_KEY]);
  await B2.remove('north');
  B2.hook.failKeys = null;
  const second2 = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared2.db.set('north', structuredClone(second2));
  shared2.routes.push(structuredClone(second2));
  const L2 = makeRoutesWorld(shared2);
  await L2.load('north');
  C2.hook.failKeys = new Set([RETSET_KEY]); // the preserve write fails
  await C2.remove('north');
  C2.hook.failKeys = null;
  assert.equal(shared2.db.has('north'), true, 'the replacement stands when its deletion cannot preserve the fence');
  assert.equal(JSON.parse(shared2.slots.get(DELPEND_KEY)).gen, 'gD', 'the earlier pending record still stands');
  assert.equal(A2.stale(), true, 'the first session stays fenced');
  assert.equal(L2.stale(), false, 'the replacement session was never fenced');
});
test('R1.46 reconciliation clears the pending record beside a replacement only against a verified retirement', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const C = makeRoutesWorld(shared); // created before any route stands: its shipped set is captured at eval
  const D = makeRoutesWorld(shared); // likewise: the replacement's deleting world must judge it a user route, not a shipped one
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  const A = makeRoutesWorld(shared);
  await A.load('north');
  // the crash state: the first generation's definition is gone, its deletion pending, a replacement standing
  shared.db.delete('north');
  shared.routes.splice(shared.routes.findIndex(p => p.id === 'north'), 1);
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-crash', at: 1 }));
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(second));
  shared.routes.push(structuredClone(second));
  C.hook.failKeys = new Set([TOMB_KEY]); // the recovery's retirement write fails
  await C.init();
  C.hook.failKeys = null;
  assert.equal(shared.slots.has(TOMB_KEY), false, 'the retirement never landed');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stays as the fence');
  assert.equal(A.stale(), true, 'the first session stays fenced');
  // the replacement is then deleted cleanly; the first session must stay fenced
  await D.remove('north');
  assert.equal(shared.db.has('north'), false, 'the replacement definition is deleted from the store');
  assert.equal(shared.slots.get(TOMB_KEY), 'second', 'the replacement deletion completes');
  assert.equal(A.stale(), true, 'the first session stays fenced after the replacement deletion');
});

test('R1.47 reconciliation never clears a live operation\'s fence; an old record beside its survivor clears', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const B = makeRoutesWorld(shared); // the reconciling launch
  const A = makeRoutesWorld(shared); // the session that owns the route
  const E = makeRoutesWorld(shared); // the deleting tab, created before any route stands: its shipped set stays empty
  const pack = { ...structuredClone(OLD_PACK), gen: 'gD' };
  B.hook.onGetAll1 = () => { // the operation begins while the other launch is still reading: definition and fresh record land together
    shared.db.set('north', structuredClone(pack));
    shared.routes.push(structuredClone(pack));
    shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'gD', op: 'op-live', at: Date.now() }));
  };
  await B.init();
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the fence of a live operation is never cleared by another launch');
  // the operation completes with its tombstone write failing: the fence must stand at the end
  shared.routes.push(structuredClone(shared.db.get('north'))); // the deleting tab's picker holds the stored pack, as its own launch read it
  await A.load('north');
  A.setSessionNotes({ 'Main St': [] });
  A.captureSlotBase();
  E.hook.failKeys = new Set([TOMB_KEY]);
  await E.remove('north');
  E.hook.failKeys = null;
  assert.equal(shared.db.has('north'), false, 'the deletion completes');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands as the fence');
  assert.equal(A.stale(), true, 'the deleted session stays fenced');
  // an old record beside its exact survivor is an interrupted operation's remains: it clears
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const C2 = makeRoutesWorld(shared2); // constructed before the route stands in the picker: its shipped set stays empty, so the user-route branch runs
  const pack2 = { ...structuredClone(OLD_PACK), gen: 'gE' };
  shared2.db.set('north', structuredClone(pack2));
  shared2.routes.push(structuredClone(pack2));
  shared2.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'gE', op: 'op-old', at: 1 }));
  await C2.init();
  assert.equal(shared2.slots.has(DELPEND_KEY), false, 'the old record clears beside its survivor');
  const D2 = makeRoutesWorld(shared2);
  await D2.load('north');
  assert.equal(D2.stale(), false, 'the survivor session is not fenced');
  D2.setSessionNotes({ 'Main St': [] });
  D2.captureSlotBase();
  assert.equal(D2.saveAll().ok, true, 'the survivor route stays writable');
});
test('R1.48 a replacement landing after the verified removal retires the deleted generation before the fence clears', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), E = makeRoutesWorld(shared), D = makeRoutesWorld(shared);
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A.load('north');
  A.setSessionNotes({ 'Main St': [] });
  A.captureSlotBase();
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  E.hook.onStoreDelete = () => { E.hook.arrival = () => {
    shared.db.set('north', structuredClone(second));
    shared.routes.splice(0, shared.routes.length, structuredClone(second));
    shared.slots.set('snowroute.v2.instreg.north', 'second');
  }; };
  await E.remove('north');
  assert.equal(shared.db.get('north').gen, 'second', 'the replacement definition survives');
  assert.equal(shared.slots.get(TOMB_KEY), 'first', 'the deleted generation is retired');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record clears against the verified retirement');
  assert.equal(A.stale(), true, 'the deleted session stays fenced');
  // the replacement is then deleted cleanly; the first session must stay fenced
  await D.remove('north');
  assert.equal(shared.slots.get(TOMB_KEY), 'second', 'the replacement deletion completes');
  assert.equal(A.stale(), true, 'the first session stays fenced after the replacement deletion');
  // and when the retirement write itself fails on that path, the record stays as the fence
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const A2 = makeRoutesWorld(shared2), E2 = makeRoutesWorld(shared2), C2 = makeRoutesWorld(shared2);
  shared2.db.set('north', structuredClone(first));
  shared2.routes.push(structuredClone(first));
  shared2.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A2.load('north');
  A2.setSessionNotes({ 'Main St': [] });
  A2.captureSlotBase();
  E2.hook.onStoreDelete = () => { E2.hook.arrival = () => {
    shared2.db.set('north', structuredClone(second));
    shared2.routes.splice(0, shared2.routes.length, structuredClone(second));
    shared2.slots.set('snowroute.v2.instreg.north', 'second');
  }; };
  E2.hook.failKeys = new Set([TOMB_KEY]);
  await E2.remove('north');
  E2.hook.failKeys = null;
  assert.equal(shared2.slots.has(DELPEND_KEY), true, 'the pending record stays when the retirement never landed');
  assert.equal(A2.stale(), true, 'the first session stays fenced');
  await C2.init();
  assert.equal(shared2.slots.get(TOMB_KEY), 'first', 'the next launch retires the deleted generation');
  assert.equal(shared2.slots.has(DELPEND_KEY), false, 'the next launch clears the record against the retirement');
});
test('R1.49 a pending record naming a surviving generation is never retired by another deletion', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), E = makeRoutesWorld(shared), C = makeRoutesWorld(shared);
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  // the survivor: generation 'second' is stored and live; its own deletion was interrupted after writing its record
  shared.db.set('north', structuredClone(second));
  shared.routes.push(structuredClone(second));
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'second', op: 'op-interrupted', at: 1 }));
  await A.load('north');
  assert.equal(A.getActive().gen, 'second');
  // the stale picker still holds the older generation's row
  shared.routes.splice(0, shared.routes.length, structuredClone(first));
  await E.remove('north'); // the stale tab deletes the older generation: the flow refuses, as it should
  assert.equal(shared.db.get('north').gen, 'second', 'the survivor definition stands');
  assert.equal(shared.slots.get('snowroute.v2.retired.' + JSON.stringify(['north', 'second'])) ?? null, null,
    'the surviving generation is not retired');
  assert.equal(retsetGens(shared.slots).includes('second'), false, 'the surviving generation is not retired into the record either');
  assert.equal(JSON.parse(shared.slots.get(DELPEND_KEY)).gen, 'second', 'the survivor record stands untouched');
  // the next launch resolves the interrupted record beside its survivor; the survivor works again
  await C.init();
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the interrupted record clears beside its survivor');
  const D = makeRoutesWorld(shared); // a fresh session on the survivor route, as the next launch would see it
  await D.load('north');
  assert.equal(D.stale(), false, 'the survivor session is not fenced');
  D.setSessionNotes({ 'Main St': [] });
  D.captureSlotBase();
  assert.equal(D.saveAll().ok, true, 'the survivor route stays writable');
});
test('R1.50 a retry that finds the definition already gone retires the generation before its fence clears', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  const R = makeRoutesWorld(shared), R2 = makeRoutesWorld(shared); // created before any route stands: their shipped sets stay empty
  const pack = { ...structuredClone(OLD_PACK), gen: 'gD' };
  shared.db.set('north', structuredClone(pack));
  shared.routes.push(structuredClone(pack));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A.load('north');
  A.setSessionNotes({ 'Main St': [] });
  A.captureSlotBase();
  B.hook.failKeys = new Set([TOMB_KEY]); // the first deletion's tombstone write fails
  await B.remove('north');
  B.hook.failKeys = null;
  assert.equal(shared.db.has('north'), false, 'the first deletion completes');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no tombstone landed');
  assert.equal(JSON.parse(shared.slots.get(DELPEND_KEY)).gen, 'gD', 'the pending record is the only fence');
  assert.equal(A.stale(), true, 'the deleted session is fenced by the record');
  // a second tab whose picker still holds the row retries the deletion, the tombstone write still failing
  shared.routes.push(structuredClone(pack)); // the retrying tab's picker holds the stored pack, as its own launch read it
  R.hook.failKeys = new Set([TOMB_KEY]);
  await R.remove('north');
  R.hook.failKeys = null;
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the retry leaves the fence standing when the retirement cannot land');
  assert.equal(A.stale(), true, 'the deleted session stays fenced after the retry');
  // and when the retirement can land, the fence converts to the tombstone and the record clears
  shared.routes.push(structuredClone(pack));
  await R2.remove('north');
  assert.equal(shared.slots.get(TOMB_KEY), 'gD', 'the retry retires the generation');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the record clears against the verified tombstone');
  assert.equal(A.stale(), true, 'the deleted session stays fenced by the tombstone');
});
test('R1.51 a pending record that cannot be read blocks deletion instead of reading as absent', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const B = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const pack = { ...structuredClone(OLD_PACK), gen: 'gD' };
  shared.db.set('north', structuredClone(pack));
  shared.routes.push(structuredClone(pack));
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'gD', op: 'op-standing', at: 1 }));
  B.hook.failReadKeys = new Set([DELPEND_KEY]); // the record's read throws: unreadable, not absent
  await B.remove('north');
  B.hook.failReadKeys = null;
  assert.equal(shared.db.has('north'), true, 'the deletion does not proceed over an unreadable record');
  assert.equal(JSON.parse(shared.slots.get(DELPEND_KEY)).op, 'op-standing', 'the standing record is not overwritten');
  // with reads restored, the same deletion proceeds and completes
  await B.remove('north');
  assert.equal(shared.db.has('north'), false, 'the deletion proceeds once the record reads');
  assert.equal(shared.slots.get(TOMB_KEY), 'gD', 'the generation retires');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the record clears against the verified tombstone');
});
test('R1.52 a pending record replaced while settlement reads the homes is never overwritten by the settlement', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const E = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const third = { ...structuredClone(NEW_PACK), gen: 'third' };
  shared.db.set('north', structuredClone(third));
  shared.routes.push(structuredClone(third));
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-a', at: 1 })); // 'first' is gone from both homes; its record stands
  E.hook.onGet = () => { // while the settlement's store read is in flight, another tab's operation replaces the record
    shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'second', op: 'op-b', at: Date.now() }));
  };
  await E.remove('north');
  assert.equal(shared.db.has('north'), true, 'the deletion refuses when the standing record changed under its settlement');
  assert.equal(JSON.parse(shared.slots.get(DELPEND_KEY)).op, 'op-b', 'the newer record stands untouched');
  assert.equal(retsetGens(shared.slots).includes('first'), false, 'the settled generation is not retired on a refused settlement');
  // with no interleaving, the same settlement completes: the gone generation retires and the deletion proceeds
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-a', at: 1 }));
  await E.remove('north');
  assert.equal(retsetGens(shared.slots).includes('first'), true, 'the gone generation retires into the record');
  assert.equal(shared.db.has('north'), false, 'the deletion completes after a clean settlement');
  assert.equal(shared.slots.get(TOMB_KEY), 'third', 'the deleted generation retires');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the record clears against the verified tombstone');
});
test('R1.53 a stale retry that finds a replacement in the store retires its generation before the fence clears', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared), R = makeRoutesWorld(shared); // created before any route stands: their shipped sets stay empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A.load('north');
  A.setSessionNotes({ 'Main St': [] });
  A.captureSlotBase();
  B.hook.failKeys = new Set([TOMB_KEY]); // the first deletion's tombstone write fails
  await B.remove('north');
  B.hook.failKeys = null;
  assert.equal(shared.db.has('north'), false, 'the first deletion completes');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no tombstone landed');
  assert.equal(A.stale(), true, 'the deleted session is fenced by the record alone');
  // a replacement is created at the same id; a stale picker still holding the old row retries the deletion
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(second));
  shared.routes.splice(0, shared.routes.length, structuredClone(first)); // the retrying tab's picker holds the old row
  await R.remove('north');
  assert.equal(shared.slots.get(TOMB_KEY), 'first', 'the retry retires the deleted generation');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the record clears against the verified tombstone');
  assert.equal(A.stale(), true, 'the deleted session stays fenced');
  assert.equal(shared.db.get('north').gen, 'second', 'the replacement is untouched');
  // control: the named generation still standing in the legacy home aborts without retiring anything
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const B2 = makeRoutesWorld(shared2), R2 = makeRoutesWorld(shared2);
  shared2.db.set('north', structuredClone(second));
  shared2.routes.push(structuredClone(first));
  shared2.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(first) })); // the legacy home still holds the named generation
  shared2.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-standing', at: 1 }));
  await R2.remove('north');
  assert.equal(shared2.slots.has(TOMB_KEY), false, 'a generation standing in a home is never retired');
  assert.equal(shared2.db.get('north').gen, 'second', 'the store replacement is untouched');
});
test('R1.43 a pending record fences only its own generation: a replacement session writes while another instance\'s deletion is in flight; an unreadable record fences', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(second));
  shared.routes.push(structuredClone(second));
  const D = makeRoutesWorld(shared);
  await D.load('north');
  assert.equal(D.getActive().gen, 'second');
  D.setSessionNotes({ 'Main St': [] });
  D.captureSlotBase();
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-other', at: 1 })); // another tab is deleting the retired instance
  assert.equal(D.stale(), false, 'the fence names a different generation');
  const rd = D.saveAll();
  assert.equal(rd.ok, true, 'the replacement session writes normally');
  shared.slots.set(DELPEND_KEY, '{corrupt'); // an unreadable ownership record blocks writes rather than waving them through
  assert.equal(D.stale(), true, 'an unreadable pending record fences the session');
});

test('R1.54 a retry whose legacy home cannot be read keeps the pending record: an unreadable home judges nothing', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared); // created before any route stands: their shipped sets stay empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  await A.load('north');
  B.hook.failKeys = new Set([TOMB_KEY]); // only the tombstone write fails
  await B.remove('north'); // the deletion completes; the pending record is the only fence
  assert.equal(shared.slots.has(TOMB_KEY), false, 'the tombstone never landed');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands as the fence');
  shared.slots.set('snowroute.v2.userpacks', 'not json'); // the legacy home turns unreadable
  shared.routes.splice(0, shared.routes.length, structuredClone(first)); // the retrying tab's picker still holds the old row
  await B.remove('north'); // a stale picker retries the same deletion
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the retry keeps the pending record: nothing was judged');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no marker was fabricated from an unreadable home');
  assert.equal(A.stale(), true, 'the deleted generation stays fenced');
});

test('R1.55 a shipped deletion whose tombstone list cannot be read keeps the pending record', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const pack = { ...structuredClone(OLD_PACK) }; // gen-less, as shipped packs are
  shared.routes.push(structuredClone(pack));
  const B = makeRoutesWorld(shared); // created after the route stands: its shipped set captures it
  shared.slots.set('snowroute.v2.shippeddeleted', 'not json'); // the shipped-deleted list turns unreadable
  await B.remove('north');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the unreadable list judged nothing');
  assert.equal(shared.slots.get('snowroute.v2.shippeddeleted'), 'not json', 'the list is left exactly as it stands');
});

test('R1.56 reconciliation judges pending deletions only on its fresh reads: a failed fresh store read keeps the fence and retires nothing', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const C = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'second', op: 'opS', at: Date.now() })); // the replacement's deletion is pending
  C.hook.onGetAll1 = () => { const second = { ...structuredClone(OLD_PACK), gen: 'second' };
    shared.db.set('north', second); // the replacement lands after the boot snapshot was taken
    const ix = shared.routes.findIndex(p => p.id === 'north'); if (ix >= 0) shared.routes[ix] = second; else shared.routes.push(second); };
  C.hook.failGetAllAt = 2; // the reconciliation-time store read fails: only the stale boot snapshot remains
  await C.init();
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement marker was written from a stale snapshot');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands for a later launch');
  const A = makeRoutesWorld(shared);
  await A.load('north'); // the witness names the snapshot's generation: the pick defers to a store refresh first
  await A.refresh();
  await A.load('north');
  assert.equal(A.getActive().gen, 'second', 'the replacement stands in the store');
  assert.equal(A.stale(), true, 'the standing record fences until a later launch resolves it - nothing was retired');
});

test('R1.57 a stale retry that finds a legacy replacement keeps the fence: the named generation retires when the replacement is deleted, not before', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared), R = makeRoutesWorld(shared), D = makeRoutesWorld(shared); // created before any route stands
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  await A.load('north');
  B.hook.failKeys = new Set([TOMB_KEY]); // only the tombstone write fails
  await B.remove('north'); // the deletion completes; the pending record is the only fence
  assert.equal(shared.slots.has(TOMB_KEY), false, 'the tombstone never landed');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands as the fence');
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(second) })); // a replacement saved in the legacy home
  shared.routes.splice(0, shared.routes.length, structuredClone(first)); // the retrying tab's picker still holds the old row
  await R.remove('north');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the retry keeps the pending record: the legacy replacement judged nothing about the store');
  shared.db.set('north', structuredClone(second));
  shared.routes.splice(0, shared.routes.length, structuredClone(second));
  await D.remove('north'); // the replacement is deleted in its turn
  assert.equal(shared.slots.get(TOMB_KEY), 'second', 'the replacement\'s own deletion lands its tombstone');
  assert.equal(A.stale(), true, 'the first session stays fenced after the replacement is gone');
});

test('R1.58 reconciliation revalidates a pending record written while its home reads were in flight', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const C = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  C.hook.onGetAll = () => { const second = { ...structuredClone(OLD_PACK), gen: 'second' };
    shared.db.set('north', second); // the replacement lands while the reconciliation read is completing
    const ix = shared.routes.findIndex(p => p.id === 'north'); if (ix >= 0) shared.routes[ix] = second; else shared.routes.push(second);
    shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'second', op: 'opN', at: Date.now() })); }; // its deletion begins in the same window
  await C.init();
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement marker was written against the older snapshot');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the newer pending record stands: its deletion may still be running');
  const A = makeRoutesWorld(shared);
  await A.load('north'); // the witness names the snapshot's generation: the pick defers to a store refresh first
  await A.refresh();
  await A.load('north');
  assert.equal(A.getActive().gen, 'second', 'the replacement stands in the store');
});

test('R1.59 a generation-less recreation that survives a deletion stays writable: the shared legacy marker is not retired over it', async () => {
  const w = makeRoutesWorld();
  w.db.set('north', structuredClone(OLD_PACK));
  w.routes.push(structuredClone(OLD_PACK));
  w.slots.set(w.LS.notes, 'old notes');
  w.hook.stageArrival = () => { // the recreation lands while the final upGet is in flight: that read still returns absent
    w.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: NEW_PACK }));
    w.slots.set(w.LS.notes, 'final-window replacement notes');
  };
  await w.remove('north');
  const legacy = JSON.parse(w.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal('north' in legacy, true, 'the replacement definition survives');
  assert.equal(w.slots.get(w.LS.notes), 'final-window replacement notes', 'the replacement data survives');
  assert.equal(w.slots.has(TOMB_KEY), false, 'the shared legacy marker is never retired over a surviving generation-less replacement');
  w.db.set('north', structuredClone(NEW_PACK)); // the next launch's drain lands the legacy copy in the store
  if (!w.routes.some(p => p.id === 'north')) w.routes.push(structuredClone(NEW_PACK));
  w.slots.set(DELPEND_KEY, JSON.stringify({ gen: '', op: 'op-old', at: 1 })); // the kept record ages past the live-operation margin
  await w.init(); // the next launch resolves it against the standing replacement and clears it
  assert.equal(w.slots.has(DELPEND_KEY), false, 'the kept record clears once it is stale beside the standing replacement');
  await w.load('north');
  assert.ok(w.getActive(), 'the replacement loads');
  assert.equal(w.stale(), false, 'the surviving generation-less replacement is not fenced');
  w.setSessionNotes({ 'Main St': [] });
  w.captureSlotBase();
  const r = w.saveAll();
  assert.equal(r.ok, true, 'the replacement saves normally');
});

test('R1.60 reconciliation retires a pending generation only when it is gone from both homes: a stored survivor is never retired over a legacy shadow', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const C = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(first)); // the store still holds the first generation
  shared.routes.push(structuredClone(first));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(second) })); // the legacy home holds a different instance
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'opX', at: 1 })); // its deletion is pending
  await C.init();
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement marker was fabricated over the stored survivor');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal(legacy.north.gen, 'second', 'the legacy shadow is untouched');
  shared.slots.delete('snowroute.v2.userpacks'); // the legacy shadow is removed: the stored generation is the route again
  const E = makeRoutesWorld(shared);
  await E.init(); // a fresh launch re-witnesses the stored generation from the homes as they now stand
  const A = makeRoutesWorld(shared);
  await A.load('north');
  assert.equal(A.getActive().gen, 'first', 'the stored generation loads');
  assert.equal(A.stale(), false, 'the stored survivor is not fenced');
});

test('R1.61 a generation restored by the last-word read is judged from that read: the survivor takes the abort branch, never retirement', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const C = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'opR', at: 1 })); // an interrupted deletion of the first generation
  C.hook.onGetAll = () => { shared.db.set('north', structuredClone(first)); shared.routes.push(structuredClone(first)); }; // the in-flight deletion rolls back while reconciliation reads: the definition is restored
  await C.init();
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement marker was written over the restored survivor');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the old record clears beside its survivor through the abort branch');
  const A = makeRoutesWorld(shared);
  await A.load('north');
  assert.equal(A.getActive().gen, 'first', 'the restored generation loads');
  assert.equal(A.stale(), false, 'the restored survivor is not fenced');
});

test('R1.62 an unverified shadow rollback keeps the pending fence: only a landed restore earns the intact outcome', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared); // created before any route stands: their shipped sets stay empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(first) })); // the legacy home holds the same instance
  await A.load('north');
  B.hook.stageArrival = () => { // after the store removal: the legacy read turns unreadable and a replacement stands in the store
    shared.db.set('north', structuredClone(second));
    shared.slots.set('snowroute.v2.userpacks', 'not json');
  };
  await B.remove('north');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the rollback never landed, so nothing about the delete is intact');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement was written either: the generation is fenced, not retired');
  assert.equal(shared.db.get('north').gen, 'second', 'the replacement is untouched');
  assert.equal(A.stale(), true, 'the removed generation stays fenced');
});

test('R1.63 recovery keeps the pending record when its cleanup cannot be verified: a later launch retries the wipe', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const C = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const pack = { ...structuredClone(OLD_PACK), gen: 'gD' };
  shared.routes.push(structuredClone(pack));
  shared.db.set('north', structuredClone(pack));
  // the crash state: the definition is gone, its deletion pending, residue notes standing
  shared.db.delete('north');
  shared.routes.splice(shared.routes.findIndex(p => p.id === 'north'), 1);
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [{ k: 'note', at: '2026-12-30T00:00:00.000Z', text: 'residue' }] }));
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'gD', op: 'op-crash', at: 1 }));
  C.hook.failDelKeys = new Set([rk.notes]); // the notes key's removal itself fails this launch: the residue physically stands
  await C.init();
  assert.equal(shared.slots.get(TOMB_KEY), 'gD', 'the retirement landed');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the cleanup is unfinished');
  assert.equal(shared.slots.has(rk.notes), true, 'the residue stands for a later launch');
  const C2 = makeRoutesWorld(shared);
  await C2.init(); // storage recovered: the next launch retries and completes the cleanup
  assert.equal(shared.slots.has(rk.notes), false, 'the retried cleanup removes the residue');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record clears against the completed cleanup');
});

test('R1.64 a live deletion whose wipe cannot be verified keeps its pending record for the same retry', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared); // created before any route stands: their shipped sets stay empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A.load('north');
  B.hook.failDelKeys = new Set([rk.notes]); // the notes key's removal itself fails during the wipe: the residue physically stands
  await B.remove('north');
  assert.equal(shared.db.has('north'), false, 'the definition is deleted');
  assert.equal(shared.slots.get(TOMB_KEY), 'first', 'the retirement landed');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the wipe is unfinished');
  assert.equal(shared.slots.has(rk.notes), true, 'the residue stands for a later launch');
  assert.equal(A.stale(), true, 'the deleted session stays fenced');
  const C = makeRoutesWorld(shared);
  await C.init(); // the next launch finishes the cleanup and retires the record
  assert.equal(shared.slots.has(rk.notes), false, 'the retried cleanup removes the residue');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record clears against the completed cleanup');
});

test('R1.65 an absent-definition retry preserves unfinished cleanup: the record stands until recovery retries the wipe', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared), R = makeRoutesWorld(shared), C = makeRoutesWorld(shared); // created before any route stands
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A.load('north');
  B.hook.failDelKeys = new Set([rk.notes]); // the first deletion's wipe fails at the notes key
  await B.remove('north');
  assert.equal(shared.db.has('north'), false, 'the definition is deleted');
  assert.equal(shared.slots.get(TOMB_KEY), 'first', 'the retirement landed');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands over the unfinished cleanup');
  assert.equal(shared.slots.has(rk.notes), true, 'the residue stands');
  shared.routes.splice(0, shared.routes.length, structuredClone(first)); // the retrying tab's picker still holds the old row
  await R.remove('north'); // a stale picker retries the same deletion
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the retry keeps the pending record: the cleanup is still unfinished');
  assert.equal(shared.slots.has(rk.notes), true, 'the residue still stands for recovery');
  await C.init(); // the next launch retries the cleanup and only then clears the record
  assert.equal(shared.slots.has(rk.notes), false, 'the retried cleanup removes the residue');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record clears against the completed cleanup');
});

test('R1.66 retirement from a replacement snapshot is confirmed on a last-word re-read: a restored original takes the abort branch', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const C = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(second)); // the reconciliation snapshot will contain the replacement
  shared.routes.push(structuredClone(second));
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-crash', at: 1 })); // the first generation's deletion is pending
  C.hook.onGetAll = () => { shared.db.set('north', structuredClone(first)); // the in-flight deletion rolls back while the read completes: the original is restored
    const ix = shared.routes.findIndex(p => p.id === 'north'); if (ix >= 0) shared.routes[ix] = structuredClone(first); };
  await C.init();
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement marker was written over the restored original');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the old record clears beside its survivor through the abort branch');
  const E = makeRoutesWorld(shared);
  await E.init(); // a fresh launch re-witnesses the restored generation from the homes as they now stand
  const A = makeRoutesWorld(shared);
  await A.load('north');
  assert.equal(A.getActive().gen, 'first', 'the restored generation loads');
  assert.equal(A.stale(), false, 'the restored survivor is not fenced');
});

test('R1.67 a final legacy read that fails keeps the cleanup record: the wipe is recovery\'s to retry, not the retirement\'s to abandon', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared), C = makeRoutesWorld(shared); // created before any route stands
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A.load('north');
  B.hook.onGetAt = 3; // the flow's third store read is the last-word one (after the removal's check and its verify re-read)
  B.hook.onGetN = () => { shared.slots.set('snowroute.v2.userpacks', 'not json'); }; // the legacy home turns unreadable inside that read
  await B.remove('north');
  assert.equal(shared.db.has('north'), false, 'the definition is deleted');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'the retirement is not written either: the completion is recovery\'s, whole');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the wipe never ran');
  assert.equal(shared.slots.has(rk.notes), true, 'the residue stands for recovery');
  assert.equal(A.stale(), true, 'the deleted session stays fenced');
  shared.slots.set('snowroute.v2.userpacks', '{}'); // storage heals
  await C.init(); // the next launch finishes the retirement and the cleanup, and only then clears the record
  assert.equal(shared.slots.get(TOMB_KEY), 'first', 'recovery lands the retirement');
  assert.equal(shared.slots.has(rk.notes), false, 'the retried cleanup removes the residue');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'the pending record clears against the completed cleanup');
});

test('R1.68 a target restored into the legacy home during the store removal is never retired: both store-outcome arms recheck the home', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const B = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(second)); // the store holds a different instance
  shared.routes.push(structuredClone(first)); // the deleting tab's row is the first generation
  B.hook.onGet = () => { shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(first) })); }; // the target is restored into the legacy home inside the store removal
  await B.remove('north');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement was written over the restored generation');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the restored generation is unresolved, not deleted');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal(legacy.north.gen, 'first', 'the restored legacy copy is untouched');
  assert.equal(shared.db.get('north').gen, 'second', 'the store replacement is untouched');
  // the absent-outcome sibling: the store holds nothing, the same restore lands during the removal
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const B2 = makeRoutesWorld(shared2);
  shared2.routes.push(structuredClone(first));
  B2.hook.onGet = () => { shared2.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(first) })); };
  await B2.remove('north');
  assert.equal(shared2.slots.has(TOMB_KEY), false, 'the absent arm writes no retirement over the restored generation either');
  assert.equal(shared2.slots.has(DELPEND_KEY), true, 'the absent arm keeps the pending record over the restored generation');
});

test('R1.69 a target restored into the store during the picker refresh is never retired: the recheck reads both homes', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const B = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.routes.push(structuredClone(first)); // the retrying tab's row; the interrupted deletion already removed the definition and wiped the keys
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-crash', at: 1 }));
  B.hook.onGetAll1 = () => { shared.db.set('north', structuredClone(first)); }; // the original is restored into IndexedDB inside the refresh's store read
  await B.remove('north');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement was written over the restored generation');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the restored generation is unresolved, not deleted');
  assert.equal(shared.db.get('north').gen, 'first', 'the restored definition is untouched');
  // the changed-outcome sibling: the store holds a replacement at the removal, the original is restored during the refresh
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const B2 = makeRoutesWorld(shared2);
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared2.db.set('north', structuredClone(second));
  shared2.routes.push(structuredClone(first));
  shared2.slots.set(DELPEND_KEY, JSON.stringify({ gen: 'first', op: 'op-crash', at: 1 }));
  B2.hook.onGetAll1 = () => { shared2.db.set('north', structuredClone(first)); };
  await B2.remove('north');
  assert.equal(shared2.slots.has(TOMB_KEY), false, 'the changed arm writes no retirement over the restored generation either');
  assert.equal(shared2.slots.has(DELPEND_KEY), true, 'the changed arm keeps the pending record over the restored generation');
  assert.equal(shared2.db.get('north').gen, 'first', 'the restored definition is untouched');
});

test('R1.70 a retirement written after a picker refresh is rechecked against both homes: a target restored during the refresh is never retired', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const rk = makeRoutesWorld().LS;
  const A = makeRoutesWorld(shared), E = makeRoutesWorld(shared); // created before any route stands: their shipped sets stay empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(first));
  shared.routes.push(structuredClone(first));
  shared.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A.load('north');
  E.hook.onStoreDelete = () => { E.hook.arrival = () => { shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(second) })); }; }; // a replacement lands in the legacy home at the next legacy read
  E.hook.onGetAll1 = () => { shared.db.set('north', structuredClone(first)); }; // the original is restored into the store during the arm's picker refresh
  await E.remove('north');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement was written over the restored generation');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the restored generation is unresolved, not deleted');
  assert.equal(shared.db.get('north').gen, 'first', 'the restored definition is untouched');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal(legacy.north.gen, 'second', 'the legacy replacement is untouched');
  // the last-word sibling arm: the replacement lands in the legacy home inside the final store read instead
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const A2 = makeRoutesWorld(shared2), E2 = makeRoutesWorld(shared2);
  shared2.db.set('north', structuredClone(first));
  shared2.routes.push(structuredClone(first));
  shared2.slots.set(rk.notes, JSON.stringify({ 'Main St': [] }));
  await A2.load('north');
  E2.hook.onGetAt = 3; // the flow's third store read is the last-word one
  E2.hook.onGetN = () => { shared2.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(second) })); };
  E2.hook.onGetAll1 = () => { shared2.db.set('north', structuredClone(first)); };
  await E2.remove('north');
  assert.equal(shared2.slots.has(TOMB_KEY), false, 'the last-word arm writes no retirement over the restored generation either');
  assert.equal(shared2.slots.has(DELPEND_KEY), true, 'the last-word arm keeps the pending record over the restored generation');
  assert.equal(shared2.db.get('north').gen, 'first', 'the restored definition is untouched');
});

test('R1.71 the recheck reads the legacy home after its store await: a target restored into legacy during that await is never retired', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const B = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  const first = { ...structuredClone(OLD_PACK), gen: 'first' };
  const second = { ...structuredClone(NEW_PACK), gen: 'second' };
  shared.db.set('north', structuredClone(second)); // the store holds a different instance
  shared.routes.push(structuredClone(first)); // the deleting tab's row is the first generation
  B.hook.onGetAt = 3; // the recheck's store read is the flow's third (after the removal's check and its verify re-read)
  B.hook.onGetN = () => { shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(first) })); }; // the target is restored into the legacy home inside that read
  await B.remove('north');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'no retirement was written over the restored generation');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the restored generation is unresolved, not deleted');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal(legacy.north.gen, 'first', 'the restored legacy copy is untouched');
  assert.equal(shared.db.get('north').gen, 'second', 'the store replacement is untouched');
});

test('R1.72 survival is derived from the final reads: a generation-less replacement arriving during the recheck is never retired over', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const B = makeRoutesWorld(shared); // created before any route stands: its shipped set stays empty
  shared.routes.push(structuredClone(OLD_PACK)); // the retrying tab's row; the interrupted generation-less deletion already removed the definition and wiped the keys
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: '', op: 'op-crash', at: 1 }));
  B.hook.onGetAt = 3; // the recheck's store read is the flow's third (after the removal's check and its verify re-read)
  B.hook.onGetN = () => { shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(NEW_PACK) })); }; // a generation-less replacement lands in the legacy home inside that read
  await B.remove('north');
  assert.equal(shared.slots.has(TOMB_KEY), false, 'the shared legacy marker was not written over the arriving replacement');
  assert.equal(shared.slots.has(DELPEND_KEY), true, 'the pending record stands: the replacement survives, so the fence is kept');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal(legacy.north.name, 'North', 'the replacement definition is untouched');
});

// ================= Retired-record consolidation + generation backfill (leftovers PR 3) =================
const RETSET_KEY = 'snowroute.v2.retset.north';
const retsetGens = slots => JSON.parse(slots.get(RETSET_KEY) || '[]');

test('R1.73 retired generations fold into one record per route: after a consolidation boot every retired generation stays fenced and one scattered key survives for the newest archived generation', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const A1 = makeRoutesWorld(shared), A2 = makeRoutesWorld(shared), B = makeRoutesWorld(shared), C = makeRoutesWorld(shared);
  for (const gen of ['first', 'second', 'third']) {
    const row = { ...structuredClone(OLD_PACK), gen };
    shared.routes.push(structuredClone(row));
    shared.db.set('north', structuredClone(row));
    if (gen === 'first') await A1.load('north');
    if (gen === 'second') await A2.load('north');
    await B.remove('north');
    assert.equal(shared.db.has('north'), false);
  }
  assert.equal(shared.slots.get(TOMB_KEY), 'third', 'the latest retirement stands in the tombstone slot');
  await C.init();
  assert.deepEqual(retsetGens(shared.slots).sort(), ['first', 'second'], 'one record names every archived generation');
  assert.equal(shared.slots.has(retiredK('first')), false, 'the older generation\'s scattered key is gone');
  assert.equal(shared.slots.get(retiredK('second')), '1', 'the newest archived generation keeps its scattered key for old-build readers');
  assert.equal([...shared.slots.keys()].filter(k => k.startsWith('snowroute.v2.retset.')).length, 1, 'one record key per route, not one key per retirement');
  assert.equal(A1.stale(), true, 'a session holding the first generation is still fenced');
  assert.equal(A2.stale(), true, 'a session holding the second generation is still fenced');
  // a fresh route with no retirements gains no record and loses nothing
  const fresh = { db: new Map(), slots: new Map(), routes: [] };
  const F = makeRoutesWorld(fresh);
  const fp = { ...structuredClone(OLD_PACK), gen: 'only' };
  fresh.db.set('north', structuredClone(fp));
  await F.init();
  assert.equal(fresh.slots.has(RETSET_KEY), false, 'a route with no retirements gains no retired record');
  assert.equal(fresh.db.get('north').gen, 'only');
});

test('R1.74 a store seeded with the old scattered-key layout folds at boot: every generation still fenced, an unparseable key left standing', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const S = makeRoutesWorld(shared), W = makeRoutesWorld(shared);
  const cur = { ...structuredClone(OLD_PACK), gen: 'third' };
  shared.db.set('north', structuredClone(cur));
  const rowFirst = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.routes.push(structuredClone(rowFirst)); // the stale tab's row is the first generation (the R1.71 staging shape)
  shared.slots.set(retiredK('first'), '1');
  shared.slots.set(retiredK('second'), '1');
  shared.slots.set('snowroute.v2.retired.###notjson', '1'); // a key no lookup can construct: never deleted blind
  const eastRetired = 'snowroute.v2.retired.' + JSON.stringify(['east', 'e1']);
  shared.slots.set(eastRetired, '1');
  shared.db.set('east', { ...structuredClone(OLD_PACK), id: 'east', gen: 'e2' });
  await S.load('north');
  assert.equal(S.stale(), true, 'the scattered key fences before the fold');
  await W.init();
  assert.deepEqual(retsetGens(shared.slots).sort(), ['first', 'second'], 'the scattered generations folded into the record');
  assert.equal(shared.slots.has(retiredK('first')), false, 'the older folded key is gone');
  assert.equal(shared.slots.get(retiredK('second')), '1', 'the newest folded generation keeps its scattered key');
  assert.deepEqual(JSON.parse(shared.slots.get('snowroute.v2.retset.east') || '[]'), ['e1'], 'the second route folds into its own record');
  assert.equal(shared.slots.get(eastRetired), '1', 'a route with one archived generation keeps that key: it is the newest');
  assert.equal(shared.slots.get('snowroute.v2.retired.###notjson'), '1', 'the unparseable key is left standing');
  assert.equal(S.stale(), true, 'the fence survives the fold: the session is fenced by the record now');
});

test('R1.75 a failed record write leaves the scattered keys exactly as they stand: the fences hold, and the next boot completes the fold', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const S = makeRoutesWorld(shared), W = makeRoutesWorld(shared), W2 = makeRoutesWorld(shared);
  const cur = { ...structuredClone(OLD_PACK), gen: 'third' };
  shared.db.set('north', structuredClone(cur));
  const rowFirst = { ...structuredClone(OLD_PACK), gen: 'first' };
  shared.routes.push(structuredClone(rowFirst));
  shared.slots.set(retiredK('first'), '1');
  shared.slots.set(retiredK('second'), '1');
  await S.load('north');
  assert.equal(S.stale(), true, 'the scattered key fences before the fold');
  W.hook.failKeys = new Set([RETSET_KEY]); // the record write fails this boot
  await W.init();
  assert.equal(shared.slots.get(retiredK('first')), '1', 'a failed fold deletes nothing');
  assert.equal(shared.slots.get(retiredK('second')), '1');
  assert.equal(shared.slots.has(RETSET_KEY), false, 'no record is claimed');
  assert.equal(S.stale(), true, 'the fence holds through the fallback arm');
  await W2.init();
  assert.deepEqual(retsetGens(shared.slots).sort(), ['first', 'second'], 'the next boot completes the fold');
  assert.equal(shared.slots.has(retiredK('first')), false);
  assert.equal(S.stale(), true, 'the fence survives the completed fold');
});

test('R1.76 a scattered key written after the fold (an older build) still fences, and folds in at the next boot', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const S = makeRoutesWorld(shared), W = makeRoutesWorld(shared), W2 = makeRoutesWorld(shared);
  const cur = { ...structuredClone(OLD_PACK), gen: 'fourth' };
  shared.db.set('north', structuredClone(cur));
  shared.routes.push(structuredClone(cur));
  await W.init(); // the consolidation boot: nothing to fold yet
  assert.equal(shared.slots.has(RETSET_KEY), false);
  await S.load('north');
  assert.equal(S.stale(), false, 'the standing generation is not fenced');
  shared.slots.set(retiredK('fourth'), '1'); // an older build archives the generation the scattered way
  assert.equal(S.stale(), true, 'the scattered key fences through the fallback arm');
  await W2.init();
  assert.equal(shared.slots.get(retiredK('fourth')), '1', 'the next boot folds the late key into the record and keeps it standing as the kept key');
  assert.deepEqual(retsetGens(shared.slots), ['fourth']);
  assert.equal(S.stale(), true, 'the fence survives the fold');
});

test('R1.77 the generation-less class retires into the record: a generation-less session stays fenced after the tombstone rotates past it', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared), C = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK)); // generation-less
  shared.routes.push(structuredClone(OLD_PACK));
  await A.load('north'); // a generation-less session
  await B.remove('north'); // tombstone 'legacy'
  assert.equal(shared.slots.get(TOMB_KEY), 'legacy');
  const g1 = { ...structuredClone(OLD_PACK), gen: 'g1' };
  shared.db.set('north', structuredClone(g1)); shared.routes.push(structuredClone(g1));
  await B.remove('north'); // archives the generation-less class, tombstone 'g1'
  const g2 = { ...structuredClone(OLD_PACK), gen: 'g2' };
  shared.db.set('north', structuredClone(g2)); shared.routes.push(structuredClone(g2));
  await B.remove('north'); // archives 'g1', tombstone 'g2'
  await C.init();
  const rec = retsetGens(shared.slots);
  assert.ok(rec.includes(''), 'the generation-less class is a member of the record');
  assert.ok(rec.includes('g1'), 'the rotated generation is a member of the record');
  assert.equal(shared.slots.has(retiredK('')), false, 'no scattered key carries the generation-less class once a newer generation is archived');
  assert.equal(shared.slots.get(retiredK('g1')), '1', 'the newest archived generation keeps its scattered key');
  assert.equal(A.stale(), true, 'the generation-less session is fenced by the record after the tombstone rotated past it');
});

test('R1.78 a legacy route in the store gains a generation at boot: data untouched, the row gains it too, a second boot mints nothing', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  const before = structuredClone(OLD_PACK);
  shared.db.set('north', structuredClone(OLD_PACK));
  await W.init();
  const rec = shared.db.get('north');
  assert.ok(typeof rec.gen === 'string' && rec.gen.length > 0, 'the stored record gained a generation');
  const { gen, ...rest } = rec;
  assert.deepEqual(rest, before, 'every other field is untouched');
  const row = shared.routes.find(p => p.id === 'north');
  assert.equal(row.gen, rec.gen, 'the picker row gains the same generation');
  assert.deepEqual(W.banners, [], 'the backfill is silent: no banner');
  await W.init();
  assert.equal(shared.db.get('north').gen, rec.gen, 'a second boot adopts the standing generation, never re-mints');
});

test('R1.79 a legacy route in the legacy home only is drained and backfilled in the same boot', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  await W.init();
  assert.equal(shared.slots.get('snowroute.v2.userpacks.migrated'), '1', 'the drain committed');
  assert.equal(shared.slots.get('snowroute.v2.userpacks') ?? null, null, 'the legacy copy retired after verified parity');
  const rec = shared.db.get('north');
  assert.ok(rec && typeof rec.gen === 'string' && rec.gen.length > 0, 'the drained record gained a generation in the same boot');
});

test('R1.80 a standing pending record keeps the backfill out: reconciliation judges the route exactly as before, and the next boot backfills', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared), W2 = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.routes.push(structuredClone(OLD_PACK));
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: '', op: 'op-crash', at: 1 })); // an interrupted generation-less deletion, long aged
  await W.init();
  assert.equal(shared.db.get('north').gen, undefined, 'no generation is minted under a standing fence');
  assert.equal(shared.slots.has(DELPEND_KEY), false, 'reconciliation aborts the aged record against the standing original and clears it');
  assert.equal(shared.db.has('north'), true, 'the route stands intact');
  await W2.init();
  assert.ok(typeof shared.db.get('north').gen === 'string', 'once the record has resolved, the next boot backfills');
});

test('R1.81 two tabs booting one legacy route converge on the first writer\'s generation; the anchor adopts and never overwrites', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  await A.init();
  const g = shared.db.get('north').gen;
  assert.ok(typeof g === 'string' && g.length > 0, 'the first boot minted a generation');
  await B.init();
  assert.equal(shared.db.get('north').gen, g, 'the second boot adopts the standing generation');
  const rowB = shared.routes.find(p => p.id === 'north');
  assert.equal(rowB.gen, g, 'both tabs surface the route under the same generation');
  await A.load('north');
  assert.equal(A.stale(), false, 'the first tab\'s session is not fenced by the second boot');
  // the anchor itself: a second candidate adopts the first writer's generation, never overwrites it; an absent record is refused
  const unit = makeRoutesWorld({ db: new Map(), slots: new Map(), routes: [] });
  assert.equal(await unit.upBackfillGen('north', 'cand-1'), null, 'an absent record is refused: the anchor never creates');
  unit.db.set('north', structuredClone(OLD_PACK));
  assert.equal(await unit.upBackfillGen('north', 'cand-1'), 'cand-1', 'the first writer\'s candidate lands');
  assert.equal(await unit.upBackfillGen('north', 'cand-2'), 'cand-1', 'a second candidate adopts the first writer\'s generation');
  assert.equal(unit.db.get('north').gen, 'cand-1', 'the stored generation is never overwritten');
});

test('R1.82 both homes disagree: a gen-less legacy copy gains the store generation by mirror, and a differing legacy generation wins the store', async () => {
  // mirror arm: the store carries a generation, the standing legacy copy does not
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  const storedPack = { ...structuredClone(OLD_PACK), gen: 'storegen' };
  shared.db.set('north', structuredClone(storedPack));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  await W.init();
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal(legacy.north.gen, 'storegen', 'the store generation is mirrored into the standing legacy copy: no new mint');
  assert.equal(shared.db.get('north').gen, 'storegen', 'the store record is untouched');
  // disagreement arm: both homes carry differing generations - the legacy copy is the surfaced instance, so its generation wins
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const W2 = makeRoutesWorld(shared2);
  shared2.db.set('north', structuredClone(storedPack));
  const legPack = { ...structuredClone(OLD_PACK), gen: 'leggen' };
  shared2.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(legPack) }));
  await W2.init();
  assert.equal(shared2.db.get('north').gen, 'leggen', 'the store is re-anchored to the legacy generation');
  const legacy2 = JSON.parse(shared2.slots.get('snowroute.v2.userpacks') || '{}');
  assert.equal(legacy2.north.gen, 'leggen', 'the legacy copy is untouched');
});

test('R1.83 a replacement landing during the boot read is never adopted onto the snapshot: the backfill verifies the stored instance before applying a generation', async () => {
  const REPLACEMENT = { ...structuredClone(OLD_PACK), roads: { 'Replacement Rd': OLD_PACK.roads['Main St'] }, gen: 'replacement' };
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  W.hook.onGetAll1 = () => { shared.db.set('north', structuredClone(REPLACEMENT)); }; // the replacement lands while the boot snapshot is being read
  await W.init();
  const rec = shared.db.get('north');
  assert.equal(rec.gen, 'replacement', 'the replacement record stands untouched');
  assert.deepEqual(rec.roads, REPLACEMENT.roads, 'the replacement geometry stands');
  const row = shared.routes.find(p => p.id === 'north');
  assert.equal(row.gen, '', 'the snapshot row keeps its own generation: the replacement generation is never labelled onto the old geometry');
  assert.ok(!('Replacement Rd' in row.roads), 'the row does not carry the replacement geometry');
  assert.equal(Object.keys(row.roads).length, Object.keys(OLD_PACK.roads).length, 'the row still carries the snapshot geometry');
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const W2 = makeRoutesWorld(shared2);
  shared2.db.set('north', structuredClone(OLD_PACK));
  shared2.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W2.hook.onGetAll1 = () => { shared2.db.set('north', structuredClone(REPLACEMENT)); };
  await W2.init();
  const legacy2 = JSON.parse(shared2.slots.get('snowroute.v2.userpacks')).north;
  assert.ok(!(typeof legacy2.gen === 'string' && legacy2.gen), 'the legacy copy gains no generation from a replaced store record');
  assert.equal(shared2.db.get('north').gen, 'replacement', 'the replacement stands in the second world too');
});

test('R1.84 two gen-less homes holding different instances share no generation: the backfill skips the id until the standing machinery converges them', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(NEW_PACK) }));
  await W.init();
  const rec = shared.db.get('north');
  assert.ok(!(typeof rec.gen === 'string' && rec.gen), 'the store record gains no generation over a differing legacy instance');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.ok(!(typeof legacy.gen === 'string' && legacy.gen), 'the legacy copy gains no generation over a differing store instance');
  const shared2 = { db: new Map(), slots: new Map(), routes: [] };
  const W2 = makeRoutesWorld(shared2);
  shared2.db.set('north', structuredClone(OLD_PACK));
  shared2.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  await W2.init();
  const rec2 = shared2.db.get('north');
  assert.ok(typeof rec2.gen === 'string' && rec2.gen.length > 0, 'identical homes: the store record gains the generation');
  const raw2 = shared2.slots.get('snowroute.v2.userpacks');
  if (raw2) assert.equal(JSON.parse(raw2).north.gen, rec2.gen, 'identical homes: a standing legacy copy shares the one generation');
});

test('R1.85 a legacy mirror that fails keeps the minted generation unpublished for the boot: the route stays writable, the next boot retries', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated', 'snowroute.v2.userpacks']); // the legacy writes are refused; IndexedDB still works
  await W.init();
  const rec = shared.db.get('north');
  assert.ok(!(typeof rec.gen === 'string' && rec.gen), 'the store record gains no generation either: the two-home update lands whole or not at all');
  const row = shared.routes.find(p => p.id === 'north');
  assert.equal(row.gen, '', 'the row is not labelled with a generation the legacy copy could not take');
  await W.load('north');
  await W.refresh();
  await W.load('north');
  assert.ok(W.getActive(), 'the route is active after the settled load');
  assert.equal(W.stale(), false, 'the loaded route stays writable, as on the parent build');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.ok(!(typeof legacy.gen === 'string' && legacy.gen), 'the legacy copy stands generation-less this boot');
});

test('R1.86 a route loaded before the backfill reaches it keeps its session: the backfill defers to a later boot', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set(DELPEND_KEY, JSON.stringify({ gen: '', op: 'op-hold', at: 1 })); // the first boot is reconciliation's: the backfill skips, the route stays generation-less
  await W.init();
  assert.ok(!(typeof shared.db.get('north').gen === 'string' && shared.db.get('north').gen), 'the route is still generation-less after the held boot');
  await W.load('north');
  await W.refresh();
  await W.load('north');
  assert.ok(W.getActive(), 'the route is active');
  assert.equal(W.stale(), false, 'the loaded session is writable before the second boot');
  await W.init(); // the backfill reaches the route while its session is live
  assert.equal(W.stale(), false, 'the live session is never staled by its own backfill');
  assert.ok(!(typeof shared.db.get('north').gen === 'string' && shared.db.get('north').gen), 'no generation is minted under the live session');
  W.setActive(null, false);
  await W.init();
  assert.ok(typeof shared.db.get('north').gen === 'string' && shared.db.get('north').gen.length > 0, 'with no live session, the next boot backfills normally');
});

test('R1.87 two tabs booting one gen-less route concurrently converge on one generation in both homes', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const A = makeRoutesWorld(shared);
  const B = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  A.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the drain cannot retire the legacy copy in either tab; the pack writes themselves succeed
  B.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']);
  await Promise.all([A.init(), B.init()]);
  const rec = shared.db.get('north');
  assert.ok(typeof rec.gen === 'string' && rec.gen.length > 0, 'the store record gained a generation');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.equal(legacy.gen, rec.gen, 'the legacy copy carries the adopted generation, not a losing candidate');
});

test('R1.88 a mirror that lands before a failed anchor is rolled back, leaving no half of the update standing', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the legacy copy stands for this boot
  W.hook.failGenPut = true; // the anchor's generation write fails; the mirror (a local write) already landed
  await W.init();
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.ok(!legacy.gen, 'the legacy copy is back to generation-less: the failed anchor took its mirror with it');
  assert.ok(!shared.db.get('north').gen, 'the store record stayed generation-less');
  W.hook.failGenPut = false;
  await W.init();
  const rec = shared.db.get('north');
  assert.ok(rec.gen, 'a later healthy boot backfills the route');
  assert.equal(JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north.gen, rec.gen, 'and both homes carry the same generation');
});

test('R1.89 the mirror rollback never overwrites a legacy replacement that landed during the anchor', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the legacy copy stands for this boot
  W.hook.failGenPut = true; // the anchor fails after the mirror lands
  W.hook.onGetN = () => { // the replacement lands inside the anchor's own read, after the mirror
    shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: { ...structuredClone(NEW_PACK), gen: 'replacement' } }));
  };
  W.hook.onGetAt = 2; // the anchor transaction's read (the verification read is the first)
  await W.init();
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.equal(legacy.gen, 'replacement', 'the concurrent replacement survives the rollback untouched');
  assert.equal(legacy.name, NEW_PACK.name, 'with its own definition');
  assert.ok(!shared.db.get('north').gen, 'the store record stayed generation-less: the anchor still failed');
});

test('R1.90 the reconcile-back never stamps the adopted generation onto a legacy replacement', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the legacy copy stands for this boot
  W.hook.onGetN = () => { // the replacement lands inside the anchor's read, after the mirror
    shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(NEW_PACK) }));
  };
  W.hook.onGetAt = 2; // the anchor transaction's read (the verification read is the first)
  await W.init();
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.equal(legacy.name, NEW_PACK.name, 'the replacement keeps its own definition');
  assert.ok(!legacy.gen, 'and never gains the old instance generation');
  assert.ok(typeof shared.db.get('north').gen === 'string' && shared.db.get('north').gen.length > 0, 'the anchor itself still landed for the stored instance');
});

test('R1.91 a session opened while the backfill is underway keeps its identity: the boot does not publish over it', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.routes.push(structuredClone(OLD_PACK));
  let loadP = null;
  W.hook.onGetN = () => { loadP = W.load('north'); }; // the user opens the route inside the verification read
  W.hook.onGetAt = 1;
  await W.init();
  if (loadP) await loadP;
  assert.equal(W.getActive() && W.getActive().id, 'north', 'the route is open');
  assert.equal(W.stale(), false, 'the session is not staled by its own boot');
});

test('R1.92 a store replacement landing between the verification read and the anchor is never adopted onto the snapshot', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.routes.push(structuredClone(OLD_PACK));
  W.hook.onGetN = () => { // the replacement lands inside the verification read: that read still returns the snapshot record
    shared.db.set('north', { ...structuredClone(NEW_PACK), gen: 'replacement' });
  };
  W.hook.onGetAt = 1;
  await W.init();
  const row = W.routes.find(r => r.id === 'north');
  assert.notEqual(row.gen, 'replacement', 'the snapshot row never takes the replacement generation');
  const rec = shared.db.get('north');
  assert.equal(rec.gen, 'replacement', 'the replacement itself stands untouched');
  assert.equal(rec.name, NEW_PACK.name, 'with its own definition');
});

test('R1.93 an anchor whose commit lands but whose read-back fails keeps its mirror: the homes stay on one generation', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the legacy copy stands for this boot
  const origGet = shared.db.get.bind(shared.db);
  let gets = 0;
  shared.db.get = k => { gets++; if (k === 'north' && gets === 3) return undefined; return origGet(k); }; // only the anchor's read-back misses: the commit itself landed
  await W.init();
  shared.db.get = origGet;
  const rec = shared.db.get('north');
  assert.ok(typeof rec.gen === 'string' && rec.gen.length > 0, 'the store record kept the anchored generation');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.equal(legacy.gen, rec.gen, 'the mirror was not undone: both homes carry the anchored generation');
  await W.load('north'); await W.refresh(); await W.load('north');
  assert.ok(W.getActive(), 'the route loads');
  assert.equal(W.stale(), false, 'and the loaded session is writable');
});

test('R1.94 the mirror-only arm revalidates the stored instance before publishing the snapshot generation', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', { ...structuredClone(OLD_PACK), gen: 'snap-gen' });
  shared.routes.push({ ...structuredClone(OLD_PACK), gen: 'snap-gen' });
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the legacy copy stands for this boot
  W.hook.onGetN = () => { // the replacement lands inside the verification read: that read still returns the snapshot record
    shared.db.set('north', { ...structuredClone(NEW_PACK), gen: 'replacement' });
  };
  W.hook.onGetAt = 1;
  await W.init();
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.ok(!legacy.gen, 'the legacy copy is never stamped with the snapshot generation');
  const rec = shared.db.get('north');
  assert.equal(rec.gen, 'replacement', 'the replacement itself stands untouched');
});

test('R1.95 an unreadable legacy home defers the backfill: nothing anchors or publishes on an unverified home', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the legacy copy stands for this boot
  const origGet = shared.slots.get.bind(shared.slots);
  let reads = 0;
  shared.slots.get = k => { if (k === 'snowroute.v2.userpacks') { reads++; if (reads === 2) return 'not json'; } return origGet(k); }; // only the backfill's legacy read fails
  await W.init();
  shared.slots.get = origGet;
  assert.ok(!shared.db.get('north').gen, 'no generation is anchored on an unverified legacy home');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.ok(!legacy.gen, 'the legacy copy is untouched');
  await W.init();
  const rec = shared.db.get('north');
  assert.ok(rec.gen, 'a later boot with a readable home backfills the route');
  assert.equal(JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north.gen, rec.gen, 'with both homes on the same generation');
});

test('R1.96 a legacy copy landing during the mint is reconciled: the anchored generation reaches the newly standing home', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  const origGet = shared.slots.get.bind(shared.slots);
  let reads = 0;
  shared.slots.get = k => { const v = origGet(k);
    if (k === 'snowroute.v2.userpacks') { reads++; if (reads === 2) shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) })); } return v; };
  // the second legacy read is the backfill's own: an older build's write lands just after it
  await W.init();
  shared.slots.get = origGet;
  const rec = shared.db.get('north');
  assert.ok(rec.gen, 'the store record gains its generation');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.equal(legacy.gen, rec.gen, 'the legacy copy that landed during the boot carries the same generation');
  await W.load('north'); await W.refresh(); await W.load('north');
  assert.equal(W.getActive().id, 'north', 'the route loads');
  assert.equal(W.stale(), false, 'and reads as the live instance, not a stranger');
  assert.doesNotThrow(() => W.saveAll(), 'and stays writable');
});

test('R1.97 a failed retirement-record read refuses the fold: the standing record is never overwritten from an unverified start', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.retset.north', JSON.stringify(['g1']));
  shared.slots.set('snowroute.v2.retired.' + JSON.stringify(['north', 'g2']), '1');
  W.hook.failReadKeys = new Set(['snowroute.v2.retset.north']); // the record's own read throws this boot: unverifiable, never absent
  await W.init();
  assert.deepEqual(JSON.parse(shared.slots.get('snowroute.v2.retset.north')), ['g1'], 'the archived generation survives: the record was not rebuilt from an empty start');
  assert.equal(shared.slots.get('snowroute.v2.retired.' + JSON.stringify(['north', 'g2'])), '1', 'and the unfolded scattered key still stands');
});

test('R1.98 a landed legacy copy whose mirror is refused rolls the anchor back: the route stays generation-less and writable this boot', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  const origGet = shared.slots.get.bind(shared.slots);
  let reads = 0;
  shared.slots.get = k => { const v = origGet(k);
    if (k === 'snowroute.v2.userpacks') { reads++; if (reads === 2) shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) })); } return v; };
  // the second legacy read is the backfill's own: the copy lands just after it, its mirror refused below
  W.hook.failKeys = new Set(['snowroute.v2.userpacks']); // and its mirror write is refused this boot
  await W.init();
  shared.slots.get = origGet;
  W.hook.failKeys = new Set();
  const rec = shared.db.get('north');
  assert.ok(!rec.gen, 'the committed anchor is rolled back when the landed copy cannot be reconciled');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.ok(!legacy.gen, 'the legacy copy stays generation-less too: the homes agree');
  await W.load('north'); await W.refresh(); await W.load('north');
  assert.equal(W.getActive().id, 'north', 'the route loads');
  assert.equal(W.stale(), false, 'and reads as the live instance, not a stranger');
  assert.doesNotThrow(() => W.saveAll(), 'and stays writable in the same boot');
});

test('R1.99 the middle path: the fold keeps the newest archived generation\'s scattered key for old-build readers, and the kept key rotates with the next retirement', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared), B = makeRoutesWorld(shared);
  const cur = { ...structuredClone(OLD_PACK), gen: 'fourth' };
  shared.db.set('north', structuredClone(cur));
  shared.routes.push(structuredClone(cur));
  shared.slots.set(TOMB_KEY, 'third');
  shared.slots.set(retiredK('first'), '1'); // retirement order: first, then second
  shared.slots.set(retiredK('second'), '1');
  const oldFence = gen => shared.slots.get(TOMB_KEY) === gen || shared.slots.get(retiredK(gen)) === '1'; // the previous build's whole fence: the tombstone or a scattered key
  await W.init();
  assert.deepEqual(retsetGens(shared.slots).sort(), ['first', 'second'], 'both generations folded into the record');
  assert.equal(shared.slots.get(retiredK('second')), '1', 'the newest archived generation keeps its scattered key');
  assert.equal(shared.slots.has(retiredK('first')), false, 'the older generation\'s scattered key is gone');
  assert.equal(oldFence('second'), true, 'an old-build tab holding the newest archived generation stays fenced');
  assert.equal(oldFence('first'), false, 'an old-build tab holding an older generation loses its fence: the ruled trade');
  const fifth = { ...structuredClone(OLD_PACK), gen: 'fifth' };
  shared.db.set('north', structuredClone(fifth)); shared.routes.push(structuredClone(fifth));
  await B.remove('north'); // retires 'fifth' and archives 'third', the standing tombstone generation
  assert.equal(shared.slots.get(retiredK('third')), '1', 'the kept key rotates to the newly archived generation');
  assert.equal(shared.slots.has(retiredK('second')), false, 'the previously kept key is released');
  assert.equal(oldFence('third'), true, 'the old-build fence follows the rotation');
});

test('R1.100 a retirement clobbered by a stale fold write survives on its durable arm and is recovered into the record at the next boot', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const A = makeRoutesWorld(shared), B = makeRoutesWorld(shared), S = makeRoutesWorld(shared), W2 = makeRoutesWorld(shared);
  const cur = { ...structuredClone(OLD_PACK), gen: 'live' };
  shared.db.set('north', structuredClone(cur));
  const vp = { ...structuredClone(OLD_PACK), gen: 'victim' };
  shared.routes.push(structuredClone(vp)); // the victim tab's row: its session loads the generation the deletion will retire
  shared.slots.set(RETSET_KEY, JSON.stringify(['base']));
  shared.slots.set(retiredK('folded'), '1'); // the migration's fold target this boot
  await S.load('north');
  assert.equal(S.getActive().gen, 'victim', 'the session holds the victim generation');
  A.hook.onLsSet = () => { B.noteRetired('north', 'victim'); B.noteRetired('north', 'after'); }; // inside the fold's record write, the other tab retires two generations and verifies both
  await A.init();
  assert.deepEqual(retsetGens(shared.slots), ['base', 'folded'], 'the stale fold write really landed: the victim is gone from the record');
  const armK = 'snowroute.v2.retarm.' + JSON.stringify(['north', 'victim']);
  assert.equal(shared.slots.get(armK), '1', 'the victim\'s durable arm stands beside the record');
  assert.equal(shared.slots.has(retiredK('victim')), false, 'and no scattered key carries it: the arm is its only fence');
  assert.equal(S.stale(), true, 'a session holding the clobbered generation is still fenced, through the arm alone');
  await W2.init();
  assert.ok(retsetGens(shared.slots).includes('victim'), 'the next boot folds the arm back into the record');
  assert.equal(shared.slots.has(armK), false, 'the arm key is pruned once its generation verifies in the record');
  assert.equal(S.stale(), true, 'the recovered generation stays fenced');
});

test('R1.101 a post-anchor legacy read that fails is retried: the landed copy is reconciled onto the anchored generation', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared), W2 = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  const origGet = shared.slots.get.bind(shared.slots);
  let reads = 0;
  shared.slots.get = k => { if (k === 'snowroute.v2.userpacks') { reads++;
      if (reads === 2) { const v = origGet(k); shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) })); return v; }
      if (reads === 3) throw new Error('transient read failure'); } return origGet(k); };
  // the backfill's own read is second: a copy lands just after it; the third, the post-anchor check, fails once
  await W.init();
  shared.slots.get = origGet;
  const rec = shared.db.get('north');
  assert.ok(rec.gen, 'the anchor stands: the retry verified the legacy home against it');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.equal(legacy.gen, rec.gen, 'the landed copy is brought onto the anchored generation: the homes agree');
  await W.load('north'); await W.refresh(); await W.load('north');
  assert.equal(W.getActive().id, 'north', 'the route loads');
  assert.equal(W.stale(), false, 'and reads as the live instance, not a stranger');
  assert.doesNotThrow(() => W.saveAll(), 'and stays writable in the same boot');
  await W2.init();
  const rec2 = shared.db.get('north');
  assert.equal(rec2.gen, rec.gen, 'the next boot inherits the settled generation');
});

test('R1.102 a post-anchor legacy read that fails twice leaves the landed mint standing in both homes, unpublished', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the drain's marker is refused: the legacy copy survives as a home
  const origGet = shared.slots.get.bind(shared.slots);
  let reads = 0;
  shared.slots.get = k => { if (k === 'snowroute.v2.userpacks') { reads++;
      if (reads === 5 || reads === 6) throw new Error('transient read failure'); } return origGet(k); };
  // the mirror's reads are third and fourth; the fifth, the post-anchor check, and its retry both fail
  await W.init();
  shared.slots.get = origGet;
  W.hook.failKeys = null;
  const rec = shared.db.get('north');
  assert.ok(rec.gen, 'the landed anchor is not taken back out on an unverified home');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.equal(legacy.gen, rec.gen, 'the mirrored copy keeps the same generation: the homes never disagree');
  await W.load('north'); await W.refresh(); await W.load('north');
  assert.equal(W.getActive().gen, rec.gen, 'after recovery the route loads on the landed generation');
  assert.equal(W.stale(), false, 'and reads as the live instance, not a stranger');
});

test('R1.103 a fold that cannot write the record leaves a pre-existing arm standing as the only fence', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared), S = makeRoutesWorld(shared);
  const vp = { ...structuredClone(OLD_PACK), gen: 'victim' };
  shared.db.set('north', structuredClone(vp));
  shared.routes.push(structuredClone(vp)); // the victim tab's row: its session loads the generation the arm fences
  shared.slots.set(RETSET_KEY, JSON.stringify(['base']));
  const armK = 'snowroute.v2.retarm.' + JSON.stringify(['north', 'victim']);
  shared.slots.set(armK, '1');
  await S.load('north');
  assert.equal(S.getActive().gen, 'victim', 'the session holds the victim generation');
  assert.equal(S.stale(), true, 'and is fenced by the pre-existing arm before the fold runs');
  W.hook.failKeys = new Set([RETSET_KEY]);
  await W.init();
  W.hook.failKeys = null;
  assert.equal(shared.slots.get(armK), '1', 'the pre-existing arm survives the failed fold');
  assert.deepEqual(retsetGens(shared.slots), ['base'], 'and the record is untouched');
  assert.equal(shared.slots.has(retiredK('victim')), false, 'and no scattered key carries it: the arm is its only fence');
  assert.equal(S.stale(), true, 'the victim session stays fenced, through the arm alone');
});

test('R1.104 a store-only mint whose legacy home stays unreadable is recovered: the anchor is undone, the homes agree', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  const origGet = shared.slots.get.bind(shared.slots);
  let reads = 0;
  shared.slots.get = k => { if (k === 'snowroute.v2.userpacks') { reads++;
      if (reads === 3) { shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) })); throw new Error('transient read failure'); }
      if (reads === 4) throw new Error('transient read failure'); } return origGet(k); };
  // no legacy copy stands at the backfill's reads: one lands during the anchor; both post-anchor reads fail
  await W.init();
  shared.slots.get = origGet;
  const rec = shared.db.get('north');
  assert.ok(!rec.gen, 'the store-only anchor is undone: no mirrored copy holds the generation, so recovery restores the pre-mint state');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.ok(!legacy.gen, 'the landed copy stays generation-less too: the homes agree');
  await W.load('north'); await W.refresh(); await W.load('north');
  assert.equal(W.getActive().id, 'north', 'the route loads');
  assert.equal(W.stale(), false, 'and reads as the live instance after recovery, not a stranger');
  assert.doesNotThrow(() => W.saveAll(), 'and stays writable in the same boot');
});

test('R1.105 a mirror whose read-back fails once is judged on a retry read: the landed mirror counts and the homes agree', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', structuredClone(OLD_PACK));
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the legacy copy stands for this boot
  const origGet = shared.slots.get.bind(shared.slots);
  let reads = 0;
  shared.slots.get = k => { if (k === 'snowroute.v2.userpacks') { reads++; if (reads === 4) throw new Error('transient read failure'); } return origGet(k); };
  // the mirror's reads are third (before its write) and fourth (the read-back): only the read-back fails, the write itself landed
  await W.init();
  shared.slots.get = origGet;
  const rec = shared.db.get('north');
  assert.ok(typeof rec.gen === 'string' && rec.gen.length > 0, 'the store record gained the anchored generation: the landed mirror was not abandoned on one failed read');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.equal(legacy.gen, rec.gen, 'the legacy copy carries the same generation: the homes agree');
  await W.load('north'); await W.refresh(); await W.load('north');
  assert.equal(W.getActive().id, 'north', 'the route loads');
  assert.equal(W.stale(), false, 'and the loaded session is writable: the two homes hold one instance');
});

test('R1.106 a same-geometry recreation landing during the disagreement anchor is never displaced by the obsolete legacy generation', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', { ...structuredClone(OLD_PACK), gen: 'stored-old' });
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: { ...structuredClone(OLD_PACK), gen: 'legacy-old' } }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the legacy copy stands for this boot
  W.hook.onGetAt = 1; // the backfill's verification read: the recreation lands inside it
  W.hook.onGetN = () => { shared.db.set('north', { ...structuredClone(OLD_PACK), gen: 'replacement' });
    shared.slots.set('snowroute.v2.userpacks', JSON.stringify({}));
    shared.slots.set('snowroute.v2.instreg.north', 'replacement'); };
  await W.init();
  const rec = shared.db.get('north');
  assert.equal(rec.gen, 'replacement', 'the recreation keeps its own generation: the obsolete legacy generation never displaces it');
  assert.equal(shared.slots.get('snowroute.v2.instreg.north'), 'replacement', 'the witness keeps the recreation announcement');
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks') || '{}');
  assert.ok(!('north' in legacy), 'the removed legacy home stays removed');
});

test('R1.107 a same-geometry recreation landing in the legacy home during the mirror is never stamped with the stored generation', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const W = makeRoutesWorld(shared);
  shared.db.set('north', { ...structuredClone(OLD_PACK), gen: 'stored-old' });
  shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: structuredClone(OLD_PACK) }));
  W.hook.failKeys = new Set(['snowroute.v2.userpacks.migrated']); // the legacy copy stands for this boot
  W.hook.onGetAt = 1; // the mirror arm's verification read: the recreation lands in the legacy home inside it
  W.hook.onGetN = () => { shared.slots.set('snowroute.v2.userpacks', JSON.stringify({ north: { ...structuredClone(OLD_PACK), gen: 'replacement' } }));
    shared.slots.set('snowroute.v2.instreg.north', 'replacement'); };
  await W.init();
  const legacy = JSON.parse(shared.slots.get('snowroute.v2.userpacks')).north;
  assert.equal(legacy.gen, 'replacement', 'the legacy recreation keeps its own generation: the stored generation is never stamped over it');
  assert.equal(shared.db.get('north').gen, 'stored-old', 'the store record stands untouched');
  assert.equal(shared.slots.get('snowroute.v2.instreg.north'), 'replacement', 'the witness keeps the recreation announcement');
});

test('G1.22 conflicting coordinates cannot interrupt a confirmed sparse run at the anchor timestamp', () => {
  for (const dt of [5000, 6000]) {
    const points = [0, 40, 80, 120].map((m, i) => [dt * i, 44 + m / 111320, 5, 40000 / dt]);
    const base = gpsRun(points, 44.01);
    for (const m of [0, 120, 500]) {
      const replay = [...points];
      replay.splice(3, 0, [2 * dt + 50, 44 + m / 111320, 5, 40000 / dt, 2 * dt]);
      const r = gpsRun(replay, 44.01);
      for (const k of ['meters', 'restored', 'trail', 'saved', 'coveredIdx']) assert.deepEqual(r[k], base[k], k);
    }
  }
});

test('G1.23 frequent fixes retain measured reversing distance and survive adoption', () => {
  for (const axis of [0, 1]) {
    const path = Array.from({ length: 61 }, (_, i) => {
      const p = [0, 0];
      p[axis] = (6 - Math.abs(i % 12 - 6)) * 40 / 6;
      return p;
    });
    const r = guideRun(path, 1000);
    assert.ok(Math.abs(r.meters - 400) <= 40, 'ten passes within 10%: ' + r.meters);
    assert.equal(r.meters, r.restored);
    assert.deepEqual(r.saved, []);
  }
});

test('R1.108 a previous-build writer sees a changed registration after three deletes, and the replacement stays writable', async () => {
  const shared = { db: new Map(), slots: new Map(), routes: [] };
  const B = makeRoutesWorld(shared);
  const key = 'snowroute.v2.instreg.north';
  for (const gen of ['first', 'second', 'third', 'fourth']) {
    const row = { ...structuredClone(OLD_PACK), gen };
    shared.routes.push(row);
    shared.db.set('north', structuredClone(row));
    shared.slots.set(key, gen);
    if (gen === 'fourth') break;
    await B.remove('north');
    assert.equal(shared.db.has('north'), false);
    assert.equal(shared.slots.get(TOMB_KEY), gen);
    if (gen === 'third') {
      assert.equal(shared.slots.has(retiredK('first')), false);
      const reg = shared.slots.get(key);
      assert.ok(reg && !['first', 'second', 'third'].includes(reg), 'a previous build must reject the old writer');
    }
  }
  const C = makeRoutesWorld(shared);
  await C.load('north');
  assert.equal(C.stale(), false);
  assert.equal(C.getActive().gen, 'fourth');
});

test('R1.109 migration writes one record per route and settled boots leave storage alone', async () => {
  const slots = new Map(), shared = { db: new Map(), slots, routes: [] };
  const generations = Array.from({ length: 100 }, (_, i) => 'copy-' + i);
  for (const g of generations) slots.set(retiredK(g), '1');
  const writes = [], removals = [];
  slots.set = (k, v) => { writes.push(k); return Map.prototype.set.call(slots, k, v); };
  slots.delete = k => { removals.push(k); return Map.prototype.delete.call(slots, k); };
  await makeRoutesWorld(shared).init();
  assert.deepEqual(retsetGens(slots), generations);
  assert.equal(writes.filter(k => k === RETSET_KEY).length, 1);
  assert.ok(removals.length <= generations.length * 2);
  await makeRoutesWorld(shared).init();
  writes.length = removals.length = 0;
  await makeRoutesWorld(shared).init();
  assert.deepEqual([...writes, ...removals].filter(k => k.startsWith('snowroute.v2.ret')), []);
  assert.deepEqual(retsetGens(slots), generations);
});

test('G1.24 reversing distance follows measurement time under delayed callbacks', () => {
  for (const axis of [0, 1]) for (const dt of [1000, 5000, 6000]) {
    const steps = dt === 1000 ? 6 : 1;
    const points = Array.from({ length: 10 * steps + 1 }, (_, i) => {
      const p = [0, 0];
      p[axis] = (steps - Math.abs(i % (2 * steps) - steps)) * 40 / steps;
      const [lat, lng] = guidePt(...p);
      return [i * dt, lat, 5, i ? 40000 / steps / dt : null, i * dt, lng];
    });
    const base = gpsRun(points, 44.01);
    assert.ok(Math.abs(base.meters - 400) <= 40);
    for (const delay of [50, 200, 900]) {
      const r = gpsRun(points.map(([t, ...rest], i) => [t + (i % 2) * delay, ...rest]), 44.01);
      assert.equal(r.meters, base.meters, axis + '/' + dt + '/' + delay);
      assert.equal(r.restored, r.meters);
      assert.deepEqual(r.saved, []);
      assert.deepEqual(r.coveredIdx, base.coveredIdx);
    }
  }
});

test('G1.25 a repeat cannot move the live estimate or split motion when speed varies or is absent', () => {
  for (const speed of [8, null, 6.8]) for (const dt of [5000, 6000]) {
    const pts = [0, 40, 80, 120].map((m, i) => [dt * i, 44 + m / 111320, 5, speed]);
    const before = pts.slice(0, 3);
    const base = gpsRun(pts, 44.01);
    assert.ok(base.meters > 110);
    for (const acc of [3, 5, 180]) {
      const injected = [...before, [dt * 2 + 50, 44 + 500 / 111320, acc, 0, dt * 2]];
      assert.deepEqual(gpsRun(injected, 44.01).gpsPos, gpsRun(before, 44.01).gpsPos);
      const r = gpsRun([...injected, pts[3]], 44.01);
      for (const k of ['meters', 'restored', 'trail', 'saved', 'coveredIdx', 'gpsPos']) assert.deepEqual(r[k], base[k], k);
    }
  }
});

test('G1.26 conflicting repeats cannot move either filter during small steps or a pause', () => {
  for (const pace of [0, 1, 3, 4, 6, 8]) for (const acc of [3, 5, 10, 20]) for (const speed of [pace, null]) {
    const fix = i => [i * 1000, 44 + pace * i / 111320, acc, speed];
    const first = Array.from({ length: 11 }, (_, i) => fix(i));
    const rest = [13, 14, 15, 16].map(fix);
    const conflict = [10020, 44 + 500 / 111320, acc, speed, 10000];
    const injected = [...first, conflict];
    const a = gpsRun(first, 44.01), b = gpsRun(injected, 44.01);
    assert.deepEqual(b.gpsPos, a.gpsPos);
    const clean = gpsRun(first.concat(rest), 44.01), replay = gpsRun(injected.concat(rest), 44.01);
    if (pace >= 3) assert.ok(clean.meters > pace * 12);
    else if (!pace) assert.equal(clean.meters, 0);
    assert.deepEqual(replay, clean, [pace, acc, speed].join('/'));
  }
});

test('R1.110 stale start, cancel and GPS callbacks cannot reach direct writers', async () => {
  for (const mode of ['generation', 'run', 'ended', 'unreadable']) {
    const w = makeRoutesWorld(), row = { ...structuredClone(OLD_PACK), gen: 'one' };
    const reg = 'snowroute.v2.instreg.north', run = 1700000000000;
    w.db.set('north', row); w.routes.push(row); w.slots.set(reg, 'one');
    await w.load('north');
    const rk = w.LSactual();
    w.slots.set(rk.start, String(run)); w.resume(run);
    assert.equal(w.stale(), false);
    const fixes = [[0,44,5,8],[15000,44.002,5,8],[17000,44.0021,5,8]];
    assert.ok(gpsRun(fixes, 44.01, 0, w.stale).saved.length);
    if (mode === 'generation') w.slots.set(reg, 'two');
    if (mode === 'run') w.slots.set(rk.start, String(run + 3000));
    if (mode === 'ended') w.slots.delete(rk.start);
    if (mode === 'unreadable') w.hook.failReadKeys = new Set([rk.start]);
    for (const k of [rk.snap, rk.rundist, rk.rundist2, rk.sess]) w.slots.set(k, 'replacement');
    const before = new Map(w.slots);
    assert.equal(w.stale(), true);
    w.cancelStart();
    assert.ok(!w.calls.includes('end'));
    w.startClean();
    const blocked = gpsRun(fixes, 44.01, 0, w.stale);
    assert.deepEqual(blocked.saved, []); assert.deepEqual(blocked.trail, []);
    assert.ok(!w.calls.includes('begin'));
    assert.deepEqual(w.slots, before);
  }
});

test('P1.11 legacy live and archived photo references require disclosure before restore', async () => {
  const notes = JSON.parse(JSON.parse(plainBackup('lost')).routes.north.notes);
  for (const data of [{ 'snowroute.v4.notes': JSON.stringify(notes) }, { 'snowroute.v2.history': JSON.stringify([{ notes }]) }]) {
    const w = makeImportWorld();
    const file = new Blob([JSON.stringify({ app: 'snowroute-backup', v: 1, data })]);
    await w.importBackup(file);
    assert.equal(w.confirms.length, 1);
    assert.equal(w.restores.length, 0);
    w.confirms[0].onKeep();
    assert.equal(w.restores.length, 0);
    w.store.set('lost', { blob: new Blob(['valid-image']) });
    await w.importBackup(file);
    assert.equal(w.restores.length, 1);
    assert.equal(w.restores[0][5].has('lost'), true);
  }
});

test('P1.12 export discloses unreadable photos while round-tripping good bytes', async () => {
  const world = Function('phGet', `
    const UP_READ_FAILED = {}, parseJ = JSON.parse;
    const decodePhoto = async b => {
      const value = await b.text();
      if (value === 'throws') throw Error('decode failed');
      return value === 'good' ? {src:{}} : null;
    };
    ${extractFn(app4src,'function backupPhotoIds(')}
    ${extractFn(app4src,'function photoRecordUsable(')}
    ${extractFn(app4src,'async function photoBlobUsable(')}
    ${seg('app4','async function buildBackupPackage(', 'function backupObj(')}
    return {buildBackupPackage,zipRead};
  `)(async id => ({blob:new Blob([id === 'zero' ? '' : id])}));
  const refs = ['broken','zero','throws','good'].map(id => ({k:'photo',id}));
  const json = JSON.stringify({v:2,routes:{north:{notes:JSON.stringify({Main:refs})}}});
  const pkg = await world.buildBackupPackage(json);
  assert.equal(pkg.missing, 3);
  const files = await world.zipRead(pkg.blob);
  assert.deepEqual([...files.keys()], ['snowroute-backup.json','photos/good.jpg']);
  assert.equal(await files.get('photos/good.jpg').text(), 'good');
});

test('G1.27 seeded delayed and duplicate GPS callbacks preserve motion on arbitrary bearings', () => {
  let seed = 1356;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let n = 0; n < 128; n++) {
    const angle = random() * 2 * Math.PI, pace = 0.6 + random() * 9;
    const interval = 500 + Math.floor(random() * 1300);
    const pts = Array.from({length: 19}, (_, i) => {
      const t = i * interval, m = (6 - Math.abs(i % 12 - 6)) * pace * interval / 1000;
      const [lat, lng] = guidePt(m * Math.sin(angle), m * Math.cos(angle));
      return [t + Math.floor(random() * 300), lat, 3 + random() * 15, random() < 0.4 ? null : pace, t, lng];
    });
    const injected = pts.flatMap((p, i) => i < 2 || i % 3 ? [p] : [p, [p[0] + 20, 44.005, 4, 0, p[4], -79]]);
    assert.deepEqual(gpsRun(injected, 44.01), gpsRun(pts, 44.01), 'seed 1356 case ' + n);
  }
});

test('G1.28 ten 40 m passes retain distance when steps fall inside the accuracy radius', () => {
  for (const axis of [0, 1]) for (const speed of [1, 2, 4, 8]) for (const acc of [5, 10, 15]) for (const reported of [speed, null]) {
    const steps = 40 / speed;
    const points = Array.from({ length: 10 * steps + 1 }, (_, i) => {
      const p = [0, 0];
      p[axis] = (steps - Math.abs(i % (2 * steps) - steps)) * speed;
      const [lat, lng] = guidePt(...p);
      return [i * 1000 + (i % 2) * 200, lat, acc, reported, i * 1000, lng];
    });
    const r = gpsRun(points, 44.01);
    assert.ok(Math.abs(r.meters - 400) <= 40, [axis, speed, acc, reported, r.meters].join('/'));
    assert.equal(r.meters, r.restored);
    assert.deepEqual(r.saved, []);
  }
});
