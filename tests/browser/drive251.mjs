import { launchDrive, finish, bootThrough } from './harness.mjs';
import zlib from 'node:zlib';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive251: glow phase. Tips glow in-route; the create trim glow
// equals the in-route glow at z14 / z17 / z19.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));
const settle = async () => { await poll(`!!(window.map && map.loaded() && !map.isMoving())`, 30000); await sleep(700); };

function decodePng(buf) {
  let pos = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos); const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; if (data[8] !== 8 || data[12] !== 0) throw new Error('png format'); }
    if (type === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = ct === 6 ? 4 : 3; const stride = w * bpp;
  const px = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]; const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = new Uint8Array(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (f === 1) v = (v + a) & 255; else if (f === 2) v = (v + b) & 255; else if (f === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255; }
      cur[x] = v;
    }
    for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, so = x * bpp; px[o] = cur[so]; px[o + 1] = cur[so + 1]; px[o + 2] = cur[so + 2]; px[o + 3] = bpp === 4 ? cur[so + 3] : 255; }
    prev = cur;
  }
  return { w, h, px };
}
const snap = async () => { const r = await send('Page.captureScreenshot', { format: 'png' }, S); return decodePng(Buffer.from(r.result.data, 'base64')); };

// tint profile along a perpendicular ray: the (glow - baseline) pixel
// delta projected onto the glow colour's direction, 5-tap smoothed.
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
  return { extent, at: d => sm[Math.round(d * 2)] || 0, peak: Math.max(...sm) };
}

// in-page: a perpendicular ray at fraction t of a [lat,lng] line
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

await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, S);
// pin the night theme (mirror of the harness's day pin): restyle, then wait out the stack rebuild
await ev(`(function(){ if (typeof setThemeOverride === 'function') { const wasNight = (typeof isNight === 'function') ? isNight() : false; setThemeOverride(true);
 if (typeof applyNight === 'function') applyNight(); if (!wasNight && typeof map !== 'undefined' && map && typeof setBasemap === 'function') { setBasemap();
 return new Promise(res => { const t0 = Date.now();
 (function chk(){ let loaded = false; try { loaded = !map || map.isStyleLoaded(); } catch (e) {} if (loaded || Date.now() - t0 > 20000) res(true); else setTimeout(chk, 200); })(); }); } } return true; })()`);
ok('S0 app boots with the GL stack live', await poll(`!!(window.map && map.getSource && !!map.getSource('selGlow'))`, 30000));
await poll(`(() => { try { const w = map.getPaintProperty('sel-glow4-s', 'line-width'); for (let i = 3; i + 1 < w.length; i += 2) if (w[i] === 14) return Math.abs(w[i + 1] - 9.1) <= 0.06; } catch (e) {} return false; })()`, 30000);

// ---------- S: the target spec, read off the live layers ----------
const SPEC = await J(`(() => {
  const w = id => map.getPaintProperty(id, 'line-width');
  const b = id => map.getPaintProperty(id, 'line-blur');
  const stop = (expr, z) => { for (let i = 3; i + 1 < expr.length; i += 2) if (expr[i] === z) return expr[i + 1]; return null; };
  return { w4z17: stop(w('sel-glow4-s'), 17), w4z14: stop(w('sel-glow4-s'), 14), b4z16: stop(b('sel-glow4-s'), 16.5), b4z14: stop(b('sel-glow4-s'), 14),
    w2z19: stop(w('sel-glow2-s'), 19), b3z16: stop(b('sel-glow3-s'), 16.5) };
})()`);
ok('S1 the widest glow layer carries the spec widths (surfW + 30, taper at z14) | ' + JSON.stringify(SPEC),
  Math.abs(SPEC.w4z17 - 58.83) <= 0.06 && Math.abs(SPEC.w4z14 - 9.1) <= 0.06);
ok('S2 the glow blurs carry the spec stops (14 full at 16.5, 0.35x at z14; glow3 blur 2) | ' + JSON.stringify(SPEC),
  SPEC.b4z16 === 14 && Math.abs(SPEC.b4z14 - 4.9) <= 0.06 && SPEC.b3z16 === 2);

