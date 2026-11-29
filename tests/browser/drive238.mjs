import { launchDrive, finish, bootThrough } from './harness.mjs';

// drive238: press-row clears - a press highlight is
// cleared by the next press and by window blur.
const { proc, ev, consoleLog, poll } = await launchDrive();
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
await bootThrough(ev, poll);

await ev(`document.getElementById('streetsBtn').click(); true`);
const rowsReady = await poll(`document.querySelectorAll('#sheet .srow').length >= 2`, 20000);
ok('W0 the Streets sheet renders at least two rows | rowsReady ' + rowsReady, rowsReady === true);

const p037 = JSON.parse(await ev(`(() => {
  const rows = document.querySelectorAll('#sheet .srow');
  const A = rows[0], B = rows[1];
  const pd = el => el.dispatchEvent(new PointerEvent('pointerdown',
    { bubbles: true, pointerType: 'touch', clientX: 8, clientY: 8 }));
  pd(A);
  const aOn = A.classList.contains('pressOn');
  pd(B);
  return JSON.stringify({ aOn, aOff: !A.classList.contains('pressOn'), bOn: B.classList.contains('pressOn') });
})()`));
ok('P037 a fresh press clears the previous row\'s press highlight | ' + JSON.stringify(p037),
  p037.aOn === true && p037.aOff === true && p037.bOn === true);

const p081 = JSON.parse(await ev(`(() => {
  const A = document.querySelectorAll('#sheet .srow')[0];
  A.dispatchEvent(new PointerEvent('pointerdown',
    { bubbles: true, pointerType: 'touch', clientX: 8, clientY: 8 }));
  const aOn = A.classList.contains('pressOn');
  window.dispatchEvent(new Event('blur'));
  return JSON.stringify({ aOn, aOff: !A.classList.contains('pressOn') });
})()`));
ok('P081 window blur clears the pressed row\'s highlight | ' + JSON.stringify(p081),
  p081.aOn === true && p081.aOff === true);

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION').map(c => String(c.text || '').slice(0, 220));
finish(R, proc);
