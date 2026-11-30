import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, send, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive244: a basemap swap fired while the page is genuinely hidden
// (a second target in front, so animation frames stop)

// must restack the route and GPS layers when the page returns - the
// missing regression net for the hidden-page restack.

// drive232's visibilityState stub cannot suspend frames, so this
// drive hides the page for real.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);

ok('S0 route loaded with the full stack', await poll(`routeLoaded === true && !!map.getSource('centres') && !!map.getSource('gps')`, 30000));

const t2 = await send('Target.createTarget', { url: 'about:blank' });
await send('Target.attachToTarget', { targetId: t2.result.targetId, flatten: true });
await send('Target.activateTarget', { targetId: t2.result.targetId });
await sleep(600);
ok('H1 the app page is genuinely hidden, not a visibility stub', await ev(`document.hidden === true && document.visibilityState === 'hidden'`));
const rafFired = await ev(`new Promise(r => { let f = false; requestAnimationFrame(() => { f = true; }); setTimeout(() => r(f), 900); })`);
ok('H2 animation frames are suspended while hidden (the defect precondition)', rafFired === false);
const timerMs = await ev(`new Promise(r => { const t0 = Date.now(); setTimeout(() => r(Date.now() - t0), 400); })`);
ok('H3 timers still run while hidden, so the swap deadline can expire unseen | ' + timerMs + 'ms', typeof timerMs === 'number' && timerMs > 0);

await ev(`setBasemap(); true`); // the swap the theme tick fires, while hidden
await sleep(16000); // past the 12 s last-resort deadline, still hidden

const targets = await send('Target.getTargets', {});
const app = targets.result.targetInfos.find(t => t.url.includes('tracker-source'));
await send('Target.activateTarget', { targetId: app.targetId });
const healed = await poll(`!!map.getSource('centres') && !!map.getSource('gps')`, 20000);
ok('H4 on return the route and GPS layers are restacked with no reload', healed === true);
const stack = await ev(`(() => { const st = map.getStyle(); return { layers: st && st.layers ? st.layers.filter(l => l.source === 'centres').length : 0, armed: restackArmed, loaded: map.isStyleLoaded() }; })()`);
ok('H5 the stack is whole and the guard retired after the successful restack | ' + JSON.stringify(stack),
  !!stack && stack.layers > 0 && stack.armed === false);
finish(R, proc);
