import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// A Back button that means home must land on
// its menu's main pane; the landing is one
// handler per menu.

// Contract: the settings handler shows the
// settings main pane, the route handler shows
// the route main pane.

const app2 = readFileSync('parts/app2.js', 'utf8');
const app4 = readFileSync('parts/app4.js', 'utf8');
const app5 = readFileSync('parts/app5.js', 'utf8');

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

const setLandings = [];
const ctxSet = vm.createContext({ showSetPane: id => setLandings.push(id) });
vm.runInContext(extractFn(app4, 'function backToSetMain(') + '\nthis.__f = backToSetMain;', ctxSet);
ctxSet.__f();
check('the settings landing shows the settings main pane', setLandings.length === 1 && setLandings[0] === 'setMainPane');

const rmLandings = [];
const ctxRm = vm.createContext({ showRmPane: id => rmLandings.push(id) });
vm.runInContext(extractFn(app2, 'function backToRmMain(') + '\nthis.__f = backToRmMain;', ctxRm);
ctxRm.__f();
check('the route landing shows the route main pane', rmLandings.length === 1 && rmLandings[0] === 'rmMain');

check('the job Back rides the settings landing', app4.includes("$('jobBack').addEventListener('click', backToSetMain);"));
check('the status Back rides the settings landing', app4.includes("$('statusBack').addEventListener('click', backToSetMain);"));
check('the about Back rides the settings landing', app5.includes("$('aboutBack').addEventListener('click', backToSetMain);"));
check('the route Back rides the route landing', app2.includes("$('rmBack').addEventListener('click', backToRmMain);"));
check('the second route Back rides the route landing', app2.includes("$('rmBack2').addEventListener('click', backToRmMain);"));

console.log(fails ? `proof-back-landing-seats: ${fails} FAIL` : 'proof-back-landing-seats: PASS');
process.exit(fails ? 1 : 0);
