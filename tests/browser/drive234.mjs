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

// ---- leg A2: the grouped tab, verdict and menu-scroll rules ----
// computed styles on live elements, one pass per theme.
const colourLeg = async night => JSON.parse(await ev(`(() => { const body = document.body; const was = body.classList.contains('night'); body.classList.toggle('night', ${night});
  const gps = document.getElementById('gpsBtn'), home = document.getElementById('homeBtn');
  const host = document.createElement('div');
  host.innerHTML = '<div class="srow"><span class="tm st-done">d</span></div><div class="verd"><span class="vd-g">g</span></div>';
  document.body.appendChild(host);
  const read = (el, cls) => { const keep = el.className; el.classList.add(cls); const c = getComputedStyle(el).color; el.className = keep; return c; };
  const out = { gpsOn: read(gps, 'on'), gpsRec: read(gps, 'rec'), tabOn: read(home, 'on'), tabRec: read(home, 'rec'), tabRed: read(home, 'red'),
    tmDone: getComputedStyle(host.querySelector('.tm')).color, vdG: getComputedStyle(host.querySelector('.vd-g')).color,
    rmOf: getComputedStyle(document.getElementById('routeMenu')).overflowY, smOf: getComputedStyle(document.getElementById('setMenu')).overflowY };
  host.remove(); body.classList.toggle('night', was); return JSON.stringify(out); })()`));
const night234 = await colourLeg(true);
ok('Leg A2: the Locate tab at night reads the grouped night red on its on state', night234.gpsOn === 'rgb(255, 107, 94)');
ok('Leg A2: the Locate tab at night reads the grouped mint on its rec state', night234.gpsRec === 'rgb(6, 214, 160)');
ok('Leg A2: a tab at night reads the grouped blue on its on state', night234.tabOn === 'rgb(44, 74, 210)');
ok('Leg A2: a tab at night reads the grouped red on its rec state', night234.tabRec === 'rgb(255, 107, 94)');
ok('Leg A2: a red tab at night still reads the night base colour (the cascade the grouping preserves)', night234.tabRed === 'rgb(221, 229, 236)');
ok('Leg A2: the done time and the verdict green at night read the one grouped mint', night234.tmDone === 'rgb(159, 211, 174)' && night234.vdG === 'rgb(159, 211, 174)');
ok('Leg A2: both menus read the grouped scroll rule', night234.rmOf === 'auto' && night234.smOf === 'auto');
const day234 = await colourLeg(false);
ok('Leg A2: the Locate tab by day reads the grouped red on its on state', day234.gpsOn === 'rgb(217, 44, 30)');
ok('Leg A2: a tab by day reads the grouped red on its rec state', day234.tabRec === 'rgb(217, 44, 30)');
ok('Leg A2: a tab by day reads the grouped blue on its on state', day234.tabOn === 'rgb(44, 74, 210)');
ok('Leg A2: a red tab by day reads the grouped red', day234.tabRed === 'rgb(255, 107, 94)');
ok('Leg A2: the Locate tab by day reads the grouped mint on its rec state', day234.gpsRec === 'rgb(6, 214, 160)');
ok('Leg A2: the done time and the verdict green by day keep their own green (the control seats)', day234.tmDone === 'rgb(23, 114, 69)' && day234.vdG === 'rgb(23, 114, 69)');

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
