import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, send, S, ev, poll } = await launchDrive();
await bootThrough(ev, poll);

// drive254: the summary pop-up, the reworked past-clean
// detail, the one-PDF share, the place-keeping delete.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));
const JA = async (expr) => await ev(`(async () => { return (${expr}); })()`);
const waitPhotoDeleteArmed = async () => await poll(`$('pvDel').classList.contains('armed') && $('pvDel').textContent === 'Tap again to confirm delete' &&
  isFinite(pvArmedAt) && performance.now() - pvArmedAt >= 700`, 10000); // poll the armed state past its 700 ms minimum before confirming

ok('S0 app boots with the Phase 2 surface', await poll(`!!(window.map && typeof CLEAN !== 'undefined' && typeof CLEAN.facts === 'function' && typeof buildCleanPdf === 'function' && !!$('sumModal'))`, 30000));

// stage photo files + refs the store's own way (capture itself is drive253's claim)
const stagePhoto = async (street, id, atMs) => {
  await ev(`(async () => {
    const cv = document.createElement('canvas'); cv.width = 480; cv.height = 320;
    const cx = cv.getContext('2d'); cx.fillStyle = '#40464e'; cx.fillRect(0, 0, 480, 320); cx.fillStyle = '#d5dbe1'; cx.fillRect(30, 190, 420, 100);
    cx.fillStyle = '#20242a'; cx.font = '28px sans-serif'; cx.fillText(${JSON.stringify(id)}, 40, 80); // unique pixels per photo: identical bytes would dedupe to one embedded image
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
    await phPut(${JSON.stringify(id)}, blob);
    notes[${JSON.stringify(street)}] = (notes[${JSON.stringify(street)}] || []).concat([{ k: 'photo', id: ${JSON.stringify(id)}, at: new Date(${atMs}).toISOString(), gps: null }]);
    saveAllWarned(); return true;
  })()`);
};

// ---------- S: the summary pop-up, off the real finish flow ----------
const T0 = Date.now() - 3 * 3600000;
await ev(`(() => { runStart = ${T0}; saveStart();
  markDone('Velmar', 'tap'); markDone('Mellings', 'tap'); markDone('Astona', 'tap');
  setNoteText('Velmar', 'drive254 velmar note'); setNoteText('Astona', 'drive254 astona note');
  return true; })()`);
await stagePhoto('Velmar', 'd254-v1', T0 + 600000);
await stagePhoto('Velmar', 'd254-v2', T0 + 900000);
await stagePhoto('Astona', 'd254-a1', T0 + 1200000);
await ev(`$('resetBtn').click(); true`);
ok('S1 the finish pop-up opens first', await poll(`!$('finModal').classList.contains('hidden')`, 10000));
await ev(`$('finYes').click(); true`);
ok('S2 confirming Finish replaces it with the summary pop-up', await poll(`!$('sumModal').classList.contains('hidden') && $('finModal').classList.contains('hidden')`, 10000));
const S3 = await J(`(() => { const cells = {}; [...document.querySelectorAll('#sumStats .cell')].forEach(c => { cells[c.querySelector('.l').textContent] = c.querySelector('.v').textContent; });
  const h = history[0]; const f = CLEAN.facts(h);
  const stretches = ['Velmar', 'Mellings', 'Astona'].reduce((s, n) => s + STRETCH[n].parts.length, 0);
  return { cells, route: document.querySelector('#sumModal .sumRoute').textContent, title: document.querySelector('#sumModal h3').textContent,
    meta: $('sumMeta').textContent, wantMeta: cleanMetaText(f), wantStretches: String(stretches),
    danger: document.querySelectorAll('#sumModal .danger').length, share: $('sumShare').textContent, close: $('sumClose').textContent,
    facts: { streets: f.streets, notes: f.notes, photos: f.photos } }; })()`);
ok('S3 the pop-up figures are counted from the ARCHIVED record: 3 streets, its stretches, 2 notes, 3 photos | ' + JSON.stringify(S3),
  S3.title === 'Clean complete' && S3.route.length > 0 && S3.cells['STREETS DONE'] === '3' && S3.cells['STRETCHES DONE'] === S3.wantStretches &&
  S3.cells['NOTES'] === '2' && S3.cells['PHOTOS'] === '3' && S3.facts.streets === 3 && S3.facts.notes === 2 && S3.facts.photos === 3);
