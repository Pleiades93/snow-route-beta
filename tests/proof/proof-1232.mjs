// proof-1232.mjs - Beta 1.232 (fix_id: search-1232).
// Andrew's search round (2026-11-17 evening, from approved samples). (1)
// Intersection search resolved ON-DEVICE: a two-street query's crossing is
// computed from the prepared extract (crCov.byName's per-street polylines)
// in create-pick.js - segment intersections plus the app's own 4 m vertex
// junction rule, deduped at 15 m, clustered at 30 m - and rendered as the
// top result; it is computed before the fetch and renders alone when the
// network fails, under the standing sequence guard. (2) Cross-street
// labels: same-name results within 100 m collapse before rendering, and a
// result that IS a street in the extract is labelled by the cross street
// nearest its point (' · near X' inside the name, at the area grey); all
// other rows stay plain. (3) The monochrome bar (variant A): day white +
// the half-strength Soft Lift shadow on bar and back pill, night the bar
// wears the back pill's N2 glass recipe exactly, glyphs theme-variant.
// Fix round (PR #112, Codex P2 x2): checks 1m/1n pin the two corrections -
// the crossing renders before the network is awaited (a hanging fetch held
// it hostage), and the crossings gather window is padded by the junction
// tolerance (a vertex across a grid-cell boundary was never compared).
// Fix round 2 (PR #112, Codex P2): check 2a is RE-DERIVED and 2g added -
// the collapse keyed on the display head alone, which for an address
// result is just its house number, so distinct addresses sharing a number
// within 100 m merged and one destination vanished. The merge is scoped
// to street features (crStreetIdentity): only a result that IS a street
// can collapse, against the same street identity; addresses and POIs
// never collapse.
// Fix round 3 (PR #112, Codex P2): check 1o added - the early render of
// fix round 1 left a hole at the other end: the crossing row could be
// tapped while its fetch was still in flight, and nothing invalidated
// that search, so the landing (the success merge, or the catch's
// crossing re-render under crSearchCurrent) reopened the results box
// over the destination the user had just picked. Selecting a result
// now ends the search, in the shared row handler, with the standing
// invalidation form (debounce cleared, sequence bumped, controller
// aborted - the clear disc's and the flow close's own form).
// Fix round 4 (PR #112, Codex P2): check 1p added - the on-device
// crossing never took the city bound the network landing has enforced
// since 1.153: the extract's ways run past the boundary, so a pair
// crossing only outside the picked city still led the list. The pair's
// crossing candidates are now filtered by crInBox on crCity.bbox
// BEFORE clustering and nearest-selection, so a pair crossing both
// inside and outside keeps its inside crossing.
// Fix round 5 (PR #112, Codex P2): check 1q added - the outside-pointer
// dismissal (the 1.120 tap-away) hid the results box but left the
// pending search current, the seat fix round 3 recorded as debt when
// it closed the same defect at the row click: the landing (the success
// merge, or the catch's crossing re-render under crSearchCurrent)
// reopened the dismissed box. Dismissing now ends the search in the
// same standing form - debounce cleared, sequence bumped, controller
// aborted - while the tap-away itself (hide on the outside tap, the
// map pick still runs) is untouched.
// Beta 1.234 RE-DERIVATION (the intersection-only round): the street search
// no longer fetches at all - every answer is on-device - so the checks that
// pinned the network merge are re-derived to the stronger structural facts
// (1j: the pair resolves first in crSearchResolve and renders alone; 1k: the
// landing is synchronous under the sequence guard; 1m: the hostage hazard is
// gone by construction - crRunSearch holds no fetch and no await). Piece 2's
// subject (collapse + cross-street labels on NETWORK rows) left the app with
// the network rows: its checks invert to absence pins, so the machinery
// cannot creep back - the positive contract (rows are crossings, named by
// their two streets) is proof-1234's. Piece 1's geometry, piece 3's bar and
// the seat checks (1o/1p/1q) stand untouched.
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const head = read('parts/head.html');
const pick = read('parts/create-pick.js');
const app4 = read('parts/app4.js');
const changelog = read('CHANGELOG.md');

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } };

// ---------- Piece 1: the on-device crossing ----------
check('1a: the crossings machinery stands in create-pick (segment cross + projection)', pick.includes('function crSegCrossPt(a, b, c, d)') && pick.includes('function crSegProjM(p, a, b)') && pick.includes('function crCrossingsOf(name)'));
check('1b: a crossing follows the app junction semantics - vertex on the line within 4 m', pick.includes('if (pr.d <= 4) add(e[0], pr.pt);'));
check('1c: one pair\'s points dedupe at 15 m and cluster at 30 m', pick.includes('if (distM(p, pt) <= 15) return;') && pick.includes('crClusterPts(pts, 30)'));
check('1d: a street never crosses itself', pick.includes('if (e[0] === name || seen.has(e[1])) continue;'));
check('1e: the index is lazy and keyed by the extract stamp', pick.includes('function crXIndex()') && pick.includes('crXIndexCache.stamp === stamp') &&
  // issue #179: the stamp read is scoped to crXIndex - crNameKeys reads the
  // same stamp and must not carry this pin.
  pick.slice(pick.indexOf('function crXIndex()'), pick.indexOf('function crCrossingsOf(')).includes('const stamp = crCovStamp();'));
