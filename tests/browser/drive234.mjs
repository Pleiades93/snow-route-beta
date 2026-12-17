import { launchDrive, finish } from './harness.mjs';

// drive234: the theme lands before first paint - meta and body
// class hold their final values from the first sample.
const { proc, send, S, ev, poll, url } = await launchDrive({});
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);

// Seeded before any app script runs: a continuing session, a
// stored night override, and a sampler recording every tick.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  if (localStorage.getItem('theme234.mode') !== 'B') {
    sessionStorage.setItem('snowroute.session', '1');
    localStorage.setItem('snowroute.v2.night', '1');
    localStorage.setItem('snowroute.v2.nightExp', String(Date.now() + 3600000));
  }
  window.__theme234 = [];
  setInterval(() => {
    if (window.__theme234.length >= 4000) return;
    const tc = document.querySelector('meta[name="theme-color"]');
    const hud = document.getElementById('hud');
    window.__theme234.push([tc ? tc.getAttribute('content') : null,
      document.body ? document.body.classList.contains('night') : null,
      hud ? getComputedStyle(hud).display : null]);
  }, 5);
` }, S);
await send('Page.navigate', { url }, S);

const settled = () => poll("!!window.__bootAt && document.querySelector('#routeMenu')?.classList.contains('show')", 45000);
const samples = async () => JSON.parse(await ev('JSON.stringify(window.__theme234)'));
const distinct = rows => [...new Set(rows.map(r => r[0]))];
const firstBody = rows => rows.find(r => r[1] !== null);

// ---- leg A: continuing session, stored night override ----
ok('Leg A boots to the settled map', await settled());
const a = await samples();
ok('Leg A sampled the boot (over 50 observations)', a.length > 50);
ok('Leg A: the first observed theme-color is already the night value',
  a.length > 0 && a[0][0] === '#14171d');
ok('Leg A: no sample ever shows the static splash blue or the day value',
  distinct(a).length === 1 && distinct(a)[0] === '#14171d');
ok('Leg A: the body carries the night class from its first observation',
  !!firstBody(a) && firstBody(a)[1] === true);
ok('Leg A: the settled state is night (the boot tail confirms, never flips)',
  await ev("document.body.classList.contains('night') && document.querySelector('meta[name=\"theme-color\"]').getAttribute('content') === '#14171d'"));
const firstHud = rows => rows.find(r => r[2] !== null);
ok('Leg A: app chrome is display:none while the boot class holds (the grouped boot rule)',
  !!firstHud(a) && firstHud(a)[2] === 'none');
const nightCss = JSON.parse(await ev(`JSON.stringify({ body: getComputedStyle(document.body).backgroundColor,`
  + ` map: getComputedStyle(document.getElementById('map')).backgroundColor, hud: getComputedStyle(document.getElementById('hud')).display })`));
ok('Leg A: the settled chrome is displayed again after the boot lifts', nightCss.hud !== 'none');
ok('Leg A: the night background paints body and map alike (the grouped night rule)',
  nightCss.body === 'rgb(20, 23, 29)' && nightCss.map === 'rgb(20, 23, 29)');
const swapCss = JSON.parse(await ev(`(() => { const rm = document.getElementById('routeMenu');`
  + ` document.documentElement.classList.add('theme-swap'); const a = getComputedStyle(rm).transitionDuration;`
  + ` document.documentElement.classList.remove('theme-swap'); rm.classList.add('notrans');`
  + ` const b = getComputedStyle(rm).transitionDuration; rm.classList.remove('notrans');`
  + ` return JSON.stringify({ a, b }); })()`));
ok('Leg A: theme-swap and notrans both freeze the menu transition (the grouped freeze rule)',
  swapCss.a === '0s' && swapCss.b === '0s');

// ---- leg B: full open, automatic resolution ----
await ev(`localStorage.setItem('theme234.mode', 'B');
  localStorage.removeItem('snowroute.v2.night');
  localStorage.removeItem('snowroute.v2.nightExp');
  sessionStorage.clear(); true`);
await send('Page.reload', {}, S);
ok('Leg B boots to the settled map', await settled());
const b = await samples();
const finalMeta = await ev("document.querySelector('meta[name=\"theme-color\"]').getAttribute('content')");
ok('Leg B sampled the boot (over 50 observations)', b.length > 50);
ok('Leg B: the first observed theme-color already equals the final one',
  b.length > 0 && b[0][0] === finalMeta && (finalMeta === '#14171d' || finalMeta === '#eceff2'));
ok('Leg B: no sample ever shows the static splash blue',
  distinct(b).length === 1 && distinct(b)[0] === finalMeta);
ok('Leg B: the body class matches the final theme from its first observation',
  !!firstBody(b) && firstBody(b)[1] === (finalMeta === '#14171d'));

finish(R, proc);
