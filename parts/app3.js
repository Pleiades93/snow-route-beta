
// ===== PACE (one source) ===== CLEAN holds every measure of a clean and both projections; the doorways delegate to it
const CLEAN = {
  /** @param {Record<string, any>} items @returns {string[]} */ streetKeysOf(items) { return Object.keys(items).filter(n => STREETSET.has(n)); },
  // Beta 1.169 (B-07): the count of a clean's streets: item keys belonging to the route, timestamp or not.
  /** @param {HistoryEntry} h @returns {number} */ count(h) { return this.streetKeysOf((h && h.items) || {}).length; },
  /** @param {HistoryEntry} h @returns {boolean} */ hasStamps(h) { const T = h && h.sides && h.sides.t; if (!T || typeof T !== 'object') return false; for (const n of Object.keys(T)) { const arr = T[n]; if (!Array.isArray(arr)) continue; for (const pr of arr) { if (Array.isArray(pr) && ((typeof pr[0] === 'string' && !isNaN(Date.parse(pr[0]))) || (typeof pr[1] === 'string' && !isNaN(Date.parse(pr[1]))))) return true; } } return false; }, // 2026-11-15 (denylist fix round, B-02): does the entry's stamp journal hold at least one real moment? A finish after a state restore archives with every stamp null, so buildSnap's window sum comes out 0 over NO evidence - that 0 was never measured. A measured 0 (the RP-05 case: real stamps, all before Start) always carries stamps.
  /** @param {HistoryEntry} h @returns {number} */ workM(h) {
   // side-metres a saved clean actually covered
    if (h && typeof h.workM === 'number' && isFinite(h.workM) && h.workM >= 0 && (h.workM > 0 || this.hasStamps(h))) return h.workM; // stored workM reads verbatim (pre-Start work never counts), except a stamp-less 0, which derives below
    const items = (h && h.items) || {}; let si = 0; for (const n of Object.keys(items)) if (STRETCH[n]) si += STRETCH[n].total * 2; // the items derivation: every completed street at both sides of its full length
    if (h && h.sides && h.sides.p && typeof h.sides.p === 'object') { let s = 0; for (const n of STREETNAMES) { const p = h.sides.p[n]; if (Array.isArray(p) && STRETCH[n]) { STRETCH[n].parts.forEach((part, i) => { const v = p[i] | 0; const L = segLenM(part); if (v & 1) s += L; if (v & 2) s += L; }); } else if (n in items && STRETCH[n]) s += STRETCH[n].total * 2; } if (s > 0) return s; } // Beta 1.169 (Carbon fix round, B-06): the sides branch used to price ONLY the sides map and return it the moment it priced anything - a PARTIALLY-recorded map (some completed streets carry no sides entry at all) short-circuited into the very RP-09 undercount the stored workM exists to prevent, alive in the legacy branch. The merge is now PER STREET: a street WITH a sides entry is priced by its bits (authoritative - it alone sees partial-side work, including on streets never completed), a completed street MISSING from the map falls back to the items derivation for that street.
    return si;
  },
  /** @param {HistoryEntry} h @returns {{count: number, durMs: number, start: number}|null} */ dur(h) {
    const items = (h && h.items) || {};
    const ks = Object.keys(items).filter(n => STREETSET.has(n) && items[n]);
    const ts = ks.map(n => Date.parse(/** @type {string} */ (items[n]))).filter(validTs).sort(cmpAsc);
    if (!ts.length) return null;
    const stA = Date.parse(/** @type {string} */ (h.startedAt));
    const start = (!isNaN(stA) && stA <= ts[0]) ? stA : ts[0];
    return { count: this.count(h), durMs: ts[ts.length - 1] - start, start }; // the DURATION spans the timestamped streets (a span needs moments), but the COUNT is cleanCount: null-timestamped streets included
  },
  /** @param {HistoryEntry} h @returns {string|null} */ paceKm(h) {
   // pace per road km: elapsed over road kilometres (cleanWorkM counts sides: road km = cleanWorkM / 2000)
    const d = this.dur(h); if (!d) return null;
    const elapsed = Date.parse(h.at) - d.start; const roadKm = this.workM(h) / 2000;
    if (!(elapsed > 0) || !(roadKm > 0)) return null;
    return fmtPaceKm(elapsed / roadKm);
  },
  // the reference rate: startedAt to the Finish tap at the 0.05 h floor - not the detail's paceRate
  /** @param {HistoryEntry} h @returns {number|null} */ refRateMh(h) { return workRateMh(this.workM(h), Date.parse(h.startedAt || ''), Date.parse(h.at || ''), 0.05); },
  /** @returns {HistoryEntry|null} */ ref() {
   // newest qualifying clean wins (history is chronological, so search from the end)
    // full = the streets in the route's list, counted by cleanCount: null-timestamped counts, a foreign key never
    for (let i = history.length - 1; i >= 0; i--) { const h = history[i]; if (h.items && this.count(h) === STREETNAMES.length) return h; }
    for (let i = history.length - 1; i >= 0; i--) { const h = history[i]; if (h.items && this.count(h) >= 5) return h; }
    return null;
  },
  // the summary projection: the read of a clean for the Pace surfaces; no renderer re-derives its figures
  /** @param {HistoryEntry} h @returns {CleanSummary} */ summary(h) {
    return { count: this.count(h), dur: this.dur(h), workM: this.workM(h), paceKm: this.paceKm(h) };
  },
  // the detail projection: everything openClean renders, derived here; the renderer formats and builds DOM, interpreting no evidence
  /** @param {HistoryEntry} h @returns {CleanDetail} */ detail(h) {
    const dur = this.dur(h);
    const workM = this.workM(h);
    const elapsedMs = dur ? Date.parse(h.at) - dur.start : NaN; // the interval from start to the Finish tap: one label once covered two intervals, skewing 15.8%
    const paceRate = (dur && !isNaN(elapsedMs) && elapsedMs >= 0) ? workRateMh(workM, dur.start, Date.parse(h.at), 0.05) : null; // the detail rate: work over dur's window (its start, else first stamp) - a different window from refRateMh's
    const items = h.items || {};
    const order = this.streetKeysOf(items).sort((x, y) => String(items[x] || '9999').localeCompare(String(items[y] || '9999')));
    const streets = [];
    let prev = h.startedAt ? Date.parse(h.startedAt) : NaN;
    for (const n of order) {
      const t = items[n] ? Date.parse(items[n]) : NaN;
      const gapMs = (!isNaN(t) && !isNaN(prev) && t >= prev) ? t - prev : NaN; // a completion before the earlier one (a skewed import) yields no gap at all - never a negative duration
      const stamps = (h.sides && h.sides.t && Array.isArray(h.sides.t[n])) ? h.sides.t[n].flat().map(x => Date.parse(x)).filter(x => !isNaN(x)) : []; // the street's own side stamps - span = first side marked to last side marked
      const spanMs = stamps.length ? Math.max.apply(null, stamps) - Math.min.apply(null, stamps) : NaN;
      if (!isNaN(t)) prev = t;
      streets.push({ name: n, at: items[n], tMs: t, gapMs, stamps, spanMs, via: (h.via || {})[n], noteLines: this.noteLines((h.notes || {})[n]), photos: photoRefs((h.notes || {})[n]) });
    }
    const notedOnly = Object.keys(h.notes || {}).filter(n => STREETSET.has(n) && !(n in items) && (Array.isArray(h.notes[n]) ? h.notes[n] : []).length).map(n => ({ name: n,
      primary: PRIMARIES.has(n),
      noteLines: this.noteLines(h.notes[n]), photos: photoRefs(h.notes[n]) }));
    // issue #180: the Array.isArray guard - an inherited member ('constructor') is not a notes array
    return { count: order.length, dur, workM, paceKm: this.paceKm(h), elapsedMs, paceRate, streets, notedOnly };
  },
  /** @param {any[]} entries @returns {string[]} */
  noteLines(entries) { return textOf(entries).map(entryLine); }, // photo refs are not text lines: they render as tiles, never as note text
  // the facts projection: the summary pop-up, the detail header and the PDF all print these, from the entry alone
  /** @param {HistoryEntry} h @returns {CleanFacts} */
  facts(h) {
    const pd = this.detail(h);
    let stretches = 0;
    const journaled = new Set();
    if (h.sides && h.sides.p) for (const n of Object.keys(h.sides.p)) { // the journal counts every street it touches, finished or not
      const p = h.sides.p[n];
      if (STREETSET.has(n) && Array.isArray(p)) { journaled.add(n); for (const v of p) if ((v | 0) === 3) stretches++; } // both side bits set: that stretch is done
    }
    for (const s of pd.streets) if (!journaled.has(s.name) && STRETCH[s.name]) stretches += STRETCH[s.name].parts.length; // no journal for the street: every stretch of a cleaned street
    let notes = 0, photos = 0;
    for (const s of pd.streets) { if (s.noteLines.length) notes++; photos += s.photos.length; }
    for (const s of pd.notedOnly) { if (s.noteLines.length) notes++; photos += s.photos.length; }
    const startMs = pd.dur ? pd.dur.start : Date.parse(h.startedAt || '');
    const endMs = Date.parse(h.at || '');
    return { streets: pd.count, stretches, notes, photos, startMs, endMs,
      elapsedMs: (!isNaN(startMs) && !isNaN(endMs)) ? Math.max(0, endMs - startMs) : NaN };
  },
};
/** @returns {HistoryEntry|null} */
function refRun() { return CLEAN.ref(); }
/** @param {HistoryEntry} h @returns {number} */
function cleanCount(h) { return CLEAN.count(h); }
/** @param {HistoryEntry} h @returns {number} */
function cleanWorkM(h) { return CLEAN.workM(h); }
/** @param {number} workM @param {number} startMs @param {number} endMs @param {number} minH @returns {number|null} */
function workRateMh(workM, startMs, endMs, minH) { const h = (endMs - startMs) / 3600000; return (workM > 0 && h > minH) ? workM / h : null; } // NaN inputs fail the comparisons and yield null
/** @param {number} r @returns {string} */
function fmtRate(r) { return (r / 1000).toFixed(1) + ' km of sides/hr'; }
const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// 'Tue, Nov 10' - the redesign date form for saved-clean rows and the detail header
/** @param {string} iso @returns {string} */
function fmtDate3(iso) { const d = new Date(iso); if (isNaN(d)) return ''; return DAY3[d.getDay()] + ', ' + MON3[d.getMonth()] + ' ' + d.getDate(); }
// colon duration for the redesign stat cells and rows (1:24, 2:41) - presentation only; fmtDur keeps every surface
/** @param {number} ms @returns {string} */
function fmtHM(ms) { if (ms == null || isNaN(ms) || ms < 0) return '–'; const m = Math.round(ms / 60000); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); }
// one duration core, two suffix sets: hours only when present, minutes always shown
/** @param {number} ms @param {string} hu @param {string} mu @returns {string} */
function fmtDurSfx(ms, hu, mu) { if (ms == null || isNaN(ms) || ms < 0) return '–'; const m = Math.round(ms / 60000); const h = Math.floor(m / 60); return (h ? h + hu : '') + (m % 60) + mu; }
// the Last clean cell's units form (3h16m)
/** @param {number} ms @returns {string} */
function fmtDurUnits(ms) { return fmtDurSfx(ms, 'h', 'm'); }
// the saved-clean row's long form (3hr 16min): the universal row template
/** @param {number} ms @returns {string} */
function fmtDurLong(ms) { return fmtDurSfx(ms, 'hr ', 'min'); }
// '8:56' - minutes:seconds per ROAD km
/** @param {number|null} msPerKm @returns {string|null} */
function fmtPaceKm(msPerKm) { if (msPerKm == null || isNaN(msPerKm) || !isFinite(msPerKm) || msPerKm <= 0) return null; const s = Math.round(msPerKm / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
/** @param {HistoryEntry} h @returns {string|null} */
function cleanPaceKm(h) { return CLEAN.paceKm(h); }
// Progress-by-group sums: a completed street counts 1, any side done counts a half, else 0
/** @param {boolean} wantPrimary @returns {{sum: number, cnt: number}} */
function groupProgress(wantPrimary) {
  let sum = 0, cnt = 0;
  for (const n of STREETNAMES) { if (PRIMARIES.has(n) === wantPrimary) { cnt++; sum += streetComplete(n) ? 1 : (streetHalf(n) ? 0.5 : 0); } }
  return { sum, cnt };
}
/** @param {number} v @returns {string} */
function fmtCnt(v) { return v % 1 ? v.toFixed(1) : String(v); }
// the Pace stat mint table ships EMPTY: renderIcons (app4) fills every entry from the ACTIVE pack at boot
/** @type {Record<string,string>} */
const PACE_ICONS = {
  clock: '',
  road: '',
  flag: '',
  list: '',
  cal: '',
  gauge: '',
  trail: '',
  note: '',
  camera: ''
};
// data-ic lets renderIcons re-stamp a rendered cell in place on a pack switch
/** @param {string} ic @param {string} v @param {string} l @returns {string} */
function statCell(ic, v, l) { return '<div class="cell"><span class="ic" data-ic="' + ic + '">' + PACE_ICONS[ic] + '</span><div class="v">' + v + '</div><div class="l">' + l + '</div></div>'; }
/** @param {string} name @param {{sum: number, cnt: number}} g @returns {string} */
function groupBar(name, g) {
  const pct = g.cnt ? (g.sum / g.cnt * 100) : 0;
  return '<div class="gbar"><div class="gb-top"><span class="gb-n">' +
    name +
    '</span><span class="gb-c">' +
    fmtCnt(g.sum) +
    ' of ' +
    g.cnt +
    ' streets</span></div><div class="gb-track"><div class="gb-fill" style="width:' +
    pct +
    '%"></div><div class="gb-half"></div></div></div>';
}
// pace is a work rate (side-metres/hour, cumulative off the stamps): interleaving cannot distort a cumulative rate
/** @returns {{rateMh: number|null, refRateMh: number|null, live: boolean, etaTxt: string, etaClock: string, ref: HistoryEntry|null}} */
function paceInfo() {
  const ref = CLEAN.ref();
  const refRateMh = ref ? CLEAN.refRateMh(ref) : null;
  let rateMh = null, live = false;
  // the numerator is the RUN's work (liveWorkM), not the whole board's
  if (runStart) { const r = workRateMh(liveWorkM(), runStart, Date.now(), 0.02); if (r) { rateMh = r; live = true; } }
  if (!rateMh) rateMh = refRateMh;
  let etaTxt = '', etaClock = '';
  if (runStart && rateMh) { const leftM = totalWorkM() - workDoneM();
  if (leftM > 0) { const leftH = leftM / rateMh; etaClock = fmtClock(new Date(Date.now() + leftH * 3600000)); etaTxt = 'ETA ' + fmtDur(leftH * 3600000) + ' · done ~' + etaClock; } }
  // etaClock is additive - the redesign ETA cell reads the done-at clock alone; etaTxt and statsLine are untouched
  return { rateMh, refRateMh, live, etaTxt, etaClock, ref };
}
/** @returns {string} */
function statsLine() {
  if (!runStart) return ''; // the title line speaks only while a clean runs: the ETA alone, never the rate or the start
  const p = paceInfo();
  const bits = [];
  if (p.etaTxt) bits.push(p.etaTxt);
  return bits.join(' · ');
}
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** @param {string} iso @returns {string} */
function fmtWhen(iso) { const d = new Date(iso);
if (isNaN(d)) return '';
const n = new Date();
const same = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
return same ? fmtClock(d) : MON3[d.getMonth()] + ' ' + d.getDate() + ', ' + fmtClock(d);
}
/** @param {string} iso @returns {string} */
function fmtAgo(iso) { const t = Date.parse(iso); if (isNaN(t)) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.floor(m / 60) + ' h ' + (m % 60) + ' m ago'; }
/** @param {HistoryEntry} h @returns {{count: number, durMs: number, start: number}|null} */
function histDur(h) { return CLEAN.dur(h); }
let histOpen = false;
// the redesign: This run grid, verdict banner, Progress by group, Saved cleans, all on the same live data
/** @returns {void} */
function renderPace() {
  const p = paceInfo();
  const ph = $('paceHead');
  if (ph) { ph.innerHTML = ''; const phT = document.createElement('span'); phT.className = 'ph-t'; phT.textContent = 'Current clean'; const phS = document.createElement('span'); phS.className = 'ph-s'; phS.textContent = (activeRoute ? activeRoute.name : '') + (runStart ? ' · started ' + fmtClock(new Date(runStart)) : ' · not started'); ph.appendChild(phT); ph.appendChild(phS); } // Beta 1.184 (Codex review, PR #22): the route name is user-controlled (a created or restored route) - it reaches this header as TEXT, never markup, the same discipline as the Streets route line; a name carrying markup must not be able to mint elements (e.g. a second #paceCancel) inside the sheet
  // the banner is the live verdict only: idle shows none
  let banner = '';
  if (runStart && p.live && p.rateMh && p.refRateMh) {
    const diffMin = Math.round((totalWorkM() / p.refRateMh - totalWorkM() / p.rateMh) * 60);
    const etaBit = p.etaClock ? ', ETA ' + p.etaClock : '';
    if (diffMin > 0) banner = '<div class="verd"><span class="vd-g">▲ Faster by ' + diffMin + ' min</span>. Verdict at today\'s pace' + etaBit + '</div>';
    else if (diffMin < 0) banner = '<div class="verd"><span class="vd-r">▼ Slower by ' + (-diffMin) + ' min</span>. Verdict at today\'s pace' + etaBit + '</div>';
    else banner = '<div class="verd"><span class="vd-g">On pace with the reference clean</span>. Verdict at today\'s pace' + etaBit + '</div>';
  }
  const last = history.length ? history[history.length - 1] : null; // most recent = the last element (history is chronological, append-only) - NOT the reference clean; the two can differ
  const ls = last ? CLEAN.summary(last) : null;
  let html =
    '<div class="statgrid">' +
    statCell('clock', runStart ? fmtHM(Date.now() - runStart) : '–', 'ELAPSED') +
    statCell('road', (workDoneM() / 2000).toFixed(1) + ' km', 'ROAD CLEARED') +
    statCell('flag', p.etaClock || '–', 'ETA') +
    statCell('list', STREETNAMES.filter(streetComplete).length + '/' + STREETNAMES.length, 'STREETS') +
    statCell('cal', ls && ls.dur ? fmtDurUnits(ls.dur.durMs) : '–', 'LAST CLEAN') +
    statCell('gauge', (ls && ls.paceKm) || '–', 'LAST PACE /KM') +
    '</div>' +
    banner +
    (runStart ? '<button class="red" id="paceCancel">Cancel start</button>' : '') +
    '<div class="psec2">Progress by group</div>' +
    groupBar('Primaries', groupProgress(true)) +
    groupBar('Secondaries', groupProgress(false)) +
    '<div class="psec2">Saved cleans</div>';
  let any = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const s = CLEAN.summary(history[i]);
    if (!s.dur) { html += '<div class="prow histRow" data-i="' + i + '"><span><span class="sc-d">' + fmtDate3(history[i].at) + '</span> <span class="sc-n">· ' + s.count + ' streets</span></span><span class="sc-t2">time not recorded</span></div>'; any++; continue; } // Beta 1.167 (B4, RP-04) carries: a legacy clean whose item times are all null is still LISTED - and opens, and deletes through the same two-tap flow
    html += '<div class="prow histRow" data-i="' + i + '"><span><span class="sc-d">' + fmtDate3(history[i].at) + '</span> <span class="sc-n">· ' + s.dur.count + ' streets</span></span>' +
      '<span class="sc-t">' + fmtDurLong(s.dur.durMs) + '</span></div>';
    any++;
  }
  if (!any) html += '<div style="font-size:13px;color:var(--ink-dim);padding:4px 2px">No cleans saved yet. When you finish a clean and tap Finish, it lands here with its total time.</div>';
  $('pacePad').innerHTML = html;
  // the tap asks (askCancelStart): the discard is the unchanged one-tap path, run only by the danger button
  const c = $('paceCancel'); if (c) c.addEventListener('click', () => { askCancelStart(); });
  $('pacePad').querySelectorAll('.histRow').forEach(r => r.addEventListener('click', () => openClean(+r.dataset.i)));
}
/** @param {boolean} on @returns {void} */
function setCvBack(on) { const b = $('cvBackBtn'); if (b) b.style.display = on ? '' : 'none'; } // the title-row Back shows only while the detail does
$('cvBackBtn').addEventListener('click', backToCleans);
/** @returns {void} */
function showPaceMain() { // the Pace sheet main view - header + pace content visible, the clean detail hidden
  setCvBack(false);
  const cv = $('cleanView'); if (cv) { cv.style.display = 'none'; cv.classList.add('hidden'); }
  const ph = $('paceHead'); if (ph) ph.style.display = '';
  const pp = $('pacePad'); if (pp) pp.style.display = '';
  cleanIdx = null;
  cleanDelArmedAt = NaN;
}
// showPaceMain first - an open left on the clean detail returns to the Pace main view
/** @returns {void} */
function openPace() { deselect(); closeSheets(); SHEETS.open($('pacePanel'), () => { showPaceMain(); renderPace(); }); }
/** @returns {void} */
function closePace() { SHEETS.close($('pacePanel')); } // same animated close as every sheet

// ===== CLEAN DETAIL ===== one archived clean in the list sheet: totals, streets in mark order, notes, two-tap delete
const CLEAN_DEL_MIN_ARM_MS = 700;
let cleanIdx = /** @type {number|null} */ (null), cleanDelArmed = false, cleanDelTimer = 0, cleanDelArmedAt = NaN;
let pacePadScroll = 0; // the Pace list's scroll, captured on entering a clean: the return restores it (place-keeping)
/** @param {any[]} entries @returns {string[]} */
function cleanNoteLines(entries) { return CLEAN.noteLines(entries); }
/** @param {number} i @returns {void} */
function openClean(i) {
  const h = history[i];
  if (!h) return;
  cleanIdx = i; cleanDelArmed = false; cleanDelArmedAt = NaN;
  deselect();
  const pd = CLEAN.detail(h);
  // the detail lives inside the Pace sheet: the pace content yields, the detail takes its seat
  const ph = $('paceHead'); if (ph) ph.style.display = 'none';
  const pp = $('pacePad'); if (pp) { pacePadScroll = pp.scrollTop; pp.style.display = 'none'; }
  const cv = $('cleanView');
  cv.classList.remove('hidden');
  cv.style.display = '';
  setCvBack(true);
  revokeTileUrls(cv); // the outgoing detail's tile URLs die with its DOM
  cv.innerHTML = '';
  renderCleanSummary(cv, h, pd);
  renderCleanStreetRows(cv, h, pd);
  renderCleanNotedOnlyRows(cv, h, pd);
  cv.appendChild(createCleanShareControl(h));
  cv.appendChild(createCleanDeleteControl());
  SHEETS.open($('pacePanel'), null, true);
  cv.scrollTop = 0;
}
const NOTE_MARK = '📝 ';
/** @param {string} L @returns {string} */
function bareNoteLine(L) { return L.startsWith(NOTE_MARK) ? L.slice(NOTE_MARK.length) : L; } // the detail and the PDF show the note's words, never its marker glyph
/** @param {CleanFacts} f @returns {string} */
function cleanMetaText(f) { // the summary's two lines, identical in the pop-up and (as one line) the PDF
  const fin = 'Finished ' + fmtClock(new Date(f.endMs));
  if (isNaN(f.startMs)) return fin;
  return 'Started ' + fmtClock(new Date(f.startMs)) + ' · ' + fin + '\nTotal elapsed ' + fmtDur(f.elapsedMs);
}
/** @param {CleanFacts} f @returns {string} */
function cleanFactsCells(f) { // the 2x2 grid's cells, one construction for the pop-up and the detail
  return statCell('list', String(f.streets), 'STREETS DONE') + statCell('road', String(f.stretches), 'STRETCHES DONE') +
    statCell('note', String(f.notes), 'NOTES') + statCell('camera', String(f.photos), 'PHOTOS');
}
/** @param {AppElement} cv @param {HistoryEntry} h @param {CleanDetail} pd @returns {void} */
function renderCleanSummary(cv, h, pd) {
  const head = document.createElement('div'); head.className = 'cvHead';
  head.innerHTML = '<div class="cvTtlRow"><span class="cvTtl"></span><span class="cvSub"></span></div>';
  head.querySelector('.cvTtl').textContent = fmtDate3(h.at);
  head.querySelector('.cvSub').textContent = (activeRoute ? activeRoute.name : '') + ' · ' + pd.count + ' streets · ' + (pd.dur ? fmtDurLong(pd.dur.durMs) : 'time not recorded');
  cv.appendChild(head);
  const f = CLEAN.facts(h);
  const stats = document.createElement('div'); stats.className = 'statgrid d2';
  stats.innerHTML = cleanFactsCells(f);
  const pv = stats.querySelector('.cell:nth-child(4) .v'); if (pv) pv.classList.add('cvPhotosV'); // the archived-delete refresh rewrites this one value in place
  cv.appendChild(stats);
}
/** @param {AppElement} cv @param {HistoryEntry} h @param {CleanDetail} pd @returns {void} */
function renderCleanStreetRows(cv, h, pd) {
  const secH = document.createElement('div'); secH.className = 'psec2'; secH.textContent = 'Streets'; cv.appendChild(secH);
  pd.streets.forEach(s => {
    const rowEl = document.createElement('div'); rowEl.className = 'cvRow';
    const top = document.createElement('div'); top.className = 'cvTop';
    // cleaned rows wear the done dot; NO pin in the detail (pins are the live list's locate control)
    top.innerHTML = '<span class="dot dot-done"></span><div class="cvNm"></div><div class="cvTm"></div>';
    top.querySelector('.cvNm').textContent = dispName(s.name);
    top.querySelector('.cvTm').textContent = !isNaN(s.tMs) ? fmtClock(new Date(s.tMs)) : '–'; // the time completed, nothing else (Andrew's simplification)
    if (s.noteLines.length) { const ni = document.createElement('span'); ni.className = 'cvNoteIco'; ni.innerHTML = ICONS.note; top.insertBefore(ni, top.querySelector('.cvTm')); }
    let camIco = /** @type {AppElement|null} */ (null);
    if (s.photos.length) { camIco = document.createElement('span'); camIco.className = 'cvCamIco'; camIco.innerHTML = PHOTO_CAM_SVG; top.insertBefore(camIco, top.querySelector('.cvTm')); }
    rowEl.appendChild(top);
    const det = document.createElement('div'); det.className = 'cvDet'; det.style.display = 'none';
    // the opened street shows its note and photos only; a delete refreshes THIS row in place
    const fillDet = () => {
      revokeTileUrls(det);
      det.innerHTML = '';
      s.noteLines.forEach(L => { const p = document.createElement('div'); p.className = 'cvNt'; p.textContent = bareNoteLine(L); det.appendChild(p); });
      const now = photoRefs((h.notes || {})[s.name]);
      if (now.length) det.appendChild(buildArchivedPhotoGrid(h, s.name, now, fillDet));
      if (camIco) camIco.style.display = now.length ? '' : 'none';
      const pv = cv.querySelector('.cvPhotosV'); if (pv) pv.textContent = String(CLEAN.facts(h).photos);
    };
    fillDet();
    rowEl.appendChild(det);
    rowEl.onclick = () => { det.style.display = det.style.display === 'none' ? '' : 'none'; };
    cv.appendChild(rowEl);
  });
}
/** @param {AppElement} cv @param {HistoryEntry} h @param {CleanDetail} pd @returns {void} */
function renderCleanNotedOnlyRows(cv, h, pd) {
  if (pd.notedOnly.length) {
    const sec = document.createElement('div'); sec.className = 'cvSec'; sec.textContent = 'Notes on streets not cleaned'; cv.appendChild(sec);
    pd.notedOnly.forEach(s => {
      const rowEl = document.createElement('div'); rowEl.className = 'cvRow';
      const top = document.createElement('div'); top.className = 'cvTop';
      top.innerHTML = '<span class="dot ' + (s.primary ? 'dot-gold' : 'dot-rose') + '"></span><div class="cvNm"></div>'; // not-cleaned rows wear their group pending dot
      top.querySelector('.cvNm').textContent = dispName(s.name);
      rowEl.appendChild(top);
      s.noteLines.forEach(L => { const p = document.createElement('div'); p.className = 'cvNt'; p.textContent = bareNoteLine(L); rowEl.appendChild(p); });
      if (s.photos.length) { // a noted-only street's photos sit under its lines; a delete rebuilds this grid in place
        const holder = document.createElement('div');
        const fillGrid = () => { revokeTileUrls(holder); holder.innerHTML = ''; const now = photoRefs((h.notes || {})[s.name]); if (now.length) holder.appendChild(buildArchivedPhotoGrid(h, s.name, now, fillGrid));
          const pv = cv.querySelector('.cvPhotosV'); if (pv) pv.textContent = String(CLEAN.facts(h).photos); }; // a delete here moves the same total the cleaned rows refresh
        fillGrid();
        rowEl.appendChild(holder);
      }
      cv.appendChild(rowEl);
    });
  }
}
/** @param {HistoryEntry} h @returns {AppElement} */
function createCleanShareControl(h) {
  const b = document.createElement('button'); b.className = 'cvShare'; b.textContent = 'Share summary';
  b.onclick = () => { shareCleanPdf(h); };
  return b;
}
/** @returns {AppElement} */
function createCleanDeleteControl() {
  const del = document.createElement('button'); del.className = 'cvDel'; del.textContent = 'Delete this clean';
  del.onclick = ev => {
    const timestamp = ev?.timeStamp;
    if (!cleanDelArmed) {
      cleanDelArmed = true; del.classList.add('armed'); del.textContent = 'Tap again to confirm delete';
      cleanDelArmedAt = timestamp >= 0 && Number.isFinite(timestamp) ? timestamp : NaN;
      clearTimeout(cleanDelTimer);
      cleanDelTimer = setTimeout(() => { cleanDelArmed = false; cleanDelArmedAt = NaN; del.classList.remove('armed'); del.textContent = 'Delete this clean'; }, 5000);
      return;
    }
    if (!Number.isFinite(timestamp) || !(timestamp - cleanDelArmedAt >= CLEAN_DEL_MIN_ARM_MS)) return;
    clearTimeout(cleanDelTimer);
    if (!HIST.current()) { showBanner('Delete stopped', 'Reopen the route first'); return; }
    const gone = history[/** @type {number} */ (cleanIdx)]; // the entry's photo files leave with it, once the delete itself has landed
    const goneRefs = gone ? Object.keys(gone.notes || {}).flatMap(n => photoRefs((gone.notes || {})[n])) : [];
    HIST.deleteAt(/** @type {number} */ (cleanIdx));
    const okDel = HIST.save();
    backToCleans();
    if (!okDel) showBanner('Delete not saved', 'The clean may come back on reload');
    // the clean's files queue for the global ownership proof, which runs now: another route may still reference the same bytes
    else if (goneRefs.length) { goneRefs.forEach(r => { queuePhotoReclaim(/** @type {string} */ (r.id)); }); runPhotoReclaim(); }
    updateCount();
  };
  return del;
}
/** @returns {void} */
function backToCleans() {
  closeClean();
  histOpen = true;
  // the panel never closed, so the return never re-opens it: its detent and scroll are the reader's
  const panel = $('pacePanel');
  if (panel && !panel.classList.contains('open')) SHEETS.open(panel, null, true);
  const pad = $('pacePad'); if (pad) pad.scrollTop = pacePadScroll;
}
/** @returns {void} */
function closeClean() {
  cleanIdx = null;
  showPaceMain();
  renderPace();
}

// ===== RUN LIFECYCLE =====
// wakePending is the one in-flight request, shared by overlapping callers: two locks minted together orphaned the first
let wakeLock = /** @type {WakeLockSentinel|null} */ (null), wakePending = /** @type {Promise<void>|null} */ (null);
/** @returns {Promise<void>} */
async function syncWake() {
  // the want: a run with the awake toggle, or a live offline download. Recomputed after the request await
  const wantNow = () => document.visibilityState === 'visible' && ((!!runStart && settings.awake) || preloadRunning);
  try {
    if (wantNow() && !wakeLock && navigator.wakeLock) {
      if (!wakePending) {
        wakePending = (async () => {
          try {
            const lock = await navigator.wakeLock.request('screen');
            lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
            // still wanted: hold it - the sentinel is owned from here until its release
            if (wantNow()) wakeLock = lock;
            else { try { lock.release(); } catch (e) {} } // no longer wanted (toggle off / run finished / tab hidden during the request): release on arrival, wakeLock stays null
          } catch (e) { /* wake lock is best-effort */ }
          wakePending = null;
        })();
      }
      await wakePending; // every overlapping caller waits on the same one request - no second sentinel exists to leak
    }
    if (!wantNow() && wakeLock) { const w = wakeLock; wakeLock = null; w.release(); }
  } catch (e) { /* wake lock is best-effort */ }
}
document.addEventListener('visibilitychange', syncWake);
/** @returns {StorageOutcome} */
function noteSessionStart() { const s = Math.floor(runStart / 1000); if (trailSessions[trailSessions.length - 1] !== s) { trailSessions.push(s); if (saveSess().ok) return storeOk(); markDirty('sess'); return storeFail('sess', true); } return storeOk(); } // Beta 1.71 (audit B02): record the session boundary the moment the clean starts - a resumed run adds no new marker, because its Start already recorded one. Beta 1.73 (audit C04): the save result is RETURNED and a failure arms the PERSIST.flush retry - 1.71 dropped it, so a failed marker write was silent and a reload could join two cleans in the GPX export
// the board as it was at Start: Cancel restores it, erasing only what the run itself recorded
/** @type {Snap|null} */
let runSnap = null;
// the pre-Start board is persisted too (LS.snap): a reloaded Cancel restores it exactly, unlike the journal
/** @returns {StorageOutcome} */
function saveSnap() {
  if (!runSnap || !runStart) { markClean('snap'); return storeOk(); }
  const ok = lsSet(LS.snap, BOARD.serialiseSnap(runSnap, runStart)); // Arch-2: the snapshot string is the board module's one construction
  if (ok) markClean('snap'); else markDirty('snap'); return ok ? storeOk() : storeFail('snap', true);
}
const gpsGapRuns = /** @type {Map<string,number>} */ (new Map()); // runs whose GPS watch went silent mid-clean, by start key; buildSnap stamps the archive
// the run's transitions have ONE owner, RUN: each transition keeps its old order; the doorway functions keep their names
const RUN = {
  // the identity half: board captured, run stamped, counter opened; startClean keeps the saves around it
  /** @returns {void} */ begin() {
    gpsGapRuns.delete(LS.start);
    gpsRecReset(); // a new run inherits no unproven candidate from whatever the watch saw before it
    runSnap = BOARD.capture(); runStart = Date.now(); RUNDIST.begin();
  },
  // the teardown: run consumed or erased, snapshot deleted, counter ended, identity zeroed; each caller keeps its extras in position
  /** @returns {void} */ end() {
    gpsGapRuns.delete(LS.start);
    gpsRecReset(); // the finished or cancelled run's pending evidence dies with it
    lsDel(LS.snap); markClean('snap'); RUNDIST.end(); runSnap = null; runStart = 0;
  },
  // the switch reset: counter zeroes (record stays for switch-back), in-memory snapshot drops, persisted copy untouched
  /** @returns {void} */ switchReset() {
    gpsRecReset(); // pending GPS evidence belongs to the outgoing route's session: candidate, uncertainty and the recording filter all clear
    RUNDIST.reset();
    // the in-memory snapshot is the outgoing run's; the persisted copy stays untouched for a switch-back Cancel
    runSnap = null;
    histOpen = false; cleanIdx = null; cleanDelArmed = false; cleanDelArmedAt = NaN; if (cleanDelTimer) { clearTimeout(cleanDelTimer); cleanDelTimer = 0; }
    noteFor = null; $('noteModal').classList.add('hidden');
  },
};
// startClean carries the Start fence: the trail windows to the new run here, so pre-Start points are evicted at Start
// Start is a hard exit: the shown point is back on the true position before the first fix
/** @returns {void} */
function startClean() { snapReset();
  if (PERSIST.fenced() || activeInstanceStale()) { showBanner('Start stopped', 'Reopen the route before starting'); return; }
  RUN.begin(); const trailAtStart = trail.length; trail = trailWindow(trail, runStart); if (trail.length !== trailAtStart) markDirty('trail');
  saveSnap() /* write-safe: the writer arms its own retry flag on failure */; noteSessionStart(); const okStart = saveAllWarned(); startGps(true); updateCount(); syncWake();
  if (!okStart.ok) showBanner('This clean is not saving', 'Storage problem - keep a backup of your marks'); checkStale(); } // the clean still starts; the marker and snapshot saves ride silently
// Cancel start erases everything the run recorded and stores nothing: only Finish keeps history
/** @returns {void} */
function cancelStart() {
  if (PERSIST.fenced() || activeInstanceStale()) { showBanner('Cancel stopped', 'Reopen the route before cancelling'); return; }
  const wasRunGps = gpsFromRun;
  const startSec = runStart ? Math.floor(runStart / 1000) : 0;
  if (runStart) {
    trail = trail.filter(p => (p[2] || 0) < startSec);
    trailSessions = trailSessions.filter(s => s < startSec);
    if (runSnap) { BOARD.restore(runSnap); } // Arch-2: snapshot application is the board module's
    // the persisted snapshot restores the pre-Start board exactly (unmarks included); the stamp journal is only the fallback
    else {
      const persisted = parseJ(lsGet(LS.snap), null);
      // validated + normalized before a single field is applied - never the raw stored structures
      const validSnap = persisted ? validateSnap(persisted, runStart) : null;
      if (validSnap) { BOARD.restore(validSnap); }
      else {
        BOARD.revertRunMarks(runStart); // Arch-2: the journal fallback (unmark at/after Start, re-derive, drop coverage) is the board module's one operation
      }
    }
    // the teardown is the owner's (RUN.end): snapshot delete, flag clean, counter end, identity zero
    RUN.end();
    markDirty('trail'); markDirty('sess');
  }
  saveAllWarned() /* write-safe: the wrapper warns on failure itself */; PERSIST.flush(true);
  if (wasRunGps) stopGps();
  if (window.GLP) window.GLP.sync(); renderPanel(); renderStreets();
  updateCount(); syncWake();
}
$('startBtn').addEventListener('click', ev => { if (!tapGuard('startBtn', ev)) return; startClean(); });
// CLEAR: the header button beside Pace wipes every mark, time and coverage (the run is untouched); the tap asks first
/** @returns {boolean} */
function boardHasMarks() { return doneSet.size > 0 || STREETNAMES.some(n => pieces[n].some(nonZero)) || Object.keys(coveredIdx).length > 0; }
/** @returns {void} */
function clearAllMarks() {
  const any = boardHasMarks();
  if (!any) { return; }
  BOARD.zeroMarks(); // Arch-2: the board emptying is the module's in-place zero
  deselect(); const okClear = finishChange();
  if (!okClear.ok) showBanner('Clear not saved', 'Your marks may come back on reload');
}
$('clearBtn').addEventListener('click', ev => { if (!tapGuard('clearBtn', ev)) return; if (boardHasMarks()) askClearAll(); });
// the Clear ask: the shared confirmation, bound to its route; the wipe is clearAllMarks, unchanged
/** @returns {void} */
function askClearAll() {
  const forRoute = activeRoute ? activeRoute.id : null;
  showConfirm({ title: 'Clear all marks?',
    sub: 'Every mark, time and coverage on this route will be wiped. The run itself keeps going.',
    keep: 'Keep marks',
    danger: 'Clear all',
    onDanger: () => { if ((activeRoute ? activeRoute.id : null) === forRoute) clearAllMarks(); } });
}
// the dock's Cancel asks through the same confirmation: it once discarded in one tap, bypassing the question
$('cancelStartBtn').addEventListener('click', ev => { if (!tapGuard('cancelStartBtn', ev)) return; askCancelStart(); });
/** @returns {boolean} */
function willArchiveClean() {
  return doneSet.size >= 3 || (doneSet.size > 0 && STREETNAMES.every(n => doneSet.has(n)));
}
$('resetBtn').addEventListener('click', ev => {
  // the pop-up below is the only finish gate: the Undo is removed, so this button means only Finish

  if (!tapGuard('resetBtn', ev)) return;
  const nDone = doneSet.size, nNotes = Object.keys(notes).length;
  $('finMsg').textContent = (nDone || nNotes)
    ? (nDone +
      ' of ' +
      STREETNAMES.length +
      ' streets cleaned' +
      (nNotes ? ', notes on ' + nNotes + ' street' + (nNotes === 1 ? '' : 's') : '') +
      (willArchiveClean() ? '. The clean is saved to Previous cleans with its notes, and the board clears for the next clean.' :
        '. Careful: under 3 streets, so this will clear WITHOUT being saved.'))
    : 'Nothing is marked yet. Finishing just clears the board - nothing will be saved.';
  showSurface($('finModal'));
});
$('finNo').addEventListener('click', () => hideSurface($('finModal')));
$('finYes').addEventListener('click', ev => {
  if (!tapGuard('finYes', ev)) return;
  hideSurface($('finModal'));
  const finished = finishRun();
  if (finished && finished.gpsGap) showBanner('GPS gap in this clean', 'Part of this clean was not tracked', 'gps'); // after the finish fully completes: the save is never obstructed
  if (finished) openSummary(finished); // the summary speaks for the archived entry, never the cleared board
});
// ===== SUMMARY POP-UP ===== the finished clean's facts, counted from its stored entry
let sumEntry = /** @type {HistoryEntry|null} */ (null); // the entry the pop-up speaks for; Close clears the seat
/** @param {HistoryEntry} h @returns {void} */
function openSummary(h) {
  sumEntry = h;
  const f = CLEAN.facts(h);
  $('sumModal').querySelector('.sumRoute').textContent = activeRoute ? activeRoute.name : '';
  $('sumStats').innerHTML = cleanFactsCells(f);
  $('sumMeta').textContent = cleanMetaText(f);
  showSurface($('sumModal'));
}
$('sumClose').addEventListener('click', () => { sumEntry = null; hideSurface($('sumModal')); });
$('sumShare').addEventListener('click', () => { if (sumEntry) shareCleanPdf(sumEntry); });
// THE shared confirmation surface (#confirmPill): one reusable surface, buttons only; the backdrop is focus, never a tap target
let confirmDangerCb = /** @type {(() => void)|null} */ (null);
let confirmKeepCb = /** @type {(() => void)|null} */ (null); // an ask that holds state across the wait (the restore disclosure) hears the safe answer too
/** @param {{title: string, sub: string, keep: string, danger: string, onDanger: function(): void, onKeep?: function(): void}} o @returns {void} */
function showConfirm(o) {
  const p = $('confirmPill');
  p.querySelector('.cfTitle').textContent = o.title;
  p.querySelector('.cfSub').textContent = o.sub;
  $('cfKeep').textContent = o.keep; $('cfDanger').textContent = o.danger;
  confirmDangerCb = o.onDanger || null;
  confirmKeepCb = o.onKeep || null;
  $('confirmBackdrop').classList.add('on'); showSurface(p);
}
/** @returns {void} */
function hideConfirm() { $('confirmBackdrop').classList.remove('on'); hideSurface($('confirmPill')); confirmDangerCb = null; const k = confirmKeepCb; confirmKeepCb = null; if (k) k(); }
$('cfKeep').addEventListener('click', hideConfirm);
$('cfDanger').addEventListener('click', () => { const f = confirmDangerCb; confirmKeepCb = null; hideConfirm(); if (f) f(); });
/** @returns {void} */ function askCancelStart() { const forRoute = activeRoute ? activeRoute.id : null; const forRun = runStart; showConfirm({ title: 'Cancel this run?', sub: 'All progress will be lost.', keep: 'Keep going', danger: 'Yes, cancel', onDanger: () => { if (runStart === forRun && (activeRoute ? activeRoute.id : null) === forRoute) { cancelStart(); closeSheets(); } } }); } // Beta 1.255: THE cancel-start ask - every entry point (the Pace sheet's button, the dock's button) routes through this one function, so the confirmation and its route+run binding can never cover one door and miss the other (gate round 3, Codex P2: the dock's #cancelStartBtn still discarded in one tap)
/** @param {number} sinceMs @param {number[]} [boundaries] @returns {number} */
function trailKm(sinceMs, boundaries) {
  // timestamps are whole seconds: compare at the same precision, or a mid-second start discards the first segment
  const sinceSec = Math.floor(sinceMs / 1000);
  let d = 0;
  // the break rule (gap > 300 s, jump > 1000 m) lives in trailSegments now
  for (const seg of trailSegments(trail, boundaries)) for (let i = 1; i < seg.length; i++) {
    if (seg[i][2] < sinceSec || seg[i - 1][2] < sinceSec) continue; // a segment counts only when BOTH endpoints belong to the run
    d += distM(seg[i - 1], seg[i]);
  }
  return d / 1000;
}
// ===== RUN DISTANCE COUNTER ===== accumulates at record time; every recovery candidate is a lower bound, so max() never overstates
const RUNDIST = {
  cur: /** @type {RunDistRec} */ ({ run: 0, m: 0, end: null }),
  wrote: /** @type {RunDistRec} */ ({ run: 0, m: 0, end: null }),
  mirrorWrote: '',
  // a fresh counter record, banked forced (an instant reload resumes this run); mirrorWrote is deliberately not reset
  /** @returns {void} */ begin() {
    this.cur = { run: runStart, m: 0, end: null }; this.wrote = { run: 0, m: 0, end: null }; this.bank(true);
  },
  // the counter half per fix: adopt, anchor, accumulate, bank (the trail append and eviction stay in acceptFix)
  /** @param {number[]} newPt @returns {void} */ record(newPt) {
    // first fix of an unmet run (a mid-run reload): adopt the record or re-derive from the trail
    if (this.cur.run !== runStart) this.adopt();
    const runSec = Math.floor(runStart / 1000);
    // the anchor is the endpoint when newer than the trail's tail (crash case); it never enters the trail
    const prevPt = (this.cur.end && (!trail.length || this.cur.end[2] > trail[trail.length - 1][2])) ? this.cur.end : (trail.length ? trail[trail.length - 1] : null);
    const boundary = trailSessions[trailSessions.length - 1];
    if (prevPt && !(boundary > prevPt[2] && boundary <= newPt[2]) && prevPt[2] >= runSec &&
      newPt[2] - prevPt[2] <= 300) { const seg = distM(prevPt, newPt); if (seg <= 1000) this.cur.m += seg; } // trailKm's pair rule, at record time
    // the endpoint rides the record: adoption restores it as anchor, never a trail point, so crashes cannot re-measure
    this.cur.end = newPt;
    this.bank(false);
  },
  // the counter's metres for the live run (adopting first), else null - the caller falls back to trailKm
  /** @returns {number|null} */ distance() {
    if (runStart && this.cur.run !== runStart) this.adopt();
    return (runStart && this.cur.run === runStart) ? this.cur.m : null;
  },
  /** @param {boolean} [force] @returns {void} */ bank(force) {
    // never bank an un-adopted counter: a post-reload flush could write its zero record over the banked one
    if (runStart && this.cur.run !== runStart) this.adopt();
    // no throttle, only change gates: acceptFix banks after every fix, current to the last fix
    if (!force && this.wrote.run === this.cur.run && this.wrote.m === this.cur.m && this.wrote.end === this.cur.end) return;
    if (lsSet(LS.rundist, JSON.stringify(this.cur))) this.wrote = { run: this.cur.run, m: this.cur.m, end: this.cur.end };
  },
  // the second copy (LS.rundist2) writes only from the flush path, so the two copies fail independently
  /** @returns {void} */ flushMirror() {
    if (!runStart) return;
    if (this.cur.run !== runStart) this.adopt();
    const s = JSON.stringify(this.cur);
    if (s === this.mirrorWrote) return;
    if (lsSet(LS.rundist2, s)) this.mirrorWrote = s;
  },
  /** @returns {void} */ adopt() {
    if (!runStart) { this.cur = { run: 0, m: 0, end: null }; return; }
    // adoption (primary, mirror, derivation) is judged by value: every candidate lower-bounds the truth, the largest wins
    let best = -1, bestEnd = null;
    for (const key of [LS.rundist, LS.rundist2]) { let raw = null; try { raw = JSON.parse(lsGet(key) || 'null'); } catch (e) { raw = null; } if (raw && raw.run === runStart && typeof raw.m === 'number' && isFinite(raw.m) && raw.m >= 0) { const rawEnd = (Array.isArray(raw.end) && raw.end.length === 3 && Number.isFinite(raw.end[0]) && Number.isFinite(raw.end[1]) && Number.isFinite(raw.end[2]) && raw.end[2] >= Math.floor(runStart / 1000)) ? raw.end : null; if (raw.m > best || (raw.m === best && rawEnd && (!bestEnd || rawEnd[2] > bestEnd[2]))) { best = raw.m; bestEnd = rawEnd; } } } // Beta 1.193 (gate round 3, Codex P2): on a totals TIE the NEWER endpoint wins - a failed primary write beside a landed mirror leaves equal totals carrying different endpoints (rejected jumps advance the endpoint without adding distance), and anchoring on the older one would re-measure the span the newer already covers. bestEnd only ever comes from a record whose total IS the winning one (or its tie) - a lower record's endpoint sits behind the winner's true position and must not anchor.
    // the anchor is the newer of the endpoint and the trail's tail; it never becomes a trail point
    this.cur = { run: runStart, m: Math.max(best, trailKm(runStart, trailSessions) * 1000), end: (bestEnd && (!trail.length || bestEnd[2] > trail[trail.length - 1][2])) ? bestEnd : (trail.length ? trail[trail.length - 1] : bestEnd) };
  },
  // the state-only zero: the record stays in the slot and is re-adopted if he switches back mid-run
  /** @returns {void} */ reset() {
    this.cur = { run: 0, m: 0, end: null }; this.wrote = { run: 0, m: 0, end: null }; this.mirrorWrote = '';
  },
  // the teardown: the counter is consumed or discarded; its state zeroes, both copies go with the run
  /** @returns {void} */ end() {
    this.reset(); lsDel(LS.rundist); lsDel(LS.rundist2);
  },
};
// the published doorway: PERSIST.flush's step table resolves these two by name through lateFn; the work is RUNDIST's
/** @param {boolean} [force] @returns {void} */ function persistRunDist(force) { RUNDIST.bank(force); }
/** @returns {void} */ function bankRunDistMirror() { RUNDIST.flushMirror(); }
// a fingerprint of the geometry as cleaned (names + side-metres, FNV-1a): later edits are detectable against it
/** @returns {string} */
function geoFingerprint() {
  let fp = 2166136261 >>> 0; const str = STREETNAMES.map(n => n + ':' + (STRETCH[n] ? STRETCH[n].total.toFixed(1) : '0')).join('|');
  for (let i = 0; i < str.length; i++) { fp ^= str.charCodeAt(i); fp = Math.imul(fp, 16777619) >>> 0; }
  return ('0000000' + fp.toString(16)).slice(-8);
}
// archive shape: items a street->time map; km the counter's total (trailKm fallback); no GPS path is baked
/** @returns {ArchiveSnap|null} */
function buildSnap() {
  if (!doneSet.size && !Object.keys(notes).length) return null;
  const ts = doneTsSorted();
  // a stamp-less run still started: fall back to its start, or the archive loses startedAt
  const startMs = (runStart && ts.length && runStart <= ts[0]) ? runStart : (ts.length ? ts[0] : (runStart || null));
  // the counter is the distance source: RUNDIST.distance adopts before reading, null for an unseen run
  const rdM = RUNDIST.distance();
  const snap = /** @type {ArchiveSnap} */ ({ at: new Date().toISOString(),
    items: {},
    via: { ...doneVia },
    notes: JSON.parse(JSON.stringify(notes)),
    sides: BOARD.sidesCopy(),
    km: startMs ? +(((rdM != null) ? rdM / 1000 : trailKm(startMs, trailSessions))).toFixed(1) : 0,
    startedAt: startMs ? new Date(startMs).toISOString() : null });
  doneSet.forEach(n => { snap.items[n] = doneTimes[n] || null; });
  // the run's figures bake into the entry (cleanWorkM prefers them): workM sums stamps inside [Start, Finish] only

  if (startMs) { let wm = 0; const endMs = Date.parse(snap.at); const winStart = runStart || startMs; for (const n of Object.keys(snap.sides.p)) { const pv = snap.sides.p[n] || [], T = snap.sides.t[n] || []; const parts = STRETCH[n] ? STRETCH[n].parts : []; parts.forEach((part, i) => { const L = segLenM(part); const st = T[i] || [null, null]; if ((pv[i] & 1) && st[0]) { const ts = Date.parse(st[0]); if (ts >= winStart && ts <= endMs) wm += L; } if ((pv[i] & 2) && st[1]) { const ts = Date.parse(st[1]); if (ts >= winStart && ts <= endMs) wm += L; } }); } snap.workM = Math.round(wm); }
  snap.totalWorkM = Math.round(totalWorkM());
  snap.geoFP = geoFingerprint();
  if (gpsGapRuns.get(LS.start) === runStart) snap.gpsGap = true;
  // no path bake: the trail's only job is the counter's fallback, so the archive keeps the km alone

  return snap;
}
/** @returns {ArchiveSnap|null|undefined} */
function finishRun() {
  if (PERSIST.fenced() || activeInstanceStale() || !HIST.current()) { showBanner('Finish stopped', 'Reopen the route before finishing'); return; }
  if (slotRevisionMoved()) { const pre = saveAll(); // a moved revision resolves BEFORE the transaction: the trailing save would read its cleared sides as a foreign change
    if (!pre.ok) { showBanner('Finish stopped', 'Changed in another tab. Reopen the route'); return; } }
  northUp();
  const snap = buildSnap();
  // the archive carries the run's identity (interrupted finishes reconcile at boot); a no-run finish stamps the marker's finishAt
  const finishAt = Date.now(); if (snap) snap.runId = runStart || finishAt;
  // under 3 streets clears unsaved, unless the clean is full: a short route's complete clean is real
  const archiving = !!snap && willArchiveClean();

  // the finish is a TRANSACTION: both gated writes land before any state changes; gate 2 failing rolls gate 1 back
  let newHist = null;
  // the incoming archive JOINS the history - nothing is evicted, at any size
  if (archiving) newHist = HIST.appended(snap);
  const cleared = BOARD.clearedSides(); // Arch-2: the zeroed sides a committed finish writes are built by the board module
  const prevSidesRaw = lsGet(LS.sides); // kept so the start step's rollback can restore this write exactly (including its absence)
  // the finish transaction on the ONE coordinator: archive, cleared authority, start-key delete; verified writes, verified rollback in reverse
  const fSteps = [];
  // the cleanup obligation is the transaction's first step, so every prefix carries it; the post-commit saveAll discharges it
  fSteps.push({ name: 'finclean', write: () => txSet(LS.finclean, JSON.stringify({ run: runStart || 0, at: finishAt })), undo: () => txDel(LS.finclean) });
  // the archive write and its rollback write the merge (HIST.serialise), never the bare view
  const archived = archiving ? HIST.serialise(/** @type {HistoryEntry[]} */ (newHist)) : null;
  const priorArchive = HIST.stored;
  if (archived !== null) fSteps.push({ name: 'archive', write: () => txSet(LS.hist, archived),
    undo: () => priorArchive === null ? txDel(LS.hist) : txSet(LS.hist, priorArchive) });
  fSteps.push({ name: 'sides', write: () => txSet(LS.sides, JSON.stringify(cleared)), undo: () => prevSidesRaw === null ? txDel(LS.sides) : txSet(LS.sides, prevSidesRaw) });
  if (runStart) fSteps.push({ name: 'start', write: () => txDel(LS.start), undo: () => txSet(LS.start, String(runStart)) });
  const fTx = runTx(fSteps);
  if (fTx.outcome !== 'committed') {
    if (fTx.outcome === 'degraded') { showBanner('Finish stopped', fTx.failedStep === 'sides' && archiving ?
      'Undoing the finish did not work - export a backup now' : 'The undo could not be checked - export a backup now'); return; } // degraded is judged first: an unverified rollback is not "clean intact"
    if (fTx.failedStep === 'archive') { showBanner('Finish stopped', 'Storage is full - your clean is intact'); return; }
    showBanner('Finish stopped', 'Your clean is intact'); return;
  }
  // the teardown is the owner's (RUN.end): the counter bakes into the archive; copies and trail window go too
  RUN.end(); trail = []; markDirty('trail');
  if (archiving) { HIST.stored = archived; HIST.pending = false; }
  if (archiving) HIST.replaceView(/** @type {HistoryEntry[]} */ (newHist));
  BOARD.zeroMarks(); notes = {}; notesAside = {}; // Arch-2: the board half of this reset is the module's in-place zero (the run identity zeroed with RUN.end above)
  // no line to force-draw any more; the window itself was cleared with the counter records above
  stopGps(); deselect();
  // the sides write already landed; this pass carries the metadata - its details retry silently on the next save
  saveAll() /* write-safe: its details retry on the next save through the primary flag */;
  finishChange();
  // only on the committed path: failures leave the run intact; the chime and vibration play here
  onFinishFeedback();
  return archiving ? snap : null;
}
/** @returns {void} */
function performReset() { finishRun(); } // production's name for the finish action (the test battery calls it directly)
// the stale-clean ask (run over 12 hours) lives on the pill; the danger seat runs Finish's click
/** @returns {void} */
function checkStale() {
  if (!(runStart && (Date.now() - runStart > 12 * 3600000))) return;
  const forRun = runStart;
  showConfirm({ title: 'Finish this clean?', sub: 'It started ' + fmtClock(new Date(runStart)) + ', over 12 hours ago.', keep: 'Keep going', danger: 'Finish it', onDanger: () => { if (runStart === forRun) $('resetBtn').click(); } });
}

// ===== NOTES (production model: notes[street] = [{k:'note', at, text} | {k: flag kind, at}]) =====
const FLAGS = /** @type {Record<string,string>} */ ({ car: 'Car blocking', hazard: 'Hazard', missed: 'Missed spot', salt: 'Needs salt' });
/** @param {NoteEntry} f @returns {boolean} */ function isNoteEntry(f) { return f.k === 'note'; }
/** @param {string} n @returns {NoteEntry|undefined} */
function noteEntry(n) { return (Array.isArray(notes[n]) ? notes[n] : []).find(isNoteEntry); }
/** @param {string} n @returns {string} */
function noteTextOf(n) { const e = noteEntry(n); return e && typeof e.text === 'string' ? e.text : ''; }
/** @param {string} n @returns {string|null} */
function persistedNoteText(n) { // the street's text as the slot actually holds it: null when the slot cannot be read or parsed
  if (!activeRoute) return noteTextOf(n);
  const v = parseJ(lsGet(routeKeys(/** @type {string} */ (activeRoute.id)).notes), null);
  if (!v || typeof v !== 'object') return null;
  const e = (Array.isArray(v[n]) ? v[n] : []).find(isNoteEntry);
  return e && typeof e.text === 'string' ? e.text : '';
}
/** @param {string} n @param {string} txt @returns {StorageOutcome} */
function setNoteText(n, txt) {
  const t = (txt || '').trim();
  if (t === noteTextOf(n) && t === persistedNoteText(n) && !writePending('primary')) return storeOk(); // no change is no commit, only when the persisted note agrees and no earlier commit is still incomplete
  const arr = Array.isArray(notes[n]) ? notes[n].slice() : [];
  const i = arr.findIndex(isNoteEntry);
  if (!t) { if (i >= 0) arr.splice(i, 1); }
  else if (i >= 0) { arr[i] = Object.assign({}, arr[i], { text: t, at: new Date().toISOString() }); }
  else arr.push({ k: 'note', at: new Date().toISOString(), text: t });
  if (arr.length) notes[n] = arr; else delete notes[n];
  const r = saveAllWarned(); // callers announce from the result - the storage-outcome object
  // a fenced session's refused edit is quarantined as a recoverable draft, cleared only by explicit Discard
  if (!r.ok && activeRoute && activeInstanceStale() && t) stashStaleNoteDraft(/** @type {string} */ (activeRoute.id), n, t);
  return r;
}
/** @param {string} n @param {AppElement} ta @returns {AppElement|null} */
function buildDraftRecovery(n, ta) { // the draft's one seat in the editor: shown, never seated
  if (!activeRoute) return null;
  const d = peekStaleNoteDraft(/** @type {string} */ (activeRoute.id), n);
  if (!d) return null;
  if (d.text === persistedNoteText(n)) { clearStaleNoteDraft(/** @type {string} */ (activeRoute.id), n); return null; } // a draft that matches the PERSISTED note carries nothing: it retires itself - memory alone never retires it
  const row = document.createElement('div'); row.className = 'draftRec';
  const lbl = document.createElement('div'); lbl.className = 'draftRecTxt'; lbl.textContent = 'Unsaved draft from an earlier session: ' + d.text; row.appendChild(lbl);
  const use = document.createElement('button'); use.className = 'draftRecUse'; use.textContent = 'Use draft';
  use.addEventListener('click', () => { ta.value = d.text; ta.dispatchEvent(new Event('input', { bubbles: true })); }); // filling the box is the act: the normal autosave then commits it like any typed edit
  const drop = document.createElement('button'); drop.className = 'draftRecDrop'; drop.textContent = 'Discard';
  drop.addEventListener('click', () => { if (activeRoute) clearStaleNoteDraft(/** @type {string} */ (activeRoute.id), n); row.remove(); });
  row.appendChild(use); row.appendChild(drop);
  return row;
}
/** @param {any} f @returns {string} */
function entryLine(f) { return f.k === 'note' ? ('📝 ' + (f.text || '')) : ((FLAGS[f.k] || f.k) + (f.at ? ' ' + fmtClock(new Date(f.at)) : '')); } // one text shape for an entry, shared by the detail lines and the exported log
/** @param {any} entries @returns {any[]} */
function textOf(entries) { return (Array.isArray(entries) ? entries : []).filter(f => f.k !== 'photo'); } // the entries a text view may show: photo refs are never among them
/** @param {string} n @returns {string} */
function flagText(n) { return textOf(notes[n]).map(entryLine).join('; '); } // photo refs stay out of the text log: it carries words, not pictures
let noteFor = /** @type {string|null} */ (null);
/** @param {string} name @returns {void} */
function openNote(name) { noteFor = name; $('noteTitle').textContent = dispName(name);
  $('noteText').value = noteTextOf(name); // the editor opens on the saved note; the draft is offered below
  const old = $('noteModal').querySelector('.phSec'); if (old) old.remove(); // the section rebuilds per open, for this street
  const oldRec = $('noteModal').querySelector('.draftRec'); if (oldRec) oldRec.remove();
  const card = $('noteModal').querySelector('.card');
  if (card) { card.insertBefore(buildPhotoSection(name), card.querySelector('.row'));
    const rec = buildDraftRecovery(name, $('noteText')); if (rec) card.insertBefore(rec, card.querySelector('.row')); }
  showSurface($('noteModal')); }
$('noteNo').addEventListener('click', () => hideSurface($('noteModal')));
$('noteYes').addEventListener('click', () => {
  if (!noteFor) return;
  const okNote = setNoteText(noteFor, $('noteText').value);
  hideSurface($('noteModal')); renderStreets(); if (!okNote.ok) showBanner('Note not saved');
});

// ===== PHOTOS ===== refs ride the notes list; files live in the photo store (create-packs)
/** @param {any[]} entries @returns {NoteEntry[]} */
function photoRefs(entries) { return (Array.isArray(entries) ? entries : []).filter(f => f && f.k === 'photo' && typeof f.id === 'string'); }
/** @param {any[]} entries @param {string} id @returns {any[]} */
function withoutPhoto(entries, id) { return entries.filter(f => !(f && f.k === 'photo' && f.id === id)); } // one removal shape for both seats' deletes
/** @returns {Set<string>} */
function allPhotoIds() { // every photo id referenced live or archived: a file is reclaimable when this set no longer names it
  const used = new Set();
  for (const src of [notes, notesAside]) for (const n of Object.keys(src)) for (const f of photoRefs(src[n])) used.add(f.id);
  for (const h of history) if (h && h.notes) for (const n of Object.keys(h.notes)) for (const f of photoRefs(h.notes[n])) used.add(f.id);
  return used;
}
const PHOTO_ORPHANS_KEY = 'snowroute.v2.photoorphans'; // ids awaiting a global ownership proof, never an edit-path guess
const PHOTO_OPS_KEY = 'snowroute.v2.photoops'; // photo deletions in flight: the durable record a restart reconciles before any cleanup runs
const RESTORE_LEASE_PREFIX = 'snowroute.v2.lease.'; // one key per in-flight photo writer (restores, attachments, the demo seed): takes never collide across tabs
/** @returns {string} */
const PHOTO_LEASE_EPOCH_KEY = 'snowroute.v2.leaseepoch'; // bumped on every lease take and release: a commit that begins and ends inside a reclaim proof still moves it
/** @returns {void} */
function bumpPhotoLeaseEpoch() { const n = +(lsGet(PHOTO_LEASE_EPOCH_KEY) || 0); if (!lsSet(PHOTO_LEASE_EPOCH_KEY, String(n + 1))) { /* a failed bump leaves the count standing: the lease checks still guard */ } }
function takePhotoLease() { bumpPhotoLeaseEpoch(); const tok = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  return lsSet(RESTORE_LEASE_PREFIX + tok, String(Date.now())) ? tok : ''; } // no landed lease, no token: the caller must not stage unprotected
/** @param {string} tok @returns {void} */
function renewPhotoLease(tok) { if (!tok) return;
  if (!lsSet(RESTORE_LEASE_PREFIX + tok, String(Date.now()))) { /* a failed renewal leaves the original timestamp standing: expiry still bounds it */ } }
/** @param {string} tok @returns {void} */
function releasePhotoLease(tok) { if (tok) { bumpPhotoLeaseEpoch(); lsDel(RESTORE_LEASE_PREFIX + tok); } }
/** @returns {string[]} */
function photoOrphanQueue() { const v = parseJ(lsGet(PHOTO_ORPHANS_KEY), []); return Array.isArray(v) ? v.filter(isStrVal) : []; }
/** @param {string} id @returns {void} */ function queuePhotoReclaim(id) { // the edit path only queues; the scan decides
  const q = photoOrphanQueue(); if (!q.includes(id)) { q.push(id); lsSet(PHOTO_ORPHANS_KEY, JSON.stringify(q)) /* write-safe: a lost entry only delays a reclaim the boot sweep re-derives from the store itself */; }
}
/** @returns {any[]} */
function photoOps() { const v = parseJ(lsGet(PHOTO_OPS_KEY), []); return Array.isArray(v) ? v.filter(o => o && typeof o === 'object' && typeof o.photo === 'string') : []; }
/** @param {any[]} ops @returns {boolean} */ function savePhotoOps(ops) { return ops.length ? lsSet(PHOTO_OPS_KEY, JSON.stringify(ops)) : lsDel(PHOTO_OPS_KEY); }
/** @param {any} op @returns {boolean} */
function photoOpBegin(op) { const ops = photoOps(); ops.push(op); return savePhotoOps(ops); } // the record lands before the operation may begin
/** @param {any} op @returns {void} */ function photoOpEnd(op) {
  savePhotoOps(photoOps().filter(o => !(o.photo === op.photo && o.at === op.at))) /* write-safe: a surviving record is reconciled by the next recovery pass */; }
/** @param {string} routeId @param {any} raw @param {any} op @returns {boolean|null} */
function photoOpRefPersisted(routeId, raw, op) { // does the persisted record still reference the photo?
  if (raw === null) return false; // no persisted record: the reference is gone with it
  let v; try { v = JSON.parse(raw); } catch (e) { return null; } // unreadable: the outcome is uncertain, the image stays
  /** @param {any} notesObj @returns {boolean} */ const scan = (notesObj) => {
    if (!notesObj || typeof notesObj !== 'object') return false; const arr = notesObj[op.street];
    return Array.isArray(arr) && arr.some(f => f && f.k === 'photo' && f.id === op.photo); };
  if (op.kind === 'live') return scan(v);
  if (Array.isArray(v)) { const h = v.find(x => x && (op.runId != null ? x.runId === op.runId : x.at === op.at2)); return h ? scan(h.notes) : false; }
  return null;
}
/** @returns {Promise<void>} */ async function recoverPhotoOps() { // startup reconciliation, before any cleanup
  const ops = photoOps(); if (!ops.length) return;
  const keep = [];
  for (const op of ops) {
    if (!op.route || typeof op.route !== 'string') continue; // a record too broken to locate its route is spent: its file is judged by global ownership alone
    const rk = routeKeys(op.route);
    const persisted = photoOpRefPersisted(op.route, rawRead(op.kind === 'live' ? rk.notes : rk.hist), op);
    if (persisted === null) { keep.push(op); continue; } // uncertain: the op stays pending and the image stays with it
    if (!persisted) queuePhotoReclaim(op.photo); // the delete landed: the file's fate passes to the ownership scan
  }
  if (keep.length !== ops.length || true) savePhotoOps(keep) /* write-safe: re-running recovery is idempotent, so a lost write only repeats it */;
}
/** @returns {Promise<Set<string>|null>} */ async function photoOwnersScan() { // every reference on the phone, or null when any read fails
  if (!upStoreComplete) return null; // a failed boot store read leaves store-only routes unlisted: their slots are unscanned, so nothing is provable
  const owners = new Set();
  /** @param {any} notesObj @returns {void} */
  const scanNotes = (notesObj) => { if (notesObj && typeof notesObj === 'object') for (const n of Object.keys(notesObj)) for (const f of photoRefs(notesObj[n])) owners.add(f.id); };
  /** @param {any} raw @param {boolean} isHist @returns {boolean} */ const scanRaw = (raw, isHist) => {
    if (raw === null) return true;
    if (raw === RAW_READ_FAILED) return false;
    let v; try { v = JSON.parse(raw); } catch (e) { return false; } // a corrupt record defers cleanup: its references cannot be disproven
    if (isHist) { if (!Array.isArray(v)) return false; for (const h of v) if (h) scanNotes(h.notes); }
    else scanNotes(v);
    return true;
  };
  const packIds = new Set(); for (const p of ROUTE_PACKS) packIds.add(p.id);
  for (const id of Object.keys(userPackCache)) packIds.add(id); // a definition that fails to register still owns its slots: its references are scanned, never assumed away
  for (const id of packIds) { const rk = routeKeys(id); if (!scanRaw(rawRead(rk.notes), false) || !scanRaw(rawRead(rk.hist), true)) return null; }
  if (lsGet(routeKeys('5w').mig) === null) { // the legacy slot owns its references until 5W's STATE migration lands (its own marker)
    if (!scanRaw(rawRead(LEGACY_KEYS.notes), false) || !scanRaw(rawRead(LEGACY_KEYS.hist), true)) return null; }
  for (const f of allPhotoIds()) owners.add(f);
  for (const op of photoOps()) owners.add(op.photo); // a pending operation's image is owned until the operation resolves
  return owners;
}
let photoReclaimTask = /** @type {Promise<void>|null} */ (null), photoReclaimOwed = false, photoReclaimOwedSweep = false;
/** @param {boolean} [sweep] @returns {Promise<void>} */ function runPhotoReclaim(sweep) { // calls chain: a delete's scan is never skipped
  if (photoReclaimTask) { photoReclaimOwed = true; photoReclaimOwedSweep = photoReclaimOwedSweep || !!sweep; return photoReclaimTask; }
  let task = /** @type {Promise<void>|null} */ (null);
  task = (async () => { let s = !!sweep;
    try { for (;;) { photoReclaimOwed = false; photoReclaimOwedSweep = false; await photoReclaimPass(s); if (!photoReclaimOwed) break; s = photoReclaimOwedSweep; } }
    finally { if (photoReclaimTask === task) photoReclaimTask = null; } })();
  photoReclaimTask = task;
  return task;
}
/** @param {boolean} [sweep] @returns {Promise<void>} */ async function photoReclaimPass(sweep) { // eligibility is re-proven at execution time
  if (PERSIST.fenced() || restoreInFlight) return;
  {
    await recoverPhotoOps(); // pending operations resolve before any file is judged
    if (sweep) { await refreshPickerFromStore(true); if (!upStoreComplete) return; } // the sweep also rebuilds the picker: stored routes join the scan; in-memory ones stand
    const stored0 = await upGetAll(); const legacy0 = readUserPacks(); // membership is proven from the stores themselves, in the raw form the revalidation re-reads
    if (!stored0 || !legacy0) { upStoreComplete = false; return; }
    upStoreComplete = true; userPackCache = { ...stored0, ...legacy0 }; // the freshest read owns the cache in both modes: a route restored since the picker refresh is scanned too
    let invCanon = upCanon({ ...stored0, ...legacy0 });
    const leaseLive = () => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i);
      if (k && k.startsWith(RESTORE_LEASE_PREFIX)) { const at = +(localStorage.getItem(k) || 0); if (at && Date.now() - at < 120000) return true; } } return false; };
    if (leaseLive()) return; // a restore in another tab is staging photos whose references have not landed: nothing is reclaimed under its lease
    const epoch0 = lsGet(PHOTO_LEASE_EPOCH_KEY);
    const epochMoved = () => lsGet(PHOTO_LEASE_EPOCH_KEY) !== epoch0; // a lease taken AND released since the proof began means a reference may have committed unseen
    /** @type {Map<string,Blob>|null} */ let all = null;
    if (sweep) { all = await phGetAll(); if (!all) return; } // the inventory is taken FIRST: a file attached after it is never targeted this round
    /** @type {Set<string>[]|null} */ let proven = null;
    for (let attempt = 0; attempt < 3 && !proven; attempt++) { // a changed inventory restarts the proof once membership includes it; only a moving inventory defers
      const owners = await photoOwnersScan();
      if (!owners) return; // an incomplete scan defers everything: nothing is deleted on partial evidence
      const owners2 = await photoOwnersScan(); // ownership is proven twice, back to back: a reference persisted between the scans keeps its file
      if (!owners2) return;
      if (leaseLive() || epochMoved()) return; // a restore that began during the scans holds the same lease: the judgement restarts next run
      const storedNow = await upGetAll(); const legacyNow = readUserPacks(); // the definition inventory is re-proven after the awaits: a route committed meanwhile restarts the proof
      if (!storedNow || !legacyNow) return;
      const nowCanon = upCanon({ ...storedNow, ...legacyNow });
      if (nowCanon !== invCanon) { invCanon = nowCanon; userPackCache = { ...storedNow, ...legacyNow }; continue; }
      const owners3 = await photoOwnersScan(); // ownership is re-proven after the inventory read too: a reference committed during it keeps its file
      if (!owners3) return;
      if (leaseLive() || epochMoved()) return;
      proven = [owners, owners2, owners3];
    }
    if (!proven) return;
    const targets = new Set(photoOrphanQueue());
    if (all) for (const id of all.keys()) targets.add(id); // the boot sweep judges every stored file, not just the queued ones
    const issued = /** @type {string[]} */ ([]);
    const pending = /** @type {Promise<boolean>[]} */ ([]);
    const deleteClear = () => !leaseLive() && !epochMoved(); // each deletion re-judges this inside its own database wait, not only here
    for (const id of targets) { if (leaseLive() || epochMoved()) break; // a lease landing mid-loop stops the remaining deletions: files already gone were judged before it existed
      if (!proven[0].has(id) && !proven[1].has(id) && !proven[2].has(id)) { issued.push(id); pending.push(phDelGuarded(id, deleteClear)); } } // issued together, awaited together: a later read never judges a half-reclaimed store
    const results = await Promise.all(pending);
    const done = issued.filter((id, i) => results[i]);
    if (done.length) { const left = photoOrphanQueue().filter(id => !done.includes(id));
      if (left.length) { if (!lsSet(PHOTO_ORPHANS_KEY, JSON.stringify(left))) { /* the unpruned queue is re-judged next run */ } } else lsDel(PHOTO_ORPHANS_KEY); }
  }
}
/** @param {string} n @returns {NoteEntry[]} */
function streetPhotos(n) { return photoRefs(notes[n]); }
let phSeq = 0;
/** @returns {string} */
function newPhotoId() { phSeq++; return 'ph-' + Date.now().toString(36) + '-' + phSeq.toString(36) + '-' + Math.random().toString(36).slice(2, 8); } // a random tail: the counter alone is per-tab, so two tabs can mint alike
/** @returns {number[]|null} */
function photoFix() { return (lastGood && Array.isArray(lastGood.ll)) ? [lastGood.ll[0], lastGood.ll[1]] : null; } // the watch's last good fix at the capture moment, or the explicit no-fix marker
const PHOTO_MAX_EDGE = 1600; // the stored photo's long edge: proof-sized, a few hundred KB, never the raw 5-10 MB
/** @param {Blob} file @returns {Promise<{src: any, w: number, h: number}|null>} */
async function decodePhoto(file) { // the picked image as a drawable at its natural size, platform-decoded (EXIF orientation applied)
  if (typeof createImageBitmap === 'function') { try { const b = await createImageBitmap(file); return { src: b, w: b.width, h: b.height }; } catch (e) {} }
  const url = URL.createObjectURL(file);
  try { const img = new Image(); await new Promise((res, rej) => { img.onload = () => res(true); img.onerror = rej; img.src = url; }); return { src: img, w: img.naturalWidth, h: img.naturalHeight }; }
  catch (e) { return null; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}
/** @param {Blob} file @param {string} n @param {Date} when @returns {Promise<Blob|null>} */
async function stampPhoto(file, n, when) { // downscale, then burn the stamp into the pixels: street smaller above, date and time prominent
  const dec = await decodePhoto(file); if (!dec || !dec.w || !dec.h) return null;
  const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(dec.w, dec.h));
  const w = Math.max(1, Math.round(dec.w * scale)), h = Math.max(1, Math.round(dec.h * scale));
  const cv = /** @type {any} */ (document.createElement('canvas')); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); if (!cx) return null;
  cx.drawImage(dec.src, 0, 0, w, h); if (dec.src.close) dec.src.close();
  const big = Math.max(15, Math.round(w * 0.042)), small = Math.round(big * 0.72);
  cx.textAlign = 'right'; cx.shadowColor = 'rgba(60,25,0,.55)'; cx.shadowBlur = Math.max(2, Math.round(big * 0.12)); cx.shadowOffsetY = 1;
  cx.fillStyle = '#ffa245'; // the film-print amber the samples settled
  const x = w - Math.round(w * 0.035), yBase = h - Math.round(h * 0.035);
  cx.font = '700 ' + big + 'px ui-monospace, Menlo, monospace';
  cx.fillText(MON3[when.getMonth()] + ' ' + when.getDate() + ' ' + when.getFullYear() + ' · ' + fmtClock(when), x, yBase);
  cx.font = '700 ' + small + 'px ui-monospace, Menlo, monospace';
  cx.fillText(dispName(n), x, yBase - Math.round(big * 1.3));
  return new Promise(res => { try { cv.toBlob((/** @type {any} */ b) => res(b), 'image/jpeg', 0.85); } catch (e) { res(null); } });
}
/** @param {string} n @param {Blob} file @returns {Promise<boolean>} */
async function landPhoto(n, file) { // store first, ref second: a ref never points at a photo that did not land
  const homeNotes = notes, homeRun = runStart; // the capture's home: a route switch or a finish replaces both while the photo is prepared
  const when = new Date(), fix = photoFix(); // the fix is captured with the moment, before any await: a later fix belongs to a later place
  const blob = await stampPhoto(file, n, when);
  if (!blob) { showBanner('Photo not saved', 'The picture could not be prepared'); return false; }
  const id = newPhotoId();
  const leaseTok = takePhotoLease(); // the bytes land before their reference: reclamation defers while this attachment is in flight
  if (!leaseTok) { showBanner('Photo not saved', 'The picture could not be protected while saving'); return false; }
  if (!(await phPut(id, blob))) { releasePhotoLease(leaseTok); showBanner('Photo not saved', 'The picture is not on this phone'); return false; }
  renewPhotoLease(leaseTok); // the reference commit is protected too: the lease is fresh at the moment it lands
  const landed = await phGet(id); // a suspension past the lease's life may have let a sweep take the file: re-stage it before committing
  if (!photoRecordUsable(landed) && !(await phPut(id, blob))) { releasePhotoLease(leaseTok); showBanner('Photo not saved', 'The picture is not on this phone'); return false; }
  if (notes !== homeNotes || runStart !== homeRun) { releasePhotoLease(leaseTok); showBanner('Photo not saved', 'The route or clean changed while the photo was saving');
    return false; } // the home is re-judged after every verification await: the ref never lands in another route or clean
  const arr = Array.isArray(notes[n]) ? notes[n].slice() : [];
  arr.push({ k: 'photo', id, at: when.toISOString(), gps: fix });
  notes[n] = arr;
  if (!saveAllWarned().ok) { releasePhotoLease(leaseTok); showBanner('Photo not saved'); return false; }
  releasePhotoLease(leaseTok);
  return true;
}
/** @param {string} n @param {string} id @returns {Promise<void>} */
async function deleteLivePhoto(n, id) { // the durable op record lands first: after it, no combination of failed saves can strand the outcome
  const op = { kind: 'live', route: activeRoute ? activeRoute.id : '', gen: activeRoute && typeof activeRoute.gen === 'string' ? activeRoute.gen : '', street: n, photo: id, at: Date.now() };
  if (!photoOpBegin(op)) { showBanner('Delete not saved', 'The photo stays until the delete can be recorded'); return; } // preparation failed: the removal never begins
  const before = Array.isArray(notes[n]) ? notes[n] : [];
  const arr = withoutPhoto(before, id);
  if (arr.length) notes[n] = arr; else delete notes[n];
  if (!saveAllWarned().ok) {
    if (before.length) notes[n] = before; else delete notes[n];
    saveAllWarned() /* write-safe: the delete is already reported as not saved; memory holds the reference and the next landed save re-persists it */;
    // the report judges the stored record as recovery will: reference gone, the delete completes on reload
    const persisted = op.route ? photoOpRefPersisted(op.route, rawRead(routeKeys(op.route).notes), op) : null;
    if (persisted === false) {
      // Recovery may reclaim the image in another tab before this editor saves again.
      if (arr.length) notes[n] = arr; else delete notes[n];
      showBanner('Delete pending', 'The photo will be removed on reload');
    }
    else showBanner('Delete not saved');
    return; // the op stays pending on purpose: whichever way the persisted reference settles, startup recovery finishes the story consistently
  }
  queuePhotoReclaim(id); // the bytes are never destroyed here: the global ownership scan decides, with every route's evidence
  photoOpEnd(op);
  await runPhotoReclaim(); // the scan runs as part of this delete: eligibility proven now reclaims now, never on the edit path's guess
}
/** @param {HistoryEntry} h @param {string} n @param {string} id @returns {Promise<void>} */
async function deleteArchivedPhoto(h, n, id) { // the same durable order against the archived entry; the history save is verified before it counts
  if (!HIST.current()) { showBanner('Delete stopped', 'Reopen the route first'); return; }
  const op = { kind: 'archived', route: activeRoute ? activeRoute.id : '',
    gen: activeRoute && typeof activeRoute.gen === 'string' ? activeRoute.gen : '',
    street: n, photo: id, runId: h && h.runId != null ? h.runId : null, at2: h ? h.at : null, at: Date.now() };
  if (!photoOpBegin(op)) { showBanner('Delete not saved', 'The photo stays until the delete can be recorded'); return; }
  const cur = (h.notes && Array.isArray(h.notes[n])) ? h.notes[n] : [];
  const arr = withoutPhoto(cur, id);
  if (arr.length) h.notes[n] = arr; else if (h.notes) delete h.notes[n];
  HIST.syncNotes(h); // the edit joins the entry's raw twin before the save, or the save writes the ref back
  if (!HIST.save()) { showBanner('Delete not saved', 'The photo may come back on reload'); return; } // the op stays pending on purpose: recovery re-derives whether the delete landed
  queuePhotoReclaim(id);
  photoOpEnd(op);
  await runPhotoReclaim(); // the scan runs as part of this delete: eligibility proven now reclaims now, never on the edit path's guess
}
const PHOTO_CAM_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" '
  + 'd="M9.2 3.5 10.4 2a1 1 0 0 1 .8-.4h1.6c.3 0 .6.1.8.4l1.2 1.5H19A2.5 2.5 0 0 1 21.5 6v11A2.5 2.5 0 0 1 19 19.5H5A2.5 2.5 0 0 1 2.5 17V6'
  + 'A2.5 2.5 0 0 1 5 3.5h4.2zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/></svg>'; // the settled camera glyph (the samples' own path)
