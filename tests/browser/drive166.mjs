// drive166: create-a-route, part 2 of the Tranche 1 split of drive150
// (2026-11-07). drive150 keeps the boot + baseline and sections (a)-(d)
// (the manual door end to end, the tap pick seam, preview corrections,
// the photo door, persistence). This drive boots the same page with the
// same fixture preamble (copied verbatim from drive150, the battery's
// established pattern) and runs sections (f) preparation failure +
// Retry, (g) search as you type, (h) the POI creation backdrop,
// (i) theming / bar position / dropdown dismissal / the x, (j) the
// preparation battery (request grammar, latency, the failure matrix,
// races, the edge rule, the on-device cache) and (e) the CSP seam.
// The 96 checks of the pre-split drive150 are unchanged in name,
// meaning and total across the two drives (45 in drive150, 51 here) -
// a check census in the tranche's SHIP-RECORD proves the union equals
// the original set exactly. The split buys per-drive cap headroom
// only (drive150 ran ~279 s against the 300 s per-drive CI cap); it
// claims no wall-clock saving. Section (f) onward was already written
// to re-install its stubs and wipe the city cache per scenario (the
// post-(d) reloads had wiped them in the combined drive), so each
// section starts from the same state it started from there.

// Beta 1.263 addendum (Andrew's naming-revert decision, 2026-11-21): the
// mix is reverted - the app titles hide in create again (the hide list
// carries them, as through 1.257), so H1 is back to its 1.257 form.
import { launchDrive, bootThrough, finish, forceRouteTitlesOn } from './harness.mjs';
// Beta 1.144 TEST-PREMISE UPDATE (Package C, DA-04): the create draft and the packs it saves now key streets by their FULL map name ('Bordeaux Drive', 'Alderson Avenue'); through 1.143 they keyed on the shortened name. Every key read in this drive (draft.roads, computeStretches, mains, markDone/streetComplete on the created route, saved-pack mains) follows the full name; DISPLAY reads (panel/preview row text, search text) still match the short form, and the photo-import fixtures' authored keys (the envelope's 'Bordeaux') are unchanged - the import keeps the file's own keys. Ship-gate completion (2026-11-07 night): the J-section fixture-street reads ('Faraway Avenue', 'Farfaraway Avenue', 'Edgewater Avenue', 'Crosscell Avenue', incl. the crPending key) and P1's saved-key expectation were missed by the first repair pass and are full-name now; the first local run exposed them as 6 failures + ~150 s of dead polls (TEST, flake log).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const { proc, send, S, ev, consoleLog, sleep, poll } = await launchDrive();

