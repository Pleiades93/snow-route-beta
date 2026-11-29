import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// Mutation proof: crBoxAround (parts/create-fetch.js).
// The box is hand-computed from MLAT 111320 and
// MLNG 80386 (parts/app1.js); no app function derives it.

const src = readFileSync('parts/create-fetch.js', 'utf8');
const boxText = extractFn(src, 'function crBoxAround(');
const ctx = vm.createContext({ MLAT: 111320, MLNG: 80386 });
vm.runInContext(boxText + '\nthis.__box = crBoxAround;', ctx);
const crBoxAround = ctx.__box;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

// For (43.8, -79.57, 8 km): dLat = 8000 / 111320
// = 0.07186489..., dLng = 0.09951981..., edges at 6 dp.
const box = crBoxAround(43.8, -79.57, 8);
check('the south edge reads 43.728135', box.s === 43.728135);
check('the north edge reads 43.871865', box.n === 43.871865);
check('the west edge reads -79.669520', box.w === -79.66952);
check('the east edge reads -79.470480', box.e === -79.47048);

// A second size pins the scale, not one lucky rounding:
// 1 km halves move each latitude edge by 0.00898311...
const small = crBoxAround(43.8, -79.57, 1);
check('a 1 km box reads s 43.791017, n 43.808983',
  small.s === 43.791017 && small.n === 43.808983);
console.log(fails ? `proof-mut-box: ${fails} FAILING` : 'proof-mut-box: all pass');
process.exit(fails ? 1 : 0);
