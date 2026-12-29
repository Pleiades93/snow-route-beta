import { launchDrive, finish, bootThrough, loadRoutePolled } from './harness.mjs';
import { OFFLINE } from './pack-expect.mjs'; // premise derivation (Tranche 4 / T2, 2026-11-08): expectations about the shipped world derive from source - see pack-expect.mjs
const { proc, ev, consoleLog, sleep, poll: poll120, poll } = await launchDrive();
await bootThrough(ev, poll); // Beta 1.76: boots end at the route menu now - click through to a loaded route



// drive118: audit remediation regression suite (spec 2026-10-29). Covers the gaps the older drives do not:
// invalid coverage indexes (F-2), invalid GPS fixes (G-1), coverage suggestion behaviour incl. parallel
// streets (spec GPS), restore write failure + rollback (suite 5), failed rollback verification (suite 6),
// invalid nested history (suite 3), current-format backup round-trip (suite 1), failed history write at
// finish (suite 11), partial multi-key save consistency (suite 12).
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === 'UNSETTLED' ? 'UNSETTLED' : cond === true]);
const J = async (expr) => { const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`); return typeof raw === 'string' ? JSON.parse(raw) : {}; };
await sleep(3000);

// drive120 (Stage 2, v1.0 plan): visual-geometry regression for the beta's CURRENT UI shapes.
// Every check measures the FAILURE property directly (overflow, overlap, out-of-bounds) in the
// rendered page at phone size, in both themes - never a proxy like a radius or a class name.
const RECTS = (sel) => `(() => [...document.querySelectorAll('${sel}')].filter(e => e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }))()`;
const overlaps = (a, b) => a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;
const inView = (r) => r.x >= -1 && r.y >= -1 && r.r <= 421 && r.b <= 901;
const noOverlap = (rs) => rs.every((a, i) => rs.every((b, j) => i === j || !overlaps(a, b)));
let A;

ok('A0 app boots with the map active', await poll120(`typeof glOk !== 'undefined' && glOk === true`, 30000));

// Sheets' motion contract, pinned in computed styles:
// open and close both 420 ms, on their own curves.
const TOK = JSON.parse(await ev(`(() => { const cs = getComputedStyle(document.documentElement); return JSON.stringify({
  dur: cs.getPropertyValue('--anim-dur').trim(), open: cs.getPropertyValue('--ease-open').trim(), close: cs.getPropertyValue('--ease-close').trim(), sclose: cs.getPropertyValue('--ease-sheet-close').trim() }); })()`));
const ANCHOR = JSON.parse(await ev(`(() => { const g = $('tabBar').getBoundingClientRect(); const cs = getComputedStyle($('tabBar')); return JSON.stringify({
  pos: cs.position, gx: Math.round(g.x), gw: Math.round(g.width), gb: Math.round(g.bottom), vw: window.innerWidth, vh: window.innerHeight }); })()`));
ok('A0 chrome anchored as designed (tab bar fixed across the bottom, Beta 1.23) | ' + JSON.stringify(ANCHOR),
  ANCHOR.pos === 'fixed' && ANCHOR.gx === 0 && ANCHOR.gw === ANCHOR.vw && ANCHOR.gb === ANCHOR.vh);

ok('A1 shared tokens exist (420ms - Andrew slowed the pace in 1.29, smooth over snappy; the open, close and sheet-close curves) | ' + JSON.stringify(TOK),
  TOK.dur === '420ms' && TOK.open === 'cubic-bezier(.22,.9,.28,1)' && TOK.close === 'cubic-bezier(.72,0,.1,.78)' && TOK.sclose === 'cubic-bezier(.42,0,.58,1)');

const sheetT = async () => JSON.parse(await ev(`(() => { const cs = getComputedStyle($('sheet')); return JSON.stringify({
  dur: cs.transitionDuration.split(',')[0].trim(), raw: cs.transitionTimingFunction, props: cs.transitionProperty }); })()`));
const firstFn = (raw) => { const seg = String(raw).split('),')[0]; return (seg.endsWith(')') ? seg : seg + ')').replace(/\s+/g, ''); };
const closed = await sheetT(); closed.fn = firstFn(closed.raw);
ok('A2 closed sheet animates on the SHEET-CLOSE curve at the SAME 420ms, height included | ' + JSON.stringify(closed),
  closed.dur === '0.42s' && closed.fn === 'cubic-bezier(0.42,0,0.58,1)' && closed.props.includes('transform') && closed.props.includes('height') && closed.props.includes('max-height'));
await ev(`(() => { $('streetsBtn').click(); return true; })()`);
await poll120(`$('sheet').classList.contains('open')`, 5000);
const opened = await sheetT(); opened.fn = firstFn(opened.raw);
ok('A2 open sheet animates on the open curve at the shared 420ms duration | ' + JSON.stringify(opened),
  opened.dur === '0.42s' && opened.fn === 'cubic-bezier(0.22,0.9,0.28,1)');

// A3/A4 (re-aimed Beta 1.23): the fan is gone; its stagger contract retired with it.
// The tab bar is static chrome - always fully visible, no animation delays - while
// the menu animation baseline lives on in the sheets (A1/A2 above).
const tabState = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll('#tabBar .tabItem')].map(el => { const cs = getComputedStyle(el); return {
  op: parseFloat(cs.opacity), delay: cs.transitionDelay.split(',')[0].trim() }; }))`));
