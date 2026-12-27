import { launchDrive, finish, bootThrough } from './harness.mjs';
import fs from 'node:fs';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive253: photo proof end to end - capture, stamp, store, preview,
// delete, the demo seed's gates, the backup package round-trip.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));
const JA = async (expr) => await ev(`(async () => { return (${expr}); })()`); // the harness evaluate awaits promises: async probes read their result straight back

ok('S0 app boots', await poll(`!!(window.map && typeof landPhoto === 'function' && typeof phGet === 'function')`, 30000));

// ---------- E: no photos referenced -> no package (the records-only path is untouched) ----------
const E1 = await ev(`(async () => { const pkg = await buildBackupPackage(buildBackup()); return pkg === null; })()`);
ok('E1 a backup with no photos referenced stays the plain records hand-off (package is null)', E1 === true);

// ---------- A: capture flow through the real file-field door ----------
await ev(`(async () => {
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 420;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#3a3f46'; cx.fillRect(0, 0, 640, 420);
  cx.fillStyle = '#cfd6dd'; cx.fillRect(40, 260, 560, 130);
  cx.fillStyle = '#22262b'; cx.fillRect(240, 60, 160, 200);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const f = new File([blob], 'drive253-shot.png', { type: 'image/png' });
  const dt = new DataTransfer(); dt.items.add(f);
  phCaptureStreet = 'Velmar';
  const inp = $('phFile'); inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()`);
ok('A1 the simulated capture lands a photo ref on the street', await poll(`streetPhotos('Velmar').length === 1`, 15000));
const A2 = await J(`(() => { const r = streetPhotos('Velmar')[0]; return { k: r.k, idOk: typeof r.id === 'string' && r.id.indexOf('ph-') === 0, atOk: isFinite(Date.parse(r.at)), gps: r.gps }; })()`);
ok('A2 the ref carries kind, id and capture time, and the no-fix marker is explicit (gps null - no fix in this rig) | ' + JSON.stringify(A2),
  A2.k === 'photo' && A2.idOk === true && A2.atOk === true && A2.gps === null);
const A3 = await JA(`(async () => { const r = streetPhotos('Velmar')[0]; const rec = await phGet(r.id); return rec && rec.blob ? { type: rec.blob.type, size: rec.blob.size } : null; })()`);
ok('A3 the stored file round-trips out of the photo store as a JPEG of proof size | ' + JSON.stringify(A3),
  !!A3 && A3.type === 'image/jpeg' && A3.size > 5000 && A3.size < 600000);
const A4 = await JA(`(async () => { const r = streetPhotos('Velmar')[0]; const rec = await phGet(r.id);
  const bmp = await createImageBitmap(rec.blob);
  const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const cx = cv.getContext('2d'); cx.drawImage(bmp, 0, 0);
  const amber = (x0, y0, x1, y1) => { const d = cx.getImageData(x0, y0, x1 - x0, y1 - y0).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i] > 200 && d[i + 1] > 110 && d[i + 1] < 210 && d[i + 2] < 140) n++; } return n; };
  const w = bmp.width, h = bmp.height;
  return { stampZone: amber(Math.round(w * 0.45), Math.round(h * 0.82), w, h), farZone: amber(0, 0, Math.round(w * 0.4), Math.round(h * 0.5)), w, h };
})()`);
ok('A4 the stamp is burned into the STORED pixels (amber print clustered in the bottom-right stamp zone, absent elsewhere) | ' + JSON.stringify(A4),
  A4.stampZone > 60 && A4.farZone === 0);

// ---------- A: the editor section (Streets seat) ----------
await ev(`(() => { const r = [...document.querySelectorAll('.srow')].find(x => x.querySelector('.nm').textContent === 'Velmar Drive'); r.querySelector('.nwrap').click(); return true; })()`);
ok('A5 the Streets editor opens for Velmar', await poll(`typeof NOTEEDIT !== 'undefined' && NOTEEDIT.openFor === 'Velmar' && !!document.querySelector('.noteEd .phSec')`, 10000));
const A6 = await J(`(() => { const sec = document.querySelector('.noteEd .phSec');
  const tiles = [...sec.querySelectorAll('.phTile')];
  return { lbl: sec.querySelector('.phLbl').textContent.replace(/\\s+/g, ' ').trim(), firstIsAdd: tiles[0].classList.contains('phAdd'),
    pics: tiles.filter(t => t.classList.contains('phPic')).length, chip: (tiles.find(t => t.classList.contains('phPic')) || {}).textContent || '',
    edLbl: document.querySelector('.noteEd .nedLbl').textContent };
})()`);
ok('A6 the section reads Photos - 1, Add tile first, one photo tile with a time chip; the editor label is Note | ' + JSON.stringify(A6),
  /^Photos/.test(A6.lbl) && A6.lbl.indexOf('1') >= 0 && A6.firstIsAdd === true && A6.pics === 1 && A6.chip.length > 0 && A6.edLbl === 'Note');
