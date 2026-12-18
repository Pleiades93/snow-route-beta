import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// buildSnap (app3) and buildReport (app4) now read
// their done-street timestamps through app1's
// doneTsSorted.

// dur (app3) filters through the same validTs.

// doneTsSorted reads the app1 globals doneSet and
// doneTimes at call time; the context seats fixture
// copies under those names.

const app1 = readFileSync('parts/app1.js', 'utf8');
const app3 = readFileSync('parts/app3.js', 'utf8');
const app4 = readFileSync('parts/app4.js', 'utf8');

const ctx = vm.createContext({});
vm.runInContext('let doneSet = new Set(), doneTimes = {};\n'
  + extractFn(app1, 'function cmpAsc(') + '\n'
  + extractFn(app1, 'function validTs(') + '\n'
  + extractFn(app1, 'function doneTsSorted(') + '\n'
  + 'this.__valid = validTs; this.__run = (set, times) => { doneSet = new Set(set); doneTimes = times; return doneTsSorted(); };', ctx);
const validTs = ctx.__valid, run = ctx.__run;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

check('validTs keeps a real timestamp', validTs(1767658800000) === true);
check('validTs keeps zero', validTs(0) === true);
check('validTs drops NaN (an unparseable stamp)', validTs(NaN) === false);

const out = run(['A', 'B', 'C', 'D'], {
  A: '2026-01-05T10:20:00.000Z',
  B: 'not-a-date',
  C: '2026-01-05T10:10:00.000Z',
});
check('doneTsSorted returns only the parseable stamps',
  Array.isArray(out) && out.length === 2);
check('doneTsSorted sorts ascending',
  out[0] === Date.parse('2026-01-05T10:10:00.000Z') && out[1] === Date.parse('2026-01-05T10:20:00.000Z'));
check('doneTsSorted of an empty board is empty', run([], {}).length === 0);

check('buildSnap rides doneTsSorted', app3.includes('const ts = doneTsSorted();'));
check('buildReport rides doneTsSorted', app4.includes('const ts = doneTsSorted();'));
check('dur filters through validTs', app3.includes('.filter(validTs).sort(cmpAsc);'));

console.log(fails ? `proof-done-ts-seats: ${fails} FAIL` : 'proof-done-ts-seats: PASS');
process.exit(fails ? 1 : 0);