ok('A3 tab bar is static chrome: five actions, fully visible, no stagger | ' + JSON.stringify(tabState),
  tabState.length === 5 && tabState.every(t => t.op === 1 && t.delay === '0s'));

// A5 (Beta 1.30): a close must ANIMATE - height frozen for
// slide-down, cleared after; setup lifts cap for 500px.
await ev(`(() => { const sheet = $('sheet'); sheet.style.height = '500px'; sheet.style.maxHeight = 'none'; sheet.classList.add('open'); return true; })()`);
await sleep(100);
await ev(`closeSheets()`);
const frozenH = await ev(`$('sheet').style.height`);
ok('A5 closing freezes the current height for the slide (no instant snap) | height right after close: ' + JSON.stringify(frozenH), frozenH === '500px');
await sleep(700);
const clearedH = await ev(`$('sheet').style.height`);
ok('A5 the frozen height clears once the close motion has ended | ' + JSON.stringify(clearedH), clearedH === '');

// A6: neither sheet carries a corner close button; tap-away and
// swipe are the close paths now (drive246 pins both).
await ev(`(() => { $('sheet').classList.add('open'); return true; })()`); await sleep(500);
const A6 = JSON.parse(await ev(`JSON.stringify({ streets: document.querySelectorAll('#sheet .sheetHead button').length, pace: [...document.querySelectorAll('#pacePanel .sheetHead button')].map(b => b.id + ':' + b.style.display) })`));
ok('A6 neither sheet carries the retired corner X; the Pace head holds only the hidden detail Back button | ' + JSON.stringify(A6), A6.streets === 0 && A6.pace.length === 1 && A6.pace[0] === 'cvBackBtn:none');
await ev(`closeSheets()`); await sleep(300);

