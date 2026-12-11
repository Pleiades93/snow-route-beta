import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive255: the Pace fix round.
// The idle reference banner and the halfway caption are gone.

// The verdict stays; durations take their new forms.
// Place-keeping on the saved-clean return and the photo X.

// No press shrink while scrolling; no keyboard ambush.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));

ok('S0 app boots with the Pace surface', await poll(`!!(window.map && typeof renderPace === 'function' && typeof statsLine === 'function' && typeof fmtDurUnits === 'function' && typeof fmtDurLong === 'function')`, 30000));

// ---------- staging: twelve cleans; the newest is the 3h16m clean ----------
const BASE = Date.now() - 20 * 86400000;
await ev(`(() => { const iso = ms => new Date(ms).toISOString();
  const mk = (start, durMin, streets) => { const items = {}; streets.forEach((n, k) => { items[n] = iso(start + Math.round(durMin * 60000 * (k + 1) / streets.length)); });
    return { at: iso(start + durMin * 60000 + 180000), startedAt: iso(start), km: 0, via: {}, sides: { p: {}, t: {} }, items, notes: {} }; };
  history = [];
  for (let i = 0; i < 11; i++) history.push(mk(${BASE} + i * 86400000, i === 5 ? 42 : 25, ['Velmar']));
  const a = mk(${BASE} + 12 * 86400000, 196, STREETNAMES.slice()); // a FULL clean: CLEAN.ref() only qualifies a full (or 5+) clean
  a.notes.Velmar = [{ k: 'note', text: 'drive255 velmar note', at: iso(${BASE} + 12 * 86400000 + 600000) }];
  history.push(a);
  HIST.save();
  markDone('Velmar', 'tap');
  return history.length; })()`);
await ev(`(async () => { const cv = document.createElement('canvas'); cv.width = 480; cv.height = 320;
  const cx = cv.getContext('2d'); cx.fillStyle = '#40464e'; cx.fillRect(0, 0, 480, 320); cx.fillStyle = '#d5dbe1'; cx.fillRect(30, 190, 420, 100);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
  await phPut('d255-a1', blob);
  const h = history[history.length - 1];
  h.notes.Velmar = h.notes.Velmar.concat([{ k: 'photo', id: 'd255-a1', at: new Date(${BASE} + 12 * 86400000 + 900000).toISOString(), gps: null }]);
  HIST.save(); return true; })()`);
await ev(`openPace(); true`); await sleep(400);

// ---------- A: the idle banner and the caption are gone ----------
const A = await J(`(() => ({ verd: !!document.querySelector('#pacePad .verd'), cap: !!document.querySelector('#pacePad .gb-cap'),
  half: !!document.querySelector('#pacePad .gb-half'),
  dashed: ($('pacePad').textContent || '').includes('dashed'), head: $('paceHead').textContent }))()`);
ok('A1 idle with a reference clean present: NO banner under the stats (the reference line is gone) | ' + JSON.stringify(A),
  A.verd === false && A.head.includes('not started'));
ok('A2 the halfway caption is gone from Progress by group (the bars keep their marker) | ' + JSON.stringify(A),
  A.cap === false && A.dashed === false && A.half === true);

// ---------- L: the title stats line ----------
ok('L1 the title line is EMPTY while no clean runs, reference clean or not', await ev(`statsLine() === ''`));
await ev(`(() => { runStart = Date.now() - 1800000; saveStart(); updateCount(); renderPace(); return true; })()`); await sleep(300);
const L = await J(`(() => { const s = $('stats'); const rng = document.createRange(); rng.selectNodeContents(s); const r = rng.getBoundingClientRect(); const b = $('nightBtn').getBoundingClientRect();
  return { txt: s.textContent, right: r.right, btnLeft: b.left }; })()`);
ok('L2 while cleaning the line carries ETA + done-by and NO started, NO pace rate | ' + JSON.stringify(L),
  L.txt.includes('ETA ') && L.txt.includes('done ~') && !L.txt.includes('started') && !L.txt.includes('km of sides') &&
  !L.txt.includes('undefined') && !L.txt.includes('NaN'));
