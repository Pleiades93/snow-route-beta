import { launchDrive, finish, PATTERNS_GITHUB_IO, bootThrough } from './harness.mjs';
const { proc, send, S, ev, consoleLog, sleep, poll, url } = await launchDrive({ patterns: PATTERNS_GITHUB_IO });

// drive184: Beta 1.166 - the backup promise, proven by round-trip. The
// v2 envelope's one user-meaningful gap was the Settings toggles; 1.166
// carries them ADDITIVELY (a new top-level `settings` field). Claims:
//   R1 a backup of a full realistic state (two routes with progress,
//      two created routes, non-default settings, a theme override)
//      carries settings + created-route definitions + the night pair.
//   R2 after a TOTAL wipe (localStorage cleared, the userdata
//      database deleted), restoring that backup reproduces the seed
//      FIELD-FOR-FIELD: every slot raw, the settings record byte-exact,
//      the night pair, and every created-route definition in the store.
//   R3 the restored created routes actually LOAD with their progress.
//   R4 a PRE-1.166 backup (no settings field, definitions in the
//      envelope) restores into 1.166 identically: definitions land in
//      the store, route state lands, NO legacy record is resurrected,
//      and the device's own settings are left byte-untouched (the
//      missing-key rule).
const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);
const UPKEY = 'snowroute.v2.userpacks';
const SETKEY = 'snowroute.v2.settings';
const PACK = (name, street) => ({ name, area: 'Vaughan', primaries: [], roads: { [street]: [[[43.8, -79.57], [43.801, -79.571]]] }, reference: {} });
const canon = v => { if (v === null || typeof v !== 'object') return JSON.stringify(v); if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']'; return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'; };
const valEq = (a, b) => { if (a === b) return true; try { return canon(JSON.parse(a)) === canon(JSON.parse(b)); } catch (e) { return false; } }; // slot values compare semantically when they are JSON (a restore writes some records re-serialized), byte-exact otherwise
const navigate = async () => { await send('Page.navigate', { url }, S); await sleep(3000); await poll(`typeof buildBackup === 'function' && typeof restoreBackup === 'function' && !!document.getElementById('ver')`, 30000); await ev(`window.__userPacksReady`); }; // Beta 1.287 harness repair: the fixed sleep alone races the fresh page's parse on a throttled runner ('buildBackup is not defined'), and a built backup taken before the pack drain settles misses the created routes - await the drain (drive154/drive183 idiom)
// A snapshot of everything the backup promises, taken in a FRESH session
// (post-reload, at the menu, no route loaded) so the seed and restored
// snapshots are symmetric. Store records are compared through
// normalizePack - the validated form is what a restore installs, and it
// is the app's own definition of two records being the same route (the
// drain keeps legacy values verbatim; the restore writes the validated
// form, exactly as every restore before 1.166 wrote it into the record).
const snapshot = async () => JSON.parse(await ev(`(async () => { const slots = {}; for (const id of ['5w', 'rt-alpha', 'rt-beta']) { const rk = routeKeys(id); const o = {}; for (const k of Object.values(rk)) { const v = localStorage.getItem(k); if (v !== null && !k.endsWith('.v5.preload')) o[k] = v; } slots[id] = o; } const rawStore = await upGetAll(); const store = {}; for (const id of Object.keys(rawStore || {})) { const v = normalizePack(rawStore[id], {}); store[id] = v.ok ? { ...v.pack, id } : { __invalid: id }; } return JSON.stringify({ slots, settings: localStorage.getItem('${SETKEY}'), night: localStorage.getItem('snowroute.v2.night'), nightExp: localStorage.getItem('snowroute.v2.nightExp'), store }); })()`));
// the .rev exception in slotsEq: the revision counter is slot identity, not content - a restore restarts it
const slotsEq = (a, b) => { const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) { const ka = a[id] || {}, kb = b[id] || {}; const keys = new Set([...Object.keys(ka), ...Object.keys(kb)]);
    for (const k of keys) { if (k.endsWith('.rev')) { if (!(k in ka) || !(k in kb) || !/^[1-9]\d*$/.test(kb[k])) return false; continue; }
      if (!(k in ka) || !(k in kb) || !valEq(ka[k], kb[k])) return false; } } return true; };
