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

// Commit reference removal before deleting bytes; preserve both when saving fails.
{
  const order = [], banners = [];
  let saveOk = false;
  const notes = { Velmar: [{ k: 'photo', id: 'p1', at: 'x', gps: null }] };
  const del = Function('notes','notesAside','history','phDel','saveAllWarned','showBanner','activeRoute','photoOpBegin','photoOpEnd','queuePhotoReclaim','runPhotoReclaim','rawRead','routeKeys',
    extractFn(src,'function withoutPhoto(') + extractFn(src,'function photoRefs(') + extractFn(src,'function allPhotoIds(')
    + extractFn(src,'function photoOpRefPersisted(') + extractFn(src,'async function deleteLivePhoto(') + ';return deleteLivePhoto')(
    notes, {}, [],
    async id => { order.push('bytes:' + id); },
    () => { order.push('save'); return { ok: saveOk }; },
    (...a) => banners.push(a),
    { id: '5w', gen: 'g1' }, () => true, () => {},
    id => { order.push('bytes:' + id); }, async () => {},
    () => JSON.stringify({ Velmar: [{ k: 'photo', id: 'p1', at: 'x', gps: null }] }),
    // the stored record still holds the reference: no save ever landed in this world
    id => ({ notes: 'nk:' + id })); // 1.347: 'bytes:' marks the post-commit hand-off to the ownership reclaimer
  await del('Velmar', 'p1');
  assert.deepEqual(order, ['save', 'save'], 'a failed save re-persists the restored reference and never reaches the byte delete');
  assert.equal(notes.Velmar.length, 1, 'the in-memory reference is restored');
  assert.equal(banners[0][0], 'Delete not saved');
  saveOk = true;
  await del('Velmar', 'p1');
  assert.deepEqual(order, ['save', 'save', 'save', 'bytes:p1'], 'the bytes go only after a committed save');
  assert.equal(notes.Velmar, undefined, 'the reference is gone once the delete commits');
  console.log('PASS: live photo delete saves the note change before deleting bytes');
}

// Shared photo ids: the file dies only with its last reference, live or archived.
{
  const gone = [];
  const ref = { k: 'photo', id: 'shared', at: 'x', gps: null };
  const notes = { One: [{ ...ref }], Two: [{ ...ref }] };
  const history = [{ notes: { Old: [{ ...ref }] } }];
  const api = Function('notes','notesAside','history','phDel','saveAllWarned','showBanner','activeRoute','photoOpBegin','photoOpEnd','queuePhotoReclaim','runPhotoReclaim',
    extractFn(src,'function withoutPhoto(') + extractFn(src,'function photoRefs(') + extractFn(src,'function allPhotoIds(') + extractFn(src,'async function deleteLivePhoto(') + ';return { del: deleteLivePhoto, ids: allPhotoIds }')(
    notes, {}, history,
    async id => { gone.push(id); },
    () => ({ ok: true }),
    () => {},
    { id: '5w', gen: 'g1' }, () => true, () => {}, () => {}, async () => {}); // 1.347: the delete path never destroys bytes itself, so 'gone' stays empty
  await api.del('One', 'shared');
  assert.deepEqual(gone, [], 'a second live reference keeps the file');
  await api.del('Two', 'shared');
  assert.deepEqual(gone, [], 'an archived-only reference keeps the file');
  assert.equal(api.ids().has('shared'), true, 'the shared-id census still counts the archived reference');
  history[0].notes.Old = [];
  assert.equal(api.ids().has('shared'), false, 'the file is reclaimable once the archived reference goes');
  console.log('PASS: shared photo files survive until the last reference is removed');
}
