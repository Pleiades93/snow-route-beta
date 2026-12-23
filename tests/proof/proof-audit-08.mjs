import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractFn } from '../browser/extract-fn.mjs';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const part = name => read('parts/' + name + '.js');

const src = part('app3');
const obj = Function('STREETSET','PRIMARIES','photoRefs',
  'return {'+extractFn(src,'streetKeysOf(items) {')+','+extractFn(src,'detail(h) {')+'}')(
  new Set(['A','B']),new Set(),()=>[]);
let calls = 0;
Object.assign(obj,{dur:()=>null, workM:()=>0, paceKm:()=>null, noteLines:()=>[], count:()=>{calls++;return 2;}});
const detail = obj.detail({items:{A:null,B:'2026-01-01',Removed:'2025-01-01'}});
assert.equal(detail.count,2);
assert.deepEqual(detail.streets.map(s=>s.name),['B','A']);
assert.equal(obj.detail({items:{Removed:null}}).count,0);
assert.equal(calls,0);

console.log('PASS: clean detail reuses filtered order without a second count pass');