// Store records judge content field-for-field; generation is instance identity - a restore must mint fresh.
const storeEq = (a, b) => { const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) { const x = a[id], y = b[id]; if (!x || !y) return false;
    const { gen: gx, ...cx } = x; const { gen: gy, ...cy } = y;
    if (canon(cx) !== canon(cy)) return false;
    if (typeof gy !== 'string' || gy === '' || gy === gx) return false; } return true; };

await bootThrough(ev, poll); // 5w loaded
ok('S0 app boots for the round-trip tests', await poll(`!!window.maplibregl && !!document.querySelector('#map canvas')`, 45000));

// ---------- seed: created routes via the legacy record, migrated ----------
await ev(`(() => { localStorage.setItem('${UPKEY}', JSON.stringify({ 'rt-alpha': ${JSON.stringify(PACK('Route Alpha', 'Alpha Street'))}, 'rt-beta': ${JSON.stringify(PACK('Route Beta', 'Beta Street'))} })); return true; })()`);
await navigate();
await ev(`window.__userPacksReady`);
const seeded = JSON.parse(await ev(`(async () => { const m = await upGetAll(); return JSON.stringify({ storeKeys: m ? Object.keys(m).sort() : null, legacy: localStorage.getItem('${UPKEY}') }); })()`));
ok('S1 setup: the seeded created routes migrated into the store and the legacy record is gone | ' + JSON.stringify(seeded),
  JSON.stringify(seeded.storeKeys) === JSON.stringify(['rt-alpha', 'rt-beta']) && seeded.legacy === null);

// ---------- seed: progress, settings, theme ----------
await ev(`(() => { loadRoute('5w'); return true; })()`); await sleep(800);
await ev(`(() => { markDone('Velmar', 'tap'); markDone('Mellings', 'tap'); saveAll(); return true; })()`); await sleep(300);
await ev(`(() => { loadRoute('rt-alpha'); return true; })()`); await sleep(800);
await ev(`(() => { markDone('Alpha Street', 'tap'); saveAll(); return true; })()`); await sleep(300);
await ev(`(() => { settings.vib = true; settings.chime = true; settings.chimeSound = 'bell'; saveSettings(); setThemeOverride(true); loadRoute('5w'); return true; })()`); await sleep(800);
await navigate(); // the export + seed snapshot are taken in a FRESH session (at the menu), symmetric with the post-restore snapshot - no loaded-route session state may leak into either
const bakStr = await ev(`buildBackup()`);
const bak = bakStr ? JSON.parse(bakStr) : null;
ok('R1 the backup carries the settings record, both created-route definitions, and the night pair | settings=' + (bak && bak.settings) + ' userpacks=' + (bak && bak.userpacks ? Object.keys(bak.userpacks).sort().join(',') : 'ABSENT'),
  !!bak && bak.settings === '{"vib":true,"chime":true,"chimeSound":"bell"}' && !!bak.userpacks && JSON.stringify(Object.keys(bak.userpacks).sort()) === JSON.stringify(['rt-alpha', 'rt-beta']) && typeof bak.night === 'string' && typeof bak.nightExp === 'string');
const seed1 = await snapshot();
ok('R1b the seed state is non-trivial (5w progress, created-route progress, store populated) | 5w keys=' + Object.keys(seed1.slots['5w']).length + ' alpha keys=' + Object.keys(seed1.slots['rt-alpha']).length,
  Object.keys(seed1.slots['5w']).length >= 3 && Object.keys(seed1.slots['rt-alpha']).length >= 2 && !!seed1.store && Object.keys(seed1.store).length === 2);

// ---------- wipe the origin clean ----------
await ev(`(async () => { await new Promise(res => { const rq = indexedDB.deleteDatabase('snowroute-userdata'); rq.onsuccess = () => res(true); rq.onerror = () => res(false); rq.onblocked = () => res(false); }); localStorage.clear(); return true; })()`);
await navigate();
const pristine = JSON.parse(await ev(`(async () => { const m = await upGetAll(); return JSON.stringify({ packs: ROUTE_PACKS.map(p => p.id), vib: settings.vib, chimeSound: settings.chimeSound, storeKeys: m ? Object.keys(m) : null, settingsRaw: localStorage.getItem('${SETKEY}') }); })()`));
ok('R2a the wipe is total: only the shipped route remains, settings are the defaults, the store is empty | ' + JSON.stringify(pristine),
  JSON.stringify(pristine.packs) === JSON.stringify(['5w']) && pristine.vib === false && pristine.chimeSound === 'two' && JSON.stringify(pristine.storeKeys) === '[]' && pristine.settingsRaw === null);

