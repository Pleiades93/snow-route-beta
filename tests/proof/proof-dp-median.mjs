import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// The device profile grades a phone by the median of its
// frame times; a wrong median silently misgrades the tier.

// dpMedian rides app1's shared cmpAsc; these cases run the
// real extracted pair, never a copy typed into this file.

const app1 = readFileSync('parts/app1.js', 'utf8');

const ctx = vm.createContext({});
vm.runInContext(
  extractFn(app1, 'function cmpAsc(') + '\n' +
  extractFn(app1, 'function dpMedian(') + '\nthis.__dpMedian = dpMedian;',
  ctx
);
const dpMedian = ctx.__dpMedian;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

check('an empty sample set medians to 0', dpMedian([]) === 0);
check('a single sample medians to itself', dpMedian([5]) === 5);
check('an odd unsorted set medians to its middle value', dpMedian([3, 1, 2]) === 2);
check('an even set medians to the upper middle value', dpMedian([4, 1, 3, 2]) === 3);
check('duplicate samples median to the repeated value', dpMedian([10, 10, 10]) === 10);
check('float frame times median by value, not by text', dpMedian([26.5, 45.2, 12.1]) === 26.5);
check('mixed-sign samples median by value', dpMedian([-5, 10, 0]) === 0);

const probe = [3, 1, 2];
dpMedian(probe);
check('the input array keeps its order', probe.join(',') === '3,1,2');

console.log(fails ? `proof-dp-median: ${fails} FAILURES` : 'proof-dp-median: all checks passed');
process.exit(fails ? 1 : 0);
