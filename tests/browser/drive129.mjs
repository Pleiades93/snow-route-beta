import { launchDrive, finish, PATTERNS_GITHUB_IO, bootThrough } from './harness.mjs';
const { proc, ev, consoleLog, sleep, poll: poll120, poll } = await launchDrive({ patterns: PATTERNS_GITHUB_IO });
await bootThrough(ev, poll); // Beta 1.76: boots end at the route menu now - click through to a loaded route



// drive129: the facing beam (Beta 1.28 cone; Beta 1.49 gradient fan symbol -
// Andrew's reference image). No beam until a facing is known; the beam's
// rotation follows the facing (compass funnel); while moving, the GPS course
// takes over the funnel; GPS off removes the beam.
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`); return typeof raw === 'string' ? JSON.parse(raw) : {}; };
await sleep(3000);
ok('F0 app boots with the map active', await poll120(`typeof glOk !== 'undefined' && glOk === true`, 30000));

const base = JSON.parse(await ev(`(() => { const part = STRETCH.Velmar.parts[0]; const mid = part[Math.floor(part.length / 2)]; return JSON.stringify({ lat: mid[0], lng: mid[1] }); })()`));
const gpsData = async () => JSON.parse(await ev(`(() => { const d = (map.getSource('gps') || {})._data || { features: [] }; return JSON.stringify(d.features.map(f => f.properties.k)); })()`));
const coneBearing = async () => ev(`(() => { const d = (map.getSource('gps') || {})._data || { features: [] }; const b = d.features.find(f => f.properties.k === 'beam'); return b ? Math.round(b.properties.rot) : -1; })()`); // Beta 1.49: the beam is a symbol whose rotation rides the feature's rot property - read it directly
const bangDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

await ev(`(() => { watchId = 4242; followPaused = false; return true; })()`);
await ev(`acceptFix({ coords: { latitude: ${base.lat}, longitude: ${base.lng}, accuracy: 10, speed: 0, heading: null }, timestamp: Date.now() })`);
// Waits-hardened (Beta 1.49): the GPS layers land on a style restack that can
// still be settling right after boot - poll for the dot instead of reading
// once at 500 ms and mistaking a settling style for a missing dot.
let K = [], PS = {};
for (let i = 0; i < 40; i++) { PS = await J(`({ layer: !!map.getLayer('gps-puck-shader'), disp: !!dispPos })`); if (PS.layer && PS.disp) break; await sleep(250); }
K = await gpsData();
ok('C1 a puck with no known facing carries no beam | kinds ' + JSON.stringify(K) + ' puck ' + JSON.stringify(PS), PS.layer === true && PS.disp === true && !K.includes('beam')); // Beta 1.188: the puck is the gps-puck-shader custom layer now - its presence is the layer + a live dispPos (its exact draw condition, proven at pixel level in drive193); through 1.186 the kinds list carried puckblue for this arm

await ev(`setFacing(90, 1)`); await sleep(200);
K = await gpsData(); const B1 = await coneBearing();
ok('C2 facing east draws the beam pointing east | kinds ' + JSON.stringify(K) + ' bearing ' + B1, K.includes('beam') && bangDiff(B1, 90) <= 7);

await ev(`setFacing(350, 1)`);
// Beta 1.220 re-derivation: the painted beam is a spring chasing the heading now
// (it no longer teleports with facingDeg), so the swing is POLLED to its landing
// and the sweep itself is part of the check - the beam must pass through the
// wrap approach (a mid-swing reading between 15 and 75, coming down from 90)
// and land within 7 of 350, at the same strength as the shipped instant read.
const swing = [];
for (let i = 0; i < 40; i++) { const b = await coneBearing(); swing.push(b); if (bangDiff(b, 350) <= 7) break; await sleep(100); }
const B2 = swing[swing.length - 1];
ok('C3 the beam swings to 350 across the north wrap (a sweep through the wrap, landed within 7) | samples ' + JSON.stringify(swing) + ' bearing ' + B2,
  bangDiff(B2, 350) <= 7 && swing.some(b => b >= 15 && b <= 75));

for (let i = 0; i < 4; i++) { await ev(`acceptFix({ coords: { latitude: ${base.lat}, longitude: ${base.lng}, accuracy: 9, speed: 6, heading: 90 }, timestamp: Date.now() })`); await sleep(150); }
// Beta 1.220: same re-derivation as C3 - the course still takes the beam over;
// the painted arrival is polled (the spring lands it), same tolerance.
let B3 = -1;
for (let i = 0; i < 40; i++) { B3 = await coneBearing(); if (bangDiff(B3, 90) <= 20) break; await sleep(100); }
ok('C4 while moving, the GPS course takes over the beam | bearing ' + B3, bangDiff(B3, 90) <= 20);

let LP = {};
for (let i = 0; i < 40; i++) { LP = JSON.parse(await ev(`(() => JSON.stringify({ beam: !!map.getLayer('gps-beam'), img: map.getLayer('gps-beam') && map.getLayoutProperty('gps-beam', 'icon-image'), cone: !!map.getLayer('gps-cone'), shadow: !!map.getLayer('gps-shadow'), puck: !!map.getLayer('gps-puck-shader') }))()`)); if (LP.beam) break; await sleep(250); } // poll: a restack can be mid-flight at any single read
await ev(`(() => { watchId = null; pushGps(); return true; })()`); await sleep(200);
K = await gpsData();
ok('C5 GPS off removes the beam; the beam is the gradient fan symbol and the cone layer is retired | kinds ' + JSON.stringify(K) + ' layers ' + JSON.stringify(LP), !K.includes('beam') && LP.beam === true && LP.img === 'beam-img' && LP.cone === false && LP.shadow === false && LP.puck === true); // Beta 1.182: the flat gps-shadow retired WITH the dot it shadowed - the puck carries its own presence now; shadow===false + puck===true is the contract, at the same strength (Beta 1.188: the puck is the shader layer - same presence read, new layer id)

const beam = JSON.parse(await ev(`(() => {
  const cv = makeBeamImage();
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let sw = 0, sx = 0;
  for (let j = 0; j < cv.height; j++) for (let i = 0; i < cv.width; i++) {
    const a = d[(j * cv.width + i) * 4 + 3];
    if (a) { sw += a; sx += a * i; }
  }
  const c = Math.floor(cv.width / 2);
  return JSON.stringify({ w: cv.width, h: cv.height, cx: sw ? sx / sw : -1, axisA: d[((c - 10) * cv.width + c) * 4 + 3] });
})()`));
ok('P382 the beam canvas is exactly 512 square | ' + JSON.stringify({ w: beam.w, h: beam.h }), beam.w === 512 && beam.h === 512);
ok('P392 the beam fan core sits at the canvas centre (centroid x centred, the fan axis painted at the centre) | ' + JSON.stringify({ cx: beam.cx, axisA: beam.axisA }),
  Math.abs(beam.cx - 255.5) <= 2 && beam.axisA >= 100);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 200));
finish(R, proc);

