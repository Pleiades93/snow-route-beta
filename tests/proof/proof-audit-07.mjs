import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractFn } from '../browser/extract-fn.mjs';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const part = name => read('parts/' + name + '.js');

const src = part('app3'), allocated = [], released = [];
let finish;
const [tile,clear] = Function('document','URL','phGet','UP_READ_FAILED','fmtClock',
  extractFn(src,'function photoTile(') + extractFn(src,'function revokeTileUrls(') +
  ';return [photoTile,revokeTileUrls]')({
    createElement:()=>({appendChild(){},addEventListener(){}})
  }, {createObjectURL:b=>{allocated.push(b);return 'blob:photo';},revokeObjectURL:u=>released.push(u)},
  ()=>new Promise(r=>{finish=r;}), Symbol(),()=> '10:00');
for(const live of [false,true]){
  const t=tile({id:'one',at:1},()=>{}), root={querySelectorAll:()=>[t]};
  t.isConnected=live;
  if(!live)clear(root);
  finish({blob:new Blob(['photo'])});
  await Promise.resolve();
  assert.equal(allocated.length, Number(live));
  clear(root);clear(root);
  assert.equal(released.length,Number(live));
}

console.log('PASS: detached photo tiles allocate no URL and live tiles release once');
const pending = [], view = {classList:{remove(){}},style:{},removeAttribute(){}};
const open = Function('$','phGet','URL','pvDisarm','UP_READ_FAILED',
  'let pvCtx,pvRef,pvUrl;'+extractFn(src,'function openPhotoPreview(')+';return openPhotoPreview')(
  ()=>view,()=>new Promise(r=>pending.push(r)),{createObjectURL:b=>b},()=>{},Symbol());
const same = {id:'same'};
open(()=>[],same,()=>{});
open(()=>[],same,()=>{});
pending[1]({blob:'new'});
await Promise.resolve();
pending[0]({blob:'old'});
await Promise.resolve();
assert.equal(view.src,'new');