ok('S4 the meta is the two ruled lines and there is no red anywhere in the pop-up | ' + JSON.stringify({ meta: S3.meta, danger: S3.danger }),
  S3.meta === S3.wantMeta && S3.meta.split('\n').length === 2 && /^Started .* · Finished /.test(S3.meta) && S3.meta.includes('Total elapsed') && S3.danger === 0 &&
  S3.share === 'Share summary' && S3.close === 'Close');
await ev(`$('sumClose').click(); true`);
ok('S5 Close returns to the board as the finish flow leaves it (pop-up gone, board cleared, clean saved)',
  await poll(`$('sumModal').classList.contains('hidden') && history.length === 1 && doneSet.size === 0`, 10000));

// ---------- D: the past-clean detail in its ruled form ----------
await ev(`openClean(0); true`);
await poll(`!$('cleanView').classList.contains('hidden') && !!document.querySelector('#cleanView .cvRow')`, 10000);
const D1 = await J(`(() => { const cv = $('cleanView');
  const cells = {}; [...cv.querySelectorAll('.statgrid .cell')].forEach(c => { cells[c.querySelector('.l').textContent] = c.querySelector('.v').textContent; });
  const rows = [...cv.querySelectorAll('.cvRow')].map(r => ({ nm: r.querySelector('.cvNm').textContent, tm: r.querySelector('.cvTm').textContent,
    note: !!r.querySelector('.cvNoteIco'), cam: !!r.querySelector('.cvCamIco'), detOpen: r.querySelector('.cvDet').style.display !== 'none' }));
  const share = cv.querySelector('.cvShare'), del = cv.querySelector('.cvDel');
  return { cells, rows, hasMeta: !!cv.querySelector('.cvMeta'), all: cv.textContent,
    shareAboveDel: !!(share && del) && (share.compareDocumentPosition(del) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    para: /Pace divides/.test(cv.textContent) }; })()`);
ok('D1 the detail wears the summary form: same four figures, no meta block, no explanatory paragraph | ' + JSON.stringify(D1.cells),
  D1.cells['STREETS DONE'] === '3' && D1.cells['NOTES'] === '2' && D1.cells['PHOTOS'] === '3' && D1.hasMeta === false && D1.para === false);
ok('D2 rows sit CLOSED with the time completed only; note + camera icons ride the Velmar and Astona lines, Mellings bare | ' + JSON.stringify(D1.rows),
  D1.rows.length === 3 && D1.rows.every(r => r.detOpen === false) &&
  D1.rows.every(r => !/span|gap|marked/i.test(r.tm) && /(AM|PM)/.test(r.tm)) &&
  D1.rows.find(r => r.nm === 'Velmar Drive').note === true && D1.rows.find(r => r.nm === 'Velmar Drive').cam === true &&
  D1.rows.find(r => r.nm === 'Astona Boulevard').note === true && D1.rows.find(r => r.nm === 'Astona Boulevard').cam === true &&
  D1.rows.find(r => r.nm === 'Mellings Drive').note === false && D1.rows.find(r => r.nm === 'Mellings Drive').cam === false);
const FORBID = ['marked in one ' + 'go', 'Marked' + ':', 'How' + ':', 'marked by ' + 'tap', 'GPS ' + 'suggestion', 'Streets done ' + 'in']; // joined at runtime: the retired strings are asserted absent, never re-typed as premises
ok('D3 NO evidence text anywhere in the rendered detail (no Marked line, no span, no how-marked, no doubled note glyph)',
  FORBID.every(f => !D1.all.includes(f)) && !D1.all.includes('📝'));
ok('D4 Share summary sits directly above Delete this clean', D1.shareAboveDel === true);
await ev(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Velmar Drive'); r.click(); return true; })()`);
await poll(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Velmar Drive'); const det = r && r.querySelector('.cvDet');
  return !!det && det.style.display !== 'none' && det.textContent.includes('drive254 velmar note') && det.querySelectorAll('.phPic').length === 2; })()`, 10000); // poll the opened detail D5 samples, not a fixed wait
const D5 = await J(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Velmar Drive');
  const det = r.querySelector('.cvDet');
  return { open: det.style.display !== 'none', txt: det.textContent, tiles: det.querySelectorAll('.phPic').length,
    kids: [...det.children].map(c => c.classList.contains('cvNt') || c.classList.contains('phGrid')) }; })()`);
