import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// Mutation proof: groupProgress, fmtCnt and groupBar
// (parts/app3.js). Every expectation is hand-computed
// below; no app function derives it.

const src = readFileSync('parts/app3.js', 'utf8');
const progText = extractFn(src, 'function groupProgress(');
const cntText = extractFn(src, 'function fmtCnt(');
const barText = extractFn(src, 'function groupBar(');

// By hand: P1 complete, P2 half, X1 untouched, X2
// complete. Primaries sum 1.5 of 2; the rest 1 of 2.
const DONE = { P1: 1, P2: 0.5, X1: 0, X2: 1 };
const ctx = vm.createContext({
  STREETNAMES: ['P1', 'P2', 'X1', 'X2'],
  PRIMARIES: new Set(['P1', 'P2']),
  streetComplete: n => DONE[n] === 1,
  streetHalf: n => DONE[n] === 0.5,
});
vm.runInContext(progText + '\n' + cntText + '\n' + barText
  + '\nthis.__prog = groupProgress; this.__cnt = fmtCnt;'
  + '\nthis.__bar = groupBar;', ctx);
const groupProgress = ctx.__prog, fmtCnt = ctx.__cnt;
const groupBar = ctx.__bar;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

const prim = groupProgress(true), sec = groupProgress(false);
check('primaries sum to 1.5 of 2 (one complete, one half)',
  prim.sum === 1.5 && prim.cnt === 2);
check('secondaries sum to 1 of 2 (one complete, one untouched)',
  sec.sum === 1 && sec.cnt === 2);

// fmtCnt: whole counts print bare, halves keep the .5.
// 3 is the reading a % 2 slip rewrites to '3.0'.
check('fmtCnt(3) reads 3', fmtCnt(3) === '3');
check('fmtCnt(2) reads 2', fmtCnt(2) === '2');
check('fmtCnt(1.5) reads 1.5', fmtCnt(1.5) === '1.5');
check('fmtCnt(0.5) reads 0.5', fmtCnt(0.5) === '0.5');

// groupBar by hand: 1.5 of 2 fills 75% of the track.
const bar = groupBar('Primaries', { sum: 1.5, cnt: 2 });
check('the group bar reads 1.5 of 2 streets',
  bar.includes('1.5 of 2 streets'));
check('the group bar fills width:75%', bar.includes('width:75%'));
const full = groupBar('Secondaries', { sum: 2, cnt: 2 });
check('a full group bar fills width:100% and reads 2 of 2',
  full.includes('width:100%') && full.includes('2 of 2 streets'));
console.log(fails ? `proof-mut-groups: ${fails} FAILING` : 'proof-mut-groups: all pass');
process.exit(fails ? 1 : 0);