// ---------- Part 2: Greenpark stretch 3 of 3, its feathered tip ----------
const GP = await J(`(() => {
  const st = STRETCH.Greenpark; const line = st.line;
  const ends = st.ends || [];
  const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390);
  let rec = null;
  for (const r of ends) { if (dM([r[0], r[1]], line[0]) <= 2 || dM([r[0], r[1]], line[line.length - 1]) <= 2) rec = r; }
  if (!rec) return { err: 'no terminus record', ends: ends.length };
  const term = [rec[0], rec[1]], fadeM = rec[4];
  const fromStart = dM(term, line[0]) <= 2;
  const seq = fromStart ? line : line.slice().reverse();
  // walk fadeM/2 from the terminus along the line: the fade midpoint, in lnglat
  let acc = 0, tip = seq[seq.length - 1];
  for (let i = 1; i < seq.length; i++) { const s = dM(seq[i - 1], seq[i]);
 if (acc + s >= fadeM / 2) { const f = (fadeM / 2 - acc) / (s || 1); tip = [seq[i - 1][0] + (seq[i][0] - seq[i - 1][0]) * f, seq[i - 1][1] + (seq[i][1] - seq[i - 1][1]) * f]; break; } acc += s; }
  return { term, fadeM, tip, lineLen: seq.length };
})()`);
ok('P2-setup Greenpark carries a feather record at a street terminus | ' + JSON.stringify(GP), !!GP.term && GP.fadeM >= 10);

await ev(`selectStretch('Greenpark', 2, STRETCH.Greenpark.line[0]); true`);
await poll(`(() => { const d = map.getSource('selGlow').serialize().data; return d && d.features && d.features.length === 1; })()`, 15000);
const TIPD = await J(`(() => {
  const d = map.getSource('selGlow').serialize().data; const f = d.features[0];
  const cs = f.geometry.coordinates; const term = ${JSON.stringify(GP.term)};
  const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390);
  const ends = [cs[0], cs[cs.length - 1]].map(c => [c[1], c[0]]);
  return { gapM: Math.min(...ends.map(e => dM(e, term))), col: f.properties.col };
})()`);
ok('P2a the glow feature reaches the stretch\u2019s own end point (gap <= 2.5 m; the solid-only line stops a full fade short) | gap ' + (TIPD.gapM == null ? 'null' : TIPD.gapM.toFixed(1)) + ' m of a ' + GP.fadeM + ' m fade',
  typeof TIPD.gapM === 'number' && TIPD.gapM <= 2.5);
const GPCOL = TIPD.col || '#ffc233';


// camera helpers for the route side
const camTo = async (lnglat, z) => { await ev(`map.jumpTo({ center: [${lnglat[1]}, ${lnglat[0]}], zoom: ${z}, pitch: 0, bearing: 0 }); true`); await settle(); };
const rayOf = async (line, t, max) => { const r = await J(`window.__ray(${JSON.stringify(line)}, ${t})`); return { ...r, max }; };

// body anchor: the glow line's arc midpoint; the camera centres here
const bodyLine = await J(`(() => { const d = map.getSource('selGlow').serialize().data; return d.features[0].geometry.coordinates.map(c => [c[1], c[0]]); })()`);
const bodyMid = await J(`(() => { const L = ${JSON.stringify(bodyLine)}; const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390);
  let tot = 0; const cum = [0]; for (let i = 1; i < L.length; i++) { tot += dM(L[i - 1], L[i]); cum.push(tot); }
  let acc = 0; for (let i = 1; i < L.length; i++) { const s = dM(L[i - 1], L[i]);
 if (acc + s >= tot / 2) { const f = (tot / 2 - acc) / (s || 1); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * f, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * f]; } acc += s; } return L[0]; })()`);

// extent profiles at the body, z14 / z17 / z19 (the Part 1 reference)
const rtExtent = {};
for (const z of [14, 17, 19]) {
  await camTo(bodyMid, z);
  const ray = await rayOf(bodyLine, 0.5, z === 14 ? 45 : z === 17 ? 95 : 165);
  const on = await snap();
  await ev(`deselect(); true`);
  await settle(); const off = await snap();
  await ev(`selectStretch('Greenpark', 2, STRETCH.Greenpark.line[0]); true`);
  await settle();
  rtExtent[z] = profile(on, off, ray, GPCOL).extent;
}
ok('P1-ref the in-route halo extent grows with zoom as the spec curves do | ' + JSON.stringify(rtExtent),
  rtExtent[14] > 0 && rtExtent[14] < rtExtent[17] && rtExtent[17] < rtExtent[19] && rtExtent[19] <= 90);

