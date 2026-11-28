// Theme-early fixtures: the head script's theme mirror, held to
// the bundle's own sun math and initTheme's branches.
import { readFileSync } from 'node:fs';

let checks = 0, fails = 0;
const ok = (cond, name) => { checks++; if (cond !== true) { fails++; console.log('FAIL: ' + name); } };

const head = readFileSync(new URL('../../parts/head.html', import.meta.url), 'utf8');
const app1 = readFileSync(new URL('../../parts/app1.js', import.meta.url), 'utf8');

const hm = head.match(/<script>\n([\s\S]*?)\n<\/script>/);
ok(!!hm, 'head carries exactly the theme script as its first inline script');
const headScript = hm[1];

// the bundle side, extracted verbatim; themePos pinned to its fallback
const s0 = app1.indexOf('function sunTimes');
const s1 = app1.indexOf('function themePos');
const s2 = app1.indexOf('function nextSunBoundary');
ok(s0 > 0 && s1 > s0 && s2 > s1, 'bundle sun functions extract');
const bundleCode = app1.slice(s0, s1) + '\n' + app1.slice(app1.indexOf('function autoNightAt'), s2);
const bundle = new Function('function themePos() { return [43.82, -79.57]; }\n' + bundleCode + '; return { autoNightAt };')();

function runHead({ now, session, stored, exp }) {
  const meta = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
  const body = { classList: { state: {}, toggle(c, on) { this.state[c] = on; } } };
  const doc = { documentElement: {}, body: null, querySelector: () => meta };
  let observer = null;
  const fn = new Function('document', 'sessionStorage', 'localStorage', 'MutationObserver', 'Date', headScript);
  fn(doc,
    { getItem: k => (k === 'snowroute.session' ? session : null) },
    { getItem: k => k === 'snowroute.v2.night' ? stored : k === 'snowroute.v2.nightExp' ? exp : null },
    class { constructor(cb) { observer = { cb, o: this }; } observe() {} disconnect() {} },
    class extends Date { static now() { return now; } });
  doc.body = body; // the parser reaches <body>; the observer must land the class
  if (observer) observer.cb([], observer.o);
  return { meta: meta.attrs.content, night: body.classList.state.night === true };
}

// automatic: the mirror and the bundle must agree at every instant
const t0 = Date.UTC(2026, 0, 1, 0, 0, 0);
let sweepFails = 0;
for (let i = 0; i < 4000; i++) {
  const now = t0 + i * 7889400;
  const want = bundle.autoNightAt(now);
  const got = runHead({ now, session: null, stored: null, exp: null });
  if (got.night !== want || got.meta !== (want ? '#14171d' : '#eceff2')) sweepFails++;
}
ok(sweepFails === 0, 'automatic sweep: mirror == bundle autoNightAt at 4,000 instants across 2026 (' + sweepFails + ' disagreements)');

// override matrix, hand-derived from initTheme's branches
const dayMs = Date.UTC(2026, 5, 15, 16, 0, 0), nightMs = Date.UTC(2026, 5, 16, 4, 30, 0);
ok(bundle.autoNightAt(dayMs) === false && bundle.autoNightAt(nightMs) === true, 'matrix anchors: dayMs is day, nightMs is night on the bundle side');
const fut = ms => String(ms + 3600000), past = ms => String(ms - 3600000);
ok(runHead({ now: dayMs, session: null, stored: '1', exp: fut(dayMs) }).night === false, 'full open ignores a stored night override');
ok(runHead({ now: dayMs, session: '1', stored: '1', exp: fut(dayMs) }).night === true, 'continuing session applies a stored night override in daytime');
ok(runHead({ now: nightMs, session: '1', stored: '0', exp: fut(nightMs) }).night === false, 'continuing session applies a stored day override at night');
ok(runHead({ now: dayMs, session: '1', stored: '1', exp: past(dayMs) }).night === false, 'expired override falls back to automatic (day)');
ok(runHead({ now: nightMs, session: '1', stored: '0', exp: past(nightMs) }).night === true, 'expired override falls back to automatic (night)');
ok(runHead({ now: dayMs, session: '1', stored: '1', exp: null }).night === true, 'missing expiry still applies the override');
ok(runHead({ now: dayMs, session: '1', stored: 'banana', exp: fut(dayMs) }).night === false, 'corrupt stored value is automatic');

if (fails) { console.log('selftest-theme-early: ' + fails + ' FAILURE(S) of ' + checks + ' checks'); process.exit(1); }
console.log('selftest-theme-early: all fixtures hold (' + checks + ' checks: extraction, the 4,000-instant automatic sweep, the 7-case override matrix)');
