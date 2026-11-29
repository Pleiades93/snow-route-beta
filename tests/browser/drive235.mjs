import { launchDrive, finish } from './harness.mjs';

// drive235: the 15 s map-failed arm - the note's only road
// when the Map constructor itself throws (WebGL nulled).
const { proc, send, S, ev, consoleLog, poll, url } = await launchDrive();
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);

// Null every WebGL context before any app script runs:
// the library loads, the constructor throws.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    if (typeof type === 'string' && type.indexOf('webgl') === 0) return null;
    return orig.call(this, type, ...rest);
  };
})();` }, S);
const t0 = Date.now();
await send('Page.navigate', { url }, S);

const exc = () => consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 220));
try {
  const world = await poll(`typeof window.maplibregl !== 'undefined' && typeof map !== 'undefined' && map === null && typeof glOk !== 'undefined' && glOk === false`, 20000);
  ok('W1 the WebGL-failure world is real: the library loaded, bootMap ran, and no map exists | world ' + world, world === true);
  // The signature is the arm's own: mapNoteArmed set,
  // basemapDead never set.
  const noted = await poll(`(() => { const n = document.getElementById('mapNote'); return !!n && !n.classList.contains('hidden')
    && typeof mapNoteArmed !== 'undefined' && mapNoteArmed === true && typeof basemapDead !== 'undefined' && basemapDead === false; })()`, 35000);
  ok('N1 the map-failed note appears on the 15 s arm alone (mapNoteArmed, never basemapDead) | noted ' + noted + ' at ' + (Date.now() - t0) + 'ms', noted === true);
  ok('N2 the note text explains streets still work', await ev(`/still work/.test(document.querySelector('#mapNote span').textContent)`));
} catch (e) {
  R.fatal = String(e && e.message || e);
}
// The one expected exception, the constructor throw, is
// asserted by name; only unexpected ones ride on.
const all = exc();
const expected = all.filter(t => /webgl/i.test(t));
ok('X1 the boot exception is exactly the WebGL constructor throw | exceptions ' + JSON.stringify(all), all.length >= 1 && expected.length === all.length);
R.exceptions = all.filter(t => !/webgl/i.test(t));
finish(R, proc);
