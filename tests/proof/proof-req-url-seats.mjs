import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// Pack censuses compare cache keys as url
// strings; every census reads a request's url
// the same one way.

// Contract: the reader returns the request's
// own url, verbatim.

const app4 = readFileSync('parts/app4.js', 'utf8');
const app5 = readFileSync('parts/app5.js', 'utf8');

const ctx = vm.createContext({});
vm.runInContext(extractFn(app4, 'function reqUrl(') + '\nthis.__f = reqUrl;', ctx);
const f = ctx.__f;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

check('a request reads as its url', f({ url: 'https://tiles.example/z14/x/y.png' }) === 'https://tiles.example/z14/x/y.png');
check('other properties on the request do not leak in', f({ url: 'a', method: 'GET', headers: {} }) === 'a');
check('an empty url reads empty, never a substitute', f({ url: '' }) === '');

check('the status census maps requests through the reader', app4.includes('const have = new Set(reqs.map(reqUrl));'));
check('the migration census maps requests through the reader', app5.includes('const rUrls = rk.map(reqUrl);'));
check('the migration fingerprint maps requests through the reader', app5.includes('packCensusFingerprint(fk.map(reqUrl))'));

console.log(fails ? `proof-req-url-seats: ${fails} FAIL` : 'proof-req-url-seats: PASS');
process.exit(fails ? 1 : 0);