// drive150: create-a-route (Step 2, hybrid flow; Beta 1.121 city-first +
// preparation). NETWORK FIXTURES: Nominatim + Overpass are stubbed
// IN-PAGE from fixtures frozen out of the route-creation sandbox's real
// Vaughan OSM extract (tests/browser/fixtures/create-osm.json, vendored
// so CI runs the same data) - deterministic, no live network for the
// create flow (basemap tiles still flow through the harness as usual).
// The tap's feature pick is fixtured at the map seam: in this headless
// rig the basemap style never readies (the known limit drive149 works
// around for GLP.init), so queryRenderedFeatures returns nothing at all
// here - the drive substitutes fixture roads features and fires REAL map
// click events through the app's registered handler, so the
// identification -> prepared extract -> stitch -> draft path all runs
// for real; only MapLibre's own tile picking (a documented library API,
// live on device where tiles render) is stubbed. Sections: (a) the
// manual door end-to-end (CITY STEP first - Beta 1.121, Andrew's
// amendment: "What city will you be cleaning in?", populated places
// only -> pick Vaughan -> search "borde" -> the pick anchors the area
// preparation -> tap Bordeaux Drive + Alderson Avenue, resolved locally
// -> defaults secondary -> flip Bordeaux to main -> preview lengths
// match the fixture geometry -> name it -> save -> listed -> switch to
// it -> mark a street -> switch back: 5W slot BYTE-IDENTICAL, the
// created route's mark in ITS slot); (a2) the tap pick seam (Beta
// 1.119): a point query at the tap returns NO road (a fingertip never
// lands on the line's exact pixels) but a box query returns two named
// roads - the nearer line must be picked, the farther must not (1.118's
// point-only crMapTap fails this: "No road there" on every real tap);
// (b) preview corrections (add via the picker from preview, remove in
// preview, start-over confirm discards - 5W slot still byte-identical);
// (c) the photo door (photo pick -> waiting state -> a MALFORMED draft
// fails closed with a named error and no state change -> the sandbox
// candidate draft imports into the preview with its 34 streets; a
// pack-envelope draft carries its name into name-it); (d) persistence
// (reload keeps the route; backup carries userpacks; wipe + restore
// brings the route AND its mark back);
// (e) the CSP seam (Beta 1.119): a copy of the page stamped with the
// REAL policy (scripts/csp_stamp.py, as drive116 stamps) is booted with
// window.fetch NOT stubbed, and the app's actual crSearch /
// crOverpassFetch calls are fired at their real URLs - on the 1.118
// policy the app's own connect-src refuses both (securitypolicyviolation
// events + console refusals naming the hosts); on 1.119+ the calls leave
// the page (whatever the rig's network then does with them) and no
// refusal is recorded. drive150's other sections stub fetch in-page,
// which is exactly why the 1.118 defect shipped unseen - this section
// never stubs. Beta 1.120 added sections (f) the tap wedge + Overpass
// fallback, (g) search as you type, (h) the POI creation backdrop, and
// (i) theming / bar position / dropdown dismissal / the ✕. Beta 1.121
// REBUILDS the network sections (audit round pickfetch, CG-PF-06: the
// old ones passed with zero geometry ever received): (f) is now
// preparation failure + Retry; (j) grades the REAL request path at the
// fetch seam - it decodes the app's actual POST bodies (query grammar +
// bounds for the batch AND the top-up), replays the measured latency
// profile (a correct answer at a real 45 s succeeds inside the 120 s
// budget; silence fails honestly inside it), splits headers from a
// stalled body, runs the failure matrix (statuses, malformed JSON,
// HTTP-200-with-remark, over-cap payload), proves offline-after-extract
// adds with ZERO further geometry requests, exercises the edge rule
// (one top-up completes Edgewater Avenue; since Beta 1.245 the two
// city-edge streets join as their in-city stretches with NO top-up -
// the city clip - and Gapwater Avenue, whose in-city end is genuinely
// unproven, still tops up once and stays PENDING), races cancel /
// exit / supersede / top-up-after-exit, and
// walks the no-search Prepare-this-area path. The grammar, latency and
// body-stall assertions were each demonstrated RED on the 1.120 tree
// before the fix (beta1/work/create-prep-1121/). The VERIFY round then
// added (CG-PF-07..11): the top-up graded at a real 45 s primary answer,
// Codex's adversarial junction fixture, the dense / outside-coverage /
// pending remedies graded on the REQUESTS they fire rather than their
// wording, Cancel and exit proven to abort the download itself via the
// stub's abort counter, and the held remembered-city lookup raced
// against a competing pick. CG-PF-12's native-transport half (real
// browser interception, window.fetch untouched) is drive151. Andrew's
// SECOND gate amendment then replaced the single-box preparation with
// the WHOLE-CITY grid + the persistent on-device city cache: (j) now
// runs against a small 2 x 2 fixture city and grades grid grammar and
// progress, cross-cell merge/dedupe by way id, cancel-keeps-parts +
// resume-fetches-only-missing, the saved city loading with ZERO
// requests, and the disclosed storage-cap refusal - every scenario
// starting from a wiped cache.
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`); return typeof raw === 'string' ? JSON.parse(raw) : {}; };

// ---------- fixtures ----------
const FIXDATA = JSON.parse(fs.readFileSync(new URL('./fixtures/create-osm.json', import.meta.url), 'utf8'));
const elsByName = FIXDATA.overpass;
const MLAT = 111320, MLNG = 80386;
const dM = (a, b) => Math.hypot((a[1] - b[1]) * MLNG, (a[0] - b[0]) * MLAT);
const wayLen = g => { let s = 0; for (let i = 1; i < g.length; i++) s += dM([g[i - 1].lat, g[i - 1].lon], [g[i].lat, g[i].lon]); return s; };
const fixtureLen = name => (elsByName[name] || []).reduce((a, e) => a + wayLen(e.geometry), 0);
const CITY_FIXTURE = [{ display_name: 'Vaughan, Ontario, Canada', lat: '43.8367', lon: '-79.4982', boundingbox: ['43.7256', '43.9538', '-79.6120', '-79.3858'], class: 'place', type: 'city', address: { city: 'Vaughan', state: 'Ontario', country: 'Canada' } },
  { display_name: 'Vaughan Road, Toronto, Ontario, Canada', lat: '43.6830', lon: '-79.4260', class: 'highway', type: 'residential', address: { road: 'Vaughan Road', city: 'Toronto' } }]; // the second row is a STREET named like the city: the city step's populated-place filter must drop it
const FIXTURE = {
  nominatim: [{ display_name: 'Bordeaux Drive, Vaughan, Ontario, Canada', lat: '43.798972', lon: '-79.574666', address: { city: 'Vaughan' } }],
  nominatimCity: CITY_FIXTURE,
  overpass: { 'Bordeaux Drive': elsByName['Bordeaux Drive'], 'Alderson Avenue': elsByName['Alderson Avenue'] }
};
fs.writeFileSync('/tmp/d150-photo.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
fs.writeFileSync('/tmp/d150-bad.json', '{this is not a draft');
const candidate = FIXDATA.candidate;
fs.writeFileSync('/tmp/d150-candidate.json', JSON.stringify(candidate));
const envelope = { name: 'Envelope Route', area: 'Vaughan', primaries: ['Bordeaux'], roads: { Bordeaux: [elsByName['Bordeaux Drive'][0].geometry.map(g => [g.lat, g.lon])], Alderson: [elsByName['Alderson Avenue'][0].geometry.map(g => [g.lat, g.lon])] } };
fs.writeFileSync('/tmp/d150-envelope.json', JSON.stringify(envelope));
const candLen = Object.values(candidate).reduce((a, segs) => a + segs.reduce((b, s) => b + wayLen(s.map(p => ({ lat: p[0], lon: p[1] }))), 0), 0);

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
      (window.__geoLog = window.__geoLog || []).push({ host: u.indexOf('kumi') >= 0 ? 'kumi' : 'de', body: raw }); // Beta 1.121: every geometry request is recorded DECODED - section (j) grades the app's real query grammar from these bodies (CG-PF-06)
      if (raw.indexOf('["highway"]') >= 0) { const els = []; for (const k of Object.keys(FIX.overpass)) els.push(...FIX.overpass[k]); return Promise.resolve(new Response(JSON.stringify({ elements: els }), { status: 200, headers: { 'Content-Type': 'application/json' } })); } // the batch extract: every named way in the box (the fixture IS the box's content)
      const m = /"name"="([^"]+)"/.exec(raw);
      const els = (m && FIX.overpass[m[1]]) || [];
      return Promise.resolve(new Response(JSON.stringify({ elements: els }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return orig(url, opts);
  };
  return true;
})()`;
const dump5wSrc = `(() => { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf('snowroute.5w.') === 0) ks.push(k); } ks.sort(); const o = {}; for (const k of ks) o[k] = localStorage.getItem(k); return JSON.stringify(o); })()`;
const setFile = async (selector, path) => {
  await send('DOM.enable', {}, S);
  const doc = await send('DOM.getDocument', {}, S);
  const q = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector }, S);
  await send('DOM.setFileInputFiles', { nodeId: q.result.nodeId, files: [path] }, S);
  await sleep(400);
  const vis = await J(`!!document.querySelector('${selector}')`);
  return vis;
};
const TAP_POINTS = { 'Bordeaux Drive': { lat: 43.798972, lng: -79.574666 }, 'Alderson Avenue': { lat: 43.8000667, lng: -79.573051 }, 'Edgewater Avenue': { lat: 43.8100, lng: -79.5750 }, 'Faraway Avenue': { lat: 43.8150, lng: -79.5600 }, 'Farfaraway Avenue': { lat: 43.8200, lng: -79.5600 }, 'Gapwater Avenue': { lat: 43.8300, lng: -79.5400 } };
// Beta 1.126 TEST-PREMISE UPDATE: 1.125 restyled the manual-search city
// results from .rmBtn boxes to .routeRow rows (.routeName + .routeArea);
// this helper's selectors and its first-row text read follow the shipped
// shape. The assertions' meanings are unchanged.
// Beta 1.121: Door 2 now opens the CITY pane - this helper walks it
// (type the city, wait for the populated-place results, pick Vaughan,
// land in the pick stage) and reports what it saw for the checks.
// Fix 4 TEST-PREMISE UPDATE (Beta 1.296): typing answers instantly from the
// on-device gazetteer, whose Vaughan carries the REAL bounding box -
// S2's fallback anchor (43.9, -79.56) is outside the FIXTURE Vaughan
// but inside the real one, and crStartPrep reuses coverage instead of
// starting the fallback for an inside anchor. The helper therefore
// types a deliberate gazetteer miss ('Vaughann'); the settled miss
// fires the online fallback on its own and the results are the
// fixture's city, as every section here was written against.
const pickCityVaughan = async () => {
  const pane = await poll(`document.getElementById('rmCityPane').classList.contains('on')`, 10000).catch(() => false);
  await ev(`(() => { const i = document.getElementById('crCityInput'); i.value = 'Vaughann'; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  const rows = await poll(`document.querySelectorAll('#crCityResults .routeRow').length === 1`, 10000).catch(() => false);
  const first = rows === true ? await ev(`(() => { const b = document.querySelector('#crCityResults .routeRow'); if (!b) return ''; const n = b.querySelector('.routeName'); const a = b.querySelector('.routeArea'); return (n ? n.textContent : '') + ', ' + (a ? a.textContent : ''); })()`) : '';
  if (rows === true) await ev(`document.querySelector('#crCityResults .routeRow').click()`);
  const inPick = rows === true ? await poll(`typeof creating !== 'undefined' && creating === true && crStage === 'pick'`, 10000).catch(() => false) : false;
  return { pane: pane === true, rows: rows === true, first, inPick: inPick === true };
};
// start the area preparation at the Bordeaux anchor and wait for ready
// (the same call a street-search pick makes - anchor rule (a))
const prepAtBordeaux = async () => { await ev(`crStartPrep({ lat: 43.798972, lng: -79.574666 })`); return await poll(`crPrepState === 'ready'`, 20000).catch(() => false); };
const installFeatureStub = `(() => {
  if (!map.__qrfOrig) map.__qrfOrig = map.queryRenderedFeatures.bind(map);
  window.__fixtureRoads = [];
  map.queryRenderedFeatures = () => window.__fixtureRoads.map(n => ({ type: 'Feature', sourceLayer: 'roads', properties: { name: n }, geometry: { type: 'LineString', coordinates: [] } }));
  return true;
})()`;
const tapStreet = name => `(() => { window.__fixtureRoads = [${JSON.stringify(name)}]; const tp = ${JSON.stringify(TAP_POINTS)}[${JSON.stringify(name)}]; map.fire('click', { lngLat: tp, point: { x: 210, y: 320 }, originalEvent: {} }); return true; })()`;
const tapNothing = `(() => { window.__fixtureRoads = []; map.fire('click', { lngLat: { lat: 43.798972, lng: -79.574666 }, point: { x: 210, y: 320 }, originalEvent: {} }); return true; })()`;


// ---------- boot 5W (no baseline: sections (f)-(e) seed their own state) ----------
await poll(`typeof loadRoute === 'function'`, 20000);
await poll(`!!window.__bootAt`, 30000);
await ev(`document.getElementById('rmChoose').click()`);
await ev(`(() => { const r = document.querySelector('#rmRoutes .routeRow'); if (r) { r.click(); const b = r.nextElementSibling && r.nextElementSibling.querySelector('.dropLoad'); if (b) b.click(); } return true; })()`);
await poll(`typeof routeLoaded !== 'undefined' && routeLoaded === true`, 20000);
await poll(`!document.getElementById('splash')`, 20000);
await poll(`typeof map === 'undefined' || !map || !map.isMoving()`, 25000);
await forceRouteTitlesOn(ev, poll); // Beta 1.293: section (h) grades the title layers in the backdrop hide list - force the source switch on
await ev(installStub);
// Test-suite restructure (2026-11-09): the ONE static cap assertion. The two
// 45 s latency cases (J2a2, J7d) now run SCALED through the CR_TIMING seam
// (a tenth of the time at the same ratios), so this check pins the full-size
// truth they stand for: the real caps exceed the measured 45 s service
// profile on both fetch paths, with the attempt cap inside the budget.
// (Beta 1.245: the scaled top-up case moved from J7a's Faraway Avenue -
// which the city clip now resolves locally - to J7d's Gapwater Avenue,
// whose unproven in-city end still fires the top-up.)
const CAPS = await J(`({ budget: CR_TIMING.budgetMs, attempt1: CR_TIMING.attempt1Ms, topupBudget: CR_TIMING.topupBudgetMs, topupAttempt1: CR_TIMING.topupAttempt1Ms })`);
ok('J0 (static) the REAL fetch caps exceed the measured 45 s service profile on both paths (batch attempt inside its budget, top-up attempt inside its budget) - the scaled J2a2/J7d cases grade this structure at a tenth of the time | ' + JSON.stringify(CAPS),
  CAPS.attempt1 > 45000 && CAPS.budget > CAPS.attempt1 && CAPS.topupAttempt1 > 45000 && CAPS.topupBudget > CAPS.topupAttempt1);

// ---------- (f) preparation failure + Retry (Beta 1.121) ----------
// 1.120's section (f) proved the per-tap wedge (a refused fetch latched
// the picker shut); the per-tap fetch is gone, and what must hold now is
// the preparation's failure shape: both instances refusing ends in the
// FAILED state with the honest reason persistent in the hint and a Retry
// button - never a hung "Loading", never a latched picker - and Retry
// against a healthy service completes the preparation and taps work.
// The stub answers every Overpass request with a slightly delayed 503
// until window.__fHealthy flips (the delay makes the in-flight state
// observable instead of racy).
const installStub2 = `(() => {
  const prev = window.fetch.bind(window);
  window.__fHealthy = false;
  window.fetch = (url, opts) => {
    const u = String(url);
    if (u.indexOf('overpass-api.de') >= 0 || u.indexOf('overpass.kumi.systems') >= 0) {
      if (!window.__fHealthy) return new Promise(res => setTimeout(() => res(new Response('refused by fixture', { status: 503 })), 300));
    }
    return prev(url, opts);
  };
  return true;
})()`;
const tapRoad = (name, lat, lng) => `(() => { window.__fixtureRoads = [${JSON.stringify(name)}]; map.fire('click', { lngLat: { lat: ${lat}, lng: ${lng} }, point: { x: 210, y: 320 }, originalEvent: {} }); return true; })()`;
await ev(installStub); // section (d)'s reloads wiped the in-page stubs - restore the base fixture first
await ev(installStub2);
await ev(installFeatureStub);
await ev(`(async () => { await new Promise(res => { try { const rq = indexedDB.deleteDatabase('snowroute-citycache'); rq.onsuccess = () => res(); rq.onerror = () => res(); rq.onblocked = () => res(); } catch (e) { res(); } }); return true; })()`); // the city cache is on-device state: earlier sections SAVED Vaughan - this scenario must load it for real, not read it back
await ev(`openRouteMenu()`);
await ev(`document.getElementById('rmCreate').click()`);
await ev(`document.getElementById('crDoorManual').click()`);
await pickCityVaughan(); // the pick itself starts the whole-city grid now
await sleep(2500);
const F0 = await J(`({ state: crPrepState, hint: !!document.getElementById('createHint'), hintOn: !!document.getElementById('createHint'), btnOn: document.getElementById('crHintBtn').style.display !== 'none' })`);
ok('F1 (Beta 1.176 - RE-DERIVED: through 1.175 this check pinned the in-flight "Loading Vaughan" part-count readout - part N of 35 with a seconds suffix - with Cancel) 2.5 s into the city load the preparation IS in flight, but the hint shows NOTHING and no Cancel - the progress readout renders only once a load has run 5 s, so a load that settles fast never flashes it | ' + JSON.stringify(F0),
  F0.state === 'preparing' && F0.hint === false && F0.hintOn === false && F0.btnOn === false);
await ev(`crGrid.startedAt = Date.now() - 6000; crRenderHint(); true`); // the load's own clock seeded past the gate - deterministic fixture control of the boundary, never a network wait
const F0b = await J(`({ state: crPrepState, hint: !!document.getElementById('createHint'), btn: document.getElementById('crHintBtn').textContent, btnOn: document.getElementById('crHintBtn').style.display !== 'none' })`);
ok('F1b (Beta 1.176, re-derived 1.296: the percentage readout is cut) past the 5 s gate the SAME in-flight load offers its Cancel back and NO readout on any surface | ' + JSON.stringify(F0b),
  F0b.state === 'preparing' && F0b.hint === false && F0b.btn === 'Cancel' && F0b.btnOn === true);
const fFailed = await poll(`crPrepState === 'failed'`, 45000).catch(() => false);
const F1 = await J(`({ state: crPrepState, kind: crPrepFail && crPrepFail.kind, status: crPrepFail && crPrepFail.status, hint: !!document.getElementById('createHint'), banner: document.getElementById('banner').classList.contains('show'),` +
  ` btn: document.getElementById('crHintBtn').textContent, boxes: crCov ? crCov.boxes.length : -1, streets: draft ? Object.keys(draft.roads).length : -1, busy: crPickBusy })`);
ok('F2 a shape service that refuses on BOTH instances (503) fails EVERY cell and ends FAILED SILENTLY since Beta 1.296 (the reason text is cut - no hint, no banner), a Retry button standing, NO coverage committed, nothing added, ' +
  'and the picker free (the 1.119/1.120 wedge cannot recur at the preparation layer) | ' + JSON.stringify(F1),
  fFailed === true && F1.kind === 'error' && F1.status === 503 && F1.hint === false && F1.banner === false && F1.btn === 'Retry' && F1.boxes === 0 && F1.streets === 0 && F1.busy === false);
await ev(`window.__fHealthy = true`);
await ev(`document.getElementById('crHintBtn').click()`); // Retry: resumes the grid's missing cells (all of them)
const fReady = await poll(`crPrepState === 'ready'`, 30000).catch(() => false);
await ev(tapStreet('Bordeaux Drive'));
const gotF = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Bordeaux Drive']`, 15000).catch(() => false);
ok('F3 Retry against the now-healthy service completes the preparation, and a tap then adds Bordeaux from the extract - failure left nothing latched | ready: ' + fReady,
  fReady === true && gotF === true);
await ev(`document.getElementById('crExit').click()`);
await sleep(400);
await ev(`(() => { const y = document.getElementById('crModalYes'); if (y && !document.getElementById('crModal').classList.contains('hidden')) y.click(); return true; })()`);
await sleep(400);
const F3 = await J(`({ creating })`);
ok('F4 the failure-probe draft discards cleanly and create mode exits', F3.creating === false);

// ---------- (g) search as you type (Beta 1.120) ----------
// Andrew's ask, superseding the 1.118 button-only design: suggestions
// while typing. The stub records every Nominatim query and answers
// 'slowville' after 1500 ms - long after a newer 'borde' search has
// rendered - so the stale-answer guard (sequence token + abort) is what
// keeps the slow answer out of the dropdown.
// Beta 1.234 RE-DERIVATION: the street search is intersections only and
// answers ON-DEVICE - it makes no Nominatim query at all, so the stub now
// stands as the witness: __nomCalls must stay EMPTY through every check
// below (any call is a regression), and the stale-answer hazard is gone
// by construction (no answer is ever in flight). The debounce discipline
// is graded by a render counter instead (a MutationObserver over the
// results box: one batched callback per synchronous render). The fixture
// answer for 'borde' is the one crossing this fixture city holds -
// Bordeaux Drive ends at Alderson Avenue (a shared node, the app's
// vertex junction rule) - so the row is 'Bordeaux Drive & Alderson
// Avenue', where through 1.233 it was the service's Bordeaux Drive row.
const installStub3 = `(() => {
  const prev = window.fetch.bind(window);
  window.__nomCalls = [];
  window.fetch = (url, opts) => {
    const u = String(url);
    if (u.indexOf('nominatim.openstreetmap.org') >= 0) {
      if (u.indexOf('featuretype=city') >= 0) return prev(url, opts); // Beta 1.121: the CITY step's queries pass through to the base stub unrecorded - __nomCalls grades the STREET search only
      const qm = /[?&]q=([^&]+)/.exec(u); const q = qm ? decodeURIComponent(qm[1]) : '';
      window.__nomCalls.push(q);
      const slow = q.indexOf('slowville') >= 0;
      const payload = slow ? [{ display_name: 'Slowville, Far Away', lat: '43.900000', lon: '-79.400000', address: { city: 'Slowville' } }] : ${JSON.stringify(FIXTURE.nominatim)};
      const body = JSON.stringify(payload);
      if (slow) return new Promise(res => setTimeout(() => res(new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } })), 1500));
      return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return prev(url, opts);
  };
  return true;
})()`;
const typeText = v => `(() => { const i = document.getElementById('crSearchInput'); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`;
await ev(installStub3);
await ev(`openRouteMenu()`);
await ev(`document.getElementById('rmCreate').click()`);
await ev(`document.getElementById('crDoorManual').click()`);
await pickCityVaughan(); // Beta 1.121: the city step precedes the street search (its query passed through unrecorded, so G1's call log still grades only the street search)
await ev(`(() => { window.__rowRenders = 0; new MutationObserver(() => { window.__rowRenders++; }).observe(document.getElementById('createResults'), { childList: true }); return true; })()`); // Beta 1.234: the render counter (see the section note) - installed before the burst, so G1 grades the burst's renders themselves
for (const p of ['b', 'bo', 'bor', 'bord']) { await ev(typeText(p)); await sleep(120); }
await ev(typeText('borde'));
const sgRows = await poll(`document.querySelectorAll('#createResults .crResult').length === 1`, 8000).catch(() => false);
await sleep(700); // any second debounced render would have fired by now
const SG1 = await J(`({ calls: window.__nomCalls.slice(), renders: window.__rowRenders, rows: document.querySelectorAll('#createResults .crResult').length, txt: (document.querySelector('#createResults .crResult') || {}).textContent || '' })`);
ok('G1 (Beta 1.234 re-derived) typing "borde" keystroke by keystroke fires exactly ONE debounced render (for the full text), renders its crossing row, and makes NO network query at all | ' + JSON.stringify(SG1),
  sgRows === true && SG1.calls.length === 0 && SG1.renders === 1 && SG1.rows === 1 && SG1.txt.indexOf('Bordeaux Drive') >= 0);
await ev(typeText('slowville'));
await poll(`document.querySelectorAll('#createResults .crHintRow').length === 1`, 8000); // 'slowville' matches no street in the extract: the hint is its whole answer, rendered on-device
await ev(typeText('borde'));
await poll(`document.querySelectorAll('#createResults .crResult').length === 1 && document.querySelector('#createResults .crResult').textContent.indexOf('Bordeaux') >= 0`, 8000);
await sleep(1800); // the old slow-answer window: through 1.233 the stub's slow 'slowville' answer landed inside it and the stale guard had to drop it - now nothing is in flight, and the row must simply stand
const SG2 = await J(`({ txt: (document.querySelector('#createResults .crResult') || {}).textContent || '', calls: window.__nomCalls.slice() })`);
ok('G2 (Beta 1.234 re-derived) no answer exists outside the device, so nothing can overwrite a newer search - the Bordeaux row stands through the old slow-answer window and the stub recorded no query | ' + JSON.stringify(SG2),
  SG2.txt.indexOf('Bordeaux') >= 0 && SG2.txt.indexOf('Slowville') < 0 && SG2.calls.length === 0);
await ev(`document.getElementById('crClear').click()`); // start from a closed box, so only Enter can open it inside the window below
await sleep(200);
await ev(typeText('bor'));
await sleep(120);
await ev(`document.getElementById('crSearchInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
await sleep(80); // 200 ms after the keystroke - well inside the 300 ms debounce (Beta 1.227): only Enter can have rendered
const SG3a = await J(`({ on: document.getElementById('createResults').classList.contains('on'), rows: document.querySelectorAll('#createResults .crResult').length, calls: window.__nomCalls.slice() })`);
await sleep(800); // the cancelled debounce must NOT fire a second render that disturbs the first
const SG3 = await J(`({ on: document.getElementById('createResults').classList.contains('on'), rows: document.querySelectorAll('#createResults .crResult').length, txt: (document.querySelector('#createResults .crResult') || {}).textContent || '', calls: window.__nomCalls.slice() })`);
ok('G3 (Beta 1.234 re-derived) Enter runs the typed query immediately (the box is open with its row before the debounce could fire) and the cancelled debounce never lands a duplicate - the same single row stands, still with no network query | ' + JSON.stringify(SG3),
  SG3a.on === true && SG3a.rows === 1 && SG3.on === true && SG3.rows === 1 && SG3.txt.indexOf('Bordeaux Drive') >= 0 && SG3.calls.length === 0);
await ev(`document.getElementById('crClear').click()`); // Beta 1.227: the clear disc empties the search - the old x's first job, on its own control now; covered in full in section (i)
await sleep(200);
await ev(`document.getElementById('crExit').click()`); // the back pill exits (the draft is empty, so no confirm)
await sleep(400);
const SG4 = await J(`({ creating })`);
ok('G4 the search-probe session exits create mode cleanly', SG4.creating === false);

// ---------- (h) the creation backdrop: POIs only (Beta 1.120) ----------
// With 5W loaded, entering create used to leave its painted streets and
// selection covering the picking map. Now the engine's route paint and
// street-name layers hide, and a POI for EVERY pack in the database
// (the map's own zoomed-out treatment) gives orientation instead.
const FX150 = { id: 'fx150', name: 'Fixture Route', area: 'Nowhere', primaries: [], roads: { 'Fixture Alpha': [[[43.845, -79.575], [43.845, -79.565]]], 'Fixture Beta': [[[43.855, -79.575], [43.855, -79.565]]] }, reference: {} };
await ev(`(() => { ROUTE_PACKS.push(${JSON.stringify(FX150)}); return true; })()`);
const engReady = await poll(`!!(window.map && map.getLayer && map.getLayer('t1-surface'))`, 30000).catch(() => false);
const H0 = await J(`({ surf: map.getLayoutProperty('t1-surface', 'visibility') || 'visible', names: map.getLayoutProperty('streetnamespt1', 'visibility') || 'visible', sel: map.getLayoutProperty('t1-sel', 'visibility') || 'visible', packs: ROUTE_PACKS.map(p => p.name) })`);
const Dpre = await ev(dump5wSrc);
await ev(`openRouteMenu()`);
await ev(`document.getElementById('rmCreate').click()`);
await ev(`document.getElementById('crDoorManual').click()`);
await pickCityVaughan(); // Beta 1.121: create mode (and its backdrop) now starts at the city pick
await sleep(600);
const H1 = await J(`({ surf: map.getLayoutProperty('t1-surface', 'visibility') || 'visible', names: map.getLayoutProperty('streetnamespt1', 'visibility') || 'visible', sel: map.getLayoutProperty('t1-sel', 'visibility') || 'visible', rec: (typeof crHiddenLayers !== 'undefined' && crHiddenLayers) ? crHiddenLayers.length : -1, poi: map.getSource('crPoi') ? map.getSource('crPoi').serialize().data.features.map(f => f.properties.name) : null, poiLayers: ['crPoiRing', 'crPoiDot', 'crPoiTxt'].map(id => !!map.getLayer(id)), draftSrc: !!map.getSource('crDraft') })`);
ok('H1 entering create hides the loaded route\'s paint, selection and street names (engine layers visibility none) - the engine stack MUST be ready in this session (test-suite restructure, 2026-11-09: the old either/or form passed vacuously when the engine layers were absent; absent layers now FAIL, here and in H3) - the recorded-count pin is re-derived at Beta 1.264: 37 = the 28 of the old list plus the nine Beta 1.259 feather layers the feather-leak fix adds to CR_ROUTE_LAYERS (drive217 grades the feathers themselves; proof-1264 pins the list against the stack) | engReady ' + engReady + ' | ' + JSON.stringify(H1),
  engReady === true && H1.surf === 'none' && H1.names === 'none' && H1.sel === 'none' && H1.rec === 37);
ok('H2 while creating, the backdrop shows a POI for EVERY pack in the database (5W, the created route, the fixture) and the draft overlay still exists | ' + JSON.stringify(H1.poi),
  !!H1.poi && H1.poi.length === H0.packs.length && H1.poi.indexOf('Route 5W') >= 0 && H1.poi.indexOf('Fixture Route') >= 0 && H1.poiLayers.every(Boolean) && H1.draftSrc === true);
await ev(`document.getElementById('crExit').click()`);
await sleep(500);
const H2 = await J(`({ surf: map.getLayoutProperty('t1-surface', 'visibility') || 'visible', names: map.getLayoutProperty('streetnamespt1', 'visibility') || 'visible', sel: map.getLayoutProperty('t1-sel', 'visibility') || 'visible', poi: !!map.getSource('crPoi'), creating })`);
ok('H3 exiting create restores the route paint exactly as it was and removes the POI backdrop (engine stack MUST be ready - no vacuous pass, see H1) | engReady ' + engReady + ' | ' + JSON.stringify(H2),
  engReady === true && H2.creating === false && H2.poi === false && H2.surf === H0.surf && H2.names === H0.names && H2.sel === H0.sel);
const Dpost = await ev(dump5wSrc);
ok('H4 the backdrop cycle never touched the 5W slot (byte-identical)', Dpost === Dpre);

// ---------- (i) theming, bar position, dropdown dismissal, the ✕ (Beta 1.120) ----------
await ev(`openRouteMenu()`);
await ev(`document.getElementById('rmCreate').click()`);
await ev(`document.getElementById('crDoorManual').click()`);
await pickCityVaughan();
await sleep(300);
const barRect = `(() => { const r = document.getElementById('createBar').getBoundingClientRect(); return { top: r.top, height: r.height }; })()`;
const IBday = await J(barRect);
await ev(`document.body.classList.add('night')`);
const IBnight = await J(barRect);
// Beta 1.129 premise update: the pick sheet's card is #createSheet itself now (one surface) - I2's "sheet" probe reads it instead of the #crPanel content, which is transparent by design. The meaning is unchanged: the create sheet wears --card-solid in both modes.
const themeProbe = `(() => { const cs = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).backgroundColor : ''; }; const probe = document.createElement('div'); probe.style.background = 'var(--card-solid)'; document.body.appendChild(probe); const token = getComputedStyle(probe).backgroundColor; probe.remove(); const wrapEl = document.querySelector('#crSearchWrap'); const wrapImg = wrapEl ? getComputedStyle(wrapEl).backgroundImage : ''; const wrapBg = wrapEl ? getComputedStyle(wrapEl).backgroundColor : ''; return { wrapImg, wrapBg, sheet: cs('#createSheet'), res: cs('#createResults'), row: cs('.crResult'), token }; })()`; // Beta 1.227: the wrap's surface is a background IMAGE (the app blue gradient), so the probe reads backgroundImage for it. Beta 1.232: the bar is monochrome - flat white by day (no image at all), the N2 glass gradient by night - so the probe reads its backgroundColor too. Beta 1.243: the night face leaves the glass for the create pill - flat white in BOTH themes - and the probe pair (image + colour) still separates the faces. Beta 1.244: the night face is the shared token black (the rim recipe's two gradient layers) - the image read carries it, the colour read goes transparent under the layers
const ITnight = await J(themeProbe);
await ev(`document.body.classList.remove('night')`);
const ITday = await J(themeProbe);
ok('I1 the search row sits lower by half its own height (fixed 50px row; top = 10 + 25 in the rig, no safe-area inset) in BOTH themes, nothing clipped | day ' + JSON.stringify(IBday) + ' night ' + JSON.stringify(IBnight),
  Math.abs(IBday.height - 50) <= 2 && Math.abs((IBday.top - 10) - IBday.height / 2) <= 3 && Math.abs(IBnight.height - 50) <= 2 && Math.abs((IBnight.top - 10) - IBnight.height / 2) <= 3);
ok('I2 (Beta 1.232 re-derived; Beta 1.243 re-derived; Beta 1.244 re-derived) the search bar wears the create pill BY DAY (flat white, no gradient) and the ONE shared token black at night (the rim recipe\'s two layers: the --card gradient over the fading rim gradient; through 1.242 the night face was the N2 glass, 1.243 made it white in both themes - a scope error Andrew corrected: the pill order covered the menu text boxes, not the bar over the map), while the "Your route" sheet still wears --card-solid by day and by night | day ' + JSON.stringify(ITday) + ' night ' + JSON.stringify(ITnight),
  ITday.wrapImg === 'none' && ITday.wrapBg === 'rgb(255, 255, 255)' && ITnight.wrapImg.includes('rgba(32, 33, 37, 0.94)') && ITnight.wrapImg.includes('rgba(255, 255, 255, 0.16)') && !ITnight.wrapImg.includes('78, 81, 90') && ITnight.wrapBg !== 'rgb(255, 255, 255)' && ITday.sheet === ITday.token && ITnight.sheet === ITnight.token && ITday.sheet !== ITnight.sheet);
ok('I3 (Beta 1.232 re-derived; Beta 1.244 re-derived) the results dropdown wears white by day and the --card token at night (rgba(32, 33, 37, 0.94) - the one token black; its hard-coded blue-black retired in 1.244), and the standing row - the single row a previous search left in the DOM - wears the first-row tint in both modes (the day tint neutral since 1.232) | day ' + JSON.stringify(ITday) + ' night ' + JSON.stringify(ITnight),
  ITday.res === 'rgb(255, 255, 255)' && ITnight.res === 'rgba(32, 33, 37, 0.94)' && ITday.row === 'rgb(242, 243, 245)' && ITnight.row === 'rgba(255, 255, 255, 0.06)');
await ev(typeText('borde'));
await poll(`document.getElementById('createResults').classList.contains('on') && document.querySelectorAll('#createResults .crResult').length === 1`, 8000);
const I4a = await J(`({ on: document.getElementById('createResults').classList.contains('on') })`);
await ev(`(() => { const c = document.querySelector('#map canvas') || document.getElementById('map'); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return true; })()`);
await sleep(250);
const I4 = await J(`({ on: document.getElementById('createResults').classList.contains('on'), creating })`);
ok('I4 tapping away (a pointerdown on the map) dismisses the results dropdown; create mode is untouched', I4a.on === true && I4.on === false && I4.creating === true);
await prepAtBordeaux(); // Beta 1.121: the tap below resolves from the prepared extract
await ev(tapStreet('Bordeaux Drive'));
const gotI = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Bordeaux Drive']`, 20000).catch(() => false);
ok('I5 after dismissing the dropdown, tapping a road still picks it (the dismissal never eats the pick)', gotI === true);
await ev(typeText('borde'));
await poll(`document.getElementById('createResults').classList.contains('on') && document.querySelectorAll('#createResults .crResult').length === 1`, 8000);
await ev(`document.getElementById('crClear').click()`);
const I6 = await J(`({ val: document.getElementById('crSearchInput').value, on: document.getElementById('createResults').classList.contains('on'), creating, disc: document.getElementById('crClear').classList.contains('on'), focus: document.activeElement === document.getElementById('crSearchInput') })`);
ok('I6 (Beta 1.227) the clear disc CLEARS the text and closes the results, hides itself, and keeps the focus in the input - it does not exit creating | ' + JSON.stringify(I6),
  I6.val === '' && I6.on === false && I6.creating === true && I6.disc === false && I6.focus === true);
