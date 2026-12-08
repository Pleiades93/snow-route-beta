import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive250: street names display in full (Andrew, 2026-12-01) - the pairing, every surface's landed form, and the display-only guards.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));

ok('S0 app boots with the map active', await poll(`typeof glOk !== 'undefined' && glOk === true`, 30000));
const fp0 = await ev(`geoFingerprint()`);

// ---------- P: the pairing mechanism ----------
const P = await J(`({ has: typeof dispName === 'function' && typeof dispFitName === 'function' && typeof suffixShort === 'function',
  pairs: (typeof dispName === 'function') ? STREETNAMES.map(k => [k, dispName(k)]) : [],
  fifth: (typeof dispName === 'function') ? dispName('Fifth') : 'MISSING',
  fallFull: (typeof dispName === 'function') ? dispName('Bordeaux Drive') : 'MISSING',
  fallNone: (typeof dispName === 'function') ? dispName('Unlisted Crescent') : 'MISSING',
  fitKings: (typeof dispFitName === 'function') ? dispFitName('Kingsnorth') : 'MISSING',
  fitVelmar: (typeof dispFitName === 'function') ? dispFitName('Velmar') : 'MISSING',
  ssRidge: (typeof suffixShort === 'function') ? suffixShort('Dianawood Ridge') : 'MISSING',
  ssAve: (typeof suffixShort === 'function') ? suffixShort('5th Avenue') : 'MISSING' })`);
const EXPECTED = {
  Valeria: 'Valeria Boulevard', Dianawood: 'Dianawood Ridge', Cartwright: 'Cartwright Boulevard', Greenpark: 'Greenpark Boulevard',
  'Bell Harbour': 'Bell Harbour Place', Mellings: 'Mellings Drive', Julian: 'Julian Court', Bayside: 'Bayside Court',
  'Santa Barbara': 'Santa Barbara Place', Blackburn: 'Blackburn Boulevard', Radley: 'Radley Street', Marconi: 'Marconi Avenue',
  Frankie: 'Frankie Lane', Kingsnorth: 'Kingsnorth Boulevard', Tina: 'Tina Place', Topper: 'Topper Court',
  Astona: 'Astona Boulevard', Flushing: 'Flushing Avenue', Boddy: 'Boddy Court', Columbus: 'Columbus Avenue',
  Woolacott: 'Woolacott Road', Galloway: 'Galloway Drive', Bourbon: 'Bourbon Street', Angie: 'Angie Place',
  Romeo: 'Romeo Crescent', Ferrari: 'Ferrari Court', Flatbush: 'Flatbush Avenue', Bloomingdale: 'Bloomingdale Lane',
  Conti: 'Conti Crescent', Brownlee: 'Brownlee Avenue', Malden: 'Malden Street', Velmar: 'Velmar Drive',
  Fifth: '5th Avenue', Wilshire: 'Wilshire Boulevard' };
ok('P1 the display mechanism exists (dispName / dispFitName / suffixShort)', P.has === true);
ok('P2 the pairing resolves 34/34 keys to their full names | ' + JSON.stringify(P.pairs.filter(([k, v]) => EXPECTED[k] !== v)),
  P.pairs.length === 34 && P.pairs.every(([k, v]) => EXPECTED[k] === v));
ok('P3 Fifth pairs to 5th Avenue | ' + P.fifth, P.fifth === '5th Avenue');
ok('P4 fallback: an already-full key returns itself; an unknown key returns itself | ' + P.fallFull + ' / ' + P.fallNone,
  P.fallFull === 'Bordeaux Drive' && P.fallNone === 'Unlisted Crescent');
ok('P5 the fit form shortens only the listed suffixes (Ridge untouched, Avenue shortens) | ' + P.ssRidge + ' / ' + P.ssAve,
  P.ssRidge === 'Dianawood Ridge' && P.ssAve === '5th Ave');
ok('P6 dispFitName: Kingsnorth Blvd, Velmar Dr | ' + P.fitKings + ' / ' + P.fitVelmar,
  P.fitKings === 'Kingsnorth Blvd' && P.fitVelmar === 'Velmar Dr');

const P7 = await J(`(() => { const tn = ROUTE_TILE_NAMES.slice(); const sn = STREETNAMES.slice();
  ROUTE_TILE_NAMES.length = 0; ROUTE_TILE_NAMES.push('Broadway', 'Broadway Avenue', 'Velmar Drive');
  STREETNAMES.length = 0; STREETNAMES.push('Broadway', 'Broadway Avenue', 'Velmar');
  const r = { bare: dispName('Broadway'), full: dispName('Broadway Avenue'), mate: dispName('Velmar') };
  ROUTE_TILE_NAMES.length = 0; ROUTE_TILE_NAMES.push(...tn);
  STREETNAMES.length = 0; STREETNAMES.push(...sn);
  return r; })()`);
