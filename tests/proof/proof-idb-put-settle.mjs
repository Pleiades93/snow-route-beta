import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// crIdbPut settles from the transaction's end: complete
// resolves true; error and abort resolve false; the
// database is a hand-driven fake.

const cache = readFileSync('parts/create-cache.js', 'utf8');
const putText = extractFn(cache, 'async function crIdbPut(');

let closes = 0;
function makeDb(mode) {
  return {
    transaction() {
      if (mode === 'txthrows') throw new Error('tx');
      const tx = { objectStore() { return { put() { if (mode === 'putthrows') throw new Error('put'); } }; } };
      queueMicrotask(() => {
        if (mode === 'complete') tx.oncomplete();
        else if (mode === 'error') tx.onerror();
        else if (mode === 'abort') tx.onabort();
      });
      return tx;
    },
    close() { closes++; },
  };
}

let db = null;
const ctx = vm.createContext({ crIdbOpen: async () => db, CR_IDB_STORE: 'cr-cache' });
vm.runInContext(putText + '\nthis.__put = crIdbPut;', ctx);
const crIdbPut = ctx.__put;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

for (const [mode, want, label] of [
  ['complete', true, 'a complete transaction resolves true and closes the database'],
  ['error', false, 'an error transaction resolves false and closes the database'],
  ['abort', false, 'an abort transaction resolves false and closes the database'],
  ['putthrows', false, 'a put-throwing transaction resolves false and closes the database'],
  ['txthrows', false, 'a tx-throwing transaction resolves false and closes the database'],
]) {
  db = makeDb(mode); closes = 0;
  const got = await crIdbPut({ cityName: 'X' });
  check(label, got === want && closes >= 1);
}
db = null;
check('no database resolves false', await crIdbPut({ cityName: 'X' }) === false);

console.log(fails ? `proof-idb-put-settle: ${fails} FAILING` : 'proof-idb-put-settle: all pass');
process.exit(fails ? 1 : 0);
