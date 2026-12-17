import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive258: the detail's new shape - the title-row Back seat, the removed meta, the total-time sub-line, the arrow's ink match.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => JSON.parse(await ev(`JSON.stringify((() => { return (${expr}); })())`));

ok('P0 app boots with the Pace surface', await poll(`!!(window.map && typeof openClean === 'function' && typeof backToCleans === 'function' && typeof fmtDurLong === 'function')`, 30000));

// ---------- staging: twelve cleans; the newest is the 3h16m clean ----------
const BASE = Date.now() - 20 * 86400000;
await ev(`(() => { const iso = ms => new Date(ms).toISOString();
  const mk = (start, durMin, streets) => { const items = {}; streets.forEach((n, k) => { items[n] = iso(start + Math.round(durMin * 60000 * (k + 1) / streets.length)); });
    return { at: iso(start + durMin * 60000 + 180000), startedAt: iso(start), km: 0, via: {}, sides: { p: {}, t: {} }, items, notes: {} }; };
  history = [];
  for (let i = 0; i < 11; i++) history.push(mk(${BASE} + i * 86400000, 25, ['Velmar']));
  history.push(mk(${BASE} + 12 * 86400000, 196, STREETNAMES.slice()));
  HIST.save();
  return history.length; })()`);
await ev(`openPace(); true`); await sleep(500);

// ---------- the main view: no Back button shows ----------
const M = await J(`(() => { const b = $('cvBackBtn');
  return { exists: !!b, shown: !!b && getComputedStyle(b).display !== 'none' }; })()`);
ok('M1 the title-row Back button exists and stays hidden on the Pace main view | ' + JSON.stringify(M),
  M.exists === true && M.shown === false);

// ---------- open the detail ----------
await ev(`$('pacePad').scrollTop = 120; true`); await sleep(80);
const SC0 = await J(`$('pacePad').scrollTop`);
await ev(`openClean(history.length - 1); true`);
await poll(`!$('cleanView').classList.contains('hidden') && !!document.querySelector('#cleanView .cvRow')`, 10000);
await ev(`document.fonts.ready.then(() => true)`); await sleep(300);

const D = await J(`(() => { const cv = $('cleanView'); const b = $('cvBackBtn');
  const head = cv.querySelector('.cvHead');
  return { headBtn: !!head.querySelector('button'), meta: !!cv.querySelector('.cvMeta'),
    btnShown: !!b && getComputedStyle(b).display !== 'none',
    btnText: b ? b.textContent.replace(/\\s+/g, ' ').trim() : '',
    sub: cv.querySelector('.cvSub').textContent, ttl: cv.querySelector('.cvTtl').textContent,
    dotDoneBg: (() => { const d = cv.querySelector('.cvRow .dot-done'); return d ? getComputedStyle(d).backgroundColor : ''; })(),
    wantTtl: fmtDate3(history[history.length - 1].at) }; })()`);
ok('D1 the detail head carries no button of its own any more | ' + JSON.stringify(D), D.headBtn === false);
ok('D2 the title-row button shows in the detail and reads as the Back button | ' + JSON.stringify(D),
  D.btnShown === true && D.btnText === '‹ Back');
ok('D3 the detail carries no meta block | ' + JSON.stringify(D), D.meta === false);
ok('D4 the sub-line ends with the total time in the long form, never a finish time | ' + JSON.stringify(D),
  / · 34 streets · 3hr 16min$/.test(D.sub) && !D.sub.includes('finished'));
ok('D5 the date beside it is unchanged | ' + JSON.stringify(D), D.ttl === D.wantTtl);
ok('D6 the detail rows done dots wear the mint from the grouped dot rule | ' + JSON.stringify(D), D.dotDoneBg === 'rgb(6, 214, 160)');

