import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// A street holds one text entry among its flags:
// two would split what the driver reads from
// what they edit.

// The discriminating shape is a street that
// already HAS a note entry: the predicate decides
// update-in-place against push-a-second-entry.

const app3 = readFileSync('parts/app3.js', 'utf8');

const ctx = vm.createContext({});
vm.runInContext('let notes = {};\n'
  + 'let __saveOk = true, __stale = false, __saveCalls = 0;\n'
  + 'const saveAllWarned = () => { __saveCalls++; return __saveOk ? { ok: true, failedKey: null, retryPending: false } : { ok: false, failedKey: \'k.notes\', retryPending: false }; };\n'
  + 'let activeRoute = { id: \'5w\' };\n'
  + 'const activeInstanceStale = () => __stale;\n'
  + 'const __slots = new Map();\n'
  + 'const lsGet = k => __slots.has(k) ? __slots.get(k) : null;\n'
  + 'const routeKeys = id => ({ notes: \'k.notes\' });\n'
  + 'const parseJ = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch { return d; } };\n'
  + 'const __clears = [], __stashes = [];\n'
  + 'const clearStaleNoteDraft = (id, n) => { __clears.push([id, n]); };\n'
  + 'const stashStaleNoteDraft = (id, n, t) => { __stashes.push([id, n, t]); };\n'
  + 'const storeOk = () => ({ ok: true, failedKey: null, retryPending: false });\n'
  + 'const writePending = () => false;\n'
  + extractFn(app3, 'function isNoteEntry(') + '\n'
  + extractFn(app3, 'function noteEntry(') + '\n'
  + extractFn(app3, 'function noteTextOf(') + '\n'
  + extractFn(app3, 'function persistedNoteText(') + '\n'
  + extractFn(app3, 'function setNoteText(') + '\n'
  + 'this.__seat = (n, v) => { notes = { [n]: v }; };\n'
  + 'this.__notes = () => notes;\n'
  + 'this.__save = (ok, stale) => { __saveOk = ok; __stale = stale; };\n'
  + 'this.__persist = (n, text) => { __slots.set(\'k.notes\', JSON.stringify(text == null ? {} : { [n]: [{ k: \'note\', at: \'2026-01-05T09:05:00.000Z\', text }] })); };\n'
  + 'this.__saveCalls = () => __saveCalls;\n'
  + 'this.__clears = () => __clears; this.__stashes = () => __stashes;\n'
  + 'this.__entry = noteEntry; this.__set = setNoteText;', ctx);
const seat = ctx.__seat, notesNow = ctx.__notes;
const noteEntry = ctx.__entry, setNoteText = ctx.__set;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

seat('A', [{ k: 'car', at: '2026-01-05T09:00:00.000Z' }, { k: 'note', at: '2026-01-05T09:05:00.000Z', text: 'old' }]);
check('noteEntry finds the note entry among flags',
  !!noteEntry('A') && noteEntry('A').text === 'old');
check('noteEntry of a flag-only street is undefined',
  (seat('B', [{ k: 'car', at: '2026-01-05T09:00:00.000Z' }]), noteEntry('B') === undefined));

seat('A', [{ k: 'note', at: '2026-01-05T09:05:00.000Z', text: 'old' }]);
setNoteText('A', 'new');
check('setNoteText updates the existing entry in place',
  notesNow().A.length === 1 && notesNow().A[0].text === 'new');
setNoteText('A', '   ');
check('setNoteText with blank text removes the entry', notesNow().A === undefined);

seat('C', [{ k: 'hazard', at: '2026-01-05T09:00:00.000Z' }]);
setNoteText('C', 'first');
check('setNoteText appends beside flags when no note entry exists',
  notesNow().C.length === 2 && notesNow().C[1].k === 'note' && notesNow().C[1].text === 'first');

// 1.347 draft isolation: a commit never clears the quarantined draft; a refused save stashes instead
check('landed saves leave the street\'s quarantined draft untouched',
  JSON.stringify(ctx.__clears()) === JSON.stringify([]));
ctx.__save(false, true);
seat('D', [{ k: 'note', at: '2026-01-05T09:05:00.000Z', text: 'old' }]);
setNoteText('D', 'stranded edit');
check('a refused save on a stale instance stashes the edit as a recoverable draft',
  JSON.stringify(ctx.__stashes()) === JSON.stringify([['5w', 'D', 'stranded edit']]));
