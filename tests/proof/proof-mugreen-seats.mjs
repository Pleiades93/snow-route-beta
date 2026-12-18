import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// Bands, edges and fills paint in one muted green; this runs buildFamilies over stubs and reads its colours.

const engine = readFileSync('parts/engine.js', 'utf8');

const strand = key => ({ pts: [[0, 0], [1, 1]], key, mem: [], e0: null, e1: null });
const PAINT = {};
const ctx = vm.createContext({
  THROUGH_SEGS: null, PAIRS_CUR: null,
  junctionPairs: () => new Set(),
  H: { names: ['X'], pieces: { X: [0] } },
  streetSlices: () => ({ centres: [strand('centrekey')], bands: [strand('band')], fills: [strand('fill')], fades: [] }),
  edgeRunSlices: (n, side) => side === 0 ? [strand('edge')] : [],
  mergeStrands: list => list,
  clipStrandEnds: () => {}, fillCornerLinks: () => {}, cornerTouchSlices: () => {},
  bridgeStragglers: () => {}, throughTouch: () => {}, extendIntoBands: () => {}, lastResortConnect: () => {},
  PAINT, GJ: pts => pts, mute: c => c + '~m', MUGREEN: '#008800', fadeFeat: f => f,
  SURF_HALF: 1, HALF_HALF: 1,
});
vm.runInContext(extractFn(engine, 'function buildFamilies(') + '\nthis.__f = buildFamilies;', ctx);
const out = ctx.__f();

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

const colOf = fc => fc && fc.features && fc.features[0] && fc.features[0].properties;
check('bands paint in the muted green', colOf(out.bands) && colOf(out.bands).col === '#008800' && colOf(out.bands).colG === '#008800~m');
check('edges paint in the muted green', colOf(out.edges) && colOf(out.edges).col === '#008800' && colOf(out.edges).colG === '#008800~m');
check('fills paint in the muted green', colOf(out.fills) && colOf(out.fills).col === '#008800' && colOf(out.fills).colG === '#008800~m');
check('centres keep their own key colour', colOf(out.centres) && colOf(out.centres).col === 'centrekey' && colOf(out.centres).colG === 'centrekey~m');
check('the merged strands publish into the model', !!PAINT.strands && PAINT.strands.centres.length === 1 && PAINT.strands.bands.length === 1 && PAINT.strands.edges.length === 1 && PAINT.strands.fills.length === 1);

check('the bands seat rides the shared colour fn', engine.includes('bands: fc(bands, muGreen)'));
check('the edges seat rides the shared colour fn', engine.includes('edges: fc(edges, muGreen)'));
check('the fills seat rides the shared colour fn', engine.includes('fills: fc(fills, muGreen)'));

console.log(fails ? `proof-mugreen-seats: ${fails} FAIL` : 'proof-mugreen-seats: PASS');
process.exit(fails ? 1 : 0);
