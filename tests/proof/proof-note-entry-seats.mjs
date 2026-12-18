import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { extractFn } from '../browser/extract-fn.mjs';

// noteEntry and setNoteText (app3) both hunt the
// one note-kind entry in a street's notes list;
// that hunt is isNoteEntry now.

// The discriminating shape is a street that
// already HAS a note entry: the predicate decides
// update-in-place against push-a-second-entry.

const app3 = readFileSync('parts/app3.js', 'utf8');

const ctx = vm.createContext({});
vm.runInContext('let notes = {};\n'
  + 'const saveAllWarned = () => ({ ok: true, failedKey: null, retryPending: false });\n'
  + extractFn(app3, 'function isNoteEntry(') + '\n'
  + extractFn(app3, 'function noteEntry(') + '\n'
  + extractFn(app3, 'function setNoteText(') + '\n'
  + 'this.__seat = (n, v) => { notes = { [n]: v }; };\n'
  + 'this.__notes = () => notes;\n'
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

console.log(fails ? `proof-note-entry-seats: ${fails} FAIL` : 'proof-note-entry-seats: PASS');
process.exit(fails ? 1 : 0);