/** @param {AppElement} root @returns {void} */
function revokeTileUrls(root) { root.querySelectorAll('.phPic').forEach(t => { const u = /** @type {any} */ (t)._phUrl; if (u) { URL.revokeObjectURL(u); /** @type {any} */ (t)._phUrl = null; } }); }
/** @param {NoteEntry} ref @param {(ref: NoteEntry) => void} tapFn @returns {AppElement} */
function photoTile(ref, tapFn) { // one square tile: the photo fills it (grids crop; the preview never does), its time rides the chip strip
  const d = document.createElement('div'); d.className = 'phTile phPic';
  const img = document.createElement('img'); img.alt = ''; d.appendChild(img);
  const chip = document.createElement('span'); chip.className = 'phTime'; chip.textContent = fmtClock(new Date(ref.at)); d.appendChild(chip);
  phGet(/** @type {string} */ (ref.id)).then(rec => { if (d.isConnected && rec && rec !== UP_READ_FAILED && rec.blob) { const u = URL.createObjectURL(rec.blob); /** @type {any} */ (d)._phUrl = u; img.src = u; } });
  d.addEventListener('click', ev => { ev.stopPropagation(); tapFn(ref); }); // a tile tap opens the preview only: it must not toggle the street row shut underneath
  return d;
}
/** @param {string} n @returns {AppElement} */
function buildPhotoSection(n) { const sec = document.createElement('div'); sec.className = 'phSec'; sec.dataset.street = n; renderPhotoSection(sec); return sec; }
/** @param {AppElement} sec @returns {void} */
function renderPhotoSection(sec) { // the ONE section construction, re-rendered in place after every add or delete
  const n = sec.dataset.street || '';
  revokeTileUrls(sec);
  const refs = streetPhotos(n);
  sec.innerHTML = '';
  const lbl = document.createElement('div'); lbl.className = 'phLbl';
  lbl.innerHTML = 'Photos <span class="phCnt">· ' + refs.length + '</span>';
  sec.appendChild(lbl);
  const grid = document.createElement('div'); grid.className = 'phGrid';
  const add = document.createElement('button'); add.className = 'phTile phAdd'; add.type = 'button';
  add.innerHTML = PHOTO_CAM_SVG + '<span>Add</span>';
  add.addEventListener('click', () => beginPhotoCapture(n));
  grid.appendChild(add);
  refs.forEach(ref => grid.appendChild(photoTile(ref, r => openPhotoPreview(() => streetPhotos(n), r, async rr => { await deleteLivePhoto(n, /** @type {string} */ (rr.id)); renderPhotoSection(sec); }))));
  sec.appendChild(grid);
}
/** @param {HistoryEntry} h @param {string} n @param {NoteEntry[]} refs @param {(() => void)|undefined} refresh @returns {AppElement} */
function buildArchivedPhotoGrid(h, n, refs, refresh) { // a finished night's grid: the same tiles, no Add tile
  const grid = document.createElement('div'); grid.className = 'phGrid cvPhGrid';
  refs.forEach(ref => grid.appendChild(photoTile(ref, r => openPhotoPreview(() => photoRefs((h.notes || {})[n]), r,
    async rr => { await deleteArchivedPhoto(h, n, /** @type {string} */ (rr.id)); if (refresh) refresh(); })))); // refresh, never a re-entry: the reader keeps his place (Andrew's ruling)
  return grid;
}
let phCaptureStreet = /** @type {string|null} */ (null); // the in-flight capture's street; a second Add is inert until it lands
/** @param {string} n @returns {void} */
function beginPhotoCapture(n) { if (phCaptureStreet) return; phCaptureStreet = n; $('phFile').click(); }
$('phFile').addEventListener('change', async () => { const n = phCaptureStreet; phCaptureStreet = null; const f = $('phFile').files && $('phFile').files[0]; $('phFile').value = ''; if (!n || !f) return;
  await landPhoto(n, f);
  document.querySelectorAll('.phSec').forEach(sec => { if ((/** @type {AppElement} */ (sec)).dataset.street === n) renderPhotoSection(/** @type {AppElement} */ (sec)); });
});
$('phFile').addEventListener('cancel', () => { phCaptureStreet = null; }); // a cancelled picker emits cancel, not change: the capture guard must still release, or every later Add is inert
// ===== PHOTO PREVIEW ===== the whole photo, fitted never cropped; delete is the armed second tap
let pvCtx = /** @type {{ listFn: () => NoteEntry[], del: (ref: NoteEntry) => Promise<void> }|null} */ (null), pvRef = /** @type {NoteEntry|null} */ (null),
  pvArmed = false, pvArmedAt = NaN, pvTimer = 0, pvUrl = /** @type {string|null} */ (null);
