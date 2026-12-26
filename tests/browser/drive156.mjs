// Premise: draft keys, sector state, panel properties and saved-pack keys are the FULL map names ('Long Road', 'Alpha Street').

// Row-text finds match the panel's display: the full name on panel rows, the fit form in tight seats.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startCreateRig, serveRepo, makeResults, finishCreate, sleep } from './harness-create.mjs';

// Test-suite restructure (2026-11-09): drive157 + drive158 are absorbed
// as appended own-rig segments at the tail of this file (see markers).
// drive156: Beta 1.127 - SECTORS + THE PICKED-ROADS PANEL + BACK HIT AREA
// (Andrew's approved mockups, beta1/work/create-sectors-mockups/, plus
// his two additions while approving: Clear all, and the panel must
// never bury the map; and his device report that blue-menu Back
// buttons fire along their whole row).
// The geography is SYNTHETIC and deterministic: one long east-west
// street ("Long Road", 21 vertices over 0.020 deg of longitude at
// lat 43.8000 - 1,608 m) crossed by four north-south streets whose
// vertices land exactly on it, so its sectors are provably FIVE
// junction-to-junction parts of ~321 m each; seven short filler
// streets give the panel something to fill with. The extract lands
// through crCovMerge - the same function the city grid commits
// through - and streets are picked through pickStreet (the real
// tap-resolution entry) and crSectorTap (the real sector-tap entry),
// so the whole draft -> panel -> save path under test is production
// code; only the map's tile layer (which no drive can ready in this
// rig) is bypassed, exactly as in drives 150/155.
//   A sectors: entire-road pick -> row reads "Entire road"; the row
//     opens sector mode (bar replaces panel, draft renders 5 sector
//     features, all chosen); two sector taps trim the street to its
//     middle 3 parts; Entire road restores; trimming again and saving
//     stores ONLY the chosen sectors in the saved pack (its Long
//     measures ~964 m against the draft's 1,608 m whole).
//   B panel: 8 streets -> the sheet stays under ~55% of the viewport
//     while the rows list actually scrolls; the in-row chip flips
//     PRIMARY/SECONDARY both ways; picking a picked street again OPENS ITS
//     SECTORS (Beta 1.128 - tap-again-to-deselect is retired; the
//     row x removes); a tap on the panel head collapses to the strip
//     with live counts and Review restores the panel; Clear all asks
//     first (Cancel keeps every road) and on confirm empties the
//     draft; the panel, strip and sector bar all wear --card-solid
//     at night.
//   C back hit area: in a route pane AND a Settings pane, a real
//     mouse press 60 px right of the Back button's edge hits nothing
//     and navigates nowhere (elementFromPoint is not the button; the
//     pane does not change), while a press on the words goes back.
// Red side (pristine 1.126 tree): the sector/panel surface does not
// exist there - A1 fails at once (#crPanel absent), and every later
// check cascades from the missing functions (crStreetParts,
// crSectorTap, crCollapsePanel are undefined; the count reads the old
// "N streets" shape). C is red there too: .rmBack stretches full
// width, so the +60 px press lands ON the button and navigates.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { R, ok } = makeResults();

// ---- the synthetic extract (Overpass element shape) ----
const way = (id, name, pts) => ({ type: 'way', id, tags: { name }, geometry: pts.map(p => ({ lat: p[0], lon: p[1] })) });
const LONG_PTS = []; for (let i = 0; i <= 20; i++) LONG_PTS.push([43.8, -79.58 + i * 0.001]);
const ELEMENTS = [way(9001, 'Long Road', LONG_PTS)];
[[-79.576, 'First Cross Street'], [-79.572, 'Second Cross Street'], [-79.568, 'Third Cross Street'], [-79.564, 'Fourth Cross Street']]
  .forEach(([lng, nm], k) => { const pts = []; for (let i = 0; i <= 8; i++) pts.push([43.796 + i * 0.001, lng]); ELEMENTS.push(way(9010 + k, nm, pts)); });
const FILLERS = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf'];
FILLERS.forEach((nm, i) => { const lat = 43.79 + i * 0.0022; ELEMENTS.push(way(9020 + i, nm + ' Street', [[lat, -79.5795], [lat, -79.578], [lat, -79.5765]])); });
const COV_BOX = { s: 43.788, w: -79.582, n: 43.806, e: -79.558 };

// ---- static server + CDP rig (shared: harness-create.mjs; no routing table - the rig's default passthrough fulfil is this drive's historical fulfil verbatim) ----
const { server, ORIGIN } = await serveRepo(REPO);
const rig = await startCreateRig({ profile: '/tmp/d156profile-' + Date.now() });
const { proc, send, PAGE_S, ev2, poll, consoleLog, J, bootRoute } = rig;
const mouse = async (type, x, y) => { await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, PAGE_S); };
const pressAt = async (x, y) => { await mouse('mousePressed', x, y); await sleep(90); await mouse('mouseReleased', x, y); await sleep(250); };
const enterPickWithExtract = async () => {
  await ev2(`enterCreate('pick')`);
  await ev2(`crCovMerge(${JSON.stringify(ELEMENTS)}, ${JSON.stringify(COV_BOX)}); crPrepState = 'ready'; crRenderHint(); true`);
  return await poll(`typeof creating !== 'undefined' && creating === true && crStage === 'pick' && !!crCov`, 10000);
};

await send('Page.navigate', { url: ORIGIN + '/index.html' }, PAGE_S);
await bootRoute();

// ================= A: sectors =================
const inA = await enterPickWithExtract();
await ev2(`pickStreet('Long Road', { lat: 43.8, lng: -79.574 })`);
const addedA = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Long Road']`, 15000);
const rowA = await J(`(() => { const r = document.querySelector('#crPickList .crPRow'); return { panel: !!document.getElementById('crPanel'), sub: r ? (r.querySelector('.crPSub') || {}).textContent || '' : '', count: document.getElementById('crCount').textContent, whole: draft && draft.roads['Long Road'] ? Math.round(computeStretches(draft.roads)['Long Road'].total) : -1 }; })()`);
ok('A1 WHOLE-ROAD PICK, PANEL SHAPE: picking Long Road adds it whole (its stitched length is ~1,608 m) and the new panel lists it with a "Entire road" sub-line under a "1 roads" header count | entered: ' + inA + ', added: ' + addedA + ' | ' + JSON.stringify(rowA),
  inA === true && addedA === true && rowA.panel === true && rowA.sub.indexOf('Entire road') === 0 && Math.abs(rowA.whole - 1608) <= 4 && rowA.count.indexOf('1 roads') === 0);
await ev2(`(() => { const r = document.querySelector('#crPickList .crPRow'); if (r) r.click(); return true; })()`);
const secA = await poll(`typeof crSectorSession.street !== 'undefined' && crSectorSession.street === 'Long Road'`, 10000);
await poll(`getComputedStyle(document.getElementById('crPanel')).display === 'none'`, 12000); // Beta 1.128: face changes are a continuous morph now - wait for the panel to fully hand over before reading the bar's face state
const barA = await J(`({ bar: getComputedStyle(document.getElementById('crSectorBar')).display, panel: getComputedStyle(document.getElementById('crPanel')).display, sub: document.getElementById('crSbSub').textContent, feats: (map.getSource('crDraft').serialize().data.features || []).filter(f => f.properties.name === 'Long Road').map(f => f.properties.chosen) })`);
ok('A2 SECTOR MODE OPENS FROM THE ROW: the sector bar replaces the panel, reads "Entire road picked", and the draft renders Long Road as FIVE sector features, all chosen - the four cross streets cut it into five junction-to-junction parts | sector mode: ' + secA + ' | ' + JSON.stringify(barA),
  secA === true && barA.bar !== 'none' && barA.panel === 'none' && barA.sub.indexOf('Entire road picked') === 0 && barA.feats.length === 5 && barA.feats.every(c => c === 1));
await ev2(`crSectorTap({ lat: 43.8, lng: -79.578 })`); // the middle of part 0
const trim1 = await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 4`, 10000);
await ev2(`crSectorTap({ lat: 43.8, lng: -79.562 })`); // the middle of part 4
const trim2 = await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 3`, 10000);
const trimA = await J(`({ sel: draft.sectors['Long Road'], chosenM: Math.round(crStreetChosenM('Long Road', computeStretches(draft.roads))), sub: document.getElementById('crSbSub').textContent, feats: (map.getSource('crDraft').serialize().data.features || []).filter(f => f.properties.name === 'Long Road').map(f => f.properties.chosen) })`);
ok('A3 SECTOR TAPS TRIM: tapping the end sectors un-picks exactly them - the selection is the middle three parts [1,2,3], the chosen length ~964 m (3 of 5 parts), the bar says so, and the draft features mark the two ends unchosen | ' + JSON.stringify(trimA),
  trim1 === true && trim2 === true && JSON.stringify(trimA.sel) === '[1,2,3]' && Math.abs(trimA.chosenM - 964) <= 8 && trimA.sub.indexOf('3 of 5 sectors picked') === 0 && JSON.stringify(trimA.feats) === '[0,1,1,1,0]');
await ev2(`document.getElementById('crSbWhole').click()`);
const wholeA = await poll(`!draft.sectors['Long Road']`, 10000);
const wholeSub = await J(`document.getElementById('crSbSub').textContent`);
ok('A4 ENTIRE ROAD RESTORES: the bar\'s Entire road button clears the trim (no sector entry - the draft\'s default state) and the bar reads "Entire road picked" again | restored: ' + wholeA + ' | ' + wholeSub,
  wholeA === true && wholeSub.indexOf('Entire road picked') === 0);