check('1f: no prepared city, no engagement - the geometry piece gates on the extract boxes (Beta 1.234: the second gate was the retired label function; the pair path gate stands)', pick.includes('function crIntersectionItem(q)') && (pick.match(/!crCov\.boxes\.length/g) || []).length >= 1);
check('1g: the two-street parse takes and / & / at / comma forms only', pick.includes("(?:,|&)") && pick.includes('(?:and|at)'));
check('1h: names match on the full name, the short form, or a spelled-out abbreviation (one stamp-keyed key map, not a per-query rescan; Beta 1.233: the same cache carries the stem map, exact first, stems on a miss)', pick.includes('for (const k of [crNameKey(nm), crNameKey(shortStreetName(nm))]) put(map, k, nm);') && pick.includes('const hit = keys.map.get(key) || keys.stem.get(key);') && pick.includes("rd: 'road'") && pick.includes("ave: 'avenue'"));
check('1i: the synthetic result carries the two full names and the isect mark', pick.includes("display_name: best.A + ' & ' + best.B") &&
  // issue #179: the isect mark is scoped to the item builder - the crossing
  // ROWS carry the same mark and must not carry this pin.
  pick.slice(pick.indexOf('function crIntersectionItem('), pick.indexOf('function shortStreetName(')).includes('_isect: true'));
check('1j (Beta 1.234 re-derived): the pair resolves FIRST in crSearchResolve and renders alone - there is no merged list any more', pick.includes('const pair = crIntersectionItem(q);') && pick.includes('if (pair) return { items: [pair], streets: new Set([pair.display_name.split(\' & \')[0]]) };') && pick.indexOf('const pair = crIntersectionItem(q);') < pick.indexOf('crFragmentStreetItems(q)'));
check('1k (Beta 1.234 re-derived): the answer lands synchronously under the sequence guard - no network exists to die', pick.includes('const res = crSearchResolve(q);') && pick.includes('if (!crSearchCurrent(seq)) return;') && pick.includes('crRenderRows(res, cont);'));
check('1l: several clusters resolve to the one nearest the map centre', pick.includes('const ctr = (typeof map !== \'undefined\' && map) ? map.getCenter() : null;'));
check('1m (fix round, PR #112 Codex P2; Beta 1.234 re-derived): the hostage hazard is gone by construction - the search span holds no fetch call and no await, so no network can hold the crossing back', !pick.slice(pick.indexOf('function crRunSearch(fromTyping, cont) {'), pick.indexOf("document.addEventListener('pointerdown'")).includes('fetch(') && !pick.slice(pick.indexOf('function crRunSearch(fromTyping, cont) {'), pick.indexOf("document.addEventListener('pointerdown'")).includes('await '));
check('1n (fix round, PR #112 Codex P2): the crossings gather window is padded by the 4 m junction tolerance, so a vertex across a cell boundary is never skipped', pick.includes('const PAD = 4;') && pick.includes('(Math.min(s[0][0], s[1][0]) - PAD / MLAT)') && pick.includes('(Math.max(s[0][1], s[1][1]) + PAD / MLNG)'));
check('1o (fix round 3, PR #112 Codex P2; Beta 1.243, Arch-3): selecting a result ENDS the search - the row handler calls crResetSearch at its head (the owner clears the pending debounce and bumps the sequence), so no landing can reopen the box over the chosen destination (the seat stands in the row factory crResultRowEl)', pick.includes("b.addEventListener('click', () => {\n    crResetSearch();"));
check('1p (fix round 4, PR #112 Codex P2): the crossing CANDIDATES are bounded to the picked city before clustering - the same crInBox test on crCity.bbox the network landing enforces, so a pair crossing only outside the city yields no item and a pair crossing both ways keeps its inside crossing',
  // issue #179: the cityBox read is scoped to crIntersectionItem - the
  // crossing-rows path reads the same line and must not carry this pin.
  pick.slice(pick.indexOf('function crIntersectionItem('), pick.indexOf('function shortStreetName(')).includes('const cityBox = (crCity && crCity.bbox) ? crCity.bbox : null;') && pick.includes('if (x.other === B && (!cityBox || crInBox(cityBox, x.pt[0], x.pt[1]))) pts.push(x.pt);'));
