import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// An emptied board is every part at zero;
// the fill is one shared zero for every
// emptying seat.

// Contract: the fill yields 0 whatever it is
// handed, and each emptying writes zeros.

const app1 = readFileSync('parts/app1.js', 'utf8');
const createPick = readFileSync('parts/create-pick.js', 'utf8');
const brandSnow = readFileSync('parts/brand-snow.js', 'utf8');

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

const ctx = vm.createContext({
  STREETNAMES: ['A', 'B'],
  STRETCH: { A: { parts: [10, 20] }, B: { parts: [5] } },
  pieces: { A: [1, 2], B: [3] },
  pieceTimes: { A: { 0: ['x', null] }, B: {} },
  doneSet: new Set(['A']),
  doneTimes: { A: 't' },
  doneVia: { A: 'tap' },
  coveredIdx: { A: 1 },
});
vm.runInContext(
  extractFn(app1, 'function zeroNum(') + '\n'
  + 'const BOARD = {\n'
  + extractFn(app1, 'zeroMarks() {') + ',\n'
  + extractFn(app1, 'clearedSides() {') + ',\n'
  + extractFn(app1, 'clearStreet(name) {') + '\n};\n'
  + 'this.__z = zeroNum; this.__B = BOARD;', ctx);
const zeroNum = ctx.__z;
const BOARD = ctx.__B;

check('the fill yields zero', zeroNum() === 0);
check('the fill ignores the arguments a map hands it', zeroNum(7, 0, [7]) === 0);

BOARD.zeroMarks();
check('zeroMarks fills every part with zero', JSON.stringify(ctx.pieces) === '{"A":[0,0],"B":[0]}');
check('zeroMarks drops the done record', ctx.doneSet.size === 0 && JSON.stringify(ctx.doneTimes) === '{}');

const cleared = BOARD.clearedSides();
check('clearedSides fills every part with zero', JSON.stringify(cleared.p) === '{"A":[0,0],"B":[0]}');
check('clearedSides carries empty time maps', JSON.stringify(cleared.t) === '{"A":{},"B":{}}');

ctx.pieces = { A: [3, 3], B: [1] };
ctx.pieceTimes = { A: { 0: ['a', 'b'] }, B: {} };
ctx.doneSet = new Set(['A']);
ctx.doneTimes = { A: 't' };
ctx.doneVia = { A: 'tap' };
BOARD.clearStreet('A');
check('clearStreet fills the street with zero', JSON.stringify(ctx.pieces.A) === '[0,0]');
check('clearStreet blanks the street times', JSON.stringify(ctx.pieceTimes.A) === '[[null,null],[null,null]]');
check('clearStreet drops the completion record', !ctx.doneSet.has('A') && !('A' in ctx.doneTimes));

const ctxSort = vm.createContext({ crCov: null });
vm.runInContext(
  extractFn(app1, 'function zeroNum(') + '\n'
  + extractFn(createPick, 'function crAlongSorter(') + '\nthis.__s = crAlongSorter;', ctxSort);
const sorter = ctxSort.__s('No Coverage Street');
check('a street with no coverage sorts by the shared zero', typeof sorter === 'function' && sorter([43, -79]) === 0);

check('zeroMarks rides the shared zero', app1.includes('pieces[n] = STRETCH[n].parts.map(zeroNum);'));
check('clearedSides rides the shared zero', app1.includes('p[n] = STRETCH[n].parts.map(zeroNum);'));
check('clearStreet rides the shared zero', app1.includes('pieces[name] = STRETCH[name].parts.map(zeroNum);'));
check('the sorter fallback rides the shared zero', createPick.includes('if (!n) return zeroNum;'));
check('the snow stubs ride the shared zero', brandSnow.includes('amount: zeroNum, ground: zeroNum'));

console.log(fails ? `proof-zero-num-seats: ${fails} FAIL` : 'proof-zero-num-seats: PASS');
process.exit(fails ? 1 : 0);