await ev(`(() => { document.querySelector('.noteEd .phPic').click(); return true; })()`);
ok('A7 tapping the tile opens the preview', await poll(`!$('photoView').classList.contains('pvOff')`, 10000));
const A8 = await J(`(() => ({ fit: getComputedStyle($('pvPhoto')).objectFit, src: ($('pvPhoto').getAttribute('src') || '').slice(0, 5), del: $('pvDel').textContent }))()`);
ok('A8 the preview fits the WHOLE photo (object-fit contain) and offers Delete photo | ' + JSON.stringify(A8),
  A8.fit === 'contain' && A8.src === 'blob:' && A8.del === 'Delete photo');
await ev(`$('pvDel').click(); true`);
await sleep(150);
const A9 = await J(`(() => ({ armed: $('pvDel').classList.contains('armed'), txt: $('pvDel').textContent, stillThere: streetPhotos('Velmar').length }))()`);
ok('A9 the first Delete tap only arms (the photo is still there) | ' + JSON.stringify(A9),
  A9.armed === true && A9.txt === 'Tap again to confirm delete' && A9.stillThere === 1);
await sleep(900);
await ev(`$('pvDel').click(); true`);
ok('A10 the armed second tap deletes: preview closed and the ref is gone', await poll(`$('photoView').classList.contains('pvOff') && streetPhotos('Velmar').length === 0`, 10000));
let A11 = -1;
for (let i = 0; i < 50 && A11 !== 0; i++) { A11 = await JA(`(async () => { const all = await phGetAll(); return all ? all.size : -1; })()`); if (A11 !== 0) await sleep(200); }
ok('A11 delete removed the FILE with the ref (the photo store is empty again) | size=' + A11, A11 === 0);
await ev(`(() => { const b = document.querySelector('.noteEd .nedDone'); if (b) b.click(); return true; })()`);
await sleep(300);

// ---------- X: the preview's top-middle X (Andrew's ruling) ----------
await ev(`(async () => {
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 420;
  const cx = cv.getContext('2d'); cx.fillStyle = '#3a3f46'; cx.fillRect(0, 0, 640, 420); cx.fillStyle = '#cfd6dd'; cx.fillRect(40, 260, 560, 130);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const f = new File([blob], 'drive253-shot-x.png', { type: 'image/png' });
  const dt = new DataTransfer(); dt.items.add(f);
  phCaptureStreet = 'Velmar';
  const inp = $('phFile'); inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()`);
ok('X0 a fresh capture lands on Velmar for the X tour', await poll(`streetPhotos('Velmar').length === 1`, 15000));
await ev(`(() => { const r = [...document.querySelectorAll('.srow')].find(x => x.querySelector('.nm').textContent === 'Velmar Drive'); r.querySelector('.nwrap').click(); return true; })()`);
await poll(`typeof NOTEEDIT !== 'undefined' && NOTEEDIT.openFor === 'Velmar' && !!document.querySelector('.noteEd .phPic')`, 10000);
await ev(`(() => { document.querySelector('.noteEd .phPic').click(); return true; })()`);
await poll(`!$('photoView').classList.contains('pvOff')`, 10000);
const X1 = await J(`(() => { const b = $('pvClose'), img = b.querySelector('img'), im = document.querySelector('.pvImg'), ir = im.getBoundingClientRect(), r = b.getBoundingClientRect();
  return { has: !!b, img: !!img, inImg: b.offsetParent === im, cx: Math.abs((r.left + r.width / 2) - (ir.left + ir.width / 2)), gap: ir.bottom - r.bottom, del: $('pvDel').textContent }; })()`);
ok('X1 the preview carries the white X at the BOTTOM MIDDLE of the photo (menu-X face stamped in, seated in the photo frame itself), Delete untouched | ' + JSON.stringify(X1),
  X1.has === true && X1.img === true && X1.inImg === true && X1.cx < 24 && X1.gap >= 4 && X1.gap <= 18 && X1.del === 'Delete photo');
