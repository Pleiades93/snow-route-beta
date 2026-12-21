// proof-1299.mjs - openClean characterization: saved-clean
// display and deletion timing, pinned before its split.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

const app3 = readFileSync(new URL('../../parts/app3.js', import.meta.url), 'utf8');
function element() {
  const classes = new Set(['hidden']), selectors = new Map();
  return {
    children: [], style: {}, scrollTop: 42,
    classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) },
    set innerHTML(html) { this.html = html; this.children.length = 0; selectors.clear(); },
    appendChild(child) { this.children.push(child); },
    querySelector(selector) {
      if (!this.html.includes(selector.slice(1))) return null;
      if (!selectors.has(selector)) selectors.set(selector, element());
      return selectors.get(selector);
    },
    querySelectorAll() { return []; }, // no photo tiles exist in this proof's fixtures (Beta 1.324: openClean revokes the outgoing detail's tile URLs)
    insertBefore(child, sibling) {
      if (sibling !== this.querySelector('.cvTm')) throw new Error('unexpected insertion point');
      this.inserted = child;
    },
  };
}
const nodes = Object.fromEntries(['paceHead', 'pacePad', 'cleanView', 'pacePanel'].map(id => [id, element()]));
const events = [], timers = new Map();
let serial = 0, saveResult = true;
const at = '2025-12-01T00:00:00.000Z';
const stamp = Date.parse(at);
const h = { at, km: 2, startedAt: at, pathShortened: true };
const noTrail = { at };
const street = { at, tMs: stamp, gapMs: 20, spanMs: 0, stamps: [stamp], noteLines: [], photos: [] }; // Beta 1.324: the detail projection carries each street's photo refs (empty here)
const detail = {
  count: 3, dur: { durMs: 20 }, workM: 4000, paceKm: '3m', elapsedMs: 50, paceRate: 4,
  streets: [
    { ...street, name: 'A', spanMs: 10, stamps: [stamp, stamp + 10], noteLines: ['first', 'second'], via: 'gps' },
    { ...street, name: 'B', via: 'tap' },
    { ...street, name: 'C', at: null, tMs: NaN, stamps: [] },
  ],
  notedOnly: [{ name: 'D', primary: true, noteLines: ['pending'], photos: [] }, { name: 'E', primary: false, noteLines: ['other'], photos: [] }],
};
const backToCleans = () => events.push('back');
const context = vm.createContext({
  history: [noTrail, h], cleanIdx: -1, cleanDelArmed: true, cleanDelArmedAt: 42, cleanDelTimer: null,
  $: id => nodes[id], document: { createElement: element },
  CLEAN: { detail: clean => {
    events.push(clean === h ? 'detail:1' : 'detail:0');
    return clean === h ? detail : { count: 0, workM: 0, streets: [], notedOnly: [] };
  },
  // the detail's figures come from the one facts projection
  facts: clean => clean === h
    ? { streets: 3, stretches: 87, notes: 2, photos: 0, startMs: stamp, endMs: stamp, elapsedMs: 50 }
    : { streets: 0, stretches: 0, notes: 0, photos: 0, startMs: NaN, endMs: stamp, elapsedMs: NaN } },
  activeRoute: () => ({ name: 'Route 5W' }),
  PHOTO_CAM_SVG: 'camera icon', NOTE_MARK: '📝 ',
  shareCleanPdf: () => events.push('share'),
  HIST: { current: () => true, deleteAt: i => events.push('delete:' + i), save: () => { events.push('save'); return saveResult; } },
  SHEETS: { open: (panel, anchor, inside) => { if (panel === nodes.pacePanel && anchor === null && inside === true) events.push('open'); } },
  backToCleans, deselect: () => events.push('deselect'),
  showBanner: (title, body) => events.push(title + ' / ' + body), updateCount: () => events.push('count'),
  setTimeout: (fn, ms) => { timers.set(++serial, { fn, ms }); return serial; },
  clearTimeout: id => timers.delete(id),
  fmtDate3: value => value, fmtClock: date => String(date.getTime()), fmtHM: ms => ms + 'ms',
  fmtDur: ms => ms + 'ms', fmtDurLong: ms => ms + 'ms', fmtRate: rate => String(rate), fmtWhen: value => value,
  dispName: name => name, // the full-name mapping is pinned live by drive250; here names pass through
  statCell: (icon, value, label) => '[' + icon + '/' + value + '/' + label + ']',
  ICONS: { note: 'note icon' },
});
const open = vm.runInContext(app3.match(/^const CLEAN_DEL_MIN_ARM_MS = [^;]+;/m)[0] + '\n' +
  extractFn(app3, 'function photoRefs(') + '\n' + extractFn(app3, 'function revokeTileUrls(') + '\n' +
  extractFn(app3, 'function bareNoteLine(') + '\n' + extractFn(app3, 'function cleanMetaText(') + '\n' +
  extractFn(app3, 'function cleanFactsCells(') + '\n' +
  extractFn(app3, 'function setCvBack(') + '\n' +
  extractFn(app3, 'function renderCleanSummary(') + '\n' + extractFn(app3, 'function renderCleanStreetRows(') + '\n' +
  extractFn(app3, 'function renderCleanNotedOnlyRows(') + '\n' + extractFn(app3, 'function createCleanShareControl(') + '\n' +
  extractFn(app3, 'function createCleanDeleteControl(') + '\n' +
  extractFn(app3, 'function openClean(') + '\nopenClean', context);