/** @param {() => NoteEntry[]} listFn @param {NoteEntry} ref @param {(ref: NoteEntry) => Promise<void>} del @returns {void} */
function openPhotoPreview(listFn, ref, del) {
  const request = { listFn, del }; pvCtx = request; pvRef = ref; pvDisarm();
  const view = $('photoView'); view.classList.remove('pvOff');
  const img = /** @type {any} */ ($('pvPhoto')); img.removeAttribute('src');
  $('pvMiss').style.display = 'none';
  if (pvUrl) { URL.revokeObjectURL(pvUrl); pvUrl = null; }
  phGet(/** @type {string} */ (ref.id)).then(rec => { if (pvCtx !== request || pvRef !== ref) return;
    if (rec && rec !== UP_READ_FAILED && rec.blob) { pvUrl = URL.createObjectURL(rec.blob); img.src = pvUrl; }
    else $('pvMiss').style.display = ''; // the record says a photo was here; the file is gone - say so, never fake the picture
  });
}
/** @returns {void} */
function pvDisarm() { pvArmed = false; pvArmedAt = NaN; clearTimeout(pvTimer); const b = $('pvDel'); if (b) { b.classList.remove('armed'); b.textContent = 'Delete photo'; } }
/** @returns {void} */
function closePhotoPreview() { pvCtx = null; pvRef = null; pvDisarm(); if (pvUrl) { URL.revokeObjectURL(pvUrl); pvUrl = null; } $('photoView').classList.add('pvOff'); }
$('pvBack').addEventListener('click', closePhotoPreview);
$('pvClose').addEventListener('click', closePhotoPreview); // the white X: the same exit as Back, at the photo's top middle (Andrew's ruling)
$('pvDel').addEventListener('click', async ev => {
  if (!pvCtx || !pvRef) return;
  const ts = ev && ev.timeStamp;
  if (!pvArmed) { pvArmed = true; pvArmedAt = (typeof ts === 'number' && isFinite(ts)) ? ts : NaN; const b = $('pvDel'); b.classList.add('armed'); b.textContent = 'Tap again to confirm delete';
    clearTimeout(pvTimer); pvTimer = setTimeout(pvDisarm, 5000); return; }
  if (!isFinite(pvArmedAt) || !(ts - pvArmedAt >= CLEAN_DEL_MIN_ARM_MS)) return; // the clean delete's own arm discipline: a flurry is not a confirmation
  const ctx = pvCtx, ref = pvRef;
  closePhotoPreview();
  await ctx.del(ref);
});