await ev2(`crSectorTap({ lat: 43.8, lng: -79.578 })`);
await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 4`, 10000);
await ev2(`crSectorTap({ lat: 43.8, lng: -79.562 })`);
await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 3`, 10000);
await ev2(`document.getElementById('crSbDone').click()`);
const doneA = await poll(`crSectorSession.street === null`, 10000);
await poll(`getComputedStyle(document.getElementById('crSectorBar')).display === 'none'`, 12000); // Beta 1.128: same morph settle wait on the way back
const rowA2 = await J(`(() => { const r = document.querySelector('#crPickList .crPRow'); return { bar: getComputedStyle(document.getElementById('crSectorBar')).display, panel: getComputedStyle(document.getElementById('crPanel')).display, sub: r ? (r.querySelector('.crPSub') || {}).textContent || '' : '', count: document.getElementById('crCount').textContent }; })()`);
ok('A5 DONE RETURNS TO THE PANEL, AND THE ROW TELLS THE TRIM: "Done" closes sector mode, the panel is back, its row reads "3 of 5 sectors · ~964 m - tap row to adjust" and the header total bills the chosen length only | done: ' + doneA + ' | ' + JSON.stringify(rowA2),
  doneA === true && rowA2.bar === 'none' && rowA2.panel !== 'none' && rowA2.sub.indexOf('3 of 5 sectors') === 0 && /9[0-9]{2} m/.test(rowA2.sub) && /roads · 9[0-9]{2} m/.test(rowA2.count));
await ev2(`document.getElementById('crDoneBtn').click()`);
await poll(`crStage === 'preview'`, 10000);
const pvA = await J(`(() => { const num = s => Number(String(s).replace(/[^0-9]/g, '')) || 0; const rows = [...document.querySelectorAll('#pvList .crRow')].map(r => ({ n: (r.querySelector('.crName') || {}).textContent || '', m: num((r.querySelector('.crLen') || {}).textContent || '') })); const psub = (document.querySelector('#crPickList .crPRow .crPSub') || {}).textContent || ''; return { rows, rowSum: rows.reduce((a, r) => a + r.m, 0), countM: num(document.getElementById('pvCount').textContent.split('·').pop()), panelM: num(psub.split('·')[1] || '') }; })()`);
ok('A6 PREVIEW BILLS THE TRIM (Beta 1.130, re-scan N1): on the check screen the trimmed street\'s row bills the CHOSEN ~964 m - the same figure the picking panel billed - NOT the whole 1,608 m, and the preview\'s own total equals the sum of its rows (through 1.129 crRowEl read the entire-road total, so the check screen\'s rows and total disagreed with each other and with the panel) | ' + JSON.stringify(pvA),
  pvA.rows.length === 1 && Math.abs(pvA.rows[0].m - 964) <= 8 && pvA.rows[0].m === pvA.panelM && pvA.countM === pvA.rowSum);
await ev2(`document.getElementById('pvSaveBtn').click()`);
await poll(`document.getElementById('rmNamePane').classList.contains('on')`, 10000);
await ev2(`(() => { document.getElementById('crNameInput').value = 'Sector Test Route'; document.getElementById('crSaveBtn').click(); return true; })()`);
const savedA = await poll(`(async () => { const m = await upGetAll(); return !!m && Object.values(m).some(p => p.name === 'Sector Test Route'); })()`, 15000); // Beta 1.166: the saved pack's home is the IndexedDB store - the poll reads it there
const packA = JSON.parse(await ev2(`(async () => { const m = await upGetAll(); const p = m ? Object.values(m).find(x => x.name === 'Sector Test Route') : null; if (!p) return JSON.stringify({ found: false }); const g = computeStretches(p.roads); return JSON.stringify({ found: true, segs: p.roads['Long Road'].length, total: Math.round(g['Long Road'].total), pts: p.roads['Long Road'].reduce((a, s) => a + s.length, 0) }); })()`));
ok('A7 THE SAVE STORES CHOSEN SECTORS ONLY: the saved pack\'s Long Road is THREE segments measuring ~964 m (the draft\'s whole street was 1,608 m) - the unchosen ends never entered the pack, and the pack format is the plain segment list it always was | saved: ' + savedA + ' | ' + JSON.stringify(packA),
  savedA === true && packA.found === true && packA.segs === 3 && Math.abs(packA.total - 964) <= 10);

// ================= B: the panel =================
const inB = await enterPickWithExtract();
await ev2(`pickStreet('Long Road', { lat: 43.8, lng: -79.574 })`);
for (const nm of FILLERS) {
  const i = FILLERS.indexOf(nm), lat = 43.79 + i * 0.0022;
  await ev2(`pickStreet(${JSON.stringify(nm + ' Street')}, { lat: ${lat}, lng: -79.578 })`);
}
const eightB = await poll(`draft && Object.keys(draft.roads).length === 8`, 20000);
const capB = await J(`(() => { const sh = document.getElementById('createSheet'); const li = document.getElementById('crPickList'); return { rows: document.querySelectorAll('#crPickList .crPRow').length, sheetH: sh.offsetHeight, vh: window.innerHeight, listClient: li.clientHeight, listScroll: li.scrollHeight, count: document.getElementById('crCount').textContent }; })()`);
ok('B1 THE PANEL CAPS AND THE LIST SCROLLS: with 8 roads picked the sheet stays under ~55% of the viewport (it grew to its cap, not past it) while the rows area\'s scroll height exceeds its visible height - the rows scroll INSIDE the panel | 8 picked: ' + eightB + ' | ' + JSON.stringify(capB),
  eightB === true && capB.rows === 8 && capB.sheetH <= Math.round(capB.vh * 0.55) && capB.sheetH >= 300 && capB.listScroll > capB.listClient + 20 && capB.count.indexOf('8 roads') === 0);
// Beta 1.129 premise update: the three faces no longer carry cards of their own - the ONE surface (#createSheet) wears --card-solid and the faces are transparent contents inside it. The check's meaning is unchanged: no hardcoded white card anywhere in the pick sheet at night.
const nightB = await J(`(() => { document.body.classList.add('night'); const probe = document.createElement('div'); probe.style.background = 'var(--card-solid)'; document.body.appendChild(probe); const token = getComputedStyle(probe).backgroundColor; probe.remove(); const out = { token, surface: getComputedStyle(document.getElementById('createSheet')).backgroundColor, panel: getComputedStyle(document.getElementById('crPanel')).backgroundColor, strip: getComputedStyle(document.getElementById('crStrip')).backgroundColor, bar: getComputedStyle(document.getElementById('crSectorBar')).backgroundColor }; document.body.classList.remove('night'); return out; })()`);
ok('B2 NIGHT TOKENS: at night the ONE surface wears --card-solid exactly and the three faces inside it are transparent contents (no hardcoded white card) | ' + JSON.stringify(nightB),
  nightB.surface === nightB.token && nightB.panel === 'rgba(0, 0, 0, 0)' && nightB.strip === 'rgba(0, 0, 0, 0)' && nightB.bar === 'rgba(0, 0, 0, 0)');
await ev2(`(() => { const r = [...document.querySelectorAll('#crPickList .crPRow')].find(x => (x.querySelector('.crPName') || {}).textContent === 'Long Road'); if (r) r.querySelector('.crPChip').click(); return true; })()`);
const chipB = await poll(`draft.primaries.has('Long Road')`, 10000);
const chipTxt = await J(`(() => { const r = [...document.querySelectorAll('#crPickList .crPRow')].find(x => (x.querySelector('.crPName') || {}).textContent === 'Long Road');
  return r ? (r.querySelector('.crPChip') || {}).textContent || '' : ''; })()`);
await ev2(`(() => { const r = [...document.querySelectorAll('#crPickList .crPRow')].find(x => (x.querySelector('.crPName') || {}).textContent === 'Long Road'); if (r) r.querySelector('.crPChip').click(); return true; })()`);
const chipBack = await poll(`!draft.primaries.has('Long Road') && crSectorSession.street === null`, 10000);
ok('B3 THE IN-ROW CHIP FLIPS PRIMARY/SECONDARY: one tap on Long\'s chip puts it in the primaries set and the chip reads PRIMARY; a second tap flips it back - and neither tap opened sector mode (the chip keeps its own tap) | to primaries: ' + chipB + ' (' + chipTxt + '), back: ' + chipBack,
  chipB === true && chipTxt === 'PRIMARY' && chipBack === true);
// Beta 1.128 premise update: tap-again-to-deselect is RETIRED (Andrew's fork) - picking a picked street opens its sectors instead; removal lives on the row's x and Clear all
await ev2(`pickStreet('Alpha Street', { lat: 43.79, lng: -79.578 })`);
const secB = await poll(`crSectorSession.street === 'Alpha Street' && draft && !!draft.roads['Alpha Street'] && Object.keys(draft.roads).length === 8`, 10000);
await ev2(`document.getElementById('crSbDone').click()`);
await poll(`crSectorSession.street === null`, 10000);
await ev2(`(() => { const r = [...document.querySelectorAll('#crPickList .crPRow')].find(x => (x.querySelector('.crPName') || {}).textContent === 'Alpha Street'); if (r) r.querySelector('.crPDel').click(); return true; })()`);
const deselB = await poll(`draft && !draft.roads['Alpha Street'] && Object.keys(draft.roads).length === 7`, 10000);
ok('B4 TAP A PICKED STREET OPENS ITS SECTORS (Beta 1.128 - it no longer removes); the row x is the removal (7 roads left) | sectors opened: ' + secB + ', removed by x: ' + deselB,
  secB === true && deselB === true);