// ---------- restore and compare field-for-field ----------
await ev(`(async () => { await restoreBackup(JSON.parse(${JSON.stringify(JSON.stringify(bak))})); return true; })()`);
await sleep(3500); // the restore reloads
await poll(`typeof upGet === 'function' && typeof buildBackup === 'function'`, 30000); // the bundle is the terminal signal: __userPacksReady reads undefined (no wait) before the parse
await ev(`window.__userPacksReady`); // the reload's pack drain settles before the store snapshot (same repair as navigate)
const seed2 = await snapshot();
ok('R2 the restored state matches the seed FIELD-FOR-FIELD (every slot value, the night pair, every store record through the validator; generations freshly minted, revision counters restarted)'
  + ' | slotsEq=' + slotsEq(seed1.slots, seed2.slots) +
  ' storeEq=' + storeEq(seed1.store, seed2.store),
  slotsEq(seed1.slots, seed2.slots) && storeEq(seed1.store, seed2.store) && seed1.night === seed2.night && seed1.nightExp === seed2.nightExp);
ok('R2b the settings record is BYTE-exact after the round-trip | ' + seed2.settings, seed2.settings === '{"vib":true,"chime":true,"chimeSound":"bell"}' && seed1.settings === seed2.settings);
await ev(`(() => { loadRoute('rt-alpha'); return true; })()`); await sleep(1200);
const r3 = JSON.parse(await ev(`JSON.stringify({ loaded: typeof routeLoaded !== 'undefined' && routeLoaded === true && !!activeRoute && activeRoute.id === 'rt-alpha', complete: typeof streetComplete === 'function' ? streetComplete('Alpha Street') : null, vib: settings.vib, chime: settings.chime, chimeSound: settings.chimeSound })`));
ok('R3 the restored created route loads WITH its progress, and the restored settings are live in memory | ' + JSON.stringify(r3),
  r3.loaded === true && r3.complete === true && r3.vib === true && r3.chime === true && r3.chimeSound === 'bell');

// ---------- R4: a pre-1.166 backup restores into 1.166 ----------
await ev(`(() => { settings.vib = false; settings.chime = false; settings.chimeSound = 'pop'; saveSettings(); return true; })()`);
const deviceSettings = await ev(`localStorage.getItem('${SETKEY}')`);
const oldBak = { app: 'snowroute-backup', v: 2, at: new Date().toISOString(), routes: { 'rt-old': { done: '["Old Street"]' } }, userpacks: { 'rt-old': PACK('Old Route', 'Old Street') }, night: '1' }; // no settings field, no nightExp - the pre-1.166 shape
await ev(`(async () => { await restoreBackup(JSON.parse(${JSON.stringify(JSON.stringify(oldBak))})); return true; })()`);
await sleep(3500); // the restore reloads
await poll(`typeof upGet === 'function' && typeof buildBackup === 'function'`, 30000); // the bundle is the terminal signal: __userPacksReady reads undefined (no wait) before the parse
await ev(`window.__userPacksReady`); // the reload's pack drain settles before the store read (same repair as navigate)
const r4 = JSON.parse(await ev(`(async () => { const rec = await upGet('rt-old'); return JSON.stringify({ inStore: !!rec && !!rec.roads && !!rec.roads['Old Street'], done: localStorage.getItem(routeKeys('rt-old').done), legacy: localStorage.getItem('${UPKEY}'), settings: localStorage.getItem('${SETKEY}'), night: localStorage.getItem('snowroute.v2.night') }); })()`));
ok('R4 a pre-1.166 backup restores into 1.166: the definition lands in the STORE, its state lands, no legacy record is resurrected | ' + JSON.stringify(r4),
  r4.inStore === true && r4.done === '["Old Street"]' && r4.legacy === null);
ok('R4b the old backup leaves the device settings byte-untouched (missing-key rule) while its own night value lands | settings=' + r4.settings,
  r4.settings === deviceSettings && r4.night === '1');

