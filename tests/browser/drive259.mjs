import { launchDrive, finish, bootThrough, loadRoutePolled } from './harness.mjs';
const { proc, ev, consoleLog, sleep, poll } = await launchDrive();
await bootThrough(ev, poll);

// drive259: GAP-1 - the archive rule's short-route arm (C7):
// a created route under three streets, finished fully
// done, archives.

// drive232 covers the partial arm on the 34-street route;
// this drive witnesses the full-short-route arm.
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(() => { try { return JSON.stringify((${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`);
  return typeof raw === 'string' ? JSON.parse(raw) : {}; };

try {
  // Seed a two-street created route through the app's own store.
  const seeded = JSON.parse(await ev(`(async () => {
    const pack = { name: 'Gap Route', area: 'Vaughan', primaries: [], reference: {},
      roads: { Gapone: [[[43.800, -79.570], [43.801, -79.569]]],
               Gaptwo: [[[43.802, -79.572], [43.803, -79.571]]] } };
    const put = await upPut('gap1', pack);
    const all = await upGetAll();
    return JSON.stringify({ put, stored: !!(all && all.gap1) });
  })()`));
  ok('S0 a two-street created route writes to the pack store', seeded.put === true && seeded.stored === true);

  // Reload so the boot drain registers it, then load it.
  await ev(`location.reload(); true`); await sleep(1500);
  await loadRoutePolled(ev, sleep);
  await ev(`loadRoute('gap1'); true`);
  const loaded = await poll(`typeof STREETNAMES !== 'undefined' && STREETNAMES.length === 2 && activeRoute && activeRoute.id === 'gap1'`, 30000);
  ok('S1 the created route loads with exactly its two streets', loaded === true);

  // Finish it at 100%: both streets done, then Finish.
  const h0 = await J(`history.length`);
  await ev(`(() => { startClean(); for (const n of STREETNAMES) markStreet(n, true); return true; })()`);
  const fin = await J(`(() => { const r = finishRun(); return { ret: r !== null && typeof r === 'object', h: history.length, run: runStart, done: doneSet.size }; })()`);
  ok('A1 a fully-done two-street clean finishes and clears the run', fin.ret === true && fin.run === 0 && fin.done === 0);
  ok('A2 the short-route arm archives: history gains exactly one entry | h0=' + h0 + ' h=' + fin.h,
    fin.h === h0 + 1);
  const tail = await J(`(() => { const e = history[history.length - 1]; const stored = JSON.parse(localStorage.getItem(routeKeys('gap1').hist) || '[]');
    return { items: e ? Object.keys(e.items || {}).sort() : [], storedN: stored.length,
             storedItems: stored.length ? Object.keys(stored[stored.length - 1].items || {}).sort() : [] }; })()`);
  ok('A3 the archive entry covers both streets, in memory and in the stored record | ' + JSON.stringify(tail),
    JSON.stringify(tail.items) === JSON.stringify(['Gapone', 'Gaptwo']) && tail.storedN === fin.h
    && JSON.stringify(tail.storedItems) === JSON.stringify(['Gapone', 'Gaptwo']));
} catch (e) {
  R.fatal = String(e && e.message || e);
}
R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String((c.args && c.args[0]) || c.text || '').slice(0, 220));
finish(R, proc);