// tip + body + bleed point readings at z19
const tipLine = await J(`(() => { const st = STRETCH.Greenpark; const term = ${JSON.stringify(GP.term)};
  const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390);
  const L = st.line; return dM(term, L[0]) <= 2 ? L : L.slice().reverse(); })()`);
await camTo(GP.tip, 19);
const tipRay = await rayOf(tipLine, await J(`(() => { const L = ${JSON.stringify(tipLine)}; const tip = [${JSON.stringify(GP.tip)}];
  const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390); let tot = 0; const cum = [0];
  for (let i = 1; i < L.length; i++) { tot += dM(L[i - 1], L[i]); cum.push(tot); }
  return (${GP.fadeM} / 2) / tot; })()`), 120);
const tipOn = await snap();
await ev(`deselect(); true`);
await settle(); const tipOff = await snap();
await ev(`selectStretch('Greenpark', 2, STRETCH.Greenpark.line[0]); true`);
await settle();
const tipProf = profile(tipOn, tipOff, tipRay, GPCOL);
await camTo(bodyMid, 19);
const bodyRay19 = await rayOf(bodyLine, 0.5, 165);
const bOn = await snap();
await ev(`deselect(); true`);
await settle(); const bOff = await snap();
await ev(`selectStretch('Greenpark', 2, STRETCH.Greenpark.line[0]); true`);
await settle();
const bodyProf = profile(bOn, bOff, bodyRay19, GPCOL);
ok('P2b the feathered tip glows: halo reading beside the fade midpoint is at least half the body\u2019s and clearly present | tip ' + tipProf.at(50).toFixed(1) + ' (peak ' + tipProf.peak.toFixed(1)
 + ') vs body ' + bodyProf.at(50).toFixed(1),
  tipProf.at(50) > 12 && tipProf.at(50) >= 0.5 * bodyProf.at(50));
ok('P2c control: the stretch body glows beside its midpoint | ' + bodyProf.at(50).toFixed(1) + ' (peak ' + bodyProf.peak.toFixed(1) + ')', bodyProf.at(50) > 12);

// bleed: beside the unselected middle stretch, ~20 m past its joint with stretch 3
const bleedPt = await J(`(() => { const L = ${JSON.stringify(tipLine)}; const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390);
  let tot = 0; const cum = [0]; for (let i = 1; i < L.length; i++) { tot += dM(L[i - 1], L[i]); cum.push(tot); }
  // 200 m in from the terminus: past the selected stretch (~180 m solid + fade), inside the neighbour
  let acc = 0; for (let i = 1; i < L.length; i++) { const s = dM(L[i - 1], L[i]);
 if (acc + s >= 200) { const f = (200 - acc) / (s || 1); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * f, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * f]; } acc += s; } return L[L.length - 1]; })()`);
await camTo(bleedPt, 19);
const bleedRay = await rayOf(tipLine, await J(`(() => { const L = ${JSON.stringify(tipLine)}; const P = [${JSON.stringify(bleedPt)}];
  const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390); let tot = 0; const cum = [0];
  for (let i = 1; i < L.length; i++) { tot += dM(L[i - 1], L[i]); cum.push(tot); }
  return 200 / tot; })()`), 120);
const blOn = await snap();
await ev(`deselect(); true`);
await settle(); const blOff = await snap();
await ev(`selectStretch('Greenpark', 2, STRETCH.Greenpark.line[0]); true`);
await settle();
const bleedProf = profile(blOn, blOff, bleedRay, GPCOL);
ok('P2d no bleed: beside the unselected neighbouring stretch the halo reading stays at baseline | ' + bleedProf.at(50).toFixed(1),
  Math.abs(bleedProf.at(50)) <= 7);

// lit-opacity hold under reduced motion (the frozen breath both sides must share)
const LIT = await J(`map.getPaintProperty('sel-glow4-s', 'line-opacity')`);
ok('S3 under reduced motion the glow holds its lit value (0.04 + 0.05 = 0.09) | ' + LIT, Math.abs(LIT - 0.09) <= 0.006);

