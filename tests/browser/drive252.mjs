import { launchDrive, finish, bootThrough } from './harness.mjs';
import { decodePng } from './png-decode.mjs';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive252: create selection looks like the in-route selection at
// every zoom: line sized to the street, margin matching the route's.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));
const settle = async () => { await poll(`!!(window.map && map.loaded() && !map.isMoving())`, 30000); await sleep(700); };
const snap = async () => { const r = await send('Page.captureScreenshot', { format: 'png' }, S); return decodePng(Buffer.from(r.result.data, 'base64')); };
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// baseline-differenced tint profile along a perpendicular ray
function profile(img, base, ray, hex) {
  const dsf = img.w / 420;
  const col = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const cl = Math.hypot(col[0], col[1], col[2]) || 1; const u = col.map(c => c / cl);
  const at = (im, X, Y) => {
    const xi = Math.max(0, Math.min(im.w - 1, Math.round(X))), yi = Math.max(0, Math.min(im.h - 1, Math.round(Y)));
    const o = (yi * im.w + xi) * 4; return [im.px[o], im.px[o + 1], im.px[o + 2]];
  };
  const raw = [];
  for (let d = 0; d <= ray.max; d += 0.5) {
    const X = (ray.x + ray.nx * d) * dsf, Y = (ray.y + ray.ny * d) * dsf;
    const p = at(img, X, Y), b = at(base, X, Y);
    raw.push((p[0] - b[0]) * u[0] + (p[1] - b[1]) * u[1] + (p[2] - b[2]) * u[2]);
  }
  const sm = raw.map((v, i) => { let s = 0, n = 0; for (let k = -2; k <= 2; k++) { const j = i + k; if (j >= 0 && j < raw.length) { s += raw[j]; n++; } } return s / n; });
  let extent = 0; for (let i = 0; i < sm.length; i++) if (sm[i] > 7) extent = i * 0.5;
  const centre = Math.max(...sm.slice(0, 8));
  const thr = Math.max(6, 0.45 * centre);
  let half = 0, lastAbove = -1;
  for (let i = 0; i < sm.length; i++) { if (sm[i] > thr) { half = i * 0.5; lastAbove = i; } else if (lastAbove >= 0 && i - lastAbove > 8) break; }
  return { extent, halfW: half, peak: Math.max(...sm), at: d => sm[Math.round(d * 2)] || 0 };
}
// raw band width on one image (the basemap road; the route road):
// projection onto hex minus the ray's far-field level
function bandRaw(img, ray, hex) {
  const dsf = img.w / 420;
  const col = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const cl = Math.hypot(col[0], col[1], col[2]) || 1; const u = col.map(c => c / cl);
  const at = (im, X, Y) => {
    const xi = Math.max(0, Math.min(im.w - 1, Math.round(X))), yi = Math.max(0, Math.min(im.h - 1, Math.round(Y)));
    const o = (yi * im.w + xi) * 4; return [im.px[o], im.px[o + 1], im.px[o + 2]];
  };
  const raw = [];
  for (let d = 0; d <= ray.max; d += 0.5) {
    const X = (ray.x + ray.nx * d) * dsf, Y = (ray.y + ray.ny * d) * dsf;
    const p = at(img, X, Y);
    raw.push(p[0] * u[0] + p[1] * u[1] + p[2] * u[2]);
  }
  const far = raw.slice(-6).reduce((a, b) => a + b, 0) / 6;
  const sm = raw.map((v, i) => { let s = 0, n = 0; for (let k = -2; k <= 2; k++) { const j = i + k; if (j >= 0 && j < raw.length) { s += raw[j]; n++; } } return s / n - far; });
  const centre = Math.max(...sm.slice(0, 8));
  const thr = Math.max(6, 0.45 * centre);
  let half = 0, lastAbove = -1;
  for (let i = 0; i < sm.length; i++) { if (sm[i] > thr) { half = i * 0.5; lastAbove = i; } else if (lastAbove >= 0 && i - lastAbove > 8) break; }
  return { halfW: half };
}