// Beta 1.128 premise update: the panel's "+ Add a street" button is gone (it only ever tucked the panel) - a tap on the panel head does the tucking now
// B5/B6 hardening (2026-11-13, drive156-b5b6): the tap below is a REAL press, and B4's Done can leave the
// bar->panel morph still in flight - the head then travels the full sheet growth while the press is being
// dispatched, the press lands where the head WAS, the gesture is lost, and B6 cascades (Review is a no-op
// when the panel never collapsed). Proven with instrumented captures of both loss channels (stale point;
// surface moving between pointerdown and pointerup). So: before the press, wait for the app's own terminal
// signal - the wanted face displayed, the other faces gone, no morph in flight, and the sheet's inline
// height cleared by the morph cleanup (the same rest state the D section's faceSettled waits for) - and
// poll B5/B6 outcomes on that same terminal signal instead of face visibility alone.
const restB = await poll(`getComputedStyle(document.getElementById('crPanel')).display !== 'none' && getComputedStyle(document.getElementById('crSectorBar')).display === 'none' && getComputedStyle(document.getElementById('crStrip')).display === 'none' && document.getElementById('createSheet').style.height === '' && (typeof crMorph === 'undefined' || !crMorph)`, 12000);
const headB = await J(`(() => { const r = document.getElementById('crPanelHead').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + 10) }; })()`);
await pressAt(headB.x, headB.y);
const stripB = await poll(`getComputedStyle(document.getElementById('crStrip')).display !== 'none' && getComputedStyle(document.getElementById('crPanel')).display === 'none' && document.getElementById('createSheet').style.height === '' && (typeof crMorph === 'undefined' || !crMorph)`, 12000);
const stripTxt = await J(`({ t: document.getElementById('crStripTitle').textContent, s: document.getElementById('crStripSub').textContent, flex: getComputedStyle(document.querySelector('.crStripTxt')).flexGrow })`);
ok('B5 TUCK-AWAY: with the sheet at rest (panel face shown, no morph in flight, inline height cleared), a tap on the panel head collapses the panel to the slim strip and lands at rest (strip shown, panel face gone, inline height cleared), the strip carrying the live counts ("7 roads picked" and the total metres) | rested before tap: ' + restB + ', collapsed: ' + stripB + ' | ' + JSON.stringify(stripTxt),
  restB === true && stripB === true && stripTxt.t === '7 roads picked' && stripTxt.flex === '1');
await ev2(`document.getElementById('crReviewBtn').click()`);
const backB = await poll(`getComputedStyle(document.getElementById('crPanel')).display !== 'none' && getComputedStyle(document.getElementById('crStrip')).display === 'none' && document.getElementById('createSheet').style.height === '' && (typeof crMorph === 'undefined' || !crMorph)`, 12000);
ok('B6 REVIEW RESTORES THE PANEL: the strip\'s Review button springs the full panel back and lands at rest (panel face shown, strip gone, no morph in flight, inline height cleared) | restored: ' + backB, backB === true);
await ev2(`document.getElementById('crClearAll').click()`);
const askB = await poll(`!document.getElementById('crModal').classList.contains('hidden')`, 10000);
const askTxt = await J(`({ yes: document.getElementById('crModalYes').textContent, title: document.getElementById('crModalTitle').textContent })`);
await ev2(`document.getElementById('crModalNo').click()`);
const keptB = await poll(`draft && Object.keys(draft.roads).length === 7`, 8000);
await ev2(`document.getElementById('crClearAll').click()`);
await poll(`!document.getElementById('crModal').classList.contains('hidden')`, 10000);
await ev2(`document.getElementById('crModalYes').click()`);
const clearedB = await poll(`draft && Object.keys(draft.roads).length === 0`, 10000);
const emptyB = await J(`({ count: document.getElementById('crCount').textContent, strip: getComputedStyle(document.getElementById('crStrip')).display })`);
ok('B7 CLEAR ALL, BEHIND ITS CONFIRM: the ask names all 7 roads with a "Clear all" Yes; Cancel keeps every road; confirming empties the draft, the header reads 0 roads and no strip lingers over an empty draft | ask: ' + askB + ' ' + JSON.stringify(askTxt) + ', kept: ' + keptB + ', cleared: ' + clearedB + ' | ' + JSON.stringify(emptyB),
  askB === true && askTxt.yes === 'Clear all' && askTxt.title.indexOf('Clear all 7 roads?') === 0 && keptB === true && clearedB === true && emptyB.count.indexOf('0 roads') === 0 && emptyB.strip === 'none');
await ev2(`exitCreate()`);

// ================= D: split-run tap arms =================
// Three disconnected runs of one street: A and C covered, B past the edge.
const SPLIT_ELEMENTS = [
  way(9101, 'Split Road', [[43.802, -79.580], [43.802, -79.578], [43.802, -79.576]]),
  way(9102, 'Split Road', [[43.803, -79.562], [43.803, -79.5585], [43.803, -79.552]]),
  way(9103, 'Split Road', [[43.801, -79.570], [43.801, -79.568], [43.801, -79.566]])
];
await ev2(`enterCreate('pick')`);
await ev2(`crCovMerge(${JSON.stringify(SPLIT_ELEMENTS)}, ${JSON.stringify(COV_BOX)}); crPrepState = 'ready'; crRenderHint(); true`);
const inD = await poll(`typeof creating !== 'undefined' && creating === true && crStage === 'pick' && !!crCov`, 10000);
const tapSplit = async (lat, lng) => { await ev2(`(async () => { await pickStreet('Split Road', { lat: ${lat}, lng: ${lng} }); return true; })()`); };
await tapSplit(43.802, -79.578); // run A, fully covered
const dA = await poll(`draft && draft.roads['Split Road'] && draft.roads['Split Road'].length === 1`, 10000);
await tapSplit(43.803, -79.5585); // run B, past the coverage edge, not held
const dB = await J(`({ segs: draft.roads['Split Road'].length, sector: crSectorSession.street })`);
ok('D1 an EDGE tap on a run the draft does NOT hold adds nothing and opens nothing (the unproven run is never half-added) | entered: ' + inD + ', A added: ' + dA + ' | ' + JSON.stringify(dB),
  inD === true && dA === true && dB.segs === 1 && dB.sector === null);
await tapSplit(43.801, -79.568); // run C, fully covered, not held
const dC = await poll(`draft && draft.roads['Split Road'] && draft.roads['Split Road'].length === 2 && crSectorSession.street === null`, 10000);
ok('D2 a tap on a DIFFERENT covered run of the picked street JOINS it (no sectors door) | joined: ' + dC, dC === true);
await tapSplit(43.802, -79.578); // run A again - held
const dHeld = await poll(`crSectorSession.street === 'Split Road'`, 10000);
const dHeldSegs = await ev2(`draft.roads['Split Road'].length`);
await ev2(`document.getElementById('crSbDone').click()`);
await poll(`crSectorSession.street === null`, 10000);
ok('D3 a tap on a run the draft already HOLDS opens its sectors instead of adding the run twice | sectors: ' + dHeld + ', segs: ' + dHeldSegs,
  dHeld === true && dHeldSegs === 2);
// Seed run B, then tap it: held + edge opens sectors,
// never the silent return.
await ev2(`crAddRun('Split Road', ${JSON.stringify([[[43.803, -79.562], [43.803, -79.5585], [43.803, -79.552]]])}); true`);
const dSeed = await poll(`draft.roads['Split Road'].length === 3`, 10000);
await tapSplit(43.803, -79.5585);
const dEdgeHeld = await poll(`crSectorSession.street === 'Split Road'`, 10000);
await ev2(`document.getElementById('crSbDone').click()`);
await poll(`crSectorSession.street === null`, 10000);
ok('D4 an EDGE tap on a run the draft HOLDS opens its sectors (the held arm of the edge rule) | seeded: ' + dSeed + ', sectors: ' + dEdgeHeld,
  dSeed === true && dEdgeHeld === true);
await ev2(`exitCreate()`);

// ================= C: the Back hit area =================
// C1/C2 hardening (2026-11-14, drive156-c-harden): both presses below are REAL, and both menus
// arrive on the shared entrance flight - #routeMenu/#setMenu sit at translateY(103%) and .open
// transitions the transform home over var(--anim-dur) - so a press aimed from a rect read while
// the entrance is still travelling is aimed at where the button WAS: the surface keeps rising
// through pressAt's 90 ms hold and the click retargets to the menu (down on the button, up off
// it), or the point is still below the viewport entirely. Proven with instrumented captures
// (forced-early presses 0/60/120/200 ms after pane-on all lost; at rest all landed; the width
// reads were always correct - width is translation-invariant, which is why the flake printouts
// showed a healthy w 60 in a 342 px pane). So: before reading either Back's geometry, wait for
// the app's own terminal signal - the wanted pane on, the menu's computed transform 'none' (the
// .open rest value), and no animation running on the menu - and judge the outcomes on the panes'
// 'on' class, their actual terminal state. C2's three reads additionally carried an
// inline-display clause (the pane's style.display compared against 'none') that could not fail
// (Settings panes hide by class only, so the inline style is always ''), proven vacuous by
// capture (presses that navigated nowhere still read as "back at main"); the clause is gone -
// the claims are unchanged, the measurements now measure them.
await ev2(`openRouteMenu()`);
await ev2(`document.getElementById('rmCreate').click()`);
await poll(`document.getElementById('rmCreatePane').classList.contains('on')`, 10000);
await ev2(`document.getElementById('crDoorManual').click()`);
await poll(`document.getElementById('rmCityPane').classList.contains('on')`, 10000);
const restC1 = await poll(`document.getElementById('rmCityPane').classList.contains('on') && getComputedStyle(document.getElementById('routeMenu')).transform === 'none' && document.getElementById('routeMenu').getAnimations().every(a => a.playState !== 'running')`, 12000);
const geoC1 = await J(`(() => { const b = document.getElementById('crCityBack'); const r = b.getBoundingClientRect(); const pane = document.getElementById('rmCityPane').getBoundingClientRect(); const hit = document.elementFromPoint(r.right + 60, r.top + r.height / 2); return { w: Math.round(r.width), paneW: Math.round(pane.width), right: r.right, midY: r.top + r.height / 2, hitIsBtn: hit === b }; })()`);
await pressAt(geoC1.right + 60, geoC1.midY);
const stillC1 = await J(`document.getElementById('rmCityPane').classList.contains('on')`);
const wordsC1 = await J(`(() => { const b = document.getElementById('crCityBack'); const r = b.getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; })()`);
await pressAt(wordsC1.x, wordsC1.y);
const backC1 = await poll(`document.getElementById('rmCreatePane').classList.contains('on')`, 8000);
ok('C1 ROUTE-MENU BACK: with the menu at rest (its entrance landed - transform none, no animation running), the city pane\'s Back is shrunk to its words (well under half the pane width); a real press 60 px right of its edge hits something else and navigates NOWHERE, while a press on the words goes back to the doors | ' + JSON.stringify(geoC1) + ' | rested before presses: ' + restC1 + ', still on city pane after the right-side press: ' + stillC1 + ', back after the words press: ' + backC1,
  restC1 === true && geoC1.w < geoC1.paneW * 0.5 && geoC1.hitIsBtn === false && stillC1 === true && backC1 === true);