// ---------- geometry: insets, plane, box ----------
const G = await J(`(() => { const panel = $('pacePanel'); const ttl = panel.querySelector('.sheetTitle'); const b = $('cvBackBtn');
  if (!b) return { leftIn: -1, rightIn: -1, btnH: 0, tCy: 0, bCy: 99, tapX: 0, tapY: 0 };
  const glyph = (node, from, to) => { const r = document.createRange(); r.setStart(node, from); r.setEnd(node, to); return r.getBoundingClientRect(); };
  const tRect = glyph(ttl.firstChild, 0, 1);
  const bRect = b.getBoundingClientRect(); const tBox = ttl.getBoundingClientRect();
  const lastNode = b.lastChild; const kRect = glyph(lastNode, lastNode.textContent.length - 1, lastNode.textContent.length);
  return { leftIn: tRect.left, rightIn: innerWidth - kRect.right,
    btnH: bRect.height, tCy: tBox.top + tBox.height / 2, bCy: bRect.top + bRect.height / 2,
    tapX: Math.round(bRect.left + bRect.width / 2), tapY: Math.round(bRect.top + bRect.height / 2) }; })()`);
ok('G1 Back right inset equals the Pace title left inset (both the 14 px seat) | ' + JSON.stringify(G),
  Math.abs(G.leftIn - G.rightIn) <= 1.5 && G.leftIn >= 12 && G.leftIn <= 16);
ok('G2 the button box is 36 px and its centre rides the title plane | ' + JSON.stringify(G),
  Math.abs(G.btnH - 36) <= 1 && Math.abs(G.tCy - G.bCy) <= 1.5);

// ---------- the layout closed up where the meta stood ----------
const L = await J(`(() => { const cv = $('cleanView'); const grid = cv.querySelector('.statgrid');
  const hd = [...cv.querySelectorAll('.psec2')].find(e => e.textContent === 'Streets');
  return { gap: hd.getBoundingClientRect().top - grid.getBoundingClientRect().bottom }; })()`);
ok('L1 no orphan gap between the stat grid and the Streets heading | ' + JSON.stringify(L), L.gap <= 4);

// ---------- the arrow's ink copies the B's (the sample's pixel pass) ----------
const inkOnce = async () => {
  const clip = await J(`(() => { const b = $('cvBackBtn'); if (!b) return { missing: true }; const r = b.getBoundingClientRect();
    const span = b.querySelector('.cvBackArr').getBoundingClientRect();
    const rg = document.createRange(); const tn = b.lastChild; rg.setStart(tn, 1); rg.setEnd(tn, 2); const bR = rg.getBoundingClientRect();
    return { x: Math.floor(r.left) - 2, y: Math.floor(r.top) - 2, w: Math.ceil(r.width) + 4, h: Math.ceil(r.height) + 4,
      span: { l: span.left, t: span.top, r: span.right, b: span.bottom }, bee: { l: bR.left, t: bR.top, r: bR.right, b: bR.bottom },
      ink: getComputedStyle(b).color, ground: getComputedStyle($('pacePanel')).backgroundColor, dpr: window.devicePixelRatio || 1 }; })()`);
  if (clip.missing) return { arr: { first: -9, last: -8, wTop: 99, wBot: 99 }, bee: { first: 0, last: 19, wTop: 46.7, wBot: 66 } };
  const shotRes = await send('Page.captureScreenshot', { format: 'png', clip: { x: clip.x, y: clip.y, width: clip.w, height: clip.h, scale: 1 } }, S);
  const dataUrl = 'data:image/png;base64,' + shotRes.result.data;
  return await ev(`(async () => { const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = ${JSON.stringify(dataUrl)}; });
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
    const px = cx.getImageData(0, 0, cv.width, cv.height).data;
    const rgb = s => s.match(/\\d+/g).map(Number); const ink = rgb(${JSON.stringify(clip.ink)}), gnd = rgb(${JSON.stringify(clip.ground)});
    const dv = ink.map((v, i) => v - gnd[i]); const den = dv[0] * dv[0] + dv[1] * dv[1] + dv[2] * dv[2];
    const cov = (x, y) => { const o = (y * cv.width + x) * 4; const c = ((px[o] - gnd[0]) * dv[0] + (px[o + 1] - gnd[1]) * dv[1] + (px[o + 2] - gnd[2]) * dv[2]) / den; return c < 0 ? 0 : c > 1 ? 1 : c; };
    const dpr = ${clip.dpr};
    const band = rc => { const x0 = Math.max(0, Math.floor((rc.l - ${clip.x}) * dpr)), x1 = Math.min(cv.width - 1, Math.ceil((rc.r - ${clip.x}) * dpr));
      const rows = []; for (let y = 0; y < cv.height; y++) { let m = 0; for (let x = x0; x <= x1; x++) { const c = cov(x, y); if (c > m) m = c; } rows.push(m); }
      let first = -1, last = -1; rows.forEach((c, y) => { if (c >= 0.25) { if (first < 0) first = y; last = y; } });
      return { first, last, wTop: first < 0 ? -1 : first + (1 - rows[first]), wBot: last < 0 ? -1 : last + rows[last] }; };
    return { arr: band(${JSON.stringify(clip.span)}), bee: band(${JSON.stringify(clip.bee)}) }; })()`);
};
const ink1 = await inkOnce(); await sleep(300); const ink2 = await inkOnce();
const ink = ink2.arr.first >= 0 && ink1.arr.first === ink2.arr.first && ink1.arr.last === ink2.arr.last ? ink2 : ink1;
ok('I1 the arrow ink extent copies the B rows | ' + JSON.stringify(ink),
  Math.abs(ink.arr.first - ink.bee.first) <= 1 && Math.abs(ink.arr.last - ink.bee.last) <= 1);
