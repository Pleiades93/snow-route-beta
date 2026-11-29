import { launchDrive, bootThrough, finish } from './harness.mjs';

// drive239 - the chrome hold: hidden through the boot window, lifted with no pick, visible after a pick.
const { proc, send, S, ev, poll, url } = await launchDrive({});
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);

// A sampler installed before any app script records the three pieces' computed visibility every 25 ms.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__hold239 = [];
  setInterval(() => {
    if (window.__hold239.length >= 1600) return;
    const g = id => { const el = document.getElementById(id); return el ? getComputedStyle(el).visibility : null; };
    window.__hold239.push([Math.round(performance.now()), g('tabBar'), g('dock'), g('attrChip'),
      document.documentElement.classList.contains('chromeheld'), !!document.getElementById('splash')]);
  }, 25);
` }, S);
await send('Page.navigate', { url }, S);

const samples = async () => JSON.parse(await ev('JSON.stringify(window.__hold239)'));
const rowsOf = ss => ss.filter(r => r[1] !== null && r[2] !== null && r[3] !== null);
const allVis = r => r[1] === 'visible' && r[2] === 'visible' && r[3] === 'visible';
const allHid = r => r[1] === 'hidden' && r[2] === 'hidden' && r[3] === 'hidden';

// ---- leg A: no pick - the hold, then the fallback lift ----
ok('Leg A boots to the picker', await poll("document.querySelector('#routeMenu')?.classList.contains('show')", 45000));
ok('Leg A: the fallback lifts the hold with the splash still up',
  await poll("(window.__hold239 || []).some(r => r[1] === 'visible' && r[5] === true)", 20000));
const a = rowsOf(await samples());
const early = a.filter(r => r[0] < 2400);
ok('Leg A sampled the boot window (over 20 observations)', early.length > 20);
ok('Leg A: all three pieces are hidden through the boot window',
  early.length > 0 && early.every(r => allHid(r) && r[4] === true));
const flip = a.find(r => allVis(r));
ok('Leg A: the first visible sample is at or after 2400 ms, never in the window',
  !!flip && flip[0] >= 2400);
ok('Leg A: the hold class is gone from the flip on',
  !!flip && a.filter(r => r[0] >= flip[0]).every(r => r[4] === false));

// ---- leg B: a pick lifts the hold (the timer releases are dropped, isolating the pick) ----
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  const __st = window.setTimeout.bind(window);
  window.setTimeout = (fn, delay, ...rest) => {
    const src = typeof fn === 'function' ? fn.toString() : '';
    if ((delay === 2600 || delay === 3000) && src.includes('liftChromeHold')) return 0;
    return __st(fn, delay, ...rest);
  };
` }, S);
await send('Page.reload', {}, S);
await bootThrough(ev, poll);
ok('Leg B: all three pieces compute visible after the pick',
  await ev("['tabBar','dock','attrChip'].every(id => getComputedStyle(document.getElementById(id)).visibility === 'visible')"));
ok('Leg B: the hold class is gone after the pick (the timer releases were dropped for this leg)',
  await ev("!document.documentElement.classList.contains('chromeheld')"));

finish(R, proc);
