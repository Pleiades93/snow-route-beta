// The cold create seat must never throw while the style loads; it defers to style.load.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

const engine = readFileSync(new URL('../../parts/engine.js', import.meta.url), 'utf8');
const GLOW_SPEC = vm.runInNewContext(engine.match(/^const GLOW_SPEC = .*$/m)[0] + '\nGLOW_SPEC');
const GLOW_LAYOUT = vm.runInNewContext(engine.match(/^const GLOW_LAYOUT = .*$/m)[0] + '\nGLOW_LAYOUT');
const CR_GLOW_LAYERS = vm.runInNewContext(engine.match(/^const CR_GLOW_LAYERS = .*$/m)[0] + '\nCR_GLOW_LAYERS');
const body = ['lineLayer', 'glowPaint', 'addCrGlowLayers', 'seatCrGlow']
  .map(n => extractFn(engine, `function ${n}(`)).join('\n');
const crGlowData = { type: 'FeatureCollection', features: [] };
const context = vm.createContext({
  GLOW_SPEC, GLOW_LAYOUT, CR_GLOW_LAYERS, crGlowData,
  GLM: null, surfW: 8, crRoadW: 9, WIDTH_K: 1.3,
  wPlus: (w, n) => w + n, wScale: (w, f) => w * f,
  firstSymbolId: () => 'road-label',
  applyGlow: () => {}, manageCrPulse: () => {},
});
const seatCrGlow = vm.runInContext(body + '\nseatCrGlow', context);

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond === true) pass++; else { fail++; console.log('FAIL:', name); } };

// one map whose style finishes loading between the two calls, like the real boot
const added = { sources: [], layers: [] };
let retryFn = null, retryEvent = null;
const map = {
  loading: true,
  store: new Map(),
  getSource(id) { return this.store.get(id); },
  getLayer(id) { return this.store.get('L:' + id); },
  addSource(id, spec) { if (this.loading) throw new Error('Style is not done loading'); added.sources.push(id); this.store.set(id, spec); },
  addLayer(layer) { if (this.loading) throw new Error('Style is not done loading'); added.layers.push(layer.id); this.store.set('L:' + layer.id, layer); },
  setLayerZoomRange: () => {},
  once(ev, fn) { retryEvent = ev; retryFn = fn; },
};
let threw = false;
try { seatCrGlow(map); } catch (e) { threw = true; }
check('a still-loading style never throws out of the seat', !threw);
check('nothing installs while the style loads', added.sources.length === 0 && added.layers.length === 0);
check('the seat defers to style.load', retryEvent === 'style.load' && typeof retryFn === 'function');

map.loading = false;
retryFn();
check('the retry installs the crGlow source', added.sources.join() === 'crGlow');
check('the retry installs all five glow layers', added.layers.join() === 'cr-glow4,cr-glow5,cr-glow1,cr-glow2,cr-glow3');
seatCrGlow(map);
check('a second seat call is a no-op once the source stands', added.sources.length === 1 && added.layers.length === 5);

console.log(`proof-glow-seat-pre-style: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
