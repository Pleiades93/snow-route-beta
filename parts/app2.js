
// ===== MAP BOOT + LAYERS (fresh, MapLibre-native) =====
/** @type {Record<string,any>} */
const GL_STYLES = { day: PM_DAY, night: PM_NIGHT }; // both basemaps are Protomaps flavours embedded by pmstyles.js: a day/night switch is a local setStyle
const glStyleFor = /** @type {(night: boolean) => any} */ (night =>
  JSON.parse(JSON.stringify(GL_STYLES[night ? 'night' : 'day']))); // MapLibre rewrites a handed style's fields: the styles are never handed over directly, every map gets a copy
let glOk = false, mapNoteArmed = false, basemapDead = false, tilesOk = 0;
// bootMap() runs at bundle eval, under the splash intro; registrations replay via onMapReady
/** @type {any} */
let map = null;
const __onMap = /** @type {(() => void)[]} */ ([]);
/** @param {() => void} fn @returns {void} */
function onMapReady(fn) { if (map) fn(); else __onMap.push(fn); }
// Capture the token now and check it before the caller lands.
/** @param {any} token @param {(t: any) => boolean} isCurrent @returns {(land?: () => void) => boolean} */
function landIfCurrent(token, isCurrent) {
  return land => { if (!isCurrent(token)) return false; if (land) land(); return true; };
}
/** @type {any} */
let __libWait = null;
/** @returns {void} */
function bootMap() {
  if (map) return;
  (/** @type {any} */ (window)).__bootAt = Date.now();
  if (typeof maplibregl === 'undefined') { waitForLib(); return; }
  map = new maplibregl.Map({ container: 'map', style: glStyleFor(isNight()), attributionControl: false, fadeDuration: 200, pixelRatio: dpPixelRatio(), maxTileCacheSize: 200, maxTileCacheZoomLevels: 6, cancelPendingTileRequestsWhileZooming: false, minZoom: 8, maxZoom: 19, maxPitch: 60 }); // Beta 1.230: the canvas ratio comes from the device profile (app1) - on Android the applied tier's ratio (the boot starts from the stored hint, the boot grade lands it at the first idle), everywhere else dpPixelRatio() answers the literal 2 this constructor carried through 1.229, so an iPhone's map is built exactly as before (drive131's W1 reads the live value)
  map.setCenter(routeBox ? [(routeBox.w + routeBox.e) / 2, (routeBox.s + routeBox.n) / 2] : [-79.57, 43.82]); map.setZoom(12); // an area view until a route is chosen (loadRoute frames it); no route is baked in
  setTimeout(() => { if (!tilesOk) { basemapDead = true; noteMapState(); } }, 9000);
  for (const fn of __onMap) fn();
  __onMap.length = 0;
  if (routeLoaded && window.GLP) window.GLP.rebuildRoute(); // a pick made while the library was late skipped its rebuild in loadRoute; redo it before the style loads
  if (routeLoaded) goHomeView(); // a pick made during the wait was never framed either; frame it now
} // tiles melt in (200 ms); ratio 2 = 4/9 the pixels, the fluidity win; full gestures stay on
// the library no longer blocks the bundle: boot waits for it here; one that never comes fails loudly
/** @returns {void} */
function waitForLib() {
  if (__libWait) return;
  const t0 = Date.now(); let failed = false;
  __libWait = setInterval(() => {
    if (typeof maplibregl !== 'undefined') { clearInterval(__libWait); __libWait = null; bootMap(); return; }
    if (!failed && Date.now() - t0 >= 15000) { failed = true; basemapDead = true; noteMapState(); liftChromeHold(); showBanner('Map failed to load', 'Streets, GPS and marking still work - check your connection'); }
  }, 120);
}
// Zoom keeps loading tiles so levels appear progressively, not abruptly at the end. One-line revert: drop the constructor option.
/** @type {RouteBox|null} */
let routeBox = null; // the pack's box, set by buildGeometry on every load; null before any pick and for an empty pack
// the maps-failing notice is persistent state, not a pop-up: it shows while the map is dead and clears on recovery
/** @returns {void} */
function noteMapState() { if ((mapNoteArmed && !glOk) || basemapDead) showSurface($('mapNote')); else hideSurface($('mapNote')); }
setTimeout(() => { if (!glOk) { mapNoteArmed = true; noteMapState(); } }, 15000);
onMapReady(() => map.on('error', /** @type {(e: any) => void} */ (e => { if (!glOk && e && e.error && /fetch|Failed/i.test(e.error.message || '') && !mapNoteArmed) { mapNoteArmed = true; noteMapState(); } })));
// proof the basemap is drawing: the moment a tile lands after an outage, the death notice clears itself
onMapReady(() => map.on('sourcedata', /** @type {(e: any) => void} */ (e => { if (e.dataType === 'source' && e.sourceId === 'protomaps' && e.tile) { tilesOk++; if (basemapDead) { basemapDead = false; noteMapState(); } } })));
/** @type {string[]} */
const ROUTE_TILE_NAMES = []; // every street's name as the tiles spell it (drives the exclusion in glUnifyLabels); pack data, refilled per load
// Andrew's standard short suffixes, for tight seats only
const DISP_SUFFIX = /** @type {Record<string, string>} */ ({ Boulevard: 'Blvd', Avenue: 'Ave', Street: 'St', Road: 'Rd', Drive: 'Dr', Crescent: 'Cres', Court: 'Ct', Lane: 'Ln', Place: 'Pl' });
/** @param {string} full @returns {string} */
function suffixShort(full) { // the tight-space form of a full name: only the suffix shortens
  const m = /\s+(Boulevard|Avenue|Street|Road|Drive|Crescent|Court|Lane|Place)$/.exec(full);
  return m ? full.slice(0, m.index) + ' ' + DISP_SUFFIX[m[1]] : full;
}
/** @type {{ sig: string, map: Map<string, string> }} */
let dispCache = { sig: '', map: new Map() };
/** @returns {Map<string, string>} */
function dispPairs() { // key -> full name, paired from the tile spellings by the short-name rule
  const sig = ROUTE_TILE_NAMES.join('|') + '#' + STREETNAMES.join('|');
  if (dispCache.sig === sig) return dispCache.map;
  const map = new Map();
  for (const t of ROUTE_TILE_NAMES) { // a spelling that is itself a street key names its own street only
    if (STREETNAMES.indexOf(t) >= 0) continue;
    const k = shortStreetName(t); if (!map.has(k) || (map.get(k) === k && t !== k)) map.set(k, t); }
  dispCache = { sig, map };
  return map;
}
/** @param {string} n @returns {string} */
function dispName(n) { return dispPairs().get(n) || n; } // display form of a street key: its full name, else the key itself
/** @param {string} n @returns {string} */
function dispFitName(n) { return suffixShort(dispName(n)); } // the tight-space display form of a street key
const SELNAME_GAP_PX = 30; // empty seat the selection title must keep beside the note button
/** @type {any} */
let selMeasureCtx = null;
/** @param {string} name @returns {string} */
function selNameText(name) { // full name unless it crowds the note button; then that street's fit form alone
  const full = dispName(name);
  try {
    const el = /** @type {any} */ ($('selName')), cs = /** @type {any} */ (getComputedStyle(el));
    if (!selMeasureCtx) selMeasureCtx = document.createElement('canvas').getContext('2d');
    if (!selMeasureCtx) return dispFitName(name);
    selMeasureCtx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    return selMeasureCtx.measureText(full).width <= el.clientWidth - SELNAME_GAP_PX ? full : dispFitName(name);
  } catch (e) { return dispFitName(name); }
}
const ROUTE_LABEL_ZOOM = 15.2; // the one handover threshold: titles cap here, the route clones start here
/** @param {any} m @param {any} _ctx @returns {void} */
function addRouteTitles(m, { newStack, data, ids, fontStack }) { // the naming owner builds the title layers (engine passes its stack context through the host hook)
  if (newStack) m.addSource('labelpts', { type: 'geojson', data }); // created once per stack; a route switch rewrites it through the unify pass alone
  const PT_MIN = [13.7, 13.35, 13.0, 12.6];
  for (const [index, id] of ids.entries()) {
    const t = index + 1;
    if (!m.getLayer(id)) {
      m.addLayer({ id, type: 'symbol', source: 'labelpts', minzoom: PT_MIN[t - 1], maxzoom: ROUTE_LABEL_ZOOM, filter: ['==', ['get', 'tier'], t], layout: { 'text-field': ['get', 'name'], 'text-font': fontStack,
        'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10, 14.6, 10.5, 16.2, 12, 19, 13.5], 'text-padding': 1, 'text-anchor': 'center', 'text-radial-offset': 0,
        'symbol-sort-key': ['-', ['get', 'len']], 'text-allow-overlap': false }, paint: { 'text-color': isNight() ? '#e8e8e8' : '#333333',
        'text-halo-color': isNight() ? 'rgba(0,0,0,.8)' : 'rgba(255,255,255,.9)', 'text-opacity': ['interpolate', ['linear'], ['zoom'], 12.59, 0, 12.62, 1],
        'text-opacity-transition': { duration: 0, delay: 0 }, 'text-halo-width': 1.4 } });
    }
  }
}
/** @param {any} _ctx @returns {void} */
function glUnifyLabels({ m, stack, routeData }) { // BASEMAP LABEL UNIFICATION: the day and night styles are two different ready-made maps
  // on every restack, normalize every basemap text layer (typeface, size curve per kind); route layers are never touched
  try {
    const titlesOn = typeof ROUTE_TITLES_ON !== 'undefined' && !!ROUTE_TITLES_ON; // the source-only switch (flags.js): titles exist only when it is on
    if (stack && titlesOn) addRouteTitles(m, stack);
    if (routeData && m.getSource('labelpts')) m.getSource('labelpts').setData(routeData);
    const glyphs = (m.getStyle() && m.getStyle().glyphs) || '';
    const font = glyphs.indexOf('versatiles') >= 0 ? ['noto_sans_regular'] : ['Noto Sans Regular'];
    const SIZE = /** @type {Record<string,any[]>} */ ({
      road: ['interpolate', ['linear'], ['zoom'], 12, 10, 15, 13, 18, 15],
      place: ['interpolate', ['linear'], ['zoom'], 8, 12, 12, 14, 16, 16],
      water: ['interpolate', ['linear'], ['zoom'], 10, 11, 15, 13],
      other: ['interpolate', ['linear'], ['zoom'], 15, 10, 18, 12]
    });
    // route names get their own label-layer copies (from 15.2, no fade): a filter cannot key on zoom
    const spec = (typeof isNight === 'function' && isNight()) ? PM_NIGHT : PM_DAY;
    const eq = /** @type {(a: any, b: any) => boolean} */ ((a, b) => JSON.stringify(a) === JSON.stringify(b));
    const setL = /** @type {(id: string, k: string, v: any) => void} */ ((id, k, v) => {
      if (!eq(m.getLayoutProperty(id, k), v)) m.setLayoutProperty(id, k, v); }); // no-op guards: this pass runs on every stack build, and a mutation re-triggers symbol placement - skip matches
    const setP = /** @type {(id: string, k: string, v: any) => void} */ ((id, k, v) => { if (!eq(m.getPaintProperty(id, k), v)) { try { m.setPaintProperty(id, k, v); } catch (e2) {} } });
    // kind filters are authored in legacy form: rebuilt as expressions, or any combined filter is rejected whole
    const convF = /** @type {(f: any) => any} */ (f => (Array.isArray(f) && f[0] === 'in' && typeof f[1] === 'string') ? ['in', ['get', f[1]], ['literal', f.slice(2)]] : f);
    const handover = titlesOn && !(typeof creating !== 'undefined' && creating);
    const routeF = ['in', ['get', 'name'], ['literal', ROUTE_TILE_NAMES]], baseIds = ['roads_labels_major', 'roads_labels_minor'];
    for (const baseId of baseIds) {
      const cloneId = baseId + '-route';
      if (m.getLayer(cloneId)) { try { m.removeLayer(cloneId); } catch (e2) {} } // rebuilt below in the handover state, gone in every other
      if (handover) {
        const specL = (/** @type {any[]} */ ((spec.layers || []))).find(idEq(baseId));
        if (specL) {
          const clone = JSON.parse(JSON.stringify(specL));
          clone.id = cloneId; clone.minzoom = ROUTE_LABEL_ZOOM; clone.maxzoom = 24;
          const baseF0 = specL.filter ? convF(specL.filter) : null;
          clone.filter = baseF0 ? ['all', baseF0, routeF] : routeF;
          const live = /** @type {any[]} */ (m.getStyle().layers); const at = live.findIndex(idEq(baseId));
          const beforeId = at >= 0 && live[at + 1] ? live[at + 1].id : undefined; // the clone seats right after its base, so a remove-and-rebuild restores the same layer order
          try { m.addLayer(clone, beforeId); } catch (e2) {}
        }
      }
    }
    for (const L of m.getStyle().layers) {
      if (L.type !== 'symbol' || !L.layout || !L.layout['text-field'] || !L['source-layer']) continue;
      const sl = L['source-layer'], id = L.id || '';
      let kind = 'other';
      if (sl === 'street_labels' || sl === 'streets_polygons_labels' || sl === 'roads' || id.indexOf('roadname') === 0 || id.indexOf('label-street') === 0 || id.indexOf('label-motorway') === 0) kind = 'road';
      else if (sl === 'place_labels' || sl === 'places' || sl === 'boundary_labels' || id.indexOf('place_') === 0 || id.indexOf('label-place') === 0 || id.indexOf('label-boundary') === 0) kind = 'place';
      else if (sl.indexOf('water') === 0 || id.indexOf('water') === 0) kind = 'water';
      setL(L.id, 'text-font', font);
      setL(L.id, 'text-size', SIZE[kind]);
      if (typeof isNight === 'function' && isNight()) {
        // night names lift to one calm light grey with a dark edge: native colours vanish on dark roads
        setP(L.id, 'text-color', '#ccd6df'); setP(L.id, 'text-halo-color', 'rgba(8,10,14,0.9)'); setP(L.id, 'text-halo-width', 1.3);
      }
      if (kind === 'place' && (sl === 'place_labels' || sl === 'places')) {
        // a gate buried in the hamlet filter relaxes to 9, agreeing with the PLACE_EARLY zooms applied before this hook
        if (L.filter) {
          const relax = /** @type {(f: any) => any} */ (f => Array.isArray(f) ? f.map((x, i) => (i === 2 && f[0] === '>=' && Array.isArray(f[1]) && f[1][0] === 'zoom' && typeof x === 'number' && x > 9) ? 9 : relax(x)) : f);
          const nf = relax(L.filter);
          if (JSON.stringify(nf) !== JSON.stringify(L.filter)) m.setFilter(L.id, nf);
        }
      }
      if (kind === 'road') {
        const isClone = id === 'roads_labels_major-route' || id === 'roads_labels_minor-route';
        const isBase = baseIds.includes(id);
        const minZoom = isClone ? ROUTE_LABEL_ZOOM : 13;
        if ((L.minzoom || 0) !== minZoom || (L.maxzoom === undefined ? 24 : L.maxzoom) !== 24) m.setLayerZoomRange(L.id, minZoom, 24); // guard: same no-op rule as setL/setP
        // LABEL RULE: titles name the route below 15.2; clones take route names over from 15.2
        setL(L.id, 'symbol-spacing', 250); // Andrew re-picked 250 on 2026-11-24: names repeat sooner when zoomed in.
        if (isBase) {
          // the target follows the handover state: creating or titles off lifts the exclusion (every street named)
          const specL = (/** @type {any[]} */ ((spec.layers || []))).find(idEq(id));
          const baseF = specL && specL.filter ? convF(specL.filter) : null;
          const exclF = ['!', ['in', ['get', 'name'], ['literal', ROUTE_TILE_NAMES]]];
          const targetF = handover ? (baseF ? ['all', baseF, exclF] : exclF) : baseF;
          if (!eq(L.filter, targetF)) { try { m.setFilter(L.id, targetF); } catch (e2) {} } // guard
        }
        if ((isBase || isClone) && !(typeof isNight === 'function' && isNight())) {
          // day names darken to the label ink with a light edge (stock names wash out over route lines)
          setP(L.id, 'text-color', '#333333'); setP(L.id, 'text-halo-color', 'rgba(255,255,255,.92)'); setP(L.id, 'text-halo-width', 1.5);
        }
      }
    }
  } catch (e) { /* a style without label layers has nothing to normalize */ }
}
const CR_ROUTE_LAYERS = GLP.layers.stack; // the hide list is the engine's stack via GLP.layers, never hand-kept: proof-1264 fails on any gap
/** @type {[string, string][]|null} */
let crHiddenLayers = null; // [[id, visibilityBefore], ...] recorded on the first hide; null = backdrop off
/** @param {any} m @returns {boolean} */
function routeBackdropNeedsHide(m) { // a restack can add a visible layer after the snapshot, recorded or not: either re-fires the hide
  return crHiddenLayers && CR_ROUTE_LAYERS.some(id => { try { return m.getLayer(id) && (m.getLayoutProperty(id, 'visibility') || 'visible') !== 'none'; } catch (e) { return false; } });
}
/** @param {any} m @param {boolean} on @param {() => void} updatePois @returns {void} */
function setRouteBackdrop(m, on, updatePois) { // the creation backdrop's hide/restore, owned here with the naming it flips
  const visPair = /** @type {(id: string) => [string, string]} */ ((id) => [id, m.getLayoutProperty(id, 'visibility') || 'visible']); // a snapshot records the layer's live visibility (the live value is the natural one now)
  if (on) {
    if (!crHiddenLayers) crHiddenLayers = [];
    // a route layer landing after the snapshot joins the record here, so the hide covers its first frame
    for (const id of CR_ROUTE_LAYERS) { try { if (m.getLayer(id) && !crHiddenLayers.some(pair => pair[0] === id)) crHiddenLayers.push(visPair(id)); } catch (e) {} }
    for (const pair of crHiddenLayers) { try { m.setLayoutProperty(pair[0], 'visibility', 'none'); } catch (e) {} }
  } else {
    if (crHiddenLayers) { for (const pair of crHiddenLayers) { try { if (m.getLayer(pair[0])) m.setLayoutProperty(pair[0], 'visibility', pair[1]); } catch (e) {} } crHiddenLayers = null; }
  }
  updatePois();
  // the backdrop flip is the naming flip: creating lifts the route-name exclusion; exit returns it
  glUnifyLabels({ m });
}
/** @returns {void} */
function addReferenceLayers() {
  const feats = [];
  for (const name of Object.keys(REFERENCE)) { if (name === 'Village Green' || name === 'Ott' || name === 'West link') continue; // all reference lines are off the map (duplicates or over-traces); the data stays, nothing draws
    // reference shape: { name: [segment, ...] }; the {name, pts} misread threw per style-ready, killing queued layers
    const segs = REFERENCE[name]; for (const seg of segs) feats.push({ type: 'Feature', properties: { refName: name }, geometry: { type: 'LineString', coordinates: swapLatLng(seg) } }); }
  if (map.getSource('ref')) { map.getSource('ref').setData({ type: 'FeatureCollection', features: feats }); return; } // a switch re-points the source at the new pack's reference features (never the old route's)
  map.addSource('ref', { type: 'geojson', data: { type: 'FeatureCollection', features: feats } });
  map.addLayer({ id: 'ref-line',
    type: 'line',
    source: 'ref',
    filter: ['has', 'refName'],
    layout: { 'line-cap': 'round' },
    paint: { 'line-color': isNight() ? '#aab4c0' : '#8a929c', 'line-width': 3, 'line-opacity': 0.55, 'line-dasharray': [2, 1.6] } },
    map.getLayer('t1-casing') ? 't1-casing' : undefined);
}
/** @returns {AppElement} */
function makeBeamImage() { // the beam is a fan (strong at the dot, fading, soft-skirted); two passes fake the missing blur
  const S = 512, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const x = cv.getContext('2d'), c = S / 2;
  const pass = /** @type {(halfDeg: number, len: number, a0: number) => void} */ ((halfDeg, len, a0) => {
    const g = x.createRadialGradient(c, c, 0, c, c, len);
    g.addColorStop(0, 'rgba(44,74,210,' + a0 + ')');
    g.addColorStop(0.55, 'rgba(44,74,210,' + (a0 * 0.55).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(44,74,210,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(c, c);
    const h = -Math.PI / 2, hd = halfDeg * Math.PI / 180;
    x.arc(c, c, len, h - hd, h + hd); x.closePath(); x.fill();
  });
  pass(48, 238, 0.13); pass(38, 238, 0.22); pass(29, 238, 0.34); // three nested fans: the steps between them are small enough to read as one soft edge
  return cv;
}
/** @returns {void} */
function ensureGpsBeamImage() {
  // raw ImageData: handing over the canvas element throws 'mismatched image size' and killed this layer batch silently
  if (!map.hasImage('beam-img')) { const bcv = makeBeamImage(); map.addImage('beam-img', bcv.getContext('2d').getImageData(0, 0, bcv.width, bcv.height), { pixelRatio: 2 }); }
}
/** @returns {void} */
function addGpsUnderlayLayers() {
  map.addLayer({ id: 'gps-beam', type: 'symbol', source: 'gps', filter: ['==', ['get', 'k'], 'beam'],
    layout: { 'icon-image': 'beam-img', 'icon-size': 0.62, 'icon-rotate': ['get', 'rot'],
      'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map',
      'icon-anchor': 'center',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true } });
  // gradient fan symbol, painted under the accuracy ring and the dot
  map.addLayer({ id: 'gps-ring', type: 'fill', source: 'gps', filter: ['==', ['get', 'k'], 'ring'], paint: { 'fill-color': '#2c4ad2', 'fill-opacity': 0.12 } });
  map.addLayer({ id: 'gps-ring-line', type: 'line', source: 'gps', filter: ['==', ['get', 'k'], 'ring'], paint: { 'line-color': '#2c4ad2', 'line-width': 1.5, 'line-opacity': 0.5 } });
}
/** @returns {any} */
function createGpsPuckLayer() {
  return {
    id: 'gps-puck-shader', type: 'custom', _prog: null, _buf: null, _aPos: -1, _u: {},
    /** @param {any} m @param {any} gl @returns {void} */
    onAdd(m, gl) {
      const sh = /** @type {(type: any, src: string) => any} */ ((type,
        src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.log('PUCKSHADER compile failed: ' + gl.getShaderInfoLog(s)); return s; });
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, [
        'attribute vec2 a_pos;',
        'uniform vec4 u_rect;',
        'uniform float u_half;',
        'varying vec2 v_px;',
        'void main() { v_px = vec2(a_pos.x, -a_pos.y) * u_half; gl_Position = vec4(u_rect.xy + a_pos * u_rect.zw, 0.0, 1.0); }'
      ].join('\n')));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, [
        'precision highp float;',
        'varying vec2 v_px;',
        'uniform float u_D;',
        'uniform float u_L;',
        'uniform float u_faceK;',
        'uniform float u_aa;',
        'float sdEllipse(vec2 p, vec2 r) {',
        '  vec2 rp = p / r; float l = length(rp);',
        '  if (l < 1e-5) return -min(r.x, r.y);',
        '  vec2 g = vec2(p.x / (r.x * r.x), p.y / (r.y * r.y)) / l;',
        '  return (l - 1.0) / max(length(g), 1e-5);',
        '}',
        'float sdExtr(vec2 p, float L, vec2 r) {',
        '  float cy = clamp(p.y, -L, 0.0);',
        '  return sdEllipse(vec2(p.x, p.y - cy), r);',
        '}',
        'vec4 over(vec4 dst, vec4 src) { return src + dst * (1.0 - src.a); }',
        'void main() {',
        '  float Rx = u_D * 0.5;',
        '  float Ry = max(u_D * u_faceK * 0.5, 0.6);',
        '  vec2 rF = vec2(Rx, Ry);',
        '  vec4 outc = vec4(0.0);',
        '  float dSh = sdExtr(v_px - vec2(0.0, u_D * 0.10 + 1.5), u_L, rF * 1.05);',
        '  float aSh = 0.30 * (1.0 - smoothstep(-u_D * 0.10, u_D * 0.10, dSh));',
        '  outc = over(outc, vec4(vec3(0.0) * aSh, aSh));',
        '  float dW = sdExtr(v_px, u_L, rF);',
        '  float aW = 1.0 - smoothstep(-u_aa, u_aa, dW);',
        '  float grad = clamp((v_px.y + u_L + Ry) / max(2.0 * Ry + u_L, 1.0), 0.0, 1.0);',
        '  vec3 wallCol = mix(vec3(0.985), vec3(0.795, 0.83, 0.885), grad);',
        '  outc = over(outc, vec4(wallCol * aW, aW));',
        '  float dF = sdEllipse(v_px - vec2(0.0, -u_L), rF);',
        '  float aF = 1.0 - smoothstep(-u_aa, u_aa, dF);',
        '  vec3 rimCol = mix(vec3(1.0), vec3(0.95, 0.96, 0.985), clamp((v_px.y + u_L + Ry) / max(2.0 * Ry, 1.0), 0.0, 1.0));',
        '  outc = over(outc, vec4(rimCol * aF, aF));',
        '  float dC = sdEllipse(v_px - vec2(0.0, -u_L), rF * 0.62);',
        '  float aC = 1.0 - smoothstep(-u_aa, u_aa, dC);',
        '  outc = over(outc, vec4(vec3(0.173, 0.290, 0.824) * aC, aC));',
        '  gl_FragColor = outc;',
        '}'
      ].join('\n')));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.log('PUCKSHADER link failed: ' + gl.getProgramInfoLog(prog));
      this._prog = prog;
      this._buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this._buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this._aPos = gl.getAttribLocation(prog, 'a_pos');
      for (const n of ['u_rect', 'u_half', 'u_D', 'u_L', 'u_faceK', 'u_aa']) this._u[n] = gl.getUniformLocation(prog, n);
    },
    /** @param {any} gl @param {any} matrix @returns {void} */
    render(gl, matrix) {
      if (!dispPos || !this._prog) return;
      const cnv = map.getCanvas();
      const cssW = cnv.clientWidth, cssH = cnv.clientHeight;
      if (!cssW || !cssH || !cnv.width) return;
      const dev = cnv.width / cssW;
      const pt = map.project([/** @type {number[]} */ (dispShownPos())[1], /** @type {number[]} */ (dispShownPos())[0]]); // the puck centres on the rendered point: under the stillness hold that is the held point, still at rest
      const D = 0.054 * cssW * dev;
      const pitch = map.getPitch() * Math.PI / 180;
      const faceK = Math.max(0.30, Math.pow(Math.cos(pitch), 1.47));
      const L = 0.14 * D * Math.min(1, Math.sin(pitch) / Math.sin(Math.PI / 3));
      const half = D * 0.95;
      const nx = (pt.x * dev / cnv.width) * 2 - 1;
      const ny = 1 - (pt.y * dev / cnv.height) * 2;
      const prevProg = gl.getParameter(gl.CURRENT_PROGRAM); const prevBuf = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      const prevBlend = gl.getParameter(gl.BLEND); const prevDepth = gl.getParameter(gl.DEPTH_TEST);
      const prevDepthMask = gl.getParameter(gl.DEPTH_WRITEMASK); const prevStencil = gl.getParameter(gl.STENCIL_TEST);
      const prevScissor = gl.getParameter(gl.SCISSOR_TEST); const prevSrc = gl.getParameter(gl.BLEND_SRC_RGB);
      const prevDst = gl.getParameter(gl.BLEND_DST_RGB);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.SCISSOR_TEST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this._prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._buf);
      gl.enableVertexAttribArray(this._aPos);
      gl.vertexAttribPointer(this._aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform4f(this._u.u_rect, nx, ny, half / cnv.width * 2, half / cnv.height * 2);
      gl.uniform1f(this._u.u_half, half);
      gl.uniform1f(this._u.u_D, D);
      gl.uniform1f(this._u.u_L, L);
      gl.uniform1f(this._u.u_faceK, faceK);
      gl.uniform1f(this._u.u_aa, Math.max(1.0, dev * 0.6));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(this._aPos);
      gl.bindBuffer(gl.ARRAY_BUFFER, prevBuf);
      gl.useProgram(prevProg);
      gl.blendFunc(prevSrc, prevDst);
      if (!prevBlend) gl.disable(gl.BLEND);
      if (prevDepth) gl.enable(gl.DEPTH_TEST);
      gl.depthMask(prevDepthMask);
      if (prevStencil) gl.enable(gl.STENCIL_TEST);
      if (prevScissor) gl.enable(gl.SCISSOR_TEST);
    },
    /** @param {any} m @param {any} gl @returns {void} */
    onRemove(m, gl) { if (this._prog) gl.deleteProgram(this._prog); if (this._buf) gl.deleteBuffer(this._buf); this._prog = null; }
  };
}
/** @returns {void} */
function addGpsLayers() {
  if (map.getSource('gps')) return;
  map.addSource('gps', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  ensureGpsBeamImage(); addGpsUnderlayLayers(); map.addLayer(createGpsPuckLayer()); // one WebGL layer: a quad on project(dispPos) per frame, shader-shaped, depth off (buildings never cover it)
}
// no trail layer: his trail is the streets marked done; the stored trail is a distance fallback only
function fontSyms() { return (/** @type {any[]} */ ((map.getStyle().layers || []))).filter(l => l.type === 'symbol' && l.layout && l.layout['text-font']); } // the basemap's symbol layers that carry a text font
/** @param {any} l @returns {boolean} */ function notoStack(l) { return /noto/i.test(l.layout['text-font'].join(' ')); }
/** @returns {void} */
function pickFontFromStyle() { // adopt a NOTO stack from the CURRENT basemap for our route labels
  // a guessed stack renders NO text: prefer a stack the style itself carries and mentions Noto
  try {
    const syms = fontSyms();
    const notoRoad = syms.find(l => /road|highway|street|label/i.test(l.id) && notoStack(l));
    const notoAny = syms.find(notoStack);
    const road = syms.find(l => /road|highway|street|label/i.test(l.id));
    const pick = (notoRoad || notoAny || road || syms[0] || {}).layout && (notoRoad || notoAny || road || syms[0]).layout['text-font'];
    if (pick && window.GLP) window.GLP.setFont(pick);
  } catch (e) { /* keep the default stack */ }
}
/** @returns {void} */
function onStyleReady() {
  glOk = true; noteMapState();
  pickFontFromStyle();
  if (routeLoaded && window.GLP && !map.getSource('centres')) window.GLP.init(map, GL_HOST);
  else if (routeLoaded && window.GLP) window.GLP.sync();
  for (const fn of [addReferenceLayers, addGpsLayers]) { try { fn(); } catch (e) { /* one bad layer must never kill the rest of the stack (the REFERENCE throw hid the GPS dot until 2026-10-30) */ } }
  pushGps(); if (routeLoaded) refreshAll(); // before a route is chosen the map is basemap-only: no route paint, no streets list, no count
}
onMapReady(() => map.on('load', onStyleReady));
let restackArmed = false;
/** @returns {void} */
function setBasemap() {
  map.setStyle(glStyleFor(isNight()), { diff: false }); // never a diff: a diff keeps errored tiles, so recovery never re-requested the basemap; a switch rebuilds fully
  if (restackArmed) return;
  restackArmed = true;
  let running = false, retryQueued = false;
  const go = () => {
    if (!restackArmed || running) return;
    running = true;
    try { onStyleReady(); }
    catch (e) { // style not ready: stay armed and retry - retiring the guard here lost the whole stack
      running = false;
      if (!retryQueued) { retryQueued = true; setTimeout(() => { retryQueued = false; go(); }, 3000); }
      return;
    }
    running = false; restackArmed = false; map.off('styledata', waiter);
  };
  const waiter = () => { // prototype swap rule: restack as soon as the new style actually has layers and our sources are gone
    const st = map.getStyle();
    if (st && st.layers && st.layers.length && !map.getSource('centres')) go();
  };
  map.once('style.load', go); // fast path
  map.on('styledata', waiter); // the reliable path
  setTimeout(go, 12000);       // last resort (go is guarded; onStyleReady is idempotent)
}

// ===== SELECTION + CHIPS =====
/** @type {{ name: string, idx: number, anchor: LatLng }|null} */
let sel = null; // {name, idx, anchor:[lat,lng]}
/** @type {{ name: string, idx: number, anchor: LatLng }[]} */
let selSet = []; // every stretch currently selected; sel/selStretch stay the anchor entry (last tapped) that positions the chips
/** @type {{ name: string, idx: number }|null} */
let selStretch = null; // {name, idx} — the paint engine reads this global in syncSel()
let swallowClickUntil = 0;
/** @param {number} ms @returns {void} */
function spendTap(ms) { swallowClickUntil = Date.now() + ms; } // app2 is the sole writer of its tap-swallow variable: others spend a tap through this setter only
/** @param {LatLng} p @returns {{ x: number, y: number }} */
function projLL(p) { return map.project([p[1], p[0]]); }
/** @param {AppPoint} p @param {AppPoint} a @param {AppPoint} b @returns {number} */
function ptSegDistPx(p, a, b) { const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy;
let t = L2 ? ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2 : 0;
t = Math.max(0, Math.min(1, t));
return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}
/** @param {{ x: number, y: number }} pt @returns {{ name: string|null, d: number }} */
function nearestStreet(pt) { let best = null, bd = Infinity;
for (const n of STREETNAMES) for (const seg of ROADS[n]) for (let i = 1; i < seg.length; i++) { const d = ptSegDistPx(pt, projLL(seg[i - 1]), projLL(seg[i])); if (d < bd) { bd = d; best = n; } } return { name: best, d: bd };
}
/** @param {string} name @param {AppPoint} pt @returns {{ idx: number, d: number }} */
function nearestStretch(name, pt) { let bi = 0, bd = Infinity;
STRETCH[name].parts.forEach((part, idx) => { for (let i = 1; i < part.length; i++) { const d = ptSegDistPx(pt, projLL(part[i - 1]), projLL(part[i])); if (d < bd) { bd = d; bi = idx; } } });
return { idx: bi, d: bd };
}
/** @param {string} name @param {number} idx @param {LatLng} anchorLL @returns {{ baseLL: LatLng, left: number[] }} */
function geoSideFrame(name, idx, anchorLL) {
  // side 0 = geographic left, side 1 = right (the engine's convention); returns the projection + left vector
  const part = STRETCH[name].parts[idx];
  const px = anchorLL[1] * MLNG, py = anchorLL[0] * MLAT;
  let best = { d: Infinity, gx: 0, gy: 0, lx: 0, ly: 0 };
  for (let i = 1; i < part.length; i++) {
    const ax = part[i - 1][1] * MLNG, ay = part[i - 1][0] * MLAT, bx = part[i][1] * MLNG, by = part[i][0] * MLAT;
    const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
    let t = ((px - ax) * vx + (py - ay) * vy) / L2; t = Math.max(0, Math.min(1, t));
    const gx = ax + vx * t, gy = ay + vy * t, d = Math.hypot(px - gx, py - gy);
    if (d < best.d) { const L = Math.sqrt(L2); best = { d, gx, gy, lx: -vy / L, ly: vx / L }; }
  }
  return { baseLL: [best.gy / MLAT, best.gx / MLNG], left: [best.lx, best.ly] }; // left = [east, north] unit
}
/** @returns {void} */
function clearChips() { $('chips').innerHTML = ''; }
const GROUP_PATH_JOIN_M = 20; // sections join into a drive when ends sit within this (true joins: 0 m; nearest non-join: 58.7 m)
/** @param {number} side @returns {number[]} */
function groupSideMap(side) { // a press toggles the driver's side along the tap-order drive, read off the anchor - not the raw side
  const n = selSet.length;
  const raw = selSet.map(() => side);
  if (n < 2) return raw;
  const ends = selSet.map(en => { const p = STRETCH[en.name].parts[en.idx]; return [p[0], p[p.length - 1]]; });
  const join = /** @type {({ a: number, b: number, d: number }|null)[]} */ ([null]); // join[k]: {a, b} = ends where selSet[k] joins selSet[k-1]; null = a new drive at k
  for (let k = 1; k < n; k++) {
    let best = null;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const d = distM(ends[k - 1][a], ends[k][b]); if (d <= GROUP_PATH_JOIN_M && (!best || d < best.d)) best = { a, b, d }; }
    join.push(best);
  }
  const drives = /** @type {number[][]} */ ([]);
  for (let k = 0; k < n; k++) { if (k === 0 || !join[k]) drives.push([]); drives[drives.length - 1].push(k); }
  const withDir = new Array(n).fill(null); // withDir[k]: section k is travelled as drawn; null = a single-section drive (no direction)
  for (const drv of drives) {
    if (drv.length < 2) continue;
    drv.forEach((k, pos) => {
      const enter = pos > 0 ? join[k].b : null;
      const exit = pos < drv.length - 1 ? join[k + 1].a : null;
      if (enter !== null && exit !== null) withDir[k] = enter === exit ? enter === 0 : (enter === 0 && exit === 1);
      else if (enter !== null) withDir[k] = enter === 0;
      else withDir[k] = exit === 1;
    });
  }
  let ai = selSet.findIndex(en => sel && en.name === sel.name && en.idx === sel.idx);
  if (ai < 0) ai = n - 1;
  if (withDir[ai] === null) return raw;
  const driverRight = withDir[ai] ? side === 1 : side === 0;
  return selSet.map((en, k) => { if (withDir[k] === null) return side; return driverRight ? (withDir[k] ? 1 : 0) : (withDir[k] ? 0 : 1); });
}
// a side reads done only when every stretch has the side this press would toggle on it (groupSideMap)
/** @param {number} side @returns {boolean} */
function groupSideDone(side) { const map = groupSideMap(side); return selSet.length > 0 && selSet.every((en, k) => !!(pieces[en.name][en.idx] & (map[k] ? 2 : 1))); }
/** @returns {void} */
function showChips() {
  clearChips();
  if (!sel) return;
  const wrap = $('chips');
  [0, 1].forEach(side => {
    const d = document.createElement('div');
    d.className = 'sideChip' + (groupSideDone(side) ? ' done' : '');
    d.dataset.side = side;
    d.innerHTML = '<button class="chipBtn" aria-label="mark side"></button>';
    d.querySelector('.chipBtn').addEventListener('click', ev => { ev.stopPropagation(); if (!tapGuard('chip' + side, ev)) return; togglePieceGroup(side); });
    wrap.appendChild(d);
  });
  positionChips();
}
/** @returns {void} */
function positionChips() {
  if (!sel || !map) return; // chips are placed by projection: with no map, throwing here would abort the rest of refreshSelUI
  const kids = $('chips').children; if (kids.length !== 2) return;
  const frame = geoSideFrame(sel.name, sel.idx, sel.anchor);
  const base = projLL(frame.baseLL);
  const probe = projLL([frame.baseLL[0] + frame.left[1] * 12 / MLAT, frame.baseLL[1] + frame.left[0] * 12 / MLNG]);
  let lx = probe.x - base.x, ly = probe.y - base.y; const LL = Math.hypot(lx, ly) || 1; lx /= LL; ly /= LL; // screen direction of geographic LEFT
  const cw = map.getCanvas().clientWidth, ch = map.getCanvas().clientHeight;
  // clamp the base point into the canvas first: clamping each chip independently squeezed them together at edges
  base.x = Math.max(62, Math.min(cw - 62, base.x)); base.y = Math.max(62, Math.min(ch - 62, base.y));
  [0, 1].forEach(side => {
    const sgn = side === 0 ? 1 : -1; // side 0 sits on geographic LEFT, side 1 on geographic RIGHT - the same sides the engine paints
    let dx = lx * sgn, dy = ly * sgn;
    let x = base.x + dx * 40, y = base.y + dy * 40;
    x = Math.max(22, Math.min(cw - 22, x)); y = Math.max(22, Math.min(ch - 22, y));
    kids[side].style.left = (x - 20) + 'px'; kids[side].style.top = (y - 20) + 'px';
    const done = groupSideDone(side);
    const btn = kids[side].querySelector('.chipBtn');
    const ang = Math.round(Math.atan2(dy, dx) * 180 / Math.PI);
    const ckey = done ? 'done' : 'a' + ang;
    if (btn.dataset.k !== ckey) { // positionChips runs on every map move: rebuild the SVG only when the picture changes (done state, arrow direction)
      btn.dataset.k = ckey;
      btn.innerHTML = done
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 L9.5 18 L20 6"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(' + ang + 'deg)"><path d="M4 12 H19 M13 5.5 L19.5 12 L13 18.5"/></svg>';
    }
  });
}
onMapReady(() => map.on('move', positionChips));
/** @returns {void} */
function refreshSelUI() { if (window.GLP) window.GLP.syncSel(); showChips(); renderPanel(); }
/** @param {string} name @param {number} idx @param {LatLng} anchor @returns {void} */
function selectStretch(name, idx, anchor) { selSet = [{ name, idx, anchor }]; sel = { name, idx, anchor }; selStretch = { name, idx }; refreshSelUI(); } // a fresh single selection (streets list, drives)
/** @param {string} name @param {number} idx @param {LatLng} anchor @returns {void} */
function tapStretch(name, idx, anchor) { // map taps ACCUMULATE: tapping a selected stretch removes just it; the anchor follows the last remaining selection
  const i = selSet.findIndex(en => en.name === name && en.idx === idx);
  if (i >= 0) selSet.splice(i, 1); else selSet.push({ name, idx, anchor });
  if (!selSet.length) { deselect(); return; }
  const top = selSet[selSet.length - 1];
  sel = { name: top.name, idx: top.idx, anchor: top.anchor }; selStretch = { name: top.name, idx: top.idx };
  refreshSelUI();
}
/** @returns {void} */
function deselect() { sel = null; selStretch = null; selSet = []; clearChips(); if (window.GLP) window.GLP.syncSel(); renderPanel(); }
onMapReady(() => map.on('click', /** @type {(e: any) => void} */ (e => {
  if (creating) return; // in the create flow, map taps pick streets for the DRAFT: they never mark the active route
  if (Date.now() < swallowClickUntil) return;
  const pt = map.project([e.lngLat.lng, e.lngLat.lat]);
  const near = nearestStreet(pt);
  const tol = (window.GLP && GLP.tapTolPx) ? GLP.tapTolPx(map.getZoom()) : 24;
  // tolerance comes from the engine (GLP.tapTolPx), following the widest paint at this zoom, floored at 24 px
  if (near.name && near.d <= tol) { const st = nearestStretch(near.name, pt); tapStretch(near.name, st.idx, [e.lngLat.lat, e.lngLat.lng]); }
  else deselect();
})));

