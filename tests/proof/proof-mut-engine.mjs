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

// ---- P3: a rebuild pushes the CURRENT edges to the edges source.
const fx3 = makeEngineFixture(eng, { pieces: { LongAve: [0, 0, 0], NorthAve: [0, 0, 0], CrossSt: [0, 0, 0], DiagSt: [0, 0] } });
fx3.GLP.init(fx3.mockGLM, fx3.host);
const edgesAtInit = fx3.sources['edges'] && fx3.sources['edges'].data;
check('P3 control: with no side marked, the edges source starts empty',
  !!edgesAtInit && (edgesAtInit.features || []).length === 0);
fx3.host.pieces.LongAve = [1, 0, 0]; // one side of one piece marked: its edge slice joins the model
fx3.GLP.sync();
const edgesAfter = fx3.sources['edges'] && fx3.sources['edges'].data;
check('P3 control: the pieces-changing sync PUSHED (centres setData grew)',
  (fx3.setDataCount['centres'] || 0) > 0,
  'centres pushes=' + (fx3.setDataCount['centres'] || 0));
check('P3 the edges source holds the REBUILT edges after the sync (not the init payload)',
  !!edgesAfter && edgesAfter !== edgesAtInit && (edgesAfter.features || []).length > 0 && (fx3.setDataCount['edges'] || 0) > 0,
  'features=' + (edgesAfter && edgesAfter.features ? edgesAfter.features.length : -1)
  + ' pushes=' + (fx3.setDataCount['edges'] || 0));

console.log(failed === 0 ? 'ALL CHECKS PASS' : failed + ' CHECK(S) FAILED');
process.exit(failed === 0 ? 0 : 1);
