import { launchDrive, finish, bootThrough, tapById } from './harness.mjs';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive257: sheets exit on the open's own spec, tap and swipe
// alike; both blue menus open on one shared spec.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));
const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts }, S);
const OPEN = 'cubic-bezier(0.22, 0.9, 0.28, 1)';

ok('S0 app boots with the round surfaces', await poll(`!!(window.map && typeof SHEETS === 'object' && typeof openRouteMenu === 'function')`, 30000));

// ---------- S: both sheets carry one spec, base equals open ----------
const specOf = async (id) => J(`(() => { const cs = getComputedStyle($('${id}'));
  return { dur: cs.transitionDuration, tim: cs.transitionTimingFunction, del: cs.transitionDelay }; })()`);
const legs = (sp) => sp.dur === '0.42s, 0.42s, 0.42s, 0s' && sp.tim === OPEN + ', ' + OPEN + ', ' + OPEN + ', linear';
for (const id of ['sheet', 'pacePanel']) {
  const base = await specOf(id);
  ok('S-' + id + ' the CLOSED (base) transition is the open spec itself: 420ms on the open curve, every leg | ' + JSON.stringify(base),
    legs(base) && base.del === '0s, 0s, 0s, 0.42s');
}
await ev(`SHEETS.open($('sheet'), renderStreets); true`); await sleep(600);
const openSpec = await specOf('sheet');
ok('S-sheet the OPEN transition carries the same motion legs (its visibility leg names no curve, as shipped) | ' + JSON.stringify(openSpec),
  openSpec.dur === '0.42s, 0.42s, 0.42s, 0s' && openSpec.tim === OPEN + ', ' + OPEN + ', ' + OPEN + ', ease' && openSpec.del === '0s, 0s, 0s, 0s');
await ev(`closeSheets(); true`); await sleep(600);

// ---------- O: the two blue menus open on one shared spec ----------
await ev(`openRouteMenu(); true`); await sleep(650);
const rmOpen = await specOf('routeMenu');
await ev(`closeRouteMenu(); true`); await sleep(200);
await ev(`$('setBtn').click(); true`); await sleep(650);
const smOpen = await specOf('setMenu');
await ev(`$('setMenu').classList.remove('open'); true`); await sleep(200);
ok('O1 both menus OPEN on the identical spec: 420ms slide and 300ms fade on the open curve | ' + JSON.stringify({ rmOpen, smOpen }),
  JSON.stringify(rmOpen) === JSON.stringify(smOpen) && rmOpen.dur === '0.42s, 0.3s, 0s' && rmOpen.tim === OPEN + ', ' + OPEN + ', ease' && rmOpen.del === '0s, 0s, 0s');

await ev(`(() => { window.__orec = []; window.__orecOn = false;
  const step = () => { if (!window.__orecOn) return;
    const ty = (id) => { const m = /matrix\\(1, 0, 0, 1, 0, ([-\\d.]+)\\)/.exec(getComputedStyle(document.getElementById(id)).transform); return m ? parseFloat(m[1]) : 0; };
    window.__orec.push({ t: Math.round(performance.now()), rTy: ty('routeMenu'), sTy: ty('setMenu') });
    requestAnimationFrame(step); };
  window.__startOrec = () => { window.__orec = []; window.__orecOn = true; requestAnimationFrame(step); };
  window.__stopOrec = () => { window.__orecOn = false; };
  return true; })()`);
const sampledOpen = async (btn, closeId, key) => {
  await ev(`window.__startOrec(); true`);
  await tapById(ev, btn);
  await sleep(1000);
  await ev(`window.__stopOrec(); true`);
  const rec = await J(`window.__orec`);
  await tapById(ev, closeId); await sleep(500);
  if (!rec.length) return null;
  const base = rec[0][key];
  let firstMove = null;
  for (const s of rec) { if (Math.abs(s[key] - base) >= 0.5) { firstMove = s.t; break; } }
  if (firstMove === null) return null;
  let best = null;
  for (const s of rec) { if (best === null || Math.abs(s.t - (firstMove + 200)) < Math.abs(best.t - (firstMove + 200))) best = s; }
  return best ? 1 - best[key] / base : null;
};
await sampledOpen('routesBtn', 'rmClose', 'rTy'); // cold pass, unjudged
await sampledOpen('setBtn', 'setClose', 'sTy');
const fR = await sampledOpen('routesBtn', 'rmClose', 'rTy');
const fS = await sampledOpen('setBtn', 'setClose', 'sTy');
ok('O2 sampled warm opens: both menus are ~90% travelled at +200ms and within 0.06 of each other (one motion, sampled) | ' + JSON.stringify({ fR, fS }),
  fR !== null && fS !== null && fR >= 0.85 && fS >= 0.85 && Math.abs(fR - fS) <= 0.06);

