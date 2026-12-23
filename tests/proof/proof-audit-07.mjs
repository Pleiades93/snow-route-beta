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

console.log('PASS: out-of-order preview completions keep the newest photo');

// live delete order: note change commits before the only copy of
// the bytes is deleted; a failed save keeps both
{
  const order = [], banners = [];
  let saveOk = false;
  const notes = { Velmar: [{ k: 'photo', id: 'p1', at: 'x', gps: null }] };
  const del = Function('notes','phDel','saveAllWarned','showBanner',
    extractFn(src,'function withoutPhoto(') + extractFn(src,'async function deleteLivePhoto(') + ';return deleteLivePhoto')(
    notes,
    async id => { order.push('bytes:' + id); },
    () => { order.push('save'); return { ok: saveOk }; },
    (...a) => banners.push(a));
  await del('Velmar', 'p1');
  assert.deepEqual(order, ['save'], 'a failed save must not reach the byte delete');
  assert.equal(notes.Velmar.length, 1, 'the in-memory reference is restored');
  assert.equal(banners[0][0], 'Delete not saved');
  saveOk = true;
  await del('Velmar', 'p1');
  assert.deepEqual(order, ['save', 'save', 'bytes:p1'], 'the bytes go only after a committed save');
  assert.equal(notes.Velmar, undefined, 'the reference is gone once the delete commits');
  console.log('PASS: live photo delete saves the note change before deleting bytes');
}
