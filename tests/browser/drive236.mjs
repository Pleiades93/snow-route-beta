import { launchDrive, finish } from './harness.mjs';

// drive236: the boot centre - the library held back, a
// route picked first, bootMap's setCenter argument recorded.
const { proc, send, S, ev, consoleLog, poll, url } = await launchDrive();
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);

// Hold the library global behind a gate, and record
// every setCenter argument once it lands.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  let held = null, released = false, patched = false;
  const patch = () => {
    if (patched || !held || !held.Map) return;
    patched = true;
    const orig = held.Map.prototype.setCenter;
    held.Map.prototype.setCenter = function (c) {
      (window.__bootCentres = window.__bootCentres || []).push([c[0], c[1]]);
      return orig.call(this, c);
    };
  };
  Object.defineProperty(window, 'maplibregl', {
    configurable: true,
    get() { if (!released || !held) return undefined; patch(); return held; },
    set(v) { held = v; }
  });
  window.__releaseLib = () => { released = true; };
})();` }, S);
await send('Page.navigate', { url }, S);

try {
  // Pick 5W in the held world: the route loads, its box is
  // computed, and still no map exists.
  const picked = await poll(`typeof loadRoute === 'function'`, 20000)
    && await ev(`loadRoute('5w'); true`)
    && await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && typeof routeBox !== 'undefined' && !!routeBox && typeof map !== 'undefined' && map === null`, 20000);
  ok('W1 the pick lands in the held world: route loaded, box computed, no map yet | picked ' + picked, picked === true);
  await ev(`window.__releaseLib(); true`);
  const recorded = await poll(`!!window.__bootCentres && window.__bootCentres.length >= 1 && typeof map !== 'undefined' && !!map`, 20000);
  const got = recorded ? JSON.parse(await ev(`JSON.stringify({ centres: window.__bootCentres, box: routeBox })`)) : { centres: [], box: null };
  const want = got.box ? [(got.box.w + got.box.e) / 2, (got.box.s + got.box.n) / 2] : null;
  ok('B1 bootMap centres the new map on the picked route\'s own box centre | recorded ' + JSON.stringify(got.centres) + ' want ' + JSON.stringify(want),
    recorded === true && !!want && got.centres.some(c => Math.abs(c[0] - want[0]) < 1e-9 && Math.abs(c[1] - want[1]) < 1e-9));
} catch (e) {
  R.fatal = String(e && e.message || e);
}
R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 220));
finish(R, proc);