// P2e: at a boundary join the glow is cut at the join like the paint
await ev(`selectStretch('Valeria', 0, STRETCH.Valeria.line[0]); true`);
await poll(`(() => { const d = map.getSource('selGlow').serialize().data; return d && d.features && d.features.length === 1; })()`, 15000);
const JOIN = await J(`(() => {
  const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390);
  const endsOf = (srcId) => { const d = map.getSource(srcId).serialize().data; const out = [];
    for (const f of (d.features || [])) { const cs = f.geometry.coordinates.map(c => [c[1], c[0]]); out.push(cs[0], cs[cs.length - 1]); } return out; };
  const glow = map.getSource('selGlow').serialize().data.features[0].geometry.coordinates.map(c => [c[1], c[0]]);
  const paintEnds = [...endsOf('sel'), ...endsOf('selBand'), ...endsOf('selFades')];
  const far = (pt) => Math.min(...paintEnds.map(e => dM(e, pt)));
  return { off0: far(glow[0]), off1: far(glow[glow.length - 1]) };
})()`);
ok('P2e the glow is cut at the boundary join like the paint (both ends within 2.5 m of a paint end) | off ' + JOIN.off0.toFixed(1) + ' / ' + JOIN.off1.toFixed(1) + ' m',
  JOIN.off0 <= 2.5 && JOIN.off1 <= 2.5);
await ev(`deselect(); true`);

// ---------- Part 1: the create trim glow ----------
// profiles project onto Valeria's in-route colour
await ev(`selectStretch('Valeria', 0, STRETCH.Valeria.line[0]); true`);
await poll(`(() => { const d = map.getSource('selGlow').serialize().data; return d && d.features && d.features.length === 1; })()`, 15000);
const VCOL = await J(`(() => { const d = map.getSource('selGlow').serialize().data; return d.features[0].properties.col; })()`);
await ev(`deselect(); true`);
await ev(`(() => { enterCreate('pick'); return true; })()`);
await poll(`!!(typeof creating !== 'undefined' && creating)`, 15000);
await ev(`(() => { const pack = ROUTE_PACKS.find(p => p.id === '5w'); crAddStreet('Valeria', pack.roads['Valeria']); return true; })()`);
await ev(`crOpenSectors('Valeria'); true`);
const sess = await poll(`!!(typeof crSectorSession !== 'undefined' && crSectorSession.street === 'Valeria')`, 15000);
ok('C0 the Valeria trim session opens', sess === true);
await settle();
const CST = await J(`(() => {
  const out = { shader: !!map.getLayer('crGlowShader'), layers: {}, src: -1, col: null };
  for (const n of [1, 2, 3, 4, 5]) { const id = 'cr-glow' + n; out.layers[id] = !!map.getLayer(id); }
  try { const d = map.getSource('crGlow').serialize().data; out.src = d && d.features ? d.features.length : -1; if (out.src > 0) out.col = d.features[0].properties.col; } catch (e) {}
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const one = n => { const id = 'cr-glow' + n; if (!map.getLayer(id)) return false;
    return eq(map.getPaintProperty(id, 'line-width'), map.getPaintProperty('sel-glow' + n + '-s', 'line-width'))
      && eq(map.getPaintProperty(id, 'line-blur'), map.getPaintProperty('sel-glow' + n + '-s', 'line-blur')); };
  out.paintEq = [1, 2, 3, 4, 5].every(one);
  return out;
})()`);
ok('C1 the WebGL shader glow is gone | shader present: ' + CST.shader, CST.shader === false);
ok('C2 the create glow is the engine stack in a second seat: five cr-glow layers over a fed crGlow source | ' + JSON.stringify(CST.layers) + ' features ' + CST.src,
  Object.values(CST.layers).every(v => v === true) && CST.src >= 1);
ok('C3 the cr-glow width and blur expressions are the sel-glow expressions, byte for byte | paintEq ' + CST.paintEq, CST.paintEq === true);
const CRLIT = await J(`(() => { try { return map.getPaintProperty('cr-glow4', 'line-opacity'); } catch (e) { return null; } })()`);
ok('C7 under reduced motion the create glow holds the same lit value as the route glow (0.04 + 0.05 = 0.09) | ' + CRLIT, CRLIT !== null && Math.abs(CRLIT - 0.09) <= 0.006);
const CRCOL = CST.col || VCOL;

