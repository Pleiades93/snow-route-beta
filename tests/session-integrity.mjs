// Run from the repo root with node --test tests/session-integrity.mjs.
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

function section(n, start, end) {
  const source = readFileSync('parts/app'+n+'.js','utf8');
  const a = source.indexOf(start), b = source.indexOf(end,a);
  assert.ok(a >= 0 && b > a,start);
  return source.slice(a,b);
}

test('save precedes a failing renderer', () => {
  let saves = 0;
  const change = Function('saveAllWarned','window',section(2,'function finishChange()', '// on failure, no outcome')+';return finishChange')(
    () => { saves++; }, {GLP:{sync(){throw Error('render');}}});
  assert.throws(change,/render/);
  assert.equal(saves,1);
});

test('Finish describes the actual outcome for partial and short routes', () => {
  const source = section(3,'function willArchiveClean()', "$('finNo')");
  for (const [count,total,archive] of [[0,5,false],[1,5,false],[2,5,false],[3,5,true],[1,1,true],[2,2,true]]) {
    const names = Array.from({length:total},(_,i)=>String(i));
    const el = {addEventListener(_,handler){handler({});}};
    Function('$','STREETNAMES','doneSet','notes','showSurface','tapGuard',source)(
      ()=>el,names,new Set(names.slice(0,count)),{0:[]},()=>{},()=>true);
    assert.equal(el.textContent.includes('saved to Previous cleans'),archive);
    assert.equal(el.textContent.includes('WITHOUT being saved'),!archive);
  }
});

function setup() {
  const calls = [], warnings = [], text = {value:'{"id":"paste"}'};
  const code = section(4,'let restoreInFlight = false;', "$('xImp').addEventListener") + section(4,'function photoRecordUsable(', 'async function buildBackupPackage');
  let seq = 0;
  const api = Function('$','PERSIST','showBanner','zipRead','restoreBackup','backupPhotoIds','UP_READ_FAILED','phGet','decodePhoto','newPhotoId','showConfirm','closeSetMenu',code+';return {importBackup,doRestore}')(
    ()=>text,{fenced:()=>false},(...args)=>warnings.push(args),async file=>file.members,
    async (obj,photos)=>calls.push([obj.id,photos ? photos.size : 0]),obj=>obj.ids || [],{},
    async () => null, async b => (b && b.size ? {src:{}} : null), () => 'newid-' + (++seq), () => {}, () => {});
  return {...api,calls,warnings};
}

function zip(id,ids) {
  const file = new Blob(['PK']);
  file.members = new Map([['snowroute-backup.json',new Blob([JSON.stringify({id,ids})])],['photos/'+id+'.jpg',new Blob([id])]]);
  return file;
}

test('file acquisition locks before reading and isolates later paste',async()=>{
  const {importBackup,doRestore,calls} = setup();
  const first = importBackup(zip('a',['a']));
  doRestore();
  await Promise.all([first,importBackup(zip('b',['b']))]);
  await importBackup(null);
  assert.deepEqual(calls,[['a',1],['paste',0]]); // the one valid member reaches the restore staged under a fresh id (the B1 staging contract), the paste carries none
});

test('bad files and unrelated photos release lock silently without restoring',async()=>{
  const {importBackup,calls,warnings} = setup();
  for(const file of [zip('a',['b']),new Blob(['PK']),new Blob(['{']),{slice(){throw Error('read');}}]) await importBackup(file);
  await importBackup(new Blob(['{"id":"plain"}']));
  assert.equal(warnings.length,0);
  assert.deepEqual(calls,[['plain',0]]);
});

test('a failed history edit retries while stale writers are refused',()=>{
  const code = section(1,'const HIST = {','\n};')+'\n};';
  const stored = new Map(), writes = [];
  const hist = Function('rawRead','lsSet','LS','markDirty','history','parseJ','activeInstanceStale',code+';return HIST')(
    k=>stored.get(k)??null,(k,v)=>{writes.push(v);if(writes.length===1)return false;stored.set(k,v);return true;},
    {hist:'h'},()=>{},[],JSON.parse,()=>false);
  hist.loadFrom('[]');
  stored.set('h','[]');
  assert.equal(hist.save(),false);
  assert.equal(hist.pending,true);
  assert.equal(hist.save(),true);
  assert.equal(hist.pending,false);
  stored.set('h','[{"new":true}]');
  assert.equal(hist.save(),false);
  assert.equal(writes.length,2);
});

test('refused plans stay silent, preserve the import lock and permit a later valid paste', async () => {
  const code = section(4,'function restoreBackup(', "$('xImp').addEventListener");
  const warnings = [], applied = [];
  const text = {value:'{"v":99}'};
  let finish;
  const api = Function('$','PERSIST','showBanner','RESTORE','backupPhotoIds',code+';return {importBackup,doRestore}')(
    ()=>text,{fenced:()=>false},(...args)=>warnings.push(args),{
      plan: obj => obj.v === 99 ? null : obj.v === 0 ? new Promise(resolve=>{finish=resolve;}) : obj,
      execute: async obj=>{applied.push(obj.v);}
    },obj=>obj.ids || []); // the plain path now consults the reference list first; these pastes carry none
  await api.importBackup(null);
  text.value='not json';
  await api.importBackup(null);
  text.value='{"v":0}';
  const pending = api.importBackup(null);
  text.value='{"v":2}';
  api.doRestore();
  finish(null);
  await pending;
  assert.deepEqual(applied,[]);
  assert.deepEqual(warnings,[]);
  await api.importBackup(null);
  assert.deepEqual(applied,[2]);
});