check('1q (fix round 5, PR #112 Codex P2; Beta 1.243, Arch-3): dismissing the results ENDS the search - ' +
  'the outside-pointer dismissal calls crResetSearch as it hides the box (the owner clears the pending debounce and bumps the sequence), so no landing can reopen the box over the tap-away',
  pick.includes("crResetSearch(); // dismissing ends the search too"));

// ---------- Piece 2: collapse + cross-street labels (RETIRED Beta 1.234 - absence pins) ----------
// The collapse and the ' · near X' label served the NETWORK rows; the network
// rows are gone, and with them the functions and the style. These pins hold
// the absence, so the machinery cannot creep back unnoticed.
check('2a (Beta 1.234): the collapse and label machinery is gone from create-pick', !pick.includes('function crCollapseResults') && !pick.includes('function crStreetIdentity') && !pick.includes('function crNearCrossName') && !pick.includes('crNear'));
check('2b (Beta 1.234): the .crNear styles are gone from the stylesheet', !head.includes('.crNear'));

// ---------- Piece 3: the monochrome bar (Beta 1.243: the bar itself leaves the family for the create text boxes' white pill - 3a/3d/3e/3f re-pin to it; the back pill keeps the 1.232 recipes and 3b stands. Beta 1.244: the one-black ruling - the bar's pill is its DAY face, at night bar and pill wear the shared token black; 3d/3e/3f re-pin again) ----------
const SOFT = '3px 4px 8px rgba(20,30,60,.10), -2px -2px 5px rgba(255,255,255,.35), inset 0 1px 1px rgba(255,255,255,.6), inset 0 -2px 4px rgba(90,100,120,.10)';
const ruleSpan = (sel) => { const i = head.indexOf('\n' + sel); if (i < 0) return ''; const s = i + 1; return head.slice(s, head.indexOf('}', s) + 1).replace(/\s+/g, ' '); };
const wrapLine = ruleSpan('#crSearchWrap {');
const pillLine = ruleSpan('#crExit {');
check('3a: the day bar wears the create pill (Beta 1.243 supersedes the 1.232 hairline + Soft Lift: white fill, no border, the city shadow)', wrapLine.includes('background: #fff;') && wrapLine.includes('border: none;') && wrapLine.includes('box-shadow: 0 6px 18px rgba(0,0,0,.18);'));
check('3b: the day back pill wears the same border and shadow', pillLine.includes('border: 1px solid rgba(20,25,40,.08);') && pillLine.includes('box-shadow: ' + SOFT + ';'));
check('3c: no app blue survives in the day bar rule', !wrapLine.includes('#3D65EF') && !wrapLine.includes('#1B2FB6'));
const NIGHT_BG = 'linear-gradient(180deg, rgba(78,81,90,.94), rgba(43,45,51,.94))';
const NIGHT_SH = 'inset 0 1px 1px rgba(255,255,255,.35), 0 8px 24px rgba(0,0,0,.45)';
const sharedNight = head.split('\n').find(l => l.includes('body.night .dockBtn, body.night #crExit, body.night #crSearchWrap {')) || '';
check('3d: the night bar and back pill wear the ONE shared token black (Beta 1.244 supersedes both the 1.232 N2 glass pairing and the 1.243 both-themes pill: the grouped rim rule names both, and the glass gradient and its shadow stand nowhere in the stylesheet)', sharedNight.includes('background: linear-gradient(var(--card), var(--card)) padding-box') && sharedNight.includes('box-shadow: 0 1px 2px rgba(0,0,0,.45), 0 12px 28px -6px rgba(0,0,0,.55);') && !head.includes(NIGHT_BG) && !head.includes(NIGHT_SH));
check('3e: the input ink is the pill ink by day and LIGHT at night (Beta 1.244 supersedes the 1.243 both-themes ink: the pre-1.243 night rules restored)',
  head.includes('color: #14161c; background: transparent; }') && head.includes('body.night #crSearchInput, #filters button.on { color: #fff; }') && head.includes('#crSearchInput::placeholder { color: rgba(17,17,17,.42); }'));
check('3f: the magnifier and the clear disc wear the THEME glyph fill (Beta 1.244 supersedes the 1.243 both-themes dark: dark by day, white at night, as in 1.232)', app4.includes('night ? GLYPH_CREATE.search.n : GLYPH_CREATE.search.d') && app4.includes('night ? GLYPH_CREATE.cancel.n : GLYPH_CREATE.cancel.d'));
check('3g: the first-row tint went neutral and the old blue tint is gone from the page', head.includes('.crResult:first-child { border-top: none; background: #f2f3f5; }') && !head.includes('#f2f5ff'));
check('3h: the bar geometry stands (50px pill and bar, 25px radius)', pillLine.includes('width: 50px; height: 50px;') && wrapLine.includes('height: 50px;') && wrapLine.includes('border-radius: 25px;'));


console.log(`proof-1232: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