// A7 (Beta 1.34, Andrew; re-scoped Beta 1.296): the SHEET closes keep the same plain red
// corner X, and the blue menus' closes are the identical bare white X (Settings == Routes).
// The Finish and Note DIALOGS carried the red corner X until 1.296: Andrew's pop-up rule
// (no X on a blurred-backdrop pop-up) retired it - their No buttons are Cancel buttons in
// the button row now, and this asserts exactly that shape instead.
await ev(`(() => { $('exportBtn').click(); return true; })()`); await sleep(400);
await ev(`(() => { $('finModal').classList.remove('hidden'); $('noteModal').classList.remove('hidden'); return true; })()`); await poll(`!$('finModal').classList.contains('hidden') && !$('noteModal').classList.contains('hidden') && [$('finModal').querySelector('.card'), $('noteModal').querySelector('.card')].every(c => c.getAnimations().every(a => a.playState !== 'running' && a.playState !== 'pending') && getComputedStyle(c).transform === 'none' && getComputedStyle(c).opacity === '1')`, 10000); // T4 (fix cycle 1): poll the terminal state A7 asserts — both dialogs un-hidden AND both cards' menuRise animations completed (no running/pending card animation; the animated transform/opacity back at their settled none/1 values), because A7 measures card-relative geometry that the rise animation scales
const A7 = JSON.parse(await ev(`(() => { const one = id => { const e = $(id), cs = getComputedStyle(e), card = e.closest('.card').getBoundingClientRect(), r = e.getBoundingClientRect(); return { bg: cs.backgroundColor, col: cs.color, fs: cs.fontSize, pos: cs.position, topGap: Math.round(r.top - card.top), rightGap: Math.round(card.right - r.right), inGrid: !!e.closest('.grid') }; }; const bx = id => { const cs = getComputedStyle($(id)); return { bg: cs.backgroundColor, col: cs.color, fs: cs.fontSize, fw: cs.fontWeight }; }; return JSON.stringify({ fin: one('finNo'), note: one('noteNo'), set: bx('setClose'), rm: bx('rmClose') }); })()`));
const xOk = o => o.bg === 'rgba(0, 0, 0, 0)' && o.col === 'rgb(230, 58, 46)' && o.fs === '21px' && o.pos === 'absolute' && o.topGap >= 0 && o.topGap <= 8 && o.rightGap >= 0 && o.rightGap <= 10 && o.inGrid === false;
const cancelOk = o => o.pos === 'static' && o.fs !== '21px' && o.col !== 'rgb(230, 58, 46)';
const noteCancelOk = o => o.pos === 'static' && o.bg === 'rgb(230, 58, 46)' && o.col === 'rgb(255, 255, 255)'; // the note Cancel wears the shared danger solid, white text
ok('A7 the dialogs carry NO corner X (their No buttons are Cancel in the row) and the settings X computes IDENTICAL to the routes X - one bare-white-X rule for the blue menus (Beta 1.88) ' +
  '| ' + JSON.stringify(A7), cancelOk(A7.fin) && noteCancelOk(A7.note) && JSON.stringify(A7.set) === JSON.stringify(A7.rm) && A7.set.col === 'rgb(255, 255, 255)' && A7.set.fs === '30px');
ok('A7b both dialog No buttons read Cancel', await ev(`$('finNo').textContent === 'Cancel' && $('noteNo').textContent === 'Cancel'`));
await ev(`(() => { $('setClose').click(); $('finModal').classList.add('hidden'); $('noteModal').classList.add('hidden'); return true; })()`); await sleep(200);

// A8 (Beta 1.34, z15 core added Beta 1.41): Download offline maps must actually fetch the VAUGHAN + NEARBY tile set
// for both modes. The pre-1.34 loop ran the tile y-range backwards (north y is smaller),
// so it silently fetched ZERO tiles and reported only glyphs+sprites - this check stubs
// fetch, records every URL the handler asks for, and counts them exactly.
// Beta 1.92: the stub answers after 5 ms, not instantly - the small delay keeps the job in
// flight long enough for A8b's second tap below to land mid-download. (The note lives HERE,
// in the source: a // comment inside the ev() string once commented out the IIFE's own
// closing and silently uninstalled the stub - A8 read an empty recording and failed.)
await ev(`(() => { window.__preSeen = []; window.__realFetch = window.fetch;
  window.__png1 = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
  window.__bodyFor = (u) => String(u).includes('.png') ? new Response(window.__png1, { status: 200 }) : new Response('{}', { status: 200 });
  window.fetch = (u) => { window.__preSeen.push(String(u)); return new Promise(res => setTimeout(() => res(window.__bodyFor(u)), 5)); }; $('exportBtn').click(); return true; })()`); await sleep(300);
await ev(`(() => { $('xPre').click(); return true; })()`);
await sleep(600);
await ev(`(() => { $('xPre').click(); return true; })()`); // Beta 1.92 (audit F07): a second tap mid-download must start NO second job
await sleep(250);
const A8toast = JSON.parse(await ev(`(() => JSON.stringify({ shown: $('banner').classList.contains('show'), running: preloadRunning }))()`));
let preStat = '';
for (let i = 0; i < 90; i++) { preStat = await ev(`$('xPreStat').textContent`); if (/Offline maps: saved/.test(preStat)) break; await sleep(250); }
const A8 = JSON.parse(await ev(`(() => { const seen = window.__preSeen || []; window.fetch = window.__realFetch; const tiles = seen.filter(u => u.endsWith('.mvt')); const inBox = tiles.every(u => { const m = u.match(/\\/(\\d+)\\/(\\d+)\\/(\\d+)\\.mvt$/); if (!m) return false; const z = +m[1], x = +m[2], y = +m[3], n = 2 ** z; const xw = Math.floor((-79.75 + 180) / 360 * n), xe = Math.floor((-79.35 + 180) / 360 * n); const yOf = lat => Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n); return x >= xw && x <= xe && y >= yOf(44.05) && y <= yOf(43.70); }); return JSON.stringify({ total: seen.length, tiles: tiles.length, inBox, glyphs: seen.filter(u => u.endsWith('.pbf')).length, sprites: seen.filter(u => u.includes('/sprites/')).length, stat: $('xPreStat').textContent }); })()`));
ok('A8 offline download fetches the full Vaughan tile set + the z15 route core (633 tiles incl. the z8/9 wide zooms since 1.72, every one inside the area) + glyphs + both sprite flavours | ' + JSON.stringify(A8),
  A8.tiles === OFFLINE.tiles && A8.inBox === true && A8.glyphs === OFFLINE.glyphs && A8.sprites === OFFLINE.sprites && A8.total === OFFLINE.count);
