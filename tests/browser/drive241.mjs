import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, ev, consoleLog, sleep, poll } = await launchDrive();
await bootThrough(ev, poll); // boots end at the route menu - click through to a loaded route

// drive241: #264 - the fix-ordering baseline belongs to one watch: a
// future-stamped fix must not block the next watch.
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`);
  return typeof raw === 'string' ? JSON.parse(raw) : {}; };
const hav = (a, b) => Math.hypot((b[0] - a[0]) * 111320, (b[1] - a[1]) * 80386);

ok('S0 app boots with the map active', await poll(`typeof glOk !== 'undefined' && glOk === true`, 30000));

const A = [43.8200, -79.5660], B = [43.8250, -79.5700]; // ~700 m apart: an accepted fix moves the estimate unambiguously
await J(`(() => { window.__wp = null; window.__wpCalls = 0;
  Object.defineProperty(navigator, 'geolocation', { value: { watchPosition: (okCb, errCb) => { window.__wp = okCb; window.__wpCalls++; return 900 + window.__wpCalls; }, clearWatch: () => {} }, configurable: true });
  return true; })()`);
const feed = async (ll, ts) => J(`(() => { window.__wp({ coords: { latitude: ${ll[0]}, longitude: ${ll[1]}, accuracy: 8, speed: 3, heading: 90 }, timestamp: ${ts} }); return { ts: lastFixTs, pos: gpsPos }; })()`);

// ---------- W1: the gate inside one watch ----------
await J(`(() => { startGps(false); return true; })()`);
const FUT = Date.now() + 600000;
const w1a = await feed(A, FUT);
ok('W1 the future-stamped fix is accepted by the first watch | ' + JSON.stringify(w1a), w1a.ts === FUT && hav(w1a.pos, A) < 50);
const w1b = await feed(B, Date.now());
ok('W1 a current-time fix in the SAME watch is refused - the gate itself is intact | ' + JSON.stringify(w1b), w1b.ts === FUT && hav(w1b.pos, A) < 50);

// ---------- W2: a manual stop/start starts fresh ----------
await J(`(() => { stopGps(); startGps(false); return true; })()`);
const NOW2 = Date.now();
const w2 = await feed(B, NOW2);
ok('W2 after a manual stop/start, the current-time fix is accepted | ' + JSON.stringify(w2), w2.ts === NOW2 && hav(w2.pos, A) > 300);

// ---------- W3: the watchdog restart starts fresh ----------
await J(`(() => { stopGps(); startGps(false); return true; })()`);
const FUT3 = Date.now() + 600000;
const w3a = await feed(A, FUT3);
ok('W3 the future-stamped fix is accepted by the fresh watch | ' + JSON.stringify(w3a), w3a.ts === FUT3);
const callsBefore = await J(`window.__wpCalls`);
// age the watch past the stale bound: silence runs from the later of lastFixAt and watchStartedAt
await J(`(() => { const back = Date.now() - 75000; lastFixAt = back; watchStartedAt = back; return true; })()`);
const restarted = await poll(`window.__wpCalls > ${callsBefore}`, 25000);
const NOW3 = Date.now();
const w3 = await feed(B, NOW3);
ok('W3 the watchdog restarted the watch and the current-time fix is accepted | restarted ' + restarted + ' ' + JSON.stringify(w3),
  restarted === true && w3.ts === NOW3 && hav(w3.pos, A) > 300);

// ---------- W4: the gate inside the restarted watch ----------
const w4 = await feed(A, NOW3 - 1000);
ok('W4 inside the restarted watch, a fix older than the last accepted one is still refused | ' + JSON.stringify(w4), w4.ts === NOW3);
await J(`(() => { stopGps(); return true; })()`);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION');
finish(R, proc);