ok('D5 tapping the street opens ONLY its note text and photo tiles (bare note, no icon beside it) | ' + JSON.stringify(D5),
  D5.open === true && D5.txt.includes('drive254 velmar note') && !D5.txt.includes('📝') && D5.tiles === 2 &&
  D5.kids.every(k => k === true));
const D6 = await J(`(() => { const t = new Date().toISOString();
  const h = { at: t, startedAt: t, km: 0, via: {}, items: { Astona: t }, notes: {},
    sides: { p: { Astona: STRETCH.Astona.parts.map(() => 3), Velmar: [3, 0, 0] }, t: {} } };
  const f = CLEAN.facts(h);
  return { stretches: f.stretches, want: STRETCH.Astona.parts.length + 1, streets: f.streets }; })()`);
ok('D6 stretches done counts a completed stretch on a street the night never finished (the sides journal is the record) | ' + JSON.stringify(D6),
  D6.stretches === D6.want && D6.streets === 1);

// ---------- A: the archived delete keeps your place (scope addition 2) ----------
await ev(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Astona Boulevard'); r.click(); return true; })()`);
await poll(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Astona Boulevard'); const det = r && r.querySelector('.cvDet');
  return !!det && det.style.display !== 'none'; })()`, 10000); // poll Astona's detail open before setting the scroll position
await ev(`(() => { $('cleanView').scrollTop = 90; return true; })()`);
const A0 = await J(`(() => ({ scroll: $('cleanView').scrollTop, idx: cleanIdx }))()`);
await ev(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Velmar Drive'); r.querySelector('.phPic').click(); return true; })()`);
await poll(`!$('photoView').classList.contains('pvOff')`, 10000);
await ev(`$('pvDel').click(); true`);
await waitPhotoDeleteArmed();
await ev(`$('pvDel').click(); true`);
await poll(`$('photoView').classList.contains('pvOff')`, 10000);
// the preview closes before the archived delete lands: wait for the record itself
await poll(`photoRefs(history[0].notes.Velmar).length === 1 && (() => { const v = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Velmar Drive');
  const pv = document.querySelector('#cleanView .cvPhotosV'); return !!v && v.querySelectorAll('.phPic').length === 1 && !!pv && pv.textContent === '2'; })()`, 10000);
const A1 = await J(`(() => { const cv = $('cleanView');
  const v = [...cv.querySelectorAll('.cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Velmar Drive');
  const a = [...cv.querySelectorAll('.cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Astona Boulevard');
  const cells = {}; [...cv.querySelectorAll('.statgrid .cell')].forEach(c => { cells[c.querySelector('.l').textContent] = c.querySelector('.v').textContent; });
  return { cvShown: !cv.classList.contains('hidden'), padHidden: $('pacePad').style.display === 'none', idx: cleanIdx,
    vOpen: v.querySelector('.cvDet').style.display !== 'none', vTiles: v.querySelectorAll('.phPic').length,
    aOpen: a.querySelector('.cvDet').style.display !== 'none', aTxt: a.querySelector('.cvDet').textContent,
    photos: cells['PHOTOS'], scroll: cv.scrollTop, refs: photoRefs(history[0].notes.Velmar).length }; })()`);
ok('A1 the archived delete returns to the SAME spot: same clean, Velmar still open with 1 tile, count updated to 2, list not re-entered | ' + JSON.stringify(A1),
  A1.cvShown === true && A1.padHidden === true && A1.idx === A0.idx && A1.vOpen === true && A1.vTiles === 1 && A1.photos === '2' && A1.refs === 1);
ok('A2 the other opened street (Astona, note open) and the scroll position survive the delete | ' + JSON.stringify({ aOpen: A1.aOpen, scroll: A1.scroll, want: A0.scroll }),
  A1.aOpen === true && A1.aTxt.includes('drive254 astona note') && A1.scroll === A0.scroll);