let pass = 0, fail = 0;
const check = (name, cond) => { if (cond === true) pass++; else { fail++; console.log('FAIL:', name); } };
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const view = nodes.cleanView;

open(9);
check('missing index changes neither selection nor sheet', !events.length && context.cleanIdx === -1 && view.scrollTop === 42);
open(1);
const [head, stats, section, rowA, rowB, rowC, notesHeading, rowD, rowE, share, del] = view.children;
check('valid index disarms old confirmation and seats detail in Pace after deselection',
  equal(events, ['deselect', 'detail:1', 'open']) && context.cleanIdx === 1 && context.cleanDelArmed === false &&
  Number.isNaN(context.cleanDelArmedAt) && nodes.paceHead.style.display === 'none' && nodes.pacePad.style.display === 'none' &&
  !view.classList.contains('hidden') && view.style.display === '' && view.scrollTop === 0);
check('header and stats use the selected clean in the summary form; no back button or meta rides the detail',
  head.querySelector('.cvTtl').textContent === at && head.querySelector('.cvBack') === null &&
  (head.querySelector('.cvSub').textContent || '').includes('· 3 streets · 20ms') && !(head.querySelector('.cvSub').textContent || '').includes('finished') &&
  stats.html === '[list/3/STREETS DONE][road/87/STRETCHES DONE][note/2/NOTES][camera/0/PHOTOS]' &&
  !view.children.some(c => c.className === 'cvMeta') &&
  section.textContent === 'Streets');
check('street rows carry the time completed only - no span, no one-go, no evidence',
  rowA.children[0].querySelector('.cvTm').textContent === String(stamp) &&
  rowB.children[0].querySelector('.cvTm').textContent === String(stamp) &&
  rowC.children[0].querySelector('.cvTm').textContent === '–' &&
  rowB.children.at(-1).children.length === 0);
const expanded = rowA.children.at(-1);
const initiallyHidden = expanded.style.display === 'none';
rowA.onclick();
const shown = expanded.style.display === '';
rowA.onclick();
check('saved note icon and read-only row toggle: the opened street holds the bare note lines only',
  rowA.children[0].inserted.html === 'note icon' && rowA.children.length === 2 &&
  expanded.children.map(c => c.textContent).join('\n') === 'first\nsecond' && initiallyHidden && shown && expanded.style.display === 'none');
check('the Share control sits directly above Delete', share.textContent === 'Share summary' && view.children.at(-1) === del);
check('noted-only section displays pending-group colors and lines',
  notesHeading.textContent === 'Notes on streets not cleaned' && rowD.children[0].html.includes('dot-gold') &&
  rowE.children[0].html.includes('dot-rose') && rowD.children[1].textContent === 'pending');

events.length = 0;
del.onclick({ timeStamp: 1000 });
del.onclick({ timeStamp: NaN });
del.onclick({ timeStamp: 1699 });
check('first tap arms for five seconds; invalid and 699ms taps cannot confirm',
  !events.length && del.classList.contains('armed') && del.textContent === 'Tap again to confirm delete' &&
  timers.get(context.cleanDelTimer)?.ms === 5000);
del.onclick({ timeStamp: 1700 });
check('700ms confirms in delete, save, back, count order and cancels the timer',
  equal(events, ['delete:1', 'save', 'back', 'count']) && !timers.size);

delete nodes.paceHead;
delete nodes.pacePad;
open(0);
const emptyDelete = view.children.at(-1);
check('empty detail replaces old rows and reads honest zeros in the summary cells',
  view.children.length === 5 && view.children[1].html ===
  '[list/0/STREETS DONE][road/0/STRETCHES DONE][note/0/NOTES][camera/0/PHOTOS]');
events.length = 0;
emptyDelete.onclick({});
const invalidArm = timers.get(context.cleanDelTimer);
emptyDelete.onclick({ timeStamp: 10000 });
timers.delete(context.cleanDelTimer);
invalidArm.fn();
check('missing arm timestamp cannot confirm and timeout restores the button',
  !events.length && !context.cleanDelArmed && Number.isNaN(context.cleanDelArmedAt) &&
  !emptyDelete.classList.contains('armed') && emptyDelete.textContent === 'Delete this clean');

saveResult = false;
emptyDelete.onclick({ timeStamp: 10000 });
emptyDelete.onclick({ timeStamp: 10700 });
check('failed save still returns to the list and reports possible reappearance before recount',
  equal(events, ['delete:0', 'save', 'back', 'Delete not saved / The clean may come back on reload', 'count']));

events.length = 0;
context.HIST.current = () => false;
open(0);
events.length = 0;
const staleDelete = view.children.at(-1);
staleDelete.onclick({ timeStamp: 12000 });
staleDelete.onclick({ timeStamp: 12700 });
check('a stale delete stops before mutation or save',
  equal(events, ['Delete stopped / Reopen the route first']));

console.log(`proof-open-clean: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