await ev(typeText('borde'));
await poll(`document.getElementById('createResults').classList.contains('on') && document.querySelectorAll('#createResults .crResult').length === 1`, 8000);
await ev(`document.getElementById('crExit').click()`);
await sleep(400);
await ev(`(() => { const y = document.getElementById('crModalYes'); if (y && !document.getElementById('crModal').classList.contains('hidden')) y.click(); return true; })()`);
await sleep(400);
const I7 = await J(`({ creating })`);
ok('I7 (Beta 1.227) pressed with a search still up, the back pill EXITS creating in one press - it never clears first (the discard confirm still guards the draft)', I7.creating === false);

// ---------- (j) the preparation battery (Beta 1.121, CG-PF-06 + the whole-city amendment) ----------
// The network seam, controlled at fetch level with the app's REAL request
// path intact (crCityPrepare / crStartPrep -> crSourceExtract -> crQL ->
// crOverpassFetch -> fetch). The stub below answers from ONE dataset,
// filtered by the request's own decoded bbox - the honest seam for the
// grid cells, the fallback box and the per-street top-up alike - and
// records every geometry request body in __geoLog. The fixture city is
// SMALL (a 2 x 2 grid of ~4 km cells over [43.785..43.845] x
// [-79.610..-79.5105]) so the whole-city machinery runs at battery scale.
// The dataset adds synthetic streets to the real fixture: Edgewater
// Avenue (wholly inside the city - local now), Crosscell Avenue (crosses
// a CELL border - its ways arrive from two cells and one way is returned
// by BOTH, so the merged index must dedupe it by id and stitch it
// whole), Faraway Avenue and Farfaraway Avenue (both cross the CITY
// edge - through Beta 1.244 the first was completed by its ONE top-up
// and the second stayed PENDING; since Beta 1.245's city clip both join
// as their IN-CITY stretches with no top-up at all), Gapwater Avenue
// (crosses the city edge too, but its IN-CITY end sits in the grid's
// south-east cell, which S8b/S9 hold back at the stub: that end is
// genuinely unproven at tap time, so the clip cannot certify the
// street - it still gets its ONE top-up and still stays PENDING until
// a wider preparation sweeps it).
// Profiles (window.__jMode): healthy / throw / silent / status / remark
// / badjson / dense / stallbody / supersede / cityfail, plus __jDelayMs
// for honest latency. Delays honour the AbortSignal, as a real fetch
// does - a stub that ignores aborts grades nothing (the red drive's
// first run proved exactly that trap). Every scenario starts from a
// WIPED city cache: the cache is on-device state, and a scenario that
// inherits another's saved city grades nothing (the run-6 lesson).
const JDATA = (() => {
  const byId = {};
  for (const k of Object.keys(FIXTURE.overpass)) for (const e of FIXTURE.overpass[k]) byId[e.id] = { name: k, geometry: e.geometry };
  const seg = (id, name, pts) => { byId[id] = { name, geometry: pts.map(p => ({ lat: p[0], lon: p[1] })) }; };
  seg(9001, 'Edgewater Avenue', [[43.8000, -79.5750], [43.8100, -79.5750], [43.8200, -79.5750]]);
  seg(9002, 'Edgewater Avenue', [[43.8200, -79.5750], [43.8285, -79.5750]]);
  seg(9004, 'Edgewater Avenue', [[43.8285, -79.5750], [43.8360, -79.5750]]);
  seg(9003, 'Northgate Crescent', [[43.8285, -79.5800], [43.8285, -79.5750], [43.8285, -79.5700]]);
  seg(9010, 'Faraway Avenue', [[43.8060, -79.5600], [43.8200, -79.5600], [43.8500, -79.5600]]);
  seg(9011, 'Farfaraway Avenue', [[43.7950, -79.5600], [43.8440, -79.5600], [43.8750, -79.5600]]);
  seg(9012, 'Gapwater Avenue', [[43.8120, -79.5400], [43.8380, -79.5400], [43.8750, -79.5400]]);
  seg(9020, 'Crosscell Avenue', [[43.8150, -79.5650], [43.82093, -79.5650], [43.8260, -79.5650]]);
  seg(9021, 'Crosscell Avenue', [[43.8260, -79.5650], [43.8320, -79.5650]]);
  return { byId };
})();
const edgewaterLen = [9001, 9002, 9004].reduce((a, id) => a + wayLen(JDATA.byId[id].geometry), 0);
const farawayLen = wayLen(JDATA.byId[9010].geometry);
const farfarawayLen = wayLen(JDATA.byId[9011].geometry);
// Beta 1.245: the IN-CITY stretches of the three city-edge streets - each
// fixture line cut at the fixture city's north edge (43.845), computed
// from the fixture's own points (the clip interpolates the crossing on
// the segment that crosses, which is what these sums measure).
const farawayCityLen = wayLen([{ lat: 43.8060, lon: -79.5600 }, { lat: 43.8200, lon: -79.5600 }, { lat: 43.8450, lon: -79.5600 }]);
const farfarawayCityLen = wayLen([{ lat: 43.7950, lon: -79.5600 }, { lat: 43.8440, lon: -79.5600 }, { lat: 43.8450, lon: -79.5600 }]);
const gapwaterCityLen = wayLen([{ lat: 43.8120, lon: -79.5400 }, { lat: 43.8380, lon: -79.5400 }, { lat: 43.8450, lon: -79.5400 }]);
const crosscellLen = [9020, 9021].reduce((a, id) => a + wayLen(JDATA.byId[id].geometry), 0);
const JCITY = [{ display_name: 'Vaughan, Ontario, Canada', lat: '43.8150', lon: '-79.5600', boundingbox: ['43.785', '43.845', '-79.610', '-79.5105'], class: 'place', type: 'city', address: { city: 'Vaughan', state: 'Ontario', country: 'Canada', country_code: 'ca' } }];
const installStubJ = `(() => {
  const DATA = ${JSON.stringify(JDATA)};
  const CITY = ${JSON.stringify(JCITY)};
  const TORONTO = [{ display_name: 'Toronto, Ontario, Canada', lat: '43.6532', lon: '-79.3832', boundingbox: ['43.5810', '43.8555', '-79.6393', '-79.1150'], class: 'place', type: 'city', address: { city: 'Toronto', state: 'Ontario', country: 'Canada' } }];
  const prev = window.fetch.bind(window);
  window.__jMode = 'healthy'; window.__jDelayMs = 0; window.__jStatus = 503; window.__geoLog = []; window.__jAborted = 0; window.__jCityHold = false;
  const boxOf = raw => { const m = /\\(([-\\d.]+),([-\\d.]+),([-\\d.]+),([-\\d.]+)\\)/.exec(raw); return m ? { s: +m[1], w: +m[2], n: +m[3], e: +m[4] } : null; };
  const elsFor = raw => {
    const box = boxOf(raw); if (!box) return [];
    const nm = /"name"="([^"]+)"/.exec(raw); // the CORRECT grammar's name filter (quote-name-quote-equals-quote); the 1.120-era /name="/ pattern only ever matched the malformed form - a fossil of CG-PF-01 inside the old stubs
    const out = [];
    for (const id of Object.keys(DATA.byId)) {
      const w = DATA.byId[id];
      if (nm && w.name !== nm[1]) continue;
      if (!nm && raw.indexOf('["highway"]') < 0) continue;
      if (w.geometry.some(g => g.lat >= box.s && g.lat <= box.n && g.lon >= box.w && g.lon <= box.e)) out.push({ type: 'way', id: +id, tags: { name: w.name }, geometry: w.geometry });
    }
    return out;
  };
  const delayed = (make, ms, opts) => new Promise((res, rej) => { const to = setTimeout(() => res(make()), ms); const s = opts && opts.signal; if (s) s.addEventListener('abort', () => { window.__jAborted++; clearTimeout(to); const e = new Error('aborted'); e.name = 'AbortError'; rej(e); }); });
  const hang = opts => new Promise((res, rej) => { const s = opts && opts.signal; if (s) s.addEventListener('abort', () => { window.__jAborted++; const e = new Error('aborted'); e.name = 'AbortError'; rej(e); }); });
  window.fetch = (url, opts) => {
    const u = String(url);
    if (u.indexOf('nominatim.openstreetmap.org') >= 0 && u.indexOf('featuretype=city') >= 0) {
      const qm = /[?&]q=([^&]+)/.exec(u); const q = qm ? decodeURIComponent(qm[1]).toLowerCase() : '';
      if (window.__jMode === 'cityfail') return Promise.reject(new TypeError('fixture city lookup offline'));
      const payload = q.indexOf('toronto') >= 0 ? TORONTO : CITY;
      const mk = () => new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } });
      if (window.__jCityHold && q.indexOf('vaughan') >= 0) return delayed(mk, 4000, opts); // CG-PF-11's race: the remembered-city lookup is HELD while a competing pick lands
      return Promise.resolve(mk());
    }
    if (u.indexOf('overpass-api.de') >= 0 || u.indexOf('overpass.kumi.systems') >= 0) {
      const raw = decodeURIComponent((opts && opts.body) || '').replace(/^data=/, ''); // the QL itself, form-field prefix stripped - __geoLog grades the query, not the envelope
      window.__geoLog.push({ host: u.indexOf('kumi') >= 0 ? 'kumi' : 'de', body: raw });
      const mode = window.__jMode;
      const json = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
      if (mode === 'throw') return Promise.reject(new TypeError('fixture offline'));
      if (mode === 'silent') return hang(opts);
      if (mode === 'status') return Promise.resolve(new Response('fixture status', { status: window.__jStatus || 503 }));
      if (mode === 'remark') return Promise.resolve(json({ remark: 'fixture remark: simulated runtime error', elements: elsFor(raw) }));
      if (mode === 'badjson') return Promise.resolve(new Response('this is not json{', { status: 200, headers: { 'Content-Type': 'application/json' } }));
      if (mode === 'dense') return Promise.resolve(new Response(JSON.stringify({ elements: [], pad: 'x'.repeat(2300000) }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      if (mode === 'stallbody') {
        const s = opts && opts.signal;
        const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"elements":[')); if (s) s.addEventListener('abort', () => { try { c.error(new Error('aborted')); } catch (e) {} }); } });
        return Promise.resolve(new Response(stream, { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }
      if (mode === 'supersede') { const box = boxOf(raw); const inSmall = box && (Math.abs(box.s - 43.785) < 0.001 || Math.abs(box.s - 43.82093) < 0.001) && (Math.abs(box.w - (-79.61)) < 0.001 || Math.abs(box.w - (-79.56024)) < 0.001); return inSmall ? delayed(() => json({ elements: elsFor(raw) }), 3000, opts) : Promise.resolve(json({ elements: [] })); } // only the fixture city's OWN cell boxes (their exact grid edges) are slow - a bigger city's cells never share both edges
      if (window.__jHoldSE) { const box = boxOf(raw); if (box && raw.indexOf('"name"="') < 0 && Math.abs(box.s - 43.785) < 0.001 && Math.abs(box.w - (-79.56024)) < 0.001) return delayed(() => json({ elements: elsFor(raw) }), window.__jHoldMs || 12000, opts); } // Beta 1.245 (S8b/S9): the fixture grid's SOUTH-EAST cell (its exact edges: s 43.785, w -79.56024) answers __jHoldMs late - Gapwater Avenue's in-city end sits in that cell, so at tap time the end is genuinely unproven while the rest of the city has landed. Name-filtered requests (the top-up) carry a different box and are never held.
      const d = window.__jDelayMs || 0;
      const make = () => json({ elements: elsFor(raw) });
      return d > 0 ? delayed(make, d, opts) : Promise.resolve(make());
    }
    return prev(url, opts);
  };
  return true;
})()`;
const jWipe = async () => { await ev(`(async () => { await new Promise(res => { try { const rq = indexedDB.deleteDatabase('snowroute-citycache'); rq.onsuccess = () => res(); rq.onerror = () => res(); rq.onblocked = () => res(); } catch (e) { res(); } }); return true; })()`); };
const jEnter = async () => { await jWipe(); await ev(`openRouteMenu()`); await ev(`document.getElementById('rmCreate').click()`); await ev(`document.getElementById('crDoorManual').click()`); await pickCityVaughan(); };
const jExitDiscard = async () => { await ev(`document.getElementById('crExit').click()`); await sleep(400); await ev(`(() => { const y = document.getElementById('crModalYes'); if (y && !document.getElementById('crModal').classList.contains('hidden')) y.click(); return true; })()`); await sleep(400); };
const geoCount = async () => await ev(`(window.__geoLog || []).length`);
const geoSince = async n => await ev(`window.__geoLog.slice(` + n + `)`);
const batchBodies = log => (Array.isArray(log) ? log : []).map(x => x.body).filter(b => b.indexOf('["highway"]') >= 0);
const nameBodies = (log, name) => (Array.isArray(log) ? log : []).map(x => x.body).filter(b => b.indexOf('"name"="' + name + '"') >= 0);
await ev(installStubJ);
await ev(installFeatureStub);
// S1: grid grammar + real progress + cross-cell merge/dedupe + offline adds
await ev(`window.__jDelayMs = 5000`);
await jEnter();
await sleep(3200);
const S1mid = await J(`({ state: crPrepState, hint: !!document.getElementById('createHint'), hintOn: !!document.getElementById('createHint'), btnOn: document.getElementById('crHintBtn').style.display !== 'none' })`);
ok('J2a (Beta 1.176 - RE-DERIVED: through 1.175 this check pinned the in-flight "Loading Vaughan" part-count readout - part N of 4 with a seconds suffix - with Cancel) 3.2 s into a load whose answers take 5 s, no hint surface ' +
  'exists and no Cancel shows | ' + JSON.stringify(S1mid),
  S1mid.state === 'preparing' && S1mid.hint === false && S1mid.hintOn === false && S1mid.btnOn === false);
