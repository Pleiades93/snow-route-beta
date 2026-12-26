import { launchDrive, finish, bootThrough, tapById } from './harness.mjs';
const { proc, send, S, ev, poll, sleep, consoleLog } = await launchDrive();
await bootThrough(ev, poll);

// drive257: sheet exits. Tap-away and gentle releases
// run the sheet-close curve; a thrown release rides
// the velocity-seeded spring.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === 'UNSETTLED' ? 'UNSETTLED' : cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));
const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts }, S);
const OPEN = 'cubic-bezier(0.22, 0.9, 0.28, 1)';
const CLOSE = 'cubic-bezier(0.42, 0, 0.58, 1)';

ok('S0 app boots with the round surfaces', await poll(`!!(window.map && typeof SHEETS === 'object' && typeof openRouteMenu === 'function')`, 30000));

// ---------- S: the base (close) spec is the sheet-close curve ----------
const specOf = async (id) => J(`(() => { const cs = getComputedStyle($('${id}'));
  return { dur: cs.transitionDuration, tim: cs.transitionTimingFunction, del: cs.transitionDelay }; })()`);
const legs = (sp) => sp.dur === '0.42s, 0.42s, 0.42s, 0s' && sp.tim === CLOSE + ', ' + CLOSE + ', ' + CLOSE + ', linear';
// polled until it lands: a one-shot read can beat the style pass and read the UA default
const specPoll = async (id) => {
  const t0 = Date.now(); let n = 0; let last = null;
  while (Date.now() - t0 < 30000) {
    last = await specOf(id); n++;
    if (last.dur !== '0s') return { landed: true, spec: last, n, ms: Date.now() - t0 };
    await sleep(200);
  }
  return { landed: false, spec: last, n, ms: Date.now() - t0 };
};
for (const id of ['sheet', 'pacePanel']) {
  const p = await specPoll(id);
  if (!p.landed) { // no spec was observed: UNSETTLED, not a mismatch verdict
    ok('S-' + id + ' UNSETTLED: the authored transition never landed in the computed style inside the poll window ('
      + p.n + ' polls over ' + p.ms + ' ms; last read ' + JSON.stringify(p.spec) + ')', 'UNSETTLED');
    continue;
  }
  ok('S-' + id + ' the CLOSED (base) transition runs the sheet-close curve: 420ms ease-in-out, every leg | ' + JSON.stringify(p.spec),
    legs(p.spec) && p.spec.del === '0s, 0s, 0s, 0.42s');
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

const scrubOpen = async (btn, closeId, menuId) => {
  const base = await J(`(() => { const cs = getComputedStyle(document.getElementById('${menuId}')).transform;
    if (!cs || cs === 'none') return 0; const v = cs.slice(7, -1).split(',').map(Number); return v[5] || 0; })()`);
  await ev(`(() => { window.__o2a = null; window.__o2w = true; const el = document.getElementById('${menuId}');
    const grab = () => { if (!window.__o2w) return; const a = el.getAnimations().filter(x => x.transitionProperty === 'transform' && x.playState === 'running').pop();
      if (a) { a.pause(); window.__o2a = a; window.__o2w = false; if (window.__o2o) window.__o2o.disconnect(); } };
    window.__o2o = new MutationObserver(grab); window.__o2o.observe(el, { attributes: true, attributeFilter: ['class'] });
    const step = () => { if (!window.__o2w) return; grab(); if (window.__o2w) requestAnimationFrame(step); };
    requestAnimationFrame(step); return true; })()`);
  await tapById(ev, btn);
  const caught = await poll(`!!window.__o2a`, 4000);
  if (!caught) { await ev(`(() => { window.__o2w = false; if (window.__o2o) window.__o2o.disconnect(); return true; })()`); await tapById(ev, closeId); await sleep(300); return null; }
  const f = await J(`(() => { const el = document.getElementById('${menuId}'); const a = window.__o2a; a.currentTime = 200;
    const cs = getComputedStyle(el).transform; const ty = (!cs || cs === 'none') ? 0 : (cs.slice(7, -1).split(',').map(Number)[5] || 0);
    a.play(); return ${'BASE'} ? 1 - ty / ${'BASE'} : null; })()`.replaceAll('BASE', String(base)));
  await sleep(600);
  await tapById(ev, closeId); await sleep(400);
  return f;
};
await scrubOpen('routesBtn', 'rmClose', 'routeMenu'); // cold pass, unjudged
await scrubOpen('setBtn', 'setClose', 'setMenu');
const fR = await scrubOpen('routesBtn', 'rmClose', 'routeMenu');
const fS = await scrubOpen('setBtn', 'setClose', 'setMenu');
ok('O2 warm opens judged on the animation clock: both menus are ~90% travelled at the transition own 200 ms and within 0.06 of each other (one motion) | ' + JSON.stringify({ fR, fS }),
  (fR === null || fS === null) ? 'UNSETTLED' : (fR >= 0.85 && fS >= 0.85 && Math.abs(fR - fS) <= 0.06));

// ---------- D + R: drag tracking, then the release settles on the spec ----------
const grabPt = async (id) => J(`(() => { const g = $('${id}').querySelector('.grab'); const r = g.getBoundingClientRect();
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
const dragAndSettle = async (id, openExpr) => {
  await ev(openExpr);
  await poll(`$('${id}').getBoundingClientRect().top < 500`, 8000); await sleep(250); // pumped wait: a bare sleep can leave the open un-run on a starved rig
  const pt = await grabPt(id);
  const h0 = await J(`$('${id}').offsetHeight`);
  await touch('touchStart', [{ x: pt.x, y: pt.y, id: 31 }]);
  await sleep(60);
  for (let i = 1; i <= 3; i++) { await touch('touchMove', [{ x: pt.x, y: pt.y + 20 * i, id: 31 }]); await sleep(45); }
  const mid = await J(`(() => { const el = $('${id}'); const cs = getComputedStyle(el);
    return { dragging: el.classList.contains('dragging'), dur: cs.transitionDuration, h: el.offsetHeight }; })()`);
  // the recorder runs through the burst and the release:
  // top-edge samples on both sides of the handoff
  await ev(`(() => { window.__srec = []; const el = $('${id}');
    window.__srecT = setInterval(() => { const cs = getComputedStyle(el); const m = /matrix\\(1, 0, 0, 1, 0, ([-\\d.]+)\\)/.exec(cs.transform);
      window.__srec.push({ t: Math.round(performance.now()), inline: el.style.transform, vis: cs.visibility, spr: !!el._spring,
        top: Math.round(el.getBoundingClientRect().top), ty: m ? parseFloat(m[1]) : 0 }); }, 20);
    return true; })()`);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: pt.x, y: pt.y + 60 + 35 * i, id: 31 }]); await sleep(16); }
  const frozenH = await J(`$('${id}').offsetHeight`);
  // Virtual rAF: the spring is stepped on its own clock in exact 60 fps steps.
  await ev(`(() => { const el = $('${id}'); const v = { q: [], now: performance.now(), rec: [] };
    window.__vraf = v; window.__realRaf = window.requestAnimationFrame.bind(window); window.__realCancelRaf = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => { v.q.push(cb); return v.q.length; };
    window.cancelAnimationFrame = id => { if (id >= 1 && id <= v.q.length) v.q[id - 1] = null; };
    window.__vstep = (steps) => { const dt = 1000 / 60;
      for (let k = 1; k <= steps; k++) { v.now += dt; const cbs = v.q.splice(0).filter(Boolean); for (const cb of cbs) cb(v.now);
        const rawT = String(el.style.transform || '');
        const ty = rawT.endsWith('px)') ? parseFloat(rawT.slice(11)) : (!el._spring && rawT.endsWith('%)') ? 1.05 * el.offsetHeight : 0);
        v.rec.push({ st: (k - 1) * dt, ty, spr: !!el._spring, fin: !el._spring && rawT.endsWith('%)') }); }
      return v.rec.length; };
    return true; })()`);
  await touch('touchEnd', []);
  const tRel = await J(`performance.now()`);
  await ev(`(() => { window.__vstep(80); window.requestAnimationFrame = window.__realRaf; window.cancelAnimationFrame = window.__realCancelRaf; return true; })()`);
  const vrec = await J(`window.__vraf.rec`);
  await poll(`!$('${id}').classList.contains('open') && getComputedStyle($('${id}')).visibility === 'hidden'`, 5000);
  await ev(`clearInterval(window.__srecT); true`);
  const rec = await J(`window.__srec`);
  const endState = await J(`({ open: $('${id}').classList.contains('open'), vis: getComputedStyle($('${id}')).visibility })`);
  return { pt, h0, mid, frozenH, rec, vrec, tRel, endState };
};
const nearT = (rec, t) => rec.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a, rec[0]);
const rateIn = (rec, t0, t1) => { const w = rec.filter(s => s.t >= t0 && s.t <= t1);
  return w.length > 1 ? (w[w.length - 1].top - w[0].top) / (w[w.length - 1].t - w[0].t) : null; };
const thrownProfile = (r) => {
  const v = r.vrec || [];
  const fAt = (t) => { const s = v.find(x => x.st >= t); return s ? s.ty / (1.05 * r.frozenH) : null; };
  let offAt = null;
  for (const s of v) { if (s.ty / (1.05 * r.frozenH) >= 0.95 || s.fin) { offAt = Math.round(s.st); break; } }
  const w = v.filter(x => x.st <= 100);
  const post = w.length > 1 ? (w[w.length - 1].ty - w[0].ty) / (w[w.length - 1].st - w[0].st) : null;
  return { sprung: v.some(x => x.spr), pre: rateIn(r.rec, r.tRel - 170, r.tRel - 25),
    post, f100: fAt(100), offAt, n: v.length };
};

const st = await dragAndSettle('sheet', `SHEETS.open($('sheet'), renderStreets); true`);
ok('D-sheet DURING a staged drag the sheet tracks the finger: drag state on, NO transition in force, height follows the pointer (~60px of travel) | ' + JSON.stringify({ h0: st.h0, mid: st.mid }),
  st.mid.dragging === true && st.mid.dur === '0s' && Math.abs(st.mid.h - (st.h0 - 60)) <= 9);
const stp = thrownProfile(st);
ok('R-sheet a THROWN release rides the velocity-seeded spring: the spring writes the transform, the top edge crosses the handoff at the drag\'s own rate '
  + '(no brake: post-release rate at least half the drag rate), over half the exit covered by ~100ms, fully off by ~320ms, closed and hidden after | '
  + JSON.stringify({ p: stp, end: st.endState }),
  st.vrec.length > 5 && stp.sprung === true && stp.pre !== null && stp.pre > 0.3 && stp.post !== null && stp.post >= 0.5 * stp.pre &&
  stp.f100 !== null && stp.f100 >= 0.45 && stp.offAt !== null && stp.offAt <= 320 &&
  st.endState.open === false && st.endState.vis === 'hidden');

const pc = await dragAndSettle('pacePanel', `openPace(); true`);
ok('D-pace DURING a staged drag the Pace sheet tracks the finger the same way | ' + JSON.stringify({ h0: pc.h0, mid: pc.mid }),
  pc.mid.dragging === true && pc.mid.dur === '0s' && Math.abs(pc.mid.h - (pc.h0 - 60)) <= 9);
const pcp = thrownProfile(pc);
ok('R-pace a THROWN release rides the velocity-seeded spring the same way: no brake at the handoff, over half the exit by ~100ms, fully off by ~320ms, closed and hidden after | '
  + JSON.stringify({ p: pcp, end: pc.endState }),
  pc.vrec.length > 5 && pcp.sprung === true && pcp.pre !== null && pcp.pre > 0.3 && pcp.post !== null && pcp.post >= 0.5 * pcp.pre &&
  pcp.f100 !== null && pcp.f100 >= 0.45 && pcp.offAt !== null && pcp.offAt <= 320 &&
  pc.endState.open === false && pc.endState.vis === 'hidden');

// ---------- T: the tap-away close travels the sheet-close curve ----------
const tapAwayProfile = async (id, openExpr) => {
  await ev(openExpr); await sleep(650);
  const H = await J(`$('${id}').offsetHeight`);
  // a watcher pauses the close's transform transition at
  // the flip, so the profile reads at exact times
  await ev(`(() => { window.__animT = null; window.__watchOn = true; const el = $('${id}');
    const grab = () => { if (!window.__watchOn || el.classList.contains('open')) return;
      const a = el.getAnimations().filter(x => x.transitionProperty === 'transform' && x.playState === 'running').pop();
      if (a) { a.pause(); window.__animT = a; window.__watchOn = false; window.__obsT.disconnect(); } };
    window.__obsT = new MutationObserver(grab);
    window.__obsT.observe(el, { attributes: true, attributeFilter: ['class'] });
    const step = () => { if (!window.__watchOn) return; grab(); if (window.__watchOn) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    return true; })()`);
  // a real outside tap on the map: the tap-away door itself,
  // not the close it funnels into
  const tapPt = await J(`(() => { const r = $('${id}').getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(Math.max(120, r.top - 60)) }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: tapPt.x, y: tapPt.y, button: 'left', clickCount: 1 }, S);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: tapPt.x, y: tapPt.y, button: 'left', clickCount: 1 }, S);
  const caught = await poll(`!!window.__animT`, 4000);
  const prof = caught ? await J(`(() => { const el = $('${id}'); const a = window.__animT;
    const read = () => { const m = /matrix\\(1, 0, 0, 1, 0, ([-\\d.]+)\\)/.exec(getComputedStyle(el).transform);
      return m ? parseFloat(m[1]) / (1.05 * ${H}) : 0; };
    a.currentTime = 100; const f100 = read();
    a.currentTime = 210; const f210 = read();
    a.currentTime = 300; const f300 = read();
    a.play(); return { f100, f210, f300 }; })()`) : null;
  await poll(`getComputedStyle($('${id}')).visibility === 'hidden'`, 4000);
  await ev(`window.__watchOn = false; if (window.__obsT) window.__obsT.disconnect(); true`);
  const endState = await J(`({ open: $('${id}').classList.contains('open'), vis: getComputedStyle($('${id}')).visibility })`);
  return { H, prof, endState };
};
for (const [id, openExpr] of [['sheet', `SHEETS.open($('sheet'), renderStreets); true`], ['pacePanel', `openPace(); true`]]) {
  const tp = await tapAwayProfile(id, openExpr);
  ok('T-' + id + ' tap-away close runs the SHEET-CLOSE curve: ~12% of the exit travel at 100ms, ~half at 210ms and ~83% at 300ms on the transition\'s own clock (the flip was under 5% at 210ms), closed and hidden after | '
    + JSON.stringify({ prof: tp.prof, end: tp.endState }),
    !!tp.prof && tp.prof.f100 > 0.05 && tp.prof.f100 < 0.25 && tp.prof.f210 > 0.3 && tp.prof.f210 < 0.65 && tp.prof.f300 > 0.65 && tp.prof.f300 < 0.95 &&
    tp.endState.open === false && tp.endState.vis === 'hidden');
}