ok('P7 a spelling that is itself a street key is never the full form of another street | ' + JSON.stringify(P7),
  P7.bare === 'Broadway' && P7.full === 'Broadway Avenue' && P7.mate === 'Velmar Drive');

// ---------- A: Streets sheet rows + the note editor label ----------
await ev(`$('streetsBtn').click(); true`);
ok('A0 the Streets sheet opens', await poll(`document.querySelectorAll('.srow').length > 0`, 10000));
const A1 = await J(`(() => { const r = [...document.querySelectorAll('.srow')].find(x => (x.querySelector('.nm') || {}).textContent === 'Velmar Drive'
  || (x.querySelector('.nm') || {}).textContent === 'Velmar'); return r ? r.querySelector('.nm').textContent : 'NO ROW'; })()`);
ok('A1 a Streets row shows the full name (Velmar Drive) | ' + A1, A1 === 'Velmar Drive');
await ev(`document.querySelector('#filters button[data-f="secondaries"]').click(); true`);
await sleep(300);
const A2 = await J(`(() => { const rows = [...document.querySelectorAll('.srow')]; const r = rows.find(x => ['Kingsnorth Boulevard', 'Kingsnorth'].includes((x.querySelector('.nm') || {}).textContent)); if (!r) return { missing: true };
  const nm = r.querySelector('.nm'), pill = r.querySelector('.sloc'); const rr = r.getBoundingClientRect(), pr = pill.getBoundingClientRect();
  return { text: nm.textContent, rowH: Math.round(rr.height), nmH: Math.round(nm.getBoundingClientRect().height), pillIn: pr.left >= rr.left && pr.right <= rr.right + 1 }; })()`);
ok('A2 the longest secondary shows full, one line, pill seated (Kingsnorth Boulevard) | ' + JSON.stringify(A2),
  A2.text === 'Kingsnorth Boulevard' && A2.rowH <= 60 && A2.nmH <= 20 && A2.pillIn === true);
await ev(`document.querySelector('#filters button[data-f="primaries"]').click(); true`);
await sleep(300);
await ev(`(() => { const r = [...document.querySelectorAll('.srow')].find(x => ['Velmar Drive', 'Velmar'].includes((x.querySelector('.nm') || {}).textContent)); if (r) r.click(); return true; })()`);
const A3 = await poll(`!!document.querySelector('.noteEd .nedLbl')`, 10000);
const A4 = A3 ? await ev(`document.querySelector('.noteEd .nedLbl').textContent`) : 'NO EDITOR';
ok('A3 the note editor label reads Note (the street name already heads the row) | ' + A4, A4 === 'Note');
await ev(`(() => { const b = document.querySelector('.noteEd .nedDone'); if (b) b.click(); return true; })()`);
await sleep(300);

// ---------- B: the selection pop-up title (per-street fit: full unless that street crowds the note button) ----------
await ev(`selectStretch('Kingsnorth', 0, STRETCH.Kingsnorth.line[0]); true`);
ok('B0 the selection pop-up opens', await poll(`!$('selPop').classList.contains('hidden')`, 10000));
const B1 = await J(`({ text: $('selName').textContent, scrollW: $('selName').scrollWidth, clientW: $('selName').clientWidth })`);
ok('B1 selName shows the fit form with no clipping (Kingsnorth Blvd) | ' + JSON.stringify(B1),
  B1.text === 'Kingsnorth Blvd' && B1.scrollW <= B1.clientW);
await ev(`selectStretch('Velmar', 0, STRETCH.Velmar.line[0]); true`);
await sleep(300);
const B2 = await ev(`$('selName').textContent`);
ok('B2 a name that fits shows FULL (Velmar Drive) | ' + B2, B2 === 'Velmar Drive');
await ev(`selectStretch('Frankie', 0, STRETCH.Frankie.line[0]); true`);
await sleep(300);
const B3 = await ev(`$('selName').textContent`);
ok('B3 a Lane name that fits shows FULL (Frankie Lane) | ' + B3, B3 === 'Frankie Lane');
const B4viol = [];
for (const k of Object.keys(EXPECTED)) {
  await ev(`selectStretch(${JSON.stringify(k)}, 0, STRETCH[${JSON.stringify(k)}].line[0]); true`);
  await sleep(120);
  const row = await J(`(() => { const el = $('selName'); const cs = getComputedStyle(el);
    const cv = document.createElement('canvas').getContext('2d');
    cv.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    const full = dispName(${JSON.stringify(k)});
    return { text: el.textContent, seat: el.clientWidth,
      gap: (typeof SELNAME_GAP_PX === 'number') ? SELNAME_GAP_PX : -1,
      want: cv.measureText(full).width <= el.clientWidth - ((typeof SELNAME_GAP_PX === 'number') ? SELNAME_GAP_PX : -1e9) ? full : dispFitName(${JSON.stringify(k)}) }; })()`);
  if (row.gap < 0 || row.text !== row.want) B4viol.push(k + ': shown ' + JSON.stringify(row.text) + ', want ' + JSON.stringify(row.want) + ', gap ' + row.gap);
}
ok('B4 all 34 streets follow the per-street rule (full iff the full name keeps the gap) | ' + B4viol.join('; '), B4viol.length === 0);
await ev(`deselect(); true`);
await sleep(200);