await ev(`$('pvClose').click(); true`);
ok('X2 the X exits to the Streets editor, state untouched (editor open, photo still there, nothing deleted)',
  await poll(`$('photoView').classList.contains('pvOff') && NOTEEDIT.openFor === 'Velmar' && streetPhotos('Velmar').length === 1`, 10000));
await ev(`(() => { const b = document.querySelector('.noteEd .nedDone'); if (b) b.click(); return true; })()`);
await sleep(300);
await ev(`openNote('Velmar'); true`);
ok('X3 the pop-up note view opens with its photo section', await poll(`!$('noteModal').classList.contains('hidden') && !!document.querySelector('#noteModal .phPic')`, 10000));
await ev(`(() => { document.querySelector('#noteModal .phPic').click(); return true; })()`);
await poll(`!$('photoView').classList.contains('pvOff')`, 10000);
await ev(`$('pvClose').click(); true`);
ok('X4 the X exits back to the pop-up note view, photo intact',
  await poll(`$('photoView').classList.contains('pvOff') && !$('noteModal').classList.contains('hidden') && streetPhotos('Velmar').length === 1`, 10000));
await ev(`$('noteNo').click(); true`);
await sleep(300);
await ev(`(() => { const ref = streetPhotos('Velmar')[0]; const t = new Date().toISOString();
  const e = { at: t, startedAt: t, km: 0, via: {}, sides: { p: {}, t: {} }, items: { Velmar: t }, notes: { Velmar: [ref] } };
  HIST.replaceView(HIST.appended(e)); HIST.save(); return true; })()`);