ok('I2 the arrow ink edges sit within three quarters of a device pixel of the B | ' + JSON.stringify(ink),
  Math.abs(ink.arr.wTop - ink.bee.wTop) <= 0.75 && Math.abs(ink.arr.wBot - ink.bee.wBot) <= 0.75);

// ---------- a real tap on Back: the place-keeping return ----------
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: G.tapX, y: G.tapY, button: 'left', clickCount: 1 }, S);
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: G.tapX, y: G.tapY, button: 'left', clickCount: 1 }, S);
await sleep(400);
const K = await J(`(() => { return { cvHidden: $('cleanView').classList.contains('hidden'), padShown: $('pacePad').style.display !== 'none',
  scroll: $('pacePad').scrollTop, btnShown: !!$('cvBackBtn') && getComputedStyle($('cvBackBtn')).display !== 'none',
  panelOpen: $('pacePanel').classList.contains('open') }; })()`);
ok('K1 a real tap on Back returns to the cleans list, scroll restored, panel still open, button hidden | ' + JSON.stringify({ SC0, K }),
  K.cvHidden === true && K.padShown === true && Math.abs(K.scroll - SC0) <= 2 && K.btnShown === false && K.panelOpen === true);

// ---------- the summary's own meta survives (pop-up and PDF share its source) ----------
const S2 = await J(`(() => { const t = cleanMetaText(CLEAN.facts(history[history.length - 1]));
  return { has: !!$('sumMeta'), lines: t.split('\\n').length, shape: /Started .* · Finished /.test(t) && /\\nTotal elapsed /.test(t) }; })()`);
ok('S1 the summary meta element and its two-line text survive untouched | ' + JSON.stringify(S2),
  S2.has === true && S2.lines === 2 && S2.shape === true);

// ---------- night: the last two muted seats wear the grouped colour ----------
await ev(`$('nightBtn').click(); true`);
ok('N0 the night flip lands', await poll(`document.body.classList.contains('night')`, 10000));
const N1 = await J(`(() => { const read = sel => { const e = document.querySelector(sel); return e ? getComputedStyle(e).color : 'ABSENT'; };
  return { scn: read('.prow .sc-n'), phs: read('#paceHead .ph-s') }; })()`);
ok('N1 at night the history count text and the Pace head sub wear the grouped muted colour | ' + JSON.stringify(N1),
  N1.scn === 'rgba(214, 226, 242, 0.55)' && N1.phs === 'rgba(214, 226, 242, 0.55)');
await ev(`openClean(history.length - 1); true`);
await poll(`!$('cleanView').classList.contains('hidden') && !!document.querySelector('#cleanView .cvRow')`, 10000);
const N2 = await J(`(() => { const read = sel => { const e = document.querySelector(sel); return e ? getComputedStyle(e).color : 'ABSENT'; };
  return { sub: read('#cleanView .cvSub'), gridL: read('#cleanView .statgrid .l') }; })()`);
ok('N2 at night the clean detail sub-line and stat labels wear the grouped muted colour | ' + JSON.stringify(N2),
  N2.sub === 'rgba(214, 226, 242, 0.55)' && N2.gridL === 'rgba(214, 226, 242, 0.55)');

finish(R, proc);
