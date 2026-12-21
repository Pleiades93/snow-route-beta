import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractFn } from '../browser/extract-fn.mjs';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const part = name => read('parts/' + name + '.js');

const src = part('engine');
const calls = [], sources = new Map();
const make = id => ({setData: data => calls.push([id,structuredClone(data.features)])});
const base = ['centres','bands','edges','fills','fades'];
const selection = ['sel','selBand','selFill','selFades','selGlow'];
const cur = {};
for (const id of [...base,...selection]) { sources.set(id,make(id)); cur[id]={features:[]}; }
const push = Function('GLM','CUR','buildSelGlow','managePulse',
  src.slice(src.indexOf('function pushSources('),src.indexOf('/** @type {(p: AnyPoint)')) +
  ';return [pushSources,pushSelSources]')({getSource:id=>sources.get(id)},cur,()=>cur.selGlow,()=>{});
const flush = i => {calls.length=0;push[i]();return calls.map(([id])=>id);};
assert.deepEqual(flush(0),[...base,...selection]);
assert.deepEqual(flush(0),base);
for(const id of selection) cur[id].features=[{winner:2},{winner:1}];
assert.deepEqual(flush(1),selection);
for(const [,features] of calls) assert.deepEqual(features,[{winner:2},{winner:1}]);
for(const id of selection) cur[id].features=[];
assert.deepEqual(flush(0),[...base,...selection]);
assert.deepEqual(flush(1),[]);
sources.set('sel',make('sel'));
assert.deepEqual(flush(1),['sel']);

console.log('PASS: empty selection skips preserve source order and first clear');