// ===== MARKING (one finish path) =====
let saveWarned = false; // the storage-warning episode state: one warning per failure episode; resets on the next fully successful save
// the non-transactional path: saveAll plus the episode warning; the finish transaction calls saveAll with its own messaging
/** @returns {any} */
function saveAllWarned() { const r = saveAll();
  if (!r.ok) { if (!saveWarned) { saveWarned = true; showBanner('Not saving', (r.failedKey || 'Changes') + ' could not be saved - export a recovery backup now'); } }
  else saveWarned = false; return r; }
// callers that announce an outcome branch on the save result - since the storage-outcome object, that is the object
/** @returns {any} */
function finishChange() {
  const r = saveAllWarned();
  if (window.GLP) window.GLP.sync();
  renderPanel(); updateCount(); renderStreets(); syncWake(); return r;
}
// on failure, no outcome banner replaces the storage warning; if it already fired, 'not saved' is owed
/** @returns {any} */
function finishChangeMarked() { const wb = saveWarned; const r = finishChange(); if (!r.ok && wb) showBanner('Not saved'); return r; }
/** @param {string} name @param {number} idx @param {number} side @param {boolean} on @returns {any} */
function applyPiece(name, idx, side, on) { // mutation is BOARD.setSide; this wrapper fires completion feedback on the false-to-true flip, returns the name
  const t = BOARD.setSide(name, idx, side, on);
  if (t.completed) (/** @type {(name: any) => void} */ (onStreetComplete))(t.completed);
  return t.completed;
}
/** @param {string} name @param {number} idx @param {number} side @returns {void} */
function togglePiece(name, idx, side) {
  const bit = side ? 2 : 1;
  applyPiece(name, idx, side, !(pieces[name][idx] & bit));
  showChips(); finishChangeMarked();
}
/** @param {number} side @returns {void} */
function togglePieceGroup(side) { // one chip, selection: not-done-everywhere completes everywhere, done-everywhere clears; the side is the driver's (groupSideMap)
  if (!selSet.length) return;
  const on = !groupSideDone(side);
  const map = groupSideMap(side);
  selSet.forEach((en, k) => { applyPiece(en.name, en.idx, map[k], on); });
  showChips(); finishChangeMarked();
}
// the outcome is an OBJECT: {ok:false} is truthy, so branch on .ok, never the object
$('selAllBtn').addEventListener('click', ev => { if (!tapGuard('selAll', ev)) return; for (const en of selSet) for (const side of [0, 1]) { applyPiece(en.name, en.idx, side, true); } showChips(); finishChangeMarked(); });
$('selClearBtn').addEventListener('click', ev => { if (!tapGuard('selClear', ev)) return; deselect(); });
/** @param {string} name @param {string} via @param {any} [at] @returns {void} */
function markDone(name, via, at) { // mutation is BOARD.completeStreet: marked sides keep their real times, the rest inherit the completion moment
  const t = BOARD.completeStreet(name, via, at);
  if (t.flipped) (/** @type {(name: any) => void} */ (onStreetComplete))(name); // whole-street marking bypasses applyPiece: the completion feedback fires only on a real false-to-true flip here too
  finishChangeMarked(); // the total derives from the route's street list
}
/** @param {string} name @returns {void} */
function markUndone(name) { // the mutation is BOARD.clearStreet; the finish stays here
  BOARD.clearStreet(name);
  finishChangeMarked();
}
/** @param {string} name @param {boolean} done @returns {void} */
function markStreet(name, done) { if (done) markDone(name, 'tap'); else markUndone(name); showChips(); }
/** @returns {void} */
function renderPanel() { // one selection pop-up: header strip and multi-select pill are the same pop-up (pill glass, every action inside)
  const p = $('selPop');
  if (!sel) { hideSurface(p); return; }
  showSurface(p); // renderPanel no longer raises body.selOpen: its consumer is retired; the button holds its seat in every state
  const multi = selSet.length >= 2; // single and multi are the SAME size: same box, same two rows; only the words and buttons change
  $('selNote').style.display = multi ? 'none' : ''; // seated before the title measures: its width is the title's seat
  if (!multi) {
    $('selName').textContent = selNameText(sel.name);
    const total = STRETCH[sel.name].parts.length;
    const val = pieces[sel.name][sel.idx];
    const doneSides = (val & 1 ? 1 : 0) + (val & 2 ? 1 : 0);
    // concise: the chips on the map already show WHICH side
    $('selStatus').textContent = 'Stretch ' + (sel.idx + 1) + ' of ' + total + (streetComplete(sel.name) ? ' · street complete' : doneSides === 2 ? ' · both sides done' : doneSides === 1 ? ' · 1 of 2 sides done' : '');
  } else {
    $('selName').textContent = selSet.length + ' sections selected';
    let dn = 0; for (const en of selSet) { const v = pieces[en.name][en.idx]; dn += (v & 1 ? 1 : 0) + (v & 2 ? 1 : 0); }
    $('selStatus').textContent = dn + ' of ' + (selSet.length * 2) + ' sides done'; // multi carries the same second line a single does: the sides tally for the whole set
  }
  $('selStatus').style.display = '';
  $('selAllBtn').style.display = multi ? '' : 'none';
  $('selClearBtn').style.display = multi ? '' : 'none';
  const b = $('selBtn');
  b.style.display = multi ? 'none' : '';
  if (!multi) {
    if (streetComplete(sel.name)) { b.textContent = 'Mark not done'; b.className = 'notdone'; b.disabled = false; }
    else { b.textContent = 'Complete entire road'; b.className = ''; b.disabled = false; } // the button completes the whole road (markStreet) and says so: the label implied only the stretch
  }
}
$('selBtn').addEventListener('click', ev => { if (!sel || !tapGuard('selBtn', ev)) return; markStreet(sel.name, !streetComplete(sel.name)); });
$('selNote').addEventListener('click', ev => { if (!sel || !tapGuard('selNote', ev)) return; openNote(sel.name); });
/** @returns {void} */
function updateCount() {
  const n = STREETNAMES.filter(streetComplete).length;
  const tw = totalWorkM(); // the share's denominator, read once and guarded: an empty route divided by zero and read 'NaN%'
  const pct = tw > 0 ? Math.round(workDoneM() / tw * 100) : 0;
  // the meter fills with the same fraction the % uses; the total derives from the street list
  $('countTxt').textContent = n + ' of ' + STREETNAMES.length + ' · ' + pct + '%'; $('countFill').style.transform = 'scaleX(' + (tw > 0 ? workDoneM() / tw : 0) + ')';
  $('stats').textContent = statsLine();
  $('startBtn').style.display = runStart ? 'none' : '';
  $('cancelStartBtn').style.display = runStart ? '' : 'none'; // Cancel start is offered for the whole run: it erases the run's records, marks included
  $('resetBtn').style.display = runStart ? '' : 'none';
  $('count').style.visibility = runStart ? 'visible' : 'hidden'; // the done pill shows only while a clean runs; visibility only, its dock slot permanently reserved
}