// ===== SUMMARY PDF ===== one generator, one record: both Share seats call it
let pdfBusy = false; // one build in flight: a second Share tap is a no-op, never a second share sheet
/** @returns {Promise<boolean>} */
async function jsPdfReady() { // the library rides async like MapLibre: a Share tap waits briefly for it
  const w = /** @type {any} */ (window);
  for (let i = 0; i < 50 && !(w.jspdf && w.jspdf.jsPDF); i++) await new Promise(r => setTimeout(r, 100));
  return !!(w.jspdf && w.jspdf.jsPDF);
}
/** @param {NoteEntry} ref @returns {Promise<{url: string, w: number, h: number}|null>} */
async function photoPdfImage(ref) { // the stored file as a data URL at its natural size, or null when the file is gone
  const rec = await phGet(/** @type {string} */ (ref.id));
  if (!rec || rec === UP_READ_FAILED || !rec.blob) return null;
  const dec = await decodePhoto(rec.blob);
  if (!dec) return null;
  const cv = /** @type {any} */ (document.createElement('canvas')); cv.width = dec.w; cv.height = dec.h;
  const cx = cv.getContext('2d'); if (!cx) return null;
  cx.drawImage(dec.src, 0, 0); if (dec.src.close) dec.src.close();
  return { url: cv.toDataURL('image/jpeg', 0.92), w: dec.w, h: dec.h };
}
/** @param {HistoryEntry} h @returns {Promise<any>} */
async function buildCleanPdf(h) {
  if (!(await jsPdfReady())) return null;
  const pd = CLEAN.detail(h), f = CLEAN.facts(h);
  const routeName = activeRoute ? activeRoute.name : 'Snow Route';
  // every photo resolves first: the facts line counts what the document actually embeds, never what it hopes to
  /** @type {Map<string, {url: string, w: number, h: number}|null>} */
  const imgs = new Map();
  let embedded = 0;
  const resolveList = async (/** @type {{photos: NoteEntry[]}[]} */ list) => { for (const s of list) for (const ref of s.photos) { const im = await photoPdfImage(ref); imgs.set(/** @type {string} */ (ref.id), im); if (im) embedded++; } };
  await resolveList(pd.streets);
  await resolveList(pd.notedOnly);
  const doc = new (/** @type {any} */ (window).jspdf.jsPDF)({ unit: 'mm', format: 'a4' });
  const MX = 16, W = 178, RIGHT = MX + W, BOT = 278;
  let y = 18;
  const ink = () => doc.setTextColor(20, 22, 26);
  const grey = () => doc.setTextColor(106, 111, 120);
  const ensure = (/** @type {number} */ need) => { if (y + need > BOT) { doc.addPage(); y = 18; } };
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); ink();
  const headLines = doc.splitTextToSize(routeName, W); // a long route name wraps; every line below shifts by the extra height
  headLines.forEach((/** @type {string} */ ln, /** @type {number} */ i) => doc.text(ln, MX, 18 + i * 8.5));
  const dy = (headLines.length - 1) * 8.5;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); grey();
  doc.text('Clean summary · ' + fmtDate3(h.at), MX, 24.5 + dy);
  doc.setDrawColor(61, 101, 239); doc.setLineWidth(0.7);
  doc.line(MX, 28 + dy, RIGHT, 28 + dy);
  doc.setFontSize(11); ink();
  doc.text(cleanMetaText(f).replace('\n', ' · '), MX, 36 + dy);
  const photoSeg = f.photos === 0 ? '0 photos' : (embedded === f.photos ? f.photos + ' photos' : f.photos + ' recorded - ' + embedded + ' in this document');
  doc.text(f.streets + ' streets done · ' + f.stretches + ' stretches done · ' + f.notes + ' notes · ' + photoSeg, MX, 42 + dy);
  /** @param {CleanStreet|CleanNoted} s @param {boolean} withTime @returns {void} */
  const drawStreet = (s, withTime) => {
    doc.setFontSize(10);
    /** @type {string[]} */
    const wrapped = [];
    s.noteLines.map(bareNoteLine).forEach(L => { doc.splitTextToSize(L, W).forEach((/** @type {string} */ x) => wrapped.push(x)); });
    ensure(7 + (wrapped.length ? 5.8 : 0)); // the heading keeps its first note line; a longer note flows line by line below
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); ink();
    doc.text(dispName(s.name), MX, y);
    if (withTime) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); grey(); const tm = (/** @type {CleanStreet} */ (s)).tMs; if (!isNaN(tm)) doc.text(fmtClock(new Date(tm)), RIGHT, y, { align: 'right' }); }
    y += 2;
    if (wrapped.length) { doc.setFontSize(10); doc.setTextColor(58, 63, 71); wrapped.forEach(ln => { if (y + 4.8 > BOT) { doc.addPage(); y = 18; } y += 4.8; doc.text(ln, MX, y); }); y += 1; }
    let x = MX;
    /** @type {{ref: NoteEntry, im: {url: string, w: number, h: number}|null, iw: number, ih: number, x: number}[]} */
    let row = [];
    const flush = () => {
      if (!row.length) return;
      const rowH = Math.max(...row.map(it => it.ih)); // a photo draws at its own aspect: width and height scale together
      ensure(rowH + 4);
      for (const it of row) {
        if (it.im) doc.addImage(it.im.url, 'JPEG', it.x, y + 2, it.iw, it.ih);
        else { // the file is gone: a bordered placeholder carries the words and the photo's own moment
          doc.setDrawColor(150, 150, 150); doc.setLineWidth(0.3); doc.rect(it.x, y + 2, 54, 34);
          doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(58, 63, 71);
          doc.splitTextToSize('Photo unavailable - no longer stored on this phone', 48).forEach((/** @type {string} */ ln, /** @type {number} */ i) => doc.text(ln, it.x + 3, y + 11 + i * 4));
          grey(); doc.text(fmtDate3(it.ref.at) + ' · ' + fmtClock(new Date(it.ref.at)), it.x + 3, y + 30);
        }
      }
      y += rowH + 4; x = MX; row = [];
    };
    s.photos.forEach(ref => { const im = imgs.get(/** @type {string} */ (ref.id)) || null; const iw = im ? Math.min(56, 34 * im.w / im.h) : 54;
      const ih = im ? iw * im.h / im.w : 34; if (x + iw > RIGHT) flush(); row.push({ ref, im, iw, ih, x }); x += iw + 4; });
    flush();
    y += 3;
  };
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); ink();
  doc.text('Streets', MX, 52 + dy);
  y = 59 + dy;
  pd.streets.forEach(s => drawStreet(s, true));
  if (pd.notedOnly.length) {
    ensure(14);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); ink();
    doc.text('Notes on streets not cleaned', MX, y + 6);
    y += 13;
    pd.notedOnly.forEach(s => drawStreet(s, false));
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); grey(); doc.text('Page ' + i + ' of ' + n, 105, 290, { align: 'center' }); }
  return doc;
}
/** @param {HistoryEntry} h @returns {Promise<void>} */
async function shareCleanPdf(h) { // the backup's own ladder: the system share sheet with the file, else a download
  if (pdfBusy) return;
  pdfBusy = true;
  try {
    const doc = await buildCleanPdf(h);
    if (!doc) { showBanner('Share summary failed', 'The PDF maker could not load'); return; }
    const blob = doc.output('blob');
    const fname = (activeRoute ? activeRoute.name : 'Snow Route') + ' - ' + fmtDate3(h.at) + ' clean summary.pdf';
    const file = new File([blob], fname, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: fname }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } finally { pdfBusy = false; }
}

