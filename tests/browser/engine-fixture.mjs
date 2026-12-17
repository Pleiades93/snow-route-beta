import vm from 'node:vm';

// One home for the engine proofs' synthetic network, host
// and mock map - proofs import it like extract-fn.

export function makeEngineFixture(eng, opts = {}) {
  const MLAT = 111132, MLNG = 82000;
  const LAT0 = 43.8, LNG0 = -79.5;
  const pt = (xM, yM) => [LAT0 + yM / MLAT, LNG0 + xM / MLNG];
  const seg = (x0, y0, x1, y1) => {
    const pts = [];
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 20));
    for (let k = 0; k <= n; k++) pts.push(pt(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n));
    return pts;
  };
  const STRETCH = {
    LongAve: { runs: [{ parts: [seg(-120, 0, 0, 0), seg(0, 0, 60, 0), seg(60, 0, 120, 0)] }] },
    NorthAve: { runs: [{ parts: [seg(-120, 60, 0, 60), seg(0, 60, 60, 60), seg(60, 60, 120, 60)] }] },
    CrossSt: { runs: [{ parts: [seg(0, -60, 0, 0), seg(0, 0, 0, 60), seg(0, 60, 0, 120)] }] },
    DiagSt: { runs: [{ parts: [seg(0, -60, 60, 0), seg(60, 0, 120, 60)] }] },
  };
  const names = Object.keys(STRETCH);
  const host = {
    PRIMARIES: new Set(),
    MLAT, MLNG,
    jDistM: (a, b) => Math.hypot((b[1] - a[1]) * MLNG, (b[0] - a[0]) * MLAT),
    ptSegM(p, a, b) {
      const px = p[1] * MLNG, py = p[0] * MLAT;
      const ax = a[1] * MLNG, ay = a[0] * MLAT;
      const bx = b[1] * MLNG, by = b[0] * MLAT;
      const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L2));
      return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
    },
    linePtAt(pts, cum, d) {
      for (let i = 1; i < pts.length; i++) { if (d <= cum[i] || i === pts.length - 1) { const span = cum[i] - cum[i - 1] || 1; const t = Math.max(0,
        Math.min(1, (d - cum[i - 1]) / span)); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
        pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; } }
      return pts[pts.length - 1];
    },
    names, STRETCH,
    ROADS: Object.fromEntries(names.map(n => [n, STRETCH[n].runs.flatMap(r => r.parts)])),
    SPOT: {},
    pieces: opts.pieces || { LongAve: [1, 1, 1], NorthAve: [0, 0, 0], CrossSt: [0, 0, 0], DiagSt: [0, 0] },
    selStretch: null, selSet: opts.selSet || [], isNight: () => false,
    activeRoute: { name: 'Proof' }, glUnifyLabels: () => {},
  };
  const sources = {}, layers = [], setDataCount = {};
  const mockGLM = {
    getStyle: () => ({ layers }),
    getSource: id => sources[id],
    addSource: (id, spec) => { sources[id] = { data: spec.data, setData(d) { this.data = d; setDataCount[id] = (setDataCount[id] || 0) + 1; } }; },
    getLayer: id => layers.find(l => l.id === id),
    addLayer: l => { layers.push(l); },
    setLayerZoomRange: () => {}, setLayoutProperty: () => {}, setPaintProperty: () => {},
  };
  const timers = new Map();
  let timerSeq = 0;
  const ctx = {
    GL_HOST: host, window: {},
    setInterval: opts.trackTimers
      ? (fn, ms) => { const id = ++timerSeq; timers.set(id, { fn, ms }); return id; }
      : () => 1,
    clearInterval: opts.trackTimers ? id => { timers.delete(id); } : () => {},
  };
  vm.runInNewContext(eng, ctx);
  const GLP = ctx.window.GLP;
  const pulseLive = () => [...timers.values()].some(t => t.ms === 50);
  return { host, mockGLM, sources, layers, setDataCount, timers, pulseLive, GLP, pt, seg, STRETCH, names, MLAT, MLNG, LAT0, LNG0 };
}
