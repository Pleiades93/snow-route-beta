import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

function summarize(values, minimum) {
  assert(Array.isArray(values) && values.length >= minimum, 'incomplete sample set');
  const sorted = [...values].sort((a,b) => a-b);
  assert(sorted.every(n => Number.isFinite(n) && n >= 0), 'invalid measurement');
  const n = sorted.length;
  return { n, median: (sorted[Math.floor((n-1)/2)] + sorted[Math.floor(n/2)]) / 2,
    p95: sorted[Math.ceil(0.95*n)-1] };
}

export function assess(data, sha) {
  assert.match(sha, /^[0-9a-f]{40}$/);
  assert.equal(data.sha, sha, 'wrong build');
  for (const key of ['device','ios','beta','evidence']) {
    assert(typeof data[key] === 'string' && data[key].trim(), 'missing ' + key);
  }
  const cold = summarize(data.coldMs,20), warm = summarize(data.warmMs,20);
  const mark = summarize(data.markMs,100);
  for (const key of ['gpsMinutes','droppedFrames','peakMemoryMB','batteryUsedPct','lostRecords',
    'falseReady','errors','longMarkTasks']) {
    assert(Number.isFinite(data[key]) && data[key] >= 0, 'invalid ' + key);
  }
  assert(data.gpsMinutes >= 30 && data.peakMemoryMB > 0 && data.batteryUsedPct <= 100);
  const blockers = [];
  for (const key of ['offlineLaunch','restoreMatches','gpsMatches','launchMatches','mapMatches','photosMatch']) {
    assert.equal(typeof data[key], 'boolean', 'missing verdict for ' + key);
    if (!data[key]) blockers.push(key);
  }
  for (const key of ['lostRecords','falseReady','errors','longMarkTasks']) if (data[key]) blockers.push(key);
  if (mark.p95 >= 100) blockers.push('mark p95');
  return { cold, warm, mark, blockers };
}

if (process.env.NODE_TEST_CONTEXT) {
  test('synthetic checks reject missing measurements, regressions and a stale build', () => {
    const sha = 'a'.repeat(40);
    const d = { sha, device:'fixture',ios:'fixture',beta:'fixture',evidence:'fixture',
      coldMs:Array(20).fill(1),warmMs:Array(20).fill(2),markMs:Array.from({length:100},(_,i)=>i+1),
      gpsMinutes:30,droppedFrames:0,peakMemoryMB:1,batteryUsedPct:0,lostRecords:0,falseReady:0,
      errors:0,longMarkTasks:0,offlineLaunch:true,restoreMatches:true,gpsMatches:true,
      launchMatches:true,mapMatches:true,photosMatch:true };
    const result = assess(d,sha);
    assert.deepEqual(result.mark,{n:100,median:50.5,p95:95});
    assert.deepEqual(result.blockers,[]);
    assert.throws(()=>assess(d,'b'.repeat(40)));
    for (const patch of [{coldMs:[]},{warmMs:[null,...d.warmMs]},{gpsMinutes:29},{gpsMatches:null}]) {
      assert.throws(()=>assess({...d,...patch},sha));
    }
    const bad = assess({...d,restoreMatches:false,falseReady:1,markMs:Array(100).fill(100)},sha);
    assert.deepEqual(bad.blockers,['restoreMatches','falseReady','mark p95']);
  });
} else if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const report = assess(JSON.parse(readFileSync(process.argv[2],'utf8')),process.argv[3]);
  console.log(JSON.stringify(report,null,2));
  if (report.blockers.length) process.exitCode = 1;
}