// ===== DEMO SEED ===== one fake Dec 6 clean, planted once on an empty cleans store (Andrew's ask)
const SEED_MARK_KEY = 'snowroute.v1.photoseed';
const SEED_PHOTO_FILES = [ // the try-outs' stamped photos, shipped as assets and fetched once into the store
  { street: 'Astona', id: 'seed-astona-0915', file: 'astona-0915.jpg', at: '2026-12-06T21:15:00-05:00' },
  { street: 'Astona', id: 'seed-astona-0922', file: 'astona-0922.jpg', at: '2026-12-06T21:22:00-05:00' },
  { street: 'Velmar', id: 'seed-velmar-1142', file: 'velmar-1142.jpg', at: '2026-12-06T23:42:00-05:00' },
  { street: 'Velmar', id: 'seed-velmar-1147', file: 'velmar-1147.jpg', at: '2026-12-06T23:47:00-05:00' },
  { street: 'Velmar', id: 'seed-velmar-1153', file: 'velmar-1153.jpg', at: '2026-12-06T23:53:00-05:00' },
];
/** @returns {HistoryEntry} */
function buildSeedEntry() { // the samples' night, in buildSnap's own shape: the spread and fixed times are the frozen record's
  const start = Date.parse('2026-12-06T20:39:00-05:00'), fin = Date.parse('2026-12-06T23:58:00-05:00');
  const fixed = /** @type {Record<string,number>} */ ({ Astona: Date.parse('2026-12-06T21:24:00-05:00'), Velmar: Date.parse('2026-12-06T23:55:00-05:00') });
  const rest = STREETNAMES.filter(n => !(n in fixed));
  const t0 = start + 5 * 60000, t1 = fin - 8 * 60000;
  const items = /** @type {Record<string,string>} */ ({}), via = /** @type {Record<string,string>} */ ({}), p = /** @type {Record<string,number[]>} */ ({}), t = /** @type {Record<string,PieceTimePair[]>} */ ({});
  rest.forEach((n, i) => { items[n] = new Date(t0 + Math.round((t1 - t0) * i / (rest.length - 1))).toISOString(); });
  for (const n of Object.keys(fixed)) items[n] = new Date(fixed[n]).toISOString();
  for (const n of STREETNAMES) { via[n] = 'tap'; p[n] = new Array(STRETCH[n].parts.length).fill(3); t[n] = STRETCH[n].parts.map(() => [items[n], items[n]]); }
  const notes = /** @type {Record<string,NoteEntry[]>} */ ({
    Astona: [{ k: 'note', at: '2026-12-06T21:15:00-05:00', text: 'Steep driveway - watch the ice at the top.' }],
    Boddy: [{ k: 'note', at: items.Boddy, text: 'Gate sticks - lift while you pull.' }],
    Velmar: [{ k: 'note', at: '2026-12-06T23:42:00-05:00', text: 'Driveway at #12 could not be cleaned - car blocking the end.' }],
  });
  for (const sp of SEED_PHOTO_FILES) notes[sp.street].push({ k: 'photo', id: sp.id, at: sp.at, gps: null }); // no fix is claimed for staged photos
  return /** @type {HistoryEntry} */ ({ at: new Date(fin).toISOString(), items, via, notes, sides: { p, t }, km: 16.3,
    startedAt: new Date(start).toISOString(), runId: start, workM: Math.round(totalWorkM()), totalWorkM: Math.round(totalWorkM()), geoFP: geoFingerprint() });
}
/** @returns {Promise<void>} */
async function maybeSeedDemoClean() { // fires once, only into a completely empty cleans store; any failure leaves the marker unset and retries next boot
  let leaseTok = '';
  try {
    if (localStorage.getItem(SEED_MARK_KEY)) return;
    const rawHist = lsGet(LS.hist);
    const homeHist = history; // the seed's home generation: a route switch replaces this array while the fetches below are awaited
    if (history.length || (rawHist !== null && rawHist !== '[]')) { lsSet(SEED_MARK_KEY, '1') /* write-safe: the non-empty store itself re-blocks seeding every boot */; return; } // a store that has had cleans is never seeded over
    if (!STREETSET.has('Astona') || !STREETSET.has('Boddy') || !STREETSET.has('Velmar')) {
      lsSet(SEED_MARK_KEY, '1') /* write-safe: the pack shape itself re-blocks seeding every boot */; return; } // not the 5W-shaped pack: the demo is not this route's
    leaseTok = takePhotoLease(); if (!leaseTok) return; // the seed stages photos before its history commits: it holds the same lease as any photo writer
    for (const sp of SEED_PHOTO_FILES) { const r = await fetch('assets/seed-photos/' + sp.file); if (!r.ok) return; if (!(await phPut(sp.id, await r.blob()))) return; }
    renewPhotoLease(leaseTok);
    for (const sp of SEED_PHOTO_FILES) { const rec = await phGet(sp.id); // each staged photo is re-proven, and re-staged if a sweep took it
      if (!photoRecordUsable(rec)) { const r = await fetch('assets/seed-photos/' + sp.file); if (!r.ok) return; if (!(await phPut(sp.id, await r.blob()))) return; } }
    if (history !== homeHist || history.length || lsGet(LS.hist) !== rawHist || localStorage.getItem(SEED_MARK_KEY)) return;
    // the destination is revalidated at the commit: another route, a recorded clean or a twin seed call stands it down
    const before = history;
    HIST.replaceView(HIST.appended(buildSeedEntry()));
    if (!HIST.save()) { HIST.replaceView(before); return; } // the history write goes through its owner (HIST.save), never a direct key write from here
    lsSet(SEED_MARK_KEY, '1') /* write-safe: the seeded clean itself re-blocks seeding every boot, marker or not */; // the marker writes last: a half-seed is never marked done
  } catch (e) { /* a failed seed is silent and retries next boot - it is a demo, never a banner */ }
  finally { if (leaseTok) releasePhotoLease(leaseTok); }
}

// ===== GPS (checklist SS7) =====
// lastFixTs is the last accepted fix's OWN timestamp - a callback carrying an older one is stale
let watchId = /** @type {number|null} */ (null), watchGen = 0, gpsFromRun = false, gpsPos = /** @type {number[]|null} */ (null),
  dispPos = /** @type {number[]|null} */ (null), lastFixAt = 0, watchStartedAt = 0, lastFixTs = 0, lastFixSpd = 0,
  lastGood = /** @type {{ll: number[], at: number}|null} */ (null), spdTimer = 0, offRouteArmed = true, followPaused = false,
  staleWatchTimer = 0; // lastFixSpd = the last ACCEPTED fix's own speed (m/s) - followCam's correction cap is relative to it
// null-prototype like ROADS - buildSamples refills it by Object.assign from street-name keys
const SAMPLES = /** @type {Record<string,LatLng[]>} */ (Object.create(null));
// samples as a pure function of a stretch set: buildSamples refills SAMPLES; app4 builds packs' from it
/** @param {StretchMap} stretch @param {string[]} names @returns {Record<string,LatLng[]>} */
function samplesFor(stretch, names) {
  // filled by street-name assignment - a plain object would lose a '__proto__' street to its prototype
  const out = /** @type {Record<string,LatLng[]>} */ (Object.create(null));
  // samples are taken per run, with the segment cursor hoisted: sample distances rise monotonically
  for (const n of names) { const pts = []; for (const run of stretch[n].runs) { const L = run.line, cum = run.cum; let i = 1;
    for (let d = 0; d <= run.total; d += COV_SAMPLE_M) { while (i < cum.length - 1 && cum[i] < d) i++; const span = cum[i] - cum[i - 1] || 1, t = (d - cum[i - 1]) / span;
      pts.push([L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t]); } }
    out[n] = /** @type {LatLng[]} */ (pts); }
  return out;
}
// the generation bump invalidates coverFix's per-street sample boxes - the samples they were measured from just changed
/** @returns {void} */
function buildSamples() { const built = samplesFor(STRETCH, STREETNAMES); for (const k of Object.keys(SAMPLES)) delete SAMPLES[k]; Object.assign(SAMPLES, built); covSamplesGen++; }
// (the coverage-index sanitizer lives in loadRouteState, app1: state loads on route pick, not at eval)

// the reset is the transition owner's (RUN.switchReset) - this doorway keeps the published handle app5 resolves
/** @returns {void} */
function resetNotesHistorySession() { RUN.switchReset(); }
/** @returns {void} */
function pushGps() {
  const src = map && map.getSource('gps'); if (!src) return;
  const feats = /** @type {any[]} */ ([]);
  // the facing beam: a point carrying the facing; the gps-beam layer paints the gradient fan along it
  if (dispPos && watchId != null && facingDeg != null) {
    // painted rot is beamDeg (smoothed per frame); facingDeg is the heading of record
    feats.push({ type: 'Feature', properties: { k: 'beam', rot: Math.round((beamDeg != null ? beamDeg : facingDeg) * 10) / 10 },
      geometry: { type: 'Point', coordinates: [/** @type {number[]} */ (dispShownPos())[1], /** @type {number[]} */ (dispShownPos())[0]] } });
  }
  if (dispPos) {
    // the puck is no feature: the shader layer draws it in screen space off dispPos each frame

    if (gpsAccM > 0) { const ring = [];
    const R = gpsAccM;
    for (let a = 0; a <= 28; a++) { const th = a / 28 * Math.PI * 2;
      ring.push([/** @type {number[]} */ (dispShownPos())[1] + (R * Math.sin(th)) / MLNG, /** @type {number[]} */ (dispShownPos())[0] + (R * Math.cos(th)) / MLAT]); } feats.push({ type: 'Feature',
      properties: { k: 'ring' },
      geometry: { type: 'Polygon', coordinates: [ring] } });
    }
  }
  src.setData({ type: 'FeatureCollection', features: feats });
}
let gpsAccM = 0;
// drawTrail is RETIRED: no trail line on the map; the stored trail survives only as the distance counter's fallback window
// one frame-synced loop drives dot and camera: two unsynced timers once overlapped and sped the easing up
let renderRaf = 0, renderPump = 0, lastFrameAt = 0, lastCamAt = 0, lastPushKey = '';
// the display coasts on the predicted track; corrections decay via dispOff over ~0.3 s (display-only)
let dispOff = [0, 0], lastDispAt = 0;
/** @returns {boolean} */
function dispSettled() { return Math.abs(dispOff[0]) < 0.05 && Math.abs(dispOff[1]) < 0.05; }
// standing still, the puck twitches: the fix is display-only: once settled, the rendered point freezes until the vehicle really moves
/** @type {number[]|null} */
let dispHoldPt = null; // the held [lat, lng] while engaged, else null
// raw position at engagement: exits judge raw travel (at rest it moves <0.4 m in any window)
/** @type {number[]|null} */
let dispHoldRaw = null;
/** @type {number[]|null} */
let dispHoldPrev = null; // dispPos at the prior fix - the display-step basis the engage test reads
let dispHoldSteps = /** @type {number[]} */ ([]); // the last 3 display steps (m)
let dispHoldN = 0; // fixes the state machine has seen (the engage test needs three real steps behind it)
let dispHoldLow = 0, dispHoldFast = 0, dispHoldFar = 0; // consecutive-fix counters: slow (engage), >= 0.5 m/s and raw-displaced (exit)
// the rendered: hold point, else snap blend, else display track (hold and snap use disjoint speed bands)
/** @returns {number[]|null} */
function dispShownPos() { return dispHoldPt || snapBlendPt() || dispPos; }
/** @returns {void} */
function dispHoldReset() { dispHoldPt = null; dispHoldRaw = null; dispHoldPrev = null; dispHoldSteps = []; dispHoldN = 0; dispHoldLow = 0; dispHoldFast = 0; dispHoldFar = 0; }
// fed once per accepted fix, when fixLogOut reads dispPos - the basis the simulation was proven on
/** @param {number|null} speed @param {number[]} ll @returns {void} */
function dispHoldFix(speed, ll) {
  const dp = dispPos;
  const step = (dp && dispHoldPrev) ? distM(dispHoldPrev, dp) : 0;
  if (dp) dispHoldPrev = dp.slice();
  dispHoldSteps.push(step); if (dispHoldSteps.length > 3) dispHoldSteps.shift();
  dispHoldN++;
  // a fix reporting no speed is no evidence either way: it neither engages nor releases on speed
  const spd = (typeof speed === 'number' && isFinite(speed)) ? speed : null;
  if (!dispHoldPt) {
    if (spd !== null && spd < 0.5) {
      dispHoldLow++;
      // engage: 2 slow fixes, last 3 steps under 0.3 m (the settled test excludes the arrival glide)
      if (dispHoldLow >= 2 && dispHoldN >= 4 && dispHoldSteps.length >= 3 && dispHoldSteps.every(s => s < 0.3) && dp) { dispHoldPt = dp.slice(); dispHoldRaw = ll.slice(); dispHoldFast = 0; dispHoldFar = 0; }
    } else dispHoldLow = 0;
    return;
  }
  dispHoldFast = (spd !== null && spd >= 0.5) ? dispHoldFast + 1 : 0;
  dispHoldFar = (dispHoldRaw && distM(ll, dispHoldRaw) > 1.5) ? dispHoldFar + 1 : 0;
  // exit: one moving-speed fix, two at creep threshold, or real raw travel (measured jumps 0.20-1.18 m)
  if ((spd !== null && spd >= 0.8) || dispHoldFast >= 2 || dispHoldFar >= 2) { dispHoldPt = null; dispHoldRaw = null; dispHoldLow = 0; dispHoldFast = 0; dispHoldFar = 0; }
}
// the road snap is DISPLAY-ONLY: records never snap; engagement needs driving speed on every fix, and a clean disables it
const SNAP_SPEED_MPS = 4; // the driving-speed gate: engage and hold are re-earned on every fix at or above it; one fix below it releases
const SNAP_ENGAGE_M = 12; // a candidate road must be within this of the fix to take the hold
const SNAP_DROP_M = 18; // the hold drops when the fix is farther than this from the held road
const SNAP_SWITCH_M = 3; // a rival road must beat the held road's distance by this margin...
const SNAP_SWITCH_N = 3; // ...on this many consecutive fixes to take the hold (the parallel-road / merge defence)
// engagement needs accuracy at least this good (inert on the acceptance drives: their fixes report 12-14 m)
const SNAP_ACC_M = 20;
const SNAP_FAR_M = 10; // evidence timeout: fixes farther than this from the held road...
// this many in a row release the hold even with no rival (inert on the acceptance drives)
const SNAP_FAR_N = 5;
// the point eases between truth and centreline over ~this long, both ways: blends, never a teleport
const SNAP_BLEND_S = 0.8;
/** @type {SnapPoly|null} */
let snapHeld = null; // the held road: { name, pts } - ONE polyline (one street run of the index), or null
/** @type {{poly: SnapPoly, n: number}|null} */
let snapRival = null; // the switch challenger: { poly, n } - the rival polyline and its consecutive margin wins
let snapFar = 0; // consecutive fixes farther than SNAP_FAR_M from the held road (the evidence timeout's counter)
// the blend weight (0 = true point, 1 = centreline), advanced per frame toward the held state
let snapW = 0;
// the outgoing target, kept on a mid-blend release: the point the weight reproduces the rendered point from
/** @type {number[]|null} */
let snapOutPt = null;
// what a road change eases from: the blend's origin while the weight re-rises toward the new projection
/** @type {number[]|null} */
let snapAnchor = null;
// the timeout-rejected polyline: not re-takable while fixes land beyond SNAP_FAR_M (the hysteresis stops a timeout loop)
/** @type {SnapPoly|null} */
let snapReject = null;
let snapSegHint = 0; // the held line's segment the last projection landed on (the per-frame projection searches outward from here)
let snapFixN = 0; // fixes the matcher has processed (the acceptance drive's denominator guard)
// a release captures its target before the hold clears, weight-normalized: storing the rendered point would double-apply the weight
/** @returns {void} */
function snapDropHold() {
  if (snapW > 0.001 && dispPos) { const cur = snapBlendPt(); if (cur) snapOutPt = [dispPos[0] + (cur[0] - dispPos[0]) / snapW, dispPos[1] + (cur[1] - dispPos[1]) / snapW]; }
  snapHeld = null; snapRival = null; snapFar = 0; snapSegHint = 0; snapAnchor = null;
}
// the snap retires (watch stop, Start Clean): no blend-out - state is gone before the next frame
/** @returns {void} */
function snapReset() { snapDropHold(); snapW = 0; snapOutPt = null; snapAnchor = null; snapReject = null; }
/** @param {number[]} p @param {number[]} a @param {number[]} b @returns {{d: number, pt: number[]}} */
function ptSegProj(p, a, b) { // ptSegM's twin (app1) that also returns the projected point, in [lat, lng]
  const ax = a[1] * MLNG, ay = a[0] * MLAT, bx = b[1] * MLNG, by = b[0] * MLAT, px = p[1] * MLNG, py = p[0] * MLAT;
  const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy;
  let t = L2 ? ((px - ax) * vx + (py - ay) * vy) / L2 : 0; t = Math.max(0, Math.min(1, t));
  const qx = ax + vx * t, qy = ay + vy * t;
  return { d: Math.hypot(px - qx, py - qy), pt: [qy / MLAT, qx / MLNG] };
}
// ll's nearest point on the road, or null; the search widens only at the window's edge
/** @param {number[]} ll @returns {number[]|null} */
function snapProject(ll) {
  if (!snapHeld) return null;
  const pts = snapHeld.pts; if (!pts || pts.length < 2) return null;
  let lo = Math.max(0, snapSegHint - 8), hi = Math.min(pts.length - 2, snapSegHint + 8);
  for (;;) {
    let best = null;
    for (let i = lo; i <= hi; i++) { const q = ptSegProj(ll, pts[i], pts[i + 1]); if (!best || q.d < best.d) best = { d: q.d, pt: q.pt, i }; }
    if ((/** @type {{d: number, pt: number[], i: number}} */ (best).i > lo && /** @type {{d: number, pt: number[], i: number}} */ (best).i < hi)
      || (lo === 0 && hi === pts.length - 2)) { snapSegHint = /** @type {{d: number, pt: number[], i: number}} */ (best).i; return /** @type {{d: number, pt: number[], i: number}} */ (best).pt; }
    lo = Math.max(0, lo - 16); hi = Math.min(pts.length - 2, hi + 16);
  }
}
// the snapped rendering at the weight, or null; during a release it is the captured outgoing target
/** @returns {number[]|null} */
function snapBlendPt() {
  if (!dispPos || snapW <= 0.001) return null;
  const pr = snapHeld ? snapProject(dispPos) : snapOutPt; if (!pr) return null;
  if (snapW >= 0.999) return pr;
  const org = snapAnchor || dispPos;
  return [org[0] + (pr[0] - org[0]) * snapW, org[1] + (pr[1] - org[1]) * snapW];
}
// road changes funnel here: the hint seeds from the search's segment (a 0 hint accepts far minima)
/** @param {SnapPoly} poly @param {number} seg @returns {void} */
function snapTakeHold(poly, seg) {
  if (snapW > 0.001 && dispPos) { const cur = snapBlendPt(); if (cur) { snapAnchor = cur; snapW = 0; } }
  snapHeld = poly; snapSegHint = seg; snapFar = 0; snapRival = null; snapOutPt = null; snapReject = null;
}
// ---- the road index: the active route's lines + one shipped city pack, segment-gridded ----
// the catalogue once loaded ([{ slug, name, bbox }]); null before, [] when the library failed to load
/** @type {SnapCatEntry[]|null} */
let snapCat = null;
let snapCatKicked = false; // the catalogue request has been fired
/** @type {SnapGeo|null} */
let snapGeo = null; // { key, polys: [{ name, pts }], grid: Map<'gx:gy', flat [polyIdx, segIdx, ...]> } - the index the matcher reads
let snapGeoBusy = false; // an async pack build is in flight
// the last failed build (60 s cooldown: a pack retries at most once a minute, never per fix)
let snapGeoFailSlug = '', snapGeoFailAt = 0;
// a 3x3 lookup covers >= 60 m, past every decision distance: one ring is a complete search
const SNAP_CELL_M = 60;
/** @returns {SnapPoly[]} */
function snapRoutePolys() { const out = [];
for (const n of Object.keys(STRETCH)) { const st = STRETCH[n]; if (!st || !st.runs) continue; for (const r of st.runs) if (r.line && r.line.length > 1) out.push({ name: n, pts: r.line }); } return out;
}
/** @param {SnapPoly[]} polys @param {string} key @returns {SnapGeo} */
function snapBuildIndex(polys, key) {
  const grid = /** @type {Map<string,number[]>} */ (new Map());
  for (let pi = 0;
  pi < polys.length;
  pi++) { const pts = polys[pi].pts;
  for (let i = 0;
  i < pts.length - 1;
  i++) { const ax = pts[i][1] * MLNG, ay = pts[i][0] * MLAT, bx = pts[i + 1][1] * MLNG, by = pts[i + 1][0] * MLAT;
  const x0 = Math.floor(Math.min(ax, bx) / SNAP_CELL_M), x1 = Math.floor(Math.max(ax, bx) / SNAP_CELL_M), y0 = Math.floor(Math.min(ay, by) / SNAP_CELL_M), y1 = Math.floor(Math.max(ay, by) / SNAP_CELL_M);
  for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const k = gx + ':' + gy; let arr = grid.get(k); if (!arr) { arr = []; grid.set(k, arr); } arr.push(pi, i); } } }
  return { key, polys, grid };
}
/** @param {number[]} ll @returns {string|null} */
function snapSlugFor(ll) { if (!snapCat) return null;
for (const c of snapCat) { if (c && Array.isArray(c.bbox) && c.bbox.length === 4 && ll[0] >= c.bbox[0] && ll[0] <= c.bbox[2] && ll[1] >= c.bbox[1] && ll[1] <= c.bbox[3]) return c.slug; } return '';
}
// make the index match ll's area (async, never blocking): in flight the route-only index serves; installs drop holds
/** @param {number[]} ll @returns {void} */
function snapGeoEnsure(ll) {
  if (!snapCat && !snapCatKicked) { snapCatKicked = true; crPackIndexLoad().then(cs => { snapCat = cs || []; }, () => { snapCat = []; }); }
  const routeKey = (typeof activeRoute !== 'undefined' && activeRoute && activeRoute.id) || '';
  const slug = snapSlugFor(ll); // null while the catalogue is in flight, '' outside every pack city
  // route streets only; the '~' key never equals a want, so the first fix after the catalogue rebuilds
  if (slug === null) { if (!snapGeo) snapGeo = snapBuildIndex(snapRoutePolys(), routeKey + '|~'); return; }
  const want = routeKey + '|' + slug;
  if (snapGeo && snapGeo.key === want) return;
  if (!slug) { snapGeo = snapBuildIndex(snapRoutePolys(), want); snapDropHold(); return; } // outside the shipped cities: the route's own streets are all the app holds here
  if (snapGeoFailSlug === slug && Date.now() - snapGeoFailAt < 60000) { if (!snapGeo) snapGeo = snapBuildIndex(snapRoutePolys(), routeKey + '|~'); return; } // this pack failed within the minute: route-only until the cooldown passes
  if (snapGeoBusy) return;
  snapGeoBusy = true;
  crPackLoad(slug).then(els => {
    snapGeoBusy = false;
    if (((typeof activeRoute !== 'undefined' && activeRoute && activeRoute.id) || '') !== routeKey) return; // the route changed while the pack downloaded: land nowhere; the next fix rebuilds for the new route
    const polys = snapRoutePolys();
    for (const el of els) { if (el && el.tags && typeof el.tags.name === 'string' && el.tags.name && Array.isArray(el.geometry) && el.geometry.length > 1) polys.push({ name: el.tags.name, pts: el.geometry.map(g => [g.lat, g.lon]) }); }
    snapGeo = snapBuildIndex(polys, want); snapDropHold();
  }, () => { snapGeoBusy = false; snapGeoFailSlug = slug; snapGeoFailAt = Date.now(); if (!snapGeo) snapGeo = snapBuildIndex(snapRoutePolys(), routeKey + '|~'); });
}
// the nearest polyline ({ poly, d, seg } or null): seg seeds every hold take
/** @param {number[]} ll @returns {{poly: SnapPoly, d: number, seg: number}|null} */
function snapNearest(ll) {
  if (!snapGeo) return null;
  const cx = Math.floor(ll[1] * MLNG / SNAP_CELL_M), cy = Math.floor(ll[0] * MLAT / SNAP_CELL_M);
  const best = /** @type {Map<number,{d: number, seg: number}>} */ (new Map());
  for (let gx = cx - 1;
  gx <= cx + 1;
  gx++) for (let gy = cy - 1;
  gy <= cy + 1;
  gy++) { const arr = snapGeo.grid.get(gx + ':' + gy);
  if (!arr) continue;
  for (let j = 0;
  j < arr.length;
  j += 2) { const poly = snapGeo.polys[arr[j]];
  const d = ptSegM(ll, poly.pts[arr[j + 1]], poly.pts[arr[j + 1] + 1]);
  const cur = best.get(arr[j]);
  if (!cur || d < cur.d) best.set(arr[j], { d, seg: arr[j + 1] });
  } }
  let bp = null, bd = Infinity, bs = 0; for (const [pi, b] of best) if (b.d < bd) { bd = b.d; bp = snapGeo.polys[pi]; bs = b.seg; }
  return bp ? { poly: bp, d: bd, seg: bs } : null;
}
/** @param {number[]} ll @returns {number} */
function snapHeldDist(ll) { let bd = Infinity; const pts = /** @type {{pts: number[][]}} */ (snapHeld).pts; for (let i = 0; i < pts.length - 1; i++) { const d = ptSegM(ll, pts[i], pts[i + 1]); if (d < bd) bd = d; } return bd; }
// fed per fix beside dispHoldFix: the state machine on the fix, plus the accuracy gate and timeout
/** @param {number|null} speed @param {number} acc @param {number[]} ll @returns {void} */
function snapFix(speed, acc, ll) {
  snapFixN++;
  // a clean is a hard exit: snapping is impossible throughout, and startClean reset the snap at the tap
  if (runStart) { snapDropHold(); return; }
  const spd = (typeof speed === 'number' && isFinite(speed)) ? speed : null;
  if (spd === null || spd < SNAP_SPEED_MPS) { snapDropHold(); return; } // no driving evidence (or none reported): the hold cannot survive it - the gate is re-earned on every fix
  snapGeoEnsure(ll);
  if (!snapGeo) { snapDropHold(); return; }
  const near = snapNearest(ll);
  if (!snapHeld) {
    if (near && near.d <= SNAP_ENGAGE_M && acc <= SNAP_ACC_M && !(near.poly === snapReject && near.d > SNAP_FAR_M)) snapTakeHold(near.poly, near.seg);
    return;
  }
  let hd = snapHeldDist(ll);
  if (hd > SNAP_DROP_M) { // the held road is gone: drop it, and let this fix take a candidate if one is close
    snapDropHold();
    // the accuracy gate guards this take too: an unreliable fix releases, it does not lock onto another road
    if (near && near.d <= SNAP_ENGAGE_M && acc <= SNAP_ACC_M && !(near.poly === snapReject && near.d > SNAP_FAR_M)) { snapTakeHold(near.poly, near.seg); hd = snapHeldDist(ll); } else return;
  }
  // the timeout: persistently far, no rival - release to truth and reject the road, or it loops forever
  if (hd > SNAP_FAR_M) { if (++snapFar >= SNAP_FAR_N) { const rej = snapHeld; snapDropHold(); snapReject = rej; return; } } else snapFar = 0;
  if (near && near.poly !== snapHeld && hd - near.d >= SNAP_SWITCH_M && !(near.poly === snapReject && near.d > SNAP_FAR_M)) {
    if (snapRival && snapRival.poly === near.poly) snapRival.n++; else snapRival = { poly: near.poly, n: 1 };
    if (snapRival.n >= SNAP_SWITCH_N) snapTakeHold(near.poly, near.seg);
  } else snapRival = null;
}
/** @param {number} now @returns {void} */
function renderTick(now) {
  // the predicted track at this frame: between fixes it advances on estimated velocity, so the dot flows
  const pred = kfPredict();
  if (pred) {
    const pNow = performance.now();
    const dtF = lastDispAt ? Math.min(0.25, Math.max(0, (pNow - lastDispAt) / 1000)) : 0; lastDispAt = pNow;
    if (dtF > 0 && !dispSettled()) { const k = Math.pow(0.2, dtF / 0.3);
    dispOff = [dispOff[0] * k, dispOff[1] * k];
    if (dispSettled()) dispOff = [0, 0];
    } // the correction offset decays with a ~0.3 s time constant, on the same performance clock the prediction reads
    dispPos = [pred[0] + dispOff[0] / MLAT, pred[1] + dispOff[1] / MLNG];
    { const tgt = snapHeld ? 1 : 0; if (dtF > 0 && snapW !== tgt) { snapW = tgt + (snapW - tgt) * Math.pow(0.1, dtF / SNAP_BLEND_S); if (Math.abs(snapW - tgt) < 0.002) snapW = tgt; if (snapW === 0) snapOutPt = null; else if (snapW === 1) snapAnchor = null; } } // Beta 1.204: the snap blend advances per frame toward the held state (in on engage, out on release - the same ease both ways, so the shown point never teleports), on this same frame clock and step (dtF) as the correction decay above
  }
  // the camera state joins the push key, bucketed: every projection input is in it, so any change re-pushes
  let camKey = '';
  if (map) { camKey = Math.round(map.getZoom() * 4) / 4 + ',' + Math.round(map.getBearing() * 2) / 2 + ',' + Math.round(map.getPitch() / 2) * 2 + ',' + map.getCanvas().clientWidth + 'x' + map.getCanvas().clientHeight;
  if (dispPos) { const pp = map.project([/** @type {number[]} */ (dispShownPos())[1], /** @type {number[]} */ (dispShownPos())[0]]);
  camKey += ',' + Math.round(pp.x / 16) + ':' + Math.round(pp.y / 16);
  } } // the puck's projected position is the RENDERED point (dispShownPos), so a held puck never re-pushes unseen frames
  // the key carries the painted beam rot: the spring repaints through this gate, stopping when it rests
  const key = dispPos ? /** @type {number[]} */ (dispShownPos())[0] + ',' + /** @type {number[]} */ (dispShownPos())[1] + ',' + (beamDeg != null ? Math.round(beamDeg * 10) / 10 : facingDeg) + ',' + gpsAccM + ',' + camKey : '';
  if (key !== lastPushKey) { lastPushKey = key; pushGps(); } // redraw the dot/ring/beam only when something actually moved - the old timers rebuilt it on every tick regardless
  beamTick(now); followCam(now); headCam(now); syncCentreBtn();
}
/** @param {number} now @returns {void} */
function renderLoop(now) {
  lastFrameAt = now;
  renderTick(now);
  // nothing left to animate (springs included): the loop parks until the next fix or GPS start
  if (watchId == null && dispSettled() && camSpringsRest()) { renderRaf = 0; return; }
  renderRaf = requestAnimationFrame(renderLoop);
}
/** @returns {void} */
function startRenderLoop() { if (!renderRaf) { lastCamAt = lastFrameAt = performance.now(); renderRaf = requestAnimationFrame(renderLoop); } if (!renderPump) renderPump = setInterval(() => { if ((watchId != null || !dispSettled()) && performance.now() - lastFrameAt > 100) renderTick(performance.now()); if (watchId == null && dispSettled() && camSpringsRest() && !renderRaf) { clearInterval(renderPump); renderPump = 0; } }, 100); } // the pump is a starvation fallback only: a browser that is not painting (headless, occluded) delivers no animation frames, and the GPS state must still advance - on a painting phone it never fires; it parks itself when nothing is left to render
// the camera glide: both chases are critically-damped springs carrying velocity between frames, so a stepped target lands soft, never abrupt-then-settle
// the spring's velocity, carried between frames; zeroed whenever the follow is not the owner, so re-engages rest-start
let camVel = [0, 0];
let camBVel = 0; // the bearing spring's velocity state (deg/s), same rule
// a traverse suspends the cap while error exceeds 25 m: capped, a 1 km gap crawls ~50 s
let camUncapped = false;
// one spring step, [value, velocity]: the overshoot guard pins the value, leaving the velocity as computed
/** @param {number} cur @param {number} tgt @param {number} vel @param {number} smoothTime @param {number} dt @returns {number[]} */
function camSmoothDamp(cur, tgt, vel, smoothTime, dt) {
  const omega = 2 / smoothTime, x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = cur - tgt;
  const temp = (vel + omega * change) * dt;
  const nvel = (vel - omega * temp) * exp;
  let out = tgt + (change + temp) * exp;
  if ((tgt - cur > 0) === (out > tgt)) out = tgt;
  return [out, nvel];
}
// the spring runs in delta space (0 = at cur), so the 360/0 seam never exists inside it
/** @param {number} cur @param {number} tgt @param {number} vel @param {number} smoothTime @param {number} dt @returns {number[]} */
function camSmoothDampAngle(cur, tgt, vel, smoothTime, dt) {
  const r = camSmoothDamp(0, headDelta(cur, tgt), vel, smoothTime, dt);
  return [cur + r[0], r[1]];
}
// the parking test: at rest when neither spring carries meaningful velocity, so the loop never parks mid-glide
/** @returns {boolean} */
function camSpringsRest() { return Math.hypot(camVel[0], camVel[1]) < 0.25 && Math.abs(camBVel) < 0.5; }
/** @param {number} now @returns {void} */
function followCam(now) {
  // the no-map guard: unguarded, getCanvas() threw on a fix in the map-failure world before the fix could record
  if (!map || !dispPos || followPaused || watchId == null) { lastCamAt = now; camVel = [0, 0]; camUncapped = false; return; }
  const dt = Math.min(100, Math.max(1, now - lastCamAt)) / 1000; lastCamAt = now;
  // the spring works in world metres (zoom-independent); the centre reads fresh per frame, absorbing outside moves
  const c = map.getCenter(); const cx = c.lng * MLNG, cy = c.lat * MLAT;
  // the target is the rendered point: while held, the camera rests with the puck, not the track
  const tgt = /** @type {number[]} */ (dispShownPos()); const tx = tgt[1] * MLNG, ty = tgt[0] * MLAT;
  const err = Math.hypot(tx - cx, ty - cy);
  // the exemption engages on the error, however the gap arose: the cap governs corrections (<= 25 m) only
  if (err > 25) camUncapped = true;
  // the return has closed into correction range (25 m exceeds every self-made re-anchor): the cap governs again
  if (camUncapped && err < 25) camUncapped = false;
  // skip only when error and velocity are both ~0: the rest threshold replaced the juddering deadband
  if (err < 0.05 && Math.hypot(camVel[0], camVel[1]) < 0.25) return;
  // smoothTime 0.32 s: lag ~323 ms median on the judged drive, offset p95 ~5 px at z17
  const sx = camSmoothDamp(cx, tx, camVel[0], 0.32, dt), sy = camSmoothDamp(cy, ty, camVel[1], 0.32, dt);
  camVel = [sx[1], sy[1]];
  let nx = sx[0], ny = sy[0];
  // the cap is relative to speed: travel clamps to (20 + lastFixSpd), velocity left as computed
  const step = Math.hypot(nx - cx, ny - cy), maxStep = (20 + lastFixSpd) * dt;
  if (!camUncapped && step > maxStep) { const k = maxStep / step; nx = cx + (nx - cx) * k; ny = cy + (ny - cy) * k; }
  map.jumpTo({ center: [nx / MLNG, ny / MLAT] });
}
// the re-centre button exists only while suspended (location on, position known, follow yielded); re-synced every tick
/** @returns {void} */
function syncCentreBtn() { const b = $('centreBtn'); if (b) b.classList.toggle('hidden', !(watchId != null && followPaused && !!dispPos)); }
// re-engage from rest: the spring is the ease back (no snap), cap-exempt until under 25 m
/** @returns {void} */
function resumeFollow() { if (watchId == null || !followPaused) return; followPaused = false; camVel = [0, 0]; camBVel = 0; camUncapped = true; syncCentreBtn(); startRenderLoop(); }
onMapReady(() => map.on('dragstart', () => { followPaused = true; syncCentreBtn(); }));
// follow suspension also listens to the pointer stream: followCam's per-frame panBy eats the drag gesture, so dragstart almost never fires
// the press itself suspends (map movable from the first pixel); the >10 px rule remains as backstop