// ===== LIST SHEET =====
let listFilter = 'primaries'; // the Streets filter is the route's two groups: Primaries (gold) or Secondaries (raspberry); Primaries is the opening view
/** @type {any} */
const NOTEEDIT = { // the note session owner: the editor's state and acts live here, not in the renderer
  openFor: null, // the street whose editor is open (the user's intent)
  edFor: null, // noteEdFor names the street whose editor is actually in the DOM: the draft's owner
  saveTimer: 0, // the pending debounced save; 0 = none armed
  raiseActive: false, // true while the sheet is at full because the editor raised it: a user's full sheet is never lowered
  /** @param {AppElement} el @returns {{ draft: string|null, draftFor: string|null }} */
  capture(el) { const openEd = el.querySelector('.noteEd textarea'); return { draft: openEd ? openEd.value : null, draftFor: openEd ? this.edFor : null }; },
  // the flush's result is kept: fresh failures ride the warning; a suppressed one is owed 'not saved'
  /** @param {string|null} draft @param {string|null} draftFor @returns {void} */
  flushSwitch(draft, draftFor) { clearTimeout(this.saveTimer); const wb = saveWarned; const r = setNoteText(draftFor, draft); if (!r.ok && wb) showBanner('Not saved'); },
  /** @param {string|null} draft @param {string|null} draftFor @returns {boolean} */
  flushRebuild(draft, draftFor) { clearTimeout(this.saveTimer); this.saveTimer = 0; return setNoteText(draftFor, draft).ok; }, // setNoteText returns an OBJECT: {ok:false} is truthy, so the flush returns .ok, never the object
  /** @param{string} n @param{AppElement} ta @param{AppElement} hint @param{() => void} paintNt @returns{void} */
  scheduleSave(n, ta, hint, paintNt) { hint.textContent = 'Saving…';
  clearTimeout(this.saveTimer);
  this.saveTimer = setTimeout(() => { const ok = setNoteText(n, ta.value); paintNt(); hint.textContent = ok.ok ? 'Saved ✓' : 'Not saved - Storage problem'; }, 400);
  }, // Beta 1.63 (audit F04): the hint tells the truth about the write
  // blur finalizes like the debounced save (same result, same hint): a failed blur save must say so
  /** @param{string} n @param{AppElement} ta @param{AppElement} hint @param{() => void} paintNt @returns{void} */
  saveNow(n, ta, hint, paintNt) { clearTimeout(this.saveTimer); const ok = setNoteText(n, ta.value); paintNt(); hint.textContent = ok.ok ? 'Saved ✓' : 'Not saved - Storage problem'; },
  /** @param {string} n @returns {void} */
  toggle(n) { this.openFor = this.openFor === n ? null : n; },
  /** @returns {void} */
  close() { this.openFor = null; },
  /** @returns {boolean} */
  collapse() { if (!this.openFor) return false; this.openFor = null; return true; },
  /** @returns {void} */
  reset() { this.openFor = null; this.edFor = null; if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = 0; } },
  /** @param {string} n @param {string|null} draft @param {string|null} draftFor @returns {string} */
  takeDraft(n, draft, draftFor) { this.edFor = n; if (draft !== null && draftFor === n) return draft; // live editor text survives rebuilds; a quarantined draft is never seated
    return noteTextOf(n); },
  /** @returns {void} */
  detach() { this.edFor = null; }
};
/** @type {{ sig: string, rows: Map<string,{ row: AppElement, paintNt: () => void }> }} */
let srowCache = { sig: '', rows: new Map() }; // rows kept between renders when the visible set is unchanged
/** @returns {void} */
function resetStreetsSession() { // app2's route-switch reset (called by resetSwitchSession): the session's reset knowledge lives here, with its state
  deselect(); // selection + chips + the engine's selection, through the one proven path
  NOTEEDIT.reset(); // the note editor's pending debounced save must never fire into the new route (its flush already happened via collapseNoteEditor)
  listFilter = 'primaries'; syncFilterTabs(false);
  srowCache = { sig: '', rows: new Map() };
  saveWarned = false; // the storage-warning episode belonged to the outgoing route's saves
}
/** @returns {void} */
function pickOpeningFilter() { // the Streets list opens on the group that has streets: a created route can hold no primaries
  listFilter = !PRIMARIES.size && STREETNAMES.length ? 'secondaries' : 'primaries'; syncFilterTabs(false);
}
/** @param {number} v @returns {string} */
function fmtLenM(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' m'; }
/** @param {string} n @returns {boolean} */
function streetHalf(n) { const p = pieces[n]; return Array.isArray(p) && !streetComplete(n) && p.some(nonZero); } // one side done: some bit set on some stretch, street not complete; list and Pace share this predicate
/** @param {string} n @returns {string} */
function srowClass(n) { return 'srow' + (streetComplete(n) ? ' done' : '') + (PRIMARIES.has(n) ? ' primary' : '') + (streetHalf(n) ? ' half' : ''); }
/** @param {string} n @returns {{ t: string, c: string }} */
function srowStatus(n) { // the status slot: completed keeps the full string; else 'completed', 'one side done', or an em dash
  const flag = (Array.isArray(notes[n]) && notes[n].some(f => f.k !== 'note' && f.k !== 'photo'))
    ? '⚑ ' : ''; // Array.isArray, not truthiness: a 'constructor' street would read the inherited member; a photo is not a flag
  const doneAt = streetComplete(n) && doneTimes[n] ? fmtWhen(doneTimes[n]) : '';
  if (doneAt) return { t: flag + 'done ' + doneAt + ' (' + fmtAgo(doneTimes[n]) + ')', c: 'st-done' };
  if (streetComplete(n)) return { t: flag + 'completed', c: 'st-done' };
  if (streetHalf(n)) return { t: flag + 'one side done', c: 'st-half' };
  return { t: flag + '–', c: 'st-todo' };
} // street-length display for the quiet line: whole metres, thousands separator, never kilometres
/** @returns {void} */
function renderStreets() { // tap a street's name area to open its note editor (auto-saves); the pin button flies to the street
  const el = $('streetList'); if (!el) return;
  const scroller = $('sheetBody'); const keepScroll = scroller ? scroller.scrollTop : 0; // a rebuild must not yank the list back to the top while he is working in it
  const { draft, draftFor } = NOTEEDIT.capture(el); // an in-progress note survives re-renders: the draft belongs to its street only, never another's editor
  if (draft !== null && draftFor && draftFor !== NOTEEDIT.openFor) NOTEEDIT.flushSwitch(draft, draftFor); // switching streets finalizes the old editor against ITS street first (a destroyed editor's blur is not guaranteed to fire)
  let noteFlushed = false, noteFlushFailed = false; // a same-street rebuild replaces the editor too: finalize its pending save here, synchronously, not by its timer
  if (draft !== null && draftFor && draftFor === NOTEEDIT.openFor && NOTEEDIT.saveTimer) { if (NOTEEDIT.flushRebuild(draft, draftFor)) noteFlushed = true; else noteFlushFailed = true; }
  const arr = STREETNAMES.filter(n => (listFilter === 'primaries') === PRIMARIES.has(n)); // the visible set is exactly the selected group (6 primaries or 28 secondaries on Route 5W)
  arr.sort((a, b) => ((PRIMARIES.has(a) ? 0 : 1) - (PRIMARIES.has(b) ? 0 : 1)) || a.localeCompare(b));
  // the fixed head rewrites per render from the dock pill's own state (Road km = side-metres / 2000)
  const stR = $('stRouteN'), stS = $('stRouteS');
  if (stR && stS) { stR.textContent = activeRoute ? activeRoute.name : ''; stS.textContent = (activeRoute && activeRoute.area ? ' · ' + activeRoute.area : '') + (runStart ? ' · clean in progress' : ' · not started'); }
  const stH = $('stHero');
  if (stH) { const tw = totalWorkM();
  stH.innerHTML = '<div class="stHeroN">' +
    STREETNAMES.filter(streetComplete).length +
    ' <span class="stHeroU">/ ' +
    STREETNAMES.length +
    ' streets</span></div><div class="stHeroL">streets completed so far</div><div class="stBar"><div class="stBarF" style="width:' +
    (tw > 0 ? (workDoneM() / tw * 100) : 0) +
    '%"></div></div><div class="stCaps"><span>' +
    (workDoneM() / 2000).toFixed(1) +
    ' km of road cleared</span><span>' +
    (tw / 2000).toFixed(1) +
    ' km total</span></div>';
  }
  const stGN = $('stGroupN'), stGC = $('stGroupC');
  // the list leads with the primaries (gold, cleaned first), then the secondaries (raspberry), alphabetical inside each colour
  if (stGN && stGC) { stGN.textContent = listFilter === 'primaries' ? 'PRIMARIES' : 'SECONDARIES'; stGC.textContent = ' · ' + arr.length + ' streets'; }
  // the shipped route always has both groups; a created route can empty one, and this renders its empty-group note
  if (!arr.length) { el.innerHTML = '<div style="padding:14px 4px;color:#8fa0b3">No streets in this group</div>'; srowCache = { sig: '', rows: new Map() }; return; }
  // unchanged set/order and no editor open: update in place; anything structural rebuilds fully
  const sig = listFilter + '|' + arr.join(',');
  if (!NOTEEDIT.openFor && sig === srowCache.sig && !el.querySelector('.noteEd')) {
    let okAll = srowCache.rows.size === arr.length;
    if (okAll) for (const n of arr) { const c = srowCache.rows.get(n); if (!c || c.row.parentElement !== el) { okAll = false; break; } }
    if (okAll) {
      for (const n of arr) { srowCache.rows.get(n).paintNt(); } // paintNt is the row painter (class, status, note icon, quiet line): the cache path just calls it
      if (scroller) scroller.scrollTop = keepScroll;
      kbSync(); // renders never touch the kb class: the keyboard owner (app4) reconciles
      return;
    }
  }
  el.innerHTML = '';
  srowCache = { sig, rows: new Map() };
  arr.forEach(n => {
    const d = document.createElement('div');
    d.className = srowClass(n);
    d.innerHTML = '<div class="dot"></div><div class="nwrap"><div class="nmrow"><div class="nm"></div><button class="sbtn sloc">Locate</button><span class="nmNote" style="display:none"></span></div><div class="nt"><span class="ntIco"></span><span class="ntTxt"></span></div></div><div class="tm"></div>'; // Beta 1.184: the pin rides INSIDE the name row, immediately right of the name; a note icon joins it only while the street carries note text; the COMPLETED pill is retired - its state folds into the status slot (srowStatus). Beta 1.228 (Andrew): the pin is a labelled 'Locate' pill now - same seat in the name row, same handler below, but a word instead of a bare glyph (the glyph was too small to hit cleanly, and its press read as the row's own)
    d.querySelector('.nm').textContent = dispName(n);
    const ntEl = d.querySelector('.nt');
    d.querySelector('.ntIco').innerHTML = ICONS.note; d.querySelector('.nmNote').innerHTML = ICONS.note; // glyphs ride the chosen pack (ICONS.*), re-stamped on a switch; the locate control is stamped with nothing
    const paintNt = () => { // one painter for row state: class, status, note icon, quiet line (length, or note text while it exists)
      d.className = srowClass(n);
      const st = srowStatus(n); const tmEl = d.querySelector('.tm'); tmEl.textContent = st.t; tmEl.className = 'tm ' + st.c;
      const t = noteTextOf(n);
      d.querySelector('.nmNote').style.display = t ? '' : 'none';
      if (t) { d.querySelector('.ntTxt').textContent = t; d.querySelector('.ntIco').style.display = ''; ntEl.style.display = ''; }
      else { d.querySelector('.ntTxt').textContent = fmtLenM(STRETCH[n].total); d.querySelector('.ntIco').style.display = 'none'; ntEl.style.display = ''; }
    };
    paintNt();
    d.querySelector('.sloc').addEventListener('click', e => {
      e.stopPropagation();
      if (!tapGuard('li' + n, e)) return;
      closeSheets();
      const c = STRETCH[n].line[Math.floor(STRETCH[n].line.length / 2)];
      map.flyTo({ center: [c[1], c[0]], zoom: Math.max(map.getZoom(), 15.5) });
      selectStretch(n, nearestStretch(n, projLL(c)).idx, c); // the stretch the camera actually centres: stretch 0 can sit off-screen on a long street
    });
    d.addEventListener('click', () => {
      NOTEEDIT.toggle(n);
      renderStreets(); // no focus call: tapping the note box himself is what opens the keyboard
    });
    el.appendChild(d);
    srowCache.rows.set(n, { row: d, paintNt });
    if (NOTEEDIT.openFor === n) {
      const ed = document.createElement('div');
      ed.className = 'noteEd';
      ed.innerHTML = '<div class="nedLbl"></div><textarea placeholder="Note for this street. E.g. driveway at #12 could not be cleaned, car blocking"></textarea><div class="nedActs"><button class="nedSave">Save note</button><button class="nedDone">Done</button><div class="nhint">Saves automatically</div></div>'; // Beta 1.184: the redesign editor furniture - a Note label and explicit Save/Done actions over the SAME autosave mechanism (Save flushes the same setNoteText call now; Done closes the editor, like tapping the row again)
      ed.querySelector('.nedLbl').textContent = 'Note'; // the street's name already heads its row: inside its own editor the label just says Note (Andrew's ruling)
      ed.insertBefore(buildPhotoSection(n), ed.querySelector('.nedActs')); // the photo section (app3's one builder) sits between the note text and the actions, as in the pop-up seat
      const ta = ed.querySelector('textarea');
      ta.value = NOTEEDIT.takeDraft(n, draft, draftFor);
      const recRow = buildDraftRecovery(n, ta); if (recRow) ed.insertBefore(recRow, ed.querySelector('.nedActs')); // a quarantined draft for this street is offered here, explicitly, never seated
      // a failed flush says so, never 'Saved': the editor tells the truth about the finalized save
      const hint = ed.querySelector('.nhint'); if (noteFlushFailed && n === draftFor) hint.textContent = 'Not saved - Storage problem'; else if (noteFlushed && n === draftFor) hint.textContent = 'Saved \u2713';
      const flush = () => { NOTEEDIT.saveNow(n, ta, hint, paintNt) /* write-safe: saveNow checks its write and paints the outcome in the hint */; };
      ta.addEventListener('input', () => { NOTEEDIT.scheduleSave(n, ta, hint, paintNt); });
      ta.addEventListener('blur', flush);
      ed.querySelector('.nedSave').addEventListener('click', flush);
      ed.querySelector('.nedDone').addEventListener('click', () => { NOTEEDIT.close(); renderStreets(); });
      el.appendChild(ed);
    }
  });
  if (scroller) scroller.scrollTop = keepScroll;
  if (!el.querySelector('.noteEd')) { NOTEEDIT.detach(); kbSync(); } // an editor removed by a rebuild reports to the owner (kbSync), or the kb state sticks on
  syncNoteSheetRaise(); // the editor's sheet raise follows the editor's existence on every render
}
/** @returns {void} */
function syncNoteSheetRaise() { // at full while an editor is open: only then can the region lift the field above the keyboard
  const sh = $('sheet'); if (!sh) return;
  if (NOTEEDIT.openFor && sh.classList.contains('open')) {
    if (!sh.classList.contains('full')) { SHEETS.setFull(sh, true); NOTEEDIT.raiseActive = true; }
  } else if (NOTEEDIT.raiseActive) {
    NOTEEDIT.raiseActive = false;
    if (sh.classList.contains('open')) SHEETS.setFull(sh, false);
  }
}
/** @returns {void} */
function collapseNoteEditor() { // closing resets the list (no editor survives to the next open); the re-render finalizes pending saves first
  if (NOTEEDIT.collapse()) renderStreets();
}
/** @param {boolean} animate @returns {void} */
function seatFilterPill(animate) { // the sliding highlight sits exactly under the .on tab
  const pill = $('filtersPill'); if (!pill) return;
  const btn = document.querySelector('#filters button.on'); if (!btn || !btn.offsetWidth) { pill.style.opacity = '0'; return; }
  if (!animate) pill.style.transition = 'none';
  pill.style.opacity = '1';
  pill.style.top = btn.offsetTop + 'px';
  pill.style.height = btn.offsetHeight + 'px';
  pill.style.width = btn.offsetWidth + 'px';
  pill.style.transform = 'translateX(' + btn.offsetLeft + 'px)';
  if (!animate) { void pill.offsetWidth; pill.style.transition = ''; }
}
/** @param {boolean} animate @returns {void} */
function syncFilterTabs(animate) { document.querySelectorAll('#filters button').forEach(x => x.classList.toggle('on', x.dataset.f === listFilter)); seatFilterPill(animate); }
document.querySelectorAll('#filters button').forEach(b => b.addEventListener('click', () => { listFilter = b.dataset.f; syncFilterTabs(true); renderStreets(); }));
window.addEventListener('resize', () => seatFilterPill(false));
seatFilterPill(false);
// a release runs a damped spring (omega 30/s) starting at velocity: a from-rest snap read as 'just disappears'
const SHEET_OMEGA = 30;
/** @param {AppElement} sheet @returns {void} */
function cancelSheetSpring(sheet) { if (sheet._spring) { cancelAnimationFrame(sheet._spring); sheet._spring = null; } }
/** @param {AppElement} sheet @returns {(q: number) => void} */
function springTy(sheet) { return q => { sheet.style.transform = 'translateY(' + q + 'px)'; }; } // the one transform seat for a spring: every translateY spring applies through it
/** @param{AppElement} sheet @param{number} q0 @param{number} qT @param{number} v0 @param{(q: number) => void} apply @param{() => void} finish @returns{void} */
function springSheet(sheet, q0, qT, v0, apply, finish) {
  cancelSheetSpring(sheet);
  // closed form, not per-frame Euler: integration diverged at low frame rates; this is exact at any rate
  const A = q0 - qT, B = Math.max(-4000, Math.min(4000, v0)) + SHEET_OMEGA * A;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(qT); finish(); return; }
  // clock starts at the first frame's rAF timestamp: starting mid-frame made step one extrapolate backwards
  let /** @type {number|null} */ t0 = null;
  const step = /** @type {(now: number) => void} */ (now => {
    if (t0 === null) t0 = now;
    const t = (now - t0) / 1000;
    const e = Math.exp(-SHEET_OMEGA * t);
    const q = qT + (A + B * t) * e;
    const vel = (B - SHEET_OMEGA * (A + B * t)) * e;
    if ((Math.abs(q - qT) < 0.7 && Math.abs(vel) < 15) || t > 1) { apply(qT); sheet._spring = null; finish(); return; }
    apply(q); sheet._spring = requestAnimationFrame(step);
  });
  sheet._spring = requestAnimationFrame(step);
}
const SHEETS = (() => { // the sheet lifecycle owner: opening, detents, gesture settlement, interruption and terminal cleanup for both sheets
  /** @param {AppElement} sheet @returns {void} */
  function clearHeight(sheet) { sheet.style.height = ''; sheet.style.maxHeight = ''; }
  /** @param {AppElement} sheet @param {(() => void)|null} [prepare] @param {boolean} [keepHeight] @returns {void} */
  function open(sheet, prepare, keepHeight) { if (!keepHeight) clearHeight(sheet); sheet.style.transform = ''; if (prepare) prepare(); sheet.classList.add('open'); } // the transform clear drops a thrown close's stale offset
  /** @param {AppElement} sheet @param {boolean} full @returns {void} */
  function setFull(sheet, full) { if (full) { sheet.classList.add('full'); sheet.style.maxHeight = 'none'; sheet.style.height = sheetFullH(vvHeight()) + 'px'; } else { sheet.classList.remove('full'); clearHeight(sheet); } }
  /** @param {AppElement} sheet @returns {void} */
  function close(sheet) { // the close animates: freeze the height for the whole slide-down, clear it only when the motion ends
    cancelSheetSpring(sheet);
    const dragH = sheet.classList.contains('dragging') ? sheet.offsetHeight : null; // a release height outranks the editor cleanup's geometry
    if (sheet.id === 'sheet') collapseNoteEditor(); // the editor reset can clear the height - a drag's release height was already kept above
    if (!sheet.classList.contains('open')) { sheet.classList.remove('full'); sheet.classList.remove('dragging'); return; }
    sheet.style.height = (dragH !== null ? dragH : sheet.offsetHeight) + 'px'; sheet.style.maxHeight = 'none'; sheet.style.transform = '';
    sheet.classList.remove('open'); sheet.classList.remove('full'); sheet.classList.remove('snapping'); sheet.classList.remove('dragging'); // the base (closing) transition and curve own the motion from here
    setTimeout(() => { if (!sheet.classList.contains('open')) clearHeight(sheet); }, 480);
  }
  /** @param {AppElement} sheet @param {number} h @param {number} vPx @returns {void} */
  function closeDrag(sheet, h, vPx) { // a thrown close: the spring slides the sheet off at the finger's own speed, one property the whole way
    if (sheet.id === 'sheet') collapseNoteEditor(); // the editor reset can clear the height - the release height rides in as h
    sheet.style.height = h + 'px'; sheet.style.maxHeight = 'none'; sheet.style.transform = 'translateY(0px)';
    sheet.classList.remove('full'); sheet.classList.remove('snapping'); // open and dragging stay on: the spring owns the motion, transitions stay off
    springSheet(sheet, 0, h * 1.05, vPx, springTy(sheet), () => {
      sheet.style.transform = 'translateY(105%)'; // the closed offset in its own units: no computed change, so no transition starts
      sheet.classList.remove('open'); sheet.classList.remove('dragging');
      setTimeout(() => { if (!sheet.classList.contains('open')) { sheet.style.transform = ''; clearHeight(sheet); } }, 480); // the geometry clears once the close has landed, as it does for close()
    });
  }
  /** @returns {void} */
  function closeAll() { document.querySelectorAll('.sheet').forEach(sheet => close(sheet)); } // every sheet by class, present and future: no hand-kept list to fall behind a new menu
  // the drag/flick zone is the empty top strip (handle, title row, display line): content below is pure scrolling
  const SHEET_DEF_VH = 0.50, SHEET_FULL_VH = 0.94, SHEET_MIN_PX = 150; // the three stops: closed, half (SHEET_DEF_VH), full (sheetFullH's title cap; SHEET_FULL_VH is the fallback)
  const SHEET_FULL_MARGIN_PX = 8; // the full stop stands this far above the title's edge: covers the title, never the screen top
  /** @param {number} vh @returns {number} */
  function sheetFullH(vh) { // the full stop's height, measured per call (drags are rare; a stale cache is how geometry rules drift)
    const t = document.querySelector('#hud .title');
    if (!t) return vh * SHEET_FULL_VH;
    const r = t.getBoundingClientRect();
    if (!r.height) return vh * SHEET_FULL_VH;
    const vvTop = window.visualViewport ? window.visualViewport.offsetTop : 0;
    return vh - Math.max(0, r.top - vvTop - SHEET_FULL_MARGIN_PX);
  }
  /** @param {AppElement} sheet @returns {void} */
  function makeSheetDraggable(sheet) {
    let startY = 0, lastY = 0, startH = 0, dragging = false, moved = false, /** @type {number|null} */ pid = null, panelMoved = false, /** @type {{ t: number, y: number }[]} */ samples = [];
    sheet.addEventListener('pointerdown', e => {
      if (dragging) return;
      if (e.target.closest('button')) return; // buttons keep their taps
      if (!e.target.closest('.grab, .sheetHead, #stRoute, #paceHead')) return; // drags start only in the empty top strip
      dragging = true; moved = false; panelMoved = false; pid = e.pointerId;
      startY = lastY = e.clientY; startH = sheet.offsetHeight;
      samples = [{ t: performance.now(), y: e.clientY }];
    });
    sheet.addEventListener('pointermove', e => {
      if (!dragging || e.pointerId !== pid) return;
      const dy = e.clientY - lastY; lastY = e.clientY;
      const total = startY - e.clientY; // +ve = finger travelled up
      if (!moved && Math.abs(total) < 3) return; // near-zero dead zone: the old 9 px threshold was the first hitch of the drag hesitation
      if (!moved) {
        moved = true;
        if (sheet._spring) { cancelSheetSpring(sheet);
        const liveTy = parseFloat((/translateY\(([\d.]+)px\)/.exec(sheet.style.getPropertyValue('transform')) || [])[1]) || 0; // a transform spring's live offset (a thrown close in flight)
        sheet.style.transform = '';
        if (liveTy > 0) sheet.style.height = Math.max(SHEET_MIN_PX, sheet.offsetHeight - liveTy) + 'px'; // the catch restarts from the sheet's live visual height, not its frozen one
        startY = e.clientY;
        lastY = e.clientY;
        startH = sheet.offsetHeight;
        samples = [{ t: performance.now(), y: e.clientY }];
        } // a catch mid-settle restarts the drag from the sheet's live height
        sheet.classList.add('dragging'); sheet.classList.remove('snapping');
        try { sheet.setPointerCapture(pid); } catch (err) {}
      }
      const vh = vvHeight();
      // the panel follows the finger (the content area below the top strip scrolls natively - drags can't start there)
      const h = Math.max(SHEET_MIN_PX, Math.min(sheetFullH(vh), startH + total));
      sheet.style.maxHeight = 'none';
      sheet.style.height = h + 'px';
      panelMoved = true;
      samples.push({ t: performance.now(), y: e.clientY });
      if (samples.length > 8) samples.shift();
      e.preventDefault();
    });
    const end = /** @type {(e: any) => void} */ (e => {
      if (!dragging || (e && e.pointerId !== pid)) return;
      dragging = false;
      if (!moved) return;
      // swallow the click this drag would otherwise deliver to a row/button
      const swallow = /** @type {(ev: any) => void} */ (ev => { ev.stopPropagation(); ev.preventDefault(); document.removeEventListener('click', swallow, true); });
      document.addEventListener('click', swallow, true);
      setTimeout(() => document.removeEventListener('click', swallow, true), 350);
      const vh = vvHeight(), h = sheet.offsetHeight, defH = vh * SHEET_DEF_VH;
      // the default stop targets the natural height, not defH: short sheets sprang to half, then snapped back
      const naturalH = (() => { const ph = sheet.style.height,
        pm = sheet.style.maxHeight; clearHeight(sheet); const nh = sheet.offsetHeight; sheet.style.height = ph; sheet.style.maxHeight = pm; return nh; })();
      // velocity from the last ~130 ms of movement (px/ms, up positive): the spring starts at it
      let v = 0;
      if (panelMoved && samples.length > 1) {
        const now = performance.now();
        const s0 = velWindowSample(samples, now);
        const dt = now - s0.t;
        if (dt >= 30) v = (s0.y - lastY) / dt;
      }
      // a swipe throws the panel to its next stop on release - only when the panel itself moved
      const flick = panelMoved && Math.abs(v) > 0.30 ? (v > 0 ? 1 : -1) : 0;
      const settleStop = /** @type {(targetH: number) => void} */ (targetH => { // spring the height to a stop; end state = the old snap's end state
        const isFull = targetH >= sheetFullH(vh) - 1;
        if (isFull) sheet.classList.add('full'); else sheet.classList.remove('full');
        sheet.style.maxHeight = 'none';
        springSheet(sheet, h, targetH, v * 1000, q => { sheet.style.height = q + 'px'; }, () => {
          sheet.classList.remove('dragging');
          if (isFull) sheet.style.height = sheetFullH(vh) + 'px';
          else clearHeight(sheet);
        });
      });
      if (flick > 0) { settleStop(sheetFullH(vh)); return; }
      if (flick < 0) { if (sheet.classList.contains('full')) settleStop(naturalH); else closeDrag(sheet, h, -v * 1000); return; }
      if (h < defH * 0.55) { close(sheet); return; }
      if (h > (defH + sheetFullH(vh)) / 2) { settleStop(sheetFullH(vh)); return; }
      settleStop(naturalH);
    });
    sheet.addEventListener('pointerup', end);
    sheet.addEventListener('pointercancel', end);
  }
  [$('sheet'), $('pacePanel')].forEach(makeSheetDraggable);
  return { open, close, closeAll, setFull }; })();