await ev(`(async () => { const t = new Date().toISOString();
  const cv2 = document.createElement('canvas'); cv2.width = 480; cv2.height = 320;
  const cx = cv2.getContext('2d'); cx.fillStyle = '#40464e'; cx.fillRect(0, 0, 480, 320); cx.fillStyle = '#20242a'; cx.font = '28px sans-serif'; cx.fillText('d254-n1', 40, 80);
  const blob = await new Promise(r => cv2.toBlob(r, 'image/jpeg', 0.9));
  await phPut('d254-n1', blob);
  history.unshift({ at: t, startedAt: t, km: 0, via: {}, sides: { p: {}, t: {} }, items: { Velmar: t },
    notes: { Boddy: [{ k: 'note', text: 'drive254 boddy note', at: t }, { k: 'photo', id: 'd254-n1', at: t, gps: null }] } });
  HIST.save(); openClean(0); return true; })()`);
await poll(`!![...document.querySelectorAll('#cleanView .cvRow')].find(x => x.textContent.includes('Boddy'))`, 10000);
const A3 = await J(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.textContent.includes('Boddy'));
  return { tiles: r.querySelectorAll('.phPic').length, photos: document.querySelector('#cleanView .cvPhotosV').textContent }; })()`);
ok('A3 a noted-only street renders its photo in the detail with the total at 1 | ' + JSON.stringify(A3),
  A3.tiles === 1 && A3.photos === '1');
await ev(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.textContent.includes('Boddy')); r.querySelector('.phPic').click(); return true; })()`);
await poll(`!$('photoView').classList.contains('pvOff')`, 10000);
await ev(`$('pvDel').click(); true`);
await waitPhotoDeleteArmed();
await ev(`$('pvDel').click(); true`);
await poll(`$('photoView').classList.contains('pvOff')`, 10000);
await poll(`photoRefs(history[0].notes.Boddy).length === 0 && (() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.textContent.includes('Boddy'));
  const pv = document.querySelector('#cleanView .cvPhotosV'); return !!r && r.querySelectorAll('.phPic').length === 0 && !!pv && pv.textContent === '0'; })()`, 10000); // wait for the in-place refresh A4 samples, not only the record