// B5: a multi selection thinned back to Kingsnorth alone must still
// shorten: the note button seats before the title decides.
await ev(`tapStretch('Kingsnorth', 0, [-79.5621, 43.5903]); true`);
await ev(`tapStretch('Velmar', 0, [-79.5621, 43.5903]); true`);
const b5multi = await ev(`$('selName').textContent`);
await ev(`tapStretch('Velmar', 0, [-79.5621, 43.5903]); true`);
const b5 = JSON.parse(await ev(`JSON.stringify({ t: $('selName').textContent, note: $('selNote').style.display })`));
ok('B5 multi-thinned-to-single Kingsnorth still shortens (Kingsnorth Blvd)', b5multi === '2 sections selected' && b5.t === 'Kingsnorth Blvd' && b5.note === '', JSON.stringify({ b5multi, ...b5 }));
await ev(`deselect(); true`);
await sleep(200);

// ---------- C: the note pop-up title + the note save guard ----------
await ev(`openNote('Velmar'); true`);
ok('C0 the note pop-up opens', await poll(`!$('noteModal').classList.contains('hidden')`, 10000));
const C1 = await ev(`$('noteTitle').textContent`);
ok('C1 the note pop-up title shows the full name | ' + C1, C1 === 'Velmar Drive');
await ev(`$('noteText').value = 'drive250 note'; $('noteYes').click(); true`);
await sleep(400);
const C2 = await J(`(() => { let raw = ''; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('notes') >= 0) raw += localStorage.getItem(k); }
  return { round: noteTextOf('Velmar'), hasShortKey: raw.indexOf('"Velmar"') >= 0, hasFullKey: raw.indexOf('"Velmar Drive"') >= 0 }; })()`);
ok('C2 the note saves under the SHORT key and reads back (display-only) | ' + JSON.stringify(C2),
  C2.round === 'drive250 note' && C2.hasShortKey === true && C2.hasFullKey === false);

// ---------- D: Previous cleans rows (both lists) ----------
const D = await J(`(() => { const host = document.createElement('div'); document.body.appendChild(host);
  renderCleanStreetRows(host, {}, { streets: [{ name: 'Velmar', tMs: 1700000000000, gapMs: 0, stamps: [], spanMs: 0, noteLines: [], photos: [], at: '', via: '' }] });
  const host2 = document.createElement('div'); document.body.appendChild(host2);
  renderCleanNotedOnlyRows(host2, {}, { notedOnly: [{ name: 'Astona', primary: true, noteLines: ['noted'], photos: [] }] });
  const out = { cleaned: (host.querySelector('.cvNm') || {}).textContent || '', noted: (host2.querySelector('.cvNm') || {}).textContent || '' };
  host.remove(); host2.remove(); return out; })()`);
ok('D1 Previous cleans rows show full names (cleaned + noted-only) | ' + JSON.stringify(D),
  D.cleaned === 'Velmar Drive' && D.noted === 'Astona Boulevard');

// ---------- E: the exported snow log ----------
const E = await J(`(() => { const sv = { d: doneSet, t: doneTimes, n: notes, h: history };
  doneSet = new Set(['Velmar']); doneTimes = { Velmar: '2026-01-15T12:05:00.000Z' };
  notes = { Velmar: [{ k: 'note', text: 'gate frozen', at: '2026-01-15T12:06:00.000Z' }] };
  history = [{ at: '2026-01-14T12:00:00.000Z', items: { Astona: '2026-01-14T12:05:00.000Z' }, via: {} }];
  const rep = buildReport(); const lines = rep.split(String.fromCharCode(10));
  const out = { done: lines.find(l => l.indexOf('Velmar') === 0) || '', todo: lines.find(l => l.indexOf('Not done:') === 0) || '',
    note: lines.find(l => l.indexOf('Velmar') === 0 && l.indexOf(':') > 0 && l.indexOf(',') < 0) || lines.find(l => l.indexOf('Velmar Drive:') === 0) || '',
    arch: lines.find(l => l.indexOf('Astona') === 0) || '' };
  doneSet = sv.d; doneTimes = sv.t; notes = sv.n; history = sv.h; return out; })()`);
