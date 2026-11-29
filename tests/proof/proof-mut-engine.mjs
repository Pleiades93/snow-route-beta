import { readFileSync } from 'node:fs';
import { makeEngineFixture } from '../browser/engine-fixture.mjs';

// Engine proof: P1 pins the pulse stopping on a sync-path
// deselection; P2 pins pushSources' silence with a source missing.

const eng = readFileSync('parts/engine.js', 'utf8');
const { host, mockGLM, sources, setDataCount, GLP, pulseLive } =
  makeEngineFixture(eng, { selSet: [{ name: 'LongAve', idx: 1 }], trackTimers: true });

let failed = 0;
function check(label, cond, detail = '') {
  if (cond) console.log(`PASS: ${label}`);
  else { failed++; console.log(`FAIL: ${label}${detail ? ' — ' + detail : ''}`); }
}

GLP.init(mockGLM, host);
GLP.syncSel(); // the app's selection refresh: the pulse's own starting seat
check('P0 control: the selection pulse is LIVE after a selection refresh (the fixture can observe it)',
  pulseLive());

// ---- P1: deselection through the sync path retires the pulse.
host.selSet = [];
host.pieces.LongAve = [0, 0, 0]; // a pieces change, so sync() cannot take its signature early-out
GLP.sync();
check('P1 the pulse STOPS when the selection clears through GLP.sync() alone (no syncSel call)',
  !pulseLive());

// ---- P2: a missing route source makes the push a silent no-op.
host.pieces.LongAve = [1, 1, 1];
GLP.sync();
const pushesBefore = setDataCount['centres'] || 0;
host.pieces.LongAve = [3, 3, 3];
GLP.sync();
check('P2 control: with the source present, a pieces-changing sync PUSHES (setData on centres grows)',
  (setDataCount['centres'] || 0) > pushesBefore,
  'before=' + pushesBefore + ' after=' + (setDataCount['centres'] || 0));
delete sources['centres']; // the style swap state: map alive, route sources gone
host.pieces.LongAve = [1, 1, 1];
const countsBefore = { ...setDataCount };
let threw = null;
try { GLP.sync(); } catch (e) { threw = e; }
// No source may be pushed either: every setData counter
// must sit exactly where the control sync left it.
const pushed = Object.keys({ ...countsBefore, ...setDataCount })
  .some(k => (setDataCount[k] || 0) !== (countsBefore[k] || 0));
check('P2 a pieces-changing sync with the centres source MISSING neither throws nor pushes',
  threw === null && !pushed,
  threw ? 'threw: ' + String(threw && threw.message || threw) : (pushed ? 'a source was pushed' : ''));

console.log(failed === 0 ? 'ALL CHECKS PASS' : failed + ' CHECK(S) FAILED');
process.exit(failed === 0 ? 0 : 1);