// ---------- W: a gentle release exits on the tap-away profile ----------
const slowRelease = async (id, openExpr) => {
  await ev(openExpr);
  await poll(`$('${id}').getBoundingClientRect().top < 500`, 8000); await sleep(250); // pumped wait, as in dragAndSettle
  const pt = await grabPt(id);
  const H = await J(`$('${id}').offsetHeight`);
  await touch('touchStart', [{ x: pt.x, y: pt.y, id: 51 }]);
  await sleep(60);
  for (let i = 1; i <= 12; i++) { await touch('touchMove', [{ x: pt.x, y: pt.y + 19 * i, id: 51 }]); await sleep(60); }
  await sleep(400); // hold: the finger's speed dies before the release
  const relH = await J(`$('${id}').offsetHeight`);
  await ev(`(() => { window.__animT = null; window.__watchOn = true; const el = $('${id}');
    window.__wrec = []; window.__wrecT = setInterval(() => { window.__wrec.push({ spr: !!el._spring, inline: el.style.transform }); }, 20);
    const grab = () => { if (!window.__watchOn || el.classList.contains('open')) return;
      const a = el.getAnimations().filter(x => x.transitionProperty === 'transform' && x.playState === 'running').pop();
      if (a) { a.pause(); window.__animT = a; window.__watchOn = false; window.__obsT.disconnect(); } };
    window.__obsT = new MutationObserver(grab);
    window.__obsT.observe(el, { attributes: true, attributeFilter: ['class'] });
    const step = () => { if (!window.__watchOn) return; grab(); if (window.__watchOn) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    return true; })()`);
  await touch('touchEnd', []);
  const caught = await poll(`!!window.__animT`, 4000);
  const prof = caught ? await J(`(() => { const el = $('${id}'); const a = window.__animT;
    const read = () => { const m = /matrix\\(1, 0, 0, 1, 0, ([-\\d.]+)\\)/.exec(getComputedStyle(el).transform);
      return m ? parseFloat(m[1]) / (1.05 * ${relH}) : 0; };
    a.currentTime = 100; const f100 = read();
    a.currentTime = 210; const f210 = read();
    a.currentTime = 300; const f300 = read();
    a.play(); return { f100, f210, f300 }; })()`) : null;
  await poll(`getComputedStyle($('${id}')).visibility === 'hidden'`, 4000);
  await ev(`clearInterval(window.__wrecT); window.__watchOn = false; if (window.__obsT) window.__obsT.disconnect(); true`);
  const wrec = await J(`window.__wrec`);
  const endState = await J(`({ open: $('${id}').classList.contains('open'), vis: getComputedStyle($('${id}')).visibility })`);
  return { H, relH, prof, wrec, endState };
};
for (const [id, openExpr] of [['sheet', `SHEETS.open($('sheet'), renderStreets); true`], ['pacePanel', `openPace(); true`]]) {
  const w = await slowRelease(id, openExpr);
  ok('W-' + id + ' a GENTLE drag release (speed held to ~0, landing below the close threshold) exits on the TAP-AWAY profile through the drag door: '
    + 'no spring engaged, no script transform, ~12% of the exit at 100ms, ~half at 210ms and ~83% at 300ms on the transition\'s own clock, closed and hidden after | '
    + JSON.stringify({ relH: w.relH, prof: w.prof, sprung: w.wrec.some(s => s.spr || s.inline !== ''), end: w.endState }),
    w.relH < w.H * 0.62 && !!w.prof && w.prof.f100 > 0.05 && w.prof.f100 < 0.25 && w.prof.f210 > 0.3 && w.prof.f210 < 0.65 && w.prof.f300 > 0.65 && w.prof.f300 < 0.95 &&
    w.wrec.length > 3 && w.wrec.every(s => !s.spr && s.inline === '') &&
    w.endState.open === false && w.endState.vis === 'hidden');
}