ok('L3 the running line no longer reaches the day/night button seat | ' + JSON.stringify(L), L.right <= L.btnLeft);
const A3 = await J(`(() => { const v = document.querySelector('#pacePad .verd'); return v ? { t: v.textContent, ref: v.classList.contains('ref') } : null; })()`);
ok('A3 the LIVE verdict banner still shows while a clean runs | ' + JSON.stringify(A3),
  !!A3 && A3.ref === false && /Faster by|Slower by|On pace/.test(A3.t));
await ev(`$('paceCancel').click(); true`); await sleep(300);
await ev(`$('cfKeep').click(); true`);
await poll(`runStart === null`, 10000);
await ev(`renderPace(); true`); await sleep(200);

// ---------- D: duration forms ----------
const cellOf = async () => await J(`(() => { const m = {}; [...document.querySelectorAll('#pacePad .statgrid .cell')].forEach(c => { m[c.querySelector('.l').textContent] = c.querySelector('.v').textContent; }); return m; })()`);
const D1 = await cellOf();
ok('D1 the Last clean cell renders the V4 units form for the 3h16m clean | ' + JSON.stringify(D1), D1['LAST CLEAN'] === '3h16m');
await ev(`(() => { const iso = ms => new Date(ms).toISOString(); const st = Date.now() - 86400000;
  history.push({ at: iso(st + 45 * 60000), startedAt: iso(st), km: 0, via: {}, sides: { p: {}, t: {} }, items: { Velmar: iso(st + 42 * 60000) }, notes: {} });
  HIST.save(); renderPace(); return true; })()`); await sleep(200);
const D1b = await cellOf();
ok('D2 the cell renders the sub-hour form (no hour part, minutes with m) for a 42m clean | ' + JSON.stringify(D1b), D1b['LAST CLEAN'] === '42m');
await ev(`(() => { HIST.deleteAt(history.length - 1); HIST.save(); renderPace(); return true; })()`); await sleep(200);
const D2 = await J(`(() => [...document.querySelectorAll('#pacePad .histRow .sc-t')].map(e => e.textContent))()`);
ok('D3 saved rows render the long form off each clean own duration (newest 3hr 16min; a 42min row present; every row in form) | ' + JSON.stringify(D2.slice(0, 4)),
  D2[0] === '3hr 16min' && D2.includes('42min') && D2.every(t => /^\d+hr \d+min$/.test(t) || /^\d+min$/.test(t)));
const D3 = await J(`(() => { const row = document.querySelector('#pacePad .histRow .sc-t'); const gb = document.querySelector('#pacePad .gb-c');
  const day = { row: getComputedStyle(row).color, gb: getComputedStyle(gb).color };
  document.body.classList.add('night');
  const night = { row: getComputedStyle(row).color, gb: getComputedStyle(gb).color };
  document.body.classList.remove('night');
  return { day, night }; })()`);
ok('D4 the row duration wears the group-count blue, day and night, identical to .gb-c | ' + JSON.stringify(D3),
  D3.day.row === 'rgb(44, 74, 210)' && D3.day.row === D3.day.gb && D3.night.row === 'rgb(143, 168, 255)' && D3.night.row === D3.night.gb);

// ---------- K: place-keeping on the return from a saved clean ----------
await ev(`SHEETS.setFull($('pacePanel'), true); true`); await sleep(150);
await ev(`$('pacePad').scrollTop = 140; true`); await sleep(80);
const K0 = await J(`(() => ({ full: $('pacePanel').classList.contains('full'), h: $('pacePanel').style.height, scroll: $('pacePad').scrollTop }))()`);
ok('K0 the staged panel state is real (full detent, scrolled list) | ' + JSON.stringify(K0), K0.full === true && K0.scroll > 0);
await ev(`openClean(history.length - 1); true`);
await poll(`!$('cleanView').classList.contains('hidden')`, 10000);
await ev(`document.querySelector('#pacePanel .cvBack').click(); true`); await sleep(300);
const K1 = await J(`(() => ({ full: $('pacePanel').classList.contains('full'), h: $('pacePanel').style.height,
  scroll: $('pacePad').scrollTop, cvHidden: $('cleanView').classList.contains('hidden'), padShown: $('pacePad').style.display !== 'none' }))()`);
ok('K1 Back returns the Pace panel EXACTLY as left: same detent, same height, same scroll | ' + JSON.stringify({ K0, K1 }),
  K1.cvHidden === true && K1.padShown === true && K1.full === K0.full && K1.h === K0.h && Math.abs(K1.scroll - K0.scroll) <= 2);

