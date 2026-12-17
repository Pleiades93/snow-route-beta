import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// The basemap font pickers share fontSyms/notoStack;
// expectations are hand-listed per fixture, never derived
// from the helpers under test.

const app2 = readFileSync('parts/app2.js', 'utf8');
const pick = readFileSync('parts/create-pick.js', 'utf8');
const src = [
  extractFn(app2, 'function fontSyms('),
  extractFn(app2, 'function notoStack('),
  extractFn(app2, 'function pickFontFromStyle('),
  extractFn(pick, 'function crPoiFont('),
].join('\n');

const L = (id, type, font) => font ? { id, type, layout: { 'text-font': font } } : { id, type, layout: {} };
let layers = [];
let fontSet = null;
const ctx = vm.createContext({
  map: { getStyle: () => ({ layers }) },
  window: { GLP: { setFont(s) { fontSet = s; } } },
});
vm.runInContext(src + '\nthis.__f = { fontSyms, notoStack, pickFontFromStyle, crPoiFont };', ctx);
const F = ctx.__f;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

layers = [
  L('water-name', 'symbol', ['Open Sans Regular']),
  L('place-name', 'symbol', ['Noto Sans Bold']),
  L('road-label', 'symbol', ['Noto Sans Regular']),
  L('poi-icon', 'symbol', null),
  L('road-line', 'line', ['Noto Sans Regular']),
];
check('fontSyms keeps only symbol layers carrying a text font',
  JSON.stringify(F.fontSyms().map(l => l.id)) === JSON.stringify(['water-name', 'place-name', 'road-label']));
check('notoStack reads the layer font, not its id',
  F.notoStack(layers[1]) === true && F.notoStack(layers[0]) === false);

fontSet = null; F.pickFontFromStyle();
check('pickFontFromStyle prefers the road layer Noto stack',
  JSON.stringify(fontSet) === JSON.stringify(['Noto Sans Regular']));
check('crPoiFont returns the first Noto stack',
  JSON.stringify(F.crPoiFont()) === JSON.stringify(['Noto Sans Bold']));

layers = [
  L('water-name', 'symbol', ['Open Sans Regular']),
  L('road-label', 'symbol', ['Open Sans Regular']),
  L('place-name', 'symbol', ['Noto Sans Bold']),
];
fontSet = null; F.pickFontFromStyle();
check('pickFontFromStyle falls back to any Noto stack when no road layer carries one',
  JSON.stringify(fontSet) === JSON.stringify(['Noto Sans Bold']));
check('crPoiFont skips non-Noto stacks in order',
  JSON.stringify(F.crPoiFont()) === JSON.stringify(['Noto Sans Bold']));

layers = [
  L('water-name', 'symbol', ['Arial Regular']),
  L('road-label', 'symbol', ['Open Sans Regular']),
];
fontSet = null; F.pickFontFromStyle();
check('pickFontFromStyle falls back to the road stack when nothing carries Noto',
  JSON.stringify(fontSet) === JSON.stringify(['Open Sans Regular']));
check('crPoiFont falls back to the first symbol stack when nothing carries Noto',
  JSON.stringify(F.crPoiFont()) === JSON.stringify(['Arial Regular']));

layers = [L('road-line', 'line', ['Noto Sans Regular'])];
check('crPoiFont returns its coded fallback when no symbol layer carries a font',
  JSON.stringify(F.crPoiFont()) === JSON.stringify(['Noto Sans Regular']));

console.log(fails ? `proof-font-helpers: ${fails} FAILING` : 'proof-font-helpers: all pass');
process.exit(fails ? 1 : 0);
