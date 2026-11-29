import { launchDrive, finish, bootThrough } from './harness.mjs';

// drive237: the open gate - synthetic touch presses at real
// openers, arrivals recorded on the opener itself.
const { proc, ev, consoleLog, poll } = await launchDrive();
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
await bootThrough(ev, poll);

await ev(`(() => {
  window.__gateLog = {};
  window.__gateWire = (el, key) => {
    if (el.__gateWired) return;
    el.__gateWired = true;
    el.addEventListener('click', () => {
      (window.__gateLog[key] = window.__gateLog[key] || []).push(performance.now());
    });
  };
  window.__gatePd = (el) => el.dispatchEvent(new PointerEvent('pointerdown',
    { bubbles: true, pointerType: 'touch', clientX: 12, clientY: 12 }));
  window.__gateCk = (el) => el.dispatchEvent(new MouseEvent('click',
    { bubbles: true, cancelable: true }));
  window.__gateSettled = () => typeof openPressRec !== 'undefined'
    && openPressRec === null && openPendingEl === null && openPendingTimer === 0;
  return true;
})()`);
const settled = () => poll('window.__gateSettled && __gateSettled()', 8000);
ok('W0 the gate starts settled after boot', await settled() === true);

const g114 = JSON.parse(await ev(`(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms));
  window.__g114errs = [];
  const onErr = e => { window.__g114errs.push(String((e && e.message) || 'error')); };
  window.addEventListener('error', onErr);
  const host = document.createElement('div');
  const tn = document.createTextNode('gate probe');
  host.appendChild(tn); document.body.appendChild(host);
  const shield = e => { if (e.target === tn) e.stopPropagation(); };
  document.addEventListener('pointerdown', shield, true);
  tn.dispatchEvent(new PointerEvent('pointerdown',
    { bubbles: true, pointerType: 'touch', clientX: 5, clientY: 5 }));
  await nap(30);
  document.removeEventListener('pointerdown', shield, true);
  window.removeEventListener('error', onErr);
  host.remove();
  let direct = false;
  try {
    direct = openerElOf(null) === null && openerElOf(document) === null
      && openerElOf(tn) === null;
  } catch (e) { direct = false; }
  return JSON.stringify({ errs: window.__g114errs.length, direct });
})()`));
ok('G114 a press with a non-element target throws nothing in the gate | ' + JSON.stringify(g114),
  g114.errs === 0 && g114.direct === true);
await settled();

const g328 = JSON.parse(await ev(`(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms));
  const el = document.getElementById('aboutBtn');
  __gateWire(el, 'a'); __gateLog.a = [];
  const t0 = performance.now();
  __gatePd(el); __gateCk(el);
  const syncQuick = __gateLog.a.length;
  let firstAt = -1;
  for (let i = 0; i < 100 && firstAt < 0; i++) {
    if (__gateLog.a.length) firstAt = __gateLog.a[0] - t0; else await nap(20);
  }
  for (let i = 0; i < 100 && !__gateSettled(); i++) await nap(20);
  __gateLog.a = [];
  __gatePd(el); await nap(230); __gateCk(el);
  const syncHeld = __gateLog.a.length;
  await nap(350);
  return JSON.stringify({ syncQuick, firstAt, syncHeld, totalHeld: __gateLog.a.length });
})()`));
ok('G328 a quick press opens only after the 150 ms floor; a held press is not swallowed | ' + JSON.stringify(g328),
  g328.syncQuick === 0 && g328.firstAt >= 140 && g328.syncHeld === 1 && g328.totalHeld === 1);
await settled();

const g298 = JSON.parse(await ev(`(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms));
  const A = document.getElementById('aboutBtn');
  const B = document.getElementById('setBtn');
  __gateWire(A, 'a'); __gateWire(B, 'b');
  __gateLog.a = []; __gateLog.b = [];
  __gatePd(A); __gateCk(B);
  const bSync = __gateLog.b.length;
  await nap(450);
  return JSON.stringify({ aTotal: __gateLog.a.length, bSync, bTotal: __gateLog.b.length });
})()`));
ok('G298 a press released over a different opener opens nothing there | ' + JSON.stringify(g298),
  g298.aTotal === 0 && g298.bSync === 1 && g298.bTotal === 1);
await settled();

const g125 = JSON.parse(await ev(`(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms));
  const row = document.createElement('div');
  row.className = 'prow histRow'; row.textContent = 'Gate Row';
  document.body.appendChild(row);
  __gateWire(row, 'r'); __gateLog.r = [];
  __gatePd(row); __gateCk(row);
  const sync = __gateLog.r.length;
  let total = sync;
  for (let i = 0; i < 75 && total === 0; i++) { await nap(20); total = __gateLog.r.length; }
  row.remove();
  return JSON.stringify({ sync, total });
})()`));
ok('G125 a row press is recognised as an opener press | ' + JSON.stringify(g125),
  g125.sync === 0 && g125.total === 1);
await settled();

const g288 = JSON.parse(await ev(`(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms));
  const el = document.getElementById('aboutBtn');
  __gateWire(el, 'a'); __gateLog.a = [];
  __gatePd(el);
  el.dispatchEvent(new PointerEvent('pointercancel',
    { bubbles: true, pointerType: 'touch', clientX: 12, clientY: 12 }));
  __gateCk(el);
  const sync = __gateLog.a.length;
  await nap(400);
  return JSON.stringify({ sync, total: __gateLog.a.length });
})()`));
ok('G288 pointercancel kills the pending open - the next click is a fresh press | ' + JSON.stringify(g288),
  g288.sync === 1 && g288.total === 1);
await settled();

const g213 = JSON.parse(await ev(`(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms));
  const el = document.getElementById('aboutBtn');
  __gateWire(el, 'a'); __gateLog.a = [];
  __gatePd(el); __gateCk(el);
  const armed = openPendingEl === el && openPendingTimer !== 0;
  __gatePd(el);
  const timerAfter = openPendingTimer, pendingAfter = openPendingEl;
  await nap(450);
  const afterWait = __gateLog.a.length;
  __gateCk(el);
  let total = afterWait;
  for (let i = 0; i < 75 && total === afterWait; i++) { await nap(20); total = __gateLog.a.length; }
  return JSON.stringify({ armed, timerAfter, pendingNull: pendingAfter === null, afterWait, total });
})()`));
ok('G213 a re-press supersedes the pending open: handle zeroed, first press never opens | ' + JSON.stringify(g213),
  g213.armed === true && g213.timerAfter === 0 && g213.pendingNull === true && g213.afterWait === 0 && g213.total === 1);
await settled();

await ev(`document.getElementById('aboutBtn').click(); true`);
const wn = JSON.parse(await ev(`JSON.stringify({
  head: document.getElementById('wnHead').textContent,
  ver: document.getElementById('ver').textContent.trim() })`));
ok('WN1 the About header names the live version | ' + JSON.stringify(wn),
  wn.head === "WHAT'S NEW · " + wn.ver);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 220));
finish(R, proc);
