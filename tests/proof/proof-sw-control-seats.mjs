import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// A waiter that cannot hang needs the worker
// control wait bounded; both waiters ride the
// one bounded race.

// Contract: the race settles with whichever
// lands first - control, or the 3 s bound.

const app4 = readFileSync('parts/app4.js', 'utf8');
const app5 = readFileSync('parts/app5.js', 'utf8');

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

function makeBounded() {
  const cap = { controlRes: null, timerCb: null, timerMs: null };
  const ctx = vm.createContext({
    swControlWait: () => new Promise(res => { cap.controlRes = res; }),
    setTimeout: (cb, ms) => { cap.timerCb = cb; cap.timerMs = ms; return 1; },
  });
  vm.runInContext(extractFn(app4, 'function swControlWaitBounded(') + '\nthis.__f = swControlWaitBounded;', ctx);
  return { f: ctx.__f, cap };
}

{
  const { f, cap } = makeBounded();
  const raced = f();
  check('the bound is armed at 3000 ms', cap.timerMs === 3000);
  cap.controlRes('control');
  check('control landing first settles the race with control', (await raced) === 'control');
}
{
  const { f, cap } = makeBounded();
  const raced = f();
  cap.timerCb();
  check('the bound settles the race when control never lands', (await raced) === undefined);
}

check('the preload control wait rides the bounded race',
  app4.includes("if (('serviceWorker' in navigator) && !navigator.serviceWorker.controller) await swControlWaitBounded();"));
check('the boot warm control wait rides the bounded race',
  app5.includes('if (!navigator.serviceWorker.controller) await swControlWaitBounded();'));

console.log(fails ? `proof-sw-control-seats: ${fails} FAIL` : 'proof-sw-control-seats: PASS');
process.exit(fails ? 1 : 0);
