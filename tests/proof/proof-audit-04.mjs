import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractFn } from '../browser/extract-fn.mjs';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const part = name => read('parts/' + name + '.js');

const src = part('app3'), app = part('app1');
const accept = extractFn(src, 'function acceptFix(');
const record = extractFn(src, 'record(newPt) {');
const constants = ['MLAT','GPS_ACCURACY_M','GPS_STILL_MPS','TRAIL_WINDOW_S','COV_RADIUS_M']
  .map(k => app.split('\n').find(l => l.startsWith('const ' + k + ' ='))).join('\n');
const run = Function('points','failMarker=false','anchor=null', constants + '\n' + extractFn(app,'function distM(') + extractFn(app,'function trailSegments(') + extractFn(app,'function saveSess(') +
  extractFn(src,'function trailKm(') + extractFn(src,'function buildSnap(') + extractFn(part('app4'),'function buildGpx(') +
  src.slice(src.indexOf('let kf = null'),src.indexOf('let facingDeg')) +
  src.slice(src.indexOf('let covSetsFor'),src.indexOf('let weakToastAt')) +
  accept + `
const activeInstanceStale=()=>false;
const noop=()=>{},fixLogRaw=noop,fixLogOut=noop,renderTick=noop,startRenderLoop=noop,updateHeading=noop,dispHoldFix=noop,snapFix=noop,setSpdNum=noop,map=null,routeBox=null,
PERSIST={flush:noop,fenced:()=>false},markDirty=noop,streetComplete=()=>false;
let lastFixTs=0,lastGood,lastFixAt,gpsAccM,gpsDenied,lastFixSpd,gpsPos,dispPos,dispOff,offRouteArmed,runStart=1000000,gpsFromRun=true,trail=[],coveredIdx={},STREETNAMES=['Main','Side'],SAMPLES={Main:[[44,-79]],Side:[[44.001,-79]]};
let clock=runStart; class Date extends globalThis.Date {static now(){return clock;}}
let trailSessions=[],saved=[],attempts=0;
const lsGet=()=>null,LS={sess:'sess'}, storeOk=()=>({ok:true}), storeFail=()=>({ok:false});
function lsSet(k,v){ attempts++; if(failMarker && attempts===1) return false; saved=JSON.parse(v); return true; }
const RUNDIST={cur:{run:runStart,m:0,end:anchor},bank:noop,${record},${extractFn(src,'adopt() {')},${extractFn(src,'distance() {')},${extractFn(src,'reset() {')}};
let runSnap=null,histOpen=false,cleanIdx=null,cleanDelArmed=false,cleanDelArmedAt=NaN,cleanDelTimer=0,noteFor=null;
const $=()=>({classList:{add:noop}});
const RUN={${extractFn(src,'switchReset() {')}};
for(const st of points){
  if(!Array.isArray(st)){
    if(st.run){ runStart=st.run; RUNDIST.cur={run:runStart,m:0,end:null}; trail=trail.filter(p=>(p[2]||0)>=Math.floor(runStart/1000)); }
    else if(st.switch) RUN.switchReset();
    continue;
  }
  const [dt,latitude,accuracy,speed=null,fixTime=dt]=st;
  clock=1000000+dt;
  acceptFix({timestamp:1000000+fixTime,coords:{latitude,longitude:-79,accuracy,speed,heading:null}});
}
trailSessions=saved;
const meters=RUNDIST.cur.m;
RUNDIST.adopt();
const doneSet=new Set(['Main']),doneTsSorted=()=>[],doneVia={},doneTimes={},notes={},BOARD={sidesCopy:()=>({p:{}})},totalWorkM=()=>0,geoFingerprint=()=>'',gpsGapRuns=new Map();
return {trail,meters,coveredIdx,gpsPos,restored:RUNDIST.cur.m,gpx:buildGpx(),archive:buildSnap().km,saved};`);
const weak = [[0,44,5],[11000,44.001,180]];
assert.equal(run(weak).gpsPos[0],44.001);
const result = run([...weak,[12000,44,5]]);
assert.equal(result.meters,0);
assert.equal(result.trail.length,2);
assert.deepEqual(result.coveredIdx.Main,[0]);
assert(!result.coveredIdx.Side?.length);
const slow = run([[0,44,5],[5000,44.00004,5],[4000,44.001,5],[6000,44.00004,5,0]]);
assert.equal(slow.trail.length,2);
assert(slow.meters > 0 && slow.meters < 6);

