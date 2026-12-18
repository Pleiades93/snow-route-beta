import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// One physical road can meet a junction as two
// vertices; clipping both would cut the same
// road twice.

// The dedupe question is asked per junction J:
// sameRoadAs(J) is that question as a predicate.

// The context stubs H.jDistM as Euclidean
// distance: the fixtures exercise only sameRoad's
// two gates (under 2 m, dot over 0.95).

const engine = readFileSync('parts/engine.js', 'utf8');

const ctx = vm.createContext({
  H: { jDistM: (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) },
});
vm.runInContext(extractFn(engine, 'function sameRoad(') + '\n'
  + extractFn(engine, 'function sameRoadAs(') + '\n'
  + 'this.__f = sameRoadAs;', ctx);
const sameRoadAs = ctx.__f;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

const J = { V: [0, 0], dB: [1, 0] };
check('a near, aligned twin reads as the same road',
  sameRoadAs(J)({ V: [1, 0], dB: [0.99, 0.14] }) === true);
check('a near, crosswise junction does not',
  sameRoadAs(J)({ V: [1, 0], dB: [0, 1] }) === false);
check('an aligned but distant junction does not',
  sameRoadAs(J)({ V: [5, 0], dB: [1, 0] }) === false);
check('the predicate binds its own J, not the candidate',
  sameRoadAs({ V: [100, 100], dB: [1, 0] })({ V: [1, 0], dB: [0.99, 0.14] }) === false);

check('clipPieces dedupes through sameRoadAs', engine.includes('seenCluster.some(sameRoadAs(J))'));
check('edgeRunSlices dedupes through sameRoadAs', engine.includes('seenJ.some(sameRoadAs(J))'));

console.log(fails ? `proof-same-road-seats: ${fails} FAIL` : 'proof-same-road-seats: PASS');
process.exit(fails ? 1 : 0);