await ev(`window.__ray = (line, t) => {
  const P = line.map(p => map.project([p[1], p[0]]));
  let tot = 0; const cum = [0];
  for (let i = 1; i < P.length; i++) { tot += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); cum.push(tot); }
  const target = tot * t; let i = 1; while (i < cum.length - 1 && cum[i] < target) i++;
  const seg = (cum[i] - cum[i - 1]) || 1, f = Math.max(0, Math.min(1, (target - cum[i - 1]) / seg));
  const x = P[i - 1].x + (P[i].x - P[i - 1].x) * f, y = P[i - 1].y + (P[i].y - P[i - 1].y) * f;
  let dx = P[i].x - P[i - 1].x, dy = P[i].y - P[i - 1].y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  return { x, y, nx: -dy, ny: dx };
}; true`);
await ev(`window.__vis = (ids, v) => { for (const id of ids) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v); }; true`);
await ev(`window.__hideApp = () => { window.__hiddenApp = [];
  for (const l of map.getStyle().layers) { if (l.source && l.source !== 'protomaps') { window.__hiddenApp.push(l.id); map.setLayoutProperty(l.id, 'visibility', 'none'); } } }; true`);
await ev(`window.__hideSym = () => { window.__hiddenSym = [];
  for (const l of map.getStyle().layers) { if (l.type === 'symbol') { window.__hiddenSym.push(l.id); map.setLayoutProperty(l.id, 'visibility', 'none'); } } }; true`);
await ev(`window.__showAll = () => { for (const id of (window.__hiddenApp || [])) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible');
  for (const id of (window.__hiddenSym || [])) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible');
  window.__hiddenApp = []; window.__hiddenSym = []; }; true`);
await ev(`window.__evalW = (expr, z) => { if (typeof expr === 'number') return expr;
  for (let i = 3; i + 1 < expr.length; i += 2) { if (z <= expr[i]) { if (i === 3) return expr[i + 1];
    const z0 = expr[i - 2], w0 = expr[i - 1], z1 = expr[i], w1 = expr[i + 1]; return w0 + (w1 - w0) * (z - z0) / ((z1 - z0) || 1); } }
  return expr[expr.length - 1]; }; true`);

await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, S);
await ev(`(function(){ if (typeof setThemeOverride === 'function') { const wasNight = (typeof isNight === 'function') ? isNight() : false; setThemeOverride(true);
 if (typeof applyNight === 'function') applyNight(); if (!wasNight && typeof map !== 'undefined' && map && typeof setBasemap === 'function') { setBasemap();
 return new Promise(res => { const t0 = Date.now();
 (function chk(){ let loaded = false; try { loaded = !map || map.isStyleLoaded(); } catch (e) {} if (loaded || Date.now() - t0 > 20000) res(true); else setTimeout(chk, 200); })(); }); } } return true; })()`);
ok('S0 app boots with the GL stack live', await poll(`!!(window.map && map.getSource && !!map.getSource('selGlow'))`, 30000));

const camTo = async (lnglat, z) => { await ev(`map.jumpTo({ center: [${lnglat[1]}, ${lnglat[0]}], zoom: ${z}, pitch: 0, bearing: 0 }); true`); await settle(); };
const midOf = async (L) => J(`(() => { const L = ${JSON.stringify(L)}; const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390);
  let tot = 0; const cum = [0]; for (let i = 1; i < L.length; i++) { tot += dM(L[i - 1], L[i]); cum.push(tot); }
  let acc = 0; for (let i = 1; i < L.length; i++) { const s = dM(L[i - 1], L[i]);
 if (acc + s >= tot / 2) { const f = (tot / 2 - acc) / (s || 1); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * f, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * f]; } acc += s; } return L[0]; })()`);
