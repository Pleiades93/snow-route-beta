// One virtual rAF clock (drive156, drive257): install it,
// set __vclockSample, step it, restore the real clock.
export const VIRTUAL_CLOCK_JS = `(() => { const v = { q: [], now: 0 }; window.__vclock = v;
  v.realRaf = window.requestAnimationFrame.bind(window); v.realCancel = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => { v.q.push(cb); return v.q.length; };
  window.cancelAnimationFrame = id => { if (id >= 1 && id <= v.q.length) v.q[id - 1] = null; };
  v.step = (steps) => { const dt = 1000 / 60;
    for (let k = 1; k <= steps; k++) { v.now += dt; const cbs = v.q.splice(0).filter(Boolean); for (const cb of cbs) cb(v.now); if (window.__vclockSample) window.__vclockSample(k, v.now); } return true; };
  v.restore = () => { window.requestAnimationFrame = v.realRaf; window.cancelAnimationFrame = v.realCancel; return true; };
  return true; })()`;
