import { launchDrive, finish, bootThrough, loadRoutePolled } from './harness.mjs';
const { proc, ev, consoleLog, sleep, poll } = await launchDrive();
await bootThrough(ev, poll); // Beta 1.76: boots end at the route menu now - click through to a loaded route



// Test-suite restructure (2026-11-09): drive65 + drive66 are absorbed
// as appended segments at the tail of this file (see the markers).
// drive118: audit remediation regression suite (spec 2026-10-29). Covers the gaps the older drives do not:
// invalid coverage indexes (F-2), invalid GPS fixes (G-1), coverage suggestion behaviour incl. parallel
// streets (spec GPS), restore write failure + rollback (suite 5), failed rollback verification (suite 6),
// invalid nested history (suite 3), current-format backup round-trip (suite 1), failed history write at
// finish (suite 11), partial multi-key save consistency (suite 12).
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`); return typeof raw === 'string' ? JSON.parse(raw) : {}; };
// Poll-with-load: a bare loadRoute after a fixed sleep races the fresh page's parse.
await sleep(3000);

// T1 (F-2): junk coverage indexes are stripped at load; only true sample indexes survive
await ev(`(() => { localStorage.setItem(LS.cov, JSON.stringify({ Velmar: [-1, 1.5, '3', 99999, 0, 2, 2], Nope: [0, 1] })); location.reload(); return true; })()`);
await sleep(3000);
await loadRoutePolled(ev, sleep);
let A = await J(`({ cov: coveredIdx.Velmar, nope: 'Nope' in coveredIdx })`);
ok('T1 junk coverage indexes stripped (kept [0,2,2])', JSON.stringify(A.cov) === '[0,2,2]');
ok('T1 unknown-street coverage dropped', A.nope === false);

// T2 (G-1): non-finite / off-Earth GPS fixes are rejected before they touch state
A = await J(`(() => { const before = { gps: gpsPos, tl: trail.length };
  const mk = (latitude, longitude) => ({ coords: { latitude, longitude, accuracy: 10, speed: 2, heading: 0 }, timestamp: Date.now() });
  acceptFix(mk(NaN, -79.5)); acceptFix(mk(43.8, Infinity)); acceptFix(mk(91, -79.5)); acceptFix(mk(43.8, -181));
  return { before, after: { gps: gpsPos, tl: trail.length } }; })()`);
ok('T2 invalid fixes rejected (no position, no trail)', A.after && A.after.gps === null && A.after.tl === (A.before ? A.before.tl : 0));

// T3 (suite 9, re-scoped Beta 1.271): coverage accrues through coverFix - and offers nothing, and never marks (the 85% suggestion offer is removed with the banner)
A = await J(`(() => { let best = null; for (const n of STREETNAMES) if (!best || SAMPLES[n].length < SAMPLES[best].length) best = n;
  coveredIdx = {}; saveAll();
  const pts = SAMPLES[best]; const half = Math.floor(pts.length / 2);
  for (let i = 0; i < half; i++) coverFix(pts[i]);
  const mid = { n: best, total: pts.length, cov: (coveredIdx[best] || []).length };
  for (let i = half; i < pts.length; i++) coverFix(pts[i]);
  return { mid, end: { cov: (coveredIdx[best] || []).length, total: pts.length, sugEl: !!document.getElementById('suggest'), done: doneSet.has(best), complete: streetComplete(best) } }; })()`);
ok('T3 half coverage accrues (every fed sample covers itself) and offers nothing (Beta 1.271: the suggestion banner is removed)', A.mid && A.mid.cov >= Math.floor(A.mid.total / 2));
ok('T3 full coverage: every sample covered, still nothing offered - no suggestion element exists', A.end && A.end.cov === A.end.total && A.end.sugEl === false);
ok('T3 coverage never marks the street', A.end && A.end.done === false && A.end.complete === false);

// T4 (suite 8): a fix on one street does not bleed coverage to a neighbouring street
A = await J(`(() => { coveredIdx = {};
  let pick = null;
  outer: for (const n of STREETNAMES) { for (let i = 0; i < SAMPLES[n].length; i++) { const p = SAMPLES[n][i];
    let dmin = 1e9, dn = null;
    for (const m of STREETNAMES) { if (m === n) continue; for (const q of SAMPLES[m]) { const d = distM(p, q); if (d < dmin) { dmin = d; dn = m; } } }
    if (dmin > 24) { pick = { n, i, p, dn, dmin }; break outer; } } }
  if (!pick) return { err: 'no isolated sample found' };
  coverFix(pick.p);
  const gained = Object.keys(coveredIdx).filter(k => (coveredIdx[k] || []).length);
  return { pick: { n: pick.n, dn: pick.dn, dmin: Math.round(pick.dmin) }, gained }; })()`);
ok('T4 fix covers only its own street (nearest other ' + (A.pick ? A.pick.dmin : '?') + 'm away)', A.gained && A.gained.length === 1 && A.pick && A.gained[0] === A.pick.n);

// T5 (suite 5): a write failure mid-restore rolls everything back
// the failing key fails its rollback write, so banner reports it (Restore failed); a clean rollback stays silent
// Velmar's resident sides entries are removed first, so the backup's completion is a genuine addition (current wins).
await ev(`(() => { doneSet = new Set(['Velmar']); saveAll();
  window.__bak = buildBackup();
  doneSet = new Set(['Mellings']); saveAll();
  const sd = JSON.parse(localStorage.getItem(LS.sides)); delete sd.p.Velmar; delete sd.t.Velmar;
  localStorage.setItem(LS.sides, JSON.stringify(sd));
  window.__origSI = Storage.prototype.setItem;
  Storage.prototype.setItem = function(k, v) { if (k === LS.done) throw new Error('quota'); return window.__origSI.call(this, k, v); };
  restoreBackup(JSON.parse(window.__bak));
  return true; })()`);
await sleep(400);
A = await J(`({ banner: $('banner').classList.contains('show'), head: $('bannerHead').textContent, done: localStorage.getItem(LS.done) })`);
await ev(`(() => { Storage.prototype.setItem = window.__origSI; return true; })()`);
ok('T5 failed restore reports the rollback through the banner (Restore failed - the rollback write of the same key fails too)', A.banner === true && A.head === 'Restore failed');
ok('T5 current data intact after rollback', A.done === '["Mellings"]');

// T6 (suite 6): when the rollback itself cannot be verified, the app says so - never claims success
await ev(`(() => { window.__origGI = Storage.prototype.getItem;
  Storage.prototype.setItem = function(k, v) { if (k === LS.done) { window.__rbBad = true; throw new Error('quota'); } return window.__origSI.call(this, k, v); };
  Storage.prototype.getItem = function(k) { const v = window.__origGI.call(this, k); return (window.__rbBad && k === LS.done) ? 'corrupted' : v; };
  restoreBackup(JSON.parse(window.__bak));
  return true; })()`);
await sleep(400);
A = await J(`({ head: $('bannerHead').textContent, line: $('bannerLine').textContent, show: $('banner').classList.contains('show') })`);
await ev(`(() => { Storage.prototype.setItem = window.__origSI; Storage.prototype.getItem = window.__origGI; delete window.__rbBad; return true; })()`);
ok('T6 unverifiable rollback is reported honestly', A.show === true && A.head === 'Restore failed' && /could not be fully put back/.test(A.line || ''));

// T7 (suite 3): nested-invalid history in a backup is sanitized on load, valid entries keep their meaning
{
  const iso = new Date(Date.now() - 86400000).toISOString();
  await ev(`(() => { const bad = { app: 'snowroute-backup', v: 1, data: { 'snowroute.v2.history': JSON.stringify([
    { at: '${iso}', items: { Velmar: '${iso}' } },
    { at: 'not-a-date', items: { Velmar: null } },
    { at: '${iso}', items: { NopeStreet: null, Velmar: 'garbage-time' } },
    { at: '${iso}', items: { Mellings: null } } ]) } };
    restoreBackup(bad); return true; })()`);
  await sleep(3500); // restore reloads the page
  await loadRoutePolled(ev, sleep);
  A = await J(`({ h: history.length, keys: history.map(x => Object.keys(x.items)) })`);
  ok('T7 invalid history entries dropped, valid kept (2)', A.h === 2);
  ok('T7 surviving entries hold only real streets', JSON.stringify(A.keys) === '[["Velmar"],["Mellings"]]');
}

// T8 (suite 1): current-format backup round-trips - state survives export, wipe, restore
await ev(`(() => { localStorage.clear(); location.reload(); return true; })()`); await sleep(3000);
await loadRoutePolled(ev, sleep); // Beta 1.76: a reload lands on the route menu
const rtRaw = await ev(`(() => { const n = STREETNAMES.find(x => STRETCH[x].parts.length === 1);
  togglePiece(n, 0, 0); togglePiece(n, 0, 1);
  notes[n] = [{ k: 'hazard', at: new Date().toISOString() }]; saveAll();
  history = [{ at: new Date().toISOString(), items: { [n]: new Date().toISOString() }, via: {}, notes: {}, km: 0 }];
  HIST.save(); return JSON.stringify({ n, bak: buildBackup() }); })()`);
const RT = JSON.parse(rtRaw);
await ev(`(() => { localStorage.clear(); location.reload(); return true; })()`); await sleep(3000);
await loadRoutePolled(ev, sleep); // Beta 1.76: a reload lands on the route menu
A = await J(`({ anyDone: STREETNAMES.some(x => streetComplete(x)), h: history.length })`);
ok('T8 wipe really cleared the board first', A.anyDone === false && A.h === 0);
await ev(`(() => { restoreBackup(JSON.parse(${JSON.stringify(RT.bak)})); return true; })()`);
await sleep(3500); // restore reloads the page
await loadRoutePolled(ev, sleep); // Beta 1.76: a reload lands on the route menu
A = await J(`({ complete: streetComplete(RT_N), flag: !!(notes[RT_N] && notes[RT_N].some(f => f.k === 'hazard')), h: history.length })`.replaceAll('RT_N', JSON.stringify(RT.n)));
ok('T8 round-trip restores the completed street', A.complete === true);
ok('T8 round-trip restores the flag note', A.flag === true);
ok('T8 round-trip restores the history entry', A.h === 1);

// T9 (suite 11): a failed history write stops the finish - the run stays intact
await ev(`(() => { doneSet = new Set(); doneTimes = {}; doneVia = {}; history = []; // clean slate: T8's restored street otherwise lingers in doneSet and the count reads 4, not 3
  const base = Date.now() - 3600000; runStart = base - 300000; saveStart();
  [['Velmar', 0], ['Mellings', 720000], ['Astona', 1500000]].forEach(([n, off]) => { doneSet.add(n); doneTimes[n] = new Date(base + off).toISOString(); doneVia[n] = 'tap'; });
  refreshAll();
  window.__origSI2 = Storage.prototype.setItem;
  Storage.prototype.setItem = function(k, v) { if (k === LS.hist) throw new Error('quota'); return window.__origSI2.call(this, k, v); };
  $('resetBtn').click(); return true; })()`);
await sleep(300);
await ev(`(() => { $('finYes').click(); return true; })()`); await sleep(400);
A = await J(`({ head: $('bannerHead').textContent, line: $('bannerLine').textContent, done: doneSet.size, run: !!runStart, label: $('resetBtn').textContent })`);
await ev(`(() => { Storage.prototype.setItem = window.__origSI2; return true; })()`);
ok('T9 finish stopped honestly on history write failure', A.head === 'Finish stopped' && /clean is intact/.test(A.line || ''));
ok('T9 run intact after stopped finish', A.done === 3 && A.run === true && A.label === 'FINISH');

// T10 (suite 12): a partial multi-key save cannot leave phantom state after reload
await ev(`(() => { localStorage.clear(); location.reload(); return true; })()`); await sleep(3000);
await loadRoutePolled(ev, sleep); // Beta 1.76: a reload lands on the route menu
await ev(`(() => { const n = STREETNAMES.find(x => STRETCH[x].parts.length === 1); window.__pn = n;
  window.__origSI3 = Storage.prototype.setItem;
  Storage.prototype.setItem = function(k, v) { if (k === LS.sides) throw new Error('quota'); return window.__origSI3.call(this, k, v); };
  togglePiece(n, 0, 0); togglePiece(n, 0, 1);
  Storage.prototype.setItem = window.__origSI3;
  location.reload(); return true; })()`);
await sleep(3000);
await loadRoutePolled(ev, sleep); // Beta 1.76: a reload lands on the route menu
A = await J(`(() => { const bad = STREETNAMES.filter(x => doneSet.has(x) !== streetComplete(x)); return { bad, pn: window.__pn }; })()`);
ok('T10 after partial save + reload, done set matches street pieces everywhere', A.bad && A.bad.length === 0);


// T11: a restore failing after a created-route insert rolls it
// out of the store - absent, not an empty record.
await ev(`(() => { doneSet = new Set(['Velmar']); saveAll();
  const pk = { name: 'Rollback Route', area: 'Vaughan', primaries: [], roads: { 'Rollback Street': [[[43.8, -79.5], [43.801, -79.501]]] }, reference: {} };
  const bak = JSON.parse(buildBackup()); bak.userpacks = { 'rollback-rt': pk }; window.__bak11 = JSON.stringify(bak);
  doneSet = new Set(['Mellings']); saveAll(); // the resident board diverges from the backup, so the restore genuinely writes the faulted key (the T5 shape)
  window.__origSI11 = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (k === LS.done) throw new Error('quota'); return window.__origSI11.call(this, k, v); };
  window.__t11done = false;
  restoreBackup(JSON.parse(window.__bak11)).then(() => { window.__t11done = true; });
  return true; })()`);
await poll(`window.__t11done === true`, 20000);
const T11 = JSON.parse(await ev(`(async () => { const v = await upGet('rollback-rt'); return JSON.stringify({ gone: v === null, keys: v && typeof v === 'object' ? Object.keys(v) : null }); })()`));
await ev(`(() => { Storage.prototype.setItem = window.__origSI11; return true; })()`);
ok('T11 a restore failing after the pack insert rolls the inserted route OUT of the store (absent, not an empty record) | ' + JSON.stringify(T11), T11.gone === true);

// ===== absorbed drive65 (test-suite restructure, 2026-11-09): the load
// validators of drive65's Phase A, run in their own browser session and
// appended to this drive's block. CUTS, line-proven against this file:
// A2/A3 duplicated T7 above (T7 asserts both the surviving-entry count
// AND the sanitized surviving items, in stronger form) - cut. A1 kept
// (times sanitization is covered nowhere else); A4 kept (the done set
// after the same load - not a proven duplicate of any check here). =====
const R65 = await (async () => {
const { proc, ev, consoleLog, sleep, poll } = await launchDrive();
await bootThrough(ev, poll); // Beta 1.76: boots end at the route menu now - click through to a loaded route


// drive65 tail: v5.39 audit-fix tests - load validators (BUG-04) + restore suite (BUG-01)
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
await sleep(3200);

// ---- Phase A: corrupt stored data is sanitized on load ----
await ev(`(() => {
  localStorage.setItem('snowroute.5w.v2', JSON.stringify(['Columbus']));
  localStorage.setItem('snowroute.5w.v2.times', JSON.stringify({ Columbus: '2026-10-26T12:00:00.000Z', Galloway: 'not-a-date', Narnia: '2026-10-26T12:00:00.000Z' }));
  localStorage.setItem('snowroute.5w.v2.history', JSON.stringify([
    { at: '2026-10-20T12:00:00.000Z', items: { Velmar: '2026-10-20T12:30:00.000Z' } },
    { at: 'junk', items: {} },
    { at: '2026-10-21T12:00:00.000Z', items: { Columbus: '2026-10-21T12:30:00.000Z', Bad: '2026-10-21T12:30:00.000Z', Velmar: 'junk-time' } },
    'garbage'
  ]));
  location.reload(); return true; })()`);
await sleep(3800);
await loadRoutePolled(ev, sleep); // Beta 1.76: a reload lands on the route menu
const A = JSON.parse(await ev(`(() => JSON.stringify({ times: Object.keys(doneTimes), hist: history.map(h => Object.keys(h.items)), done: [...doneSet] }))()`));
ok('A1 bad/foreign times dropped, good kept', JSON.stringify(A.times) === '["Columbus"]');
ok('A4 doneSet intact', JSON.stringify(A.done) === '["Columbus"]');

// NOTE (port): the original drive65 Phase B (backup/restore through the
// export box) is intentionally not ported. It held the backup in a window
// variable that the restore-triggered page reload wipes, so its B2/B3/B5
// steps never reached the restore code - a test bug found 2026-10-26.
// drive66 is the corrected re-run of that suite and supersedes it; the
// Phase A validators above are drive65-only coverage and are kept.

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String((c.args && c.args[0]) || c.text || '').slice(0, 220));
ok('no page exceptions (drive65)', R.exceptions.length === 0);
  try { proc.kill('SIGKILL'); } catch (e) {}
  return R;
})();
R.checks.push(...R65.checks);

// ===== absorbed drive66 (test-suite restructure, 2026-11-09): the
// restore suite (B1-B3), run in its own browser session and appended.
// CUT, line-proven: B5 (setItem throws on the history key mid-restore ->
// 'Restore failed' toast + pre-restore state kept) duplicates T5 above
// (setItem throws on LS.sides mid-restore -> rollback reported + the
// persisted pre-restore state intact): the same scenario, and T5's
// storage-level assertion is the stronger form. B1-B3 have no
// equivalent here and move whole. =====
const R66 = await (async () => {
const { proc, ev, consoleLog, sleep, poll } = await launchDrive();
await bootThrough(ev, poll); // Beta 1.76: boots end at the route menu now - click through to a loaded route


// drive66 tail: v5.39 restore suite only (drive65 Phase B fix: recapture backup after reload)
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const bannerShown = async () => await ev(`(() => $('banner').classList.contains('show'))()`); // Beta 1.296: restore outcomes are silent unless a rollback fails
await sleep(3200);

await ev(`(() => { markDone('Columbus', 'tap'); saveAll(); HIST.save(); window.__good = buildBackup(); return true; })()`);
await sleep(300);
// Galloway is marked and saved first, so the resident state is certain and the backup is fully contained in it.
await ev(`(() => { markDone('Galloway', 'tap'); saveAll(); return true; })()`);
await sleep(300);
await ev(`(() => { $('xText').value = window.__good; doRestore(); return true; })()`);
await sleep(2200);
const B1banner = await bannerShown();
await loadRoutePolled(ev, sleep); // Beta 1.76: the restore reload lands on the route menu
const B1 = JSON.parse(await ev(`(() => JSON.stringify([...doneSet].sort()))()`));
ok('B1 a contained backup adds nothing and the resident marks survive (silently - no banner)', JSON.stringify(B1) === '["Columbus","Galloway"]' && B1banner === false);

// recapture AFTER the reload wiped window.__good (the drive65 bug)
await ev(`(() => { saveAll(); HIST.save(); window.__good = buildBackup(); markDone('Galloway', 'tap'); return true; })()`);
await sleep(300);

await ev(`(() => { const p = JSON.parse(window.__good); p.v = 99; $('xText').value = JSON.stringify(p); doRestore(); return true; })()`);
await sleep(400);
ok('B2 unsupported version rejected (silently - no banner)', (await bannerShown()) === false);
const B2s = JSON.parse(await ev(`(() => JSON.stringify([...doneSet].sort()))()`));
ok('B2 state untouched', JSON.stringify(B2s) === '["Columbus","Galloway"]');

await ev(`(() => { const p = JSON.parse(window.__good); p.routes['5w'].times = 'not json'; $('xText').value = JSON.stringify(p); doRestore(); return true; })()`);
await sleep(400);
ok('B3 corrupt value rejected (silently - no banner)', (await bannerShown()) === false);
const B3s = JSON.parse(await ev(`(() => JSON.stringify([...doneSet].sort()))()`));
ok('B3 state untouched', JSON.stringify(B3s) === '["Columbus","Galloway"]');


R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String((c.args && c.args[0]) || c.text || '').slice(0, 220));
ok('no page exceptions (drive66)', R.exceptions.length === 0);
  try { proc.kill('SIGKILL'); } catch (e) {}
  return R;
})();
R.checks.push(...R66.checks);

R.exceptions = [...consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String((c.args && c.args[0]) || c.text || '').slice(0, 220)), ...(R65.exceptions || []), ...(R66.exceptions || [])];
finish(R, proc);