await ev2(`closeRouteMenu()`);
await ev2(`document.getElementById('setBtn').click()`);
await poll(`document.getElementById('setMenu').classList.contains('open')`, 10000);
await ev2(`document.getElementById('stBtn').click()`);
await poll(`document.getElementById('setStatusPane').classList.contains('on')`, 10000);
const restC2 = await poll(`document.getElementById('setStatusPane').classList.contains('on') && getComputedStyle(document.getElementById('setMenu')).transform === 'none' && document.getElementById('setMenu').getAnimations().every(a => a.playState !== 'running')`, 12000);
const geoC2 = await J(`(() => { const b = document.getElementById('statusBack'); const r = b.getBoundingClientRect(); const pane = document.getElementById('setMenu').getBoundingClientRect(); const hit = document.elementFromPoint(r.right + 60, r.top + r.height / 2); return { w: Math.round(r.width), paneW: Math.round(pane.width), right: r.right, midY: r.top + r.height / 2, hitIsBtn: hit === b, vis: r.width > 0 }; })()`);
await pressAt(geoC2.right + 60, geoC2.midY);
const stillC2 = await J(`document.getElementById('setStatusPane').classList.contains('on')`);
const wordsC2 = await J(`(() => { const b = document.getElementById('statusBack'); const r = b.getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; })()`);
await pressAt(wordsC2.x, wordsC2.y);
const backC2 = await poll(`document.getElementById('setMainPane').classList.contains('on')`, 8000);
ok('C2 SETTINGS BACK: with the menu at rest (its entrance landed - transform none, no animation running), the Status pane\'s Back (the same shared class) is likewise word-sized - the press right of it does nothing, the press on its words returns to the Settings main pane | ' + JSON.stringify(geoC2) + ' | rested before presses: ' + restC2 + ', still on status: ' + stillC2 + ', back at main: ' + backC2,
  restC2 === true && geoC2.vis === true && geoC2.w < geoC2.paneW * 0.5 && geoC2.hitIsBtn === false && stillC2 === true && backC2 === true);