ok('E1 the snow log completed list carries the full name | ' + E.done, E.done.indexOf('Velmar Drive, ') === 0);
ok('E2 the snow log Not done list carries full names | ' + E.todo.slice(0, 80), E.todo.indexOf('Kingsnorth Boulevard') >= 0 && E.todo.indexOf('Velmar Drive') < 0);
ok('E3 the snow log notes list carries the full name | ' + E.note, E.note.indexOf('Velmar Drive:') === 0);
ok('E4 the snow log archived list carries the full name | ' + E.arch, E.arch.indexOf('Astona Boulevard, ') === 0);

// ---------- F: the create flow's rows ----------
const F = await J(`(() => { draft = newDraft(); const seg = [[[43.8, -79.57], [43.801, -79.569]]];
  draft.roads['Kingsnorth Boulevard'] = seg; draft.roads['Bordeaux Drive'] = seg;
  const g = crDraftGeom(); $('previewSheet').classList.add('on'); $('createSheet').classList.add('on');
  const r1 = crRowEl('Kingsnorth Boulevard', g); $('pvList').appendChild(r1);
  const r2 = crPanelRowEl('Kingsnorth Boulevard', g); $('crPickList').appendChild(r2);
  const r3 = crRowEl('Bordeaux Drive', g); $('pvList').appendChild(r3);
  const resRow = crResultRowEl({ display_name: 'Bordeaux Drive & Alderson Avenue', lat: '43.8', lon: '-79.57', address: {} });
  const out = { pvName: r1.querySelector('.crName').textContent, pvClip: r1.querySelector('.crName').scrollWidth <= r1.querySelector('.crName').clientWidth,
    pvTitle: r1.querySelector('.crDel').title, pName: r2.querySelector('.crPName').textContent, pTitle: r2.querySelector('.crPDel').title,
    bxName: r3.querySelector('.crName').textContent, searchRow: resRow.querySelector('.crName').textContent };
  r1.remove(); r2.remove(); r3.remove(); draft = null; return out; })()`);
ok('F1 the preview row shows the fit form, unclipped (Kingsnorth Blvd) | ' + JSON.stringify(F),
  F.pvName === 'Kingsnorth Blvd' && F.pvClip === true);
ok('F2 the preview row delete title carries the full name | ' + F.pvTitle, F.pvTitle === 'Remove Kingsnorth Boulevard');
ok('F3 the panel row shows the full name | ' + F.pName, F.pName === 'Kingsnorth Boulevard');
ok('F4 the panel row delete title carries the full name | ' + F.pTitle, F.pTitle === 'Remove Kingsnorth Boulevard');
ok('F5 the fit form applies to created names too (Bordeaux Dr) | ' + F.bxName, F.bxName === 'Bordeaux Dr');
ok('F6 search result rows still print the crossing name verbatim | ' + F.searchRow, F.searchRow === 'Bordeaux Drive & Alderson Avenue');

// ---------- G: guards - storage and the map stay on the short keys ----------
const G1 = await J(`(() => { const src = map.getSource('labelpts'); if (!src) return { missing: true };
  const data = src.serialize().data; const names = (data.features || []).map(f => f.properties && f.properties.name);
  return { n: names.length, allShort: names.every(n => STREETNAMES.includes(n)), hasVelmar: names.includes('Velmar'), hasFull: names.includes('Velmar Drive') }; })()`);
ok('G1 the on-map label features still carry the SHORT keys | ' + JSON.stringify(G1),
  G1.n > 0 && G1.allShort === true && G1.hasVelmar === true && G1.hasFull === false);
const G2 = await J(`STREETNAMES.join(',')`);
ok('G2 STREETNAMES is still the 34 short keys, in pack order',
  G2 === 'Valeria,Dianawood,Cartwright,Greenpark,Bell Harbour,Mellings,Julian,Bayside,Santa Barbara,Blackburn,Radley,Marconi,Frankie,'
    + 'Kingsnorth,Tina,Topper,Astona,Flushing,Boddy,Columbus,Woolacott,Galloway,Bourbon,Angie,Romeo,Ferrari,Flatbush,Bloomingdale,Conti,Brownlee,Malden,Velmar,Fifth,Wilshire');
const fp1 = await ev(`geoFingerprint()`);
ok('G3 the geometry fingerprint is unchanged by the display pass | ' + fp0 + ' -> ' + fp1, fp0 === fp1);
await ev(`markDone('Velmar', 'tap'); true`);
await sleep(500);
const G4 = await J(`(() => { let raw = ''; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k.indexOf('sides') >= 0 || k.indexOf('snap') >= 0)) raw += localStorage.getItem(k); }
  return { hasShortKey: raw.indexOf('"Velmar"') >= 0, hasFullKey: raw.indexOf('"Velmar Drive"') >= 0 }; })()`);
ok('G4 a fresh save still keys on the SHORT name | ' + JSON.stringify(G4), G4.hasShortKey === true && G4.hasFullKey === false);

finish(R, proc);
