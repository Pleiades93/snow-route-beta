import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractFn } from '../browser/extract-fn.mjs';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const part = name => read('parts/' + name + '.js');

const app = part('app1'), packs = part('create-packs');
const code = ['MLAT'].map(k => app.split('\n').find(l => l.startsWith('const ' + k))).join('\n') + '\n' +
  ['distM','ptSegM','segLenM'].map(k=>extractFn(app,'function '+k+'(')).join('\n') +
  app.slice(app.indexOf('function stitch'),app.indexOf('function computeStretches')) +
  packs.slice(packs.indexOf('const BOUNDARY_FADE_M'),packs.indexOf('function normalizePack('));
const compute = Function(code + `
return (roads, city, reuse) => {
  const be = computeBoundaryEnds(roads, city);
  return [be, reuse ? deadEndsFromBoundary(roads, city, be) : computeDeadEnds(roads, city)];
};`)();
assert.match(part('create-save'), /deadEndsFromBoundary\(roads, all, be\)/);
const roads = Function(part('data') + ';return ROUTE_PACKS[0].roads')();
const city = JSON.parse(read('packs/vaughan.json')).streets;
const times = [[],[]];
for (let i=0; i<6; i++) {
  const results = [];
  for (const k of (i%2 ? [1,0] : [0,1])) {
    const start = performance.now();
    results[k] = compute(roads,city,k);
    if (i) times[k].push(performance.now()-start);
  }
  assert.deepEqual(results[0],results[1]);
}
console.log('Vaughan median milliseconds, separate and reused', times.map(a=>Math.round(a.sort((x,y)=>x-y)[2])));
let seed = 710;
function rand(){ seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
for(let k=0;k<50;k++){
  const all={}, selected={};
  for(let i=0;i<36;i++){
    let pt=[44+rand()*.004,-79+rand()*.004];
    all['Road '+i]=[Array.from({length:4},()=>pt=[pt[0]+rand()*.001-.0005,pt[1]+rand()*.001-.0005])];
    if(i<8)selected['Road '+i]=all['Road '+i];
  }
  assert.deepEqual(compute(selected,all,0), compute(selected,all,1));
}

console.log('PASS: boundary reuse preserves complete endpoint records');
