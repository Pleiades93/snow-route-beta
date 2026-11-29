import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Mutation proof: paceKm and workRateMh (parts/app3.js).
// The pace expectation is hand-computed below; no app
// function derives it.

const src = readFileSync('parts/app3.js', 'utf8');
function extract(anchor) {
  const start = src.indexOf(anchor);
  if (start < 0) { console.log('FAIL: ' + anchor + ' not found in parts/app3.js'); process.exit(1); }
  let depth = 0, end = -1;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}' && --depth === 0) { end = i + 1; break; }
  }
  return src.slice(start, end);
}
const objText = extract('const CLEAN = {');
const paceText = extract('function fmtPaceKm(');
const rateText = extract('function workRateMh(');

const NAMES = ['S0', 'S1'];
const ctx = vm.createContext({
  history: [],
  STREETNAMES: NAMES,
  STREETSET: new Set(NAMES),
  STRETCH: {},
  segLenM: () => 0,
});
vm.runInContext(objText + '\n' + paceText + '\n' + rateText
  + '\nthis.__CLEAN = CLEAN; this.__rate = workRateMh;', ctx);
const CLEAN = ctx.__CLEAN, workRateMh = ctx.__rate;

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
console.log(fails ? `proof-mut-pace: ${fails} FAILING` : 'proof-mut-pace: all pass');
process.exit(fails ? 1 : 0);
