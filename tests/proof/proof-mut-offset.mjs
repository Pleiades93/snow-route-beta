import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// Mutation proof: offsetLine's ~2 m direction window
// (parts/engine.js). Expectations come from the
// hand-listed windows only, never from offsetLine.

const eng = readFileSync('parts/engine.js', 'utf8');
const app1 = readFileSync('parts/app1.js', 'utf8');
const offText = extractFn(eng, 'function offsetLine(');
const xyLine = eng.split('\n').find(l => l.startsWith('const XYOf =')); // offsetLine maps through the shared XYOf
const MLAT = Number(app1.match(/MLAT = (\d+)/)[1]);
const MLNG = Number(app1.match(/MLNG = (\d+)/)[1]);

const ctx = vm.createContext({ H: { MLAT, MLNG } });
vm.runInContext(xyLine + '\n' + offText + '\nthis.__off = offsetLine;', ctx);
const offsetLine = ctx.__off;

// Fixture in flat metres (x east, y north): a bend inside
// the window at both ends, a straight run between.
const P = [[0, 0], [1, 0.2], [2, 2], [10, 2], [18, 2], [19, 3.8], [20, 4]];
// Hand-walked windows: from each point, extend while the
// next point sits under 2 m away, clamped to the ends.
const WIN = [[0, 2], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [4, 6]];
const M = 5;

const pts = P.map(([x, y]) => [y / MLAT, x / MLNG]);
const got = offsetLine(pts, M);

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

P.forEach(([x, y], i) => {
  const [a, b] = WIN[i];
  let dx = P[b][0] - P[a][0], dy = P[b][1] - P[a][1];
  const L = Math.hypot(dx, dy); dx /= L; dy /= L;
  const eLat = (y + dx * M) / MLAT, eLng = (x - dy * M) / MLNG;
  const g = got[i] || [NaN, NaN];
  check(`point ${i} offsets along its hand-listed window [${a},${b}]`,
    Math.abs(g[0] - eLat) < 1e-9 && Math.abs(g[1] - eLng) < 1e-9);
});
console.log(fails ? `proof-mut-offset: ${fails} FAILING` : 'proof-mut-offset: all pass');
process.exit(fails ? 1 : 0);