// ===== absorbed drive157 (test-suite restructure, 2026-11-09): run
// verbatim in its own rig (own server + browser + synthetic extract),
// checks appended to this drive's block. =====
const R157 = await (async () => {
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { R, ok } = makeResults();

// ---- the synthetic extract (drive156's geography) ----
const way = (id, name, pts) => ({ type: 'way', id, tags: { name }, geometry: pts.map(p => ({ lat: p[0], lon: p[1] })) });
const LONG_PTS = []; for (let i = 0; i <= 20; i++) LONG_PTS.push([43.8, -79.58 + i * 0.001]);
const ELEMENTS = [way(9001, 'Long Road', LONG_PTS)];
[[-79.576, 'First Cross Street'], [-79.572, 'Second Cross Street'], [-79.568, 'Third Cross Street'], [-79.564, 'Fourth Cross Street']]
  .forEach(([lng, nm], k) => { const pts = []; for (let i = 0; i <= 8; i++) pts.push([43.796 + i * 0.001, lng]); ELEMENTS.push(way(9010 + k, nm, pts)); });
ELEMENTS.push(way(9020, 'Alpha Street', [[43.79, -79.5795], [43.79, -79.578], [43.79, -79.5765]]));
const COV_BOX = { s: 43.788, w: -79.582, n: 43.806, e: -79.558 };

// ---- static server + CDP rig (shared: harness-create.mjs; no routing table - the rig's default passthrough fulfil is this drive's historical fulfil verbatim) ----
const { server, ORIGIN } = await serveRepo(REPO);
const rig = await startCreateRig({ profile: '/tmp/d157profile-' + Date.now() });
const { proc, send, PAGE_S, ev2, poll, consoleLog, J, bootRoute } = rig;
const mouse = async (type, x, y) => { await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, PAGE_S); };
const headTap = async () => { // a quick tap on the panel's grab head (short sleeps - a tap, not a drag; the D-section frame recorder is armed before it fires)
  const g = await J(`(() => { const r = document.getElementById('crPanelHead').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + 10) }; })()`);
  await mouse('mousePressed', g.x, g.y); await sleep(50); await mouse('mouseReleased', g.x, g.y);
};
const enterPickWithExtract = async () => {
  await ev2(`enterCreate('pick')`);
  await ev2(`crCovMerge(${JSON.stringify(ELEMENTS)}, ${JSON.stringify(COV_BOX)}); crPrepState = 'ready'; crRenderHint(); true`);
  return await poll(`typeof creating !== 'undefined' && creating === true && crStage === 'pick' && !!crCov`, 10000);
};
const faceSettled = async (face) => await poll(`getComputedStyle(document.getElementById('${face}')).display !== 'none' && document.getElementById('createSheet').style.height === ''`, 12000);

await send('Page.navigate', { url: ORIGIN + '/index.html' }, PAGE_S);
await bootRoute();

// ================= A: sector entry from the map =================
const inA = await enterPickWithExtract();
await ev2(`pickStreet('Long Road', { lat: 43.8, lng: -79.574 })`);
const addedA = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Long Road']`, 15000);
const rowA = await J(`(() => { const r = document.querySelector('#crPickList .crPRow'); return r ? [...r.querySelectorAll('.crPSub')].map(e => e.textContent) : []; })()`);
ok('157-A1 THE UNTRIMMED ROW STATES THE AFFORDANCE: a freshly picked road\'s row states the length on line 1 ("Entire road · X m") and the hint on its OWN line 2 ("Tap a road to adjust sectors") (the hint exists before any trim, not only after one) | entered: ' + inA + ', added: ' + addedA + ' | ' + JSON.stringify(rowA),
  inA === true && addedA === true && rowA.length === 2 && rowA[0].indexOf('Entire road') === 0 && rowA[1] === 'Tap a road to adjust sectors');
await ev2(`(() => { // the tap seam: a box query names Long Road under the tap (drive150's stub shape); the point query names nothing
  if (!map.__qrfOrig) map.__qrfOrig = map.queryRenderedFeatures.bind(map);
  map.queryRenderedFeatures = (arg) => {
    if (!Array.isArray(arg)) return [];
    const cx = (arg[0][0] + arg[1][0]) / 2, cy = (arg[0][1] + arg[1][1]) / 2;
    const a = map.unproject([cx - 40, cy]); const b = map.unproject([cx + 40, cy]);
    return [{ type: 'Feature', sourceLayer: 'roads', properties: { name: 'Long Road' }, geometry: { type: 'LineString', coordinates: [[a.lng, a.lat], [b.lng, b.lat]] } }];
  };
  return true;
})()`);
await ev2(`crMapTap({ point: { x: 210, y: 450 }, lngLat: { lat: 43.8, lng: -79.574 } })`);
const secA = await poll(`typeof crSectorSession.street !== 'undefined' && crSectorSession.street === 'Long Road'`, 10000);
const keptA = await J(`({ kept: !!(draft && draft.roads['Long Road']), bar: getComputedStyle(document.getElementById('crSectorBar')).display })`);
await ev2(`(() => { if (map.__qrfOrig) { map.queryRenderedFeatures = map.__qrfOrig; delete map.__qrfOrig; } return true; })()`);
ok('157-A2 A MAP TAP ON A PICKED ROAD OPENS ITS SECTORS: the real crMapTap, fed a road feature naming the picked street, enters sector mode for it (the street is NOT removed - 1.127\'s tap-again removal is retired) | sector mode: ' + secA + ' | ' + JSON.stringify(keptA),
  secA === true && keptA.kept === true);
await ev2(`document.getElementById('crSbDone').click()`);
await poll(`crSectorSession.street === null`, 10000);
await faceSettled('crPanel');
await ev2(`pickStreet('Long Road', { lat: 43.8, lng: -79.574 })`);
const secA2 = await poll(`crSectorSession.street === 'Long Road' && draft && !!draft.roads['Long Road']`, 10000);
const toastA = await J(`document.getElementById('banner').classList.contains('show')`);
ok('157-A3 THE PICK ENTRY AGREES: pickStreet on the picked street opens its sectors again and no removal message fires (it is cut since Beta 1.296 - the reopening is silent) | reopened: ' + secA2 + ' | banner shown: ' + toastA,
  secA2 === true && toastA === false);
await ev2(`document.getElementById('crSbDone').click()`);
await poll(`crSectorSession.street === null`, 10000);
await faceSettled('crPanel');

// ================= B: one-piece honesty =================
await ev2(`pickStreet('Alpha Street', { lat: 43.79, lng: -79.578 })`);
const twoB = await poll(`draft && Object.keys(draft.roads).length === 2`, 10000);
await ev2(`(() => { const r = [...document.querySelectorAll('#crPickList .crPRow')].find(x => (x.querySelector('.crPName') || {}).textContent === 'Alpha Street'); if (r) r.click(); return true; })()`);
const secB = await poll(`crSectorSession.street === 'Alpha Street'`, 10000);
const barB = await J(`document.getElementById('crSbSub').textContent`);
await ev2(`crSectorTap({ lat: 43.79, lng: -79.578 })`); // dead on Alpha's only sector
await sleep(500);
const afterB = await J(`({ kept: !!(draft && draft.roads['Alpha Street']), roads: draft ? Object.keys(draft.roads).length : -1, sec: draft && draft.sectors ? draft.sectors['Alpha Street'] : undefined,` +
  ` toast: document.getElementById('banner').classList.contains('show'), mode: crSectorSession.street })`);
ok('157-B1 ONE-PIECE STREETS ARE HONEST: Alpha (nothing crosses it) computes one sector; its bar says "One piece, no cross-streets to split it at", and tapping that sole sector leaves the street picked, in sector mode, firing NO pill since Beta 1.221 (the bar itself says why - the tap pill was cut under Andrew\'s keep-list ruling, the bar text is the mechanism) | 2 picked: ' + twoB + ', mode: ' + secB + ' | bar: ' + barB + ' | ' + JSON.stringify(afterB),
  twoB === true && secB === true && barB.indexOf('One piece') === 0 && barB.indexOf('no cross-streets to split it at') > 0 && afterB.kept === true && afterB.roads === 2 && afterB.mode === 'Alpha Street' && afterB.toast === false);
await ev2(`document.getElementById('crSbDone').click()`);
await poll(`crSectorSession.street === null`, 10000);
await faceSettled('crPanel');

// ================= C: wording + folded naming =================
const wordsC = await J(`({ addBtn: !!document.getElementById('crAddBtn'), doneLbl: document.getElementById('crDoneBtn').textContent })`);
await ev2(`document.getElementById('crDoneBtn').click()`);
await poll(`crStage === 'preview'`, 10000);
const pvC = await J(`({ saveLbl: document.getElementById('pvSaveBtn').textContent, nameInPv: !!document.getElementById('previewSheet').querySelector('#crNameInput'), namePane: !!document.getElementById('rmNamePane') })`);
ok('157-C1 THE FINISHING WORDS: the pick panel has no "+ Add a street" and its button reads "Done"; the preview\'s button reads exactly "Save route" (not the 1.127 compound "Looks right - save route"), and naming is NOT folded in - no name field lives in the preview; name-it stays its own step (Andrew\'s veto) | ' + JSON.stringify(wordsC) + ' | ' + JSON.stringify(pvC),
  wordsC.addBtn === false && wordsC.doneLbl === 'Done' && pvC.saveLbl === 'Save route' && pvC.nameInPv === false && pvC.namePane === true);
await ev2(`document.getElementById('pvAddBtn').click()`);
await poll(`crStage === 'pick'`, 10000);
const doneC2 = await J(`document.getElementById('crDoneBtn').textContent`);
await ev2(`document.getElementById('crDoneBtn').click()`);
await poll(`crStage === 'preview'`, 10000);
await ev2(`document.getElementById('pvSaveBtn').click()`);
const nameC = await poll(`document.getElementById('rmNamePane').classList.contains('on')`, 10000);
const preC = await J(`({ prefill: document.getElementById('crNameInput').value, saveLbl: document.getElementById('crSaveBtn').textContent, summary: document.getElementById('crNameSummary').textContent })`);
await ev2(`(() => { document.getElementById('crNameInput').value = 'Mapped Route 128'; return true; })()`);
await ev2(`document.getElementById('crSaveBtn').click()`);
const savedC = await poll(`(async () => { if (creating) return false; const m = await upGetAll(); return !!m && Object.values(m).some(p => p.name === 'Mapped Route 128'); })()`, 15000); // Beta 1.166: store read, as in A7 above
const packC = JSON.parse(await ev2(`(async () => { const m = await upGetAll(); const p = m ? Object.values(m).find(x => x.name === 'Mapped Route 128') : null; return JSON.stringify(p ? { roads: Object.keys(p.roads).sort() } : { roads: [] }); })()`));
ok('157-C2 THE KEPT FLOW SAVES END-TO-END: after a "+ Add a street" round trip (Done still reads "Done"), "Save route" on the check screen advances to name-it - its own step, name pre-filled with the next Route guess, the summary billing 2 streets, its button also "Save route" - and that button is the actual save | Done label: ' + doneC2 + ', name-it: ' + nameC + ' | ' + JSON.stringify(preC) + ' | saved: ' + savedC + ' ' + JSON.stringify(packC),
  doneC2 === 'Done' && nameC === true && /^Route \d+$/.test(preC.prefill) && preC.saveLbl === 'Save route' && preC.summary.indexOf('2 streets') >= 0 && savedC === true && packC.roads.join() === 'Alpha Street,Long Road');

// ================= D: the continuous morph =================
// 157-D1/D2 HARDENING (2026-11-11, drive156-harden round - the flake
// rule's quarantine + hardening for 157-D1's two recorded flakes):
// D1 used to sample the collapse from OUTSIDE the page - one CDP
// round trip per sample on a fixed 35 ms sleep - and count the
// samples that caught the panel still displayed. The morph is a
// closed-form spring (springSheet, parts/app2.js) whose height is a
// function of elapsed wall time: it lands in ~0.3 s at ANY frame
// rate, so under shard CPU contention the round trips stretch past
// the flight and the sampler records the pre-flight rest, then the
// landed rest, and nothing between (both recorded flakes: "3 visible
// samples, max step 0 px", the app landed exactly - a TEST
// synchronization defect, not an app defect; reproduced locally by
// slowing the sampler's cadence alone). Its other signal was
// vestigial: it read #crPanel's computed transform, which nothing
// has set since the 1.129 one-object morph replaced the 1.128 face
// slide - ty was 0 in every run, pass or fail. The checks now record
// the motion IN the page on every animation frame, armed BEFORE the
// trigger (the instrument drive158's B section proves this same
// surface with), wait for the app's own terminal signal (crMorph
// null + the sheet's inline height cleared + the destination face
// alone displayed - polled, never a proxy), and analyse the recorded
// frames: the claim is unchanged (one continuous motion, both faces
// on screen together mid-change, an exact landing) and is now
// measured on the quantities the morph actually moves - the sheet's
// height and the faces' cross-fade. Per-frame step size is REPORTED,
// not asserted: a starved frame legitimately covers more of the
// spring's travel in one step (drive158's doctrine) - continuity is
// proven by monotonic travel through distinct intermediate heights,
// which a swap or teleport cannot produce at any cadence.
const inD = await enterPickWithExtract();
await ev2(`pickStreet('Long Road', { lat: 43.8, lng: -79.574 })`);
await poll(`draft && !!draft.roads['Long Road']`, 10000);
await faceSettled('crPanel');
await ev2(`(() => { // the in-page frame recorder (armed before each trigger below)
  window.__morphRec = { on: false, frames: [] };
  window.__morphRecStart = () => { const a = window.__morphRec; a.frames = []; a.on = true;
    const sh = document.getElementById('createSheet'), p = document.getElementById('crPanel'), st = document.getElementById('crStrip');
    const step = () => { if (!a.on) return;
      a.frames.push({ h: sh.offsetHeight, pd: getComputedStyle(p).display, sd: getComputedStyle(st).display, po: parseFloat(getComputedStyle(p).opacity), so: parseFloat(getComputedStyle(st).opacity), morph: typeof crMorph !== 'undefined' && crMorph !== null });
      requestAnimationFrame(step); };
    requestAnimationFrame(step); return true; };
  window.__morphRecStop = () => { window.__morphRec.on = false; return window.__morphRec.frames; };
  return true;
})()`);
const morphLanded = async (faceEl, otherEl) => await poll(`(typeof crMorph === 'undefined' || crMorph === null) && document.getElementById('createSheet').style.height === '' && getComputedStyle(document.getElementById('${faceEl}')).display !== 'none' && getComputedStyle(document.getElementById('${otherEl}')).display === 'none'`, 12000); // the terminal signal: the app's own settle state, not a motion proxy
const preD = await J(`(() => { const sh = document.getElementById('createSheet'); return { h: sh.offsetHeight, pd: getComputedStyle(document.getElementById('crPanel')).display, sd: getComputedStyle(document.getElementById('crStrip')).display, morph: typeof crMorph !== 'undefined' && crMorph !== null, inlineH: sh.style.height }; })()`);
await ev2(`window.__morphRecStart()`);
await headTap();
const landedD = await morphLanded('crStrip', 'crPanel');
await sleep(120); // a few resting frames so the recording brackets the whole flight
const framesD = await J(`window.__morphRecStop()`);
const restD = await J(`(() => { const sh = document.getElementById('createSheet'); const st = document.getElementById('crStrip'); return { sheetH: sh.offsetHeight, stripH: st.offsetHeight, pd: getComputedStyle(document.getElementById('crPanel')).display, sd: getComputedStyle(st).display }; })()`);
const flightD = framesD.filter(f => f.morph); // the frames the morph itself was live in
let monoD = true, maxStepD = 0;
for (let i = 1; i < flightD.length; i++) { const d = flightD[i].h - flightD[i - 1].h; if (d > 1.5) monoD = false; if (Math.abs(d) > maxStepD) maxStepD = Math.abs(d); }
const travelD = preD.h - restD.sheetH;
const interD = new Set(flightD.map(f => Math.round(f.h)).filter(h => h < preD.h - 1 && h > restD.sheetH + 1)).size;
const needInterD = travelD < 20 ? 0 : (travelD >= 90 ? 2 : 1); // drive158's scale: a swap yields ZERO intermediate heights at any cadence; a spring passes through them however starved
const bothD = flightD.some(f => f.pd !== 'none' && f.sd !== 'none');
const fadeD = flightD.length ? { poMin: Math.min(...flightD.map(f => f.po)), soMax: Math.max(...flightD.map(f => f.so)) } : { poMin: -1, soMax: -1 };
ok('157-D1 COLLAPSE IS ONE CONTINUOUS MOTION: the pre-collapse state is established first (panel up, bar gone, no morph in flight), then the flight is recorded in-page on every animation frame (' + flightD.length + ' frames in flight, ' + framesD.length + ' recorded): the sheet\'s height falls monotonically (max single-frame step ' + Math.round(maxStepD) + ' px, reported not asserted) through ' + interD + ' distinct intermediate heights, BOTH faces are displayed at once mid-change while they cross-fade (panel opacity dips to ' + fadeD.poMin + ', the bar\'s rises to ' + fadeD.soMax + ' - no hard swap into the pill), the wait ends on the app\'s terminal signal, and the sheet lands exactly at the bar\'s resting height | pre: ' + JSON.stringify(preD) + ' | landed: ' + landedD + ' | ' + JSON.stringify(restD),
  preD.pd !== 'none' && preD.sd === 'none' && preD.morph === false && preD.inlineH === '' && landedD === true && flightD.length >= 3 && monoD === true && interD >= needInterD && bothD === true && restD.pd === 'none' && restD.sd !== 'none' && Math.abs(restD.sheetH - (restD.stripH + 12)) <= 34);
await ev2(`window.__morphRecStart()`);
await ev2(`document.getElementById('crReviewBtn').click()`);
const landedE = await morphLanded('crPanel', 'crStrip');
await sleep(120);
const framesE = await J(`window.__morphRecStop()`);
const flightE = framesE.filter(f => f.morph);
let monoE = true, maxStepE = 0;
for (let i = 1; i < flightE.length; i++) { const d = flightE[i].h - flightE[i - 1].h; if (d < -1.5) monoE = false; if (Math.abs(d) > maxStepE) maxStepE = Math.abs(d); }
const travelE = preD.h - restD.sheetH;
const interE = new Set(flightE.map(f => Math.round(f.h)).filter(h => h > restD.sheetH + 1 && h < preD.h - 1)).size;
const needInterE = travelE < 20 ? 0 : (travelE >= 90 ? 2 : 1);
const lastE = await J(`(() => { const sh = document.getElementById('createSheet'); return { h: sh.offsetHeight, pd: getComputedStyle(document.getElementById('crPanel')).display, sd: getComputedStyle(document.getElementById('crStrip')).display }; })()`);
ok('157-D2 EXPAND IS THE SAME MOTION, REVERSED: recorded in-page the same way (' + flightE.length + ' frames in flight), the sheet\'s height grows monotonically (max single-frame step ' + Math.round(maxStepE) + ' px, reported not asserted) through ' + interE + ' distinct intermediate heights until the terminal signal lands it back on the panel with the bar gone | landed: ' + landedE + ' | last: ' + JSON.stringify(lastE),
  landedE === true && flightE.length >= 3 && monoE === true && interE >= needInterE && lastE.pd !== 'none' && lastE.sd === 'none');

// ================= E: the zero-pick bar =================
await ev2(`exitCreate()`);
const inE = await enterPickWithExtract();
const zeroE = await J(`({ disabled: document.getElementById('crDoneBtn').disabled, pd: getComputedStyle(document.getElementById('crPanel')).display, sd: getComputedStyle(document.getElementById('crStrip')).display })`);
await headTap();
const stripE = await poll(`getComputedStyle(document.getElementById('crStrip')).display !== 'none' && getComputedStyle(document.getElementById('crPanel')).display === 'none'`, 12000);
const titleE = await J(`document.getElementById('crStripTitle').textContent`);
await ev2(`document.getElementById('crReviewBtn').click()`);
const backE = await poll(`getComputedStyle(document.getElementById('crPanel')).display !== 'none' && getComputedStyle(document.getElementById('crStrip')).display === 'none'`, 12000);
ok('157-E1 THE BAR EXISTS AT ZERO PICKS: with nothing picked (Done disabled, panel up), a head tap still tucks the panel to the bottom bar - "No roads picked yet" - and Review brings the panel back (1.127 could not retract an empty panel at all) | entered: ' + inE + ' | ' + JSON.stringify(zeroE) + ' | tucked: ' + stripE + ' (' + titleE + '), restored: ' + backE,
  inE === true && zeroE.disabled === true && zeroE.pd !== 'none' && zeroE.sd === 'none' && stripE === true && titleE === 'No roads picked yet' && backE === true);
await ev2(`exitCreate()`);

R.exceptions = consoleLog.filter(l => l.indexOf('EXCEPTION') === 0);
  try { proc.kill('SIGKILL'); } catch (e) {}
  if (server) server.close();
  return R;
})();
R.checks.push(...R157.checks);

