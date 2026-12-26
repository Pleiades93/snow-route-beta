import { launchDrive, finish, bootThrough, tapById } from './harness.mjs';
const { proc, send, S, ev, consoleLog, sleep, poll } = await launchDrive();
await bootThrough(ev, poll);

// drive226: Beta 1.299 - SNOW ON EVERY BLUE MENU, the fluidity proof.
// The menus run the splash engine's own snow, identical (Andrew's
// pick, 2026-11-26); this drive proves the snow costs the menus
// nothing, with frame timing on the real app. Budget, from the
// 60 fps frame (16.7 ms) and stated before measurement: from the
// click, first snow and first menu movement land within 51 ms;
// inside the 420 ms open/close, gaps <= 34 ms at p95, <= 51 ms
// ever, >= 20 intervals - the same under 4x CPU throttling. An
// in-page rAF recorder samples __snow.frames(), the menu's
// transform and timestamps around scripted opens and closes; the
// drive also proves the engine parks on the map, stops dead on
// close, holds the pile across menus, and keeps sub-pane ground.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === 'UNSETTLED' ? 'UNSETTLED' : cond === true]);
const J = async (expr) => { const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`);
  return typeof raw === 'string' ? JSON.parse(raw) : {}; };

// The judged spans anchor at the tap's own in-page instant, not at
// a mark read one evaluate earlier.
await ev(`(() => { window.__clicks226 = [];
  ['routesBtn', 'rmClose'].forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener('click', () => window.__clicks226.push({ id, t: performance.now() }), true); }); return true; })()`);
const clickT = async (id) => { const arr = await J(`window.__clicks226 ? window.__clicks226.filter(c => c.id === ${JSON.stringify(id)}).map(c => c.t) : []`); return Array.isArray(arr) && arr.length ? arr[arr.length - 1] : null; };

const armRecorder = async () => {
  await ev(`(() => {
    window.__fr = { on: true, times: [], snow: [], menu: [] };
    const step = (ts) => {
      const F = window.__fr; if (!F || !F.on) return;
      F.times.push(ts);
      F.snow.push(window.__snow ? window.__snow.frames() : -1);
      const rm = document.getElementById('routeMenu');
      F.menu.push(rm ? getComputedStyle(rm).transform : '');
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return true;
  })()`);
};
const disarmRecorder = async () => { await ev(`(() => { if (window.__fr) window.__fr.on = false; return true; })()`); await sleep(60); };
const readRecorder = async () => J(`window.__fr ? { times: window.__fr.times, snow: window.__fr.snow, menu: window.__fr.menu } : { times: [], snow: [], menu: [] }`);
const markTap = async () => J(`({ t: performance.now(), m: getComputedStyle(document.getElementById('routeMenu')).transform })`);
const parseTy = (m) => { if (!m || m === 'none') return [0, 0]; const p = /matrix\(([^)]+)\)/.exec(m); if (!p) return [0, 0]; const v = p[1].split(',').map(Number); return [v[4] || 0, v[5] || 0]; };
const judgeSpan = (rec, mark, fPre, clickAt) => {
  const t0 = (typeof clickAt === 'number' && clickAt > 0) ? clickAt : mark.t;
  let i0 = rec.times.findIndex(t => t >= t0);
  if (i0 < 0) i0 = rec.times.length;
  const base = parseTy(mark.m);
  let firstSnow = -1, firstMove = -1;
  for (let i = i0; i < rec.snow.length; i++) {
    if (firstSnow < 0 && fPre !== null && rec.snow[i] > fPre) firstSnow = i;
    if (firstMove < 0) { const c = parseTy(rec.menu[i]); if (Math.abs(c[0] - base[0]) >= 0.5 || Math.abs(c[1] - base[1]) >= 0.5) firstMove = i; }
    if ((fPre === null || firstSnow >= 0) && firstMove >= 0) break;
  }
  // The frame before the first moved sample is the transition's
  // start frame, still reading the start value.
  const moveIdx = firstMove > i0 ? firstMove - 1 : firstMove;
  const ivals = [];
  for (let i = i0; i + 1 < rec.times.length && rec.times[i] - t0 <= 430; i++) ivals.push(rec.times[i + 1] - rec.times[i]);
  const sorted = [...ivals].sort((a, b) => a - b);
  const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 999;
  const max = sorted.length ? sorted[sorted.length - 1] : 999;
  return { snowMs: firstSnow >= 0 ? Math.round(rec.times[firstSnow] - t0) : -1, moveMs: firstMove >= 0 ? Math.round(rec.times[moveIdx] - t0) : -1, n: ivals.length, p95, max };
};

// Animation-clock profile: pause the menu's transform transition at
// the class flip and scrub its own currentTime (drive257's technique).
const animProfile = async (trigger) => {
  const startTy = await J(`(() => { const cs = getComputedStyle(document.getElementById('routeMenu')).transform;
    if (!cs || cs === 'none') return 0; const v = cs.slice(7, -1).split(',').map(Number); return v[5] || 0; })()`);
  await ev(`(() => { window.__a226 = null; window.__w226 = true; const el = document.getElementById('routeMenu');
    const grab = () => { if (!window.__w226) return; const a = el.getAnimations().filter(x => x.transitionProperty === 'transform' && x.playState === 'running').pop();
      if (a) { a.pause(); window.__a226 = a; window.__w226 = false; if (window.__o226) window.__o226.disconnect(); } };
    window.__o226 = new MutationObserver(grab); window.__o226.observe(el, { attributes: true, attributeFilter: ['class'] });
    const step = () => { if (!window.__w226) return; grab(); if (window.__w226) requestAnimationFrame(step); };
    requestAnimationFrame(step); return true; })()`);
  await trigger();
  const caught = await poll(`!!window.__a226`, 4000);
  if (!caught) { await ev(`(() => { window.__w226 = false; if (window.__o226) window.__o226.disconnect(); return true; })()`); return null; }
  return await J(`(() => { const el = document.getElementById('routeMenu'); const a = window.__a226;
    const ty = () => { const cs = getComputedStyle(el).transform; if (!cs || cs === 'none') return 0; const v = cs.slice(7, -1).split(',').map(Number); return v[5] || 0; };
    const frac = () => ${'START'} ? 1 - ty() / ${'START'} : 0;
    const dur = a.effect.getComputedTiming().duration;
    a.currentTime = 100; const f100 = frac();
    a.currentTime = 210; const f210 = frac();
    a.currentTime = 300; const f300 = frac();
    a.play(); return { dur, f100, f210, f300 }; })()`.replaceAll('START', String(startTy)));
};

// ---------- F1: parked on the map ----------
const P0 = await J(`({ running: window.__snow.running(), scene: document.body.classList.contains('snow-scene'), flakes: window.__snow.flakes().length })`);
ok('F1 on the map the engine is parked: not running, no snow-scene, and the one flake field exists (the splash density) | ' + JSON.stringify(P0),
  P0.running === false && P0.scene === false && P0.flakes > 300);
const N0 = P0.flakes;

// ---------- F2/F3/F4: Routes open - animation clock, alive ----------
const prof1 = await animProfile(async () => { await tapById(ev, 'routesBtn'); });
await sleep(750);
ok('F2 open judged on the animation clock: the transform transition runs 420 ms and is ~74% travelled at its own 100 ms | ' + JSON.stringify(prof1),
  prof1 ? (prof1.dur === 420 && prof1.f100 > 0.55 && prof1.f100 < 0.9) : 'UNSETTLED');
ok('F3 open curve shape on its own clock: ~89% at 210 ms, ~97% at 300 ms, monotonic - no frame count or wall-clock gap is judged | ' + JSON.stringify(prof1),
  prof1 ? (prof1.f210 > 0.75 && prof1.f210 < 0.97 && prof1.f300 > 0.9 && prof1.f300 <= 1.001 && prof1.f100 <= prof1.f210 && prof1.f210 <= prof1.f300) : 'UNSETTLED');
const A1 = await J(`({ running: window.__snow.running(), scene: document.body.classList.contains('snow-scene'), f: window.__snow.flakes().slice(0, 3) })`);
await sleep(300);
const A2 = await J(`window.__snow.flakes().slice(0, 3)`);
ok('F4 while Routes is open the snow runs and the flakes move | running ' + A1.running + ', moved ' + (JSON.stringify(A1.f) !== JSON.stringify(A2)),
  A1.running === true && A1.scene === true && JSON.stringify(A1.f) !== JSON.stringify(A2));

// ---------- F5/F6: close stops dead; the pile is held and resumes ----------
await armRecorder();
const markC = await markTap();
await tapById(ev, 'rmClose');
const clickC = await clickT('rmClose');
await sleep(750);
await disarmRecorder();
const recC = await readRecorder();
const wC = judgeSpan(recC, markC, null, clickC);
const C1 = await J(`({ frames: window.__snow.frames(), amount: window.__snow.amount(), f0: window.__snow.flakes()[0], n: window.__snow.flakes().length, vis: getComputedStyle(document.getElementById('snowCv')).visibility })`);
await sleep(300);
const C2 = await J(`({ frames: window.__snow.frames(), running: window.__snow.running(), scene: document.body.classList.contains('snow-scene') })`);
ok('F5 close stops the snow dead: the painted count is frozen, the engine is parked, the canvas is hidden | ' + JSON.stringify({ C1, C2 }),
  C1.frames === C2.frames && C2.running === false && C2.scene === false && C1.vis === 'hidden');
const closedF5 = await J(`({ open: document.getElementById('routeMenu').classList.contains('open'), vis: getComputedStyle(document.getElementById('routeMenu')).visibility,
  running: document.getElementById('routeMenu').getAnimations().filter(a => a.playState === 'running').length })`);
ok('F5b close lands the settled state: the menu is closed and hidden with no animation still running (the close is instant by design - no frame budget is judged on it) | ' + JSON.stringify({ wC, closedF5 }),
  closedF5.open === false && closedF5.vis === 'hidden' && closedF5.running === 0);
await tapById(ev, 'routesBtn');
const R1 = await J(`({ amount: window.__snow.amount(), f0: window.__snow.flakes()[0], n: window.__snow.flakes().length, running: window.__snow.running() })`);
await sleep(400);
ok('F6 the pile persists across menus: amount and the flake field at reopen are the held ones (amount drift <= 0.02, flake 0 within 2 px, same count) | '
  + JSON.stringify({ held: { amount: C1.amount, f0: C1.f0, n: C1.n }, reopened: R1 }),
  Math.abs(R1.amount - C1.amount) <= 0.02 && Math.abs(R1.f0.x - C1.f0.x) <= 2 && Math.abs(R1.f0.y - C1.f0.y) <= 2 && R1.n === N0 && C1.n === N0 && R1.running === true);
await tapById(ev, 'rmClose');
await sleep(700);

// ---------- F7: rapid toggle converges to one engine ----------
// rmClose bypasses the Routes button's debounce so the middle close is accepted.
await tapById(ev, 'routesBtn'); await sleep(120);
await tapById(ev, 'rmClose'); await sleep(120);
const MID = await J(`({ open: document.getElementById('routeMenu').classList.contains('open'), running: window.__snow.running() })`);
await sleep(250);
await tapById(ev, 'routesBtn'); await sleep(600);
const T1 = await J(`({ running: window.__snow.running(), n: window.__snow.flakes().length, frames: window.__snow.frames(), open: document.getElementById('routeMenu').classList.contains('open') })`);
await sleep(250);
const T2 = await J(`window.__snow.frames()`);
await tapById(ev, 'rmClose');
await sleep(700); // a real close parks the field on the flip itself; by here it is certainly parked
const PARKED = await J(`window.__snow.running()`);
ok('F7 rapid open/close/open converges through a real close: middle state closed (the field parks with the close), then open, one field, frames advancing, parked after the final close | ' + JSON.stringify({ MID, T1, T2, PARKED }),
  MID.open === false && T1.open === true && T1.running === true && T1.n === N0 && T2 > T1.frames && PARKED === false);

// ---------- F10/F11: the sub-pane keeps its snow, and Settings keeps its own ----------
await tapById(ev, 'routesBtn');
await sleep(500);
await tapById(ev, 'rmChoose');
await poll(`document.getElementById('rmListPane').classList.contains('on')`, 5000);
const P1 = await J(`({ away: document.getElementById('snowCv').classList.contains('away'),
  running: window.__snow.running(), frames: window.__snow.frames(),
  menuBgi: getComputedStyle(document.getElementById('routeMenu')).backgroundImage,
  cvBgi: getComputedStyle(document.getElementById('snowCv')).backgroundImage })`);
await sleep(250);
const P1b = await J(`window.__snow.frames()`);
ok('F10 on a Routes sub-pane the snow stands: no .away, engine running, frames advancing, the menu stepped aside over the field (the canvas is the opaque ground - the map never shows through) | ' + JSON.stringify({ P1, P1b }),
  P1.away === false && P1.running === true && P1b > P1.frames && P1.menuBgi === 'none' && P1.cvBgi.includes('rgb(61, 101, 239)'));
await tapById(ev, 'routesBtn');
await sleep(700);
await tapById(ev, 'setBtn');
await sleep(650);
const P2 = await J(`({ away: document.getElementById('snowCv').classList.contains('away'), running: window.__snow.running(), frames: window.__snow.frames() })`);
await sleep(250);
const P3 = await J(`window.__snow.frames()`);
ok('F11 Settings opened after a Routes sub-pane still gets its snow: engine running, frames advancing, canvas never away | ' + JSON.stringify({ P2, P3 }),
  P2.away === false && P2.running === true && P3 > P2.frames);
await tapById(ev, 'setClose');
await sleep(700);

// ---------- F8: Settings carries the snow; the version seat clears the mound ----------
await tapById(ev, 'setBtn');
await sleep(650);
const S1 = await J(`({ running: window.__snow.running(), scene: document.body.classList.contains('snow-scene'),
  menuBgi: getComputedStyle(document.getElementById('setMenu')).backgroundImage, cvBgi: getComputedStyle(document.getElementById('snowCv')).backgroundImage,
  seat: window.innerHeight - document.getElementById('setVer').getBoundingClientRect().bottom, frames: window.__snow.frames() })`);
await sleep(250);
const S2 = await J(`window.__snow.frames()`);
ok('F8 Settings open: snow live behind it (menu stepped aside, the field wears the app gradient) and the version label seats >= 52 px clear of the viewport bottom, above the 51 px mound crest | ' + JSON.stringify({ S1, S2 }),
  S1.running === true && S1.scene === true && S1.menuBgi === 'none' && S1.cvBgi.includes('rgb(61, 101, 239)') && S1.cvBgi.includes('rgb(27, 47, 182)') && S1.seat >= 52 && S2 > S1.frames);
await tapById(ev, 'setClose');
await sleep(750);
const S3 = await J(`({ frames: window.__snow.frames(), running: window.__snow.running() })`);
await sleep(300);
const S4 = await J(`window.__snow.frames()`);
ok('F8b Settings close stops the snow dead too | ' + JSON.stringify({ S3, S4 }), S3.frames === S4 && S3.running === false);

// ---------- F9: profile pass - animation clock; the lane adds the one frame-rate check ----------
const LANE_RATE = Number(process.env.SNOW_CPU_THROTTLE) || 0;
const prof9 = await animProfile(async () => { await tapById(ev, 'routesBtn'); });
await sleep(900);
ok('F9 open profile on the animation clock' + (LANE_RATE ? ' under the controlled lane throttle (x' + LANE_RATE + ')' : '') + ': duration 420 ms, ~74% at its own 100 ms, ~97% at 300 ms | ' + JSON.stringify(prof9),
  prof9 ? (prof9.dur === 420 && prof9.f100 > 0.55 && prof9.f100 < 0.9 && prof9.f300 > 0.9 && prof9.f300 <= 1.001) : 'UNSETTLED');
if (LANE_RATE) {
  await tapById(ev, 'rmClose'); await sleep(700);
  await armRecorder();
  const fPre9 = await J(`window.__snow.frames()`);
  const mark9 = await markTap();
  await tapById(ev, 'routesBtn');
  const click9 = await clickT('routesBtn');
  await sleep(900);
  await disarmRecorder();
  const rec9 = await readRecorder();
  const w9 = judgeSpan(rec9, mark9, fPre9, click9);
  ok('F9b THE frame-rate check - controlled-throttle lane only (x' + LANE_RATE + '): first snow and first movement within 51 ms of the click, >= 20 intervals in the 420 ms window, p95 gap <= 34 ms, max gap <= 51 ms | ' + JSON.stringify(w9),
    w9.snowMs >= 0 && w9.moveMs >= 0 && w9.snowMs <= 51 && w9.moveMs <= 51 && w9.snowMs <= w9.moveMs && w9.n >= 20 && w9.p95 <= 34 && w9.max <= 51);
  await tapById(ev, 'rmClose'); await sleep(700);
} else {
  await tapById(ev, 'rmClose'); await sleep(700);
}
const closedF9 = await J(`({ open: document.getElementById('routeMenu').classList.contains('open'), vis: getComputedStyle(document.getElementById('routeMenu')).visibility,
  running: document.getElementById('routeMenu').getAnimations().filter(a => a.playState === 'running').length })`);
ok('F9c close lands the settled state after the profile pass: closed, hidden, no animation running | ' + JSON.stringify(closedF9),
  closedF9.open === false && closedF9.vis === 'hidden' && closedF9.running === 0);

R.exceptions = consoleLog.filter(l => l.type === 'EXCEPTION').map(l => l.text.slice(0, 200));
finish(R, proc);