console.log('PASS: weak reacquisition stays display only and slow travel resumes');

// protection no longer depends on the weak fix arriving: the uncertainty is judged from measurement stamps and plausible travel
const suppressed = run([[0,44,5],[9999,44.001,180],[12000,44.001,5],[13000,44,5]]);
assert.equal(suppressed.meters,0,'a weak fix inside the suppression window still arms protection');
assert(!suppressed.coveredIdx.Side?.length);
assert.equal(suppressed.trail.length,2);
const silent = run([[0,44,5],[12000,44.001,5],[13000,44,5]]);
assert.equal(silent.meters,0,'a far fix after silence with no weak callback must confirm before recording');
assert(!silent.coveredIdx.Side?.length);
const equalStamps = run([[0,44,5],[9999,44.001,180],[12000,44.001,5,null,11000],[13000,44,5,null,11000]]);
assert.equal(equalStamps.meters,0,'equal measurement stamps cannot price a bounce on the unguarded path');
assert(!equalStamps.coveredIdx.Side?.length);
const confirmedReturn = run([[0,44,5],[11000,44.001,180],[12000,44.001,5],[13000,44.001,5],[14000,44,5]]);
assert.equal(confirmedReturn.meters,0,'a one-second return after a confirmed reacquisition prices nothing');
const anchoredSuppressed = run([[0,44,5],[9999,44.001,180],[12000,44.001,5],[13000,44,5]], false, [44,-79,1000]);
assert.equal(anchoredSuppressed.meters,0,'a restored counter anchor gets the same protection');
const midBand = run([[0,44,5],[5000,44.001,180],[9000,44.001,5],[10000,44,5]]);
assert.equal(midBand.meters,0,'a suppressed weak fix arms protection even inside the plausible-travel band');
assert(!midBand.coveredIdx.Side?.length);
console.log('PASS: protection derives from measurement time, not from the weak fix arriving');

const jump = [...weak,[12000,44.001,5,null,11001]];
const bounce = run([...jump,[13000,44,5,null,11002]]);
assert.equal(bounce.meters,0,'a single unreliable jump after weak GPS must not add distance');
assert(!bounce.coveredIdx.Side?.length);
assert.equal(bounce.trail.length,2);
const duplicate = run([...jump,[13000,44.001,5,null,11001]]);
assert(!duplicate.coveredIdx.Side?.length,'the same measurement cannot confirm itself');
const oneMs = run([...jump,[13000,44.001,5,null,11002]]);
assert.equal(oneMs.meters,0,'a fix measured 1 ms after the candidate must not price distance');
assert(!oneMs.coveredIdx.Side?.length,'a fix measured 1 ms after the candidate cannot confirm it');
const far = run([...weak,[12000,44.006,5]]);
assert.equal(far.meters,0);
const tunnel = run([...jump,[13000,44.001,5],[15000,44.00104,5]]);
assert(tunnel.meters > 0 && tunnel.meters < 6);
assert.deepEqual(tunnel.coveredIdx.Side,[0]);
assert.equal(tunnel.restored,tunnel.meters);
assert.equal(tunnel.archive,0);
assert.equal(tunnel.gpx.match(/<trkseg>/g).length,2);
const retry = run([...jump,[13000,44.001,5],[14000,44.001,5],[15000,44.00104,5]],true);
assert(retry.meters > 0 && retry.meters < 6);
assert.equal(retry.restored,retry.meters);
assert.equal(retry.gpx.match(/<trkseg>/g).length,2);