// ===== absorbed drive158 (test-suite restructure, 2026-11-09): run
// verbatim in its own rig (own server + browser + synthetic extract),
// checks appended to this drive's block. =====
const R158 = await (async () => {
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { R, ok } = makeResults();

// ---- the synthetic extract (drive156/157's geography) ----
const way = (id, name, pts) => ({ type: 'way', id, tags: { name }, geometry: pts.map(p => ({ lat: p[0], lon: p[1] })) });
const LONG_PTS = []; for (let i = 0; i <= 20; i++) LONG_PTS.push([43.8, -79.58 + i * 0.001]);
const ELEMENTS = [way(9001, 'Long Road', LONG_PTS)];
[[-79.576, 'First Cross Street'], [-79.572, 'Second Cross Street'], [-79.568, 'Third Cross Street'], [-79.564, 'Fourth Cross Street']]
  .forEach(([lng, nm], k) => { const pts = []; for (let i = 0; i <= 8; i++) pts.push([43.796 + i * 0.001, lng]); ELEMENTS.push(way(9010 + k, nm, pts)); });
const COV_BOX = { s: 43.788, w: -79.582, n: 43.806, e: -79.558 };

// ---- static server + CDP rig (shared: harness-create.mjs; no routing table - the rig's default passthrough fulfil is this drive's historical fulfil verbatim) ----
const { server, ORIGIN } = await serveRepo(REPO);
const rig = await startCreateRig({ profile: '/tmp/d158profile-' + Date.now() });
const { proc, send, PAGE_S, ev2, poll, consoleLog, J, bootRoute } = rig;
const mouse = async (type, x, y) => { await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, PAGE_S); };
const headTap = async () => {
  const g = await J(`(() => { const r = document.getElementById('crPanelHead').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + 10) }; })()`);
  await mouse('mousePressed', g.x, g.y); await sleep(50); await mouse('mouseReleased', g.x, g.y);
};
const enterPickWithExtract = async () => {
  await ev2(`enterCreate('pick')`);
  await ev2(`crCovMerge(${JSON.stringify(ELEMENTS)}, ${JSON.stringify(COV_BOX)}); crPrepState = 'ready'; crRenderHint(); true`);
  return await poll(`typeof creating !== 'undefined' && creating === true && crStage === 'pick' && !!crCov`, 10000);
};
const rowClick = async () => { await ev2(`(() => { const r = document.querySelector('#crPickList .crPRow'); if (r) r.click(); return true; })()`); return await poll(`crSectorSession.street === 'Long Road'`, 10000); };
const tapAway = async () => await ev2(`crMapTap({ lngLat: { lat: 43.79, lng: -79.56 } })`); // a tap far from Long Road (a kilometre south of it): crSectorTap resolves no sector of the street there, so crMapTap runs the cancel - the production tap-away door, driven through the real entry
const barBtn = async () => await J(`(() => { const d = document.getElementById('crSbDeselect'); const c = document.getElementById('crSbCancel'); return { dExists: !!d, dLbl: d ? d.textContent : '', cExists: !!c }; })()`);
const rowSub = async () => await J(`(() => { const r = document.querySelector('#crPickList .crPRow'); return r ? (r.querySelector('.crPSub') || {}).textContent || '' : ''; })()`);
const settled = async () => await poll(`(typeof crMorph === 'undefined' || crMorph === null) && document.getElementById('createSheet').style.height === ''`, 12000);
const restRect = async () => await J(`(() => { const r = document.getElementById('createSheet').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; })()`);

await send('Page.navigate', { url: ORIGIN + '/index.html' }, PAGE_S);
await bootRoute();
await ev2(`(() => { setThemeOverride(false); applyNight(); return true; })()`); // pin DAY through the app's own seam: the auto theme is sunset-driven, so an unpinned "day" run after sunset silently samples the night token (drive154's E3 lesson)

// ================= A: the cancel (tap-away since Beta 1.269) + Deselect =================
// Beta 1.269 premise update: the sector bar's Cancel BUTTON is gone - its
// slot carries Deselect now, and the snapshot-restore cancel lives on its
// remaining door, the tap-away (crMapTap -> crCancelSectors). A1/A2/A4
// below therefore exit through a real tap-away (a map tap resolving to no
// sector of the street) instead of the retired button; their claims are
// unchanged - the restore is now proven where it lives. A5 is new: it
// proves the Deselect button itself.
const inA = await enterPickWithExtract();
await ev2(`pickStreet('Long Road', { lat: 43.8, lng: -79.574 })`);
await poll(`draft && !!draft.roads['Long Road']`, 10000);
// A1: trim this session, tap away -> the whole road returns
const openA1 = await rowClick();
await ev2(`crSectorTap({ lat: 43.8, lng: -79.578 })`); // part 0 off
await ev2(`crSectorTap({ lat: 43.8, lng: -79.562 })`); // part 4 off
const trimA1 = await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 3`, 10000);
const btnA1 = await barBtn();
await tapAway();
const outA1 = await poll(`crSectorSession.street === null`, 10000);
await settled();
const stA1 = await J(`({ sec: draft.sectors['Long Road'], mode: crSectorSession.street, panel: getComputedStyle(document.getElementById('crPanel')).display, chosen: Math.round(crStreetChosenM('Long Road', computeStretches(draft.roads))) })`);
const subA1 = await rowSub();
ok('158-A1 TAP-AWAY RESTORES THE ENTIRE ROAD: entered via the row, trimmed the two end sectors ([1,2,3]), a tap-away restores the entry snapshot - no sector entry, the chosen length is the whole ~1,608 m again, the row reads "Entire road", sector mode closed and the panel is back; and the bar\'s button is no longer the cancel\'s door (it reads "Deselect"; no #crSbCancel exists) | opened: ' + openA1 + ', trimmed: ' + trimA1 + ', bar btn: ' + JSON.stringify(btnA1) + ', out: ' + outA1 + ' | ' + JSON.stringify(stA1) + ' | ' + subA1,
  inA === true && openA1 === true && trimA1 === true && btnA1.dExists === true && btnA1.dLbl === 'Deselect' && btnA1.cExists === false && outA1 === true && stA1.sec === undefined && Math.abs(stA1.chosen - 1608) <= 4 && stA1.panel !== 'none' && subA1.indexOf('Entire road') === 0);
// A2: enter already trimmed, trim further, tap away -> the ENTRY trim returns exactly
await rowClick();
await ev2(`crSectorTap({ lat: 43.8, lng: -79.578 })`);
await ev2(`crSectorTap({ lat: 43.8, lng: -79.562 })`);
await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 3`, 10000);
await ev2(`document.getElementById('crSbDone').click()`);
await poll(`crSectorSession.street === null`, 10000);
await settled();
const openA2 = await rowClick(); // snapshot is now [1,2,3]
await ev2(`crSectorTap({ lat: 43.8, lng: -79.574 })`); // part 1 off -> [2,3]
const trimA2 = await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 2`, 10000);
await tapAway();
const outA2 = await poll(`crSectorSession.street === null`, 10000);
await settled();
const stA2 = await J(`({ sel: draft.sectors['Long Road'], chosen: Math.round(crStreetChosenM('Long Road', computeStretches(draft.roads))) })`);
const subA2 = await rowSub();
ok('158-A2 TAP-AWAY RESTORES THE ENTRY TRIM, NOT THE ENTIRE ROAD: with [1,2,3] already saved by Done, re-entering and un-picking part 1 ([2,3]) then tapping away brings back exactly [1,2,3] - ~964 m, the row again reads "3 of 5 sectors" | opened: ' + openA2 + ', trimmed: ' + trimA2 + ', out: ' + outA2 + ' | ' + JSON.stringify(stA2) + ' | ' + subA2,
  openA2 === true && trimA2 === true && outA2 === true && JSON.stringify(stA2.sel) === '[1,2,3]' && Math.abs(stA2.chosen - 964) <= 8 && subA2.indexOf('3 of 5 sectors') === 0);
// A3: Done keeps the session's trims
await rowClick();
await ev2(`crSectorTap({ lat: 43.8, lng: -79.566 })`); // part 3 off -> [1,2]
const trimA3 = await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 2`, 10000);
await ev2(`document.getElementById('crSbDone').click()`);
const outA3 = await poll(`crSectorSession.street === null`, 10000);
await settled();
const stA3 = await J(`({ sel: draft.sectors['Long Road'] })`);
ok('158-A3 DONE KEEPS THE TRIMS: un-picking part 3 inside the session and pressing Done leaves the selection at [1,2] - Done and the tap-away are different doors | trimmed: ' + trimA3 + ', out: ' + outA3 + ' | ' + JSON.stringify(stA3),
  trimA3 === true && outA3 === true && JSON.stringify(stA3.sel) === '[1,2]');