test('a referenced photo missing from the package is counted for the restore report', async () => {
  const calls = [], warnings = [], text = {value:'{"id":"paste"}'};
  const code = section(4,'let restoreInFlight = false;', "$('xImp').addEventListener") + section(4,'function photoRecordUsable(', 'async function buildBackupPackage');
  let seq = 0;
  const api = Function('$','PERSIST','showBanner','zipRead','restoreBackup','backupPhotoIds','phGet','UP_READ_FAILED','decodePhoto','newPhotoId','showConfirm','closeSetMenu',code+';return {importBackup}')(
    ()=>text,{fenced:()=>false},(...args)=>warnings.push(args),async file=>file.members,
    async (obj,photos,missing,kept)=>calls.push([obj.id,missing,kept]),obj=>obj.ids || [],
    async id=> id === 'kept' ? {id, blob:new Blob(['x'])} : null, {},
    async b => (b && b.size ? {src:{}} : null), () => 'newid-' + (++seq), o => o.onDanger(), () => {}); // the confirm stub answers Restore anyway: disclosure happened, the restore then proceeds
  const pkg = (id,ids,members) => { const f = new Blob(['PK']);
    f.members = new Map([['snowroute-backup.json',new Blob([JSON.stringify({id,ids})])],...members]); return f; };
  await api.importBackup(pkg('z',['gone','kept','alsogone'],[['photos/kept.jpg',new Blob(['k'])]]));
  await api.importBackup(pkg('y',['kept'],[]));
  assert.deepEqual(calls,[['z',2,0],['y',0,1]]); // z: two photos have no usable copy anywhere; y: the verified local copy counts as kept
  assert.equal(warnings.length,0);
});

test('unreadable and empty local photo copies are judged distinctly for the restore report', async () => {
  const calls = [], warnings = [], text = {value:'{"id":"paste"}'};
  const code = section(4,'let restoreInFlight = false;', "$('xImp').addEventListener") + section(4,'function photoRecordUsable(', 'async function buildBackupPackage');
  const FAILED = {};
  let seq = 0;
  const api = Function('$','PERSIST','showBanner','zipRead','restoreBackup','backupPhotoIds','phGet','UP_READ_FAILED','decodePhoto','newPhotoId','showConfirm','closeSetMenu',code+';return {importBackup}')(
    ()=>text,{fenced:()=>false},(...args)=>warnings.push(args),async file=>file.members,
    async (obj,photos,missing,kept)=>calls.push([obj.id,missing,kept]),obj=>obj.ids || [],
    async id=> id === 'kept' ? {id, blob:new Blob(['x'])} : id === 'unreadable' ? FAILED : id === 'empty' ? {id, blob:new Blob([])} : null, FAILED,
    async b => (b && b.size ? {src:{}} : null), () => 'newid-' + (++seq), o => o.onDanger(), () => {});
  const pkg = (id,ids) => { const f = new Blob(['PK']);
    f.members = new Map([['snowroute-backup.json',new Blob([JSON.stringify({id,ids})])]]); return f; };
  await api.importBackup(pkg('z',['kept','unreadable','empty','gone']));
  assert.deepEqual(calls,[['z',2,1]]); // kept (1), missing (2: empty and absent), and the unreadable copy disclosed as unknown
  assert.equal(warnings.length,0);
});

test('a resident copy that cannot be decoded is never offered as a substitution', async () => {
  const calls = [], warnings = [], text = {value:'{"id":"paste"}'};
  const code = section(4,'let restoreInFlight = false;', "$('xImp').addEventListener") + section(4,'function photoRecordUsable(', 'async function buildBackupPackage');
  const FAILED = {};
  let seq = 0;
  const api = Function('$','PERSIST','showBanner','zipRead','restoreBackup','backupPhotoIds','phGet','UP_READ_FAILED','decodePhoto','newPhotoId','showConfirm','closeSetMenu',code+';return {importBackup}')(
    ()=>text,{fenced:()=>false},(...args)=>warnings.push(args),async file=>file.members,
    async (obj,photos,missing,kept)=>calls.push([obj.id,missing,kept]),obj=>obj.ids || [],
    async id=> id === 'badjpeg' ? {id, blob:new Blob(['BAD'])} : null, FAILED,
    async b => { if (!b || !b.size) return null; const t = await b.text(); return t === 'BAD' ? null : {src:{}}; }, () => 'newid-' + (++seq), o => o.onDanger(), () => {});
  const pkg = (id,ids) => { const f = new Blob(['PK']);
    f.members = new Map([['snowroute-backup.json',new Blob([JSON.stringify({id,ids})])]]); return f; };
  await api.importBackup(pkg('z2',['badjpeg']));
  assert.deepEqual(calls,[['z2',1,0]]); // missing (1), kept (0): the undecodable resident copy is not a substitution
  assert.equal(warnings.length,0);
});

test('the backup reader refuses a package with a repeated member name', async () => {
  const source = readFileSync('parts/app4.js','utf8');
  const table = source.slice(source.indexOf('const ZIP_CRC_TABLE'), source.indexOf('function zipCrc('));
  const code = table + section(4,'function zipCrc(', 'function backupObj()');
  const {zipWrite,zipRead} = Function(code+';return {zipWrite,zipRead}')();
  const good = await zipWrite([{name:'photos/p1.jpg',data:new Blob(['one'])},{name:'snowroute-backup.json',data:new Blob(['{}'])}]);
  assert.ok(await zipRead(good));
  const dup = await zipWrite([{name:'photos/p1.jpg',data:new Blob(['one'])},{name:'photos/p1.jpg',data:new Blob(['two'])}]);
  assert.equal(await zipRead(dup), null);
});