// ---------- X: the photo X returns to the clean detail ----------
await ev(`openClean(history.length - 1); true`);
await poll(`!$('cleanView').classList.contains('hidden') && !!document.querySelector('#cleanView .cvRow')`, 10000);
await ev(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive'); row.click(); return true; })()`);
await sleep(300);
await ev(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive'); row.querySelector('.phPic').click(); return true; })()`);
await poll(`!$('photoView').classList.contains('pvOff')`, 10000);
await ev(`(() => { const b = $('pvClose'); const r = b.getBoundingClientRect();
  b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
  b.click(); return true; })()`);
await sleep(300);
const X1 = await J(`(() => { const row = [...document.querySelectorAll('#cleanView .cvRow')].find(r => r.querySelector('.cvNm').textContent === 'Velmar Drive');
  return { off: $('photoView').classList.contains('pvOff'), cv: !$('cleanView').classList.contains('hidden'),
    panelOpen: $('pacePanel').classList.contains('open'), detOpen: row.querySelector('.cvDet').style.display !== 'none' }; })()`);
ok('X1 a REAL pointerdown + click on the X returns to the same clean detail (sheets not closed under the preview) | ' + JSON.stringify(X1),
  X1.off === true && X1.cv === true && X1.panelOpen === true && X1.detOpen === true);

// ---------- P: no press shrink while scrolling a saved clean ----------
const P = await ev(`(() => { const row = document.querySelectorAll('#cleanView .cvRow')[1]; if (!row) return 'norow';
  const r = row.getBoundingClientRect(); const x = r.left + 40, y = r.top + 10;
  row.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
  const pressed = row.classList.contains('pressOn');
  document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y + 40 }));
  const afterScroll = row.classList.contains('pressOn');
  document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  return JSON.stringify({ pressed, afterScroll }); })()`);
const Pj = JSON.parse(P);
ok('P1 a press shows, then a scroll drag past the threshold clears the shrink mid-gesture | ' + P,
  Pj.pressed === true && Pj.afterScroll === false);
const P2 = await ev(`(() => { const row = document.querySelectorAll('#cleanView .cvRow')[1]; const det = row.querySelector('.cvDet');
  const was = det.style.display !== 'none'; const r = row.getBoundingClientRect(); const x = r.left + 40, y = r.top + 10;
  row.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
  const pressed = row.classList.contains('pressOn');
  document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  row.click();
  return JSON.stringify({ pressed, toggled: (det.style.display !== 'none') !== was }); })()`);
const P2j = JSON.parse(P2);
ok('P2 a genuine tap still shows its press and still opens the street | ' + P2, P2j.pressed === true && P2j.toggled === true);
await ev(`backToCleans(); true`); await sleep(200);

// ---------- F: no keyboard ambush in the Streets menu ----------
await ev(`closeSheets(); true`); await sleep(300);
await ev(`SHEETS.open($('sheet'), renderStreets); true`); await sleep(400);
await ev(`(() => { const r = [...document.querySelectorAll('.srow')].find(x => x.querySelector('.nm').textContent === 'Velmar Drive'); r.querySelector('.nwrap').click(); return true; })()`);
await poll(`typeof NOTEEDIT !== 'undefined' && NOTEEDIT.openFor === 'Velmar' && !!document.querySelector('.noteEd textarea')`, 10000);
const F1 = await J(`(() => { const ta = document.querySelector('.noteEd textarea'); return { active: document.activeElement === ta, tag: document.activeElement && document.activeElement.tagName }; })()`);
ok('F1 opening a street opens its editor WITHOUT focusing the note box (no keyboard ambush) | ' + JSON.stringify(F1), F1.active === false);
const taPt = await J(`(() => { const r = document.querySelector('.noteEd textarea').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: taPt.x, y: taPt.y, button: 'left', clickCount: 1 }, S);
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: taPt.x, y: taPt.y, button: 'left', clickCount: 1 }, S);
await sleep(250);
const F2 = await J(`(() => document.activeElement === document.querySelector('.noteEd textarea'))()`);
ok('F2 tapping the note box himself focuses it and editing proceeds', F2 === true);
await ev(`closeSheets(); true`);

finish(R, proc, 'drive255');
