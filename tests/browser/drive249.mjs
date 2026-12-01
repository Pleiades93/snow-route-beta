import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive249: the Finish pop-up's Cancel wears the danger solid,
// Finish clean the keep ghost, both themes; neighbours guard.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);

ok('S0 app boots with the map active', await poll(`typeof glOk !== 'undefined' && glOk === true`, 30000));

const face = async (sel) => JSON.parse(await ev(`JSON.stringify((() => { const el = document.querySelector('${sel}');`
  + ` if (!el) return { missing: true }; const cs = getComputedStyle(el);`
  + ` return { bg: cs.backgroundColor, color: cs.color, text: el.textContent.trim(), cls: el.className }; })())`));

const openFinishPop = async () => {
  await ev(`$('resetBtn').click(); true`);
  return await poll(`!$('finModal').classList.contains('hidden')`, 10000);
};
const openDeletePop = async () => {
  await ev(`(() => { const d = document.querySelector('#rmRoutes .dropDel'); if (d) d.click(); return true; })()`);
  return await poll(`!$('crModal').classList.contains('hidden')`, 10000);
};

// ---------- day: the Finish pop-up ----------
ok('A1 the Finish pop-up opens (day)', await openFinishPop());
const noDay = await face('#finNo');
ok('F1 Cancel wears the danger solid (day) | ' + JSON.stringify(noDay),
  noDay.bg === 'rgb(230, 58, 46)' && noDay.color === 'rgb(255, 255, 255)');
const yesDay = await face('#finYes');
ok('F2 Finish clean wears the keep ghost (day) | ' + JSON.stringify(yesDay),
  yesDay.bg === 'rgba(20, 22, 26, 0.05)' && yesDay.color === 'rgb(20, 22, 26)');
await ev(`$('finNo').click(); true`);
await sleep(300);

// ---------- day guards: the delete pop-up keeps its faces ----------
await ev(`$('routesBtn').click(); true`);
ok('A2 the Routes menu opens', await poll(`$('routeMenu').classList.contains('open')`, 10000));
await ev(`(() => { const r = document.querySelector('#rmRoutes .routeRow'); if (r) r.click(); return true; })()`);
ok('A2b the route dropdown opens', await poll(`!!document.querySelector('#rmRoutes .routeDrop.open')`, 10000));
ok('A2c the delete pop-up opens (day, guard)', await openDeletePop());
const delYesDay = await face('#crModalYes');
ok('G1 Delete keeps the danger solid (day, guard) | ' + JSON.stringify(delYesDay),
  delYesDay.bg === 'rgb(230, 58, 46)' && delYesDay.color === 'rgb(255, 255, 255)');
const delNoDay = await face('#crModalNo');
ok('G2 the delete Cancel keeps the keep ghost (day, guard) | ' + JSON.stringify(delNoDay),
  delNoDay.bg === 'rgba(20, 22, 26, 0.05)' && delNoDay.color === 'rgb(20, 22, 26)');
await ev(`$('crModalNo').click(); true`);
await sleep(300);

// ---------- guard: the note pop-up's Cancel keeps the danger solid ----------
await ev(`openNote('Velmar'); true`);
ok('A3 the note pop-up opens (guard)', await poll(`!$('noteModal').classList.contains('hidden')`, 10000));
const noteNo = await face('#noteNo');
ok('G3 the note Cancel keeps the danger solid (guard) | ' + JSON.stringify(noteNo),
  noteNo.bg === 'rgb(230, 58, 46)' && noteNo.color === 'rgb(255, 255, 255)');
await ev(`$('noteNo').click(); true`);
await sleep(300);

// ---------- night: the same faces in the ghost's night form ----------
await ev(`(function(){ if (typeof setThemeOverride === 'function') setThemeOverride(true); if (typeof applyNight === 'function') applyNight(); return true; })()`);
ok('A4 night theme is on', await poll(`document.body.classList.contains('night')`, 10000));
ok('A5 the Finish pop-up opens (night)', await openFinishPop());
const noNight = await face('#finNo');
ok('F3 Cancel wears the danger solid (night) | ' + JSON.stringify(noNight),
  noNight.bg === 'rgb(230, 58, 46)' && noNight.color === 'rgb(255, 255, 255)');
const yesNight = await face('#finYes');
ok('F4 Finish clean wears the keep ghost (night) | ' + JSON.stringify(yesNight),
  yesNight.bg === 'rgba(255, 255, 255, 0.06)' && yesNight.color === 'rgb(242, 243, 245)');
await ev(`$('finNo').click(); true`);
await sleep(300);
ok('A6 the delete pop-up opens (night, guard)', await openDeletePop());
const delYesNight = await face('#crModalYes');
ok('G4 Delete keeps the danger solid (night, guard) | ' + JSON.stringify(delYesNight),
  delYesNight.bg === 'rgb(230, 58, 46)' && delYesNight.color === 'rgb(255, 255, 255)');
const delNoNight = await face('#crModalNo');
ok('G5 the delete Cancel keeps the keep ghost (night, guard) | ' + JSON.stringify(delNoNight),
  delNoNight.bg === 'rgba(255, 255, 255, 0.06)' && delNoNight.color === 'rgb(242, 243, 245)');
await ev(`$('crModalNo').click(); true`);
finish(R, proc);
