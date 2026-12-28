// Animation-clock scrubbing shared by drive226 and drive257:
// read travelled fractions at the transition's own times,
// never the wall clock's.
export const scrubTransition = async ({ ev, poll, J }, menuId, trigger, times) => {
  const base = await J(`(() => { const cs = getComputedStyle(document.getElementById('${menuId}')).transform;
    if (!cs || cs === 'none') return 0; const v = cs.slice(7, -1).split(',').map(Number); return v[5] || 0; })()`);
  await ev(`(() => { window.__acA = null; window.__acW = true; const el = document.getElementById('${menuId}');
    const grab = () => { if (!window.__acW) return; const a = el.getAnimations().filter(x => x.transitionProperty === 'transform' && x.playState !== 'idle').pop();
      if (a) { a.pause(); window.__acA = a; window.__acW = false; if (window.__acO) window.__acO.disconnect(); } }; // a starved frame clock can let the transition finish between frames: a finished one is caught and scrubbed the same way
    window.__acO = new MutationObserver(grab); window.__acO.observe(el, { attributes: true, attributeFilter: ['class'] });
    const step = () => { if (!window.__acW) return; grab(); if (window.__acW) requestAnimationFrame(step); };
    requestAnimationFrame(step); return true; })()`);
  await trigger();
  const caught = await poll(`!!window.__acA`, 10000);
  if (!caught) { await ev(`(() => { window.__acW = false; if (window.__acO) window.__acO.disconnect(); return true; })()`); return null; }
  return await J(`(() => { const el = document.getElementById('${menuId}'); const a = window.__acA;
    const ty = () => { const cs = getComputedStyle(el).transform; if (!cs || cs === 'none') return 0; const v = cs.slice(7, -1).split(',').map(Number); return v[5] || 0; };
    const dur = a.effect.getComputedTiming().duration;
    const fracs = {};
    for (const t of ${JSON.stringify(times)}) { a.currentTime = t; fracs[t] = ${'BASE'} ? 1 - ty() / ${'BASE'} : 0; }
    a.play(); return { dur, fracs }; })()`.replaceAll('BASE', String(base)));
};