await ev(`openClean(0); true`);
await poll(`!$('cleanView').classList.contains('hidden') && !!document.querySelector('#cleanView .cvRow')`, 10000);
await ev(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive'); row.click(); return true; })()`);
await sleep(300);
await ev(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive'); row.querySelector('.phPic').click(); return true; })()`);
await poll(`!$('photoView').classList.contains('pvOff')`, 10000);
await ev(`$('pvClose').click(); true`);
const X5 = await J(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive');
  return { off: $('photoView').classList.contains('pvOff'), cv: !$('cleanView').classList.contains('hidden'), detOpen: row.querySelector('.cvDet').style.display !== 'none', refs: photoRefs(history[0].notes.Velmar).length }; })()`);
ok('X5 the X exits back to the SAME clean detail, street still open, photo intact | ' + JSON.stringify(X5),
  X5.off === true && X5.cv === true && X5.detOpen === true && X5.refs === 1);
await ev(`(() => { HIST.deleteAt(0); HIST.save(); return true; })()`);
await sleep(300);
ok('X6 the staged archived entry is removed again (the seed gates below need an empty store)', await ev(`history.length === 0`));
await ev(`(async () => { const id = streetPhotos('Velmar')[0].id; await deleteLivePhoto('Velmar', id); return true; })()`);
ok('X7 the tour photo is deleted from the live street too (later sections count an empty photo store)', await poll(`streetPhotos('Velmar').length === 0`, 10000));

// ---------- C: the demo seed ----------
const seedB64 = {};
for (const f of ['astona-0915.jpg', 'astona-0922.jpg', 'velmar-1142.jpg', 'velmar-1147.jpg', 'velmar-1153.jpg']) {
  seedB64[f] = fs.readFileSync(new URL('../../assets/seed-photos/' + f, import.meta.url)).toString('base64'); // resolved from the drive's own seat: run.mjs runs drives from tests/browser, never the repo root
}
await ev(`(() => { const real = window.fetch.bind(window);
  const B = ${JSON.stringify(seedB64)};
  window.fetch = (u, o) => { const name = String(u).split('seed-photos/')[1];
    if (name && B[name]) { const bin = atob(B[name]); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return Promise.resolve(new Response(new Blob([bytes], { type: 'image/jpeg' }), { status: 200 })); }
    return real(u, o); };
  return true; })()`);
await ev(`(async () => { await maybeSeedDemoClean(); return true; })()`);
ok('C1 the seed fires into the empty cleans store', await poll(`history.length === 1`, 15000));
const C2 = await J(`(() => { const h = history[0];
  const refs = n => ((h.notes || {})[n] || []).filter(f => f.k === 'photo').length;
  const texts = n => ((h.notes || {})[n] || []).filter(f => f.k === 'note').length;
  return { streets: Object.keys(h.items || {}).length, astona: refs('Astona'), velmar: refs('Velmar'), boddyTexts: texts('Boddy'), marked: localStorage.getItem('snowroute.v1.photoseed') };
})()`);
ok('C2 the seeded clean is the Dec 6 story: 34 streets, Astona 2 photos, Velmar 3, Boddy note only, marker set | ' + JSON.stringify(C2),
  C2.streets === 34 && C2.astona === 2 && C2.velmar === 3 && C2.boddyTexts === 1 && C2.marked === '1');
const C3 = await JA(`(async () => { const rec = await phGet('seed-velmar-1142'); return rec && rec.blob ? rec.blob.size : 0; })()`);
ok('C3 the seed photo files are in the store | size=' + C3, C3 > 10000);
await ev(`(async () => { await maybeSeedDemoClean(); return true; })()`);
await sleep(400);
ok('C4 the seed never fires twice (marker gate)', await ev(`history.length === 1`));
await ev(`openClean(0); true`);
ok('C5 the seeded clean opens in Previous cleans', await poll(`!$('cleanView').classList.contains('hidden') && !!document.querySelector('#cleanView .cvRow')`, 10000));
await ev(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive'); row.click(); return true; })()`);
await sleep(300);
const C6 = await J(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive');
  const det = row.querySelector('.cvDet'); const grid = det.querySelector('.phGrid');
  return { detShown: det.style.display !== 'none', tiles: grid ? grid.querySelectorAll('.phPic').length : 0, addTiles: grid ? grid.querySelectorAll('.phAdd').length : -1 };
})()`);
ok('C6 the photo street opens to its tiles (3 photos, no Add tile in a finished clean) | ' + JSON.stringify(C6),
  C6.detShown === true && C6.tiles === 3 && C6.addTiles === 0);
await ev(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive'); row.querySelector('.phPic').click(); return true; })()`);
ok('C7 a tile in the past clean opens the same preview', await poll(`!$('photoView').classList.contains('pvOff') && ($('pvPhoto').getAttribute('src') || '').indexOf('blob:') === 0`, 10000));
await ev(`$('pvBack').click(); true`);
await sleep(300);
await send('Page.reload', {}, S);
await bootThrough(ev, poll); // the seeded clean is now a LOADED entry, with a raw twin in the history repository
await ev(`openClean(0); true`);
await poll(`!$('cleanView').classList.contains('hidden') && !!document.querySelector('#cleanView .cvRow')`, 10000);
await ev(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive'); row.click(); return true; })()`);
await sleep(300);
await ev(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive'); row.querySelector('.phPic').click(); return true; })()`);
ok('C7b the first tile reopens the preview for the archived delete', await poll(`!$('photoView').classList.contains('pvOff')`, 10000));
await ev(`$('pvDel').click(); true`);
await sleep(900);
await ev(`$('pvDel').click(); true`);
ok('C7c the archived delete removes the ref from the open clean', await poll(`photoRefs(history[0].notes.Velmar).length === 2`, 10000));
await send('Page.reload', {}, S);
await bootThrough(ev, poll); // the reload lands at the route picker: walk the same door in again
const C7D_SNIP = `(async () => { const rec = await phGet('seed-velmar-1142'); return { refs: photoRefs(history[0].notes.Velmar).length, file: rec ? 1 : 0 }; })()`;
let C7d = { refs: -1, file: -1 };
for (let i = 0; i < 50 && !(C7d.refs === 2 && C7d.file === 0); i++) { C7d = await JA(C7D_SNIP); if (!(C7d.refs === 2 && C7d.file === 0)) await sleep(200); }
ok('C7d after a reload the archived deletion STANDS (2 refs, deleted file gone - no unavailable tile returns) | ' + JSON.stringify(C7d),
  C7d.refs === 2 && C7d.file === 0);
await ev(`openClean(0); true`);
await poll(`!$('cleanView').classList.contains('hidden') && !!document.querySelector('#cleanView .cvRow')`, 10000);
await ev(`(() => { document.querySelector('#cleanView .cvDel').click(); return true; })()`);
await sleep(150);
const C8 = await J(`(() => document.querySelector('#cleanView .cvDel').textContent)()`);
await sleep(900);
await ev(`(() => { document.querySelector('#cleanView .cvDel').click(); return true; })()`);
ok('C8 deleting the seeded clean removes it from Previous cleans | armed text was: ' + C8, await poll(`history.length === 0`, 10000));
let C9 = -1;
for (let i = 0; i < 50 && C9 !== 0; i++) { C9 = await JA(`(async () => { const all = await phGetAll(); return all ? all.size : -1; })()`); if (C9 !== 0) await sleep(200); }
ok('C9 the clean delete took its photo files with it (the store is empty) | size=' + C9, C9 === 0);
await ev(`(async () => { await maybeSeedDemoClean(); return true; })()`);
await sleep(400);
ok('C10 a later delete-all never resurrects the demo (marker gate holds)', await ev(`history.length === 0`));

// ---------- B: backup package round-trip ----------
await ev(`(async () => {
  const cv = document.createElement('canvas'); cv.width = 500; cv.height = 340;
  const cx = cv.getContext('2d'); cx.fillStyle = '#454a51'; cx.fillRect(0, 0, 500, 340); cx.fillStyle = '#d7dde3'; cx.fillRect(30, 200, 440, 110);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const f = new File([blob], 'drive253-shot2.png', { type: 'image/png' });
  const dt = new DataTransfer(); dt.items.add(f);
  phCaptureStreet = 'Astona';
  const inp = $('phFile'); inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()`);
ok('B1 a capture lands on Astona', await poll(`streetPhotos('Astona').length === 1`, 15000));
const B2 = await JA(`(async () => { const id = streetPhotos('Astona')[0].id;
  const pkg = await buildBackupPackage(buildBackup());
  if (!pkg) return { pkg: false };
  const members = await zipRead(pkg.blob);
  const rec = await phGet(id);
  return { pkg: true, id, missing: pkg.missing, hasJson: !!members.get('snowroute-backup.json'), hasPhoto: !!members.get('photos/' + id + '.jpg'),
    photoSize: members.get('photos/' + id + '.jpg') ? members.get('photos/' + id + '.jpg').size : 0, storedSize: rec.blob.size };
})()`);
ok('B2 the backup package carries the records JSON and the photo file, nothing reported missing | ' + JSON.stringify(B2),
  B2.pkg === true && B2.missing === 0 && B2.hasJson === true && B2.hasPhoto === true && B2.photoSize === B2.storedSize);
await ev(`(async () => { window.__pkgBlob = (await buildBackupPackage(buildBackup())).blob;
  const id = streetPhotos('Astona')[0].id; await deleteLivePhoto('Astona', id); return true; })()`);
const B3 = await JA(`(async () => { const rec = await phGet(${JSON.stringify(B2.id)}); return { refs: streetPhotos('Astona').length, rec: rec ? 1 : 0 }; })()`);
// B3 probes the DELETED photo's own key (B2.id): a file left behind would read back and fail honestly
ok('B3 the photo is wiped (ref gone, file gone) before the restore | ' + JSON.stringify(B3), B3.refs === 0 && B3.rec === 0);
const bootMark = await ev(`window.__bootAt`);
await ev(`(async () => { const f = new File([window.__pkgBlob], 'snowroute-backup.zip', { type: 'application/zip' });
  const dt = new DataTransfer(); dt.items.add(f);
  const inp = $('xFile'); inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
ok('B4a the restore reloads the app (its own completion step)', await poll(`window.__bootAt !== ${JSON.stringify(bootMark)}`, 30000));
await bootThrough(ev, poll); // a restore lands back at the route picker: walk the same door in again
ok('B4 restoring the package through the Import file door brings the ref back', await poll(`streetPhotos('Astona').length === 1`, 15000));
const B5 = await JA(`(async () => { const id = streetPhotos('Astona')[0].id; const rec = await phGet(id); return rec && rec.blob ? rec.blob.size : 0; })()`);
ok('B5 and the photo FILE is back in the store with it | size=' + B5, B5 > 5000);

// ---------- D: the seed stays out of a store that has had cleans ----------
await ev(`(async () => { localStorage.removeItem('snowroute.v1.photoseed');
  HIST.replaceView(HIST.appended(buildSeedEntry())); HIST.save();
  await maybeSeedDemoClean(); return true; })()`);
await sleep(400);
const D1 = await J(`(() => ({ n: history.length, marked: localStorage.getItem('snowroute.v1.photoseed') }))()`);
ok('D1 with a clean already present the seed stands down and marks the moment passed | ' + JSON.stringify(D1),
  D1.n === 1 && D1.marked === '1');

finish(R, proc);