const secondWeak = run([...jump,[13000,44.001,5],[14000,44.001,180],[15000,44.001,5],[16000,44.001,5]],true);
assert.equal(secondWeak.meters,0);
assert.equal(secondWeak.restored,0);
assert.equal(secondWeak.gpx.match(/<trkseg>/g).length,2);
const anchored = run([[11000,44.001,180],[12000,44.001,5],[12500,44.001,5],[13000,44.001,5]], false,[44,-79,1012]);
assert.equal(anchored.meters,0);
assert.deepEqual(anchored.trail,[[44.001,-79,1013]]);
const stale = run([...jump,[23000,44.001,5],[24000,44,5]]);
assert.equal(stale.meters,0);
assert(!stale.coveredIdx.Side?.length);
const reverse = run([...weak,[12000,43.99996,5],[13000,44,5]]);
assert(reverse.meters>0 && reverse.meters<10);
console.log('PASS: distant reacquisition needs independent confirmation and a durable trail break');

// (i) candidate pending when run 2 starts: no leak across runs.
const crossRun = run([...weak,[12000,44.001,5,null,11001],{run:1020000},[21000,44.001,5,null,21000],[22000,44.00104,5,null,22000]]);
assert.deepEqual(crossRun.saved,[],'recovery candidate leaked across a run boundary: a boundary was written into the new run');
assert(crossRun.meters > 0 && crossRun.meters < 6,'the new run prices only its own movement');
assert.equal(crossRun.trail.length,2); // the new run's window evicts run 1's point; both run-2 fixes record
// (ii) candidate pending at a route switch: the switch drops it.
const switched = run([...weak,[12000,44.001,5,null,11001],{switch:1},[13000,44.001,5,null,11002]]);
assert.deepEqual(switched.saved,[],'a candidate from before a route switch confirmed and wrote a boundary');
const rearmed = run([...weak,[12000,44.001,5,null,11001],{switch:1},[13000,44.001,5,null,11002],[24000,44.001,180,null,24000],[25000,44.002,5,null,24001],[26000,44.002,5,null,26000]]);
assert.equal(rearmed.saved.length,1,'recovery re-armed after a route switch writes exactly one boundary on its own confirmation');
console.log('PASS: recovery state does not leak across runs or route switches');

// (iii) cancelStart drops session markers at/after the run start.
const runCancel = Function(constants + '\n' + extractFn(app,'function distM(') + extractFn(app,'function trailSegments(') +
  extractFn(src,'function cancelStart(') + `
const activeInstanceStale=()=>false;
const noop=()=>{};
let runStart=1000000,gpsFromRun=true,runSnap=null,trail=[[43.999,-79,900],[44,-79,1000],[44.001,-79,1013]],trailSessions=[900,1000,1012];
const BOARD={restore:noop,revertRunMarks:noop},RUN={end:()=>{runStart=0;}},PERSIST={flush:noop,fenced:()=>false};
const parseJ=(s,d)=>d,lsGet=()=>null,LS={snap:'snap'},validateSnap=()=>null,markDirty=noop,saveAllWarned=()=>({ok:true}),stopGps=noop,renderPanel=noop,renderStreets=noop,updateCount=noop,syncWake=noop,window={};
cancelStart();
return {trail,trailSessions,segs:trailSegments(trail,trailSessions).length};`);
const cancelled = runCancel();
assert.deepEqual(cancelled.trailSessions,[900],'cancelStart must drop the recovery boundary at/after the run start');
assert.deepEqual(cancelled.trail,[[43.999,-79,900]],'cancelStart keeps only pre-start trail points');
assert.equal(cancelled.segs,1,'the trail left after cancel is a single segment');
console.log('PASS: cancelStart drops the recovery boundary and leaves a consistent trail');
