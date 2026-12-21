import { launchDrive, finish, bootThrough, loadRoutePolled } from './harness.mjs';
const { proc, send, ev, consoleLog, sleep, poll, url } = await launchDrive();
await bootThrough(ev, poll); // boots end at the route menu - click through to a loaded route

// drive242: Data Guardian round - restorable backups, surviving notes, reported drops, bounded retries.
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`);
  return typeof raw === 'string' ? JSON.parse(raw) : {}; };
const NOTE = { k: 'note', text: 'gate sticks', at: '2026-11-01T10:00:00.000Z' };
const reboot = async () => { await ev(`location.reload(); true`); await sleep(2500); await poll(`typeof RESTORE !== 'undefined' && !!window.__userPacksReady`, 30000); await ev(`window.__userPacksReady`); };

ok('S0 app boots with the map active', await poll(`typeof glOk !== 'undefined' && glOk === true`, 30000));

// ---------- C: the restore drop report is surfaced, silence kept when clean ----------
await ev(`(() => { window.__cleanBak = backupObj(); restoreBackup(window.__cleanBak); return true; })()`);
let cSeen = false;
for (let i = 0; i < 15; i++) { if (await ev(`$('banner').classList.contains('show')`)) { cSeen = true; break; } await sleep(100); }
ok('C1 a no-drop restore shows no banner | banner seen: ' + cSeen, cSeen === false);

await reboot(); await loadRoutePolled(ev, sleep, 500);
await ev(`(() => { const b = backupObj(); b.routes['5w'].notes = JSON.stringify({ 'Ghost Street': [${JSON.stringify(NOTE)}] });
  b.routes['5w'].snap = '{"at":1}'; b.routes['ghost-route'] = { notes: '{}', start: null }; window.__dropBak = b; return true; })()`);
await ev(`(() => { restoreBackup(window.__dropBak); return true; })()`);
let cLine = '';
for (let i = 0; i < 25; i++) { const s = await ev(`$('banner').classList.contains('show') ? $('bannerLine').textContent : ''`); if (s) { cLine = s; break; } await sleep(100); }
ok('C2 a restore with drops names them in one banner line | ' + cLine,
  /snapshot was dropped/.test(cLine) && /1 street the routes do not know/.test(cLine) && /skipped/.test(cLine));

// ---------- A: notes the pack no longer has survive an ordinary save ----------
await reboot(); await loadRoutePolled(ev, sleep, 500);
await ev(`(() => { localStorage.setItem('snowroute.5w.v4.notes', JSON.stringify({ Velmar: [${JSON.stringify(NOTE)}], 'Old Lane': [${JSON.stringify(NOTE)}] })); loadRouteState('5w'); return true; })()`);
const aView = await J(`({ live: Object.keys(notes).sort(), stored: Object.keys(JSON.parse(localStorage.getItem('snowroute.5w.v4.notes'))).sort() })`);
ok('A1 the load view drops the unknown street while storage still holds it | ' + JSON.stringify(aView),
  aView.live.join() === 'Velmar' && aView.stored.join() === 'Old Lane,Velmar');
await ev(`saveAll()`);
const aSaved = await J(`Object.keys(JSON.parse(localStorage.getItem('snowroute.5w.v4.notes'))).sort()`);
ok('A2 after an ordinary save the unknown street note is still stored | ' + JSON.stringify(aSaved), aSaved.join() === 'Old Lane,Velmar');
const aRec = await J(`Object.keys(JSON.parse(recoveryObj().routes['5w'].notes)).sort()`);
ok('A3 the recovery export carries the unknown street note too | ' + JSON.stringify(aRec), aRec.join() === 'Old Lane,Velmar');

// ---------- E: a committed Finish is a deliberate clearing - the aside goes too ----------
await ev(`(() => { startClean(); markDone('Velmar', 'tap'); return true; })()`); await sleep(300);
await ev(`performReset(); true`); await sleep(300);
const eStored = await J(`Object.keys(JSON.parse(localStorage.getItem('snowroute.5w.v4.notes'))).sort()`);
ok('E1 a committed Finish clears the aside too: the unknown street note does not ride the finish save | ' + JSON.stringify(eStored), eStored.join() === '');

// ---------- B: an unrestorable created route cannot poison a backup ----------
const PACK = (name, street) => ({ name, area: 'Vaughan', primaries: [], roads: { [street]: [[[43.8, -79.57], [43.801, -79.571]]] }, reference: {} });
const BAD = { ...PACK('Old Route', 'Old Street'), box: { w: -82.6, s: 41, e: -76.6, n: 44 } };
await ev(`(async () => { await upPut('old-route', ${JSON.stringify(BAD)}); await upPut('good-route', ${JSON.stringify(PACK('Good Route', 'Good Street'))});
  localStorage.setItem(routeKeys('old-route').notes, JSON.stringify({ 'Old Street': [${JSON.stringify(NOTE)}] }));
  localStorage.setItem(routeKeys('good-route').notes, JSON.stringify({ 'Good Street': [${JSON.stringify(NOTE)}] })); return true; })()`);
await reboot(); await loadRoutePolled(ev, sleep, 500);
const bState = await J(`({ cache: Object.keys(userPackCache).sort(), packs: ROUTE_PACKS.map(p => p.id).sort() })`);
ok('B1 setup holds: the invalid route is cached but never registered | ' + JSON.stringify(bState),
  bState.cache.join() === 'good-route,old-route' && !bState.packs.includes('old-route') && bState.packs.includes('good-route'));
const bBak = await J(`(() => { const b = backupObj(); return { ups: b && b.userpacks ? Object.keys(b.userpacks).sort() : null,
  disc: typeof strictDisclosure === 'undefined' ? null : strictDisclosure,
  slot: b && b.routes['old-route'] ? Object.keys(JSON.parse(b.routes['old-route'].notes || '{}')) : null, goodSlot: !!(b && b.routes['good-route']) }; })()`);
ok('B2 the strict backup excludes the invalid definition and discloses it | ' + JSON.stringify(bBak),
  !!bBak && JSON.stringify(bBak.ups) === JSON.stringify(['good-route']) && Array.isArray(bBak.disc) && bBak.disc.includes('Old Route'));
ok('B3 the excluded route slot still rides, with its notes | ' + JSON.stringify(bBak),
  !!bBak && JSON.stringify(bBak.slot) === JSON.stringify(['Old Street']) && bBak.goodSlot === true);
const bakB = await J(`backupObj()`);
await ev(`localStorage.removeItem(routeKeys('good-route').notes); true`);
const bPlan = await ev(`(async () => { const b = JSON.parse(${JSON.stringify(JSON.stringify(bakB))}); return !!(await RESTORE.plan(b)); })()`);
ok('B4 with the device copy gone, the backup plans a restore on the same device | plan: ' + bPlan, bPlan === true);
const bRec = await J(`(() => { const r = recoveryObj(); return r ? { ups: r.userpacks ? Object.keys(r.userpacks).sort() : null, disc: recoveryDisclosure } : null; })()`);
ok('B5 the recovery export excludes it too, disclosed the same way | ' + JSON.stringify(bRec),
  !!bRec && JSON.stringify(bRec.ups) === JSON.stringify(['good-route']) && Array.isArray(bRec.disc) && bRec.disc.includes('Old Route'));
await ev(`(async () => { await upDel('old-route'); await upDel('good-route'); return true; })()`);
await reboot();
const bPlan2 = await ev(`(async () => { const b = JSON.parse(${JSON.stringify(JSON.stringify(bakB))}); return !!(await RESTORE.plan(b)); })()`);
ok('B6 the same backup plans a restore on a wiped device | plan: ' + bPlan2, bPlan2 === true);

// ---------- D: a failing write retries on a cadence, not per flush ----------
await loadRoutePolled(ev, sleep, 500);
await ev(`(() => { window.__boardTries = 0; window.__origSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (k === LS.sides) { window.__boardTries++; throw new DOMException('quota', 'QuotaExceededError'); } return window.__origSetItem.call(this, k, v); }; return true; })()`);
await ev(`saveAll()`);
const dArmed = await ev(`writePending('primary')`);
await ev(`(() => { window.__boardTries = 0; for (let i = 0; i < 30; i++) PERSIST.flush(false); return true; })()`);
const dTries = await ev(`window.__boardTries`);
ok('D1 thirty unforced flushes retry the failed save once, not thirty times | tries=' + dTries + ' armed=' + dArmed,
  dArmed === true && dTries === 1);
await ev(`PERSIST.flush(true)`);
const dTries2 = await ev(`window.__boardTries`);
ok('D2 a forced flush retries at once | tries=' + dTries2, dTries2 === 2);
await ev(`(() => { Storage.prototype.setItem = window.__origSetItem; saveAll(); return true; })()`);

const stale = await J(`(() => {
  const newer = JSON.stringify([{at:new Date().toISOString(),items:{Velmar:null}}]);
  const before = localStorage.getItem(LS.notes);
  localStorage.setItem(LS.hist,newer);
  notes = {Velmar:[{k:'note',text:'late edit',at:new Date().toISOString()}]};
  const result = saveAll();
  return {refused:!result.ok, kept:localStorage.getItem(LS.hist) === newer, untouched:localStorage.getItem(LS.notes) === before};
})()`);
ok('D3 stale board save refuses before changing notes or history', stale.refused && stale.kept && stale.untouched);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 200));
finish(R, proc);
