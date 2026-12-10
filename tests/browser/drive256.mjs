import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive256: one gated press painter, instant menu closes, the sheet close curve, the enlarged sheet grab zone.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));
const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts }, S);
const centre = async (expr) => J(`(() => { const el = (${expr}); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect();
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
const settlePoint = async (expr) => { // wait for stable touch coordinates, on screen
  let prev = null;
  for (let i = 0; i < 40; i++) {
    const p = await centre(expr);
    if (p && prev && Math.abs(p.x - prev.x) <= 1 && Math.abs(p.y - prev.y) <= 1 && p.y > 40 && p.y < 860) return p;
    prev = p; await sleep(120);
  }
  return prev;
};

ok('S0 app boots with the round surfaces', await poll(`!!(window.map && typeof SHEETS === 'object' && typeof openRouteMenu === 'function' && typeof statsLine === 'function')`, 30000));

// ---------- M: the blue menus close instantly; the open is untouched ----------
const specOf = async (id) => J(`(() => { const cs = getComputedStyle($('${id}'));
  return { prop: cs.transitionProperty, dur: cs.transitionDuration, tim: cs.transitionTimingFunction, del: cs.transitionDelay }; })()`);
const OPEN = 'cubic-bezier(0.22, 0.9, 0.28, 1)';
const CLOSE = 'cubic-bezier(0.42, 0, 0.58, 1)';
const sampleClose = async (menuId, closeExpr) => {
  await ev(`(() => { window.__rec = []; const el = $('${menuId}'); const t0 = performance.now();
    window.__recT = setInterval(() => { const m = /matrix\\(1, 0, 0, 1, 0, ([-\\d.]+)\\)/.exec(getComputedStyle(el).transform);
      window.__rec.push({ t: Math.round(performance.now() - t0), op: parseFloat(getComputedStyle(el).opacity), ty: m ? parseFloat(m[1]) : 0,
        vis: getComputedStyle(el).visibility, snow: document.body.classList.contains('snow-scene') }); }, 16);
    return true; })()`);
  await ev(closeExpr);
  await sleep(950);
  await ev(`clearInterval(window.__recT); true`);
  return J(`window.__rec`);
};
const firstChanged = (rec) => rec.find(s => s.op < 0.99 || s.ty > 2) || null;

await ev(`openRouteMenu(); true`); await sleep(700);
ok('M-open Routes open: the snow field is live over the menu', await ev(`document.body.classList.contains('snow-scene') && $('routeMenu').classList.contains('open')`));
const recR = await sampleClose('routeMenu', `closeRouteMenu(); true`);
const jR = firstChanged(recR);
ok('M-close Routes: the close is INSTANT - the first changed sample is already final (opacity 0, hidden), no sample sits mid-fade, and the snow is gone in that same sample | ' + JSON.stringify({ jR, n: recR.length }),
  !!jR && jR.op === 0 && jR.vis === 'hidden' && jR.snow === false && recR.every(s => !(s.op > 0.02 && s.op < 0.98)));
await ev(`$('setBtn').click(); true`); await sleep(700);
ok('M-open Settings open: the snow field is live over the menu', await ev(`document.body.classList.contains('snow-scene') && $('setMenu').classList.contains('open')`));
const recS = await sampleClose('setMenu', `$('setClose').click(); true`);
const jS = firstChanged(recS);
ok('M-close Settings: the close is INSTANT, the same contract as Routes | ' + JSON.stringify({ jS, n: recS.length }),
  !!jS && jS.op === 0 && jS.vis === 'hidden' && jS.snow === false && recS.every(s => !(s.op > 0.02 && s.op < 0.98)));

for (const id of ['routeMenu', 'setMenu']) { // inspect the settled post-boot state
  const sp = await specOf(id);
  ok('M-' + id + ' the closed (base) state carries NO transition at all: the close cannot animate | ' + JSON.stringify(sp),
    sp.prop === 'none' && sp.dur === '0s');
}
await ev(`openRouteMenu(); true`); await sleep(120);
const rmOpenSpec = await specOf('routeMenu');
await ev(`closeRouteMenu(); true`);
await ev(`$('setBtn').click(); true`); await sleep(120);
const smOpenSpec = await specOf('setMenu');
await ev(`$('setMenu').classList.remove('open'); true`);
const openSpecOk = (sp) => sp.dur === '0.42s, 0.3s, 0s' && sp.tim === OPEN + ', ' + OPEN + ', ease' && sp.del === '0s, 0s, 0s';
ok('M-open-spec both menus OPEN exactly as before: 420ms slide and 300ms fade on the open curve, no delays | ' + JSON.stringify({ rmOpenSpec, smOpenSpec }),
  openSpecOk(rmOpenSpec) && openSpecOk(smOpenSpec));

// ---------- G: the grab zone reaches the display line ----------
await ev(`SHEETS.open($('sheet'), renderStreets); true`); await sleep(600);
const stPt = await settlePoint(`$('stRoute')`);
ok('G0 the Streets display line is on screen for the drag staging | ' + JSON.stringify(stPt), !!stPt && stPt.y > 0 && stPt.y < 900);
const gH0 = await J(`$('sheet').offsetHeight`);
await touch('touchStart', [{ x: stPt.x, y: stPt.y, id: 7 }]);
for (let i = 1; i <= 5; i++) { await touch('touchMove', [{ x: stPt.x, y: stPt.y - 14 * i, id: 7 }]); await sleep(35); }
const gH1 = await J(`$('sheet').offsetHeight`);
ok('G1 a drag starting on the Streets display line MOVES the sheet (it follows the finger up) | ' + JSON.stringify({ gH0, gH1 }), gH1 > gH0 + 25);
await touch('touchEnd', []); await sleep(800);
const stPt2 = await settlePoint(`$('stRoute')`); // re-read after the settle: the tap must land on the line as it now sits
const gTapH = await J(`$('sheet').offsetHeight`);
await touch('touchStart', [{ x: stPt2.x, y: stPt2.y, id: 8 }]); await sleep(90);
await touch('touchEnd', []); await sleep(300);
const gTap = await J(`({ h: $('sheet').offsetHeight, open: $('sheet').classList.contains('open'), drag: $('sheet').classList.contains('dragging') })`);
ok('G2 a TAP on the display line changes nothing: sheet open, same height, no drag state | ' + JSON.stringify({ gTapH, gTap }),
  gTap.open === true && gTap.drag === false && Math.abs(gTap.h - gTapH) <= 3);
const fPt = await centre(`[...document.querySelectorAll('#filters button')].find(b => b.dataset.f === 'secondaries')`);
await touch('touchStart', [{ x: fPt.x, y: fPt.y, id: 9 }]); await sleep(90);
await touch('touchEnd', []);
ok('G3 the filters still take their taps (the button exclusion is intact): the tap switches the group', await poll(`listFilter === 'secondaries'`, 5000));
await ev(`closeSheets(); true`); await sleep(600);

await ev(`openPace(); true`); await sleep(600);
const pcPt = await settlePoint(`$('paceHead')`);
const pH0 = await J(`$('pacePanel').offsetHeight`);
await touch('touchStart', [{ x: pcPt.x, y: pcPt.y, id: 10 }]);
for (let i = 1; i <= 5; i++) { await touch('touchMove', [{ x: pcPt.x, y: pcPt.y - 14 * i, id: 10 }]); await sleep(35); }
const pH1 = await J(`$('pacePanel').offsetHeight`);
ok('G4 a drag starting on the Pace display line MOVES the Pace sheet | ' + JSON.stringify({ pH0, pH1 }), pH1 > pH0 + 25);
await touch('touchEnd', []); await sleep(800);
const pcPt2 = await settlePoint(`$('paceHead')`); // re-read after the settle, as with the Streets tap
const pTapH = await J(`$('pacePanel').offsetHeight`);
await touch('touchStart', [{ x: pcPt2.x, y: pcPt2.y, id: 11 }]); await sleep(90);
await touch('touchEnd', []); await sleep(300);
const pTap = await J(`({ h: $('pacePanel').offsetHeight, open: $('pacePanel').classList.contains('open'), drag: $('pacePanel').classList.contains('dragging') })`);
ok('G5 a TAP on the Pace display line changes nothing | ' + JSON.stringify({ pTapH, pTap }),
  pTap.open === true && pTap.drag === false && Math.abs(pTap.h - pTapH) <= 3);
await ev(`closeSheets(); true`); await sleep(600);

// ---------- C: the sheet close runs the sheet-close curve ----------
const sheetSpec = await J(`(() => { const cs = getComputedStyle($('sheet'));
  return { dur: cs.transitionDuration, tim: cs.transitionTimingFunction, del: cs.transitionDelay }; })()`);
ok('C1 the sheet base (close) transition runs the SHEET-CLOSE curve: the same 420ms ease-in-out on every leg, visibility at 420ms | ' + JSON.stringify(sheetSpec),
  sheetSpec.dur === '0.42s, 0.42s, 0.42s, 0s' && sheetSpec.tim === CLOSE + ', ' + CLOSE + ', ' + CLOSE + ', linear' && sheetSpec.del === '0s, 0s, 0s, 0.42s');
await ev(`SHEETS.open($('sheet'), renderStreets); true`); await sleep(650);
const cH = await J(`$('sheet').offsetHeight`);
await ev(`(() => { window.__crec = []; const el = $('sheet'); const t0 = performance.now();
  window.__crecT = setInterval(() => { const m = /matrix\\(1, 0, 0, 1, 0, ([-\\d.]+)\\)/.exec(getComputedStyle(el).transform);
    window.__crec.push({ t: Math.round(performance.now() - t0), f: m ? parseFloat(m[1]) / (1.05 * ${cH}) : 0 }); }, 16);
  return true; })()`);
await ev(`SHEETS.close($('sheet')); true`);
await sleep(750);
await ev(`clearInterval(window.__crecT); true`);
const crec = await J(`window.__crec`);
const mid = crec.filter(s => s.t >= 160 && s.t <= 270);
ok('C2 mid-close (~210ms) the sheet has covered roughly half of its exit travel (the sheet-close curve runs even; the flipped curve it replaces was under 15% there, the dart over 85%) | ' + JSON.stringify(mid.slice(0, 3)),
  mid.length > 0 && mid.every(s => s.f > 0.2 && s.f < 0.8));
await sleep(300);

// ---------- P: press paint - one gated painter, proven with real input ----------
const BASE = Date.now() - 20 * 86400000;
await ev(`(() => { const iso = ms => new Date(ms).toISOString();
  const items = {}; STREETNAMES.slice(0, 8).forEach((n, k) => { items[n] = iso(${BASE} + (k + 1) * 600000); });
  history = [{ at: iso(${BASE} + 9 * 600000), startedAt: iso(${BASE}), km: 0, via: {}, sides: { p: {}, t: {} }, items, notes: {} }];
  HIST.save(); return true; })()`);
await ev(`openPace(); true`); await sleep(300);
await ev(`openClean(0); true`);
await poll(`!$('cleanView').classList.contains('hidden') && document.querySelectorAll('#cleanView .cvRow').length >= 4`, 10000);
await sleep(300);

const rowPt = async (i) => centre(`document.querySelectorAll('#cleanView .cvRow')[${i}]`);
// P1: the red anchor of the round - a real press, the gate's own clear, the paint read
const p1pt = await rowPt(2);
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p1pt.x, y: p1pt.y, button: 'left', clickCount: 1 }, S);
await sleep(130);
const p1a = await J(`(() => { const row = document.querySelectorAll('#cleanView .cvRow')[2];
  return { pressOn: row.classList.contains('pressOn'), active: row.matches(':active') }; })()`);
await ev(`document.querySelectorAll('#cleanView .cvRow')[2].classList.remove('pressOn'); true`); // the gate's clear, exactly as at scroll takeover
await sleep(250); // past the 150ms return transition, the finger STILL down: :active outlives the read
const p1b = await J(`(() => { const row = document.querySelectorAll('#cleanView .cvRow')[2];
  return { tf: getComputedStyle(row).transform, active: row.matches(':active') }; })()`);
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p1pt.x, y: p1pt.y, button: 'left', clickCount: 1 }, S);
await sleep(250);
ok('P1 with the press REALLY engaged (:active true, class on) and the gate clear applied mid-press, NO paint remains: the computed transform is none - there is no second painter | ' + JSON.stringify({ p1a, p1b }),
  p1a.pressOn === true && p1a.active === true && p1b.active === true && p1b.tf === 'none');
// P2: a staged touch scroll paints nothing, mid-gesture, and opens nothing
const p2pt = await rowPt(3);
await touch('touchStart', [{ x: p2pt.x, y: p2pt.y, id: 21 }]);
await sleep(60);
for (let i = 1; i <= 5; i++) { await touch('touchMove', [{ x: p2pt.x, y: p2pt.y - 14 * i, id: 21 }]); await sleep(35); }
await sleep(300); // the finger still down: any press paint would be showing now
const p2 = await J(`(() => { const row = document.querySelectorAll('#cleanView .cvRow')[3];
  return { pressOn: row.classList.contains('pressOn'), tf: getComputedStyle(row).transform, det: row.querySelector('.cvDet').style.display !== 'none' }; })()`);
await touch('touchEnd', []); await sleep(400); // the row's click fires on release: the no-open read belongs after it
const p2c = await J(`document.querySelectorAll('#cleanView .cvRow')[3].querySelector('.cvDet').style.display !== 'none'`);
ok('P2 DURING a staged touch scroll the row shows NO press paint (class off, computed transform none) and the street does not open | ' + JSON.stringify({ p2, p2c }),
  p2.pressOn === false && p2.tf === 'none' && p2.det === false && p2c === false);
// P3: a genuine tap still paints and opens
const p3pt = await rowPt(4);
await touch('touchStart', [{ x: p3pt.x, y: p3pt.y, id: 22 }]);
await sleep(140);
const p3a = await J(`(() => { const row = document.querySelectorAll('#cleanView .cvRow')[4];
  const m = /matrix\\(([-\\d.]+),/.exec(getComputedStyle(row).transform); return { pressOn: row.classList.contains('pressOn'), scale: m ? parseFloat(m[1]) : 1 }; })()`);
await touch('touchEnd', []); await sleep(200);
const p3b = await J(`(() => { const row = document.querySelectorAll('#cleanView .cvRow')[4];
  return row.querySelector('.cvDet').style.display !== 'none'; })()`);
ok('P3 a genuine tap PAINTS its press during the touch (class on, shrink applied) and opens the street on release | ' + JSON.stringify({ p3a, p3b }),
  p3a.pressOn === true && p3a.scale <= 0.985 && p3b === true);

finish(R, proc, 'drive256');
