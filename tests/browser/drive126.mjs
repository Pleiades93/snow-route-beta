import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, ev, consoleLog, sleep, poll: poll120, poll } = await launchDrive();
await bootThrough(ev, poll); // Beta 1.76: boots end at the route menu now - click through to a loaded route



// drive118: audit remediation regression suite (spec 2026-10-29). Covers the gaps the older drives do not:
// invalid coverage indexes (F-2), invalid GPS fixes (G-1), coverage suggestion behaviour incl. parallel
// streets (spec GPS), restore write failure + rollback (suite 5), failed rollback verification (suite 6),
// invalid nested history (suite 3), current-format backup round-trip (suite 1), failed history write at
// finish (suite 11), partial multi-key save consistency (suite 12).
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`); return typeof raw === 'string' ? JSON.parse(raw) : {}; };
await sleep(3000);

// drive120 (Stage 2, v1.0 plan): visual-geometry regression for the beta's CURRENT UI shapes.
// Every check measures the FAILURE property directly (overflow, overlap, out-of-bounds) in the
// rendered page at phone size, in both themes - never a proxy like a radius or a class name.
const RECTS = (sel) => `(() => [...document.querySelectorAll('${sel}')].filter(e => e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }))()`;
const overlaps = (a, b) => a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;
const inView = (r) => r.x >= -1 && r.y >= -1 && r.r <= 421 && r.b <= 901;
const noOverlap = (rs) => rs.every((a, i) => rs.every((b, j) => i === j || !overlaps(a, b)));
let A;

ok('F0 app boots with the map active', await poll120(`typeof glOk !== 'undefined' && glOk === true`, 30000));

// Beta 1.27 (Andrew's drive test): (1) the camera must follow whenever location is
// on - not only during a run; (2) rotate + two-finger pitch gestures, as in the
// prototype; (3) night basemap names lifted off the dark roads.
const G = JSON.parse(await ev(`(() => JSON.stringify({ rot: map.dragRotate.isEnabled(), pitch: map.touchPitch.isEnabled(), tzr: map.touchZoomRotate.isEnabled() }))()`));
ok('F1 rotate and pitch gestures are enabled | ' + JSON.stringify(G), G.rot === true && G.pitch === true && G.tzr === true);
await ev(`(() => { map.setPitch(40); return true; })()`); await sleep(300);
const P = await ev(`Math.round(map.getPitch())`);
ok('F1 the map actually tilts (pitch reaches 40) | pitch ' + P, P === 40);
await ev(`(() => { map.setPitch(0); return true; })()`);

// Follow outside a run: watch on, no run started; fixes march east; the camera
// must ease after them so the dot never leaves the screen.
const base = JSON.parse(await ev(`(() => { const part = STRETCH.Velmar.parts[0]; const mid = part[Math.floor(part.length / 2)]; return JSON.stringify({ lat: mid[0], lng: mid[1] }); })()`));
const feed = async (lat, lng) => ev('window.__wpOk({ coords: { latitude: ' + lat + ', longitude: ' + lng + ', accuracy: 10, speed: 3, heading: 90 }, timestamp: Date.now() })');
// Beta 1.48 (audit A01): the old setup wrote watchId directly, so the app's
// real start path - including the 50 ms camera-follow timer startGps
// creates - never ran, and F2 judged a camera lifecycle no user has had
// since the Beta 1.28 camTimer fix. Now a deterministic geolocation mock
// feeds the REAL startGps(false); fixes arrive through the very callback
// startGps registered with the (mocked) watch.
await ev(`(() => { window.__wpOk = null; navigator.geolocation.watchPosition = (ok) => { window.__wpOk = ok; return 4242; }; navigator.geolocation.clearWatch = () => {}; startGps(false); return true; })()`);
const LC = JSON.parse(await ev(`(() => JSON.stringify({ wid: watchId, cam: renderRaf !== 0, run: gpsFromRun, cb: typeof window.__wpOk === 'function' }))()`));
ok('F2b GPS runs through the real startGps lifecycle (watch + render loop live) | ' + JSON.stringify(LC), LC.wid === 4242 && LC.cam === true && LC.run === false && LC.cb === true);
const PMP = JSON.parse(await ev(`(() => JSON.stringify({ raf: renderRaf !== 0, pump: renderPump !== 0 }))()`));
ok('F2f the starvation pump is armed while GPS runs (Beta 1.69, audit N01: the duplicate startRenderLoop had silently disabled it since 1.65) | ' + JSON.stringify(PMP), PMP.raf === true && PMP.pump === true);
await feed(base.lat, base.lng); await sleep(600);                    // first fix (centres once, by design)
await feed(base.lat, base.lng + 0.004); await sleep(500);
await feed(base.lat, base.lng + 0.008); await sleep(500);
await feed(base.lat, base.lng + 0.008);                              // settle the smoothing window on the target
const followed = await poll120(`Math.abs(map.getCenter().lng - ` + (base.lng + 0.008) + `) < 0.0025 && !runStart`, 12000);
const C1 = JSON.parse(await ev(`JSON.stringify(map.getCenter())`));
ok('F2 camera follows with location on and NO run started | centre ' + JSON.stringify(C1) + ' target lng ' + (base.lng + 0.008), followed === true);
// settle is a STATE, not a moment (Beta 1.28): the Kalman estimate converges asymptotically
// and the glide aims a little ahead while velocity bleeds off, so poll for the settled
// state itself - a single read raced the convergence and flaked at 52-58 px.
let DOT = null;
// waits-hardening: an earlier version polled for "inside the
// band within 10s" kept timing out mid-convergence on slow runners and reported a
// dot still ~70px out - the failure was the WAIT, not the position. Settle is now
// detected as STILLNESS (3 consecutive samples <=2px apart, 30s+ ceiling); the band
// itself is judged once, on the settled value, with the original 12% thresholds -
// a dot that settles off-centre still fails, with its true settled numbers.
let prevP = null, stillReads = 0, dotSettled = false;
for (let i = 0; i < 100 && !dotSettled; i++) {
  const P = JSON.parse(await ev(`(() => { const p = projLL(dispPos); return JSON.stringify({ x: p.x, y: p.y }); })()`));
  if (prevP && Math.abs(P.x - prevP.x) <= 2 && Math.abs(P.y - prevP.y) <= 2) { stillReads++; if (stillReads >= 3) dotSettled = true; } else stillReads = 0;
  prevP = P;
  if (!dotSettled) await sleep(300);
}
DOT = JSON.parse(await ev(`(() => { const p = projLL(dispPos); const c = map.getCanvas(); return JSON.stringify({ dx: Math.abs(p.x - c.clientWidth / 2), dy: Math.abs(p.y - c.clientHeight / 2), w: c.clientWidth, h: c.clientHeight }); })()`));
ok('F2 the dot settles kind of in the centre of the screen | dot ' + JSON.stringify(DOT), dotSettled === true && DOT.dx < DOT.w * 0.12 && DOT.dy < DOT.h * 0.12);
// Negative control (audit A01): with following PAUSED - the app's own flag,
// the one a user drag sets - the same machinery must NOT converge. This is
// what proves the F2 band can tell following from not-following.
await ev(`(() => { followPaused = true; return true; })()`);
const C0 = JSON.parse(await ev(`JSON.stringify(map.getCenter())`));
await feed(base.lat, base.lng + 0.016); await sleep(500);
await feed(base.lat, base.lng + 0.016); await sleep(2500);
const C2 = JSON.parse(await ev(`JSON.stringify(map.getCenter())`));
ok('F2c negative control: follow paused, camera does not chase the dot | centre moved lng ' + Math.abs(C2.lng - C0.lng).toFixed(5), Math.abs(C2.lng - C0.lng) < 0.002);
await ev(`(() => { followPaused = false; startGps(true); return true; })()`);
const LC3 = JSON.parse(await ev(`(() => JSON.stringify({ run: gpsFromRun }))()`));
ok('F2e a run-owned start marks the live watch as run GPS', LC3.run === true);
await ev(`(() => { stopGps(); return true; })()`);
const LC2 = JSON.parse(await ev(`(() => JSON.stringify({ wid: watchId, run: gpsFromRun }))()`));
ok('F2d stopGps through the real handler clears the watch and run ownership', LC2.wid === null && LC2.run === false);
const PMP2 = JSON.parse(await ev(`(() => JSON.stringify({ raf: renderRaf, pump: renderPump }))()`));
ok('F2g stopGps clears BOTH the frame loop and the pump | ' + JSON.stringify(PMP2), PMP2.raf === 0 && PMP2.pump === 0);
// F2h (retro-fixes round, 2026-11-14): the fold-in link between drive141's
// F08 (stopCompass detaches, tested by calling it directly) and F2g above
// (stopGps clears the loops): stopGps ITSELF detaches the compass
// listeners. Proven behaviourally, not by flag: a synthetic orientation
// event moves facingDeg while the compass is live (the control), and the
// identical event after stopGps must not move it - a listener stopGps
// forgot to remove would land it. lastCourseAt is zeroed before each
// dispatch so the handler's course-freshness guard cannot swallow the
// control event and fake either half of the proof.
await ev(`(() => { try { DeviceOrientationEvent.requestPermission = undefined; } catch (e) {} startCompass(); return true; })()`); await sleep(100);
const cLive = JSON.parse(await ev(`(() => { facingDeg = null; lastCourseAt = 0; window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { alpha: 90, absolute: true })); return JSON.stringify({ on: compassOn, facing: facingDeg }); })()`));
await ev(`(() => { stopGps(); return true; })()`); await sleep(100);
const cDead = JSON.parse(await ev(`(() => { facingDeg = null; lastCourseAt = 0; window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { alpha: 180, absolute: true })); return JSON.stringify({ on: compassOn, facing: facingDeg }); })()`));
ok('F2h stopGps detaches the compass listeners: a live event lands before, an identical event after stopGps does not | ' + JSON.stringify({ cLive, cDead }), cLive.on === true && cLive.facing === 270 && cDead.on === false && cDead.facing === null);

// Basemap label unification (the GLP.init restack pass): every basemap
// text layer wears the one font and its kind's size curve.
const SIZE126 = {
  road: ['interpolate', ['linear'], ['zoom'], 12, 10, 15, 13, 18, 15],
  place: ['interpolate', ['linear'], ['zoom'], 8, 12, 12, 14, 16, 16],
  water: ['interpolate', ['linear'], ['zoom'], 10, 11, 15, 13],
  other: ['interpolate', ['linear'], ['zoom'], 15, 10, 18, 12]
};
const kind126 = (id, sl) => (sl === 'street_labels' || sl === 'streets_polygons_labels' || sl === 'roads' || id.indexOf('roadname') === 0 || id.indexOf('label-street') === 0 || id.indexOf('label-motorway') === 0) ? 'road'
  : (sl === 'place_labels' || sl === 'places' || sl === 'boundary_labels' || id.indexOf('place_') === 0 || id.indexOf('label-place') === 0 || id.indexOf('label-boundary') === 0) ? 'place'
  : (sl.indexOf('water') === 0 || id.indexOf('water') === 0) ? 'water' : 'other';
const LB = JSON.parse(await ev(`(() => { const out = []; for (const L of map.getStyle().layers) {
  if (L.type === 'symbol' && L['source-layer'] && L.layout && L.layout['text-field'])
    out.push({ id: L.id, sl: L['source-layer'], font: map.getLayoutProperty(L.id, 'text-font'), size: map.getLayoutProperty(L.id, 'text-size') }); } return JSON.stringify(out); })()`));
ok('F4 every basemap text layer wears the unified font (Noto Sans Regular on this glyphs host) | layers ' + LB.length + ' ' + JSON.stringify(LB.slice(0, 3)),
  LB.length >= 10 && LB.every(l => JSON.stringify(l.font) === JSON.stringify(['Noto Sans Regular'])));
ok('F5 every basemap text layer wears its kind\'s unified size curve (road/place/water/other) | ' + JSON.stringify(LB.map(l => [l.id, kind126(l.id, l.sl)])),
  LB.length >= 10 && LB.every(l => JSON.stringify(l.size) === JSON.stringify(SIZE126[kind126(l.id, l.sl)])));
// The place relax: no shipped style carries the gate, so the
// drive lends places_subplace the gated hamlet form first.
const F6 = JSON.parse(await ev(`(() => {
  const id = 'places_subplace';
  const gate = f => { let g = null; const walk = x => { if (Array.isArray(x)) { if (x[0] === '>=' && Array.isArray(x[1]) && x[1][0] === 'zoom') g = x[2]; x.forEach(walk); } }; walk(f); return g; };
  const before = map.getFilter(id);
  map.setFilter(id, ['all', ['==', ['get', 'kind'], 'hamlet'], ['>=', ['zoom'], 12]]);
  glUnifyLabels({ m: map, stack: null, routeData: null });
  const gateAfter = gate(map.getFilter(id));
  map.setFilter(id, before);
  glUnifyLabels({ m: map, stack: null, routeData: null });
  return JSON.stringify({ gateAfter, restored: JSON.stringify(map.getFilter(id)) === JSON.stringify(before) });
})()`));
ok('F6 a zoom gate buried in a place layer\'s filter relaxes to 9 under the unify pass (and the stock filter is restored after) | ' + JSON.stringify(F6),
  F6.gateAfter === 9 && F6.restored === true);

// Night labels: reload into night mode and read the basemap text paint back.
await ev(`(() => { localStorage.setItem('snowroute.v2.night', '1'); localStorage.setItem('snowroute.v2.nightExp', '4102444800000'); location.reload(); return true; })()`); // Beta 1.77: a stored override carries its sun-boundary expiry with it
await sleep(3000);
await bootThrough(ev, poll, { pinTheme: false }); // Beta 1.76: the reload returns to the route menu - pick 5W so the engine init applies the night name treatment; Beta 1.77: keep the seeded night override (no day pin)
ok('F3 night boot with the map active', await poll120(`typeof glOk !== 'undefined' && glOk === true && document.body.classList.contains('night')`, 30000));
const NL = JSON.parse(await ev(`(() => { const out = []; for (const L of map.getStyle().layers) { if (L.type === 'symbol' && L['source-layer'] && L.layout && L.layout['text-field']) out.push({ id: L.id, col: map.getPaintProperty(L.id, 'text-color'), hw: map.getPaintProperty(L.id, 'text-halo-width') }); } return JSON.stringify(out); })()`));
ok('F3 every basemap name layer wears the readable night treatment | layers ' + NL.length + ' ' + JSON.stringify(NL.slice(0, 3)),
  NL.length >= 4 && NL.every(l => l.col === '#ccd6df' && l.hw === 1.3));

// F4 (Beta 1.92, deep audit F01): a stored override whose expiry is missing
// or corrupt must still BOOT - the boundary is recomputed, the override kept.
await ev(`(() => { localStorage.setItem('snowroute.v2.night', '1'); localStorage.removeItem('snowroute.v2.nightExp'); location.reload(); return true; })()`);
await sleep(2500);
await bootThrough(ev, poll, { pinTheme: false });
ok('F4a boot survives an override with NO expiry stored', await ev(`(function(){ try { return typeof paceInfo === 'function' && themeOverride === true && isFinite(themeOverrideUntil) && themeOverrideUntil > Date.now(); } catch (e) { return false; } })()`));
await ev(`(() => { localStorage.setItem('snowroute.v2.night', '1'); localStorage.setItem('snowroute.v2.nightExp', 'abc'); location.reload(); return true; })()`);
await sleep(2500);
await bootThrough(ev, poll, { pinTheme: false });
ok('F4b boot survives a CORRUPT expiry the same way', await ev(`(function(){ try { return themeOverride === true && isFinite(themeOverrideUntil) && themeOverrideUntil > Date.now(); } catch (e) { return false; } })()`));
await ev(`(() => { clearThemeOverride(); return true; })()`);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 200));
finish(R, proc);