ctx.__save(false, false);
setNoteText('D', 'another edit');
check('a refused save on the current instance stashes nothing',
  ctx.__stashes().length === 1);
ctx.__save(false, true);
setNoteText('D', '');
check('a refused empty edit on a stale instance clears nothing and stashes nothing',
  JSON.stringify(ctx.__clears()) === JSON.stringify([])
  && ctx.__stashes().length === 1);
ctx.__save(true, false);

// 1.347 (Codex round): the no-change shortcut reads the PERSISTED note, not memory alone
seat('E', [{ k: 'note', at: '2026-01-05T09:05:00.000Z', text: 'old' }]);
ctx.__persist('E', 'old');
const callsBefore = ctx.__saveCalls();
check('a true no-change commit writes nothing and reports success',
  setNoteText('E', 'old').ok === true && ctx.__saveCalls() === callsBefore);
ctx.__save(false, false);
check('a failed save reports failure', setNoteText('E', 'edited').ok === false);
const callsAfterFail = ctx.__saveCalls();
const retry = setNoteText('E', 'edited'); // memory agrees with the text; the slot does not
check('re-committing a failed edit retries the save instead of blessing it',
  retry.ok === false && ctx.__saveCalls() === callsAfterFail + 1);
ctx.__save(true, false);
check('the retry lands when the store recovers', setNoteText('E', 'edited').ok === true);

// 1.347 (Codex round 4): the recovery row retires a draft only against the PERSISTED note
const ctx2 = vm.createContext({});
vm.runInContext('let notes = {};\n'
  + 'let activeRoute = { id: \'5w\' };\n'
  + 'const __slots2 = new Map();\n'
  + 'const lsGet = k => __slots2.has(k) ? __slots2.get(k) : null;\n'
  + 'const routeKeys = id => ({ notes: \'k.notes\' });\n'
  + 'const parseJ = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch { return d; } };\n'
  + 'let __draft = null;\n'
  + 'const peekStaleNoteDraft = (id, n) => __draft;\n'
  + 'const __cleared2 = [];\n'
  + 'const clearStaleNoteDraft = (id, n) => { __cleared2.push([id, n]); __draft = null; };\n'
  + 'const __el = () => ({ className: \'\', textContent: \'\', children: [], appendChild(c) { this.children.push(c); }, addEventListener() {}, remove() {} });\n'
  + 'const document = { createElement: __el };\n'
  + 'class Event { constructor(type) { this.type = type; } }\n'
  + extractFn(app3, 'function isNoteEntry(') + '\n'
  + extractFn(app3, 'function noteEntry(') + '\n'
  + extractFn(app3, 'function noteTextOf(') + '\n'
  + extractFn(app3, 'function persistedNoteText(') + '\n'
  + extractFn(app3, 'function buildDraftRecovery(') + '\n'
  + 'this.__seat2 = (n, v) => { notes = { [n]: v }; };\n'
  + 'this.__persist2 = (n, text) => { __slots2.set(\'k.notes\', JSON.stringify({ [n]: [{ k: \'note\', at: \'2026-01-05T09:05:00.000Z\', text }] })); };\n'
  + 'this.__draft = (d) => { __draft = d; };\n'
  + 'this.__cleared2 = () => __cleared2;\n'
  + 'this.__row = buildDraftRecovery;', ctx2);
ctx2.__seat2('F', [{ k: 'note', at: '2026-01-05T09:05:00.000Z', text: 'refused words' }]); // memory holds the refused edit
ctx2.__persist2('F', 'old'); // the slot still holds the old text: the edit never landed
ctx2.__draft({ text: 'refused words', gen: 'g1', at: 1 });
const row = ctx2.__row('F', { value: '' });
check('a draft matching only the in-memory text is offered, never retired',
  !!row && ctx2.__cleared2().length === 0);
ctx2.__persist2('F', 'refused words'); // now the slot agrees: the draft truly carries nothing
ctx2.__draft({ text: 'refused words', gen: 'g1', at: 1 });
check('a draft matching the persisted note retires itself',
  ctx2.__row('F', { value: '' }) === null && ctx2.__cleared2().length === 1);

console.log(fails ? `proof-note-entry-seats: ${fails} FAIL` : 'proof-note-entry-seats: PASS');
process.exit(fails ? 1 : 0);