/** @returns {void} */
function closeSheets() { SHEETS.closeAll(); }
// one route surface (boot splash and Routes tab share it); the loaded-route marker is a tab-mode-only signal
/** @param {string} tag @param {string} name @param {string|null} sub @param {any} [opts] @returns {AppElement} */
function routeRowShell(tag, name, sub, opts) { // the one builder: every row builds here (one place to drift); text via textContent, never markup
  opts = opts || {};
  const b = document.createElement(tag || 'button'); b.className = 'routeRow' + (opts.cls ? ' ' + opts.cls : '');
  const meta = document.createElement('span'); meta.className = 'routeMeta';
  const nm = document.createElement('span'); nm.className = 'routeName'; nm.textContent = name;
  meta.appendChild(nm);
  if (sub != null) { const ar = document.createElement('span'); ar.className = 'routeArea'; ar.textContent = sub; meta.appendChild(ar); }
  b.appendChild(meta);
  if (opts.chevron) { const chev = document.createElement('span'); chev.className = 'routeChev'; chev.textContent = '›'; b.appendChild(chev); }
  return b;
}
/** @param {RoutePack} p @returns {AppElement} */
function routeRowEl(p) { // rows are nodes (textContent, never innerHTML); a row is a div - buttons cannot nest in a <button>
  const tab = $('routeMenu').classList.contains('tab');
  const b = routeRowShell('div', p.name, p.area + ' · ' + Object.keys(p.roads).length + ' streets'); b.dataset.route = p.id;
  // the route's Glyph check sits at the pill's right edge, appended last; its alt serves screen readers
  if (tab && activeRoute && activeRoute.id === p.id) { const ck = document.createElement('img'); ck.className = 'routeCheck'; ck.alt = 'Currently loaded'; ck.src = GLYPH_MENU.check; b.appendChild(ck); }
  return b;
}
/** @param {RoutePack} p @returns {AppElement} */
function routeDropEl(p) { // dropdown (the row's sibling): Load over Delete, or the inert Loaded pill; Delete lives on every route
  const tab = $('routeMenu').classList.contains('tab');
  const card = document.createElement('div'); card.className = 'routeDrop'; card.dataset.route = p.id;
  const top = document.createElement('button'); top.type = 'button';
  if (tab && activeRoute && activeRoute.id === p.id) { top.className = 'dropLoaded'; top.textContent = 'Loaded'; } else { top.className = 'dropLoad'; top.textContent = 'Load'; }
  const del = document.createElement('button'); del.type = 'button'; del.className = 'dropDel'; del.textContent = 'Delete';
  const inn = document.createElement('div'); inn.className = 'routeDropIn'; inn.appendChild(top); inn.appendChild(del); card.appendChild(inn); // the pills ride an inner slider inside the growing clip (translateY(-100%) to 0)
  return card;
}
// each row renders with its dropdown card as its sibling
/** @returns {void} */
function renderRouteLists() { document.querySelectorAll('.routeList').forEach(el => { el.replaceChildren(...ROUTE_PACKS.flatMap(p => [routeRowEl(p), routeDropEl(p)])); menuListFade(el); }); }
/** @param {AppElement} el @returns {void} */
function menuListFade(el) { // edges feather only while hiding content (30 px covered, none at rest); the arrow lives here too
  if (!el) return;
  const max = el.scrollHeight - el.clientHeight;
  el.classList.toggle('fadeT', el.scrollTop > 1);
  el.classList.toggle('fadeB', max > 1 && el.scrollTop < max - 1);
  if (el.id === 'crCityList') { const a = $('crCityArrow'); if (a) { const over = max > 1; a.classList.toggle('gone', !over); a.classList.toggle('hide', over && el.scrollTop > 1); } } }