// R5: with a route active, each pack's export entry reads its own keys.
await ev(`(() => { loadRoute('5w'); return true; })()`); await sleep(800);
await ev(`(() => { markDone('Velmar', 'tap'); markDone('Mellings', 'tap'); saveAll(); return true; })()`); await sleep(300);
await ev(`(() => { loadRoute('rt-alpha'); return true; })()`); await sleep(800);
await ev(`(() => { markDone('Alpha Street', 'tap'); saveAll(); return true; })()`); await sleep(300);
const bak5raw = await ev(`buildBackup()`);
const bak5 = bak5raw ? JSON.parse(bak5raw) : null;
const done5 = id => { if (!bak5 || !bak5.routes[id] || bak5.routes[id].done === undefined) return []; try { return JSON.parse(bak5.routes[id].done); } catch (e) { return null; } };
const d5w = done5('5w'), dA = done5('rt-alpha'), dB = done5('rt-beta');
ok('R5a with rt-alpha ACTIVE, the export still carries each pack\'s own board (5w keeps its streets, rt-beta gains none of alpha\'s) | 5w=' + JSON.stringify(d5w) + ' alpha=' + JSON.stringify(dA) + ' beta=' + JSON.stringify(dB),
  !!bak5 && Array.isArray(d5w) && d5w.includes('Velmar') && d5w.includes('Mellings') && !d5w.includes('Alpha Street') && Array.isArray(dA) && dA.includes('Alpha Street') &&
  !dA.includes('Velmar') && Array.isArray(dB) && !dB.includes('Alpha Street') && !dB.includes('Velmar'));
// R6: a started non-active pack's backup asserts its own start and snapshot.
await ev(`(() => { loadRoute('rt-beta'); return true; })()`); await sleep(800);
await ev(`startClean(); true`); await sleep(300);
const betaStart = await ev(`localStorage.getItem(routeKeys('rt-beta').start)`);
await ev(`(() => { loadRoute('rt-alpha'); return true; })()`); await sleep(800);
const bak6raw = await ev(`buildBackup()`);
const bak6 = bak6raw ? JSON.parse(bak6raw) : null;
const b6 = bak6 && bak6.routes && bak6.routes['rt-beta'] ? bak6.routes['rt-beta'] : null;
ok('R6 a started non-active pack\'s backup asserts ITS OWN start and carries its snapshot | beta ' + JSON.stringify(b6 && { start: b6.start, snap: typeof b6.snap }),
  !!b6 && betaStart !== null && b6.start === betaStart && typeof b6.snap === 'string');
await ev(`(() => { window.__origGI184 = Storage.prototype.getItem; const bad = routeKeys('rt-beta').snap; ` +
  `Storage.prototype.getItem = function (k) { if (k === bad) throw new Error('read fail'); return window.__origGI184.call(this, k); }; return true; })()`);
const bak6b = await ev(`buildBackup()`);
await ev(`(() => { Storage.prototype.getItem = window.__origGI184; return true; })()`);
ok('R6b a failed snapshot read for a started non-active pack fails the whole export (never a valid-looking backup missing it) | refused ' + (bak6b === null), bak6b === null);

// The legacy-fallback arm: the export must read the keys the route runs on.
await ev(`(() => { localStorage.clear(); return true; })()`);
await navigate();
await ev(`(() => { localStorage.setItem(LEGACY_KEYS.done, '["Velmar"]'); localStorage.setItem(LEGACY_KEYS.notes, '{"Velmar":[]}'); localStorage.setItem(LEGACY_KEYS.sides, '{"p":{},"t":{}}'); return true; })()`);
await ev(`(() => { window.__origSetItem184 = Storage.prototype.setItem; const bad = routeKeys('5w').notes; ` +
  `Storage.prototype.setItem = function (k, v) { if (k === bad) throw new Error('QuotaExceededError'); return window.__origSetItem184.call(this, k, v); }; return true; })()`);
await ev(`loadRoute('5w'); true`); await sleep(800); // the migration aborts on the notes fill; the session falls back to the legacy keys
await ev(`(() => { Storage.prototype.setItem = window.__origSetItem184; localStorage.setItem(LEGACY_KEYS.done, '["Mellings"]'); return true; })()`); // a save inside the fallback session writes the newer legacy value
const bak5bRaw = await ev(`buildBackup()`);
const bak5b = bak5bRaw ? JSON.parse(bak5bRaw) : null;
const r5b = bak5b && bak5b.routes && bak5b.routes['5w'] ? { done: bak5b.routes['5w'].done, notes: bak5b.routes['5w'].notes } : { done: null, notes: null };
ok('R5b on a legacy-fallback boot the export reads the keys the route runs on (the newer legacy values), not the fresh slot | ' + JSON.stringify(r5b), r5b.done === '["Mellings"]' && r5b.notes === '{"Velmar":[]}');

R.exceptions = consoleLog.filter(c => c.type === 'EXCEPTION');
finish(R, proc);
