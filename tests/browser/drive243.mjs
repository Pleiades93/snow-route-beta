import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, ev, consoleLog, sleep, poll } = await launchDrive();
await bootThrough(ev, poll);

// drive243: Create Route round of the graded audit fixes.
// Findings #283 to #289 and #292, each graded before fixing.

// The catalogue load gets a deadline and stops latching failures.
// crResolve picks the run the tap lies on: segment distance.

// Pack extracts answer to the caller's abort handle and budget.
// The picker busy flag belongs to its own session.

// The city search gives up at a deadline, skeletons and all.
// A grid over the 120-cell cap is refused whole.

// A 429 backs off before failing over to the next mirror.
// A transient top-up failure keeps the street's one try.

// A wedged IndexedDB open settles as a disclosed failure.
// A finished grid runs its finish step exactly once.
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(async () => { try { return JSON.stringify(await (${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`);
  return typeof raw === 'string' ? JSON.parse(raw) : {}; };

ok('S0 app boots with the map active', await poll(`typeof glOk !== 'undefined' && glOk === true`, 30000));

// ---------- the fetch dispatcher: one stub, scenario modes on window.__d243 ----------
await ev(`(() => { window.__d243 = { indexMode: 'real', packMode: 'real', opMode: 'real', searchMode: 'real', indexCalls: 0, opCalls: 0, packAborted: {} };
  window.__origFetch = window.fetch.bind(window);
  window.fetch = (url, opts) => { const u = String(url); const d = window.__d243;
    if (u.includes('packs/index.json')) { d.indexCalls++;
      if (d.indexMode === 'fail') return Promise.resolve(new Response('nf', { status: 503 }));
      if (d.indexMode === 'hang') return new Promise((res, rej) => { const sig = opts && opts.signal;
        if (sig) sig.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))); }); // a real stalled request still answers its abort: the deadline is what settles it
      if (d.indexMode === 'ok') return Promise.resolve(new Response(JSON.stringify({ cities: [{ name: 'Stubville', slug: 'stubville', bbox: [43.7, -79.6, 43.9, -79.4] }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } })); }
    if (u.includes('packs/otherville.json') && d.packMode === 'hang') return new Promise((res, rej) => { const sig = opts && opts.signal;
      if (sig) sig.addEventListener('abort', () => { d.packAborted.otherville = true; rej(new DOMException('aborted', 'AbortError')); }); });
    if (u.includes('overpass')) { d.opCalls++;
      if (d.opMode === '429then-ok' && d.opCalls === 1) return Promise.resolve(new Response('rate', { status: 429 }));
      if (d.opMode === '429then-ok' || d.opMode === 'ok') return Promise.resolve(new Response(JSON.stringify({ elements: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } })); }
    if (u.includes('nominatim') && d.searchMode === 'hang') return new Promise((res, rej) => { const sig = opts && opts.signal;
      if (sig) sig.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))); });
    return window.__origFetch(url, opts); };
  return true; })()`);

// ---------- A: #283 the catalogue deadline + failure is not latched ----------
await ev(`window.__d243.indexMode = 'fail'; crPackIndexP = null; true`);
const a1 = await J(`(async () => { const r1 = await crPackIndexLoad(); const c1 = window.__d243.indexCalls;
  window.__d243.indexMode = 'ok'; const r2 = await crPackIndexLoad();
  return { r1, c1, r2n: Array.isArray(r2) ? r2.length : -1, c2: window.__d243.indexCalls }; })()`);
ok('A1 a failed catalogue load is not cached: the next load retries and lands | ' + JSON.stringify(a1),
  a1.r1 === null && a1.c1 === 1 && a1.r2n === 1 && a1.c2 === 2);
await ev(`window.__d243.indexMode = 'hang'; crPackIndexP = null; CR_TIMING.packIndexMs = 300; true`);
const a2 = await J(`(async () => { const settled = await Promise.race([crPackIndexLoad().then(v => ({ done: true, v })), new Promise(r => setTimeout(() => r({ done: false }), 2500))]);
  window.__d243.indexMode = 'ok'; const r3n = await Promise.race([crPackIndexLoad().then(v => Array.isArray(v) ? v.length : -1), new Promise(r => setTimeout(() => r(-99), 1500))]);
  return { done: settled.done, v: settled.v, r3n }; })()`);
ok('A2 a hung catalogue settles null at the deadline and the next load retries | ' + JSON.stringify(a2),
  a2.done === true && a2.v === null && a2.r3n === 1);
await ev(`CR_TIMING.packIndexMs = 15000; window.__d243.indexMode = 'fail'; crPackIndexP = null; true`);
await ev(`crRenderCityChoices(); true`);
const a3note = await poll(`($('crCityList') && $('crCityList').textContent || '').includes('isn’t available')`, 5000);
await ev(`window.__d243.indexMode = 'ok'; crRenderCityChoices(); true`);
const a3rows = await poll(`($('crCityList') && $('crCityList').textContent || '').includes('Stubville')`, 5000);
ok('A3 the list pane shows the failure note, then the rows after recovery | note: ' + a3note + ', rows: ' + a3rows,
  a3note === true && a3rows === true);

// ---------- B: #284 the run the tap lies on wins ----------
const b1 = await J(`(() => { crCity = null;
  crCov = crCovFromWays({ 1: { name: 'Long Road', pts: [[43.80, -79.50], [43.80, -79.49]] }, 2: { name: 'Long Road', pts: [[43.80135, -79.495], [43.80160, -79.495]] } },
    [{ s: 43.79, w: -79.51, n: 43.81, e: -79.48 }]);
  const r = crResolve('Long Road', { lat: 43.80, lng: -79.495 });
  return { status: r && r.status, first: r && r.segs && r.segs[0] && r.segs[0][0], n: r && r.segs && r.segs[0] && r.segs[0].length }; })()`);
ok('B1 a tap lying on the long sparse run picks that run, not the nearer vertex of the other | ' + JSON.stringify(b1),
  b1.status === 'ok' && b1.n === 2 && Math.abs(b1.first[0] - 43.80) < 1e-9 && Math.abs(b1.first[1] - (-79.50)) < 1e-9);
const b2 = await J(`(() => { const r = crResolve('Long Road', { lat: 43.8014, lng: -79.495 });
  return { status: r && r.status, first: r && r.segs && r.segs[0] && r.segs[0][0] }; })()`);
ok('B2 a tap beside the short run still picks the short run | ' + JSON.stringify(b2),
  b2.status === 'ok' && Math.abs(b2.first[0] - 43.80135) < 1e-9);

// ---------- C: #285 pack downloads answer to the caller; the busy flag is session-scoped ----------
await ev(`window.__d243.packMode = 'hang'; crPackCtx = { slug: 'otherville', bbox: { s: 43.7, w: -79.6, n: 43.9, e: -79.4 }, failed: false };
  window.__c1 = crPackLoad('otherville'); true`);
await poll(`!!crPackCtls['otherville']`, 5000);
await ev(`crGrid = { fromPack: 'otherville', ops: new Set(), cells: [], ticker: null, stopped: null, active: 0 }; crGridStop('exit'); crGrid = null; true`);
await sleep(200);
const c1 = await J(`({ aborted: window.__d243.packAborted.otherville === true, ctlGone: !crPackCtls['otherville'] })`);
ok('C1 stopping a pack-backed grid aborts the pack download itself | ' + JSON.stringify(c1), c1.aborted === true && c1.ctlGone === true);

await ev(`window.__d243.opMode = 'ok'; window.__d243.packAborted = {};
  crCov = crCovFromWays({ 1: { name: 'Edge Road', pts: [[43.80, -79.50], [43.802, -79.502]] } }, [{ s: 43.799, w: -79.501, n: 43.8005, e: -79.499 }]);
  crPackCtx = { slug: 'otherville', bbox: { s: 43.7, w: -79.6, n: 43.9, e: -79.4 }, failed: false };
  creating = true; draft = newDraft(); crPickBusy = false; crToppedUp = {}; crPending = Object.create(null);
  window.__c2done = false; pickStreet('Edge Road', { lat: 43.80, lng: -79.50 }).then(() => { window.__c2done = true; }); true`);
await poll(`!!crPackCtls['otherville']`, 5000);
await ev(`crAbortOp(crTopOp); true`);
await sleep(200);
const c2 = await J(`({ aborted: window.__d243.packAborted.otherville === true })`);
ok('C2 the top-up abort handle (what exitCreate pulls) stops its pack download | ' + JSON.stringify(c2), c2.aborted === true);
await ev(`crPackAbort('otherville'); true`); // cleanup on either tree: release the held load so the pick can land
await poll(`window.__c2done === true`, 8000);

await ev(`crPickBusy = true; enterCreate('pick'); true`);
const c3 = await J(`({ busy: crPickBusy })`);
ok('C3 entering Create clears a busy flag left over from a closed session | ' + JSON.stringify(c3), c3.busy === false);
await ev(`exitCreate(); true`);
const c4 = await J(`(async () => { const seOrig = crSourceExtract; let release = null;
  crSourceExtract = () => new Promise(r => { release = r; });
  crCov = crCovFromWays({ 1: { name: 'Held Road', pts: [[43.80, -79.50], [43.802, -79.502]] } }, [{ s: 43.799, w: -79.501, n: 43.8005, e: -79.499 }]);
  creating = true; draft = newDraft(); crPickBusy = false; crToppedUp = {}; crPending = Object.create(null);
  const pick = pickStreet('Held Road', { lat: 43.80, lng: -79.50 });
  await new Promise(r => setTimeout(r, 50));
  const midBusy = crPickBusy;
  crSession++; crPickBusy = true; // a newer session's own pick is now in flight
  release({ ok: false, kind: 'unreachable' });
  await pick;
  const after = crPickBusy;
  crSourceExtract = seOrig; crPickBusy = false;
  return { midBusy, after }; })()`);
ok('C4 a finished pick from an older session does not clear the newer session busy flag | ' + JSON.stringify(c4),
  c4.midBusy === true && c4.after === true);

// ---------- D: #286 the online city search lands on a deadline ----------
await ev(`window.__d243.searchMode = 'hang'; CR_TIMING.citySearchMs = 400; $('crCityInput').value = 'Nowhereville'; crRunCitySearch(); true`);
const dSkels = await poll(`$('crCityResults') && $('crCityResults').children.length > 0`, 3000);
const dCleared = await poll(`$('crCityResults') && $('crCityResults').children.length === 0`, 4000);
ok('D1 a stalled city search clears its skeletons at the deadline instead of hanging | skeletons seen: ' + dSkels + ', cleared: ' + dCleared,
  dSkels === true && dCleared === true);
await ev(`CR_TIMING.citySearchMs = 15000; window.__d243.searchMode = 'real'; crResetCitySearch(); true`);

// ---------- E: #287 the grid cap refusal + #292 one finish + the 429 backoff ----------
await ev(`window.__d243.indexMode = 'ok'; window.__d243.opMode = 'ok'; window.__d243.opCalls = 0; crPackIndexP = null;
  creating = true; draft = newDraft(); crGrid = null; crPrep = null;
  crCity = { name: 'Bigton', lat: 44.0, lon: -79.0, bbox: { s: 43.5, w: -80.0, n: 44.5, e: -78.0 } }; crCityPrepare(); true`);
const e1state = await poll(`crPrepState === 'failed'`, 6000);
const e1 = await J(`({ kind: crPrepFail && crPrepFail.kind, opCalls: window.__d243.opCalls,
  head: $('bannerHead') ? $('bannerHead').textContent : '', btn: $('crHintBtn') ? $('crHintBtn').textContent : '' })`);
ok('E1 a service city over the 120-cell cap is refused whole: failed state, plain banner, no fetches, wider-area offer | ' + JSON.stringify(e1),
  e1state === true && e1.kind === 'toobig' && e1.opCalls === 0 && e1.head.includes('too large') && e1.btn === 'Prepare this area');
await ev(`window.__d243.opMode = 'ok'; window.__d243.opCalls = 0; crStartPrep({ lat: 43.85, lng: -79.5 }); true`);
const e1bReady = await poll(`crPrepState === 'ready'`, 20000);
const e1b = await J(`({ gridNull: crGrid === null, state: crPrepState, calls: window.__d243.opCalls })`);
await ev(`crGridResume(); true`);
await sleep(600);
const e1b2 = await J(`({ calls: window.__d243.opCalls, state: crPrepState })`);
ok('E1b the refused grid is detached: the local preparation lands ready and resume has nothing to fetch | ' + JSON.stringify(e1b) + ' then ' + JSON.stringify(e1b2),
  e1bReady === true && e1b.gridNull === true && e1b.state === 'ready' && e1b2.calls === e1b.calls && e1b2.state === 'ready');
await ev(`window.__finCount = 0; window.__gfOrig = crGridFinish; crGridFinish = g => { window.__finCount++; return window.__gfOrig(g); };
  crCity = { name: 'Smallton', lat: 43.82, lon: -79.57, bbox: { s: 43.80, w: -79.59, n: 43.84, e: -79.55 } }; crCityPrepare(); true`);
const e2state = await poll(`crPrepState === 'ready'`, 15000);
const e2 = await J(`({ fin: window.__finCount, cells: crGrid ? crGrid.cells.length : -1 })`);
await ev(`crGridFinish = window.__gfOrig; true`);
ok('E2 a small service city prepares ready and its grid finishes exactly once | ' + JSON.stringify(e2) + ' state ready: ' + e2state,
  e2state === true && e2.cells === 2 && e2.fin === 1);
await ev(`window.__d243.opMode = '429then-ok'; window.__d243.opCalls = 0; CR_TIMING.backoff429Ms = 700; true`);
const e3 = await J(`(async () => { const t0 = Date.now(); const r = await crOverpassFetch('ql', 30000, 15000, null, {});
  return { ok: r && r.ok === true, dt: Date.now() - t0, calls: window.__d243.opCalls }; })()`);
await ev(`CR_TIMING.backoff429Ms = 5000; window.__d243.opMode = 'real'; true`);
ok('E3 a 429 from the street service backs off before the failover answers | ' + JSON.stringify(e3),
  e3.ok === true && e3.calls === 2 && e3.dt >= 600);

// ---------- F: #288 the top-up failure branches and the one-shot rule ----------
await ev(`(() => { window.__fBanners = []; window.__fExtractCalls = 0; window.__fPend = 0;
  window.__sbOrig = showBanner; showBanner = (h, l) => { window.__fBanners.push([h, l]); };
  window.__seOrig2 = crSourceExtract; crSourceExtract = async () => { window.__fExtractCalls++; return window.__fNext; };
  window.__psOrig = crPendStreet; crPendStreet = (n, l, r, b) => { window.__fPend++; return window.__psOrig(n, l, r, b); };
  return true; })()`);
const fSetup = async (name) => { await ev(`(() => { crCity = null; crCov = crCovFromWays({ 1: { name: ${JSON.stringify(name)}, pts: [[43.80, -79.50], [43.802, -79.502]] } }, [{ s: 43.799, w: -79.501, n: 43.8005, e: -79.499 }]);
  creating = true; draft = newDraft(); crPickBusy = false; crToppedUp = {}; crPending = Object.create(null);
  window.__fBanners = []; window.__fExtractCalls = 0; window.__fPend = 0; return true; })()`); };
await fSetup('Retry Road');
const f1 = await J(`(async () => { const gen = crCovGen; window.__fNext = { ok: false, kind: 'unreachable' };
  await pickStreet('Retry Road', { lat: 43.80, lng: -79.50 });
  const b1 = window.__fBanners.slice(); const spent1 = crToppedUp['Retry Road@' + gen] === true;
  await pickStreet('Retry Road', { lat: 43.80, lng: -79.50 });
  return { b1, spent1, calls: window.__fExtractCalls }; })()`);
ok('F1 a transient top-up failure banners did-not-answer and does NOT spend the one-shot: a re-tap retries | ' + JSON.stringify(f1),
  f1.b1.length === 1 && /not added/.test(f1.b1[0][0]) && f1.b1[0][1] === 'The street service did not answer' && f1.spent1 === false && f1.calls === 2);
await fSetup('Error Road');
const f2 = await J(`(async () => { const gen = crCovGen; window.__fNext = { ok: false, kind: 'error', status: 503 };
  await pickStreet('Error Road', { lat: 43.80, lng: -79.50 });
  const b1 = window.__fBanners.slice(); const spent1 = crToppedUp['Error Road@' + gen] === true;
  await pickStreet('Error Road', { lat: 43.80, lng: -79.50 });
  return { b1, spent1, calls: window.__fExtractCalls, pend: window.__fPend }; })()`);
ok('F2 a service error banners answered-with-an-error and spends the one-shot: a re-tap pends with no fetch | ' + JSON.stringify(f2),
  f2.b1.length === 1 && f2.b1[0][1] === 'The street service answered with an error' && f2.spent1 === true && f2.calls === 1 && f2.pend === 1);
await fSetup('Dense Road');
const f3 = await J(`(async () => { const gen = crCovGen; window.__fNext = { ok: false, kind: 'dense' };
  await pickStreet('Dense Road', { lat: 43.80, lng: -79.50 });
  const spent1 = crToppedUp['Dense Road@' + gen] === true;
  await pickStreet('Dense Road', { lat: 43.80, lng: -79.50 });
  return { banners: window.__fBanners.length, spent1, calls: window.__fExtractCalls, pend: window.__fPend }; })()`);
ok('F3 a dense answer shows no banner and spends the one-shot | ' + JSON.stringify(f3),
  f3.banners === 0 && f3.spent1 === true && f3.calls === 1 && f3.pend === 1);
await fSetup('Json Road');
const f4 = await J(`(async () => { const gen = crCovGen; window.__fNext = { ok: false, kind: 'badjson' };
  await pickStreet('Json Road', { lat: 43.80, lng: -79.50 });
  return { b1: window.__fBanners.slice(), spent1: crToppedUp['Json Road@' + gen] === true }; })()`);
ok('F4 a bad reply banners answered-with-an-error and spends the one-shot | ' + JSON.stringify(f4),
  f4.b1.length === 1 && f4.b1[0][1] === 'The street service answered with an error' && f4.spent1 === true);
await ev(`showBanner = window.__sbOrig; crSourceExtract = window.__seOrig2; crPendStreet = window.__psOrig; true`);

// ---------- G: #289 a wedged IndexedDB open settles as a disclosed failure ----------
const g0 = await J(`(() => { window.__realIDB = window.indexedDB;
  try { Object.defineProperty(window, 'indexedDB', { configurable: true, value: { open: () => ({}) } }); } catch (e) { return { shadowed: false, err: String(e && e.message || e) }; }
  CR_TIMING.idbOpenMs = 400; crCacheNote = ''; crCacheNoteCity = ''; crCacheNoteSession = -1;
  return { shadowed: window.indexedDB !== window.__realIDB }; })()`);
const g1 = await J(`(async () => { const s = await Promise.race([crIdbGet('Wedge City').then(v => ({ done: true, v })), new Promise(r => setTimeout(() => r({ done: false }), 2500))]);
  return { done: s.done, v: s.v }; })()`);
ok('G1 a wedged IndexedDB open settles null at the deadline instead of never settling | ' + JSON.stringify(g1) + ' shadow: ' + JSON.stringify(g0),
  g0.shadowed === true && g1.done === true && g1.v === null);
const g2 = await J(`(async () => { const box = { s: 43.8, w: -79.6, n: 43.9, e: -79.5 };
  const both = (async () => { await crCacheSaveCell('Wedge City', box, 1, 'r0c0', [], null); await crCacheSaveCell('Wedge City', box, 1, 'r0c0', [], null); return true; })();
  const settled = await Promise.race([both.then(() => true), new Promise(r => setTimeout(() => r(false), 6000))]);
  return { settled, note: crCacheNote }; })()`);
ok('G2 two cache saves behind the wedged open both settle and the failure is disclosed | ' + JSON.stringify(g2),
  g2.settled === true && typeof g2.note === 'string' && g2.note.includes('Couldn’t save'));
await ev(`(() => { try { Object.defineProperty(window, 'indexedDB', { configurable: true, value: window.__realIDB }); } catch (e) {} CR_TIMING.idbOpenMs = 10000; return true; })()`);
await ev(`window.fetch = window.__origFetch; true`);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 200));
finish(R, proc);
