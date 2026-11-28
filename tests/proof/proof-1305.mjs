// proof-1305 - the library no longer blocks the bundle:
// async tag, bootMap's bounded wait, the loud failure.
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const head = read('parts/head.html');
const buildPages = read('scripts/build-pages.py');
const app2 = read('parts/app2.js');

let failures = 0;
function check(name, cond) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name); }
}
const has = (s, n) => s.includes(n);
const before = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b); return i !== -1 && j !== -1 && i < j; };

const TAG = '<script async src="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js" integrity="sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj" crossorigin="anonymous"></script>';
const boot = app2.slice(app2.indexOf('function bootMap()'), app2.indexOf('// tiles melt in'));
const wait = app2.slice(app2.indexOf('function waitForLib()'), app2.indexOf('/** @type {RouteBox|null} */'));

check('1 the library tag carries async, its URL and SRI pin unchanged', has(head, TAG));
check('2 the build anchor carries the identical async tag', has(buildPages, TAG));
check('3 bootMap waits instead of constructing while the library is absent',
  before(boot, "typeof maplibregl === 'undefined'", 'new maplibregl.Map(') && has(boot, 'waitForLib();'));
check('4 the wait polls and re-enters bootMap when the library appears',
  has(wait, 'setInterval(') && has(wait, "typeof maplibregl !== 'undefined'") && has(wait, 'bootMap();'));
check('5 the wait is entered at most once', has(wait, 'if (__libWait) return;'));
check('6 the failure bound is 15000 ms', has(wait, 'Date.now() - t0 >= 15000'));
check('7 the failure fires the persistent note and the banner',
  has(wait, 'basemapDead = true;') && has(wait, 'noteMapState();') && has(wait, "showBanner('Map failed to load'"));
check('8 bootMap rebuilds a route picked while the library was late',
  has(boot, 'if (routeLoaded && window.GLP) window.GLP.rebuildRoute();'));
check('9 bootMap frames a route picked while the library was late',
  has(boot, 'if (routeLoaded) goHomeView();'));

console.log(`proof-1305: ${9 - failures}/9 passed`);
process.exit(failures ? 1 : 0);
