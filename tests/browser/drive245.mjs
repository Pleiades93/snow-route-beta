import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, send, S, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive245: the Map & UI round - Locate selects the stretch it
// flies to, the selection pulse honours reduced motion,

// the note pop-up: solid red Cancel, street-name title, blurred
// backdrop; the street pop-up wears the one night black,

// and a created route with no primaries opens on Secondaries.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const J = async (expr) => { const raw = await ev(`(async () => { try { return JSON.stringify(await (${expr})); } catch (e) { return JSON.stringify({ __err: String(e && e.message || e) }); } })()`);
  return typeof raw === 'string' ? JSON.parse(raw) : {}; };
const reboot = async () => { await ev(`location.reload(); true`); await sleep(2500); await poll(`typeof RESTORE !== 'undefined' && !!window.__userPacksReady`, 30000); await ev(`window.__userPacksReady`); };

ok('S0 app boots with the map active', await poll(`typeof glOk !== 'undefined' && glOk === true`, 30000));

// ---------- A: Locate selects the stretch it flies to ----------
await ev(`(() => { if (!$('sheet').classList.contains('open')) $('streetsBtn').click(); return true; })()`);
await poll(`document.querySelectorAll('#streetList .srow').length > 0`, 10000);
await ev(`(() => { const row = [...document.querySelectorAll('#streetList .srow')].find(r => r.textContent.includes('Velmar')); row.querySelector('.sloc').click(); return true; })()`);
await poll(`!map.isMoving() && !map.isZooming()`, 20000); await sleep(400);
const a = await J(`(() => { const idx = sel && sel.idx; const part = STRETCH['Velmar'].parts[idx];
  const pts = part.map(p => map.project([p[1], p[0]]));
  const onScreen = pts.filter(p => p.x >= 0 && p.x <= 420 && p.y >= 0 && p.y <= 900).length;
  return { idx, total: STRETCH['Velmar'].parts.length, onScreen, nPts: pts.length, status: $('selStatus').textContent, popShown: !$('selPop').classList.contains('hidden') }; })()`);
ok('A1 Locate on Velmar selects a stretch that is on screen at the flown-to centre | ' + JSON.stringify(a),
  !!a && a.onScreen > 0 && a.popShown === true);
ok('A2 the pop-up names the selected stretch | ' + JSON.stringify(a),
  !!a && a.status.indexOf('Stretch ' + (a.idx + 1) + ' of ' + a.total) === 0);

// ---------- B: the selection pulse honours reduced motion ----------
const sample = async (breath = false) => await J(`(async () => { const out = [];
  for (let i = 0; i < ${breath ? 40 : 8}; i++) { out.push(map.getPaintProperty('sel-glow1-s', 'line-opacity'));
  if (${breath} && Math.max(...out) - Math.min(...out) > 0.02) break;
  await new Promise(r => setTimeout(r, 130)); } return out; })()`);
const spread = (arr) => Array.isArray(arr) && arr.length && arr.every(v => typeof v === 'number') ? Math.max(...arr) - Math.min(...arr) : -1;
// B1 samples until the swing shows: the pulse cycle runs
// ~2-3 s, longer than any fixed short window.
const b0 = await sample(true);
ok('B1 control: without reduced motion the selection glow breathes | ' + JSON.stringify(b0), spread(b0) > 0.02);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, S);
await sleep(500);
await sample(); // flush: a tick queued before the flip can land inside the first judged set
const b1 = await sample();
ok('B2 a live switch to reduced motion stops the breathing where it stands | ' + JSON.stringify(b1), spread(b1) === 0);
await ev(`deselect(); true`); await sleep(250);
await ev(`(() => { const c = STRETCH['Velmar'].line[Math.floor(STRETCH['Velmar'].line.length / 2)]; selectStretch('Velmar', 0, c); return true; })()`); await sleep(300);
const b2 = await sample();
ok('B3 a fresh selection under reduced motion is steady from the start | ' + JSON.stringify(b2), spread(b2) === 0 && b2[0] > 0.1);
// B4: a basemap rebuild repaints base glow opacities; the hold must
// be re-applied after, or the selection stays dim.
await ev(`setBasemap(); true`);
await poll(`map.isStyleLoaded() && !!map.getLayer('sel-glow1-s')`, 20000); await sleep(700);
const b3r = await sample();
ok('B4 a basemap rebuild under reduced motion keeps the hold: the glow holds its lit value, not the base the rebuild painted | ' + JSON.stringify(b3r), spread(b3r) === 0 && b3r[0] > 0.1);
await send('Emulation.setEmulatedMedia', { features: [] }, S);