const raysNear = async (line, max) => {
  const lenM = await J(`(() => { const L = ${JSON.stringify(line)}; const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390);
    let tot = 0; for (let i = 1; i < L.length; i++) tot += dM(L[i - 1], L[i]); return tot; })()`);
  const out = [];
  for (const off of [-15, 0, 15]) { const r = await J(`window.__ray(${JSON.stringify(line)}, ${Math.max(0.02, Math.min(0.98, 0.5 + off / lenM))})`); out.push({ ...r, max }); }
  return out;
};
const MAXD = { 14: 45, 15: 60, 16: 80, 17: 100, 18: 145, 19: 195 };
const ZS = [14, 15, 16, 17, 18, 19];

// ---------- ROUTE reference: Greenpark stretch 3 ----------
await ev(`selectStretch('Greenpark', 2, STRETCH.Greenpark.line[0]); true`);
await poll(`(() => { const d = map.getSource('selGlow').serialize().data; return d && d.features && d.features.length === 1; })()`, 15000);
const RCOL = await J(`(() => { const d = map.getSource('selGlow').serialize().data; return d.features[0].properties.col; })()`);
const bodyLine = await J(`(() => { const d = map.getSource('selGlow').serialize().data; return d.features[0].geometry.coordinates.map(c => [c[1], c[0]]); })()`);
const bodyMid = await midOf(bodyLine);
const RT = {};
for (const z of ZS) {
  await camTo(bodyMid, z);
  const rays = await raysNear(bodyLine, MAXD[z]);
  const on = await snap();
  await ev(`deselect(); true`); await settle();
  const off = await snap();
  const glows = rays.map(r => profile(on, off, r, RCOL));
  const roads = rays.map(r => bandRaw(off, r, RCOL));
  const ge = med(glows.map(g => g.extent)), rh = med(roads.map(r => r.halfW));
  RT[z] = { extent: ge, roadHalf: rh, margin: +(ge - rh).toFixed(1), prof: glows[1] };
  ok('R-z' + z + ' the in-route reference is alive: glow extent ' + ge + ' px, margin beyond paint ' + RT[z].margin + ' px', ge > 0 && rh > 0);
  await ev(`selectStretch('Greenpark', 2, STRETCH.Greenpark.line[0]); true`); await settle();
}
await ev(`deselect(); true`);