onMapReady(() => { const c = map.getCanvas(); let press = /** @type {{x: number, y: number, id: number}|null} */ (null); // {x, y, id} - the ONE pointer that pressed the canvas
  // multi-touch policy: only the arming pointer can suspend the follow; a second pointerdown never re-arms and its moves never count
  // the press takes the camera (no 10 px toll); the re-centre button lights in the same instant
  c.addEventListener('pointerdown', /** @type {(e: any) => void} */ (e => { if (!press) { press = { x: e.clientX, y: e.clientY, id: e.pointerId }; if (watchId != null && !followPaused) { followPaused = true; syncCentreBtn(); } } }));
  window.addEventListener('pointermove', e => { if (press && e.pointerId === press.id && !followPaused && (Math.abs(e.clientX - press.x) > 10 || Math.abs(e.clientY - press.y) > 10)) { followPaused = true; syncCentreBtn(); } });
  const release = /** @type {(e: any) => void} */ (e => { if (press && e.pointerId === press.id) press = null; }); // up and cancel release the press the same way
  window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release);
  c.addEventListener('wheel', () => { if (!followPaused) { followPaused = true; syncCentreBtn(); } }, { passive: true }); });
// HEADING-UP (Andrew): whenever location is on and the camera follows, run or not, the map rotates

// course-up: his heading points up, smoothed around the circle; under ~1 m/s the map holds its last bearing
/** @type {number|null} */
let smHeading = null;
// when the prior fix landed: the heading path is sized by the time between fixes, not fix count
let lastHeadFixAt = 0;
// the performance-clock twin of lastHeadFixAt - headCam's camera lead is measured on the frame clock
let lastHeadFixPerf = 0;
// the filter state beside smHeading (theta stays there): {om turn rate, p00..p11 covariance, gate last gated innovation}
/** @type {HeadFilter|null} */
let headF = null;
// 2a's process noise (deg^2/s^3), the replay-proven configuration; the mandated fallback on guard failure is q = 100
const HEAD_Q = 400;
// course noise falls with speed: at rest the course is stale or absent, at speed it sharpens
/** @param {number} v @returns {number} */
function headSigma(v) { return 6 + 18 / Math.max(v, 0.5); }
/** @param {number} a @param {number} b @returns {number} */
function headDelta(a, b) { return ((((b - a + 180) % 360) + 360) % 360) - 180; }
// one owner for map-frame <-> camera-frame conversion: the frames are named at every call
/** @param {number} cameraMapBearing @param {{mapBearing?: number, cameraBearing?: number}} frame @returns {number} */
function convertBearingFrame(cameraMapBearing, { mapBearing, cameraBearing }) { return mapBearing !== undefined ? headDelta(cameraMapBearing, mapBearing) : cameraMapBearing + /** @type {number} */ (cameraBearing); }
/** @param {number|null} hdg @param {number|null} speed @param {number} now @returns {void} */
function updateHeading(hdg, speed, now) {
  // state is maintained whenever location is on, not only in a run; suspended, it freezes with the camera
  if (followPaused) return;
  // a speedless fix is no evidence of motion: it takes the hold branch, the course treated as stale
  const spd = (typeof speed === 'number' && isFinite(speed)) ? speed : 0;
  // no course here: a stopped state's turn rate must still decay, or headCam extrapolates it forever
  if (typeof hdg !== 'number' || isNaN(hdg)) {
    if (headF && smHeading !== null && spd < 1) { const dt = Math.min(3, Math.max(0.05, (now - lastHeadFixAt) / 1000)); lastHeadFixAt = now; lastHeadFixPerf = performance.now(); headF.om *= Math.pow(0.5, dt); headF.gate = 0; }
    return;
  }
  if (smHeading === null || !headF) { smHeading = hdg; headF = { om: 0, p00: headSigma(spd) ** 2, p01: 0, p10: 0, p11: 900, gate: 0 }; lastHeadFixAt = now; lastHeadFixPerf = performance.now(); return; }
  // the clamp is the smoother's (inert on the real drives); it bounds the predict after a long silence
  const dt = Math.min(3, Math.max(0.05, (now - lastHeadFixAt) / 1000)); lastHeadFixAt = now; lastHeadFixPerf = performance.now();
  // under ~1 m/s the course is unreliable: theta holds, the rate decays, no reverse-specific handling exists
  if (spd < 1) { headF.om *= Math.pow(0.5, dt); headF.gate = 0; return; }
  // the heading filter carries turn rate as state: steady turns have no lag, and a step classifies within two fixes
  const q = HEAD_Q;
  const p00 = headF.p00 + dt * (headF.p10 + headF.p01) + dt * dt * headF.p11 + q * dt ** 3 / 3;
  const p01 = headF.p01 + dt * headF.p11 + q * dt * dt / 2;
  const p10 = headF.p10 + dt * headF.p11 + q * dt * dt / 2;
  const p11 = headF.p11 + q * dt;
  const y = headDelta(smHeading + headF.om * dt, hdg);
  let R = headSigma(spd) ** 2, S = p00 + R;
  if (Math.abs(y) > 3 * Math.sqrt(S)) { // the soft gate: a lone large innovation is probably noise - down-weight it ninefold...
    // a second consecutive same-sign innovation is a manoeuvre, not noise (the step escape): accept at normal R
    if (!(headF.gate !== 0 && (y > 0) === (headF.gate > 0))) { R *= 9; S = p00 + R; }
    headF.gate = y;
  } else headF.gate = 0;
  const K0 = p00 / S, K1 = p10 / S;
  smHeading = smHeading + headF.om * dt + K0 * y;
  // the turn-rate clamp: a plow turns slowly - anything faster is a course step, its overshoot bounded
  headF.om = Math.max(-40, Math.min(40, headF.om + K1 * y));
  headF.p00 = (1 - K0) * p00; headF.p01 = (1 - K0) * p01; headF.p10 = p10 - K1 * p00; headF.p11 = p11 - K1 * p01;
}
// heading-up applies per render tick with the pan: an easeTo would be cancelled by the next panBy, starving the rotation
let lastHeadAt = 0;
/** @param {number} now @returns {void} */
function headCam(now) {
  // no-map guard; the bearing spring zeroes whenever headCam is not the owner, so re-engages start from rest
  if (!map || watchId == null || followPaused || smHeading === null) { lastHeadAt = now; camBVel = 0; return; }
  const cameraMapBearing = map.getBearing();
  // the camera reads theta + omega * h (the rate leads between fixes, capped at 1 s)
  const h = lastHeadFixPerf ? Math.min(1, Math.max(0, (performance.now() - lastHeadFixPerf) / 1000)) : 0;
  const tgt = smHeading + (headF ? headF.om : 0) * h;
  const cameraBearing = convertBearingFrame(cameraMapBearing, { mapBearing: tgt });
  const dt = Math.min(100, Math.max(1, now - (lastHeadAt || now))) / 1000; lastHeadAt = now;
  // the rest threshold replaces the deadband: skip only when error and velocity are ~0, never parking mid-swing
  if (Math.abs(cameraBearing) < 0.02 && Math.abs(camBVel) < 0.5) return;
  // smoothTime 0.22 s (bearing step 10.18 -> 4.50 deg at parity); no slew cap - simulated and rejected
  const [nextCameraBearing, velocity] = camSmoothDamp(0, cameraBearing, camBVel, 0.22, dt);
  camBVel = velocity;
  map.jumpTo({ bearing: convertBearingFrame(cameraMapBearing, { cameraBearing: nextCameraBearing }) });
}
// no-map tolerance as pushGps: a map-less finish must reach its transaction, not throw here
/** @returns {void} */
function northUp() { smHeading = null; camBVel = 0; if (!map) return; if (Math.abs(map.getBearing()) > 0.5) map.easeTo({ bearing: 0, duration: 400 }); }
// ===== POSITION FILTER ===== a Kalman filter (position plus velocity) weighing fixes by accuracy: wander discounted, steady motion tracked
/** @type {KfState|null} */
let kf = null; // {ox, oy, at, x:{p,v,a,b,c}, y:{...}} - a/b/c are the axis covariance terms
/** @typedef {KfState & {sample?:number[], leg?:number[], span?:number, pace?:number, resolved?:boolean, established?:boolean}} RecordingState */
/** @type {RecordingState|null} */
let kfRec = null; // the recording filter: fed only by committed fixes, so a rejected point can never leak into a recorded one
const GPS_JUMP_M = 75;
const GPS_CONFIRM_MS = 1000; // a confirming fix must be measured at least this long after the candidate: one measurement delivered twice confirms nothing
const GPS_GAP_MS = 10000; // a far fix measured this long after the last one is a reacquisition, not travel: it must confirm like one
const GPS_SPEED_MPS = 30; // faster than any real travel between fixes: a farther leg in less time is a jump, not a drive
let recCand = /** @type {{ll:number[], stamp:number, acc:number, spd?:number|null, sparse?:boolean}|null} */ (null); // unconfirmed position and eligibility for continuous travel
let sparseFrom = /** @type {{ll:number[], stamp:number, legMs?:number}|null} */ (null);
/** @param {number[]} a @param {number[]} b @param {number[]} c @param {number} first @param {number} second @param {number} tolerance */
function continuesLeg(a, b, c, first, second, tolerance) {
  if (first <= 0 || second < GPS_CONFIRM_MS || second >= GPS_GAP_MS) return false;
  const next = distM(b, c);
  if (next <= tolerance || next * 1000 > GPS_SPEED_MPS * second) return false;
  const scale = second / first;
  const expected = [b[0] + (b[0] - a[0]) * scale, b[1] + (b[1] - a[1]) * scale];
  return distM(expected, c) <= tolerance;
}
let gpsRunSeen = 0; // the run the anchor and pending evidence belong to: a different run lapses both at its first fix
let recUnc = false; // uncertainty from a weak fix or suspect leg: while it stands, displacement must prove itself
let lastGoodAcc = 0; // the committed anchor's reported accuracy: the return envelope reads both fixes' accuracy, not one
/** @returns {void} */
function gpsRecReset() { sparseFrom = null; recCand = null; recUnc = false; kfRec = null; } // pending evidence belongs to one run on one route: boundaries clear it whole
let lastGoodTs = 0; // the last trusted fix's MEASUREMENT stamp: protection derives from measurement time, never from callback or display timers
const KF_Q = 0.5; // process noise: how much real acceleration to expect between fixes
/** @param {number} z @param {KfAxis} ax @param {number} dt @param {number} R @returns {void} */
function kfAxis(z, ax, dt, R) {
  ax.p += ax.v * dt; // predict: coast on the estimated velocity
  const a = ax.a + 2 * dt * ax.b + dt * dt * ax.c + KF_Q * dt ** 4 / 4;
  const b = ax.b + dt * ax.c + KF_Q * dt ** 3 / 2;
  const c = ax.c + KF_Q * dt * dt;
  const y = z - ax.p, S = a + R, K0 = a / S, K1 = b / S; // gain: high when the motion model is unsure or the fix is precise
  ax.p += K0 * y; ax.v += K1 * y;
  ax.a = (1 - K0) * a; ax.b = (1 - K0) * b; ax.c = c - K1 * b;
}
/** @param {KfState|null} st @param {number[]} ll @param {number} acc @param {number} now
 * @returns {{st: KfState, est: number[], snap: boolean}} */
