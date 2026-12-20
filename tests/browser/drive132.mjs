import { launchDrive, finish, bootThrough, tapById, tapSelector, expectStrict, waitTrue, waitAbsent } from './harness.mjs';
const { proc, send, S, ev, consoleLog, sleep, poll: poll120, poll } = await launchDrive();
await bootThrough(ev, poll); // Beta 1.76: boots end at the route menu now - click through to a loaded route



// drive130: the street-name rule (Andrew, Beta 1.40; revised Beta 1.208): OUR titles
// name the route streets at every zoom - one name per street at its anchor - and the
// basemap never prints a route name (the 1.40 handover to basemap clone layers is
// retired: the clones repeated a name 4-5 times down a close-zoom screen). Day
// basemap road names are restyled dark for readability; our old line-following
// labels are retired; the West link reference line no longer draws. The L4
// rendered-feature check is the one that would have caught the Beta 1.33-era clash, where the exclusion filter was
// silently rejected and basemap names printed on route streets at every zoom.
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);

// SPLASH (Beta 1.42): the cold-start overlay. Reload so the checks catch it from
// the first frame instead of whenever the boot section happens to finish.
await ev(`location.reload(); true`);
let seen = null;
for (let i = 0; i < 40 && !seen; i++) { const v = await ev(`(() => { const sp = document.getElementById('splash'); const bg = document.getElementById('splashBg'); const ti = document.getElementById('splashTitle'); const ic = document.getElementById('splashIcon'); const ir = ic ? ic.getBoundingClientRect() : null; return sp ? JSON.stringify({ bg: bg ? getComputedStyle(bg).backgroundColor : '', bgi: bg ? getComputedStyle(bg).backgroundImage : '', titlePresent: !!ti, iconDx: ir ? Math.round((ir.left + ir.width / 2 - window.innerWidth / 2) * 100) / 100 : 999, iconDy: ir ? Math.round((ir.top + ir.height / 2 - window.innerHeight / 2) * 100) / 100 : 999, iconOp: (() => { let o = 1, n = ic; while (n && n.nodeType === 1) { o *= parseFloat(getComputedStyle(n).opacity); if (n === document.documentElement) break; n = n.parentElement; } return Math.round(o * 1000) / 1000; })(), sb: (document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]') || {}).content || '', tc: (document.querySelector('meta[name="theme-color"]') || {}).content || '' }) : ''; })()`); if (v) seen = JSON.parse(v); else await sleep(100); }
ok('S1 splash is the first thing on screen (splash blue, NO #splashTitle element, the icon NOT yet painted, '
  + 'and the icon box already dead centre - Beta 1.180: the title is removed, so the first frame is blue + snow alone; '
  + 'the outline starts at 1.25s, and the artwork centre is measured '
  + 'against the viewport centre here - offsets ' + (seen ? seen.iconDx : 'n/a') + 'px x, ' + (seen ? seen.iconDy : 'n/a')
  + 'px y, tolerance 1.5px; the theme-color meta already carries the resolved theme, never the retired static splash blue) | '
  + JSON.stringify(seen),
  !!seen && seen.bgi.includes('linear-gradient') && seen.bgi.includes('rgb(61, 101, 239)') && seen.bgi.includes('rgb(27, 47, 182)')
  && seen.titlePresent === false && Math.abs(seen.iconDx) <= 1.5 && Math.abs(seen.iconDy) <= 1.5 && seen.iconOp === 0
  && seen.sb === 'black-translucent' && (seen.tc === '#eceff2' || seen.tc === '#14171d')); // the meta carries the resolved theme from the first frame (startup round); the splash-blue static value is retired
ok('S1b during boot the app chrome is absent from the paint (Beta 1.86: boot is a state of the app, not a lid over it) | tabBar ' + (await ev(`getComputedStyle(document.getElementById('tabBar')).display`)) + ' hud ' + (await ev(`getComputedStyle(document.getElementById('hud')).display`)), (await ev(`getComputedStyle(document.getElementById('tabBar')).display`)) === 'none' && (await ev(`getComputedStyle(document.getElementById('hud')).display`)) === 'none');
ok('S2 splash hands over to the route menu once the app is ready (never traps the user in the brand animation)', await waitTrue(poll, `(function(){ var sp = document.getElementById('splash'); return !!sp && sp.classList.contains('menu'); })()`, 15000));
await tapById(ev, 'rmChoose');
await waitTrue(poll, `!!document.querySelector('#rmRoutes .routeRow')`, 10000); // T4: poll the terminal state the next step needs (the route row rendered)
await tapSelector(ev, '#rmRoutes .routeRow'); // Beta 1.271: a row press only opens the route's dropdown now - the pick is its Load pill
await tapSelector(ev, '#rmRoutes .routeDrop.open .dropLoad');
const gone132 = await waitAbsent(poll, 'splash', 15000);
await sleep(1600);
ok('S3 picking a route removes the splash and it never comes back (removed, not hidden)', gone132 && (await expectStrict(ev, `!document.getElementById('splash')`)));
const before = await ev(`isNight()`);
await tapById(ev, 'nightBtn');
await waitTrue(poll, `isNight() !== ${before}`, 10000); // T4: poll the terminal state S4 asserts (the night state flipped)
ok('S4 the app answers taps normally after the splash | night ' + before + ' -> ' + (await ev(`isNight()`)), (await ev(`isNight()`)) !== before);
const gateGap = await ev(`(window.__bootAt || 0) - (window.__tailAt || 0)`);
ok('S5 the heavy boot starts under the intro, not after it (startup round: the tail fires at bundle evaluation '
  + 'and bootMap follows in the same turn, so the arm-to-tail gap lands under the old 700ms breath floor; '
  + 'a boot that waited for the icon animation end plus its breath, or fell to the 2600ms fallback timer, fails) | gap '
  + gateGap + 'ms', gateGap >= 0 && gateGap < 700);

// Return to startup with motion disabled and observe the actual logo before the menu opens.
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, S);
await ev('location.reload(); true');
const still = await waitTrue(poll, `(() => {
  const icon = document.getElementById('splashIcon');
  const draw = document.getElementById('splashDraw');
  const block = document.getElementById('brandBlock');
  return !!icon && !!draw && !!block && icon.getBoundingClientRect().width === 168 &&
    getComputedStyle(icon).opacity === '1' && getComputedStyle(draw).display === 'none' &&
    getComputedStyle(block).opacity === '1' && block.getAnimations({ subtree: true }).length === 0;
})()`, 4500);
ok('S6 Reduced motion shows a static plow and hands off to the menu',
  still && await waitTrue(poll, `document.getElementById('routeMenu')?.classList.contains('show') === true`, 4500));

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 200));
finish(R, proc);

