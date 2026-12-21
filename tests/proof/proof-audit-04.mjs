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
const run = Function('points', constants + '\n' + extractFn(app,'function distM(') +
  src.slice(src.indexOf('let kf = null'),src.indexOf('let facingDeg')) +
  src.slice(src.indexOf('let covSetsFor'),src.indexOf('let weakToastAt')) +
  accept + `
const noop=()=>{},fixLogRaw=noop,fixLogOut=noop,renderTick=noop,startRenderLoop=noop,updateHeading=noop,dispHoldFix=noop,snapFix=noop,setSpdNum=noop,map=null,routeBox=null,PERSIST={flush:noop},markDirty=noop,streetComplete=()=>false;
let lastFixTs=0,lastGood,lastFixAt,gpsAccM,gpsDenied,lastFixSpd,gpsPos,dispPos,dispOff,offRouteArmed,runStart=1000000,gpsFromRun=true,trail=[],coveredIdx={},STREETNAMES=['Main','Side'],SAMPLES={Main:[[44,-79]],Side:[[44.001,-79]]};
let clock=runStart; const Date={now:()=>clock};
const RUNDIST={cur:{run:runStart,m:0},bank:noop,${record}};
for(const [dt,latitude,accuracy,speed=null] of points){
  clock=runStart+dt;
  acceptFix({timestamp:clock,coords:{latitude,longitude:-79,accuracy,speed,heading:null}});
}
return {trail,meters:RUNDIST.cur.m,coveredIdx,gpsPos};`);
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