// ---------- D + R: drag tracking, then the release settles on the spec ----------
const grabPt = async (id) => J(`(() => { const g = $('${id}').querySelector('.grab'); const r = g.getBoundingClientRect();
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
const dragAndSettle = async (id, openExpr) => {
  await ev(openExpr); await sleep(650);
  const pt = await grabPt(id);
  const h0 = await J(`$('${id}').offsetHeight`);
  await touch('touchStart', [{ x: pt.x, y: pt.y, id: 31 }]);
  await sleep(60);
  for (let i = 1; i <= 3; i++) { await touch('touchMove', [{ x: pt.x, y: pt.y + 20 * i, id: 31 }]); await sleep(45); }
  const mid = await J(`(() => { const el = $('${id}'); const cs = getComputedStyle(el);
    return { dragging: el.classList.contains('dragging'), dur: cs.transitionDuration, h: el.offsetHeight }; })()`);
  for (let i = 4; i <= 13; i++) { await touch('touchMove', [{ x: pt.x, y: pt.y + 20 * i, id: 31 }]); await sleep(45); }
  const frozenH = await J(`$('${id}').offsetHeight`);
  await ev(`window.__frozenH = ${frozenH}; true`);
  await ev(`(() => { window.__srec = []; const el = $('${id}'); const t0 = performance.now();
    window.__srecT = setInterval(() => { const cs = getComputedStyle(el); const m = /matrix\\(1, 0, 0, 1, 0, ([-\\d.]+)\\)/.exec(cs.transform);
      window.__srec.push({ t: Math.round(performance.now() - t0), inline: el.style.transform, vis: cs.visibility,
        f: m ? parseFloat(m[1]) / (1.05 * window.__frozenH) : 0, dur: cs.transitionDuration, tim: cs.transitionTimingFunction }); }, 20);
    return true; })()`);
  await touch('touchEnd', []);
  await sleep(950);
  await ev(`clearInterval(window.__srecT); true`);
  const rec = await J(`window.__srec`);
  const endState = await J(`({ open: $('${id}').classList.contains('open'), vis: getComputedStyle($('${id}')).visibility })`);
  return { pt, h0, mid, frozenH, rec, endState };
};
const nearT = (rec, t) => rec.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a, rec[0]);

const st = await dragAndSettle('sheet', `SHEETS.open($('sheet'), renderStreets); true`);
ok('D-sheet DURING a staged drag the sheet tracks the finger: drag state on, NO transition in force, height follows the pointer (~60px of travel) | ' + JSON.stringify({ h0: st.h0, mid: st.mid }),
  st.mid.dragging === true && st.mid.dur === '0s' && Math.abs(st.mid.h - (st.h0 - 60)) <= 9);
const st300 = st.rec.length ? nearT(st.rec, 300) : null;
ok('R-sheet release-to-close settles on the CLASS spec: no script-written transform at any sample, the 420ms open-curve transition in force, still visibly travelling at ~300ms, closed by ~950ms | '
  + JSON.stringify({ st300, end: st.endState, first: st.rec[0] }),
  st.rec.length > 5 && st.rec.every(s => s.inline === '') && !!st300 && st300.vis === 'visible' && st300.f > 0.3 && st300.f < 1.02 &&
  st300.dur.split(',')[0].trim() === '0.42s' && st300.tim.includes('cubic-bezier(0.22, 0.9, 0.28, 1)') &&
  st.endState.open === false && st.endState.vis === 'hidden');

const pc = await dragAndSettle('pacePanel', `openPace(); true`);
ok('D-pace DURING a staged drag the Pace sheet tracks the finger the same way | ' + JSON.stringify({ h0: pc.h0, mid: pc.mid }),
  pc.mid.dragging === true && pc.mid.dur === '0s' && Math.abs(pc.mid.h - (pc.h0 - 60)) <= 9);
const pc300 = pc.rec.length ? nearT(pc.rec, 300) : null;
ok('R-pace release-to-close settles on the CLASS spec: no script-written transform, still visibly travelling at ~300ms, closed by ~950ms | ' + JSON.stringify({ pc300, end: pc.endState }),
  pc.rec.length > 5 && pc.rec.every(s => s.inline === '') && !!pc300 && pc300.vis === 'visible' && pc300.f > 0.3 && pc300.f < 1.02 &&
  pc.endState.open === false && pc.endState.vis === 'hidden');

// ---------- E: an editor-raised sheet keeps its release height ----------
await ev(`SHEETS.open($('sheet'), renderStreets); true`); await sleep(650);
await ev(`NOTEEDIT.openFor = 'Velmar'; renderStreets(); true`); await sleep(800);
const raised = await J(`({ h: $('sheet').offsetHeight, ed: NOTEEDIT.openFor })`);
const ePt = await grabPt('sheet');
await touch('touchStart', [{ x: ePt.x, y: ePt.y, id: 41 }]);
await sleep(60);
const steps = Math.round((raised.h - 190) / 25);
for (let i = 1; i <= steps; i++) { await touch('touchMove', [{ x: ePt.x, y: ePt.y + 25 * i, id: 41 }]); await sleep(40); }
await sleep(280); // hold: the release velocity dies, so the threshold branch takes the close
const eFrozen = await J(`$('sheet').offsetHeight`);
await ev(`(() => { window.__erec = []; const el = $('sheet');
  window.__erecT = setInterval(() => { window.__erec.push({ h: el.offsetHeight, open: el.classList.contains('open') }); }, 20);
  return true; })()`);
await touch('touchEnd', []);
await sleep(950);
await ev(`clearInterval(window.__erecT); true`);
const erec = await J(`window.__erec`);
const eEd = await J(`NOTEEDIT.openFor`);
ok('E an editor-raised sheet dragged below the close threshold exits FROM THE RELEASED HEIGHT (no jump back toward the detent): the editor still collapses and the sheet closes | '
  + JSON.stringify({ raised, eFrozen, first: erec[0], eEd }),
  raised.h > 700 && raised.ed === 'Velmar' && eFrozen < 260 && erec.length > 3 && Math.abs(erec[0].h - eFrozen) <= 14 && eEd === null
  && erec[erec.length - 1].open === false);

finish(R, proc, 'drive257');