const A4 = await J(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.textContent.includes('Boddy'));
  return { tiles: r.querySelectorAll('.phPic').length, photos: document.querySelector('#cleanView .cvPhotosV').textContent }; })()`);
ok('A4 deleting a noted-only photo refreshes the visible PHOTOS total in place (1 to 0), tile gone | ' + JSON.stringify(A4),
  A4.tiles === 0 && A4.photos === '0');

// ---------- P: the PDF, end to end ----------
const pdfTextOf = `(async (bytes) => {
  const raw = new TextDecoder('latin1').decode(bytes);
  let out = raw;
  const re = /stream\\r?\\n([\\s\\S]*?)\\r?\\nendstream/g; let m;
  while ((m = re.exec(raw))) { try { const data = Uint8Array.from(m[1], c => c.charCodeAt(0));
    const dec = new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')));
    out += await dec.text(); } catch (e) {} }
  const lits = []; const lr = /\\((?:[^()\\\\]|\\\\.)*\\)/g; let lm;
  while ((lm = lr.exec(out))) lits.push(lm[0].slice(1, -1).replace(/\\\\([()\\\\])/g, '$1'));
  return out + '\\n' + lits.join(''); })`; // the joined string literals read wrapped lines as one continuous text
const P1 = await JA(`(async () => { const h = history.find(x => photoRefs((x.notes || {}).Velmar || []).length === 1 && photoRefs((x.notes || {}).Astona || []).length === 1); const doc = await buildCleanPdf(h);
  const bytes = new Uint8Array(doc.output('arraybuffer'));
  const text = await (${pdfTextOf})(bytes);
  const raw = new TextDecoder('latin1').decode(bytes);
  return { head: raw.slice(0, 5), pages: doc.getNumberOfPages(), recorded: CLEAN.facts(h).photos,
    images: (raw.match(/\\/Subtype \\/Image/g) || []).length, len: bytes.length,
    hasVelmar: text.includes('Velmar'), hasNote: text.includes('drive254 velmar note') }; })()`);
ok('P1 the PDF builds from the stored record: real PDF bytes, images embedded == photos still stored (2 after the delete) | ' + JSON.stringify(P1),
  P1.head === '%PDF-' && P1.pages >= 1 && P1.recorded === 2 && P1.images === 2 && P1.hasVelmar === true && P1.hasNote === true);
await ev(`(() => { runStart = Date.now() - 3600000; saveStart(); markDone('Velmar', 'tap'); markDone('Mellings', 'tap'); markDone('Astona', 'tap'); return true; })()`);
// three streets: under three, a finish is an unsaved clear and no summary exists to share
await ev(`$('resetBtn').click(); true`);
await poll(`!$('finModal').classList.contains('hidden')`, 10000);
await ev(`$('finYes').click(); true`);
await poll(`!$('sumModal').classList.contains('hidden')`, 10000);
const capInstall = `(async () => { window.__capBlob = null; window.__capOrig = URL.createObjectURL;
  URL.createObjectURL = b => { window.__capBlob = b; return 'blob:cap'; };
  navigator.canShare = () => false; return true; })()`; // canShare off: the seats take the download rung, whose blob is the handed-over file
const capRead = `(async () => { const b = window.__capBlob; if (!b) return null;
  const bytes = new Uint8Array(await b.arrayBuffer());
  const text = await (${pdfTextOf})(bytes);
  return { len: bytes.length, head: new TextDecoder('latin1').decode(bytes.slice(0, 5)), text }; })()`;
await ev(capInstall);
await ev(`$('sumShare').click(); true`);
await poll(`!!window.__capBlob`, 15000);
const capA = await JA(capRead);
await ev(`(() => { window.__capBlob = null; $('sumClose').click(); return true; })()`);
await poll(`$('sumModal').classList.contains('hidden')`, 10000);
await ev(`openClean(history.findIndex(h => h.items && h.items.Mellings && h.items.Astona && !Object.keys(h.notes || {}).length)); true`); // the mini-clean itself: the list orders by start, so index 0 is the Boddy entry here
await poll(`document.querySelectorAll('#cleanView .cvRow').length === 3 && !!document.querySelector('#cleanView .cvShare')`, 10000); // the mini-clean's own detail, not the previous clean's leftover view
await ev(`document.querySelector('#cleanView .cvShare').click(); true`);
await poll(`!!window.__capBlob`, 15000);
const capB = await JA(capRead);
await ev(`(() => { URL.createObjectURL = window.__capOrig; delete navigator.canShare; return true; })()`);
const P2 = await JA(`(() => { const norm = s => s.replace(/D:\\d{14}[^)]*/g, 'DATE').replace(/\\/ID \\[\\s*<[^>]*>\\s*<[^>]*>\\s*\\]/g, '/ID[]');
  const na = norm(${JSON.stringify(capA.text)}), nb = norm(${JSON.stringify(capB.text)});
  return { la: ${capA.len}, lb: ${capB.len}, sameText: na === nb, headA: ${JSON.stringify(capA.head)}, headB: ${JSON.stringify(capB.head)} }; })()`);
ok('P2 the two Share CONTROLS (summary pop-up and past-clean detail) hand over the same document for the same clean | ' + JSON.stringify(P2),
  P2.la === P2.lb && P2.sameText === true && P2.headA === '%PDF-' && P2.headB === '%PDF-');
const P3 = await JA(`(async () => { const t = new Date().toISOString();
  const e = { at: t, startedAt: t, km: 0, via: {}, sides: { p: {}, t: {} }, items: { Velmar: t },
    notes: { Velmar: [{ k: 'note', text: 'drive254 plain note', at: t }] } };
  const doc = await buildCleanPdf(e); const bytes = new Uint8Array(doc.output('arraybuffer'));
  const raw = new TextDecoder('latin1').decode(bytes);
  return { images: (raw.match(/\\/Subtype \\/Image/g) || []).length }; })()`);
ok('P3 a clean with NO photos gets NO photo boxes: zero image objects in the document | ' + JSON.stringify(P3),
  P3.images === 0);
const P4 = await JA(`(async () => { const t = new Date().toISOString();
  const e = { at: t, startedAt: t, km: 0, via: {}, sides: { p: {}, t: {} }, items: { Velmar: t },
    notes: { Velmar: [{ k: 'photo', id: 'd254-v2', at: t, gps: null }, { k: 'photo', id: 'd254-gone', at: t, gps: null }] } };
  const doc = await buildCleanPdf(e); const bytes = new Uint8Array(doc.output('arraybuffer'));
  const raw = new TextDecoder('latin1').decode(bytes);
  const text = await (${pdfTextOf})(bytes);
  return { images: (raw.match(/\\/Subtype \\/Image/g) || []).length, recorded: photoRefs(e.notes.Velmar).length,
    ph: text.includes('Photo unavailable - no longer stored') && text.includes('on this phone'), // the ruled sentence, wrapped inside its box: both fragments are the claim
    honest: text.includes('2 recorded - 1 in this document') }; })()`);
ok('P4 a missing file becomes the stamped placeholder and the facts count honestly (2 recorded - 1 in this document) | ' + JSON.stringify(P4),
  P4.images === 1 && P4.recorded === 2 && P4.ph === true && P4.honest === true);
const P6 = await JA(`(async () => { const t = new Date().toISOString();
  const long = Array.from({ length: 300 }, (_, i) => 'marker line ' + i + ' lorem ipsum dolor sit amet').join(' ') + ' FINALMARKER';
  const e = { at: t, startedAt: t, km: 0, via: {}, sides: { p: {}, t: {} }, items: { Velmar: t },
    notes: { Velmar: [{ k: 'note', text: long, at: t }] } };
  const doc = await buildCleanPdf(e); const bytes = new Uint8Array(doc.output('arraybuffer'));
  const text = await (${pdfTextOf})(bytes);
  return { pages: doc.getNumberOfPages(), tail: text.includes('FINALMARKER') }; })()`);
ok('P6 a note longer than one page flows across pages: the document grows and the last line is in it | ' + JSON.stringify(P6),
  P6.pages >= 3 && P6.tail === true);
await ev(`(async () => { const cv3 = document.createElement('canvas'); cv3.width = 960; cv3.height = 540;
  const cx = cv3.getContext('2d'); cx.fillStyle = '#40464e'; cx.fillRect(0, 0, 960, 540); cx.fillStyle = '#20242a'; cx.font = '40px sans-serif'; cx.fillText('d254-wide', 60, 120);
  const blob = await new Promise(r => cv3.toBlob(r, 'image/jpeg', 0.9));
  await phPut('d254-wide', blob); return true; })()`);
const P7 = await JA(`(async () => { const t = new Date().toISOString();
  const e = { at: t, startedAt: t, km: 0, via: {}, sides: { p: {}, t: {} }, items: { Velmar: t },
    notes: { Velmar: [{ k: 'photo', id: 'd254-wide', at: t, gps: null }] } };
  const doc = await buildCleanPdf(e); const bytes = new Uint8Array(doc.output('arraybuffer'));
  const text = await (${pdfTextOf})(bytes);
  const m = /q\\s+([\\d.]+) 0 0 ([\\d.]+) [\\d.]+ [\\d.]+ cm\\s*\\/I\\d+ Do/.exec(text);
  return { ratio: m ? (+m[1]) / (+m[2]) : -1, want: 960 / 540 }; })()`);
ok('P7 a wide photo keeps its own aspect in the document (drawn width and height scale together) | ' + JSON.stringify(P7),
  P7.ratio > 0 && Math.abs(P7.ratio - P7.want) < 0.06);
const P8 = await JA(`(async () => { const t = new Date().toISOString();
  const e = { at: t, startedAt: t, km: 0, via: {}, sides: { p: {}, t: {} }, items: { Velmar: t }, notes: {} };
  const saved = activeRoute.name; activeRoute.name = 'Maplewood Heights And The Long Valley Route Number Twelve';
  const doc = await buildCleanPdf(e); activeRoute.name = saved;
  const bytes = new Uint8Array(doc.output('arraybuffer'));
  const raw = new TextDecoder('latin1').decode(bytes);
  let out = raw; const re = /stream\\r?\\n([\\s\\S]*?)\\r?\\nendstream/g; let m;
  while ((m = re.exec(raw))) { try { const data = Uint8Array.from(m[1], c => c.charCodeAt(0));
    const dec = new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')));
    out += await dec.text(); } catch (e2) {} }
  const lits = []; const lr = /\\((?:[^()\\\\]|\\\\.)*\\)/g; let lm;
  while ((lm = lr.exec(out))) lits.push(lm[0].slice(1, -1));
  return { whole: lits.some(L => L.includes('Maplewood Heights And The Long Valley Route Number Twelve')),
    joined: lits.join('').replace(/ /g, '').includes('MaplewoodHeightsAndTheLongValleyRouteNumberTwelve') }; })()`); // the wrap eats the break's space: compare space-free
ok('P8 a 60-character route name wraps inside the heading instead of running off the page | ' + JSON.stringify(P8),
  P8.whole === false && P8.joined === true);

// ---------- R: record route name ----------
const nameA = await J(`activeRoute && activeRoute.name`);
const seedName = await J(`buildSeedEntry().routeName || null`);
ok('R1 premise + seed: the active route is Route 5W and the demo seed entry carries that name on its record | ' + JSON.stringify({ nameA, seedName }),
  nameA === 'Route 5W' && seedName === 'Route 5W');
await ev(`(() => { runStart = Date.now() - 3600000; saveStart(); markDone('Velmar', 'tap'); markDone('Mellings', 'tap'); markDone('Astona', 'tap'); return true; })()`);
await ev(`$('resetBtn').click(); true`);
await poll(`!$('finModal').classList.contains('hidden')`, 10000);
await ev(`$('finYes').click(); true`);
await poll(`!$('sumModal').classList.contains('hidden')`, 10000);
const R2 = await J(`(() => { const mine = history.filter(h => h.items && h.items.Velmar && h.items.Mellings && h.items.Astona); const rec = mine[mine.length - 1];
  window.__recA = rec; const stored = JSON.parse(lsGet(LS.hist) || '[]').filter(h => h.items && h.items.Velmar && h.items.Mellings && h.items.Astona);
  return { view: rec ? (rec.routeName || null) : null, stored: stored.length ? (stored[stored.length - 1].routeName || null) : null, n: mine.length }; })()`);
ok('R2 the finish archives the record stamped with its route name, in the view and in storage | ' + JSON.stringify(R2),
  R2.view === 'Route 5W' && R2.stored === 'Route 5W' && R2.n >= 1);
await ev(`$('sumClose').click(); true`);
await poll(`$('sumModal').classList.contains('hidden')`, 10000);
await JA(`(async () => { await upPut('routeb', { id: 'routeb', name: 'Route B', roads: { 'Main St': [[[43, -79], [43.001, -79]]] }, gen: 'genB' }); await refreshPickerFromStore(); loadRoute('routeb'); return true; })()`);
await poll(`activeRoute && activeRoute.name === 'Route B'`, 15000).catch(() => {});
const nameB = await J(`activeRoute && activeRoute.name`);
ok('R3 setup: the active route is now Route B | ' + JSON.stringify(nameB), nameB === 'Route B');
const R3 = await JA(`(async () => { const doc = await buildCleanPdf(window.__recA); const bytes = new Uint8Array(doc.output('arraybuffer'));
  const text = await (${pdfTextOf})(bytes);
  return { hasA: text.includes('Route 5W'), hasB: text.includes('Route B'), headFirst: text.indexOf('Route 5W') >= 0 && text.indexOf('Route 5W') < text.indexOf('Clean summary') }; })()`);
ok('R3 the archived clean\'s PDF, generated under route B, heads with the record\'s own name (Route 5W, first, and no Route B anywhere) | ' + JSON.stringify(R3),
  R3.hasA === true && R3.hasB === false && R3.headFirst === true);
const R4 = await JA(`(async () => { const t = new Date().toISOString();
  const e = { at: t, startedAt: t, km: 0, via: {}, sides: { p: {}, t: {} }, items: { Velmar: t }, notes: {} };
  const doc = await buildCleanPdf(e); const bytes = new Uint8Array(doc.output('arraybuffer'));
  const text = await (${pdfTextOf})(bytes);
  return { hasB: text.includes('Route B'), headFirst: text.indexOf('Route B') >= 0 && text.indexOf('Route B') < text.indexOf('Clean summary') }; })()`);
ok('R4 an unstamped (pre-1.356) record still falls back to the active route\'s name in the heading | ' + JSON.stringify(R4),
  R4.hasB === true && R4.headFirst === true);

finish(R, proc);
