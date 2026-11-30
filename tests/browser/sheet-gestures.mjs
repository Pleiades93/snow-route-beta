// Gesture helpers shared by the drives that drag the sheets:
// CDP mouse, viewport override, grab point and the timed drag.
export function sheetGestures({ send, S, ev, sleep }) {
  const setVp = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true }, S); await sleep(500); };
  const mDown = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, S); };
  const mMove = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left' }, S); };
  const mUp = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, S); };
  const grabPt = async (id) => JSON.parse(await ev(`(() => { const r = document.getElementById('${id}').querySelector('.grab').getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + 6) }); })()`));
  // the small first move matters: a first jump straight to 40% of
  // the travel never engages the drag
  const drag = async (pt, dy) => { await mDown(pt.x, pt.y); await mMove(pt.x, pt.y + Math.sign(dy) * 6); await sleep(100);
    await mMove(pt.x, pt.y + Math.round(dy * 0.45)); await sleep(80); await mMove(pt.x, pt.y + Math.round(dy * 0.8)); await sleep(80);
    await mMove(pt.x, pt.y + dy); await sleep(150); await mUp(pt.x, pt.y + dy); await sleep(800); };
  return { setVp, mDown, mMove, mUp, grabPt, drag };
}