const crLine = await J(`(() => { const rec = crStreetParts('Valeria'); return rec ? rec.line : null; })()`);
const crMid = await J(`(() => { const L = ${JSON.stringify(crLine)}; if (!L) return null; const dM = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 85390);
  let tot = 0; const cum = [0]; for (let i = 1; i < L.length; i++) { tot += dM(L[i - 1], L[i]); cum.push(tot); }
  let acc = 0; for (let i = 1; i < L.length; i++) { const s = dM(L[i - 1], L[i]);
 if (acc + s >= tot / 2) { const f = (tot / 2 - acc) / (s || 1); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * f, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * f]; } acc += s; } return L[0]; })()`);
const crExtent = {};
for (const z of [14, 17, 19]) {
  await camTo(crMid, z);
  const ray = await rayOf(crLine, 0.5, z === 14 ? 45 : z === 17 ? 95 : 165);
  const on = await snap();
  await ev(`crCloseSectors(); true`);
  await settle(); const off = await snap();
  await ev(`crOpenSectors('Valeria'); true`);
  await settle();
  crExtent[z] = profile(on, off, ray, CRCOL).extent;
}
for (const z of [14, 17, 19]) {
  ok('C4-z' + z + ' the create halo extent matches the in-route extent within 8 px | create ' + crExtent[z] + ' vs route ' + rtExtent[z],
    Math.abs(crExtent[z] - rtExtent[z]) <= 8);
}

// the writer contract: an unchosen sector never glows; closing the session clears the glow
const REM = await J(`(() => { const rec = crStreetParts('Valeria'); if (!rec) return { parts: 0 };
  crSetChosen('Valeria', rec, new Set()); renderDraft();
  const src = map.getSource('crGlow'); if (!src) return { parts: rec.parts.length, feats: -1 };
  const d = src.serialize().data; return { parts: rec.parts.length, feats: d && d.features ? d.features.length : -1 }; })()`);
ok('C5 with every sector unchosen the glow source is empty (a removed sector never glows) | ' + JSON.stringify(REM), REM.feats === 0);
await ev(`(() => { const rec = crStreetParts('Valeria'); if (rec) { crSetChosen('Valeria', rec, new Set(rec.parts.map((_, i) => i))); } crCloseSectors(); return true; })()`);
await settle();
const CLOSED = await J(`(() => { try { const src = map.getSource('crGlow'); if (!src) return -1; const d = src.serialize().data; return d && d.features ? d.features.length : -1; } catch (e) { return -2; } })()`);
ok('C6 closing the trim session leaves the glow source empty | features ' + CLOSED, CLOSED === 0);
await ev(`(() => { exitCreate(); return true; })()`);

// ---------- C8: a create session before any route loads seats the glow itself ----------
const bootAt0 = await J(`window.__bootAt || 0`);
await ev(`location.reload(); true`);
await poll(`(window.__bootAt || 0) > ${bootAt0}`, 30000);
await poll(`typeof enterCreate === 'function' && typeof map !== 'undefined' && !!map`, 20000);
const PRE = await J(`({ loaded: typeof routeLoaded !== 'undefined' ? routeLoaded : null, src: !!map.getSource('crGlow') })`);
await ev(`(() => { enterCreate('pick'); return true; })()`);
await ev(`(() => { const pack = ROUTE_PACKS.find(p => p.id === '5w'); crAddStreet('Greenpark', pack.roads['Greenpark']); return true; })()`);
await ev(`crOpenSectors('Greenpark'); true`);
await settle();
const COLD = await J(`(() => { const out = { src: !!map.getSource('crGlow'), feats: -1, layers: 0, glowIdx: -1, caseIdx: -1 };
  try { const d = map.getSource('crGlow').serialize().data; out.feats = d && d.features ? d.features.length : -1; } catch (e) {}
  for (const n of [1, 2, 3, 4, 5]) if (map.getLayer('cr-glow' + n)) out.layers++;
  const ls = map.getStyle().layers.map(l => l.id);
  out.glowIdx = ls.indexOf('cr-glow4'); out.caseIdx = ls.indexOf('crDraftCase');
  return out; })()`);
ok('C8 cold start (no route loaded): the trim session seats the create glow on its own, below the draft casing | ' + JSON.stringify(COLD) + ' routeLoaded ' + PRE.loaded,
  PRE.loaded === false && PRE.src === false && COLD.src === true && COLD.feats >= 1 && COLD.layers === 5 && COLD.glowIdx >= 0 && COLD.caseIdx >= 0 && COLD.glowIdx < COLD.caseIdx);

finish(R, proc);