/** @param {AppElement} container @param {(id: string) => void} choose @returns {void} */
function wireRouteRows(container, choose) { container.addEventListener('click', e => { // delegation sorts taps by target: Delete asks, Load chooses, Loaded spends it, anywhere else toggles the dropdown
  const del = e.target.closest('.dropDel'); if (del) { askDeleteRoute(del.closest('.routeDrop').dataset.route); return; }
  const load = e.target.closest('.dropLoad'); if (load) { choose(load.closest('.routeDrop').dataset.route); return; }
  if (e.target.closest('.dropLoaded')) return;
  const row = e.target.closest('.routeRow'); if (!row) return;
  const drop = row.nextElementSibling; if (!drop || !drop.classList.contains('routeDrop')) return;
  const wasOpen = drop.classList.contains('open');
  container.querySelectorAll('.routeDrop.open').forEach(d => { if (d !== drop) ddClose(d); }); // one open at a time, and the others now CLOSE (335 ms) rather than vanish
  if (wasOpen) ddClose(drop); else ddOpen(drop);
}); }
/** @param {AppElement} drop @returns {void} */
function ddOpen(drop) { // show, reflow (growth from height 0), then .open; a pending close timer cancels first
  const row = drop.previousElementSibling;
  clearTimeout(drop._ddT);
  const pane = drop.closest('.rmPane'); // an open pins the pane's top margin at its seat: growth runs purely downward, nothing above moves
  if (pane && !pane._ddPin) { pane._ddPin = true;
  let mt = parseFloat(getComputedStyle(pane).marginTop);
  if (!isFinite(mt)) mt = pane.getBoundingClientRect().top - pane.parentElement.getBoundingClientRect().top - 24;
  pane.style.marginTop = mt + 'px';
  }
  drop.style.display = 'block';
  void drop.offsetHeight;
  drop.classList.add('open'); if (row && row.classList.contains('routeRow')) row.classList.add('ddOpen');
  const l = drop.closest('.routeList'); if (l) setTimeout(() => menuListFade(l), 430);
}
/** @param {AppElement} drop @returns {void} */
function ddClose(drop) { // close runs 335 ms on --ease-close; only when it has landed does the card leave the layout
  const row = drop.previousElementSibling;
  drop.classList.remove('open'); if (row && row.classList.contains('routeRow')) row.classList.remove('ddOpen');
  clearTimeout(drop._ddT);
  drop._ddT = setTimeout(() => { if (!drop.classList.contains('open')) { drop.style.display = 'none'; const l = drop.closest('.routeList'); if (l) menuListFade(l); } }, 345);
}
/** @param {string} id @returns {void} */
function showRmPane(id) { // the one pane choke point; the title hides off the main pane, the snow never does
  document.querySelectorAll('.rmPane').forEach(p => { if (p._ddPin) { p._ddPin = false; p.style.marginTop = ''; } });
  ['rmMain', 'rmListPane', 'rmCreatePane', 'rmCityListPane', 'rmNamePane', 'rmCityPane'].forEach(p => $(p).classList.toggle('on', p === id));
  menuListFade($('crCityList')); menuListFade($('rmRoutes'));
  const __away = id !== 'rmMain'; const __bl = $('brandLayer'); if (__bl) __bl.classList.toggle('away', __away);
}
/** @returns {void} */ function backToRmMain() { showRmPane('rmMain'); }
// showing the menu warms the catalogue (Create lives behind it): the download is nearly done by the list tap
/** @returns {void} */
function openRouteMenu() { crWarmCityLibrary(); const rm = $('routeMenu'); closeSheets(); showRmPane('rmMain'); rm.classList.add('tab'); renderRouteLists(); rm.classList.add('open'); }
/** @returns {void} */
function closeRouteMenu() { const rm = $('routeMenu'); rm.classList.remove('open'); rm.classList.remove('tab'); }
$('routesBtn').addEventListener('click', ev => { if (!tapGuard('routesBtn', ev)) return; if ($('routeMenu').classList.contains('open')) closeRouteMenu(); else openRouteMenu(); });
$('rmClose').addEventListener('click', closeRouteMenu);
['crCityList', 'rmRoutes'].forEach(id => { const el = $(id); if (el) el.addEventListener('scroll', () => menuListFade(el), { passive: true }); }); // the feather follows the scroll
window.addEventListener('resize', () => { menuListFade($('crCityList')); menuListFade($('rmRoutes')); }); // a taller or shorter window changes what the list edges cover
$('rmChoose').addEventListener('click', () => { renderRouteLists(); showRmPane('rmListPane'); });
$('rmCreate').addEventListener('click', () => { crWarmCityLibrary(); showRmPane('rmCreatePane'); }); // this tap is the create gate for both entries: the catalogue starts downloading here
['rmBack', 'rmBack2'].forEach(id => $(id).addEventListener('click', backToRmMain));
wireRouteRows($('rmRoutes'), id => {
  if ($('routeMenu').classList.contains('tab')) { closeRouteMenu(); loadRoute(id); } // loadRoute itself refuses a same-instance pick: a stale instance reloads instead
  else if (window.__bootPickRoute) window.__bootPickRoute(id);
});
$('streetsBtn').addEventListener('click', ev => { if (!tapGuard('streetsBtn', ev)) return; const open = $('sheet').classList.contains('open'); closeSheets();
  if (!open) { SHEETS.open($('sheet'), renderStreets); seatFilterPill(false); } });
$('paceBtn').addEventListener('click', ev => { if (!tapGuard('paceBtn', ev)) return; if ($('pacePanel').classList.contains('open')) closePace(); else openPace(); });
/** @returns {void} */
function refreshAll() { updateCount(); renderPanel(); renderStreets(); }