function kfStep(st, ll, acc, now) { // one filter step over a caller-held state: shared math, separate streams
  const zx = ll[1] * MLNG, zy = ll[0] * MLAT, R = Math.max(acc, 5) ** 2;
  if (st) {
    const dt0 = (now - st.at) / 1000;
    if (dt0 > 10 || Math.hypot(zx - st.ox - st.x.p, zy - st.oy - st.y.p) > GPS_JUMP_M) st = null; // reacquisition: a long silence or a far jump voids the motion model
  }
  if (!st) { st = { ox: zx, oy: zy, at: now, atF: performance.now(), x: { p: 0, v: 0, a: R, b: 0, c: 4 }, y: { p: 0, v: 0, a: R, b: 0, c: 4 } }; return { st, est: ll.slice(), snap: true }; }
  const dt = Math.min(Math.max((now - st.at) / 1000, 0.05), 5); st.at = now;
  kfAxis(zx - st.ox, st.x, dt, R); kfAxis(zy - st.oy, st.y, dt, R);
  st.atF = performance.now();
  const est = [(st.oy + st.y.p) / MLAT, (st.ox + st.x.p) / MLNG];
  return { st, est, snap: false };
}
/** @param {RecordingState|null} st @param {number[]} ll @param {number} acc @param {number} now @param {number|null|undefined} speed */
function recordStep(st, ll, acc, now, speed) {
  let dx = 0, dy = 0, span = 0, reverse = false, pace = 0, resolved = false;
  if (st && st.sample && (speed == null || (speed >= GPS_STILL_MPS && speed <= GPS_SPEED_MPS))) {
    const dt = (now - st.at) / 1000;
    dx = (ll[1] - st.sample[1]) * MLNG;
    dy = (ll[0] - st.sample[0]) * MLAT;
    const leg = Math.hypot(dx, dy);
    resolved = speed != null && dt >= 1 && leg > acc && Math.abs(leg - speed * dt) <= acc;
    // Short steps need consistent pace and a sustained approach before a turn can reset the filter.
    const consistent = leg >= GPS_STILL_MPS * dt && (speed == null || Math.abs(leg - speed * dt) <= leg * 0.25);
    if (dt >= 0.5 && dt < 10 && leg <= GPS_SPEED_MPS * dt && (resolved || consistent)) {
      dx /= leg; dy /= leg;
      pace = speed ?? leg / dt;
      const alignment = st.leg ? dx * st.leg[0] + dy * st.leg[1] : 0;
      const prior = st.span ?? 0;
      const steady = st.pace && Math.abs(leg / dt - st.pace) <= st.pace * 0.25;
      const approach = steady && prior >= 2 * acc && prior > 2 * leg;
      reverse = alignment < -0.8 && !!((resolved && st.resolved) || approach);
      span = leg + (steady && alignment > 0.9 ? prior : 0);
    } else { dx = 0; dy = 0; }
  }
  // Two distinct committed measurements settle the timestamp even when every step is smaller than the accuracy radius.
  const established = !!st && (st.established === true || now > st.at);
  const rec = kfStep(reverse ? null : st, ll, acc, now);
  const state = /** @type {RecordingState} */ (rec.st);
  state.established = established;
  state.sample = ll;
  state.leg = dx || dy ? [dx, dy] : undefined;
  state.span = span; state.pace = pace; state.resolved = span > 0 && resolved;
  if (reverse) { state.x.v = pace * dx; state.y.v = pace * dy; }
  return rec;
}
/** @param {number[]} ll @param {number} acc @param {number} now @returns {{est: number[], snap: boolean}} */
function kfUpdate(ll, acc, now) { const r = kfStep(kf, ll, acc, now); kf = r.st; return { est: r.est, snap: r.snap }; }
// the estimate extrapolated along its own velocity, capped at 2.5 s: between fixes the dot coasts instead of freezing
/** @returns {number[]|null} */
function kfPredict() { if (!kf) return null; const h = Math.min(Math.max((performance.now() - kf.atF) / 1000, 0), 2.5); return [(kf.oy + kf.y.p + kf.y.v * h) / MLAT, (kf.ox + kf.x.p + kf.x.v * h) / MLNG]; }
// ===== FACING ===== one funnel for every facing source, smoothed around the circle so the beam never snaps
let facingDeg = /** @type {number|null} */ (null), lastCourseAt = 0, compassOn = false;
// beamDeg is the beam's RENDERED angle: a spring chases facingDeg every frame, so turns sweep continuously and land at rest
let beamDeg = /** @type {number|null} */ (null), beamVel = 0, lastBeamAt = 0;
/** @param {number} now @returns {void} */
function beamTick(now) {
  if (facingDeg == null) { beamDeg = null; beamVel = 0; lastBeamAt = now; return; }
  if (beamDeg == null) { beamDeg = facingDeg; beamVel = 0; lastBeamAt = now; return; } // first sighting: start on the heading, never sweep to it
  const dt = Math.min(100, Math.max(1, now - lastBeamAt)) / 1000; lastBeamAt = now;
  if (Math.abs(headDelta(beamDeg, facingDeg)) < 0.02 && Math.abs(beamVel) < 0.5) { if (beamDeg !== facingDeg) { beamDeg = facingDeg; beamVel = 0; } return; } // at rest: land exactly and stop (headCam's rest rule)
  const r = camSmoothDampAngle(beamDeg, facingDeg, beamVel, 0.22, dt);
  beamDeg = ((r[0] % 360) + 360) % 360; beamVel = r[1];
}
/** @param {number} deg @param {number} [w] @returns {void} */
function setFacing(deg, w) {
  if (typeof deg !== 'number' || isNaN(deg)) return;
  const before = facingDeg;
  facingDeg = facingDeg === null ? deg : ((facingDeg + headDelta(facingDeg, deg) * (w || 0.3)) % 360 + 360) % 360;
  if (watchId != null && dispPos && (before === null || Math.abs(headDelta(before, facingDeg)) > 1.5)) pushGps();
}
// the orientation handler is a stable reference so stopGps can remove it (a per-start closure never was)
let compassHandler = /** @type {((e: any) => void)|null} */ (null), compassGen = 0;
/** @returns {void} */
function startCompass() {
  if (compassOn) return;
  if (!compassHandler) compassHandler = e => {
    let deg = null;
    if (typeof e.webkitCompassHeading === 'number') deg = e.webkitCompassHeading; // iOS: degrees clockwise from north, ready to use
    else if (e.absolute && typeof e.alpha === 'number') deg = (360 - e.alpha) % 360;
    if (deg === null || Date.now() - lastCourseAt < 3000) return; // while the course is fresh it outranks the compass
    setFacing(deg, 0.25);
  };
  const gen = compassGen;
  const listen = () => { if (gen !== compassGen) return; compassOn = true;
    window.addEventListener('deviceorientationabsolute', /** @type {(e: any) => void} */ (compassHandler), true); window.addEventListener('deviceorientation', /** @type {(e: any) => void} */ (compassHandler), true); };
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().then(r => { if (r === 'granted') listen(); }).catch(noop);
  else listen();
}
/** @returns {void} */
function stopCompass() { compassGen++; if (compassHandler) { window.removeEventListener('deviceorientationabsolute', compassHandler, true); window.removeEventListener('deviceorientation', compassHandler, true); } compassOn = false; }
// ===== RAW FIX LOG ===== every fix captured before any gate, raw beside filtered; on-device, inside his backup, nowhere else
let fixLog = /** @type {FixLogSession[]} */ ([]), fixLogSession = /** @type {FixLogSession|null} */ (null), fixLogCount = 0;
// records only while this flag is on: runtime-only, off at boot, never stored; the gate is fixLogRaw
let fixLogEnabled = false;
/** @returns {boolean} */
function fixLogIsEnabled() { return fixLogEnabled; }
// flipping off stops recording at the next fix without closing the session or touching the stored log
/** @param {boolean} on @returns {void} */
function fixLogSetEnabled(on) { fixLogEnabled = !!on; }
// ===== the fix log's form (e3): a lossless packed encoding at the storage boundary; decoder accepts e3 and plain records
const _fxDv = new DataView(new ArrayBuffer(8));
/** @param {number} x @returns {bigint} */
function _fxBits(x) { _fxDv.setFloat64(0, x); return _fxDv.getBigInt64(0); }
/** @param {bigint} b @returns {number} */
function _fxUnbits(b) { _fxDv.setBigInt64(0, b); return _fxDv.getFloat64(0); }
/** @param {number} x @returns {bigint} */
function _fxUBits(x) { _fxDv.setFloat64(0, x); return _fxDv.getBigUint64(0); }
/** @param {bigint} b @returns {number} */
function _fxUUnbits(b) { _fxDv.setBigUint64(0, b & 0xFFFFFFFFFFFFFFFFn); return _fxDv.getFloat64(0); }
/** @param {any} x @returns {x is number} */
function _fxFin(x) { return typeof x === 'number' && isFinite(x); }
/** @param {any} v @returns {v is number} */
function _fxMuExact(v) { return _fxFin(v) && Math.round(v * 1e6) / 1e6 === v; } // an output position survives micro-degree delta encoding exactly
/** @param {any} v @returns {v is number} */
function _fxHtExact(v) { return _fxFin(v) && Math.round(v * 10) / 10 === v; } // an output heading survives tenths delta encoding exactly
const _FX_LIM = 1n << 53n;
/** @param {number} a @param {number} b @returns {bigint|null} */
function _fxDelta(a, b) { // the signed difference of two doubles' bit patterns, or null when it cannot ride exactly
  let d = _fxUBits(a) - _fxUBits(b);
  if (d > (1n << 63n)) d -= (1n << 64n); else if (d < -(1n << 63n)) d += (1n << 64n);
  return (d <= _FX_LIM && d >= -_FX_LIM) ? d : null;
}
/** @returns {FxWriter} */
function _FxWriter() { return { b: [], u8(v) { this.b.push(v & 255); }, uv(v) { while (v > 127n) { this.b.push(Number(v & 127n) | 128); v >>= 7n; } this.b.push(Number(v)); }, sv(n) { this.uv(n >= 0n ? n * 2n : -n * 2n - 1n); } }; }
/** @param {number[]} bytes @returns {FxReader} */
function _FxReader(bytes) { return { b: bytes,
  i: 0,
  u8() { if (this.i >= this.b.length) throw new Error('fx eof'); return this.b[this.i++]; },
  uv() { let v = 0n, s = 0n; for (;;) { const c = this.u8(); v |= BigInt(c & 127) << s; if (!(c & 128)) return v; s += 7n; if (s > 70n) throw new Error('fx varint'); } },
  sv() { const u = this.uv(); return (u & 1n) === 0n ? u / 2n : -(u + 1n) / 2n; } };
}
/** @param {number[]} bytes @returns {string} */
function _fxPack7(bytes) { let out = '', acc = 0, nb = 0; for (let i = 0; i < bytes.length; i++) { acc = (acc << 8) | bytes[i]; nb += 8; while (nb >= 7) { nb -= 7; out += String.fromCharCode(0x100 + ((acc >> nb) & 127)); } acc &= (1 << nb) - 1; } if (nb > 0) out += String.fromCharCode(0x100 + ((acc << (7 - nb)) & 127)); return out; }
/** @param {string} f @param {number} nbytes @returns {number[]} */
function _fxUnpack7(f, nbytes) { const bytes = []; let acc = 0, nb = 0; for (let i = 0; i < f.length; i++) { const v = f.charCodeAt(i) - 0x100; if (v < 0 || v > 127) throw new Error('fx pack char'); acc = (acc << 7) | v; nb += 7; while (nb >= 8) { nb -= 8; bytes.push((acc >> nb) & 255); } acc &= (1 << nb) - 1; if (bytes.length > nbytes) throw new Error('fx pack overflow'); } if (bytes.length !== nbytes) throw new Error('fx pack length'); return bytes; }
// the delta state an entry leaves for the next entry's encoding (nulls where a field cannot anchor)
/** @param {FixLogEntry} e @returns {FxState} */
function _fxState(e) {
  return { ts: _fxFin(e[0]) ? e[0] : null,
    latB: _fxFin(e[1]) ? _fxUBits(e[1]) : null,
    lngB: _fxFin(e[2]) ? _fxUBits(e[2]) : null,
    accB: _fxFin(e[3]) ? _fxUBits(e[3]) : null,
    spdB: _fxFin(e[4]) ? _fxUBits(e[4]) : null,
    hdgB: _fxFin(e[5]) ? _fxUBits(e[5]) : null,
    out: Array.isArray(e[6]) ? e[6] : null,
    run: _fxFin(e[7]) ? e[7] : 0 };
}
/** @param {FxWriter} w @param {number|null} v @param {bigint|null|undefined} prevB @returns {void} */
function _fxScalarW(w, v, prevB) { // one raw leaf (acc/spd/hdg): null tag, bit-pattern delta, or absolute pattern
  if (!_fxFin(v)) { w.u8(0); return; }
  const p = _fxUBits(v);
  if (prevB !== null && prevB !== undefined) { const d = _fxDelta(v, _fxUUnbits(prevB)); if (d !== null) { w.u8(1); w.sv(d); return; } }
  w.u8(2); w.uv(p);
}
/** @param {FxReader} r @param {bigint|null|undefined} prevB @returns {number|null} */
function _fxScalarR(r, prevB) {
  const t = r.u8();
  if (t === 0) return null;
  if (t === 1) { if (prevB === null || prevB === undefined) throw new Error('fx scalar base'); return _fxUUnbits(prevB + r.sv()); }
  if (t === 2) return _fxUUnbits(r.uv());
  throw new Error('fx scalar tag');
}
// append an entry's bytes, returning the state the next chains from: the one encoder all follow
/** @param {FxWriter} w @param {FixLogEntry} e @param {FxState|null} st @returns {FxState} */
function _fxEncEntry(w, e, st) {
  const out = Array.isArray(e[6]) ? e[6] : null;
  let key = !st || st.latB === null || st.lngB === null || !_fxFin(e[1]) || !_fxFin(e[2]) || !Number.isInteger(e[0]) || !Number.isInteger(st.ts);
  let dLat = null, dLng = null;
  if (!key) { dLat = _fxDelta(/** @type {number} */ (e[1]), _fxUUnbits(/** @type {bigint} */ (/** @type {FxState} */ (st).latB)));
    dLng = _fxDelta(/** @type {number} */ (e[2]), _fxUUnbits(/** @type {bigint} */ (/** @type {FxState} */ (st).lngB))); if (dLat === null || dLng === null) key = true; }
  // a backwards timestamp cannot ride the unsigned gap varint - the entry keyframes instead
  if (!key && /** @type {number} */ (e[0]) < /** @type {number} */ (/** @type {FxState} */ (st).ts)) key = true;
  let outFull = false;
  if (out) {
    outFull = key || !st || !st.out;
    if (!outFull) {
      const p = /** @type {(number|null)[]} */ (/** @type {FxState} */ (st).out);
      for (let k = 0; k < 4 && !outFull; k++) if (!_fxMuExact(out[k]) || !_fxMuExact(p[k])) outFull = true;
      if (!outFull && (out[4] === null || out[4] === undefined) !== (p[4] === null || p[4] === undefined)) outFull = true;
      if (!outFull && out[4] !== null && out[4] !== undefined && (!_fxHtExact(out[4]) || !_fxHtExact(p[4]))) outFull = true;
    }
  }
  // BigInt(runV) throws on fractions and negatives corrupt the varint: this guard hardens the encoder boundary only
  const runV = (_fxFin(e[7]) && Number.isInteger(e[7]) && e[7] >= 0) ? e[7] : 0;
  const runCh = !st || runV !== st.run;
  w.u8((key ? 1 : 0) | (out ? 2 : 0) | (outFull ? 4 : 0) | (runCh ? 8 : 0));
  if (key) {
    // the absolute timestamp rides as its float64 bit pattern: integer, fractional or negative, the exact delivered value survives
    if (_fxFin(e[0])) { w.u8(1); w.uv(_fxUBits(e[0])); } else w.u8(0);
    if (_fxFin(e[1])) { w.u8(1); w.uv(_fxUBits(e[1])); } else w.u8(0);
    if (_fxFin(e[2])) { w.u8(1); w.uv(_fxUBits(e[2])); } else w.u8(0);
  } else { w.uv(BigInt(/** @type {number} */ (e[0]) - /** @type {number} */ (/** @type {FxState} */ (st).ts))); w.sv(/** @type {bigint} */ (dLat)); w.sv(/** @type {bigint} */ (dLng)); }
  _fxScalarW(w, e[3], st ? st.accB : null); _fxScalarW(w, e[4], st ? st.spdB : null); _fxScalarW(w, e[5], st ? st.hdgB : null);
  if (out) {
    if (outFull) {
      const p = out;
      if (_fxMuExact(p[0]) && _fxMuExact(p[1]) && _fxMuExact(p[2]) && _fxMuExact(p[3]) && (p[4] === null || p[4] === undefined || _fxHtExact(p[4]))) {
        w.u8(0);
        for (let k = 0; k < 4; k++) w.sv(BigInt(Math.round(/** @type {number} */ (p[k]) * 1e6)));
        if (p[4] === null || p[4] === undefined) w.u8(0); else { w.u8(1); w.sv(BigInt(Math.round(p[4] * 10))); }
      } else {
        w.u8(1);
        for (let k = 0; k < 4; k++) { if (_fxFin(p[k])) { w.u8(1); w.uv(_fxUBits(/** @type {number} */ (p[k]))); } else w.u8(0); }
        if (_fxFin(p[4])) { w.u8(1); w.uv(_fxUBits(p[4])); } else w.u8(0);
      }
    } else {
      const p = /** @type {(number|null)[]} */ (/** @type {FxState} */ (st).out);
      for (let k = 0; k < 4; k++) w.sv(BigInt(Math.round(/** @type {number} */ (out[k]) * 1e6) - Math.round(/** @type {number} */ (p[k]) * 1e6)));
      if (out[4] === null || out[4] === undefined) w.u8(0); else { w.u8(1); w.sv(BigInt(Math.round(/** @type {number} */ (out[4]) * 10) - Math.round(/** @type {number} */ (p[4]) * 10))); }
    }
  }
  if (runCh) w.uv(BigInt(runV));
  return _fxState(e);
}
/** @param {FxReader} r @param {FxState|null} st @returns {{e: FixLogEntry, st: FxState}} */
function _fxDecEntry(r, st) { // read one entry back to its absolute in-memory form; throws on any structural fault (the caller ends the session there)
  const fl = r.u8(), key = !!(fl & 1), hasOut = !!(fl & 2), outFull = !!(fl & 4), runCh = !!(fl & 8);
  let ts, lat, lng;
  if (key) {
    ts = r.u8() === 1 ? _fxUUnbits(r.uv()) : null;
    lat = r.u8() === 1 ? _fxUUnbits(r.uv()) : null;
    lng = r.u8() === 1 ? _fxUUnbits(r.uv()) : null;
  } else {
    if (!st || st.latB === null || st.lngB === null || !Number.isInteger(st.ts)) throw new Error('fx delta base');
    ts = /** @type {number} */ (st.ts) + Number(r.uv());
    lat = _fxUUnbits(st.latB + r.sv());
    lng = _fxUUnbits(st.lngB + r.sv());
  }
  const acc = _fxScalarR(r, st ? st.accB : null), spd = _fxScalarR(r, st ? st.spdB : null), hdg = _fxScalarR(r, st ? st.hdgB : null);
  let out = /** @type {[number|null, number|null, number|null, number|null, number|null]|null} */ (null);
  if (hasOut) {
    if (outFull) {
      const t = r.u8();
      if (t === 0) { out = [0, 0, 0, 0, null]; for (let k = 0; k < 4; k++) out[k] = Number(r.sv()) / 1e6; out[4] = r.u8() === 1 ? Number(r.sv()) / 10 : null; }
      else if (t === 1) { out = [null, null, null, null, null]; for (let k = 0; k < 4; k++) out[k] = r.u8() === 1 ? _fxUUnbits(r.uv()) : null; out[4] = r.u8() === 1 ? _fxUUnbits(r.uv()) : null; }
      else throw new Error('fx out form');
    } else {
      if (!st || !st.out) throw new Error('fx out base');
      const p = st.out; out = [0, 0, 0, 0, null];
      for (let k = 0; k < 4; k++) out[k] = (Math.round(/** @type {number} */ (p[k]) * 1e6) + Number(r.sv())) / 1e6;
      out[4] = r.u8() === 1 ? (Math.round(/** @type {number} */ (p[4]) * 10) + Number(r.sv())) / 10 : null;
    }
  }
  const run = runCh ? Number(r.uv()) : (st ? st.run : 0);
  const e = /** @type {FixLogEntry} */ ([ts, lat, lng, acc, spd, hdg, /** @type {[number|null, number|null, number|null, number|null, number|null]|null} */ (out), run]);
  return { e, st: _fxState(e) };
}
/** @param {FixLogSession[]} sessions @returns {FixLogRecord} */
function fixLogEncodeSessions(sessions) { return { e: 3,
  s: sessions.map(s => { const w = _FxWriter(); let st = null; for (const e of s.f) st = _fxEncEntry(w, e, st); return { v: s.v, t0: s.t0, n: s.f.length, b: w.b.length, f: _fxPack7(w.b) }; }) };
}
// any stored or backup value -> the absolute sessions, through the one lens; a non-log decodes to []
/** @param {any} parsed @returns {FixLogSession[]} */
function fixLogDecodeSessions(parsed) {
  /** @param {any} x @returns {number|null} */
  const numOrNull = x => (typeof x === 'number' && isFinite(x)) ? x : null;
  const sessions = /** @type {FixLogSession[]} */ ([]);
  /** @param {any} s @param {FixLogEntry[]} fixes @returns {void} */
  const pushS = (s, fixes) => { if (fixes.length) sessions.push({ v: typeof s.v === 'string' ? s.v : '', t0: Number.isFinite(s.t0) ? s.t0 : 0, f: fixes }); };
  if (Array.isArray(parsed)) { // the v1 form: absolute entries, the 1.189 lens verbatim
    for (const s of parsed) {
      if (!s || typeof s !== 'object' || Array.isArray(s) || !Array.isArray(s.f)) continue;
      const fixes = /** @type {FixLogEntry[]} */ ([]);
      for (const e of s.f) {
        if (!Array.isArray(e) || e.length < 6) continue;
        const out = (Array.isArray(e[6]) && e[6].length === 5) ? /** @type {[number|null, number|null, number|null, number|null, number|null]} */ (e[6].map(numOrNull)) : null;
        fixes.push([numOrNull(e[0]), numOrNull(e[1]), numOrNull(e[2]), numOrNull(e[3]), numOrNull(e[4]), numOrNull(e[5]), out, Number.isFinite(e[7]) ? e[7] : 0]);
      }
      pushS(s, fixes);
    }
    return sessions;
  }
  if (parsed && typeof parsed === 'object' && parsed.e === 3 && Array.isArray(parsed.s)) {
    for (const s of parsed.s) {
      if (!s || typeof s !== 'object' || Array.isArray(s) || typeof s.f !== 'string' || !Number.isInteger(s.n) || s.n < 0 || !Number.isInteger(s.b) || s.b < 0) continue;
      const fixes = /** @type {FixLogEntry[]} */ ([]);
      try {
        const r = _FxReader(_fxUnpack7(s.f, s.b));
        let st = null;
        for (let i = 0; i < s.n; i++) { const d = _fxDecEntry(r, st); fixes.push(d.e); st = d.st; }
        // the stream is consumed exactly: a length or count lie ends the session, never trusting a prefix
        if (r.i !== s.b) throw new Error('fx trailing');
      } catch (err) { continue; } // a broken packed session is dropped whole (see the e3 note) — never the boot, never the other sessions
      pushS(s, fixes);
    }
  }
  return sessions;
}
// the account lives in a WeakMap, never on the session object, so sessions keep their shape for readers
const _fxAcct = /** @type {WeakMap<FixLogSession,{b: number, bl: number[]}>} */ (new WeakMap());
// (re)build the account by running the encoder into a scratch writer: it can never drift from storage
/** @param {FixLogSession} s @returns {void} */
function _fxMeasure(s) {
  const w = _FxWriter(); let st = null; const bl = [];
  for (const e of s.f) { const before = w.b.length; st = _fxEncEntry(w, e, st); bl.push(w.b.length - before); }
  _fxAcct.set(s, { b: w.b.length, bl });
}
// the record's estimated length from the byte accounts (7 bits per character plus shells), deliberately rounded up
/** @returns {number} */
function fixLogEstChars() {
  let t = 48;
  for (const s of fixLog) { const a = _fxAcct.get(s); t += 80 + Math.ceil((a ? a.b : 0) * 8 / 7); }
  return t;
}
try { fixLog = fixLogDecodeSessions(parseJ(lsGet(LS.fixlog), []));
for (const s of fixLog) { fixLogCount += s.f.length; _fxMeasure(s); } } catch (e) { fixLog = [];
fixLogCount = 0;
} // a damaged log record costs the debug history, never the boot
// the caps (at open and every append): oldest sessions evict whole; a lone over-cap session head-trims, newest surviving
/** @returns {void} */
function fixLogTrim() {
  // a session that arrived without its byte account is measured before any cap is judged on it
  for (const s of fixLog) if (!_fxAcct.has(s)) _fxMeasure(s);
  while (fixLogCount > FIXLOG_MAX && fixLog.length) {
    const s = fixLog[0];
    // a LONE session is head-trimmed, live or not; the new head is re-measured in keyframe form, never allowance-bumped
    if (fixLog.length === 1) { const drop = s.f.length - FIXLOG_MAX; if (drop > 0) { s.f.splice(0, drop);
      const a = /** @type {{b: number, bl: number[]}} */ (_fxAcct.get(s)); const rb = a.bl.splice(0, drop); let rs = 0; for (const x of rb) rs += x; a.b = Math.max(0, a.b - rs);
      if (s.f.length) { const w = _FxWriter(); _fxEncEntry(w, s.f[0], null); a.b += w.b.length - (a.bl[0] || 0); a.bl[0] = w.b.length; } else a.b = 0; fixLogCount -= drop; } break; }
    fixLogCount -= s.f.length; fixLog.shift();
  }
  while (fixLogEstChars() > FIXLOG_MAX_CHARS && fixLog.length) {
    const s = fixLog[0];
    if (fixLog.length === 1) {
      if (!s.f.length) break;
      const a = /** @type {{b: number, bl: number[]}} */ (_fxAcct.get(s));
      // one drop per trim, walked 128 characters past the excess: under the cap in a single pass
      let drop = 0, rs = 0; const excess = fixLogEstChars() - FIXLOG_MAX_CHARS + 128;
      // the drop judges the aggregate packed size (as fixLogEstChars reads it): per-entry ceilings over-count and stop short
      const share = () => Math.ceil(a.b * 8 / 7) - Math.ceil(Math.max(0, a.b - rs) * 8 / 7);
      while (drop < s.f.length && share() < excess) { rs += (a.bl[drop] || 0); drop++; }
      if (!drop) break;
      s.f.splice(0, drop);
      a.bl.splice(0, drop);
      a.b = Math.max(0, a.b - rs);
      if (s.f.length) { const w = _FxWriter(); _fxEncEntry(w, s.f[0], null); a.b += w.b.length - (a.bl[0] || 0); a.bl[0] = w.b.length; } else a.b = 0;
      fixLogCount -= drop;
      break;
    }
    fixLogCount -= s.f.length; fixLog.shift();
  }
}
fixLogTrim(); // a log written under a larger cap (or planted) is bounded at load too
/** @returns {void} */
function fixLogOpen() { if (!fixLogEnabled) return;
try { fixLogSession = { v: ($('ver') ? $('ver').textContent.trim() : ''), t0: Date.now(), f: [] };
_fxAcct.set(fixLogSession, { b: 0, bl: [] });
fixLog.push(fixLogSession);
fixLogTrim();
markDirty('fixlog');
} catch (e) { fixLogSession = null;
} }
// the fix, before any gate: returns the live entry for fixLogOut or null, faults silent to GPS
/** @param {GeolocationPosition} pos @returns {FixLogEntry|null} */
function fixLogRaw(pos) {
  try {
    if (!fixLogEnabled) return null; // THE gate - off means the fix is never recorded and the log's storage is never touched
    // the switch may have been flipped on mid-watch: open the session now, so recording starts with THIS fix
    if (!fixLogSession) fixLogOpen();
    if (!fixLogSession) return null;
    const c = /** @type {GeolocationCoordinates} */ (pos.coords || {});
    const e = /** @type {FixLogEntry} */ ([typeof pos.timestamp === 'number' ? pos.timestamp : null, c.latitude, c.longitude,
      c.accuracy != null ? c.accuracy : null, c.speed != null ? c.speed : null, c.heading != null ? c.heading : null, null, runStart || 0]);
    const f = fixLogSession.f, w = _FxWriter();
    _fxEncEntry(w, e, f.length ? _fxState(f[f.length - 1]) : null); // measure the entry through the one encoder, so its byte account is exact
    let a = _fxAcct.get(fixLogSession); if (!a) { a = { b: 0, bl: [] }; _fxAcct.set(fixLogSession, a); }
    f.push(e); a.bl.push(w.b.length); a.b += w.b.length; fixLogCount++; fixLogTrim(); markDirty('fixlog');
    return e;
  } catch (err) { return null; }
}
// the same fix after the estimator: gpsPos is the filtered position, dispPos the display's, smHeading the course
/** @param {FixLogEntry|null} e @returns {void} */
function fixLogOut(e) {
  try {
    if (!e) return;
    e[6] = [+/** @type {number[]} */ (gpsPos)[0].toFixed(6), +/** @type {number[]} */ (gpsPos)[1].toFixed(6),
      dispPos ? +dispPos[0].toFixed(6) : null, dispPos ? +dispPos[1].toFixed(6) : null, smHeading != null ? Math.round(smHeading * 10) / 10 : null];
    const a = fixLogSession ? _fxAcct.get(fixLogSession) : null;
    if (a) { // the output grew the entry: re-measure it and correct the byte account
      const f = /** @type {FixLogSession} */ (fixLogSession).f; let idx = f.length - 1;
      if (f[idx] !== e) idx = f.lastIndexOf(e);
      if (idx >= 0 && a.bl[idx] !== undefined) { const w = _FxWriter(); _fxEncEntry(w, e, idx > 0 ? _fxState(f[idx - 1]) : null); a.b += w.b.length - a.bl[idx]; a.bl[idx] = w.b.length; }
    }
    // the output may have outgrown the character cap: re-apply the caps now, not at the next append
    fixLogTrim();
  } catch (err) {}
}
// the tail flushes on cadence; the no-session return is load-bearing: off must never mark the log dirty
/** @returns {void} */
function fixLogClose() { if (!fixLogSession) return; fixLogSession = null; markDirty('fixlog'); }
// the record lands in e3 form (the codec note at the loader); in-memory sessions stay absolute
/** @returns {StorageOutcome} */ function saveFixLog() { const ok = lsSet(LS.fixlog, JSON.stringify(fixLogEncodeSessions(fixLog))); return ok ? storeOk() : storeFail('fixlog', true); }
let spdShown = '0'; // the readout's standing value: slots double a digit mid-swap, so the DOM is never the source
/** @param {string} txt @returns {void} */
function setSpdNum(txt) { // the readout settles digit by digit instead of snapping (recipe 36)
  const el = $('spdNum'); if (!el || txt === spdShown) return;
  const prev = spdShown; spdShown = txt;
  if (el._subtleT) { clearTimeout(el._subtleT); el._subtleT = 0; }
  el.setAttribute('aria-label', txt);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.remove('animating'); el.textContent = txt; return; }
  const sameLen = prev.length === txt.length;
  el.style.setProperty('--subtle-dir', parseInt(txt, 10) >= parseInt(prev, 10) ? '1' : '-1');
  el.classList.remove('animating');
  el.replaceChildren();
  [...txt].forEach((ch, i) => {
    if (sameLen && prev[i] === ch) { el.append(ch); return; }
    const slot = document.createElement('span'); slot.className = 'subtleSlot';
    if (sameLen) { const o = document.createElement('span'); o.className = 'subtleOld'; o.setAttribute('aria-hidden', 'true'); o.textContent = prev[i]; slot.appendChild(o); }
    const n = document.createElement('span'); n.className = 'subtleNew'; n.textContent = ch; slot.appendChild(n);
    el.appendChild(slot);
  });
  void el.offsetHeight;
  el.classList.add('animating');
  el._subtleT = setTimeout(() => { el._subtleT = 0; el.classList.remove('animating'); el.textContent = txt; }, 470); // the slots collapse to plain text once the swap lands
}
/** @param {GeolocationPosition} pos @returns {void} */
function acceptFix(pos) {
  // the fix is logged BEFORE every gate below - a refused fix is recorded as delivered, with no estimator output
  const fxEnt = fixLogRaw(pos);
  const now = Date.now(); const ll = [pos.coords.latitude, pos.coords.longitude]; const acc = pos.coords.accuracy > 0 && Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 999;
  // never let a non-finite or off-Earth fix reach the smoothing, trail or coverage math
  if (!Number.isFinite(ll[0]) || !Number.isFinite(ll[1]) || Math.abs(ll[0]) > 90 || Math.abs(ll[1]) > 180) return;
  // a delayed or out-of-order callback must not move the dot, trail or coverage backwards
  if (typeof pos.timestamp === 'number' && lastFixTs && pos.timestamp < lastFixTs) return;
  const stamp = Number.isFinite(pos.timestamp) ? pos.timestamp : now; // the fix's own measurement time: every protection judgement below reads it, never the delivery clock
  const speed = pos.coords.speed;
  const spd = typeof speed === 'number' && Number.isFinite(speed) && speed >= 0 ? speed : null; // the fix's own motion report, normalized: candidates carry it as their evidence
  const redelivered = stamp <= lastFixTs; // a stamp no newer than the last delivery: the same measurement again, or a conflict at its stamp
  const recording = runStart && gpsFromRun;
  // GPS writes distance and segment markers directly, before the buffered flush.
  if (recording && PERSIST.fenced()) return;
  if (recording && activeInstanceStale()) { stopGps(true); showBanner('Recording stopped', 'Reopen the route before recording'); return; }
  if (!recording) { sparseFrom = null; recCand = null; recUnc = false; } // pending evidence belongs to a run: outside one it lapses, never into the next
  if (recording && gpsRunSeen !== runStart) { gpsRecReset(); lastGood = null; gpsRunSeen = runStart; } // a new run starts clean: the old run's anchor and pending evidence judge nothing in it
  // Ignore repeated measurements before either filter. Keep the first-anchor relocation rule.
  if (recording && redelivered && stamp === lastGoodTs && (sparseFrom || kfRec?.established)) return;
  if (recording && redelivered && recCand) return;
  if (acc > GPS_ACCURACY_M && recording) { // a weak fix raises uncertainty even when the display suppression below drops it: the doubt is real either way
    if (RUNDIST.cur.run !== runStart) RUNDIST.adopt();
    if (!redelivered) { // a redelivery raises no new doubt: the standing evidence survives it whole
      sparseFrom = null;
      if (recCand) delete recCand.sparse;
      recUnc = true;
    }
  }
  if (acc > GPS_ACCURACY_M && lastGood && now - lastGood.at < 10000) return;
  let pending = false; // this fix earns no recording: unproven, duplicate-stamped, or an excursion in progress
  let boundary = false; // this fix commits as a new segment: no distance or coverage bridges the gap before it
  let recLL = ll; // the position the recording filter is fed: under doubt, an envelope commit feeds the anchor's
  if (acc <= GPS_ACCURACY_M) {
    if (gpsAccM > GPS_ACCURACY_M || recCand) kf = null;
    if (recording && RUNDIST.cur.run !== runStart) RUNDIST.adopt(); // the anchor seed below reads the counter's adopted end, never another run's
    if (!recording) { lastGood = { ll, at: now }; lastGoodTs = stamp; lastGoodAcc = acc; }
    else {
      let freshAnchor = false;
      if (!lastGood && RUNDIST.cur.run === runStart && RUNDIST.cur.end) { // a reloaded run resumes from its durable anchor, and the revealing fix is still judged against it below
        lastGood = { ll: [RUNDIST.cur.end[0], RUNDIST.cur.end[1]], at: now }; lastGoodTs = RUNDIST.cur.end[2] * 1000; lastGoodAcc = acc; }
      else if (!lastGood) { lastGood = { ll, at: now }; lastGoodTs = stamp; lastGoodAcc = acc; freshAnchor = true; } // the run's first trusted fix is its anchor: it commits by definition
      if (!freshAnchor) {
        // every raw leg is judged from the last committed measurement before the recording filter sees it
        const dA = distM(lastGood.ll, ll), dtA = stamp - lastGoodTs;
        const envelope = acc + lastGoodAcc; // a fix inside both accuracies of the anchor is the anchor, not travel
        /** @returns {void} */
        const commit = () => { lastGood = { ll, at: now }; lastGoodTs = stamp; lastGoodAcc = acc; };
        const prior = sparseFrom;
        if (!redelivered) sparseFrom = null; // only a genuinely newer measurement consumes the continuity evidence
        if (dtA <= 0 && dA <= envelope) pending = true; // duplicate uncertainty cannot advance the anchor or recording filter
        else if (recCand) {
          if (stamp <= recCand.stamp) pending = true; // a stamp no newer than the candidate's confirms nothing, cancels nothing, replaces nothing
          else if (dA <= envelope) {
            if (recCand.sparse && stamp - recCand.stamp >= GPS_CONFIRM_MS && stamp - recCand.stamp < GPS_GAP_MS
              && !(recCand.spd != null && recCand.spd < GPS_STILL_MPS)
              && distM(recCand.ll, ll) * 1000 <= GPS_SPEED_MPS * (stamp - recCand.stamp) + acc + recCand.acc) boundary = true; // a credible return leg: an out-and-back pass, not a bounce
            else { recCand = null; recUnc = false; commit(); } // a return to the anchor cancels the excursion: nothing it touched is recorded
          }
          else if (stamp - recCand.stamp > 10000) { recCand = { ll, stamp, acc, spd }; pending = true; } // a stale candidate is replaced, still unproven
          else if (stamp - recCand.stamp >= GPS_CONFIRM_MS
            && distM(recCand.ll, ll) <= GPS_SPEED_MPS * (stamp - recCand.stamp) / 1000 + acc + recCand.acc) boundary = true; // reachable from the candidate at a plausible speed: real travel, confirmed
          else if (distM(recCand.ll, ll) > GPS_SPEED_MPS * (stamp - recCand.stamp) / 1000 + acc + recCand.acc) { recCand = { ll, stamp, acc, spd }; pending = true; } // unreachable from the candidate: a new displacement to prove
          else pending = true; // reachable but too soon: agreement needs its own second
        }
        else if (dA <= envelope) {
          if (recUnc && dA > COV_RADIUS_M) recLL = lastGood.ll; // under doubt a far in-envelope fix records the anchor's position, unpriced
          recUnc = false; commit();
          if (prior) sparseFrom = prior; // a fix at the anchor is a pause, not a judgement: standing continuity evidence survives it
        }
        else if (prior && !recUnc && !(spd != null && spd < GPS_STILL_MPS)
          && continuesLeg(prior.ll, lastGood.ll, ll, prior.legMs ?? lastGoodTs - prior.stamp, dtA, envelope)) {
          sparseFrom = { ll: lastGood.ll, stamp: lastGoodTs, legMs: dtA };
          commit();
        }
        else if (recUnc || dtA <= 0 || (dtA > GPS_GAP_MS / 2 && dA <= GPS_JUMP_M) || (dtA >= GPS_CONFIRM_MS && dA * 1000 > GPS_SPEED_MPS * dtA)
          || (dtA < GPS_CONFIRM_MS && dA > GPS_SPEED_MPS * GPS_CONFIRM_MS / 1000 + envelope) || (dtA >= GPS_GAP_MS && dA > envelope)) {
          recCand = { ll, stamp, acc, spd };
          if (!recUnc && dtA > GPS_GAP_MS / 2 && dtA < GPS_GAP_MS && dA * 1000 <= GPS_SPEED_MPS * dtA) recCand.sparse = true;
          recUnc = true;
          pending = true;
        }
        else commit();
      }
    }
  }
  // A first-anchor relocation can await confirmation without moving the dot.
  if (recording && redelivered && pending) return;
  // a live fix clears any earlier denial; the tracked-speed credit refreshes here, past every refusal return
  lastFixAt = now; if (typeof pos.timestamp === 'number') lastFixTs = pos.timestamp; gpsAccM = acc; gpsDenied = false; if (typeof speed === 'number' && isFinite(speed) && speed >= 0) lastFixSpd = speed;
  // advance the display to now on the old track first: re-anchoring stale makes the dot chase leftovers
  renderTick(performance.now());
  const { est: sm, snap } = kfUpdate(ll, acc, now); // the filter subsumes the old deadband: sub-noise moves barely shift the estimate, so no fix needs swallowing
  const firstFix = !gpsPos;
  gpsPos = sm;
  // re-anchor on the new track jump-free: the gap becomes the decaying offset; snaps take the position
  const pred = kfPredict();
  if (snap || !dispPos || !pred) { dispOff = [0, 0]; if (pred) dispPos = pred; }
  else dispOff = [(dispPos[0] - pred[0]) * MLAT, (dispPos[1] - pred[1]) * MLNG];
  // the old glide started the loop here; the coasting display needs it just as much
  startRenderLoop();
  updateHeading(pos.coords.heading, speed, now);
  // the hold's per-fix feed, at the same instant fixLogOut reads dispPos - display-only: nothing recorded reads its state
  dispHoldFix(speed, ll);
  // the snap feed, beside the hold's: raw fix in, snap state out - display-only, runs before fixLogOut
  snapFix(speed, acc, ll);
  if (typeof pos.coords.heading === 'number' && speed && speed >= 1) { lastCourseAt = now; setFacing(pos.coords.heading, 0.5); } // moving: face along the course
  // the estimator has run: filtered position, display position and smoothed heading join the fix in the log
  fixLogOut(fxEnt);
  // the speed number updates per fix only: visibility is the watch's alone; at rest it reads 0 km/h
  setSpdNum(String(Math.round(Math.max(0, speed || 0) * 3.6))); // the bare number - the KM/H unit is the circle's own centred label now
  // a teleport voids the springs; the map guard keeps this jump from starving the recording block
  if (firstFix && map && (gpsFromRun || watchId != null) && !followPaused) { map.jumpTo({ center: [sm[1], sm[0]], zoom: Math.max(map.getZoom(), 15) }); camVel = [0, 0]; camBVel = 0; camUncapped = false; }
  // outside-route note (route box + 400 m): no box means no area to be outside of, so no note
  const inB = routeBox ? (sm[0] > routeBox.s - 0.0036 && sm[0] < routeBox.n + 0.0036 && sm[1] > routeBox.w - 0.005 && sm[1] < routeBox.e + 0.005) : true;
  if (!inB && offRouteArmed) { offRouteArmed = false; }
  if (inB) offRouteArmed = true;
  // route data is recorded ONLY by a clean's GPS - the Locate view-only watch never writes trail or coverage
  if (runStart && gpsFromRun && acc <= GPS_ACCURACY_M && !pending) {
    // a stopped fix records nothing; coverage still runs, and the next fix measures from the last recorded point
    const stillFix = typeof speed === 'number' && speed >= 0 && speed < GPS_STILL_MPS;
    if (boundary && recCand) {
      // The boundary sits at the candidate's own second: the confirmed candidate opens the new segment as its first point.
      const cand = recCand;
      const taken = (/** @type {number} */ s) => (RUNDIST.cur.end && RUNDIST.cur.end[2] >= s) || (trail.length && trail[trail.length - 1][2] >= s);
      let sec = Math.floor(cand.stamp / 1000), startAtCand = true;
      if (taken(sec)) { sec = Math.floor(now / 1000); startAtCand = false; } // the candidate's second is already recorded: the segment opens at the confirming fix instead
      if (taken(sec)) { recCand = { ll, stamp, acc, spd }; return; } // both seconds taken: the confirming fix becomes the new candidate
      // Two aligned, independently timed legs distinguish continuous sparse travel from an unobserved relocation.
      const through = !stillFix && startAtCand && cand.sparse && lastGood &&
        continuesLeg(lastGood.ll, cand.ll, ll, cand.stamp - lastGoodTs, stamp - cand.stamp, cand.acc + acc);
      // a credible next leg confirms the corner: agreement there, onward motion, or arrival back at the anchor
      const agreed = distM(cand.ll, ll) <= cand.acc + acc && !(cand.spd != null && cand.spd < GPS_STILL_MPS);
      const corner = !through && startAtCand && cand.sparse && lastGood && stamp - cand.stamp < GPS_GAP_MS && (
        agreed
        || (!stillFix && distM(cand.ll, ll) > cand.acc + acc)
        || (distM(lastGood.ll, ll) <= acc + lastGoodAcc && !(cand.spd != null && cand.spd < GPS_STILL_MPS)
          && distM(cand.ll, ll) * 1000 <= GPS_SPEED_MPS * (stamp - cand.stamp) + cand.acc + acc));
      if (through || corner) {
        // a pause at the candidate hands the leg into it forward as the continuity evidence
        sparseFrom = corner && agreed && lastGood && distM(lastGood.ll, ll) > acc + lastGoodAcc
          ? { ll: lastGood.ll, stamp: lastGoodTs, legMs: cand.stamp - lastGoodTs }
          : { ll: cand.ll, stamp: cand.stamp, legMs: stamp - cand.stamp };
      }
      else {
        if (!saveSess(sec).ok) return; // leave the candidate pending until the boundary is durable
        kfRec = null;
      }
      recCand = null; recUnc = false;
      lastGood = { ll, at: now }; lastGoodTs = stamp; lastGoodAcc = acc; // the deferred commit: the anchor moves only with the saved boundary behind it
      if (startAtCand) {
        const crec = recordStep(kfRec, cand.ll, cand.acc, cand.stamp, cand.spd);
        kfRec = crec.st;
        const cPt = /** @type {TrailPoint} */ ([+crec.est[0].toFixed(6), +crec.est[1].toFixed(6), sec]);
        RUNDIST.record(cPt); trail.push(cPt); markDirty('trail'); coverFix(crec.est);
      }
    }
    // the recording filter is fed only by committed fixes: every recording consumer reads the same accepted decision
    const rec = recordStep(kfRec, recLL, acc, stamp, speed); kfRec = rec.st;
    if (!stillFix) {
      const newPt = /** @type {TrailPoint} */ ([+rec.est[0].toFixed(6), +rec.est[1].toFixed(6), Math.floor(now / 1000)]);
      // the counter's half is the owner's (RUNDIST.record); the trail append stays in acceptFix, eviction following it
      RUNDIST.record(newPt);
      trail.push(newPt);
      // the window eviction at append: everything older than the newest point minus 60 minutes leaves, flagging nothing
      while (trail.length && trail[0][2] < newPt[2] - TRAIL_WINDOW_S) trail.shift();
      markDirty('trail');
    }
    PERSIST.flush(false);
    coverFix(rec.est);
  }
}
// coverage caches: per-street Sets persist across fixes and samples are boxed once, so a fix distance-tests streets it can reach

