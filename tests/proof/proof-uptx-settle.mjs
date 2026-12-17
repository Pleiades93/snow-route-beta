import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// upTx settles at the transaction's end; error and abort
// share one fail settle. The database is a hand-driven fake.

const packs = readFileSync('parts/create-packs.js', 'utf8');
const txText = extractFn(packs, 'function upTx(');

const FAILED = { sentinel: 'up-tx-failed' };
let closes = 0;
function makeDb(mode) {
  return {
    transaction() {
      if (mode === 'txthrows') throw new Error('tx');
      const tx = {
        objectStore() { return { marker: 'store' }; },
      };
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
const ctx = vm.createContext({ upIdbOpen: async () => db, UP_IDB_STORE: 'packs', UP_TX_FAILED: FAILED });
vm.runInContext(txText + '\nthis.__upTx = upTx;', ctx);
const upTx = ctx.__upTx;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

db = makeDb('complete'); closes = 0;
check('a complete transaction resolves the request result and closes the database',
  await upTx('readonly', () => ({ result: 42 })) === 42 && closes >= 1);
db = makeDb('complete'); closes = 0;
check('a complete transaction with no request resolves true and closes the database',
  await upTx('readwrite', () => undefined) === true && closes >= 1);
db = makeDb('error'); closes = 0;
check('an error transaction resolves the failure sentinel and closes the database',
  await upTx('readonly', () => ({ result: 1 })) === FAILED && closes >= 1);
db = makeDb('abort'); closes = 0;
check('an abort transaction resolves the failure sentinel and closes the database',
  await upTx('readonly', () => ({ result: 1 })) === FAILED && closes >= 1);
db = makeDb('complete'); closes = 0;
check('a throwing store call resolves the failure sentinel and closes the database',
  await upTx('readwrite', () => { throw new Error('fn'); }) === FAILED && closes >= 1);
db = makeDb('txthrows'); closes = 0;
check('a throwing transaction resolves the failure sentinel and closes the database',
  await upTx('readonly', () => ({ result: 1 })) === FAILED && closes >= 1);
db = null;
check('no database resolves the failure sentinel', await upTx('readonly', () => ({ result: 1 })) === FAILED);

console.log(fails ? `proof-uptx-settle: ${fails} FAIL` : 'proof-uptx-settle: PASS');
process.exit(fails ? 1 : 0);
