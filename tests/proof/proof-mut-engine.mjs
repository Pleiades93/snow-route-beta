import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Engine proof: P1 pins the pulse stopping on a sync-path
// deselection; P2 pins pushSources' silence with a source missing.

const eng = readFileSync('parts/engine.js', 'utf8');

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
  names, STRETCH,
  ROADS: Object.fromEntries(names.map(n => [n, STRETCH[n].runs.flatMap(r => r.parts)])),
  SPOT: {},
  pieces: { LongAve: [1, 1, 1], NorthAve: [0, 0, 0], CrossSt: [0, 0, 0], DiagSt: [0, 0] },
  selStretch: null, selSet: [{ name: 'LongAve', idx: 1 }], isNight: () => false,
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
  setInterval: (fn, ms) => { const id = ++timerSeq; timers.set(id, { fn, ms }); return id; },
  clearInterval: id => { timers.delete(id); },
};
vm.runInNewContext(eng, ctx);
const { GLP } = ctx.window;
const pulseLive = () => [...timers.values()].some(t => t.ms === 50);

let failed = 0;
function check(label, cond, detail = '') {
  if (cond) console.log(`PASS: ${label}`);
  else { failed++; console.log(`FAIL: ${label}${detail ? ' — ' + detail : ''}`); }
}

GLP.init(mockGLM, host);
GLP.syncSel(); // the app's selection refresh: the pulse's own starting seat
check('P0 control: the selection pulse is LIVE after a selection refresh (the fixture can observe it)',
  pulseLive());

// ---- P1: deselection through the sync path retires the pulse.
host.selSet = [];
host.pieces.LongAve = [0, 0, 0]; // a pieces change, so sync() cannot take its signature early-out
GLP.sync();
check('P1 the pulse STOPS when the selection clears through GLP.sync() alone (no syncSel call)',
  !pulseLive());

// ---- P2: a missing route source makes the push a silent no-op.
host.pieces.LongAve = [1, 1, 1];
GLP.sync();
const pushesBefore = setDataCount['centres'] || 0;
host.pieces.LongAve = [3, 3, 3];
GLP.sync();
check('P2 control: with the source present, a pieces-changing sync PUSHES (setData on centres grows)',
  (setDataCount['centres'] || 0) > pushesBefore,
  'before=' + pushesBefore + ' after=' + (setDataCount['centres'] || 0));
delete sources['centres']; // the style swap state: map alive, route sources gone
host.pieces.LongAve = [1, 1, 1];
const countsBefore = { ...setDataCount };
let threw = null;
try { GLP.sync(); } catch (e) { threw = e; }
// No source may be pushed either: every setData counter
// must sit exactly where the control sync left it.
const pushed = Object.keys({ ...countsBefore, ...setDataCount })
  .some(k => (setDataCount[k] || 0) !== (countsBefore[k] || 0));
check('P2 a pieces-changing sync with the centres source MISSING neither throws nor pushes',
  threw === null && !pushed,
  threw ? 'threw: ' + String(threw && threw.message || threw) : (pushed ? 'a source was pushed' : ''));

console.log(failed === 0 ? 'ALL CHECKS PASS' : failed + ' CHECK(S) FAILED');
process.exit(failed === 0 ? 0 : 1);
