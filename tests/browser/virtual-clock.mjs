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

// Perf variant (drive257): performance.now pinned to the
// virtual timeline, seeded from the real clock; advance(ms)
// moves it per staged move.
export const VIRTUAL_CLOCK_PERF_JS = VIRTUAL_CLOCK_JS
  .replace('window.__vclock = v;', 'window.__vclock = v; v.now = performance.now(); v.realPerf = performance.now.bind(performance); performance.now = () => v.now; v.advance = (ms) => { v.now += ms; return true; };')
  .replace('window.cancelAnimationFrame = v.realCancel; return true; };', 'window.cancelAnimationFrame = v.realCancel; performance.now = v.realPerf; return true; };');

// Perf-only variant (drive257 X/Y): the same pin, rAF
// left real - those springs run and are interrupted in
// real time.
export const VIRTUAL_CLOCK_PERF_ONLY_JS = `(() => { const realPerf = performance.now.bind(performance); const v = { now: realPerf() }; window.__vperf = v;
  performance.now = () => v.now;
  v.advance = (ms) => { v.now += ms; return true; };
  v.restore = () => { performance.now = realPerf; return true; };
  return true; })()`;
