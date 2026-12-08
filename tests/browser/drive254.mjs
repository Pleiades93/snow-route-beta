import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive254: Phase 2 (Beta 1.325) - the summary pop-up, the reworked
// past-clean detail, the one-PDF share, the place-keeping delete.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));
const JA = async (expr) => await ev(`(async () => { return (${expr}); })()`);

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
  return { cells, rows, meta: cv.querySelector('.cvMeta').textContent, all: cv.textContent,
    shareAboveDel: !!(share && del) && (share.compareDocumentPosition(del) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    para: /Pace divides/.test(cv.textContent) }; })()`);
ok('D1 the detail wears the summary form: same four figures, two-line meta, no explanatory paragraph | ' + JSON.stringify(D1.cells),
  D1.cells['STREETS DONE'] === '3' && D1.cells['NOTES'] === '2' && D1.cells['PHOTOS'] === '3' && D1.meta.split('\n').length === 2 && D1.para === false);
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
await sleep(400);
const D5 = await J(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Velmar Drive');
  const det = r.querySelector('.cvDet');
  return { open: det.style.display !== 'none', txt: det.textContent, tiles: det.querySelectorAll('.phPic').length,
    kids: [...det.children].map(c => c.classList.contains('cvNt') || c.classList.contains('phGrid')) }; })()`);
ok('D5 tapping the street opens ONLY its note text and photo tiles (bare note, no icon beside it) | ' + JSON.stringify(D5),
  D5.open === true && D5.txt.includes('drive254 velmar note') && !D5.txt.includes('📝') && D5.tiles === 2 &&
  D5.kids.every(k => k === true));

// ---------- A: the archived delete keeps your place (scope addition 2) ----------
await ev(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Astona Boulevard'); r.click(); return true; })()`);
await sleep(300);
await ev(`(() => { $('cleanView').scrollTop = 90; return true; })()`);
const A0 = await J(`(() => ({ scroll: $('cleanView').scrollTop, idx: cleanIdx }))()`);
await ev(`(() => { const r = [...document.querySelectorAll('#cleanView .cvRow')].find(x => x.querySelector('.cvNm').textContent === 'Velmar Drive'); r.querySelector('.phPic').click(); return true; })()`);
await poll(`!$('photoView').classList.contains('pvOff')`, 10000);
await ev(`$('pvDel').click(); true`);
await sleep(900);
await ev(`$('pvDel').click(); true`);
await poll(`$('photoView').classList.contains('pvOff')`, 10000);
await poll(`photoRefs(history[0].notes.Velmar).length === 1`, 10000); // the preview closes before the archived delete lands: wait for the record itself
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
const P1 = await JA(`(async () => { const h = history[0]; const doc = await buildCleanPdf(h);
  const bytes = new Uint8Array(doc.output('arraybuffer'));
  const text = await (${pdfTextOf})(bytes);
  const raw = new TextDecoder('latin1').decode(bytes);
  return { head: raw.slice(0, 5), pages: doc.getNumberOfPages(), recorded: CLEAN.facts(h).photos,
    images: (raw.match(/\\/Subtype \\/Image/g) || []).length, len: bytes.length,
    hasVelmar: text.includes('Velmar'), hasNote: text.includes('drive254 velmar note') }; })()`);
ok('P1 the PDF builds from the stored record: real PDF bytes, images embedded == photos still stored (2 after the delete) | ' + JSON.stringify(P1),
  P1.head === '%PDF-' && P1.pages >= 1 && P1.recorded === 2 && P1.images === 2 && P1.hasVelmar === true && P1.hasNote === true);
const P2 = await JA(`(async () => { const h = history[0];
  const a = await buildCleanPdf(h), b = await buildCleanPdf(h);
  const ta = await (${pdfTextOf})(new Uint8Array(a.output('arraybuffer')));
  const tb = await (${pdfTextOf})(new Uint8Array(b.output('arraybuffer')));
  const norm = s => s.replace(/D:\\d{14}[^)]*/g, 'DATE').replace(/\\/ID \\[\\s*<[^>]*>\\s*<[^>]*>\\s*\\]/g, '/ID[]');
  const na = norm(ta), nb = norm(tb); let di = -1;
  if (na !== nb) { for (let i = 0; i < Math.min(na.length, nb.length); i++) { if (na[i] !== nb[i]) { di = i; break; } } }
  return { la: a.output('arraybuffer').byteLength, lb: b.output('arraybuffer').byteLength, sameText: na === nb, samePages: a.getNumberOfPages() === b.getNumberOfPages(),
    diffAt: di, diffCtx: di >= 0 ? na.slice(di - 40, di + 40) + ' ||| ' + nb.slice(di - 40, di + 40) : '' }; })()`);
ok('P2 both Share seats run the one generator on the one record: same document (same length, pages and text) | ' + JSON.stringify(P2),
  P2.la === P2.lb && P2.sameText === true && P2.samePages === true);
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

finish(R, proc);
