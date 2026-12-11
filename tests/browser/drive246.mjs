import { launchDrive, finish, bootThrough } from './harness.mjs';
import { sheetGestures } from './sheet-gestures.mjs';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
const { setVp, mDown, mUp, grabPt, drag } = sheetGestures({ send, S, ev, sleep });
await bootThrough(ev, poll);

// drive246: the sheets close without their corner X -
// tap-away and swipe close the Streets sheet and the Pace panel.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const tapMap = async () => { await mDown(215, 300); await sleep(60); await mUp(215, 300); };

await setVp(430, 932);
ok('S0 app boots with the map active', await poll(`typeof glOk !== 'undefined' && glOk === true`, 30000));

// ---------- A: the corner X is gone from both sheet heads ----------
const a = JSON.parse(await ev(`JSON.stringify({ streets: document.querySelectorAll('#sheet .sheetHead button').length, pace: [...document.querySelectorAll('#pacePanel .sheetHead button')].map(b => b.id + ':' + b.style.display) })`));
ok('A1 neither sheet head carries a close button; the Pace head holds only the hidden detail Back button | ' + JSON.stringify(a), a.streets === 0 && a.pace.length === 1 && a.pace[0] === 'cvBackBtn:none');

// ---------- B: Streets closes on tap-away ----------
await ev(`$('streetsBtn').click(); true`);
ok('B0 the Streets sheet opens', await poll(`$('sheet').classList.contains('open')`, 10000));
await tapMap();
ok('B1 tapping the map away from the sheet closes Streets', await poll(`!$('sheet').classList.contains('open')`, 10000));
await sleep(600); // the tap-away spends the next 400 ms of taps; let it lapse before reopening

// ---------- C: Streets closes on a downward swipe ----------
await ev(`$('streetsBtn').click(); true`);
ok('C0 the Streets sheet reopens', await poll(`$('sheet').classList.contains('open')`, 10000));
await sleep(650);
const cp = await grabPt('sheet');
await drag(cp, Math.round(932 * 0.35));
ok('C1 swiping the Streets sheet down closes it', await poll(`!$('sheet').classList.contains('open')`, 10000));

// ---------- D: Pace closes on tap-away ----------
await ev(`$('paceBtn').click(); true`);
ok('D0 the Pace panel opens', await poll(`$('pacePanel').classList.contains('open')`, 10000));
await tapMap();
ok('D1 tapping the map away from the panel closes Pace', await poll(`!$('pacePanel').classList.contains('open')`, 10000));
await sleep(600); // the tap-away spends the next 400 ms of taps; let it lapse before reopening

// ---------- E: Pace closes on a downward swipe ----------
await ev(`$('paceBtn').click(); true`);
ok('E0 the Pace panel reopens', await poll(`$('pacePanel').classList.contains('open')`, 10000));
await sleep(650);
const ep = await grabPt('pacePanel');
await drag(ep, Math.round(932 * 0.35));
ok('E1 swiping the Pace panel down closes it', await poll(`!$('pacePanel').classList.contains('open')`, 10000));
finish(R, proc);