let covSetsFor = /** @type {object|null} */ (null), covSets = /** @type {Record<string,Set<number>>} */ ({}), covBoxesFor = -1, covBoxes = /** @type {Record<string,number[]>} */ ({}), covSamplesGen = 0;
/** @param {number[]} ll @returns {void} */
function coverFix(ll) {
  if (covSetsFor !== coveredIdx) { covSets = {}; for (const n of Object.keys(coveredIdx)) covSets[n] = new Set(coveredIdx[n]); covSetsFor = coveredIdx; }
  if (covBoxesFor !== covSamplesGen) { covBoxes = {};
  const pLat = COV_RADIUS_M / MLAT, pLng = COV_RADIUS_M / MLNG;
  for (const n of STREETNAMES) { const pts = SAMPLES[n]; if (!pts || !pts.length) continue; let a = 1e9,
    b = -1e9,
    c = 1e9,
    e = -1e9; for (const p of pts) { if (p[0] < a) a = p[0]; if (p[0] > b) b = p[0]; if (p[1] < c) c = p[1]; if (p[1] > e) e = p[1]; } covBoxes[n] = [a - pLat, b + pLat, c - pLng, e + pLng]; } covBoxesFor = covSamplesGen;
  }
  let changed = false;
  for (const n of STREETNAMES) {
    if (streetComplete(n)) continue;
    // Array.isArray: a 'constructor' street reads the inherited function on the plain object, and new Set() throws
    const pts = SAMPLES[n]; const set = covSets[n] || (covSets[n] = new Set(Array.isArray(coveredIdx[n]) ? coveredIdx[n] : []));
    const box = covBoxes[n]; const outOfBox = box && (ll[0] < box[0] || ll[0] > box[1] || ll[1] < box[2] || ll[1] > box[3]);
    if (!outOfBox) for (let i = 0; i < pts.length; i++) { if (!set.has(i) && distM(ll, pts[i]) <= COV_RADIUS_M) { set.add(i); changed = true; } }
    if (set.size) coveredIdx[n] = [...set];
  }
  if (changed) markDirty('aux');
}
// the suggestion offer is removed (showSuggest, sugQueue, banner handlers gone); coverage still computes as before

let weakToastAt = 0;
// the Status GPS row's amber state: set by a permission denial (code 1), cleared by any accepted fix
/** @type {boolean} */
let gpsDenied = false;
/** @param {GeolocationError} e @returns {void} */
function gpsError(e) {
  if (e && e.code === 1) { gpsDenied = true; showBanner('Location is off', 'Allow location for this site in your browser settings'); stopGps(); return; }
  if (Date.now() - weakToastAt > 60000) { weakToastAt = Date.now(); showBanner('GPS signal weak', 'Still trying - marks may be off until it improves'); }
}
/** @param {boolean} [fromRun] @param {boolean} [restart] @returns {void} */
function startGps(fromRun, restart) {
  // a view-only reused for a clean must flip Locate to recording (the sync sits below this return)
  if (watchId != null) { if (fromRun) { gpsFromRun = true; $('gpsBtn').classList.add('on'); $('gpsBtn').classList.toggle('rec', true); renderIcons(); } return; }
  if (!navigator.geolocation) { showBanner('GPS not available', 'This device or browser cannot use location here'); return; }
  // the stale-watch restart passes restart=true (housekeeping, not a user action): it must not clear a deliberate suspension
  gpsFromRun = !!fromRun; if (!restart) followPaused = false; lastPushKey = ''; startCompass();
  // every start records its session start (the watchdog's clock): restarts are bounded to one per stale window
  watchStartedAt = Date.now();
  lastFixTs = 0; // a new watch starts with a fresh ordering baseline: one future-stamped fix must not block this watch
  // callbacks carry their watcher's generation: a queued one from a stopped watcher drops, however fresh
  const wg = ++watchGen; watchId = navigator.geolocation.watchPosition(p => { if (wg === watchGen) acceptFix(p); }, e => { if (wg === watchGen) gpsError(e); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  fixLogOpen(); // a new watch is a new log session (the stale-watch restart re-opens one too)
  // the frame-synced loop keeps centring between fixes - on the display's own clock now, not a second timer
  startRenderLoop();
  clearInterval(staleWatchTimer);
  staleWatchTimer = setInterval(() => {
    const silentSince = Math.max(lastFixAt, watchStartedAt);
    if (watchId != null && silentSince && Date.now() - silentSince > GPS_STALE_MS) {
      const wasRunGps = gpsFromRun;
      if (wasRunGps && runStart && Date.now() - runStart > GPS_STALE_MS) gpsGapRuns.set(LS.start, runStart); // a silent watch mid-clean is a gap on that clean's record
      stopGps(true); startGps(wasRunGps, true);
    }
  }, 15000); // run ownership is captured before stopGps clears it, so the restart keeps its run and follow state
  $('gpsBtn').classList.add('on');
  $('gpsBtn').classList.toggle('rec', gpsFromRun); // view-only wears red on the Locate tab; recording wears mint (the later #gpsBtn.rec rule wins)
  renderIcons(); // the Locate face follows the state flip at once
  // the speed gate is the watch: it appears with location on, reading 0 until a fix prices speed
  setSpdNum('0'); $('spdPill').classList.remove('hidden');
}
/** @param {boolean} [silent] @returns {void} */
function stopGps(silent) {
  watchGen++; // invalidate any callback still queued from this watcher
  gpsRecReset(); // a stopped watch keeps no pending evidence: a restart resumes from the durable anchor alone
  fixLogClose(); // the log session ends with the watch
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  // the beam spring resets here; the hold and snap retire with the watch, never freezing across sessions
  watchId = null; gpsFromRun = false; clearInterval(staleWatchTimer); dispOff = [0, 0]; dispHoldReset(); snapReset(); beamDeg = null; beamVel = 0; lastBeamAt = 0;
  if (renderRaf) { cancelAnimationFrame(renderRaf); renderRaf = 0; }
  clearInterval(renderPump); renderPump = 0; stopCompass(); // the render loop stops with the watch
  // the beam is built only while watchId lives: without a fresh push the last beam stayed drawn
  if (map) pushGps();
  // location off: the re-centre button and the speed pill go with it (their gate is the watch)
  $('gpsBtn').classList.remove('on'); $('gpsBtn').classList.remove('rec'); renderIcons(); $('spdPill').classList.add('hidden'); syncCentreBtn();
}
// Locate never records: no clean open means view-only; during a clean it resumes recording and says so
$('gpsBtn').addEventListener('click', ev => { if (!tapGuard('gpsBtn', ev)) return; if (watchId != null) { if (followPaused) { resumeFollow(); } else stopGps(); } else if (runStart) { startGps(true); } else { startGps(false); } });
// the top-right re-centre button (below day/night) - visible only while suspended (syncCentreBtn)
$('centreBtn').addEventListener('click', ev => { if (!tapGuard('centreBtn', ev)) return; resumeFollow(); });
