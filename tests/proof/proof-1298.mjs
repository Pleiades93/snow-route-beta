// proof-1298.mjs - Beta 1.298.
// The banner's stay is timer-kept under reduced motion;
// the block's rules rest on E-02's rendered witnesses.
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const head = read('parts/head.html');
const app1 = read('parts/app1.js');

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };

const rmStart = head.indexOf('@media (prefers-reduced-motion: reduce)');
check('0: the reduced-motion block stands in the page', rmStart >= 0);

// ---------- the banner's JS leg ----------
check('1: showBanner keeps the stay by timer under reduced motion', app1.includes("window.matchMedia('(prefers-reduced-motion: reduce)').matches) b._rmT = setTimeout(") && app1.includes('}, 3000);'));

console.log(`proof-1298: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
