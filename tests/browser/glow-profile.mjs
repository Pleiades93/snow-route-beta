// shared pixel-measurement helpers for the glow drives: one profile
// and one ray implementation, so the two judges cannot drift
export function profile(img, base, ray, hex) {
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

export const RAY_SRC = `window.__ray = (line, t) => {
  const P = line.map(p => map.project([p[1], p[0]]));
  let tot = 0; const cum = [0];
  for (let i = 1; i < P.length; i++) { tot += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); cum.push(tot); }
  const target = tot * t; let i = 1; while (i < cum.length - 1 && cum[i] < target) i++;
  const seg = (cum[i] - cum[i - 1]) || 1, f = Math.max(0, Math.min(1, (target - cum[i - 1]) / seg));
  const x = P[i - 1].x + (P[i].x - P[i - 1].x) * f, y = P[i - 1].y + (P[i].y - P[i - 1].y) * f;
  let dx = P[i].x - P[i - 1].x, dy = P[i].y - P[i - 1].y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  return { x, y, nx: -dy, ny: dx };
}; true`;