await ev(`crGrid.startedAt = Date.now() - 6000; crRenderHint(); true`); // seeded past the gate, as at F1b - the load itself is untouched and still in flight (its answers land at 5 s)
const S1gate = await J(`({ state: crPrepState, hint: !!document.getElementById('createHint'), btn: document.getElementById('crHintBtn').textContent, btnOn: document.getElementById('crHintBtn').style.display !== 'none' })`);
const gapAt166 = async (w, h) => {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true }, S);
  await ev(`crRenderHint(); true`);
  return await J(`(() => { const hr = document.getElementById('createBar').getBoundingClientRect(), `
    + `br = document.getElementById('crHintBtn').getBoundingClientRect(); return { gap: Math.round((br.top - hr.bottom) * 10) / 10, overlap: br.top < hr.bottom - 0.5 }; })()`);
};
const g166a = await gapAt166(390, 844);
const g166b = await gapAt166(430, 932);
await send('Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 2, mobile: true }, S);
await ev(`crRenderHint(); true`);
ok('J2a1 (Beta 1.176, re-derived 1.296: the percentage readout is cut) past the gate the SAME in-flight load offers Cancel and no readout - and Cancel hangs BELOW the create bar BY MEASUREMENT (rendered bounding boxes: gap > 0, ' +
  'zero overlap) at 390 px (gap ' + g166a.gap + ' px) and 430 px (gap ' + g166b.gap + ' px) | ' + JSON.stringify(S1gate),
  S1gate.state === 'preparing' && S1gate.hint === false && S1gate.btn === 'Cancel' && S1gate.btnOn === true && g166a.gap > 0 && g166a.overlap === false && g166b.gap > 0 && g166b.overlap === false);
const s1Ready = await poll(`crPrepState === 'ready'`, 30000).catch(() => false);
await ev(`window.__jDelayMs = 0`);
const S1log = await geoSince(0);
const s1Batches = batchBodies(S1log);
const cellKey = b => { const m = /\(([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)\)/.exec(b); return m ? m.slice(1).join(',') : '?'; };
const s1Cells = new Set(s1Batches.map(cellKey));
const s1Grammar = s1Batches.every(b => /^\[out:json\]\[timeout:\d+\];way\["name"\]\["highway"\]\([-\d.,]+\);out geom;$/.test(b));
const s1InCity = s1Batches.every(b => { const m = /\(([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)\)/.exec(b); return m && +m[1] >= 43.784 && +m[3] <= 43.846 && +m[2] >= -79.611 && +m[4] <= -79.5095; });
ok('J1 (grammar, whole-city) picking Vaughan fired the GRID: exactly 4 cell requests (2 x 2 over the fixture city), every decoded body the single builder\'s correct batch grammar (way["name"]["highway"] over a cell inside the city box), no malformed literal anywhere | cells: ' + s1Cells.size + ', bodies: ' + s1Batches.length,
  s1Ready === true && s1Batches.length === 4 && s1Cells.size === 4 && s1Grammar && s1InCity && !S1log.some(x => /way\["name="/.test(x.body)));
const S1cov = await J(`({ cross: crCov && crCov.byName['Crosscell Avenue'] ? crCov.byName['Crosscell Avenue'].length : -1, boxes: crCov ? crCov.boxes.length : -1, w9020: crCov ? Object.keys(crCov.byId).filter(id => id === '9020').length : -1 })`);
await ev(tapRoad('Crosscell Avenue', 43.8230, -79.5650));
const gotCross = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Crosscell Avenue']`, 15000).catch(() => false);
const S1x = await J(`({ total: draft && draft.roads['Crosscell Avenue'] ? Math.round(computeStretches(draft.roads)['Crosscell Avenue'].total) : -1 })`);
ok('J1c (cross-cell merge) Crosscell Avenue crosses a cell border: way 9020 was returned by BOTH row cells yet is stored ONCE (dedupe by way id), and the tap stitches the street WHOLE from the merged index (' + Math.round(crosscellLen) + ' m across both cells) | ' + JSON.stringify(S1cov) + ' ' + JSON.stringify(S1x),
  S1cov.cross === 2 && S1cov.boxes === 4 && S1cov.w9020 === 1 && gotCross === true && Math.abs(S1x.total - crosscellLen) <= crosscellLen * 0.03);
const gcS1 = await geoCount();
await ev(`window.__jMode = 'throw'`);
await ev(tapStreet('Bordeaux Drive'));
const gotB5 = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Bordeaux Drive']`, 15000).catch(() => false);
await ev(tapStreet('Alderson Avenue'));
const gotA5 = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Alderson Avenue']`, 15000).catch(() => false);
const gcS1b = await geoCount();
ok('J5 (offline after ready) with the service now THROWING on every request, Bordeaux and Alderson still add from the loaded city at full length - and the geometry request count does not move (' + gcS1 + ' -> ' + gcS1b + ')',
  gotB5 === true && gotA5 === true && gcS1b === gcS1);
await ev(`window.__jMode = 'healthy'`);
await jExitDiscard();
// S2: the fallback box at the measured latency, SCALED through the CR_TIMING
// seam (test-suite restructure, 2026-11-09): the delay and the budgets shrink
// together at the real ratios (delay 4.5 s = 64% of the 7 s attempt cap,
// itself inside a 12 s budget - the full-size form is 45 s / 70 s / 120 s,
// pinned statically by J0), so the graded structure is identical and the
// case costs a tenth of the time. J2b below already used this seam.
await jEnter();
await poll(`crPrepState === 'ready'`, 20000);
await ev(`window.__savedTimingS2 = [CR_TIMING.budgetMs, CR_TIMING.attempt1Ms]; CR_TIMING.budgetMs = 12000; CR_TIMING.attempt1Ms = 7000; window.__jDelayMs = 4500`);
const bt0 = Date.now();
await ev(`crStartPrep({ lat: 43.9, lng: -79.56 })`); // an anchor OUTSIDE the city: the fallback box path
await sleep(2000);
const S2mid = await J(`({ state: crPrepState, hint: !!document.getElementById('createHint'), hintOn: !!document.getElementById('createHint'), btnOn: document.getElementById('crHintBtn').style.display !== 'none' })`);
await ev(`crPrep.startedAt = Date.now() - 6000; crRenderHint(); true`); // the box's own clock seeded past the Beta 1.176 gate: the scaled wait (4.5 s) sits inside the gate by the same wall-clock rule that governs the full-size wait's first 5 s - the seed grades the readout's FORM, the budget structure below grades its timing
const S2gate = await J(`({ state: crPrepState, hint: !!document.getElementById('createHint'), btn: document.getElementById('crHintBtn').textContent, btnOn: document.getElementById('crHintBtn').style.display !== 'none' })`);
const s2Ready = await poll(`crPrepState === 'ready'`, 20000).catch(() => false);
const s2Ms = Date.now() - bt0;
await ev(`window.__jDelayMs = 0; CR_TIMING.budgetMs = window.__savedTimingS2[0]; CR_TIMING.attempt1Ms = window.__savedTimingS2[1]`);
ok('J2a2 (latency, fallback box, scaled 10x via CR_TIMING - J0 pins the real caps) a CORRECT answer arriving at 64% of the attempt cap (4.5 s of 7 s; full-size 45 s of 70 s, the measured overpass-api.de profile) SUCCEEDS inside the budget - RE-DERIVED for Beta 1.176 (through 1.175 the mid-wait clause pinned the ticking seconds readout "Preparing street shapes for Vaughan… T s" with Cancel): mid-wait (2 s) the hint is EMPTY under the 5 s gate, and past the gate (clock seeded) the box readout is "Preparing street shapes for Vaughan…" - its truthful wording with NO seconds suffix and no percentage (one fetch has no countable parts) - with Cancel up; 1.120 killed this answer at its 40 s attempt cap | mid: ' + JSON.stringify(S2mid) + ', gated: ' + JSON.stringify(S2gate) + ', elapsed ' + s2Ms + ' ms',
  S2mid.state === 'preparing' && S2mid.hint === false && S2mid.hintOn === false && S2mid.btnOn === false
  && S2gate.state === 'preparing' && S2gate.hint === false && S2gate.btn === 'Cancel' && S2gate.btnOn === true && s2Ready === true && s2Ms >= 4400);
await jExitDiscard();
// S3: the failure matrix on the GRID - every cell failing ends honestly
const failGrid = async (mode, status) => {
  await ev(`window.__jMode = '` + mode + `'` + (status ? `; window.__jStatus = ` + status : ''));
  const gc0 = await geoCount();
  await jEnter();
  const r = await poll(`crPrepState === 'failed' || crPrepState === 'degraded'`, 30000).catch(() => false);
  const F = await J(`({ state: crPrepState, kind: crPrepFail && crPrepFail.kind, status: crPrepFail && crPrepFail.status, remark: crPrepFail && crPrepFail.remark, boxes: crCov ? crCov.boxes.length : -1,` +
    ` hint: !!document.getElementById('createHint'), btn: document.getElementById('crHintBtn').textContent })`);
  const reqs = (await geoCount()) - gc0;
  await jExitDiscard();
  await ev(`window.__jMode = 'healthy'`);
  return { r, F, reqs };
};
const G1m = await failGrid('status', 503);
ok('J4a (failure matrix, grid) HTTP 503 from both instances for EVERY cell -> FAILED kind=error (503), no cell committed, bounded requests (' + G1m.reqs + ' for 4 cells x 2 tries x 2 hosts max 16), Retry offered | ' + JSON.stringify(G1m.F),
  G1m.r && G1m.F.state === 'failed' && G1m.F.kind === 'error' && G1m.F.status === 503 && G1m.F.boxes === 0 && G1m.reqs > 0 && G1m.reqs <= 16 && G1m.F.btn === 'Retry');
const G2m = await failGrid('status', 429);
ok('J4b (failure matrix, grid) HTTP 429 for every cell -> FAILED kind=error (429), no coverage | ' + JSON.stringify(G2m.F),
  G2m.r && G2m.F.state === 'failed' && G2m.F.kind === 'error' && G2m.F.status === 429 && G2m.F.boxes === 0);
const G3m = await failGrid('remark');
ok('J4c (failure matrix, grid) HTTP 200 WITH an Overpass remark AND elements attached, for every cell -> FAILED kind=error: partial output is never promoted | ' + JSON.stringify(G3m.F),
  G3m.r && G3m.F.state === 'failed' && G3m.F.kind === 'error' && String(G3m.F.remark || '').indexOf('fixture remark') >= 0 && G3m.F.boxes === 0);
const G4m = await failGrid('badjson');
ok('J4d (failure matrix, grid) malformed JSON for every cell -> FAILED kind=badjson, no coverage | ' + JSON.stringify(G4m.F),
  G4m.r && G4m.F.state === 'failed' && G4m.F.kind === 'badjson' && G4m.F.boxes === 0);
const G5m = await failGrid('dense');
ok('J8 (dense, grid) a >2 MB payload for every cell is cut off WHILE streaming -> FAILED kind=dense, silently since Beta 1.296 (the too-dense hint is cut), no coverage | ' + JSON.stringify(G5m.F),
  G5m.r && G5m.F.state === 'failed' && G5m.F.kind === 'dense' && G5m.F.hint === false && G5m.F.boxes === 0);
await jEnter();
const j4eReady = await poll(`crPrepState === 'ready'`, 20000).catch(() => false);
ok('J4e after the failure matrix, a healthy city load still succeeds in a fresh session (no failure latches)', j4eReady === true); // test-suite restructure (2026-11-09): this check was literally ok(..., true) with its readiness poll discarded - vacuous. The poll's result IS the assertion now.
await jExitDiscard();
// S4: silence + the stalled body, on the fallback box with shrunk budgets
const failBox = async mode => {
  await jEnter();
  await poll(`crPrepState === 'ready'`, 20000);
  await ev(`window.__jMode = '` + mode + `'`);
  await ev(`window.__savedTiming = [CR_TIMING.budgetMs, CR_TIMING.attempt1Ms]; CR_TIMING.budgetMs = 2500; CR_TIMING.attempt1Ms = 1500`);
  const gc0 = await geoCount();
  const t0 = Date.now();
  await ev(`crStartPrep({ lat: 43.9, lng: -79.56 })`);
  const r = await poll(`crPrepState === 'failed'`, 20000).catch(() => false);
  const el = Date.now() - t0;
  const F = await J(`({ state: crPrepState, kind: crPrepFail && crPrepFail.kind, fromGrid: crFailFromGrid })`);
  const reqs = (await geoCount()) - gc0;
  await ev(`CR_TIMING.budgetMs = window.__savedTiming[0]; CR_TIMING.attempt1Ms = window.__savedTiming[1]`);
  await ev(`window.__jMode = 'healthy'`);
  await ev(`document.getElementById('crHintBtn').click()`); // Retry: the BOX again (not a grid resume - crFailFromGrid must say so)
  const rec = await poll(`crPrepState === 'ready'`, 20000).catch(() => false);
  await jExitDiscard();
  return { r, F, el, reqs, rec };
};
const FB1 = await failBox('silent');
ok('J2b (latency) both instances SILENT on the fallback box: terminal honest failure (kind=unreachable) inside the budget - shrunk to 2.5 s through the CR_TIMING seam; the budget STRUCTURE is what is graded, elapsed ' + FB1.el + ' ms, ' + FB1.reqs + ' bounded attempts; Retry then re-runs the BOX and recovers | ' + JSON.stringify(FB1.F),
  FB1.r && FB1.F.kind === 'unreachable' && FB1.F.fromGrid === false && FB1.el < 11000 && FB1.reqs === 2 && FB1.rec === true);
const FB2 = await failBox('stallbody');
ok('J3 (body stall, CG-PF-03) headers land instantly but the body never finishes: the deadline still fires THROUGH body consumption - FAILED kind=unreachable in ' + FB2.el + ' ms instead of hanging forever | ' + JSON.stringify(FB2.F),
  FB2.r && FB2.F.kind === 'unreachable' && FB2.el < 11000 && FB2.reqs === 2);
// S5: cancel keeps the loaded parts; resume fetches ONLY the missing; the saved city then loads with ZERO requests
await ev(`window.__jDelayMs = 2500`);
await jEnter();
await sleep(900);
const abS5a = await ev(`window.__jAborted`);
await ev(`document.getElementById('crHintBtn').click()`); // Cancel
await sleep(300);
const abS5b = await ev(`window.__jAborted`);
const S5a = await J(`({ state: crPrepState, done: crGrid ? crGrid.cells.filter(c => c.state === 'done').length : -1, total: crGrid ? crGrid.cells.length : -1, boxes: crCov ? crCov.boxes.length : -1, btn: document.getElementById('crHintBtn').textContent })`);
const gcS5a = await geoCount();
await sleep(1500);
const gcS5b = await geoCount();
await ev(`window.__jDelayMs = 0`);
await ev(`document.getElementById('crHintBtn').click()`); // Resume
const s5Ready = await poll(`crPrepState === 'ready'`, 20000).catch(() => false);
const gcS5c = await geoCount();
ok('J6a (race: cancel + resume) Cancel mid-load aborts the in-flight downloads themselves (aborts ' + abS5a + ' -> ' + abS5b + ', CG-PF-10), stops scheduling (requests frozen ' + gcS5a + ' -> ' + gcS5b + '), and KEEPS the parts already loaded; Resume then fetches ONLY the missing parts (' + (gcS5c - gcS5b) + ' requests for ' + (S5a.total - S5a.done) + ' missing) | ' + JSON.stringify(S5a),
  abS5b > abS5a && gcS5b === gcS5a && S5a.done >= 0 && S5a.boxes === S5a.done && s5Ready === true && (gcS5c - gcS5b) === (S5a.total - S5a.done));
await jExitDiscard();
const gcS5d = await geoCount();
await ev(`openRouteMenu()`);
await ev(`document.getElementById('rmCreate').click()`);
await ev(`document.getElementById('crDoorManual').click()`);
await pickCityVaughan();
const s5Cached = await poll(`crPrepState === 'ready'`, 15000).catch(() => false);
const gcS5e = await geoCount();
const S5b = await J(`({ fromCache: crGrid && crGrid.fromCache, hint: !!document.getElementById('createHint'), on: !!document.getElementById('createHint'), btnShown: document.getElementById('crHintBtn').style.display !== 'none' })`);
ok('J11a (persistence) re-picking the completed city loads it from the ON-DEVICE CACHE: ready with ZERO new geometry requests (' + gcS5d + ' -> ' + gcS5e + '), the hint says NOTHING (Beta 1.223: the loaded-city confirmation is removed - silence means it loaded), and NO Refresh button is offered (Beta 1.153: a healthy cached city offers no reload - the pre-1.153 claim here asserted the Refresh offer this round removed) | ' + JSON.stringify(S5b),
  s5Cached === true && gcS5e === gcS5d && S5b.fromCache === true && S5b.hint === false && S5b.on === false && S5b.btnShown === false);
await jExitDiscard();
// S6: exit mid-load - the downloads stop; nothing lands in the next session
await jWipe();
await ev(`window.__jDelayMs = 2500`);
await ev(`openRouteMenu()`);
await ev(`document.getElementById('rmCreate').click()`);
await ev(`document.getElementById('crDoorManual').click()`);
await pickCityVaughan();
await poll(`!!(typeof crGrid !== 'undefined' && crGrid && crGrid.ops && crGrid.ops.size >= 1)`, 10000).catch(() => false); // the downloads must actually be IN FLIGHT before the exit - the grid's first fetch waits on the cache read, and an exit that lands before it has nothing to abort (the invariant is that exit stops live downloads, graded on live downloads)
await sleep(300);
const abS6a = await ev(`window.__jAborted`);
await jExitDiscard();
await sleep(300);
const abS6b = await ev(`window.__jAborted`);
await ev(`window.__jDelayMs = 0`);
await jEnter();
const S6 = await J(`({ streets: draft ? Object.keys(draft.roads).length : -1, pend: Object.keys(crPending).length, busy: crPickBusy })`);
const s6Ready = await poll(`crPrepState === 'ready' || crPrepState === 'degraded'`, 20000).catch(() => false);
ok('J6b (race: exit) leaving mid-load aborts the downloads themselves (aborts ' + abS6a + ' -> ' + abS6b + ', CG-PF-10); the next session opens clean (no draft streets, no pending, picker free) and its own load proceeds | ' + JSON.stringify(S6),
  abS6b > abS6a && S6.streets === 0 && S6.pend === 0 && S6.busy === false && s6Ready === true);
await jExitDiscard();
// S7: a city switch supersedes the old grid - its late cells land nowhere
await jWipe();
await ev(`window.__jMode = 'supersede'`);
await ev(`openRouteMenu()`);
await ev(`document.getElementById('rmCreate').click()`);
await ev(`document.getElementById('crDoorManual').click()`);
await pickCityVaughan(); // Vaughan's cells: delayed 3 s by the supersede profile
await sleep(500);
await ev(`crPickCity({ display_name: 'Toronto, Ontario, Canada', lat: '43.6532', lon: '-79.3832', boundingbox: ['43.5810', '43.8555', '-79.6393', '-79.1150'], class: 'place', type: 'city', address: { city: 'Toronto', state: 'Ontario', country: 'Canada' } })`);
const s7Ready = await poll(`crPrepState === 'ready'`, 25000).catch(() => false);
await sleep(3500); // Vaughan's delayed cells land inside this window - in the OLD grid's name only
const S7 = await J(`({ city: crCity && crCity.name, gridName: crGrid && crGrid.name, names: crCov ? Object.keys(crCov.byName) : ['<none>'], boxes: crCov ? crCov.boxes.length : -1, cells: crGrid ? crGrid.cells.length : -1 })`);
await ev(`window.__jMode = 'healthy'`);
ok('J6c (race: supersede) switching city mid-load supersedes the old grid: Toronto\'s own (empty) extract commits, and Vaughan\'s late full dataset NEVER lands in it | ' + JSON.stringify(S7),
  s7Ready === true && S7.city === 'Toronto' && S7.gridName === 'Toronto' && S7.names.length === 0 && S7.boxes === S7.cells);
await jExitDiscard();
// S8: the city clip (Beta 1.245) - Faraway and Farfaraway join as their in-city stretches with NO top-up; an outside tap leaves a working remedy. (Through Beta 1.244 this section graded the old edge chain: Faraway completed by its ONE top-up, Farfaraway pending until the wider preparation swept it. Andrew's 1.245 direction - a tap selects only the stretch inside the working city - supersedes both; the fail-closed chain survives on Gapwater Avenue in S8b, whose in-city end is genuinely unproven.)
await jEnter();
await poll(`crPrepState === 'ready'`, 20000);
await ev(tapRoad('Ghost Avenue', 43.91, -79.5)); // absent AND outside the city (east of it - a box there touches no fixture street)
const S8g = await J(`({ btn: document.getElementById('crHintBtn').textContent, btnOn: document.getElementById('crHintBtn').style.display !== 'none', state: crPrepState })`);
await ev(`document.getElementById('crHintBtn').click()`); // Prepare this area - at the TAP point
const s8gPrep = await poll(`crCov && crCov.boxes.some(b => 43.91 >= b.s && 43.91 <= b.n && -79.5 >= b.w && -79.5 <= b.e)`, 20000).catch(() => false);
ok('J9b (remedy works, CG-PF-09) with the city READY, a tap outside it still leaves a visible "Prepare this area" button (' + JSON.stringify(S8g) + '); tapping it prepares around the TAPPED point and the new coverage contains it | covered: ' + s8gPrep,
  S8g.btn === 'Prepare this area' && S8g.btnOn && S8g.state === 'ready' && s8gPrep === true);
const gcS8 = await geoCount();
const ft0 = Date.now();
await ev(tapStreet('Faraway Avenue'));
const gotFar = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Faraway Avenue']`, 20000).catch(() => false);
const fMs = Date.now() - ft0;
const S8log = await geoSince(gcS8);
const farTopups = nameBodies(S8log, 'Faraway Avenue');
const S8a = await J(`({ total: draft && draft.roads['Faraway Avenue'] ? Math.round(computeStretches(draft.roads)['Faraway Avenue'].total) : -1, maxLat: draft && draft.roads['Faraway Avenue'] ? Math.max(...draft.roads['Faraway Avenue'].flat().map(p => p[0])) : -1 })`);
ok('J7a (city clip, Beta 1.245) Faraway Avenue crosses the CITY edge: it now resolves LOCALLY as its IN-CITY stretch (' + Math.round(farawayCityLen) + ' m of the whole ' + Math.round(farawayLen) + ' m) - NO top-up fires (the pre-1.245 form burned the top-up\'s whole budget on out-of-city geometry), no stored point lies past the city edge, and the pick is immediate (elapsed ' + fMs + ' ms) | top-ups: ' + farTopups.length + ', got ' + JSON.stringify(S8a),
  gotFar === true && fMs < 4000 && farTopups.length === 0 && Math.abs(S8a.total - farawayCityLen) <= farawayCityLen * 0.03 && S8a.maxLat <= 43.84501);
await ev(tapStreet('Farfaraway Avenue'));
const gotFF = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Farfaraway Avenue']`, 20000).catch(() => false);
const S8b = await J(`({ inDraft: !!(draft && draft.roads['Farfaraway Avenue']), pend: crPending['Farfaraway Avenue'] !== undefined, total: draft && draft.roads['Farfaraway Avenue'] ? Math.round(computeStretches(draft.roads)['Farfaraway Avenue'].total) : -1 })`);
const ffTopups = nameBodies(await geoSince(gcS8), 'Farfaraway Avenue');
ok('J7b (city clip, Beta 1.245) Farfaraway Avenue - the pre-1.245 PENDING case, whose far end outran even its top-up - now joins at once as its IN-CITY stretch (' + Math.round(farfarawayCityLen) + ' m): in the draft, NOT pending, NO top-up | top-ups: ' + ffTopups.length + ', got ' + JSON.stringify(S8b),
  gotFF === true && S8b.inDraft === true && S8b.pend === false && ffTopups.length === 0 && Math.abs(S8b.total - farfarawayCityLen) <= farfarawayCityLen * 0.03);
await ev(tapStreet('Edgewater Avenue'));
const gotEdge2 = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Edgewater Avenue']`, 15000).catch(() => false);
const S8d = await J(`({ total: draft && draft.roads['Edgewater Avenue'] ? Math.round(computeStretches(draft.roads)['Edgewater Avenue'].total) : -1 })`);
ok('J7c (whole-city contrast) Edgewater Avenue - the OLD box design\'s edge case, completed only by a top-up - now resolves LOCALLY from the city extract (' + Math.round(edgewaterLen) + ' m), no top-up at all | ' + JSON.stringify(S8d),
  gotEdge2 === true && Math.abs(S8d.total - edgewaterLen) <= edgewaterLen * 0.03);
await jExitDiscard();
// S8b: the clip's fail-closed seam (Beta 1.245) - Gapwater Avenue crosses the city edge, but its IN-CITY end sits in the grid's south-east cell, which the stub holds back (__jHoldSE): at tap time that end is genuinely unproven, so the clip cannot certify the street - the ONE top-up still fires (its slow answer accepted, CG-PF-07), the street still PENDS, and the wider preparation's sweep completes it as its in-city stretch.
await ev(`window.__jHoldSE = true; window.__jHoldMs = 12000`);
await jEnter();
const partialGap = await poll(`crCov && crCov.boxes.length >= 2 && crPrepState !== 'ready'`, 20000).catch(() => false);
const gcS8b = await geoCount();
await ev(`window.__savedTopup = [CR_TIMING.topupBudgetMs, CR_TIMING.topupAttempt1Ms]; CR_TIMING.topupBudgetMs = 9000; CR_TIMING.topupAttempt1Ms = 6000; window.__jDelayMs = 4500`); // scaled 10x via the seam (restructure, 2026-11-09): delay 4.5 s = 75% of the 6 s top-up attempt cap inside a 9 s top-up budget - the full-size form is 45 s / 60 s / 90 s, pinned statically by J0
const gt0 = Date.now();
await ev(tapStreet('Gapwater Avenue'));
const pendGap = await poll(`crPending['Gapwater Avenue'] !== undefined`, 20000).catch(() => false);
const gMs = Date.now() - gt0;
await ev(`window.__jDelayMs = 0; CR_TIMING.topupBudgetMs = window.__savedTopup[0]; CR_TIMING.topupAttempt1Ms = window.__savedTopup[1]`);
const S8blog = await geoSince(gcS8b);
const gapTopups = nameBodies(S8blog, 'Gapwater Avenue');
const S8e = await J(`({ inDraft: !!(draft && draft.roads['Gapwater Avenue']), pendRow: (document.getElementById('crPickList').textContent || '').indexOf('PENDING') >= 0, count: document.getElementById('crCount').textContent })`);
ok('J7d (city clip fail-closed + CG-PF-07, scaled 10x via CR_TIMING - J0 pins the real caps) Gapwater Avenue crosses the city edge, but its IN-CITY end is unproven (the south-east cell has not landed): the clip does NOT certify it - ONE targeted top-up fires with the correct grammar (way["name"="Gapwater Avenue"]), its primary answer landing at 75% of the top-up attempt cap (4.5 s of 6 s; full-size 45 s of 60 s) is ACCEPTED (elapsed ' + gMs + ' ms - the verified build\'s 40 s top-up cap killed exactly this), and the street still stays PENDING - listed as pending, NOT in the draft, NOT in the count | partial coverage at tap: ' + partialGap + ', top-ups: ' + gapTopups.length + ', got ' + JSON.stringify(S8e),
  partialGap === true && pendGap === true && gMs >= 4400 && gapTopups.length === 1 && S8e.inDraft === false && S8e.pendRow && S8e.count.indexOf('Gapwater') < 0);
await poll(`crPrepState === 'ready'`, 25000).catch(() => false); // the held cell lands and the preparation settles first: while it is still landing, the hint button is the LOAD's Cancel, not the remedy - and a grid landing does not sweep pending streets, so Gapwater is still pending, with the remedy now on the button
const S8f0 = await J(`({ btn: document.getElementById('crHintBtn').textContent, btnOn: document.getElementById('crHintBtn').style.display !== 'none' })`);
await ev(`document.getElementById('crHintBtn').click()`); // Prepare wider area - around the street's open end; the landing box SWEEPS the pending street complete (Beta 1.245: as its in-city stretch - its in-city end is verified by the top-up's own committed box, its other end is the city edge itself)
const sweptGap = await poll(`typeof draft !== 'undefined' && draft && !!draft.roads['Gapwater Avenue']`, 25000).catch(() => false);
const S8f = await J(`({ total: draft && draft.roads['Gapwater Avenue'] ? Math.round(computeStretches(draft.roads)['Gapwater Avenue'].total) : -1, pend: Object.keys(crPending).length })`);
ok('J9c (remedy works, CG-PF-09; Beta 1.245 form) the pending street offers a working "Prepare wider area" button (' + JSON.stringify(S8f0) + '): the wider preparation lands and the street completes by the sweep as its IN-CITY stretch (' + Math.round(gapwaterCityLen) + ' m) - pending cleared, no re-tap needed | ' + JSON.stringify(S8f),
  S8f0.btn === 'Prepare wider area' && S8f0.btnOn && sweptGap === true && Math.abs(S8f.total - gapwaterCityLen) <= gapwaterCityLen * 0.03 && S8f.pend === 0);
await ev(`window.__jHoldSE = false`);
await jExitDiscard();
// S9: the top-up-after-exit race (Beta 1.245: the tapping street is Gapwater Avenue - Faraway resolves locally now; Gapwater's held cell makes its top-up genuinely fire)
await ev(`window.__jHoldSE = true; window.__jHoldMs = 12000`);
await jEnter();
await poll(`crCov && crCov.boxes.length >= 2 && crPrepState !== 'ready'`, 20000).catch(() => false);
await ev(`window.__jDelayMs = 2500`);
await ev(tapStreet('Gapwater Avenue')); // its in-city end is unproven: the top-up is now in flight
await sleep(300);
await ev(`exitCreate()`);
await sleep(3200); // the top-up completes into a closed session
await ev(`window.__jDelayMs = 0; window.__jHoldSE = false`);
await ev(`openRouteMenu()`);
await ev(`document.getElementById('rmCreate').click()`);
await ev(`document.getElementById('crDoorManual').click()`);
await pickCityVaughan();
const S9 = await J(`({ pend: Object.keys(crPending).length, streets: draft ? Object.keys(draft.roads).length : -1, busy: crPickBusy })`);
ok('J6d (race: late top-up) a top-up completing after exit changes nothing: the next session opens clean (no pending, no draft streets, picker free) | ' + JSON.stringify(S9),
  S9.pend === 0 && S9.streets === 0 && S9.busy === false);
await jExitDiscard();
// S10: the adversarial junction, against the shipped resolver (CG-PF-08)
const ADV = await ev(`(() => { const els = [
  { type: 'way', id: 1, tags: { name: 'Main Road' }, geometry: [{ lat: 0.5, lon: 0.5 }, { lat: 0.5, lon: 2 }] },
  { type: 'way', id: 2, tags: { name: 'Cross Road' }, geometry: [{ lat: 0.6, lon: 0.6 }, { lat: 0.5, lon: 2 }] }
]; const keep = crCov, keepCity = crCity; crCity = null; crCov = crCovFromWays(crIndexWays(els, {}), [{ s: 0, w: 0, n: 1, e: 1 }]); const r = crResolve('Main Road', { lat: 0.5, lng: 0.75 }); crCov = keep; crCity = keepCity; return r.status; })()`);
ok('J8b (adversarial junction, CG-PF-08) a cross street touching an out-of-coverage endpoint does NOT certify the street complete: resolve returns edge, not ok | got ' + ADV, ADV === 'edge');
// S10b: the city clip at the resolver (Beta 1.245) - the same Gapwater line twice: its in-city end outside verified coverage (edge, the clip does not certify it) and covered (ok, the one stitched in-city line). crCity is SET here - the clip is the subject - where J8b above nulls it to isolate the junction rule.
const CLIP = await ev(`(() => { const els = [
  { type: 'way', id: 7, tags: { name: 'Gapwater Avenue' }, geometry: [{ lat: 43.8120, lon: -79.5400 }, { lat: 43.8380, lon: -79.5400 }, { lat: 43.8750, lon: -79.5400 }] }
]; const keepCov = crCov, keepCity = crCity;
  crCity = { name: 'Fixture', bbox: { s: 43.785, w: -79.610, n: 43.845, e: -79.5105 } };
  const NE = { s: 43.82093, w: -79.56024, n: 43.845, e: -79.5105 }, SE = { s: 43.785, w: -79.56024, n: 43.82093, e: -79.5105 };
  crCov = crCovFromWays(crIndexWays(els, {}), [NE]);
  const unproven = crResolve('Gapwater Avenue', { lat: 43.8300, lng: -79.5400 });
  crCov = crCovFromWays(crIndexWays(els, {}), [NE, SE]);
  const proven = crResolve('Gapwater Avenue', { lat: 43.8300, lng: -79.5400 });
  crCov = keepCov; crCity = keepCity;
  const lineLen = line => { let s = 0; for (let i = 1; i < line.length; i++) s += distM(line[i - 1], line[i]); return s; };
  return { unproven: unproven.status, proven: proven.status, segs: proven.segs ? proven.segs.length : -1,
    metres: proven.segs ? Math.round(proven.segs.reduce((a, g) => a + lineLen(g), 0)) : -1,
    maxLat: proven.segs ? Math.max(...proven.segs.flat().map(p => p[0])) : -1,
    minLat: proven.segs ? Math.min(...proven.segs.flat().map(p => p[0])) : -1 };
})()`);
ok('J8c (city clip, fail-closed - Beta 1.245) with the working city in force, a run crossing the city edge whose IN-CITY end lies outside verified coverage is NOT certified by the clip: resolve returns edge, not ok | got ' + CLIP.unproven, CLIP.unproven === 'edge');
ok('J8d (city clip - Beta 1.245) the same run with its in-city end covered resolves ok as the ONE stitched in-city line: no point past the city edge, its length the in-city stretch (' + Math.round(gapwaterCityLen) + ' m) | got ' + JSON.stringify(CLIP),
  CLIP.proven === 'ok' && CLIP.segs === 1 && Math.abs(CLIP.metres - gapwaterCityLen) <= gapwaterCityLen * 0.03 && CLIP.maxLat <= 43.84501 && CLIP.minLat >= 43.81199);
// S10c: the clip's piece choice (the PR #128 Codex catch) - a run that leaves the city and comes back: the tap sits ON the second piece's long segment, while the FIRST piece holds the vertex nearest the tap. The piece must be chosen by distance to its segments, or the tap selects the wrong stretch (the real case: Aurora's Chambers Crescent returned its ~20 m piece instead of the ~398 m piece containing the tap).
const REENTER = await ev(`(() => { const els = [
  { type: 'way', id: 9, tags: { name: 'Reenter Road' }, geometry: [{ lat: 43.8200, lon: -79.5600 }, { lat: 43.8205, lon: -79.5600 }, { lat: 43.8600, lon: -79.5600 }, { lat: 43.8430, lon: -79.5595 }, { lat: 43.8190, lon: -79.5595 }] }
]; const keepCov = crCov, keepCity = crCity;
  crCity = { name: 'Fixture', bbox: { s: 43.785, w: -79.610, n: 43.845, e: -79.5105 } };
  crCov = crCovFromWays(crIndexWays(els, {}), [{ s: 43.785, w: -79.610, n: 43.845, e: -79.5105 }]);
  const r = crResolve('Reenter Road', { lat: 43.8202, lng: -79.5595 });
  crCov = keepCov; crCity = keepCity;
  const lineLen = line => { let s = 0; for (let i = 1; i < line.length; i++) s += distM(line[i - 1], line[i]); return s; };
  return { status: r.status, segs: r.segs ? r.segs.length : -1,
    metres: r.segs ? Math.round(r.segs.reduce((a, g) => a + lineLen(g), 0)) : -1,
    minLng: r.segs ? Math.min(...r.segs.flat().map(p => p[1])) : -1 };
})()`);
ok('J8e (city clip piece choice - Beta 1.245, the PR #128 Codex catch) a run that exits the city and re-enters resolves to the piece the TAP\'s segment belongs to (the -79.5595 piece, ~2,894 m), not the piece holding the nearest vertex (the -79.5600 piece) | got ' + JSON.stringify(REENTER),
  REENTER.status === 'ok' && REENTER.segs === 1 && REENTER.minLng >= -79.5599 && Math.abs(REENTER.metres - 2894) <= 2894 * 0.03);
// S11: the fallback box - and its dense remedy
// Beta 1.229 PREMISE UPDATE: through 1.228 this section entered through the
// name-only city the 'Use <city>' button's failed lookup left behind (a crCity
// with no coordinates and no grid). Beta 1.229 DELETES that button and its
// Nominatim name re-resolution whole (Andrew: it re-resolved the remembered
// name and took the first hit - Aurora, Ontario's name landed on Aurora,
// Illinois), so the name-only entry no longer exists. The machinery this
// section protects - the fallback box preparation and its dense remedy - is
// unchanged, and is driven here from the loaded-city pick stage through the
// hint button's own Prepare-this-area dispatch (the map-centre anchor, fired
// programmatically as this drive fires hidden controls elsewhere). Both
// anchors sit OUTSIDE Vaughan's committed coverage - a box whose anchor is
// already covered is a no-op by design (CG-PF-04), which is also why the
// section's expected box bounds move with the new remedy centre.
// Beta 1.253 PREMISE UPDATE (#20): through 1.252 the entry click above rode
// the click handler's else branch - the hidden button (the ready state
// renders no button of its own since 1.153) still dispatched the zoom offer
// when fired programmatically, one half of the label/action split #20
// names. The one decision (crHintAction) now serves the ready state no
// button and no dispatch, so this section fires the preparation call the
// dispatch made - crStartPrep at the map centre - directly. Everything the
// section grades (the box bounds, the dense refusal, the remedy pair, the
// new-centre remedy) is unchanged; the remedy's LABEL is the corrected one
// (see the J9/J8c check).
await jEnter();
const s11Pick = await poll(`typeof creating !== 'undefined' && creating === true && crStage === 'pick' && crGrid !== null && crPrepState === 'ready'`, 20000).catch(() => false);
await ev(`window.__jMode = 'dense'`);
await ev(`map.jumpTo({ center: [-79.574666, 43.95], zoom: 15 })`);
await sleep(600);
await ev(`(() => { const c = map.getCenter(); crStartPrep({ lat: c.lat, lng: c.lng }); })()`); // the fallback box at the map centre, which the dense profile refuses (Beta 1.253: fired directly - see the premise update above)
const s11Dense = await poll(`crPrepState === 'failed' && crPrepFail && crPrepFail.kind === 'dense'`, 20000).catch(() => false);
const S11a = await J(`({ btn: document.getElementById('crHintBtn').textContent, grid: !!crGrid })`);
await ev(`map.jumpTo({ center: [-79.35, 43.95], zoom: 13 })`);
const gcS11 = await geoCount();
await ev(`window.__jMode = 'healthy'`);
await ev(`document.getElementById('crHintBtn').click()`);
const s11Ready = await poll(`crPrepState === 'ready'`, 20000).catch(() => false);
const S11log = await geoSince(gcS11);
const s11Body = batchBodies(S11log)[0] || '';
const s11M = /\(([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)\)/.exec(s11Body);
ok('J9/J8c (fallback box + dense remedy; Beta 1.229 entry, Beta 1.253 label) with Vaughan loaded (' + s11Pick + '), Prepare-this-area runs the fallback box at the map centre; a dense refusal leaves the failed state with its remedy on the button (' + JSON.stringify(S11a) + ' - since Beta 1.253 the button reads Prepare this area, the remedy its click has always run: through 1.252 it read Retry over a settled grid while the click prepared at the map centre, the #20 label/action split) - moving the map and tapping it prepares the NEW centre\'s box (bounds ' + (s11M ? s11M.slice(1).join(',') : '?') + ') | dense failed: ' + s11Dense + ', ready after remedy: ' + s11Ready,
  s11Pick === true && s11Dense === true && S11a.btn === 'Prepare this area' && S11a.grid === true && s11Ready === true && !!s11M && Math.abs(+s11M[1] - 43.923054) < 0.002 && Math.abs(+s11M[3] - 43.976946) < 0.002);
await jExitDiscard();
// S12: the quota/cap degradation is DISCLOSED, and the session still works
await jWipe();
await ev(`CR_TIMING.cityCapBytes = 10`); // a cap no real city fits: the save must be refused, out loud
await jEnter();
const s12Ready = await poll(`crPrepState === 'ready'`, 20000).catch(() => false);
await sleep(600); // the serialized cache writes settle
const S12 = await J(`({ note: crCacheNote, hint: !!document.getElementById('createHint') })`);
const s12Rec = await ev(`crIdbGet('Vaughan').then(r => r ? Object.keys(r.cells || {}).length : -1)`);
await ev(`CR_TIMING.cityCapBytes = 60 * 1024 * 1024`);
ok('J11b (cache cap, amendment C) with the storage cap shrunk below any city, the load still completes - and the refusal is RECORDED in the cache-note state ("Couldn\'t save Vaughan on this phone"; its hint display is cut since ' +
  'Beta 1.296), with nothing silently half-saved (record cells: ' + s12Rec + ') | ' + JSON.stringify(S12),
  s12Ready === true && S12.note.indexOf('Couldn’t save') === 0 && S12.hint === false && s12Rec <= 0);
await jExitDiscard();
// S13: Beta 1.229 - the last-city lookup race (CG-PF-11) retires WITH the feature.
// The 'Use <city>' button, its click handler and its Nominatim name
// re-resolution are DELETED (Andrew: the shortcut re-resolved the remembered
// name and silently took the first place hit - Aurora, Ontario's name landed
// on Aurora, Illinois). There is no second writer left to race the typed
// search, so the race this section guarded is impossible rather than
// defended. What remains to prove end to end: the button is ABSENT from the
// pane, and the typed search it used to race still lands its pick cleanly.
await ev(`openRouteMenu()`);
await ev(`document.getElementById('rmCreate').click()`);
await ev(`document.getElementById('crDoorManual').click()`);
await poll(`document.getElementById('rmCityPane').classList.contains('on')`, 10000);
const hasLastJ = await J(`!!document.getElementById('crCityLast')`);
await ev(`(() => { const i = document.getElementById('crCityInput'); i.value = 'toronto'; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
await poll(`document.querySelectorAll('#crCityResults .routeRow').length === 1`, 10000);
await ev(`document.querySelector('#crCityResults .routeRow').click()`);
await poll(`typeof creating !== 'undefined' && creating === true && crStage === 'pick'`, 10000);
const J10 = await J(`({ city: crCity && crCity.name, area: draft && draft.area, stage: crStage })`);
ok('J10 (Beta 1.229: the last-city shortcut is REMOVED) the Manual pane carries NO Use-city button (' + hasLastJ + '); a typed Toronto search picks Toronto, and no other writer touches the session: city and draft area are Toronto | ' + JSON.stringify(J10),
  hasLastJ === false && J10.city === 'Toronto' && J10.area === 'Toronto' && J10.stage === 'pick');
await jExitDiscard();

// ---------- (k) the stream test itself ----------
// Three shapes at the seam: mid-stream death, over-cap, reader-less.
const K = JSON.parse(await ev(`(async () => {
  const out = {};
  const enc = new TextEncoder();
  let pulls = 0, live = true;
  const s1Body = new ReadableStream({ pull(c) { pulls++; if (pulls === 1) c.enqueue(enc.encode('{"ele')); else if (pulls === 2) { live = false; c.enqueue(enc.encode('ments":[]}')); } else c.close(); } });
  window.fetch = () => Promise.resolve(new Response(s1Body, { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const op1 = {};
  const r1 = await crOverpassFetch('out:json;', 8000, 4000, () => live, op1);
  out.s1 = { kind: r1 && r1.kind, ok: r1 && r1.ok, aborted: !!(op1.ctl && op1.ctl.signal && op1.ctl.signal.aborted) };
  window.fetch = () => Promise.resolve({ ok: true, status: 200, body: {}, headers: { get: () => null }, text: async () => '{"elements":[]}' });
  const r3 = await crOverpassFetch('out:json;', 8000, 4000, null, {});
  out.s3 = { ok: r3 && r3.ok, kind: r3 && r3.kind };
  const cap0 = CR_TIMING.capBytes; CR_TIMING.capBytes = 64;
  let delivered = 0, cancelled = false;
  const s2Body = new ReadableStream({
    pull(c) { if (delivered >= 1280) { c.close(); return; } delivered += 32; c.enqueue(new Uint8Array(32)); },
    cancel() { cancelled = true; }
  });
  window.fetch = () => Promise.resolve(new Response(s2Body, { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const r2 = await crOverpassFetch('out:json;', 8000, 4000, null, {});
  CR_TIMING.capBytes = cap0;
  out.s2 = { kind: r2 && r2.kind, delivered, cancelled };
  return JSON.stringify(out);
})()`));
ok('K1 a session dying MID-STREAM stops the download and lands stale (the fallback would drain it into a false ok) | ' + JSON.stringify(K.s1),
  K.s1.kind === 'stale' && K.s1.aborted === true);
ok('K2 an over-cap stream is CANCELLED at the cap, not drained whole before refusing | ' + JSON.stringify(K.s2),
  K.s2.kind === 'dense' && K.s2.cancelled === true && K.s2.delivered <= 128);
ok('K3 a reader-less response is read by the FALLBACK and lands ok (the stream branch can only badjson it) | ' + JSON.stringify(K.s3),
  K.s3.ok === true);

// ---------- (e) the CSP seam: the app's real calls under the real stamped policy (Beta 1.119) ----------
// A throwaway copy of the current source, stamped by the repo's own tool
// (the single source of the policy, exactly as drive116 stamps), is booted
// fresh: window.fetch is NEVER stubbed on this page. The app's actual
// crSearch and fetchStreetGeometry are fired at their real URLs while the
// page's securitypolicyviolation events and the CDP log are watched for a
// refusal naming either host. Beta 1.121: the geometry call fired here is
// the preparation's own path (crAreaQL's batch query through
// crOverpassFetch) - fetchStreetGeometry no longer exists. (The CDP Fetch-interception form - pause the
// request, fulfil it with the fixture payloads, watch the street land in
// the draft - cannot run inside this drive: the shared harness owns
// paused-request fulfilment and answers every paused request with a
// body-less Node fetch of its URL, which cannot return Overpass data for
// the app's POST. That form was exercised in a standalone rig instead -
// see beta1/work/csp-fix-1119/. What ships here is the deterministic half
// of the seam: a policy-blocked call announces itself by name, instantly.)
const REPO_ROOT_E = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP_PAGE_E = path.join(REPO_ROOT_E, 'src', '.csp-drive150.html');
fs.copyFileSync(path.join(REPO_ROOT_E, 'src', 'tracker-source.html'), TMP_PAGE_E);
execFileSync('python3', [path.join(REPO_ROOT_E, 'scripts', 'csp_stamp.py'), 'apply', TMP_PAGE_E], { stdio: 'pipe' });
await send('Log.enable', {}, S);
await send('Page.navigate', { url: 'file://' + TMP_PAGE_E }, S);
await sleep(800);
await ev(`localStorage.clear(); location.reload(); true`);
await sleep(500);
await poll(`!!document.getElementById('ver')`, 20000);
await bootThrough(ev, poll);
await forceRouteTitlesOn(ev, poll); // Beta 1.293: the reload reset the flag - keep the switch on for this session too
const polE = await ev(`(function(){ const m = document.querySelector('meta[http-equiv="Content-Security-Policy"]'); return m ? m.getAttribute('content') : ''; })()`);
const csTokens = (() => { const d = (polE || '').split(';').map(s => s.trim()).find(s => s === 'connect-src' || s.indexOf('connect-src ') === 0); return d ? d.split(/\s+/) : []; })();
ok('E1 (CSP seam) the stamped page\'s connect-src names https://nominatim.openstreetmap.org (the create-flow search origin)', csTokens.includes('https://nominatim.openstreetmap.org'));
ok('E2 (CSP seam) the stamped page\'s connect-src names https://overpass-api.de (the create-flow geometry origin)', csTokens.includes('https://overpass-api.de'));
ok('E2b (CSP seam) the stamped page\'s connect-src names https://overpass.kumi.systems (the create-flow geometry FALLBACK, Beta 1.120)', csTokens.includes('https://overpass.kumi.systems'));
await ev(`window.__cspEv = []; document.addEventListener('securitypolicyviolation', e => { window.__cspEv.push(String(e.blockedURI || '') + ' | ' + String(e.violatedDirective || '')); }); true`);
await ev(`document.getElementById('crSearchInput').value = 'Bordeaux Drive'; crSearch(); true`);
await sleep(5000);
const evAfterSearch = await ev(`window.__cspEv.slice()`);
const logAfterSearch = consoleLog.filter(c => /Refused to|Content Security Policy/i.test(c.text || '') && (c.text || '').includes('nominatim.openstreetmap.org')).length;
const evHitsSearch = (Array.isArray(evAfterSearch) ? evAfterSearch : []).filter(u => u.includes('nominatim.openstreetmap.org')).length;
ok('E3 (CSP seam) the app\'s real search call (crSearch -> nominatim) is NOT refused by the page\'s own policy (violation events ' + evHitsSearch + ', console refusals ' + logAfterSearch + ')', evHitsSearch === 0 && logAfterSearch === 0);
await ev(`window.__e4 = null; crOverpassFetch(crAreaQL({ s: 43.77, w: -79.61, n: 43.83, e: -79.54 }, 30), 4000, 2000, null).then(r => { window.__e4 = r ? (r.ok ? 'ok' : r.kind) : 'null'; }, () => { window.__e4 = 'threw'; }); true`);
await sleep(5000);
const evAfterGeo = await ev(`window.__cspEv.slice()`);
const logAfterGeo = consoleLog.filter(c => /Refused to|Content Security Policy/i.test(c.text || '') && (c.text || '').includes('overpass-api.de')).length;
const evHitsGeo = (Array.isArray(evAfterGeo) ? evAfterGeo : []).filter(u => u.includes('overpass-api.de')).length;
ok('E4 (CSP seam) the app\'s real geometry call (the preparation batch: crAreaQL -> crOverpassFetch -> overpass) is NOT refused by the page\'s own policy (violation events ' + evHitsGeo + ', console refusals ' + logAfterGeo + ')', evHitsGeo === 0 && logAfterGeo === 0);
try { fs.rmSync(TMP_PAGE_E, { force: true }); } catch (e) {}

R.exceptions = consoleLog.filter(l => l.type === 'EXCEPTION').map(l => l.text.slice(0, 200));
finish(R, proc);
