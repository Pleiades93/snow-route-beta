import { launchDrive, finish } from './harness.mjs';
import fs from 'node:fs';

// drive240: the create-save hand-off, both directions -
// W1 from the boot menu, W2 with a route loaded.
const { proc, ev, consoleLog, sleep, poll } = await launchDrive();
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => {
  const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`);
  return typeof raw === 'string' ? JSON.parse(raw) : {};
};

const FIXDATA = JSON.parse(fs.readFileSync(new URL('./fixtures/create-osm.json', import.meta.url), 'utf8'));
const elsByName = FIXDATA.overpass;
const CITY_FIXTURE = [
  { display_name: 'Vaughan, Ontario, Canada', lat: '43.8367', lon: '-79.4982', boundingbox: ['43.7256', '43.9538', '-79.6120', '-79.3858'], class: 'place', type: 'city', address: { city: 'Vaughan', state: 'Ontario', country: 'Canada' } },
  { display_name: 'Vaughan Road, Toronto, Ontario, Canada', lat: '43.6830', lon: '-79.4260', class: 'highway', type: 'residential', address: { road: 'Vaughan Road', city: 'Toronto' } }];
const FIXTURE = {
  nominatim: [{ display_name: 'Bordeaux Drive, Vaughan, Ontario, Canada', lat: '43.798972', lon: '-79.574666', address: { city: 'Vaughan' } }],
  nominatimCity: CITY_FIXTURE,
  overpass: { 'Bordeaux Drive': elsByName['Bordeaux Drive'], 'Alderson Avenue': elsByName['Alderson Avenue'] }
};
const installStub = `(() => {
  const FIX = ${JSON.stringify(FIXTURE)};
  const orig = window.fetch.bind(window);
  window.fetch = (url, opts) => {
    const u = String(url);
    if (u.indexOf('nominatim.openstreetmap.org') >= 0) {
      if (u.indexOf('featuretype=city') >= 0) return Promise.resolve(new Response(JSON.stringify(FIX.nominatimCity), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      return Promise.resolve(new Response(JSON.stringify(FIX.nominatim), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    if (u.indexOf('overpass-api.de') >= 0 || u.indexOf('overpass.kumi.systems') >= 0) {
      const raw = decodeURIComponent((opts && opts.body) || '');
      if (raw.indexOf('["highway"]') >= 0) { const els = []; for (const k of Object.keys(FIX.overpass)) els.push(...FIX.overpass[k]);
        return Promise.resolve(new Response(JSON.stringify({ elements: els }), { status: 200, headers: { 'Content-Type': 'application/json' } })); }
      const m = /"name"="([^"]+)"/.exec(raw);
      const els = (m && FIX.overpass[m[1]]) || [];
      return Promise.resolve(new Response(JSON.stringify({ elements: els }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return orig(url, opts);
  };
  return true;
})()`;
const pickCityVaughan = async () => {
  const pane = await poll(`document.getElementById('rmCityPane').classList.contains('on')`, 10000).catch(() => false);
  await ev(`(() => { const i = document.getElementById('crCityInput'); i.value = 'Vaughan'; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  const rows = await poll(`document.querySelectorAll('#crCityResults .routeRow').length === 1`, 10000).catch(() => false);
  if (rows === true) await ev(`document.querySelector('#crCityResults .routeRow').click()`);
  const inPick = rows === true ? await poll(`typeof creating !== 'undefined' && creating === true && crStage === 'pick'`, 10000).catch(() => false) : false;
  return { pane: pane === true, rows: rows === true, inPick: inPick === true };
};
const installFeatureStub = `(() => {
  if (!map.__qrfOrig) map.__qrfOrig = map.queryRenderedFeatures.bind(map);
  window.__fixtureRoads = [];
  map.queryRenderedFeatures = () => window.__fixtureRoads.map(n => ({ type: 'Feature', sourceLayer: 'roads', properties: { name: n }, geometry: { type: 'LineString', coordinates: [] } }));
  return true;
})()`;
const TAP_POINTS = { 'Bordeaux Drive': { lat: 43.798972, lng: -79.574666 }, 'Alderson Avenue': { lat: 43.8000667, lng: -79.573051 } };
const tapStreet = name => `(() => { window.__fixtureRoads = [${JSON.stringify(name)}];
  const tp = ${JSON.stringify(TAP_POINTS)}[${JSON.stringify(name)}];
  map.fire('click', { lngLat: tp, point: { x: 210, y: 320 }, originalEvent: {} }); return true; })()`;
// One full create pass: doors, city, anchor, tap, preview,
// name, save; returns once settled.
const createOne = async (street, routeName) => {
  await ev(`openRouteMenu()`);
  await ev(`document.getElementById('rmCreate').click()`);
  await ev(`document.getElementById('crDoorManual').click()`);
  const city = await pickCityVaughan();
  await ev(`document.getElementById('crSearchInput').value = 'borde'`);
  await ev(`crSearch()`);
  await poll(`document.querySelectorAll('#createResults .crResult').length === 1`, 15000).catch(() => false);
  await ev(`document.querySelector('#createResults .crResult').click()`);
  await poll(`crPrepState === 'ready'`, 20000).catch(() => false);
  await ev(installFeatureStub);
  await ev(tapStreet(street));
  const added = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads[${JSON.stringify(street)}]`, 20000).catch(() => false);
  await ev(`document.getElementById('crDoneBtn').click()`);
  await poll(`crStage === 'preview'`, 10000).catch(() => false);
  await ev(`document.getElementById('pvSaveBtn').click()`);
  await poll(`document.getElementById('rmNamePane').classList.contains('on')`, 10000).catch(() => false);
  await ev(`document.getElementById('crNameInput').value = ${JSON.stringify(routeName)}`);
  await ev(`document.getElementById('crSaveBtn').click()`);
  const settled = await poll(`!creating`, 15000).catch(() => false);
  return { city, added: added === true, settled: settled === true };
};

// ---------- boot: the picker, NO route picked ----------
await poll(`typeof loadRoute === 'function'`, 20000);
await poll(`!!window.__bootAt`, 30000);
const menuShown = await poll(`document.getElementById('routeMenu').classList.contains('show')`, 20000).catch(() => false);
const bootState = await J(`({ splash: !!document.getElementById('splash'), loaded: routeLoaded, menu: document.getElementById('routeMenu').classList.contains('show') })`);
ok('setup: boot waits at the picker with no route loaded | ' + JSON.stringify(bootState),
  menuShown === true && bootState.splash === true && bootState.loaded === false && bootState.menu === true);
await ev(installStub);

// ---------- W1: the boot-first save ----------
const w1Flow = await createOne('Bordeaux Drive', 'Route 6W');
const w1Landed = await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true && !document.getElementById('splash')`, 20000).catch(() => false);
await poll(`typeof map === 'undefined' || !map || !map.isMoving()`, 25000).catch(() => false);
const W1 = await J(`({ loaded: routeLoaded, splash: !!document.getElementById('splash'), active: activeRoute && activeRoute.id, names: STREETNAMES.slice(), creating, parked: crBootParked })`);
ok('W1 a save from the BOOT menu restores the boot chrome and LOADS the new route (splash gone, Route 6W active) | flow ' + JSON.stringify(w1Flow) + ' | ' + JSON.stringify(W1),
  w1Flow.added && w1Flow.settled && w1Landed === true && W1.loaded === true && W1.splash === false && W1.active === 'route-6w' && W1.names.join() === 'Bordeaux Drive' && W1.creating === false && W1.parked === false);

// ---------- W2: a save with a route already loaded ----------
const w2Flow = await createOne('Alderson Avenue', 'Route 7W');
const W2 = await J(`({ menuOpen: document.getElementById('routeMenu').classList.contains('open'),
  listOn: document.getElementById('rmListPane').classList.contains('on'), active: activeRoute && activeRoute.id, names: STREETNAMES.slice(), creating })`);
ok('W2 a save with a route LOADED opens the Routes list and does NOT switch the loaded route (no boot hand-off) | flow ' + JSON.stringify(w2Flow) + ' | ' + JSON.stringify(W2),
  w2Flow.added && w2Flow.settled && W2.menuOpen === true && W2.listOn === true && W2.active === 'route-6w' && W2.names.join() === 'Bordeaux Drive' && W2.creating === false);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 200));
finish(R, proc);
