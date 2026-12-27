import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// Seven () => {} seats now ride app1's shared noop;
// the update catch keeps its inline body (proof-1274).

// Every seat relies on one contract: noop does
// nothing, returns undefined and never throws.

const app1 = readFileSync('parts/app1.js', 'utf8');
const app3 = readFileSync('parts/app3.js', 'utf8');
const app4 = readFileSync('parts/app4.js', 'utf8');
const app5 = readFileSync('parts/app5.js', 'utf8');

const ctx = vm.createContext({});
vm.runInContext(extractFn(app1, 'function noop(') + '\nthis.__noop = noop;', ctx);
const noop = ctx.__noop;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

let threw = false, ret = 'unset';
try { ret = noop(); } catch (e) { threw = true; }
check('noop called with no arguments returns undefined and does not throw', !threw && ret === undefined);
threw = false; ret = 'unset';
try { ret = noop(1, 'x', null); } catch (e) { threw = true; }
check('noop called with arguments returns undefined and does not throw', !threw && ret === undefined);

let settled = 'unset';
try { settled = await Promise.reject(new Error('seat')).catch(noop); } catch (e) { settled = 'rejected'; }
check('as a catch handler noop swallows a rejection and resolves undefined', settled === undefined);

let release = noop, released = 0;
try { release(); } catch (e) { released = -1; }
release = () => { released++; };
release();
check('as a release placeholder noop is safe to call before the real release is assigned', released === 1);

check('app3 compass permission catch rides noop', app3.includes("listen(); }).catch(noop);"));
const restore = extractFn(app4, 'async function importBackup(');
check('restore refuses rejected imports silently and releases the lock',
  restore.includes('await restoreBackup(parsed, pp.staged, pp.missing, pp.substituted, pp.recovered, pp.reused);') &&
  restore.includes('await restoreBackup(parsed, null, 0);') &&
  restore.includes('catch (e) { /* a backup that cannot be read or restored stays silent (Beta 1.296) */ }') &&
  restore.includes('finally { if (!pendingRestoreConfirm) restoreInFlight = false; }') &&
  restore.includes('onKeep: () => { pendingRestoreConfirm = false; restoreInFlight = false; }') &&
  restore.includes('.finally(() => { restoreInFlight = false; })') && !restore.includes('.catch(noop)')); // 1.347: the lock is held only across the disclosure wait
check('app4 preload release placeholder is noop', app4.includes('let releasePack = noop;'));
check('app5 storage persist catch rides noop', app5.includes('storagePersist = (v === true); }).catch(noop);'));
check('app5 sprite warm catch rides noop', app5.includes('fetch(oSpr + suf).catch(noop);'));
check('app5 migration release placeholder is noop', app5.includes('let migRelease = noop;'));
check('app5 tile prefetch catch rides noop', app5.includes("replace('{y}', y)).catch(noop);"));
check('the pinned update catch keeps its inline body (proof-1274)', app5.includes('reg.update().catch(() => {});'));

console.log(fails ? `proof-noop-seats: ${fails} FAIL` : 'proof-noop-seats: PASS');
process.exit(fails ? 1 : 0);