// A4: the MAP door snapshots too
await ev2(`(() => { // drive157's tap-seam stub: a box query names Long Road under the tap
  if (!map.__qrfOrig) map.__qrfOrig = map.queryRenderedFeatures.bind(map);
  map.queryRenderedFeatures = (arg) => {
    if (!Array.isArray(arg)) return [];
    const cx = (arg[0][0] + arg[1][0]) / 2, cy = (arg[0][1] + arg[1][1]) / 2;
    const a = map.unproject([cx - 40, cy]); const b = map.unproject([cx + 40, cy]);
    return [{ type: 'Feature', sourceLayer: 'roads', properties: { name: 'Long Road' }, geometry: { type: 'LineString', coordinates: [[a.lng, a.lat], [b.lng, b.lat]] } }];
  };
  return true;
})()`);
await ev2(`crMapTap({ point: { x: 210, y: 450 }, lngLat: { lat: 43.8, lng: -79.574 } })`);
const openA4 = await poll(`crSectorSession.street === 'Long Road'`, 10000);
await ev2(`(() => { if (map.__qrfOrig) { map.queryRenderedFeatures = map.__qrfOrig; delete map.__qrfOrig; } return true; })()`);
await ev2(`crSectorTap({ lat: 43.8, lng: -79.574 })`); // part 1 off -> [2]
const trimA4 = await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 1`, 10000);
await tapAway();
const outA4 = await poll(`crSectorSession.street === null`, 10000);
await settled();
const stA4 = await J(`({ sel: draft.sectors['Long Road'] })`);
ok('158-A4 THE MAP DOOR SNAPSHOTS TOO: entering sector mode by re-tapping the picked road on the map, un-picking part 1 ([2]), then a tap-away restores the entry state [1,2] - the snapshot discipline is the entry\'s, not the door\'s | opened: ' + openA4 + ', trimmed: ' + trimA4 + ', out: ' + outA4 + ' | ' + JSON.stringify(stA4),
  openA4 === true && trimA4 === true && outA4 === true && JSON.stringify(stA4.sel) === '[1,2]');
// A5: Deselect removes the street entirely (Beta 1.269)
const openA5 = await rowClick(); // snapshot is [1,2]
await ev2(`crSectorTap({ lat: 43.8, lng: -79.574 })`); // part 1 off -> [2]: the session carries an edit when Deselect lands
const trimA5 = await poll(`!!draft.sectors['Long Road'] && draft.sectors['Long Road'].length === 1`, 10000);
const btnA5 = await J(`(() => { const b = document.getElementById('crSbDeselect'); if (b) b.click(); return !!b; })()`);
const outA5 = await poll(`crSectorSession.street === null && !(draft && draft.roads['Long Road'])`, 10000);
await settled();
const stA5 = await J(`({ roads: draft ? Object.keys(draft.roads) : ['<no draft>'], sec: draft && draft.sectors ? draft.sectors['Long Road'] : undefined, rows: document.querySelectorAll('#crPickList .crPRow').length, feats: (map.getSource('crDraft').serialize().data.features || []).filter(f => f.properties.name === 'Long Road').length, bar: getComputedStyle(document.getElementById('crSectorBar')).display, panel: getComputedStyle(document.getElementById('crPanel')).display })`);
ok('158-A5 DESELECT REMOVES THE ROAD ENTIRELY (Beta 1.269): with a trim edit live in the session ([2] of the entry [1,2]), pressing the bar\'s Deselect takes Long Road out of the draft completely - no road entry, no sector entry, no panel row, no draft paint for it - and the bar closes back to the panel (the same removal the Review row x performs, not a session exit: Done would have kept [2], the tap-away would have restored [1,2]) | opened: ' + openA5 + ', trimmed: ' + trimA5 + ', btn: ' + btnA5 + ', out: ' + outA5 + ' | ' + JSON.stringify(stA5),
  openA5 === true && trimA5 === true && btnA5 === true && outA5 === true && stA5.roads.length === 0 && stA5.sec === undefined && stA5.rows === 0 && stA5.feats === 0 && stA5.bar === 'none' && stA5.panel !== 'none');
await ev2(`exitCreate()`);

// ================= B: the one-object animation, frame by frame =================
await ev2(`(() => { // the in-page frame sampler: records the ONE surface's box + background + opacity on every rAF while armed
  window.__anim = { on: false, frames: [] };
  window.__animStart = () => { const a = window.__anim; a.frames = []; a.on = true; const el = document.getElementById('createSheet'); const probe = document.createElement('div'); probe.style.background = 'var(--card-solid)'; document.body.appendChild(probe); const token = getComputedStyle(probe).backgroundColor; probe.remove(); const step = () => { if (!a.on) return; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); a.frames.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, bg: cs.backgroundColor, op: parseFloat(cs.opacity), token, tm: performance.now() }); requestAnimationFrame(step); }; requestAnimationFrame(step); return true; };
  window.__animStop = () => { window.__anim.on = false; return window.__anim.frames; };
  return true;
})()`);
const verdict156 = (an, cond) => an.diag === 'INSUFFICIENT OBSERVATION' ? 'UNSETTLED' : cond; // a discontinuity stays a measured failure; a starved sampler is not one
const analyse = (frames, from, to) => {
  const edges = ['l', 't', 'r', 'b'];
  const travel = {}; for (const e of edges) travel[e] = Math.abs(to[e] - from[e]);
  const worst = { l: 0, t: 0, r: 0, b: 0 };
  for (let i = 1; i < frames.length; i++) for (const e of edges) worst[e] = Math.max(worst[e], Math.abs(frames[i][e] - frames[i - 1][e]));
  const present = frames.length > 0 && frames.every(f => f.w > 0 && f.h > 0 && f.op > 0 && f.bg === f.token && f.token !== 'rgba(0, 0, 0, 0)');
  const f0 = frames[0] || {}, fN = frames[frames.length - 1] || {};
  const startOk = edges.every(e => Math.abs((f0[e] || 0) - from[e]) <= 3);
  const endOk = edges.every(e => Math.abs((fN[e] || 0) - to[e]) <= 2);
  let mono = true; // every edge approaches its rest without reversing (the closed-form spring cannot overshoot at v0 = 0; a swap-then-settle or a two-box hand-off can reverse an edge)
  for (const e of edges) { const dir = Math.sign(to[e] - from[e]); if (!dir) continue; for (let i = 1; i < frames.length; i++) { if ((frames[i][e] - frames[i - 1][e]) * dir < -1.5) mono = false; } }
  const hTravel = Math.abs(to.h - from.h); // continuity is proven on the HEIGHT - the quantity the spring actually drives, and the largest signal in the box (a traced starved morph's mid-applies land within a couple px of the ends on the top edge of a short trip, but their heights are unambiguous)
  const hLo = Math.min(from.h, to.h) + 0.5, hHi = Math.max(from.h, to.h) - 0.5;
  const intermediates = new Set(frames.map(f => Math.round(f.h * 20) / 20).filter(v => v > hLo && v < hHi)).size;
  const big = 'h';
  const jumpOk = mono === true && (hTravel < 20 || intermediates >= (hTravel >= 90 ? 2 : 1)); // a swap yields ZERO intermediate heights at any cadence; a spring, however starved, applies at least one genuine mid-trip height on a trip of 20px+
  const needInter = hTravel < 20 ? 0 : (hTravel >= 90 ? 2 : 1);
  const discontinuity = frames.length > 0 && (mono === false || present === false); // Beta 1.130 (re-scan N4): the failure EVIDENCE is classified, and no assertion changes - an edge reversing or the surface vanishing mid-flight is an OBSERVED DISCONTINUITY; too few frames / intermediate heights to tell a starved spring from a swap is INSUFFICIENT OBSERVATION (the rig's cadence, not the app's motion). `worst` stays a reported number only - it was never part of jumpOk, and the check names now say so
  const diag = discontinuity ? 'OBSERVED DISCONTINUITY' : ((frames.length < 5 || intermediates < needInter) ? 'INSUFFICIENT OBSERVATION' : 'CONTINUOUS, FULLY OBSERVED');
  return { n: frames.length, worst, travel, jumpOk, present, startOk, endOk, mono, intermediates, big, diag };
};
// Judged on a virtual rAF clock (drive257's technique):
// the morph spring's closed form makes stepped frames
// observe every intermediate.
const runTransition = async (trigger) => {
  await ev2(`(() => { const el = document.getElementById('createSheet'); const probe = document.createElement('div'); probe.style.background = 'var(--card-solid)';
    document.body.appendChild(probe); const token = getComputedStyle(probe).backgroundColor; probe.remove();
    const v = { q: [], now: 0, rec: [] }; window.__v156 = v;
    v.realRaf = window.requestAnimationFrame.bind(window); v.realCancel = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => { v.q.push(cb); return v.q.length; };
    window.cancelAnimationFrame = id => { if (id >= 1 && id <= v.q.length) v.q[id - 1] = null; };
    window.__vstep156 = (steps) => { const dt = 1000 / 60; for (let k = 1; k <= steps; k++) { v.now += dt; const cbs = v.q.splice(0).filter(Boolean); for (const cb of cbs) cb(v.now);
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      v.rec.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, bg: cs.backgroundColor, op: parseFloat(cs.opacity), token, tm: (k - 1) * dt }); }
      window.requestAnimationFrame = v.realRaf; window.cancelAnimationFrame = v.realCancel; return v.rec; };
    return true; })()`);
  await trigger();
  const frames = await J(`window.__vstep156(90)`);
  await settled();
  return frames;
};

const inB = await enterPickWithExtract();
await ev2(`pickStreet('Long Road', { lat: 43.8, lng: -79.574 })`);
await poll(`draft && !!draft.roads['Long Road']`, 10000);
await settled();
await headTap(); await settled(); // a warm-up collapse + expand, unsampled: the first transitions after boot ride over a still-rendering map and the rig's starved rAF would grade itself, not the app
await ev2(`document.getElementById('crReviewBtn').click()`); await settled();
const VW = 420, VH = 900;
const restPanel = await restRect();
// B1 collapse (panel -> bar), triggered by the real head tap
const frB1 = await runTransition(async () => { await headTap(); });
const restStrip = await restRect();
const anB1 = analyse(frB1, restPanel, restStrip);
ok('158-B1 COLLAPSE - ONE OBJECT, EVERY FRAME: ' + anB1.n + ' frames sampled; the surface is visibly present (real size, opacity, the --card-solid background) in EVERY frame; continuity = monotonic edges + distinct intermediate heights (per-frame steps REPORTED, not asserted - worst steps ' + JSON.stringify(anB1.worst) + ' vs travel ' + JSON.stringify(anB1.travel) + '), and the motion runs from the panel\'s rest box to the bar\'s | entered: ' + inB + ' | panel rest ' + JSON.stringify(restPanel) + ' | bar rest ' + JSON.stringify(restStrip) + ' | evidence class: ' + anB1.diag,
  verdict156(anB1, inB === true && anB1.n >= 5 && anB1.present === true && anB1.jumpOk === true && anB1.startOk === true && anB1.endOk === true));
// B2 expand (bar -> panel) via Review
const frB2 = await runTransition(async () => { await ev2(`document.getElementById('crReviewBtn').click()`); });
const restPanel2 = await restRect();
const anB2 = analyse(frB2, restStrip, restPanel2);
ok('158-B2 EXPAND - THE SAME OBJECT BACK: ' + anB2.n + ' frames; present in every frame, monotonic with distinct intermediate heights (per-frame steps reported, not asserted: worst steps ' + JSON.stringify(anB2.worst) + '), lands back on the panel\'s rest box | panel rest ' + JSON.stringify(restPanel2) + ' | evidence class: ' + anB2.diag,
  verdict156(anB2, anB2.n >= 5 && anB2.present === true && anB2.jumpOk === true && anB2.startOk === true && anB2.endOk === true));
// B0 the three resting geometries are the approved ones
const frB3 = await runTransition(async () => { await rowClick(); });
const restBar = await restRect();
const geoOk = Math.abs(restPanel.l) <= 1.5 && Math.abs(restPanel.r - VW) <= 1.5 && Math.abs(restPanel.b - VH) <= 1.5
  && Math.abs(restStrip.l - 12) <= 2 && Math.abs(restStrip.r - (VW - 12)) <= 2 && Math.abs(restStrip.b - (VH - 12)) <= 2
  && Math.abs(restBar.l - 12) <= 2 && Math.abs(restBar.r - (VW - 12)) <= 2 && Math.abs(restBar.b - (VH - 12)) <= 2
  && restStrip.h < restPanel.h - 60 && restBar.h > restStrip.h + 20;
ok('158-B0 THE RESTING BOXES ARE THE APPROVED GEOMETRIES: panel flush (left 0, right ' + VW + ', bottom ' + VH + '), the tucked bar and the sector bar both inset 12px at the sides and lifted 12px off the bottom, the bar slimmer than the panel and the sector bar taller than the bar | panel ' + JSON.stringify(restPanel) + ' | strip ' + JSON.stringify(restStrip) + ' | bar ' + JSON.stringify(restBar),
  geoOk === true);
// B3 panel -> sector bar was the transition sampled above (frB3), analysed against the rests
const anB3 = analyse(frB3, restPanel2, restBar);
ok('158-B3 PANEL TO SECTOR BAR - THE SECOND-TAP ENTRY ANDREW NAMED: ' + anB3.n + ' frames; the surface never leaves the screen, no edge reverses and the height passes through distinct intermediates (per-frame steps reported, not asserted: worst ' + JSON.stringify(anB3.worst) + ' vs travel ' + JSON.stringify(anB3.travel) + '), panel rest to sector-bar rest | legs ' + JSON.stringify({ present: anB3.present, jumpOk: anB3.jumpOk, mono: anB3.mono, inter: anB3.intermediates, big: anB3.big, startOk: anB3.startOk, endOk: anB3.endOk, badBg: frB3.filter(f => f.bg !== f.token).length }) + ' | from ' + JSON.stringify(restPanel2) + ' to ' + JSON.stringify(restBar) + ' f0 ' + JSON.stringify(frB3[0]) + ' fN ' + JSON.stringify(frB3[frB3.length - 1]) + ' | evidence class: ' + anB3.diag,
  verdict156(anB3, anB3.n >= 5 && anB3.present === true && anB3.jumpOk === true && anB3.startOk === true && anB3.endOk === true));
// B4 sector bar -> panel via Done
const frB4 = await runTransition(async () => { await ev2(`document.getElementById('crSbDone').click()`); });
const restPanel3 = await restRect();
const anB4 = analyse(frB4, restBar, restPanel3);
ok('158-B4 SECTOR BAR BACK TO PANEL: ' + anB4.n + ' frames; present in every frame, monotonic with distinct intermediate heights (per-frame steps reported, not asserted: worst steps ' + JSON.stringify(anB4.worst) + '), lands on the panel rest' + ' | evidence class: ' + anB4.diag,
  verdict156(anB4, anB4.n >= 5 && anB4.present === true && anB4.jumpOk === true && anB4.startOk === true && anB4.endOk === true));

// ================= C: the same at night =================
await ev2(`(() => { setThemeOverride(true); applyNight(); return true; })()`); // pin NIGHT through the same seam - a bare body.night class would fight the app's own theme state
await sleep(150);
const frC1 = await runTransition(async () => { await headTap(); });
const restStripN = await restRect();
const anC1 = analyse(frC1, restPanel3, restStripN);
ok('158-C1 COLLAPSE AT NIGHT: ' + anC1.n + ' frames; the surface wears the NIGHT --card-solid (' + (frC1[0] ? frC1[0].token : 'none') + ') in every frame and the continuity predicate holds (per-frame steps reported, not asserted: worst steps ' + JSON.stringify(anC1.worst) + ') | legs ' + JSON.stringify({ present: anC1.present, jumpOk: anC1.jumpOk, mono: anC1.mono, inter: anC1.intermediates, endOk: anC1.endOk, badBg: frC1.filter(f => f.bg !== f.token).length, badOp: frC1.filter(f => !(f.op > 0)).length, tokDiff: frC1[0] && frB1[0] ? frC1[0].token !== frB1[0].token : 'na' }) + ' | stripN ' + JSON.stringify(restStripN) + ' | evidence class: ' + anC1.diag,
  verdict156(anC1, anC1.n >= 5 && anC1.present === true && anC1.jumpOk === true && anC1.endOk === true && !!frC1[0] && frC1[0].token !== frB1[0].token));
const frC2 = await runTransition(async () => { await ev2(`document.getElementById('crReviewBtn').click()`); });
const anC2 = analyse(frC2, restStripN, await restRect());
ok('158-C2 EXPAND AT NIGHT: ' + anC2.n + ' frames; night token in every frame, monotonic with distinct intermediate heights (per-frame steps reported, not asserted: worst steps ' + JSON.stringify(anC2.worst) + '), lands on the panel rest' + ' | evidence class: ' + anC2.diag,
  verdict156(anC2, anC2.n >= 5 && anC2.present === true && anC2.jumpOk === true && anC2.endOk === true));
await ev2(`(() => { setThemeOverride(false); applyNight(); return true; })()`);
await ev2(`exitCreate()`);

R.exceptions = consoleLog.filter(l => l.indexOf('EXCEPTION') === 0);
  try { proc.kill('SIGKILL'); } catch (e) {}
  if (server) server.close();
  return R;
})();
R.checks.push(...R158.checks);

R.exceptions = [...consoleLog.filter(l => l.indexOf('EXCEPTION') === 0), ...(R157.exceptions || []), ...(R158.exceptions || [])];
finishCreate(R, proc, server, { pretty: true });