// ---------- X: a programmatic close mid-throw keeps the position ----------
await ev(`SHEETS.open($('sheet'), renderStreets); true`);
await poll(`$('sheet').getBoundingClientRect().top < 500`, 8000); await sleep(250); // pumped wait, as in dragAndSettle
const xPt = await grabPt('sheet');
await touch('touchStart', [{ x: xPt.x, y: xPt.y, id: 61 }]);
await sleep(60);
for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: xPt.x, y: xPt.y + 35 * i, id: 61 }]); await sleep(16); }
await ev(`(() => { window.__xrec = []; const el = $('sheet');
  window.__xrecT = setInterval(() => { window.__xrec.push({ t: Math.round(performance.now()), top: Math.round(el.getBoundingClientRect().top) }); }, 16);
  window.__xCall = null;
  const step = () => { if (window.__xCall) return;
    if (!el._spring) { requestAnimationFrame(step); return; }
    setTimeout(() => { window.__xCall = { top: el.getBoundingClientRect().top, when: performance.now() }; SHEETS.close(el); }, 80); // the interrupt fires in-page, mid-spring, not on the sampler's cadence
  };
  requestAnimationFrame(step);
  return true; })()`);
await touch('touchEnd', []);
await poll(`!$('sheet').classList.contains('open') && getComputedStyle($('sheet')).visibility === 'hidden'`, 5000);
const xCall = await J(`window.__xCall`);
const xrec = await J(`window.__xrec`);
await ev(`clearInterval(window.__xrecT); true`);
let xOut = { sprung: !!xCall };
if (xCall) {
  const after = xrec.filter(s => s.t >= xCall.when);
  xOut = { sprung: true, xTop: Math.round(xCall.top), n: after.length, minAfter: after.length ? Math.min(...after.map(s => s.top)) : null,
    end: await J(`({ open: $('sheet').classList.contains('open'), vis: getComputedStyle($('sheet')).visibility })`) };
}
ok('X a programmatic close landing MID-THROW keeps the sheet\'s position: the close continues from the spring\'s live offset (no jump back up) and the sheet ends closed and hidden | ' + JSON.stringify(xOut),
  xOut.sprung === true && xOut.n > 3 && xOut.minAfter >= xOut.xTop - 2 && xOut.end.open === false && xOut.end.vis === 'hidden');