// ---------- CREATE: Greenpark trim session (a minor/residential street) ----------
await ev(`(() => { enterCreate('pick'); return true; })()`);
await poll(`!!(typeof creating !== 'undefined' && creating)`, 15000);
await ev(`(() => { const pack = ROUTE_PACKS.find(p => p.id === '5w'); crAddStreet('Greenpark', pack.roads['Greenpark']); return true; })()`);
await ev(`crOpenSectors('Greenpark'); true`);
const sess = await poll(`!!(typeof crSectorSession !== 'undefined' && crSectorSession.street === 'Greenpark')`, 15000);
ok('C0 the Greenpark trim session opens', sess === true);
await settle();
const CCOL = await J(`(() => { try { const d = map.getSource('crGlow').serialize().data; return d.features[0].properties.col; } catch (e) { return null; } })()`) || '#ffc233';
const crLine = await J(`(() => { const rec = crStreetParts('Greenpark'); return rec ? rec.line : null; })()`);
const crMid = await midOf(crLine);
const CRGLOW = ['cr-glow1', 'cr-glow2', 'cr-glow3', 'cr-glow4', 'cr-glow5'];
const CR = {};
for (const z of ZS) {
  await camTo(crMid, z);
  const rays = await raysNear(crLine, MAXD[z]);
  const on = await snap();
  await ev(`window.__vis(${JSON.stringify(CRGLOW)}, 'none'); true`); await settle();
  const paintOnly = await snap();
  await ev(`window.__hideApp(); true`); await settle();
  const bare = await snap();
  await ev(`window.__hideSym(); true`); await settle();
  const bareRoad = await snap();
  await ev(`window.__showAll(); true`); await settle();
  const glows = rays.map(r => profile(on, bare, r, CCOL));
  const paints = rays.map(r => profile(paintOnly, bare, r, CCOL));
  const roadsG = rays.map(r => bandRaw(bareRoad, r, '#ffffff'));
  const ge = med(glows.map(g => g.extent)), ph = med(paints.map(p => p.halfW)), bh = med(roadsG.map(r => r.halfW));
  CR[z] = { extent: ge, paintHalf: ph, roadHalf: bh, margin: +(ge - ph).toFixed(1), prof: glows[1] };
  const pFull = 2 * ph, rFull = 2 * bh;
  if (z <= 15) {
    ok('P-z' + z + ' the create line is the street\u2019s size: paint ' + pFull + ' px vs road ' + rFull + ' px (within 3.5 px)',
      Math.abs(pFull - rFull) <= 3.5 && ph > 0 && bh > 0);
  } else {
    ok('P-z' + z + ' the create line is the street\u2019s size: paint ' + pFull + ' px vs road ' + rFull + ' px (ratio 0.62-1.5)',
      bh > 0 && ph / bh >= 0.62 && ph / bh <= 1.5);
  }
  ok('M-z' + z + ' the create glow margin beyond the line matches the in-route margin: ' + CR[z].margin + ' px vs ' + RT[z].margin + ' px (within 6 px)',
    Math.abs(CR[z].margin - RT[z].margin) <= 6);
  // shape sampled from z15 up: at z14 the halo is ~3.5 px, inside
  // a smoothing window; margin check carries z14
  if (z >= 15) {
    const dC = ph + 0.5 * RT[z].margin, dR = RT[z].roadHalf + 0.5 * RT[z].margin;
    const sC = CR[z].prof.peak > 0 ? CR[z].prof.at(dC) / CR[z].prof.peak : 0;
    const sR = RT[z].prof.peak > 0 ? RT[z].prof.at(dR) / RT[z].prof.peak : 0;
    ok('S-z' + z + ' the glow falloff shape matches halfway out: create ' + sC.toFixed(2) + ' vs route ' + sR.toFixed(2) + ' of peak (within 0.35)',
      Math.abs(sC - sR) <= 0.35);
  }
}

// ---------- W: the width construction, read off the live layers ----------
const W = await J(`(() => {
  const evW = (id, z) => { try { return +window.__evalW(map.getPaintProperty(id, 'line-width'), z).toFixed(2); } catch (e) { return -1; } };
  return { act14: evW('crDraftLineActive', 14), act19: evW('crDraftLineActive', 19), cho19: evW('crDraftLine', 19),
    case19: evW('crDraftCase', 19), dim19: evW('crDraftLineDim', 19), cr4z14: evW('cr-glow4', 14), cr4z19: evW('cr-glow4', 19), sel4z19: evW('sel-glow4-s', 19) };
})()`);
ok('W1 the draft paint rides the basemap minor-road curve: ' + W.act14 + ' px at z14, ' + W.act19 + ' px at z19 | ' + JSON.stringify(W),
  Math.abs(W.act14 - 1.78) <= 0.45 && Math.abs(W.act19 - 16.5) <= 0.7);
ok('W2 the family shares the one curve at the z15 ratios: casing/active ' + (W.case19 / W.act19).toFixed(2) + ', dim/active ' + (W.dim19 / W.act19).toFixed(2) + ', chosen == active',
  Math.abs(W.case19 / W.act19 - 9.75 / 6.75) <= 0.06 && Math.abs(W.dim19 / W.act19 - 4.5 / 6.75) <= 0.06 && W.cho19 === W.act19);
ok('W3 the create glow follows the in-route recipe off the local paint: cr-glow4 ' + W.cr4z14 + ' px at z14, ' + W.cr4z19 + ' px at z19 (paint + 39 tapered); the route seat is untouched at ' + W.sel4z19,
  Math.abs(W.cr4z14 - (1.78 + 39 * 0.15)) <= 0.9 && Math.abs(W.cr4z19 - (16.5 + 39)) <= 1.2 && Math.abs(W.sel4z19 - 118.3) <= 1.2);
await ev(`(() => { exitCreate(); return true; })()`);

finish(R, proc);
