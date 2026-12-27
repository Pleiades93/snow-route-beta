import http from 'node:http';
import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, send, ev, consoleLog, sleep, poll, url } = await launchDrive();
await bootThrough(ev, poll); // Route 5W loaded

// drive261: the repair-plan acceptance rows needing the integrated app (B1, R1, P2, O1)
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(async () => { try { return JSON.stringify(await (${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`);
  return typeof raw === 'string' ? JSON.parse(raw) : {}; };
const confirmVisible = () => poll(`(() => { const p = document.getElementById('confirmPill'); return !!p && !p.classList.contains('hidden'); })()`, 8000);
const bootMark = async () => { const v = await J(`window.__bootAt || 0`); return v; };
const bootSettled = async () => { // __bootAt flips at parse, before boot settles: wait for the packs promise and a beat
  await J(`(async () => { if (window.__userPacksReady) await window.__userPacksReady; return true; })()`);
  await sleep(1200);
};
const waitReload = async (prev) => { await poll(`typeof phGet === 'function' && !!window.__bootAt && window.__bootAt !== ${JSON.stringify(prev)}`, 30000); };
const wrapBanners = () => ev(`(() => { window.__banners = []; const ob = window.showBanner;
  window.showBanner = (...a) => { window.__banners.push(a.map(String).join(' / ')); return ob(...a); }; return true; })()`);
const notesSettled = (id) => poll(`(() => { if (!activeRoute || activeRoute.id !== '${id}') return false;
  const stored = JSON.parse(lsGet(routeKeys('${id}').notes) || '{}');
  return JSON.stringify(Object.entries(notes).sort()) === JSON.stringify(Object.entries(stored).sort()); })()`, 15000); // a switch swaps the notes object asynchronously: edit only after it lands
const reload5w = async () => { // a restore reload lands at the menu with nothing loaded: reload the route before editing
  await ev(`(() => { loadRoute('5w'); return true; })()`);
  await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && activeRoute && activeRoute.id === '5w'`, 20000);
  await poll(`!PERSIST.fenced()`, 15000);
  await notesSettled('5w');
};

// ---------- B1: restore validates photo members first ----------
// The backup's ZIP member for the local photo is emptied before import.
const b1setup = await J(`(async () => {
  window.__banners = []; const ob = window.showBanner;
  window.showBanner = (...a) => { window.__banners.push(a.map(String).join(' / ')); return ob(...a); };
  const street = STREETNAMES[0];
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24;
  const cx = cv.getContext('2d'); cx.fillStyle = '#3366cc'; cx.fillRect(0, 0, 32, 24);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
  await phPut('b1photo', blob);
  notes[street] = [{ k: 'photo', id: 'b1photo', at: new Date().toISOString(), gps: null }];
  const sv = saveAllWarned();
  const pkg = await buildBackupPackage(buildBackup());
  const entries = await zipRead(pkg.blob);
  const names = [...entries.keys()];
  const members = [...entries].map(([name, data]) => ({ name, data: name === 'photos/b1photo.jpg' ? new Blob([]) : new Blob([data]) }));
  const evil = await zipWrite(members);
  window.__b1evil = evil;
  delete notes[street]; const sv2 = saveAllWarned(); // the note leaves; the photo file stays on this device
  return { street, bytes: blob.size, sv: sv.ok, sv2: sv2.ok, names };
})()`);
ok('B1 setup: backup exported with the photo member, local note removed', b1setup.bytes > 500 && b1setup.names.includes('photos/b1photo.jpg') && b1setup.sv2 === true);

// B1.1: the empty member must be disclosed BEFORE commitment; cancelling changes nothing.
await ev(`(() => { openExport(); return true; })()`); // the import starts from the Backup takeover, as the user's does
ok('B1.1 setup: the Backup menu is open over the app', await poll(`(() => { const m = document.getElementById('setMenu'); return !!m && m.classList.contains('open'); })()`, 8000));
await ev(`(() => { importBackup(window.__b1evil); return true; })()`);
ok('B1.1 the restore asks before committing when a photo cannot be restored as-is', await confirmVisible());
ok('B1.1 the disclosure closes the Backup takeover so its choices are reachable', await J(`(() => { const m = document.getElementById('setMenu'); return !!m && !m.classList.contains('open'); })()`));
const b1confirmText = await J(`(document.querySelector('#confirmPill .cfSub') || {}).textContent || ''`);
ok('B1.1 the disclosure names the substitution | ' + b1confirmText, /use the copy already on this phone/i.test(b1confirmText));
await ev(`(() => { $('cfKeep').click(); return true; })()`);
await sleep(400);
const b1afterCancel = await J(`(async () => { const rec = await phGet('b1photo');
  return { bytes: rec && rec.blob ? rec.blob.size : null, noteBack: (notes[${JSON.stringify(b1setup.street)}] || []).some(e => e && e.k === 'photo' && e.id === 'b1photo') }; })()`);
ok('B1.1 cancelling leaves the local photo and the notes untouched', b1afterCancel.bytes === b1setup.bytes && b1afterCancel.noteBack === false);

// B1.1/B1.2: proceed - the local copy is kept, the restore completes, and the report says so.
const b1mark1 = await bootMark();
await ev(`(() => { window.__banners = []; importBackup(window.__b1evil); return true; })()`);
ok('B1.2 the restore asks again on the second attempt', await confirmVisible());
await ev(`(() => { $('cfDanger').click(); return true; })()`);
let b1report = '';
for (let i = 0; i < 24; i++) { await sleep(250); const b = await J(`(window.__banners || [])`); const hit = (Array.isArray(b) ? b : []).find(t => /used the copy already on this phone/i.test(t)); if (hit) { b1report = hit; break; } }
ok('B1.2 the restore report discloses the kept local copy | ' + b1report, /1 photo used the copy already on this phone/i.test(b1report));
await waitReload(b1mark1); // the restore reloads the page
await bootSettled();
await wrapBanners();
await reload5w();
const b1after = await J(`(async () => { const rec = await phGet('b1photo');
  let noteBack = false; for (const p of ROUTE_PACKS) { const ns = JSON.parse(lsGet(routeKeys(p.id).notes) || '{}');
    if (Object.values(ns).some(list => (list || []).some(e => e && e.k === 'photo' && e.id === 'b1photo'))) noteBack = true; }
  return { bytes: rec && rec.blob ? rec.blob.size : null, noteBack }; })()`);
ok('B1.1 after reopen the local photo bytes are intact and the restored note references them', b1after.bytes === b1setup.bytes && b1after.noteBack === true);

// B1.2: a photo with no usable copy anywhere is counted missing, never invented.
const b1ghost = await J(`(async () => {
  const street = STREETNAMES[0];
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24;
  const cx = cv.getContext('2d'); cx.fillStyle = '#cc8833'; cx.fillRect(0, 0, 32, 24);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
  await phPut('b1ghost', blob); // the file exists at export time so the member is real; it is removed before the import
  notes[street] = [...(notes[street] || []), { k: 'photo', id: 'b1ghost', at: new Date().toISOString(), gps: null }];
  saveAllWarned();
  const pkg = await buildBackupPackage(buildBackup());
  const entries = await zipRead(pkg.blob);
  const members = [...entries].map(([name, data]) => ({ name, data: name === 'photos/b1ghost.jpg' ? new Blob([]) : new Blob([data]) }));
  const evil = await zipWrite(members);
  window.__b1ghost = evil;
  notes[street] = (notes[street] || []).filter(e => !(e && e.k === 'photo' && e.id === 'b1ghost')); saveAllWarned();
  await phDel('b1ghost'); // no usable copy anywhere at import time: not on the phone, not in the package
  return { memberPresent: entries.has('photos/b1ghost.jpg') };
})()`);
ok('B1.2 setup: the ghost backup carries an empty member and no local file exists', b1ghost.memberPresent === true);
const b1mark2 = await bootMark();
await ev(`(() => { window.__banners = []; importBackup(window.__b1ghost); return true; })()`);
ok('B1.2 the restore asks before committing a backup with an unrestorable photo', await confirmVisible());
await ev(`(() => { $('cfDanger').click(); return true; })()`);
let b1missing = '';
for (let i = 0; i < 24; i++) { await sleep(250); const b = await J(`(window.__banners || [])`); const hit = (Array.isArray(b) ? b : []).find(t => /not in the backup file/i.test(t)); if (hit) { b1missing = hit; break; } }
ok('B1.2 the restore report counts the unrestorable photo as missing | ' + b1missing, /1 photo was not in the backup file/i.test(b1missing));
await waitReload(b1mark2);
await bootSettled();
await wrapBanners();
await reload5w();
const b1ghostAfter = await J(`(async () => { const rec = await phGet('b1ghost'); return { rec: rec === null ? 'ABSENT' : 'PRESENT' }; })()`);
ok('B1.2 after reopen no photo file was invented for the missing member', b1ghostAfter.rec === 'ABSENT');
// the ghost reference would re-trigger disclosure on later imports: remove it here, its row proven
await ev(`(() => { for (const st of Object.keys(notes)) notes[st] = (notes[st] || []).filter(e => !(e && e.k === 'photo' && e.id === 'b1ghost')); saveAllWarned(); return true; })()`);
await poll(`(() => { const ns = JSON.parse(lsGet(routeKeys('5w').notes) || '{}');
  return !Object.values(ns).some(list => (list || []).some(e => e && e.k === 'photo' && e.id === 'b1ghost')); })()`, 10000);

// B1.5: a photo file lost from the phone is recovered under its ORIGINAL id by a valid backup
const b1heal = await J(`(async () => {
  const street = STREETNAMES[0];
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24;
  const cx = cv.getContext('2d'); cx.fillStyle = '#33aa66'; cx.fillRect(0, 0, 32, 24);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
  await phPut('b1heal', blob);
  notes[street] = [...(notes[street] || []), { k: 'photo', id: 'b1heal', at: new Date().toISOString(), gps: null }];
  saveAllWarned();
  const pkg = await buildBackupPackage(buildBackup());
  window.__b1heal = pkg.blob;
  await phDel('b1heal'); // the file is lost; the reference stays in the notes - the recovery case
  const gone = await phGet('b1heal');
  return { bytes: blob.size, gone: gone === null };
})()`);
ok('B1.5 setup: the backup holds the photo, the phone lost the file, the reference remains', b1heal.bytes > 500 && b1heal.gone === true);
const b1markH = await bootMark();
await ev(`(() => { window.__banners = []; importBackup(window.__b1heal); return true; })()`);
let b1healPill = false;
for (let i = 0; i < 24 && !b1healPill; i++) { await sleep(250);
  b1healPill = await J(`(() => { const p = document.getElementById('confirmPill'); return !!p && !p.classList.contains('hidden'); })()`);
  if ((await bootMark()) !== b1markH) break; }
ok('B1.5 a clean recovery asks no disclosure question', b1healPill === false);
if (b1healPill) await ev(`(() => { $('cfDanger').click(); return true; })()`); // let the flow finish so the state checks below read the outcome either way
await waitReload(b1markH);
await bootSettled();
await wrapBanners();
await reload5w();
const b1healAfter = await J(`(async () => { const rec = await phGet('b1heal');
  const ns = JSON.parse(lsGet(routeKeys('5w').notes) || '{}');
  const ref = Object.values(ns).some(list => (list || []).some(e => e && e.k === 'photo' && e.id === 'b1heal'));
  return { bytes: rec && rec.blob ? rec.blob.size : null, ref }; })()`);
ok('B1.5 after reopen the lost photo is back under its original id and its note references it | ' + JSON.stringify({ after: b1healAfter, setup: b1heal }), b1healAfter.bytes === b1heal.bytes && b1healAfter.ref === true);
await ev(`(() => { for (const st of Object.keys(notes)) notes[st] = (notes[st] || []).filter(e => !(e && e.k === 'photo' && e.id === 'b1heal')); saveAllWarned(); return true; })()`);
await ev(`(async () => { await phDel('b1heal'); return true; })()`);

// B1.6: a copy of the recovered id landing during the disclosure wait is never overwritten by the restore
const b1occ = await J(`(async () => {
  const street = STREETNAMES[0];
  const mk = async (color) => { const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24;
    const cx = cv.getContext('2d'); cx.fillStyle = color; cx.fillRect(0, 0, 32, 24);
    return new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9)); };
  const blob = await mk('#2266aa');
  await phPut('b1heal2', blob);
  const ghostBlob = await mk('#aa6622');
  await phPut('b1occ', ghostBlob);
  notes[street] = [...(notes[street] || []), { k: 'photo', id: 'b1heal2', at: new Date().toISOString(), gps: null }, { k: 'photo', id: 'b1occ', at: new Date().toISOString(), gps: null }];
  saveAllWarned();
  const pkg = await buildBackupPackage(buildBackup());
  const entries = await zipRead(pkg.blob);
  const members = [...entries].map(([name, data]) => ({ name, data: name === 'photos/b1occ.jpg' ? new Blob([]) : new Blob([data]) }));
  window.__b1occ = await zipWrite(members); // b1occ's member is emptied: the import must disclose and wait
  const conc = await mk('#11cc33');
  window.__b1conc = conc;
  await phDel('b1heal2'); await phDel('b1occ'); // both files lost before the import; the references remain
  return { bytes: blob.size, concBytes: conc.size };
})()`);
ok('B1.6 setup: two lost photos, one valid member, one emptied member', b1occ.bytes > 500 && b1occ.concBytes > 500 && b1occ.bytes !== b1occ.concBytes);
const b1markO = await bootMark();
await ev(`(() => { window.__banners = []; importBackup(window.__b1occ); return true; })()`);
ok('B1.6 the import discloses and waits (the window the concurrent save lands in)', await confirmVisible());
await ev(`(async () => { await phPut('b1heal2', window.__b1conc); return true; })()`); // another tab saves its own copy under the recovered id during the wait
await ev(`(() => { $('cfDanger').click(); return true; })()`);
await waitReload(b1markO);
await bootSettled();
await wrapBanners();
await reload5w();
const b1occAfter = await J(`(async () => { const rec = await phGet('b1heal2'); return { bytes: rec && rec.blob ? rec.blob.size : null }; })()`);
ok('B1.6 after reopen the concurrent copy stands: the restore never overwrote it | ' + JSON.stringify({ after: b1occAfter, setup: b1occ }), b1occAfter.bytes === b1occ.concBytes);
await ev(`(() => { for (const st of Object.keys(notes)) notes[st] = (notes[st] || []).filter(e => !(e && e.k === 'photo' && (e.id === 'b1heal2' || e.id === 'b1occ'))); saveAllWarned(); return true; })()`);
await ev(`(async () => { await phDel('b1heal2'); return true; })()`);

// B1.7: an UNUSABLE copy landing under the recovered id during the wait is replaced by the recovery copy
const b1occ2 = await J(`(async () => {
  const street = STREETNAMES[0];
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24;
  const cx = cv.getContext('2d'); cx.fillStyle = '#7744aa'; cx.fillRect(0, 0, 32, 24);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
  await phPut('b1heal3', blob);
  const ghostBlob = await (async () => { const c2 = document.createElement('canvas'); c2.width = 32; c2.height = 24;
    const x2 = c2.getContext('2d'); x2.fillStyle = '#aa7744'; x2.fillRect(0, 0, 32, 24);
    return new Promise(r => c2.toBlob(r, 'image/jpeg', 0.9)); })();
  await phPut('b1occ3', ghostBlob);
  notes[street] = [...(notes[street] || []), { k: 'photo', id: 'b1heal3', at: new Date().toISOString(), gps: null }, { k: 'photo', id: 'b1occ3', at: new Date().toISOString(), gps: null }];
  saveAllWarned();
  const pkg = await buildBackupPackage(buildBackup());
  const entries = await zipRead(pkg.blob);
  const members = [...entries].map(([name, data]) => ({ name, data: name === 'photos/b1occ3.jpg' ? new Blob([]) : new Blob([data]) }));
  window.__b1occ3 = await zipWrite(members);
  await phDel('b1heal3'); await phDel('b1occ3');
  return { bytes: blob.size };
})()`);
ok('B1.7 setup: two lost photos, one valid member, one emptied member', b1occ2.bytes > 500);
const b1markO2 = await bootMark();
await ev(`(() => { window.__banners = []; importBackup(window.__b1occ3); return true; })()`);
ok('B1.7 the import discloses and waits', await confirmVisible());
await ev(`(async () => { await phPut('b1heal3', new Blob(['not a jpeg at all'], { type: 'image/jpeg' })); return true; })()`); // an unusable copy lands under the recovered id during the wait
await ev(`(() => { $('cfDanger').click(); return true; })()`);
await waitReload(b1markO2);
await bootSettled();
await wrapBanners();
await reload5w();
const b1occ2After = await J(`(async () => { const rec = await phGet('b1heal3'); return { bytes: rec && rec.blob ? rec.blob.size : null }; })()`);
ok('B1.7 after reopen the recovery copy replaced the unusable occupant | ' + JSON.stringify({ after: b1occ2After, setup: b1occ2 }), b1occ2After.bytes === b1occ2.bytes);
await ev(`(() => { for (const st of Object.keys(notes)) notes[st] = (notes[st] || []).filter(e => !(e && e.k === 'photo' && (e.id === 'b1heal3' || e.id === 'b1occ3'))); saveAllWarned(); return true; })()`);
await ev(`(async () => { await phDel('b1heal3'); return true; })()`);

// B1.3: differing valid bytes keep BOTH copies; the imported note remaps to the staged one
const b1c = await J(`(async () => {
  const street = STREETNAMES[0];
  const mk = async (color, w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d'); cx.fillStyle = color; cx.fillRect(0, 0, w, h);
    return new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9)); };
  const blobA = await mk('#cc3333', 32, 24); const blobB = await mk('#33cc66', 64, 48);
  window.__b1cA = blobA;
  await phPut('b1c', blobB); // the backup is built from copy B
  notes[street] = [...(notes[street] || []), { k: 'photo', id: 'b1c', at: new Date().toISOString(), gps: null }];
  const sv0 = saveAllWarned();
  const pkg = await buildBackupPackage(buildBackup());
  window.__b1c = pkg.blob;
  await upPut('keeper', { id: 'keeper', name: 'Keeper', roads: { 'Main St': [[[43, -79], [43.001, -79]]] }, gen: 'genK' });
  await refreshPickerFromStore(); loadRoute('keeper');
  return { street, sizeA: blobA.size, sizeB: blobB.size, sv0, activeNow: activeRoute ? activeRoute.id : null };
})()`);
await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && activeRoute && activeRoute.id === 'keeper'`, 20000);
await poll(`!PERSIST.fenced()`, 15000); // a route switch holds the write fence until the load fully settles
await notesSettled('keeper');
const b1cPrep = await J(`(async () => {
  notes['Main St'] = [{ k: 'photo', id: 'b1c', at: new Date().toISOString(), gps: null }]; // the local reference the backup does not carry
  const sv = saveAllWarned();
  loadRoute('5w');
  return { sv: sv.ok, svFull: sv, activeNow: activeRoute ? activeRoute.id : null, stale: activeInstanceStale(), histCur: HIST.current() };
})()`);
await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && activeRoute && activeRoute.id === '5w'`, 20000);
await poll(`!PERSIST.fenced()`, 15000);
await notesSettled('5w');
const b1cPrep2 = await J(`(async () => {
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24;
  const cx = cv.getContext('2d'); cx.fillStyle = '#cc3333'; cx.fillRect(0, 0, 32, 24);
  const aBlob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9)); // copy A rebuilt from the same recipe: window state does not survive a restore reload, the recipe does
  const put = await phPut('b1c', aBlob);
  const street = ${JSON.stringify(b1c.street)};
  notes[street] = (notes[street] || []).filter(e => !(e && e.k === 'photo' && e.id === 'b1c')); // the imported note must arrive as a new entry
  saveAllWarned();
  const rec = await phGet('b1c');
  return { localNow: rec && rec.blob ? rec.blob.size : null, put, aSize: aBlob && aBlob.size };
})()`);
ok('B1.3 setup: two different valid copies of one photo ID, a surviving local reference | ' + JSON.stringify({ sizes: [b1c.sizeA, b1c.sizeB], prep: b1cPrep, prep2: b1cPrep2 }),
  b1c.sizeA > 0 && b1c.sizeB > 0 && b1c.sizeA !== b1c.sizeB && b1cPrep.sv === true && b1cPrep2.localNow === b1c.sizeA);
const b1mark3 = await bootMark();
await ev(`(() => { window.__banners = []; importBackup(window.__b1c); return true; })()`);
await sleep(1200);
const b1cNoConfirm = await J(`(() => { const p = document.getElementById('confirmPill'); return !p || p.classList.contains('hidden'); })()`);
ok('B1.3 a fully usable backup restores without a disclosure prompt', b1cNoConfirm === true);
await waitReload(b1mark3);
await bootSettled();
await wrapBanners();
await reload5w();
await poll(`typeof ROUTE_PACKS !== 'undefined' && ROUTE_PACKS.some(p => p.id === 'keeper')`, 20000); // user packs load asynchronously after a reload: the scan below must see every route
const b1cAfter = await J(`(async () => {
  const local = await phGet('b1c');
  let importedId = null, keeperId = null;
  for (const p of ROUTE_PACKS) { const ns = JSON.parse(lsGet(routeKeys(p.id).notes) || '{}');
    for (const list of Object.values(ns)) for (const e of (list || [])) if (e && e.k === 'photo') {
      if (p.id === 'keeper') keeperId = e.id;
      else if (e.id !== 'b1c' && e.id !== 'b1photo' && e.id !== 'b1ghost') importedId = e.id;
    } }
  const imp = importedId ? await phGet(importedId) : null;
  return { localBytes: local && local.blob ? local.blob.size : null, importedId, importedBytes: imp && imp.blob ? imp.blob.size : null, keeperId };
})()`);
ok('B1.3 both pictures reopen from the correct notes: the local reference kept its ID and bytes, the imported note points at the staged copy | ' + JSON.stringify(b1cAfter),
  b1cAfter.localBytes === b1c.sizeA && b1cAfter.keeperId === 'b1c' && !!b1cAfter.importedId && b1cAfter.importedBytes === b1c.sizeB);

// B1.4: a clean round-trip - export and re-import the current state unchanged.
const b1d = await J(`(async () => {
  for (const st of Object.keys(notes)) notes[st] = (notes[st] || []).filter(e => !(e && e.k === 'photo' && e.id === 'b1ghost')); // the B1.2 leftover reference has no file by design: the round-trip backup must be a clean one
  saveAllWarned();
  const pkg = await buildBackupPackage(buildBackup());
  window.__b1d = pkg.blob;
  const all = await phGetAll();
  return { staged: !!window.__b1d, files: [...all.keys()], active: activeRoute ? activeRoute.id : null };
})()`);
const readPhotoSize = async (id) => { // the store opens asynchronously after reload: poll until it answers
  for (let i = 0; i < 30; i++) { const r = await J(`(async () => { const rec = await phGet(${JSON.stringify(id)}); return rec && rec.blob ? rec.blob.size : null; })()`); if (typeof r === 'number') return r; await sleep(500); }
  return null;
};
b1d.bytes = await readPhotoSize('b1photo');
const b1mark4 = await bootMark();
if (!await poll(`typeof importBackup === 'function' && !!window.__b1d`, 20000)) { // a stray reload between setup and import wipes the staged blob: rebuild it once
  await J(`(async () => { const pkg = await buildBackupPackage(buildBackup()); window.__b1d = pkg.blob; return true; })()`);
  await poll(`typeof importBackup === 'function' && !!window.__b1d`, 20000);
}
await ev(`(() => { window.__banners = []; importBackup(window.__b1d); return true; })()`);
await sleep(1200);
const b1dNoConfirm = await J(`(() => { const p = document.getElementById('confirmPill'); return !p || p.classList.contains('hidden'); })()`);
ok('B1.4 a valid backup shows no disclosure prompt', b1dNoConfirm === true);
await waitReload(b1mark4);
await bootSettled();
await wrapBanners();
await reload5w();
const b1dAfter = { bytes: await readPhotoSize('b1photo') };
ok('B1.4 after reopen the round-tripped photo is byte-identical in size and present | ' + JSON.stringify({ before: b1d.bytes, after: b1dAfter.bytes, setup: b1d }), b1dAfter.bytes === b1d.bytes && b1d.bytes > 0);

// ---------- R1.1/R1.2: the stale tab cannot write ----------
// Tab 2 replaces instance A with a new generation.
const PACK_A = { id: 'tabtest', name: 'Tab Test', roads: { 'Main St': [[[43, -79], [43.001, -79]]] }, gen: 'genA' };
const PACK_B = { id: 'tabtest', name: 'Tab Test', roads: { 'Main St': [[[43, -79], [43.001, -79]]] }, gen: 'genB' };
await poll(`typeof upPut === 'function' && typeof ROUTE_PACKS !== 'undefined' && ROUTE_PACKS.length > 0`, 30000); // the B1.4 restore reloaded the page: wait for a settled boot before registering the test route
await ev(`(async () => { await upPut('tabtest', ${JSON.stringify(PACK_A)}); await refreshPickerFromStore(); loadRoute('tabtest'); return true; })()`);
await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && activeRoute && activeRoute.id === 'tabtest'`, 20000);
await ev(`(() => { setNoteText('Main St', 'tab1 original note'); return true; })()`);

const t2 = await send('Target.createTarget', { url });
const att = await send('Target.attachToTarget', { targetId: t2.result.targetId, flatten: true });
const S2 = att.result.sessionId;
await send('Page.enable', {}, S2); await send('Runtime.enable', {}, S2);
const ev2 = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, S2);
  if (r.result && r.result.exceptionDetails) { const d = r.result.exceptionDetails; throw new Error('tab2 evaluation threw: ' + String((d.exception && (d.exception.description || d.exception.value)) || d.text).slice(0, 300)); }
  return r.result && r.result.result ? r.result.result.value : undefined;
};
const poll2 = async (expr, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 30000)) { let v = false; try { v = await ev2(expr); } catch { v = false; } if (v === true) return true; await sleep(300); } return false; };
ok('R1 setup: the second tab boots the same app', await poll2(`typeof upPut === 'function' && typeof loadRoute === 'function'`, 30000));
await ev2(`(async () => {
  await upDel('tabtest');
  await upPut('tabtest', ${JSON.stringify(PACK_B)});
  if (typeof instRegNote === 'function') instRegNote('tabtest', 'genB'); // the note the replacement's own create commit makes (absent on the pre-fix tree: the row check alone is what that tree has)
  lsSet(routeKeys('tabtest').notes, JSON.stringify({ 'Main St': [{ k: 'note', at: '2026-12-26T00:00:00.000Z', text: 'replacement note' }] }));
  lsSet(routeKeys('tabtest').trail, JSON.stringify([[43, -79, 1000]]));
  return true;
})()`);

ok('R1 setup: the replacement is visible in the stale tab before it acts',
  await poll(`(() => { try { const p = JSON.parse(lsGet(routeKeys('tabtest').notes) || '{}'); const t = ((p['Main St'] || [])[0] || {}).text;
    return t === 'replacement note' && lsGet('snowroute.v2.instreg.tabtest') === 'genB'; } catch { return false; } })()`, 15000));

const r1a = await J(`(() => {
  const stale = activeInstanceStale();
  const r = setNoteText('Main St', 'tab1 stale edit');
  const persisted = JSON.parse(lsGet(routeKeys('tabtest').notes) || '{}');
  const texts = []; for (const list of Object.values(persisted)) for (const e of (list || [])) if (e && e.k === 'note') texts.push(e.text);
  return { stale, okFlag: r.ok, texts };
})()`);
ok('R1.1 the unrefreshed stale tab detects the replacement and its note save is refused | ' + JSON.stringify(r1a),
  r1a.stale === true && r1a.okFlag === false && r1a.texts.length === 1 && r1a.texts[0] === 'replacement note');
const r1draft = await J(`(() => { const d = peekStaleNoteDraft('tabtest', 'Main St'); return d ? { text: d.text, gen: d.gen } : null; })()`);
ok('R1.1 the refused edit survives as a recoverable draft tagged with its generation | ' + JSON.stringify(r1draft),
  !!r1draft && r1draft.text === 'tab1 stale edit' && r1draft.gen === 'genA');

const r1b = await J(`(async () => {
  trail = [[43.5, -79.5, 2000]]; markDirty('trail');
  PERSIST.flush(true); // the forced flush is the same call the page-hide and timer paths make
  const histOk = HIST.save();
  const onDisk = JSON.parse(lsGet(routeKeys('tabtest').trail) || '[]');
  return { histOk, onDisk };
})()`);
ok('R1.2 the stale tab\u2019s forced flush and history save write nothing over the replacement | ' + JSON.stringify(r1b),
  r1b.histOk === false && r1b.onDisk.length === 1 && r1b.onDisk[0][0] === 43);

// R1.1 reopen state: reload tab 1; it now loads the replacement and edits land.
const r1mark = await bootMark();
await ev(`location.reload()`);
await waitReload(r1mark);
await poll(`typeof upPut === 'function' && typeof ROUTE_PACKS !== 'undefined' && ROUTE_PACKS.length > 0`, 30000);
await ev(`(async () => { await refreshPickerFromStore(); loadRoute('tabtest'); return true; })()`);
await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && activeRoute && activeRoute.id === 'tabtest'`, 20000);
const r1reopen = await J(`(() => { const r = setNoteText('Main St', 'post-reload edit'); return { gen: activeRoute.gen, okFlag: r.ok, note: noteTextOf('Main St') }; })()`);
ok('R1.1 after reopen the current instance edits normally | ' + JSON.stringify(r1reopen),
  r1reopen.gen === 'genB' && r1reopen.okFlag === true && r1reopen.note === 'post-reload edit');

// ---------- P2: a photo shared by two routes is reclaimed only when no owner remains ----------
const p2setup = await J(`(async () => {
  await refreshPickerFromStore(); loadRoute('5w');
  return true;
})()`);
await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && activeRoute && activeRoute.id === '5w'`, 20000);
const p2a = await J(`(async () => {
  const street5 = STREETNAMES[0];
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24;
  const cx = cv.getContext('2d'); cx.fillStyle = '#8844cc'; cx.fillRect(0, 0, 32, 24);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
  await phPut('sharedph', blob);
  notes[street5] = [{ k: 'photo', id: 'sharedph', at: new Date().toISOString(), gps: null }];
  const sv5 = saveAllWarned();
  await upPut('second', { id: 'second', name: 'Second', roads: { 'Main St': [[[43, -79], [43.001, -79]]] }, gen: 'genS' });
  await refreshPickerFromStore(); loadRoute('second');
  return { street5, sv5: sv5.ok };
})()`);
await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && activeRoute && activeRoute.id === 'second'`, 20000);
await notesSettled('second');
const p2b = await J(`(async () => {
  notes['Main St'] = [{ k: 'photo', id: 'sharedph', at: new Date().toISOString(), gps: null }];
  saveAllWarned();
  await deleteLivePhoto('Main St', 'sharedph'); // removes the second route's reference
  await runPhotoReclaim(); // the global reclaimer runs - Route 5W still owns the file
  const rec = await phGet('sharedph');
  loadRoute('5w');
  return { fileKept: !!rec };
})()`);
await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && activeRoute && activeRoute.id === '5w'`, 20000);
await notesSettled('5w');
ok('P2.1 deleting one route\u2019s reference leaves the shared file for the surviving route | ' + JSON.stringify(p2b), p2b.fileKept === true);

const p2c = await J(`(async () => {
  const street = Object.keys(notes).find(n => (notes[n] || []).some(e => e && e.k === 'photo' && e.id === 'sharedph'));
  const rk2 = routeKeys('second');
  const good = lsGet(rk2.notes);
  lsSet(rk2.notes, '{corrupt'); // staged BEFORE the delete: the delete's own ownership scan meets the unreadable record first
  await deleteLivePhoto(street, 'sharedph'); // the last reference goes; its reclaim must defer, never license
  const keptWhileDefer = await phGet('sharedph');
  lsSet(rk2.notes, good);
  await runPhotoReclaim();
  const afterHeal = await phGet('sharedph');
  return { street, keptWhileDefer: !!keptWhileDefer, goneAfterHeal: afterHeal === null };
})()`);
ok('P2.2 with no owner left the file is reclaimed; an unreadable route record defers cleanup until it reads again | ' + JSON.stringify(p2c),
  !!p2c.street && p2c.keptWhileDefer === true && p2c.goneAfterHeal === true);

// ---------- O1: one assessment everywhere ----------
// Two controlled resources on a local server, driven through the preload seam.
let o1mode = 'good';
const O1GOOD = new Uint8Array(2048).fill(0xab);
const O1MAINT = '<!doctype html><html><head><title>Maintenance</title></head><body>Service temporarily unavailable</body></html>';
const o1server = http.createServer((req, res) => {
  const cors = { 'access-control-allow-origin': '*' };
  if (req.url === '/a.bin' && o1mode === 'maint') { res.writeHead(200, { 'content-type': 'application/octet-stream', ...cors }); res.end(O1MAINT); return; }
  if (req.url === '/a.bin' || req.url === '/b.bin') { res.writeHead(200, { 'content-type': 'application/octet-stream', ...cors }); res.end(Buffer.from(O1GOOD)); return; }
  res.writeHead(404, cors); res.end();
});
await new Promise(r => o1server.listen(0, '127.0.0.1', r));
const o1base = 'http://127.0.0.1:' + o1server.address().port;
const urlA = o1base + '/a.bin', urlB = o1base + '/b.bin';
await ev(`(() => { preloadUrlList = () => [${JSON.stringify(urlA)}, ${JSON.stringify(urlB)}]; return true; })()`);
const pressDownload = async () => {
  await ev(`(() => { $('xPreStat').textContent = ''; $('xPre').click(); return true; })()`);
  let line = '';
  for (let i = 0; i < 40; i++) { await sleep(1000); line = await ev(`($('xPreStat').textContent || '')`); if (String(line).includes('saved')) break; }
  return String(line);
};
o1mode = 'good';
const o1p1 = await pressDownload();
const o1after1 = await J(`(async () => {
  const st = await packState();
  const tc = await caches.open('snowroute-tiles-v1'); // ordinary browsing keeps a fallback copy of A
  await tc.put(${JSON.stringify(urlA)}, new Response(new Uint8Array(2048).fill(0xab), { headers: { 'content-type': 'application/octet-stream' } }));
  return { cached: st.cached, total: st.total, complete: st.complete };
})()`);
ok('O1 press 1 (all good): both resources saved and Status agrees | ' + o1p1 + ' ' + JSON.stringify(o1after1),
  o1after1.cached === 2 && o1after1.total === 2 && o1after1.complete === true);

o1mode = 'maint';
const o1p2 = await pressDownload();
const o1after2 = await J(`(async () => {
  const oc = await caches.open('snowroute-offline-v1');
  const a = await oc.match(${JSON.stringify(urlA)});
  const aBytes = a ? (await a.blob()).size : null;
  const tc = await caches.open('snowroute-tiles-v1');
  const fallback = await tc.match(${JSON.stringify(urlA)});
  const st = await packState();
  return { aBytes, fallbackKept: !!fallback, cached: st.cached, total: st.total, complete: st.complete };
})()`);
ok('O1.1 the mislabelled maintenance page never replaced the working entry (the fallback copy is retired only because the pack copy is verified good) | ' + JSON.stringify(o1after2),
  o1after2.aBytes === 2048);
ok('O1.2 the download result distinguishes refreshed from retained | ' + o1p2,
  /1 refreshed/.test(o1p2) && /1 kept from before/.test(o1p2) && /saved 2 of 2/.test(o1p2));
ok('O1.3 Status agrees with the download result after the failed refresh | ' + JSON.stringify(o1after2),
  o1after2.cached === 2 && o1after2.complete === true);

// A present-but-invalid entry is retry-eligible: the next press replaces it.
o1mode = 'good';
const o1plant = await J(`(async () => {
  const oc = await caches.open('snowroute-offline-v1');
  await oc.put(${JSON.stringify(urlB)}, new Response('<!doctype html><html><body>oops</body></html>', { headers: { 'content-type': 'text/html' } }));
  const st = await packState();
  return { cached: st.cached, complete: st.complete };
})()`);
ok('O1.3 a present-but-invalid entry does not count as saved in Status | ' + JSON.stringify(o1plant),
  o1plant.cached === 1 && o1plant.complete === false);
const o1p3 = await pressDownload();
const o1after3 = await J(`(async () => {
  const oc = await caches.open('snowroute-offline-v1');
  const b = await oc.match(${JSON.stringify(urlB)});
  const bBytes = b ? (await b.blob()).size : null;
  const st = await packState();
  return { bBytes, cached: st.cached, complete: st.complete };
})()`);
ok('O1.1 the invalid entry was retried and replaced with the real body; Status agrees again | ' + o1p3 + ' ' + JSON.stringify(o1after3),
  o1after3.bBytes === 2048 && o1after3.cached === 2 && o1after3.complete === true);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 200));
o1server.close();
finish(R, proc);
