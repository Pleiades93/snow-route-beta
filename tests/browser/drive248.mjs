import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive248: the delete pop-up blurs behind itself, and its Cancel
// wears the keep ghost in both themes; Delete stays danger.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);

ok('S0 app boots with the map active', await poll(`typeof glOk !== 'undefined' && glOk === true`, 30000));

const face = async (sel) => JSON.parse(await ev(`JSON.stringify((() => { const el = document.querySelector('${sel}');`
  + ` if (!el) return { missing: true }; const cs = getComputedStyle(el);`
  + ` return { bg: cs.backgroundColor, color: cs.color, bf: cs.backdropFilter, text: el.textContent.trim(), cls: el.className }; })())`));

const openDeletePop = async () => {
  await ev(`(() => { const d = document.querySelector('#rmRoutes .dropDel'); if (d) d.click(); return true; })()`);
  return await poll(`!$('crModal').classList.contains('hidden')`, 10000);
};

// ---------- day: open the delete pop-up through the Routes menu ----------
await ev(`$('routesBtn').click(); true`);
ok('A0 the Routes menu opens', await poll(`$('routeMenu').classList.contains('open')`, 10000));
await ev(`(() => { const r = document.querySelector('#rmRoutes .routeRow'); if (r) r.click(); return true; })()`);
ok('A0b the route dropdown opens', await poll(`!!document.querySelector('#rmRoutes .routeDrop.open')`, 10000));
ok('A1 the delete pop-up opens', await openDeletePop());

const mDay = await face('#crModal');
ok('B1 the delete pop-up backdrop blurs (day) | ' + JSON.stringify(mDay), mDay.bf === 'blur(3px)');
const noDay = await face('#crModalNo');
const cancelClasses = noDay.cls.split(' ').filter(c => c.indexOf('cancel') === 0);
ok('C0 the Cancel form wears the ghost class alone | ' + JSON.stringify(noDay),
  cancelClasses.length === 1 && cancelClasses[0] === 'cancelGhost');
ok('C1 Cancel wears the keep ghost (day) | ' + JSON.stringify(noDay),
  noDay.bg === 'rgba(20, 22, 26, 0.05)' && noDay.color === 'rgb(20, 22, 26)');
const yesDay = await face('#crModalYes');
ok('C2 Delete keeps the danger solid (day, guard) | ' + JSON.stringify(yesDay),
  yesDay.bg === 'rgb(230, 58, 46)' && yesDay.color === 'rgb(255, 255, 255)');
await ev(`$('crModalNo').click(); true`);
await sleep(300);

// ---------- the sibling: the Finish pop-up blurs too ----------
await ev(`$('resetBtn').click(); true`);
ok('A2 the Finish pop-up opens', await poll(`!$('finModal').classList.contains('hidden')`, 10000));
const fin = await face('#finModal');
ok('B2 the Finish pop-up backdrop blurs | ' + JSON.stringify(fin), fin.bf === 'blur(3px)');
await ev(`$('finNo').click(); true`);
await sleep(300);

// ---------- control: the plain close form keeps its unstyled face ----------
await ev(`crConfirm('Check', 'plain form', null); true`);
await poll(`!$('crModal').classList.contains('hidden')`, 10000);
const noPlain = await face('#crModalNo');
ok('X1 the plain close form keeps the card-ink face (control) | ' + JSON.stringify(noPlain),
  noPlain.text === '✕' && !noPlain.cls.includes('cancelGhost') && noPlain.bg === 'rgb(239, 239, 239)' && noPlain.color === 'rgb(0, 0, 0)');
await ev(`$('crModalNo').click(); true`);
await sleep(300);

// ---------- night: the same pop-up, the ghost's night face ----------
await ev(`(function(){ if (typeof setThemeOverride === 'function') setThemeOverride(true); if (typeof applyNight === 'function') applyNight(); return true; })()`);
ok('A3 night theme is on', await poll(`document.body.classList.contains('night')`, 10000));
ok('A4 the delete pop-up opens at night', await openDeletePop());
const mNight = await face('#crModal');
ok('B3 the delete pop-up backdrop blurs (night) | ' + JSON.stringify(mNight), mNight.bf === 'blur(3px)');
const noNight = await face('#crModalNo');
ok('C3 Cancel wears the keep ghost (night) | ' + JSON.stringify(noNight),
  noNight.bg === 'rgba(255, 255, 255, 0.06)' && noNight.color === 'rgb(242, 243, 245)');
const yesNight = await face('#crModalYes');
ok('C4 Delete keeps the danger solid (night, guard) | ' + JSON.stringify(yesNight),
  yesNight.bg === 'rgb(230, 58, 46)' && yesNight.color === 'rgb(255, 255, 255)');
await ev(`$('crModalNo').click(); true`);
finish(R, proc);
