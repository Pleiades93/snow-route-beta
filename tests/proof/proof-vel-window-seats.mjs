import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// The sheet drag (app2) and the create panel drag
// (create-pick) both read their release velocity
// from one shared helper now.

// velWindowSample returns the sample at the start
// of the trailing ~130 ms window.

// Contract: the first sample inside the window,
// or the first sample when none is inside.

const app1 = readFileSync('parts/app1.js', 'utf8');
const app2 = readFileSync('parts/app2.js', 'utf8');
const createPick = readFileSync('parts/create-pick.js', 'utf8');

const ctx = vm.createContext({});
vm.runInContext(extractFn(app1, 'function velWindowSample(') + '\nthis.__f = velWindowSample;', ctx);
const f = ctx.__f;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

const S = [{ t: 100, y: 0 }, { t: 200, y: 5 }, { t: 400, y: 9 }];
check('a sample inside the window wins, the earliest one', f(S, 460) === S[2]);
check('an earlier window start picks the middle sample', f(S, 250) === S[1]);
check('no sample inside the window falls back to the first sample', f(S, 1000) === S[0]);
check('a sample exactly at the window edge counts as inside',
  f([{ t: 0, y: 0 }, { t: 130, y: 1 }], 260).y === 1);
check('one past the edge falls back to the first sample',
  f([{ t: 0, y: 0 }, { t: 130, y: 1 }], 261).y === 0);

check('the sheet drag rides velWindowSample', app2.includes('const s0 = velWindowSample(samples, now);'));
check('the create panel drag rides velWindowSample', createPick.includes('const s0 = velWindowSample(samples, now);'));

console.log(fails ? `proof-vel-window-seats: ${fails} FAIL` : 'proof-vel-window-seats: PASS');
process.exit(fails ? 1 : 0);
