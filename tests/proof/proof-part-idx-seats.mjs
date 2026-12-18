import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// No trim means the whole road: every sector index, spelled one way at both sector seats.

const pick = readFileSync('parts/create-pick.js', 'utf8');

const ctx = vm.createContext({});
vm.runInContext(extractFn(pick, 'function crPartIdxs(') + '\nthis.__idx = crPartIdxs;', ctx);
const idx = ctx.__idx;

const method = extractFn(pick, 'chosenSet(name, rec)').replace('chosenSet(name, rec)', 'function chosenSet(name, rec)');
const ctx2 = vm.createContext({ DRAFT: { trimOf: name => name === 'Trimmed' ? [1] : null }, crPartIdxs: idx });
vm.runInContext(method + '\nthis.__cs = chosenSet;', ctx2);
const cs = ctx2.__cs;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

check('the indexes run in order from zero', same(idx([[], [], []]), [0, 1, 2]));
check('a street with no parts indexes empty', same(idx([]), []));
check('no trim chooses every sector', same([...cs('Any', { parts: [0, 0, 0] })], [0, 1, 2]));
check('a trim rides through untouched', same([...cs('Trimmed', { parts: [0, 0, 0] })], [1]));

check('the chosenSet seat rides the shared helper', pick.includes('new Set(sel || crPartIdxs(rec.parts))'));
check('the sector click seat rides the shared helper', pick.includes('new Set(crPartIdxs(rec.parts))'));

console.log(fails ? `proof-part-idx-seats: ${fails} FAIL` : 'proof-part-idx-seats: PASS');
process.exit(fails ? 1 : 0);