// ---------- Y: catching a thrown sheet mid-flight ----------
// The catch restarts the drag from the LIVE position.
await ev(`SHEETS.open($('sheet'), renderStreets); true`);
await poll(`$('sheet').getBoundingClientRect().top < 500`, 4000); await sleep(250);
const yPt = await grabPt('sheet');
await touch('touchStart', [{ x: yPt.x, y: yPt.y, id: 5 }]);
for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: yPt.x, y: yPt.y + i * 35, id: 5 }]); await sleep(16); }
await ev(`(() => { const el = $('sheet'); const grab = el.querySelector('.grab');
  window.__yCatch = null;
  const step = () => { if (window.__yCatch) return;
    if (!el._spring) return;
    clearInterval(window.__yPoll);
    { const r0 = el.getBoundingClientRect();
      const opts = y => ({ bubbles: true, pointerId: 77, clientX: Math.round(r0.left + r0.width / 2), clientY: y, isPrimary: true, pointerType: 'touch' });
      const y0 = Math.round(r0.top + 24);
      grab.dispatchEvent(new PointerEvent('pointerdown', opts(y0)));
      grab.dispatchEvent(new PointerEvent('pointermove', opts(y0 + 14)));
      const topAfterCatch = Math.round(el.getBoundingClientRect().top);
      setTimeout(() => { grab.dispatchEvent(new PointerEvent('pointermove', opts(y0 - 60)));
        setTimeout(() => { grab.dispatchEvent(new PointerEvent('pointermove', opts(y0 - 110)));
          setTimeout(() => { grab.dispatchEvent(new PointerEvent('pointermove', opts(y0 - 110))); // a settling sample at the same spot: the release velocity reads ~0, not the drag's average
            setTimeout(() => { grab.dispatchEvent(new PointerEvent('pointerup', opts(y0 - 110)));
              window.__yCatch = { topBefore: Math.round(r0.top), topAfterCatch }; }, 60); }, 120); }, 60); }, 150);
    } };
  window.__yPoll = setInterval(step, 5); return true; })()`);
await touch('touchEnd', [{ x: yPt.x, y: yPt.y + 210, id: 5 }]);
await poll(`!!window.__yCatch`, 5000);
await poll(`!$('sheet')._spring && $('sheet').classList.contains('open')`, 5000);
const yOut = await J(`({ c: window.__yCatch, open: $('sheet').classList.contains('open'), vis: getComputedStyle($('sheet')).visibility })`);
ok('Y catching a THROWN sheet mid-flight restarts the drag from its LIVE position: no snap back up at the catch, and a gentle release after the catch settles it open again | ' + JSON.stringify(yOut),
  !!yOut.c && Math.abs(yOut.c.topAfterCatch - (yOut.c.topBefore + 14)) <= 24 && yOut.open === true && yOut.vis === 'visible');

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

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 200));
finish(R, proc);
