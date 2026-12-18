import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// Mutation proof: paceKm, workRateMh and fmtRate
// (parts/app3.js). Every expectation is hand-computed
// below; no app function derives it.

const src = readFileSync('parts/app3.js', 'utf8');
const cmpText = extractFn(readFileSync('parts/app1.js', 'utf8'), 'function cmpAsc(');
const validText = extractFn(readFileSync('parts/app1.js', 'utf8'), 'function validTs(');
const objText = extractFn(src, 'const CLEAN = {');
const paceText = extractFn(src, 'function fmtPaceKm(');
const rateText = extractFn(src, 'function workRateMh(');
const fmtText = extractFn(src, 'function fmtRate(');

const NAMES = ['S0', 'S1'];
const ctx = vm.createContext({
  history: [],
  STREETNAMES: NAMES,
  STREETSET: new Set(NAMES),
  STRETCH: {},
  segLenM: () => 0,
});
vm.runInContext(cmpText + '\n' + validText + '\n' + objText + '\n' + paceText + '\n' + rateText
  + '\n' + fmtText
  + '\nthis.__CLEAN = CLEAN; this.__rate = workRateMh;'
  + '\nthis.__fmt = fmtRate;', ctx);
const CLEAN = ctx.__CLEAN, workRateMh = ctx.__rate;
const fmtRate = ctx.__fmt;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

// By hand: 30 min over 4 road km (8000 m stored work)
// is 7.5 min per km: '7:30'.
const clean = {
  startedAt: '2026-01-05T10:00:00.000Z',
  at: '2026-01-05T10:30:00.000Z',
  items: { S0: '2026-01-05T10:10:00.000Z', S1: '2026-01-05T10:20:00.000Z' },
  workM: 8000,
};
check('hand-computed pace: 30 min over 4 road km reads 7:30 per km', CLEAN.paceKm(clean) === '7:30');

// A zero-work window longer than the floor still has
// no rate: the guard returns null for it.
const t0 = Date.parse('2026-01-05T10:00:00.000Z');
check('a zero-work window has no rate: workRateMh(0, t0, t0 + 1h, 0.05) is null',
  workRateMh(0, t0, t0 + 3600000, 0.05) === null);
check('real work still prices: 2000 m over 1 h is 2000',
  workRateMh(2000, t0, t0 + 3600000, 0.05) === 2000);
check('a zero-work window under the floor is null too',
  workRateMh(0, t0, t0 + 60000, 0.05) === null);

// Boundary: an elapsed of exactly 1 ms is real -
// over 1 road km it reads '0:00', not null.
const oneMs = {
  startedAt: '2026-01-05T10:00:00.000Z',
  at: '2026-01-05T10:00:00.001Z',
  items: { S0: '2026-01-05T10:00:00.000Z' },
  workM: 2000,
};
check('an elapsed of exactly 1 ms still prices: paceKm reads 0:00',
  CLEAN.paceKm(oneMs) === '0:00');

// fmtRate: side-metres per hour to km at 1 dp.
// 250 and 1050 sit where /1000 and /1001 round apart.
check('fmtRate(2000) reads 2.0 km of sides/hr',
  fmtRate(2000) === '2.0 km of sides/hr');
check('fmtRate(250) reads 0.3 km of sides/hr',
  fmtRate(250) === '0.3 km of sides/hr');
check('fmtRate(1050) reads 1.1 km of sides/hr',
  fmtRate(1050) === '1.1 km of sides/hr');
console.log(fails ? `proof-mut-pace: ${fails} FAILING` : 'proof-mut-pace: all pass');
process.exit(fails ? 1 : 0);
