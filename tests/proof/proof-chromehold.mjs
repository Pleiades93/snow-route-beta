import { readFileSync } from 'node:fs';

// Source pins for the chrome hold: static markup, one rule, every release on the one lift.
const head = readFileSync('parts/head.html', 'utf8');
const save = readFileSync('parts/create-save.js', 'utf8');
const app5 = readFileSync('parts/app5.js', 'utf8');
const app2 = readFileSync('parts/app2.js', 'utf8');

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

check('the html tag carries the hold class in static markup',
  head.includes('<html lang="en" class="boot chromeheld">'));
check('exactly one rule hides the three chrome pieces under the hold',
  (head.match(/html\.chromeheld #tabBar, html\.chromeheld #dock, html\.chromeheld #attrChip \{ visibility: hidden; \}/g) || []).length === 1);
check('the lift removes the hold class and enforces the 2,500 ms floor',
  save.includes('const wait = 2500 - (Date.now() - __holdStart);') && save.includes("classList.remove('chromeheld')"));
check('a pick lifts the hold at the loadRoute choke point',
  app5.includes('function loadRoute(id) {\n  liftChromeHold();'));
check('the maximum-hold fallback timer is wired in the splash',
  save.includes('setTimeout(liftChromeHold, 3000);'));
check('the stuck-intro guard timer lifts the hold',
  app5.includes('setTimeout(() => { __bootTail(); liftChromeHold(); }, 2600);'));
check('the map-failure arm lifts the hold beside the banner',
  app2.includes("noteMapState(); liftChromeHold(); showBanner('Map failed to load'"));

process.exit(fails ? 1 : 0);