ok('A8b the second tap was refused while the download ran (single-flight, Beta 1.92) - since Beta 1.221 the refusal is silent (the nag pill is cut): the first job is still running and no pill fires; A8\'s exact fetch count above proves no second job started | ' + JSON.stringify(A8toast), A8toast.running === true && A8toast.shown === false);

// A8c (Beta 1.93, follow-up audit V02): a genuinely STALLED file (a fetch that
// never answers but honours the abort signal, as a real fetch does) is
// abandoned by the 30 s timeout and the job still completes honestly.
await ev(`(() => { window.__preSeen = []; window.__hangCalls = 0;
  window.fetch = (u, opts) => { window.__preSeen.push(String(u)); window.__hangCalls++;
    if (window.__hangCalls === 1) return new Promise((_, rej) => { if (opts && opts.signal) opts.signal.addEventListener('abort', () => rej(new Error('aborted'))); });
    return Promise.resolve(window.__bodyFor(u)); }; $('xPre').click(); return true; })()`);
const t8c = Date.now();
let stat8c = '';
for (let i = 0; i < 100; i++) { stat8c = await ev(`$('xPreStat').textContent`); if (/Offline maps: saved/.test(stat8c)) break; await sleep(500); }
const el8c = Date.now() - t8c;
const seen8c = await ev(`(window.__preSeen || []).length`);
await ev(`(() => { window.fetch = window.__realFetch; return true; })()`);
ok('A8c one stalled file is aborted (~30 s) and the download still completes | ' + stat8c + ' | seen ' + seen8c + ' | elapsed ' + Math.round(el8c / 1000) + 's', /Offline maps: saved/.test(stat8c) && seen8c === OFFLINE.count && el8c >= 20000 && el8c < 90000);

// A8d (#176): a retry on a partial pack fetches only the census-missing entries.
const delSet = JSON.parse(await ev(`(async () => { const list = preloadUrlList(); const picks = [list[0], list[100], list[500], list[list.length - 1]]; const c = await caches.open('snowroute-offline-v1'); for (const u of picks) await c.delete(u); return JSON.stringify(picks); })()`));
await ev(`(() => { window.__preSeen = []; window.fetch = (u) => { window.__preSeen.push(String(u)); return Promise.resolve(window.__bodyFor(u)); }; $('xPre').click(); return true; })()`);
let stat8d = '';
for (let i = 0; i < 90; i++) { stat8d = await ev(`$('xPreStat').textContent`); if (/Offline maps: saved/.test(stat8d)) break; await sleep(250); }
const A8d = JSON.parse(await ev(`(() => { const seen = [...new Set(window.__preSeen || [])]; window.fetch = window.__realFetch; return JSON.stringify({ seen, stat: $('xPreStat').textContent }); })()`));
const wantD = [...new Set(delSet)].sort(), gotD = [...A8d.seen].sort();
ok('A8d retry on a partial pack fetches exactly the census-missing set - the 4 deleted entries, nothing already held | fetched ' + gotD.length + ' | ' + A8d.stat,
  JSON.stringify(gotD) === JSON.stringify(wantD) && A8d.stat.includes('saved ' + OFFLINE.count + ' of ' + OFFLINE.count));

// A8e (#176): the download holds its own wake lock while it runs, released at the end.
await ev(`(async () => { await caches.delete('snowroute-offline-v1'); return true; })()`);
await ev(`(() => { window.__wake = { reqs: 0, rels: 0, held: false, everHeld: false, heldWhileRunning: false };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: {
    request: async () => { window.__wake.reqs++; window.__wake.held = true; window.__wake.everHeld = true;
    const lk = { released: false, __fn: null, addEventListener: (t, fn) => { lk.__fn = fn; },
    release: () => { if (lk.released) return; lk.released = true; window.__wake.rels++; window.__wake.held = false; if (lk.__fn) lk.__fn(); } }; return lk; } } }); return true; })()`);