// ---------- C: the two pop-up fixes, at night ----------
await ev(`(function(){ setThemeOverride(true); applyNight(); setBasemap(); return new Promise(res => { const t0 = Date.now(); ` +
  `(function chk(){ let l = false; try { l = map.isStyleLoaded(); } catch (e) {} if (l || Date.now() - t0 > 20000) res(true); else setTimeout(chk, 200); })(); }); })()`);
ok('C0 night is on', await ev(`document.body.classList.contains('night')`) === true);
await sleep(300);
const c1 = await J(`(() => ({ sp: getComputedStyle($('selPop')).backgroundColor, sheet: getComputedStyle($('sheet')).backgroundColor,
  cp: getComputedStyle($('confirmPill')).backgroundColor, popShown: !$('selPop').classList.contains('hidden') }))()`);
ok('C1 the street pop-up wears the same night black as the sheets | ' + JSON.stringify(c1),
  !!c1 && c1.popShown === true && c1.sp === c1.sheet && c1.sp === 'rgb(32, 33, 37)');
ok('C2 the confirm pill mirrors the same black, never its own | ' + JSON.stringify(c1), !!c1 && c1.cp === c1.sp);
await ev(`openNote('Velmar'); true`); await sleep(500);
const c3 = await J(`(() => { const cs = getComputedStyle; return { open: !$('noteModal').classList.contains('hidden'),
  noBg: cs($('noteNo')).backgroundColor, noColor: cs($('noteNo')).color, yesBg: cs($('noteYes')).backgroundImage,
  title: $('noteTitle').textContent, bf: cs($('noteModal')).backdropFilter, dim: cs($('noteModal')).backgroundColor }; })()`);
ok('C3 the note pop-up Cancel wears the shared danger solid, white text; Save note stays blue | ' + JSON.stringify(c3),
  !!c3 && c3.open === true && c3.noBg === 'rgb(230, 58, 46)' && c3.noColor === 'rgb(255, 255, 255)' && (c3.yesBg || '').includes('61, 101, 239'));
ok('C4 the note pop-up title is the full street name | ' + JSON.stringify(c3), !!c3 && c3.title === 'Velmar Drive');
ok('C5 the note pop-up backdrop dims and blurs like the other pop-ups | ' + JSON.stringify(c3),
  !!c3 && c3.bf === 'blur(3px)' && c3.dim === 'rgba(10, 12, 16, 0.55)');
await ev(`$('noteNo').click(); true`);

// ---------- D: a created route with no primaries opens on Secondaries ----------
await ev(`(() => { if (!$('sheet').classList.contains('open')) $('streetsBtn').click(); return true; })()`); await sleep(650);
const d0 = await J(`(() => ({ filter: listFilter, head: $('stGroupN').textContent, rows: document.querySelectorAll('#streetList .srow').length }))()`);
ok('D0 control: the shipped route opens on Primaries | ' + JSON.stringify(d0),
  !!d0 && d0.filter === 'primaries' && d0.head === 'PRIMARIES' && d0.rows === 6);
const PACK = { name: 'North Route', area: 'Vaughan', primaries: [], roads: { 'Alpha Street': [[[43.8, -79.57], [43.801, -79.571]]], 'Beta Street': [[[43.802, -79.572], [43.803, -79.573]]] }, reference: {} };
await ev(`(async () => { await upPut('north-route', ${JSON.stringify(PACK)}); return true; })()`);
await reboot();
await ev(`loadRoute('north-route'); true`);
ok('D setup: the created route is the active route', await poll(`routeLoaded === true && !!activeRoute && activeRoute.id === 'north-route' && STREETNAMES.includes('Alpha Street')`, 30000));
await ev(`(() => { if (!$('sheet').classList.contains('open')) $('streetsBtn').click(); return true; })()`); await sleep(650);
const d1 = await J(`(() => ({ filter: listFilter, head: $('stGroupN').textContent, count: $('stGroupC').textContent, rows: document.querySelectorAll('#streetList .srow').length }))()`);
ok('D1 a created route with no primaries opens the Streets list on Secondaries | ' + JSON.stringify(d1),
  !!d1 && d1.filter === 'secondaries' && d1.head === 'SECONDARIES' && d1.rows === 2);
finish(R, proc);