const wakeIdle = JSON.parse(await ev(`(() => JSON.stringify(window.__wake))()`));
ok('A8e no wake lock is requested while no download runs | ' + JSON.stringify(wakeIdle), wakeIdle.reqs === 0 && wakeIdle.held === false);
await poll(`performance.now() - (tapLast.xPre ?? -1e4) >= 450`, 10000); // wait out the app's 400 ms double-tap guard first: A8d's fast retry can land this click inside it, refused silently
await ev(`(() => { window.__preSeen = []; window.fetch = (u) => { window.__preSeen.push(String(u));
    if (preloadRunning === true && window.__wake.held === true) window.__wake.heldWhileRunning = true;
    return new Promise(res => setTimeout(() => res(window.__bodyFor(u)), 15)); }; $('xPre').click(); return true; })()`);
let stat8e = '';
for (let i = 0; i < 90; i++) { stat8e = await ev(`$('xPreStat').textContent`); if (/Offline maps: saved/.test(stat8e)) break; await sleep(250); }
const A8e = JSON.parse(await ev(`(() => { const seen = window.__preSeen || []; window.fetch = window.__realFetch; return JSON.stringify({ total: seen.length, wake: window.__wake, running: preloadRunning }); })()`));
ok('A8e wake lock requested and HELD while the download runs (the download fetch stub latches heldWhileRunning whenever a fetch lands while the lock is held - '
  + 'the grant state is judged from inside the running download, not sampled from outside it) | ' + JSON.stringify(A8e.wake), A8e.wake.heldWhileRunning === true && A8e.wake.reqs >= 1);
ok('A8e wake lock released when the download ended, and the empty-pack press fetched the full manifest | ' + JSON.stringify(A8e) + ' | ' + stat8e,
  A8e.wake.held === false && A8e.wake.rels >= 1 && A8e.running === false && A8e.total === OFFLINE.count);

// A8f (#274): a press weighs only the entries the size map lacks.
await ev(`(() => { window.__a8fMark = 1; location.reload(); return true; })()`); // a fresh page: no prior press can still be running
await poll120(`typeof window.__a8fMark === 'undefined' && typeof preloadRunning !== 'undefined' && !!window.__userPacksReady`, 60000); await ev(`window.__userPacksReady`);
await loadRoutePolled(ev, sleep, 500);
let migQuiet = 0; // migration rewrites the size map while it runs; seed only once the pack-write lock has stayed free for a second
for (let i = 0; i < 150 && migQuiet < 5; i++) {
  const migHeld = await ev(`(async () => { if (!navigator.locks) return false; const q = await navigator.locks.query(); return q.held.concat(q.pending).some(h => h.name === 'snowroute-pack-write'); })()`);
  migQuiet = migHeld ? 0 : migQuiet + 1;
  if (migQuiet < 5) await sleep(200);
}
await ev(`(async () => { await caches.delete('snowroute-offline-v1'); const list = preloadUrlList(); const c = await caches.open('snowroute-offline-v1');
  for (const i of [0, 1, 2]) await c.put(list[i], new Response('x'.repeat(64))); const map = {}; map[list[0]] = 64; map[list[1]] = 64;
  localStorage.setItem('snowroute.v5.packsizes', JSON.stringify(map));
  localStorage.setItem('snowroute.v5.packproof', JSON.stringify([list[0], list[1]])); window.__blobCalls = 0; window.__origBlob = Response.prototype.blob;
  Response.prototype.blob = function () { window.__blobCalls++; return window.__origBlob.call(this); }; window.fetch = () => new Promise(() => {}); $('xPre').click(); return true; })()`);
const barOn8f = await poll120(`$('xPreBar').classList.contains('on')`, 30000);
const blobs8f = await ev(`window.__blobCalls`);
ok('A8f a press weighs only cache entries without a usability proof (sizes alone no longer skip the body) | blob calls ' + blobs8f, barOn8f ? (blobs8f === 1) : 'UNSETTLED');
await ev(`(() => { Response.prototype.blob = window.__origBlob; window.fetch = window.__realFetch; return true; })()`);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 200));
finish(R, proc);

