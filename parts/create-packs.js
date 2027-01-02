// ===== CREATE A ROUTE ===== taps choose identity, never geometry: shapes come from the extract, stitched by the sandbox's rules
const USERPACKS_KEY = 'snowroute.v2.userpacks'; // the on-device record of created routes: { <id>: <pack> }. Shipped packs live in data.js; created packs live here.
const SHIPPED_PACK_IDS = new Set(ROUTE_PACKS.map(p => p.id)); // captured at eval, BEFORE any user pack merges - data.js holds shipped packs only
const SHIPPED_DELETED_KEY = 'snowroute.v2.shippeddeleted'; // tombstones for deleted shipped packs: their definition lives in code, so deletion writes this record; device-only, never backed up
/** @param {any} x @returns {boolean} */
function isStrVal(x) { return typeof x === 'string'; }
/** @returns {string[]|null} */
function readShippedDeleted() { // the stored tombstone list, or null when unreadable (strict writers treat null as failure, never rewrite blind)
  try { const raw = localStorage.getItem(SHIPPED_DELETED_KEY); if (raw == null) return []; const o = JSON.parse(raw); return Array.isArray(o) ? o.filter(isStrVal) : null; } catch (e) { return null; }
}
function loadShippedDeleted() { const r = readShippedDeleted(); return r || []; }
function readUserPacks() { // the stored record, or null when unreadable (strict callers treat null as failure; lenient ones use loadUserPacks)
  try { const raw = localStorage.getItem(USERPACKS_KEY); if (raw == null) return {}; const o = JSON.parse(raw); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : null; } catch (e) { return null; }
}
function loadUserPacks() { const r = readUserPacks(); return r || {}; }
// ===== created routes in IndexedDB, one record each ===== a save touches only its route; every write verified by read-back
const UP_IDB_NAME = 'snowroute-userdata', UP_IDB_STORE = 'packs';
const PH_IDB_STORE = 'photos'; // photo files share the packs database (version 2): one opener upgrades both stores in place
const UP_MIG_KEY = 'snowroute.v2.userpacks.migrated'; // '1' once a legacy drain completed with parity verified; boot reads the legacy record whenever present, marker or not
const UP_READ_FAILED = {}; // a failed store read stays distinguishable from an absent route: overwriting an unread route is refused before writing
const UP_TX_FAILED = {}; // internal: a store transaction that errored, aborted, or never opened - distinct from a successful read of an absent key
let userPackCache = /** @type {UserPacksRecord} */ ({}); // the merged {id: pack} picture of both homes (the backup export's source); it reflects only verified writes
let upStoreComplete = false; // true once the boot read succeeded: only then is the cache provably complete and the strict backup export allowed
let upStatus = /** @type {UserPacksStatus} */ ({ state: 'boot' }); // the init outcome, exposed as window.__userPacksStatus for the battery (the migratePack status-object precedent)
/** @param {any} v @returns {string} */
function upCanon(v) { if (v === null || typeof v !== 'object') return JSON.stringify(v);
if (Array.isArray(v)) return '[' + v.map(upCanon).join(',') + ']';
return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + upCanon(v[k])).join(',') + '}';
} // key-order-insensitive canonical form: IndexedDB round-trips are not byte channels, so equality judges content, never key order
/** @returns {Promise<any>} */
function upIdbOpen() { return new Promise(res => { let rq; try { rq = indexedDB.open(UP_IDB_NAME,
  2); } catch (e) { res(null); return; } rq.onupgradeneeded = () => { const db = rq.result; if (!db.objectStoreNames.contains(UP_IDB_STORE)) db.createObjectStore(UP_IDB_STORE,
  { keyPath: 'id' }); if (!db.objectStoreNames.contains(PH_IDB_STORE)) db.createObjectStore(PH_IDB_STORE,
  { keyPath: 'id' }); }; rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null); });
}
/** @param {string} mode @param {(store: AppIdbStore) => AppIdbRequest} fn @returns {Promise<any>} */
function upTx(mode, fn) { return new Promise(res => { upIdbOpen().then(db => { if (!db) { res(UP_TX_FAILED); return; } 
/** @type {AppIdbRequest|undefined} */
let req; try { const tx = db.transaction(UP_IDB_STORE, mode); tx.oncomplete = () => { db.close(); res(req ?
  req.result :
    true); }; const failTx = () => { db.close(); res(UP_TX_FAILED); }; tx.onerror = failTx; tx.onabort = failTx; req = fn(tx.objectStore(UP_IDB_STORE)); } catch (e) { try { db.close(); } catch (e2) {} res(UP_TX_FAILED); } }); });
} // one short transaction per operation: a write counts at transaction COMPLETE, never at request success alone
/** @returns {Promise<any>} */
async function upGetAll() { const all = await upTx('readonly', st => st.getAll()); if (all === UP_TX_FAILED || !Array.isArray(all)) return null;
const map = /** @type {Record<string,any>} */ ({});
for (const rec of all) if (rec && typeof rec === 'object' && typeof rec.id === 'string') map[rec.id] = rec; return map; } // {id: pack} for the whole store; null on any failure
/** @returns {null} */
function nullOnFail() { return null; } // a failed store read degrades to null at the catch sites that share this handler
// one pack: the pack, null when absent, UP_READ_FAILED when the read itself failed - the distinction is the point
/** @param {string} id @returns {Promise<any>} */
async function upGet(id) { const rec = await upTx('readonly', st => st.get(id)); if (rec === UP_TX_FAILED) return UP_READ_FAILED; return rec === undefined ? null : rec; }
/** @param {string} id @param {RoutePack} pack @param {boolean} [createOnly] @param {() => void} [onUnverified] @returns {Promise<boolean>} */
async function upPut(id, pack, createOnly = false, onUnverified) { const rec = { ...pack, id };
// Keep the existence check and insert in one serialized transaction.
let queued = false;
const w = await upTx('readwrite', st => {
  if (!createOnly) return st.put(rec);
  const check = st.get(id);
  check.onsuccess = () => {
    if (check.result !== undefined) return;
    try { st.put(rec); queued = true; } catch (e) { return; }
  };
  return check;
});
if (w === UP_TX_FAILED || (createOnly && !queued)) return false;
const back = await upGet(id);
if (back === UP_READ_FAILED && onUnverified) onUnverified();
return !!back && back !== UP_READ_FAILED && upCanon(back) === upCanon(rec);
} // a created-route write counts only when the record reads back content-equal - the gate every caller refuses on
/** @param {string} id @param {RoutePack} rec @returns {string} */
function upCanonPack(id, rec) { // the compare form: the record as the picker builds its row, so a raw stored record matches its own row
  const v = normalizePack(rec, {});
  return v.ok ? upCanon({ ...v.pack, id }) : upCanon({ ...rec, id });
}
/** @param {string} id @param {RoutePack} [expected] @returns {Promise<string>} */
async function upDel(id, expected) { // with an expected pack, compare-and-delete in one transaction: a different stored record is never deleted
const want = expected ? upCanonPack(id, expected) : null;
let seen = false; // an expected record that was never present is 'absent', never 'deleted': the caller must vouch for the route's other home
const w = await upTx('readwrite', st => {
  const check = st.get(id);
  check.onsuccess = () => {
    if (check.result === undefined) return;
    seen = true;
    if (want !== null && upCanonPack(id, check.result) !== want) return;
    try { st.delete(id); } catch (e) { return; }
  };
  return check;
});
if (w === UP_TX_FAILED) return 'failed';
const back = await upGet(id);
if (back === UP_READ_FAILED) return 'unverified';
if (back === null) return seen || want === null ? 'deleted' : 'absent';
return want !== null && upCanon(back) !== want ? 'changed' : 'failed';
} // outcomes: deleted, changed, unverified, failed, absent - each names what the caller may claim happened
/** @param {string} id @param {string} gen @param {boolean} [displace] @param {any} [expect] @returns {Promise<string|null>} */
async function upBackfillGen(id, gen, displace = false, expect) { // one transaction: adopt the stored generation (first writer wins), refuse an absent record, write only the gen field
  let refused = false;
  const w = await upTx('readwrite', st => {
    const check = st.get(id);
    check.onsuccess = () => {
      const rec = check.result;
      if (!rec || typeof rec !== 'object') return; // absent: the drain owns creation, the backfill never creates a record
      if (expect && upCanonPack(id, { ...rec, gen: '' }) !== upCanonPack(id, { ...expect, gen: '' })) { refused = true; return; } // not the verified instance: nothing is adopted from it
      const cur = typeof rec.gen === 'string' ? rec.gen : '';
      if (displace && expect && cur && cur !== (typeof expect.gen === 'string' ? expect.gen : '')) { refused = true; return; } // displacement reaches only the verified generation: a replacement's own generation is never overwritten
      if (cur && (cur === gen || !displace)) return; // a generation stands: it is adopted as-is
      try { st.put({ ...rec, gen }); } catch (e) { return; }
    };
    return check;
  });
  if (w === UP_TX_FAILED || refused) return null;
  const back = await upGet(id);
  if (expect && (!back || back === UP_READ_FAILED || typeof back !== 'object' || upCanonPack(id, { ...back, gen: '' }) !== upCanonPack(id, { ...expect, gen: '' }))) return null; // the read-back must still be the verified instance
  return (back && back !== UP_READ_FAILED && typeof back.gen === 'string' && back.gen) ? back.gen : null;
} // the read-back is the truth: the adopted generation is whatever the store now holds
/** @param {string} id @param {string} gen @param {any} expect @returns {Promise<boolean>} */
async function upUnanchorGen(id, gen, expect) { // undo this boot's own mint: clear the gen field only while the record is still the verified instance carrying it
  let refused = false;
  const w = await upTx('readwrite', st => {
    const check = st.get(id);
    check.onsuccess = () => {
      const rec = check.result;
      if (!rec || typeof rec !== 'object' || rec.gen !== gen) { refused = true; return; } // not this boot's mint: another writer's generation is never cleared
      if (upCanonPack(id, { ...rec, gen: '' }) !== upCanonPack(id, { ...expect, gen: '' })) { refused = true; return; }
      try { st.put({ ...rec, gen: '' }); } catch (e) { refused = true; }
    };
    return check;
  });
  if (w === UP_TX_FAILED || refused) return false;
  const back = await upGet(id);
  return !!(back && back !== UP_READ_FAILED && typeof back === 'object' && !(typeof back.gen === 'string' && back.gen));
}
/** @returns {string} */
function newRouteGen() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); } // a creation generation: two instances of one route id never share one
/** @param {string} id @param {any} a @param {any} b @returns {boolean} */
function packInstanceDiffers(id, a, b) { // generation decides when both instances carry one; content decides for records written before generations existed
  if (a && b && a.gen && b.gen) return a.gen !== b.gen;
  return upCanonPack(id, a) !== upCanonPack(id, b);
}
const INSTREG_KEY = 'snowroute.v2.instreg'; // the pre-1.347 whole-map witness key: read as a fallback only, never written again
const INSTREG_PREFIX = 'snowroute.v2.instreg.'; // one key per route: announcements never read-modify-write a shared map across tabs
const INSTOMB_PREFIX = 'snowroute.v2.instomb.'; // one key per route: the generation a verified delete retired ('legacy': generation-less)
const RETSET_PREFIX = 'snowroute.v2.retset.'; // one key per route: every archived retired generation in a single record
const RETARM_PREFIX = 'snowroute.v2.retarm.'; // one key per retired generation beside the record: a stale record write cannot clobber it
/** @param {string} key @returns {Record<string,any>} */
function lsGetObj(key) { const o = parseJ(lsGet(key), {}); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; }
/** @returns {Record<string,string>} */
function instReg() { const all = lsGetObj(INSTREG_KEY);
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i);
    if (k && k.startsWith(INSTREG_PREFIX)) { const g = lsGet(k); if (typeof g === 'string' && g) all[k.slice(INSTREG_PREFIX.length)] = g; } } }
  catch (e) { /* storage enumeration denied: the legacy map stands as the fallback, exactly as the guarded helpers behave */ }
  return all; }
/** @param {string} id @param {string} gen @returns {void} */
function instRegNote(id, gen) { // a verified replacement announces itself here at once, on its own key
  if (!id || typeof gen !== 'string' || !gen) return;
  lsSet(INSTREG_PREFIX + id, gen) /* write-safe: a lost note only weakens detection back to the picker-row checks below */;
}
/** @param {string} id @param {string} gen @returns {void} */
function instTombNote(id, gen) { // a verified delete retires its generation here; stale writers cannot repopulate the slot
  if (!id) return;
  const previous = instTombGen(id);
  if (previous !== null && previous !== gen && !retiredNote(id, previous)) {
    retiredNote(id, gen) /* write-safe: retain the prior fence if the archive cannot grow */;
    return;
  }
  lsSet(INSTOMB_PREFIX + id, gen || 'legacy') /* write-safe: keep the prior marker if storage fails */;
}
/** @param {string} id @param {string} gen @returns {string} */
function retiredKey(id, gen) { return 'snowroute.v2.retired.' + JSON.stringify([id, gen]); }
/** @param {string} id @param {string} gen @returns {string} */
function retArmKey(id, gen) { return RETARM_PREFIX + JSON.stringify([id, gen]); }
/** @param {string} id @param {string} gen @returns {boolean} */
function retiredHas(id, gen) { // a retired generation fences from the record, its durable arm, or an unfolded scattered key
  const rec = parseJ(lsGet(RETSET_PREFIX + id), null);
  if (Array.isArray(rec) && rec.includes(gen)) return true;
  if (lsGet(retArmKey(id, gen)) === '1') return true;
  return lsGet(retiredKey(id, gen)) === '1';
}
/** @param {string} id @param {string} gen @param {string[]} [fold] @returns {boolean} */
function retiredNote(id, gen, fold) { // the verified write into the route's retired record: true only when the generation reads back as a member
  const key = RETSET_PREFIX + id;
  let raw = null;
  try { raw = localStorage.getItem(key); } catch (e) { return false; } // a read that failed is not an absent record: the fold refuses rather than rebuild from empty
  let gens = [];
  if (raw !== null) { const cur = parseJ(raw, null); if (!Array.isArray(cur)) return false; gens = cur.filter(isStrVal); } // a record that cannot be read is never overwritten blind
  const armHad = !fold && lsGet(retArmKey(id, gen)) === '1';
  const merged = new Set(gens);
  const added = [];
  for (const g of fold || [gen]) {
    if (merged.has(g)) continue;
    merged.add(g);
    added.push(g);
  }
  if (fold && !added.length && fold.length === 1 && gens[gens.length - 1] === gen && lsGet(retiredKey(id, gen)) === '1') return true;
  if (added.length || !fold) {
    const arms = fold ? added : [gen];
    for (const gen of arms) {
      lsSet(retArmKey(id, gen), '1') /* write-safe: the durable arm stands before the record write; existing fences survive a failed fold */;
    }
    if (!lsSet(key, JSON.stringify([...merged]))) {
      if (fold) return false; // migration keys still describe previously retired generations
      if (!armHad) lsDel(retArmKey(id, gen)) /* write-safe: the record write failed before retirement */;
      return false;
    }
    const back = parseJ(lsGet(key), null);
    if (!(Array.isArray(back) && back.includes(gen))) return false;
    const verified = new Set(back);
    for (const g of merged) if (!verified.has(g)) return false;
  }
  retiredScatterSync(id);
  return true;
}
/** @param {string} id @returns {void} */
function retiredScatterSync(id) { // old builds read only scattered keys: the newest archived generation keeps one standing, the rest are removed
  const rec = parseJ(lsGet(RETSET_PREFIX + id), null);
  if (!Array.isArray(rec)) return;
  const gens = rec.filter(isStrVal);
  const keep = gens.length ? gens[gens.length - 1] : null;
  for (const gen of gens) { if (gen !== keep) lsDel(retiredKey(id, gen)) /* write-safe: a surviving key still fences through the fallback arm */; }
  if (keep !== null) lsSet(retiredKey(id, keep), '1') /* write-safe: the record fences this generation in this build */;
}
function migrateRetiredKeys() { // fold scattered and arm keys into one record per route; a route's keys go only after its record verifies
  const RETIRED_PREFIX = 'snowroute.v2.retired.';
  let keys = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k.startsWith(RETIRED_PREFIX) || k.startsWith(RETARM_PREFIX))) keys.push(k); } }
  catch (e) { return; } // enumeration denied: the scattered keys still fence through retiredHas; a later boot retries
  /** @type {Map<string, string[]>} */ const byId = new Map();
  /** @type {Map<string, string[]>} */ const armById = new Map();
  for (const k of keys) {
    const arm = k.startsWith(RETARM_PREFIX);
    let pair = null;
    try { pair = JSON.parse(k.slice(arm ? RETARM_PREFIX.length : RETIRED_PREFIX.length)); } catch (e) { pair = null; }
    if (!Array.isArray(pair) || typeof pair[0] !== 'string' || typeof pair[1] !== 'string') continue; // unparseable: left standing; it fences nothing a lookup can construct and is never deleted blind
    const map = arm ? armById : byId;
    if (!map.has(pair[0])) map.set(pair[0], []);
    (map.get(pair[0]) || []).push(pair[1]);
  }
  for (const id of new Set([...byId.keys(), ...armById.keys()])) {
    const gens = [...(byId.get(id) || []), ...(armById.get(id) || [])];
    const ok = retiredNote(id, gens[0], gens);
    if (!ok) continue; // a failed fold leaves this route's un-folded keys exactly as they stand
    for (const gen of armById.get(id) || []) lsDel(retArmKey(id, gen)) /* write-safe: the generation verifies in the record now; the arm has done its work */;
  }
}
/** @param {string} id @returns {string|null} */
function instTombGen(id) { const v = lsGet(INSTOMB_PREFIX + id); return v === null ? null : (v === 'legacy' ? '' : v); }
const DELPEND_PREFIX = 'snowroute.v2.delpend.'; // one key per route: a deletion in flight or interrupted, written and verified before any destructive step
const DELPEND_BAD = { bad: true }; // a pending record that is present but unreadable: writers treat it as a fence, never as absence
/** @param {string} id @param {string} gen @returns {string|null} */
function delPendNote(id, gen) { // the fence goes up first: written, then read back strictly before a delete may proceed
  if (!id) return null;
  const cur = delPendRead(id);
  if (cur === DELPEND_BAD) return null; // an unreadable record may be a generation's only fence: never overwritten blind
  if (cur && cur.gen !== gen) return 'deferred'; // another generation's fence stands: the wrapper settles it against both homes first
  return delPendWrite(id, gen);
}
/** @param {string} id @param {string} gen @returns {string|null} */
function delPendWrite(id, gen) { // the record itself, written then read back strictly; the caller has judged any earlier record
  const op = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  if (!lsSet(DELPEND_PREFIX + id, JSON.stringify({ gen, op, at: Date.now() }))) return null;
  const back = delPendRead(id);
  return (back && back !== DELPEND_BAD && back.gen === gen && back.op === op) ? op : null;
}
/** @param {string} id @param {string} gen @returns {Promise<string|null>} */
async function settlePendConflict(id, gen) { // another generation's record stands: retire it only once both homes prove that generation is gone
  const cur = delPendRead(id);
  if (!cur || cur === DELPEND_BAD) return null;
  if (cur.gen === gen) return delPendWrite(id, gen);
  const stored = await upGet(id);
  if (stored === UP_READ_FAILED) return null;
  const again = delPendRead(id);
  if (!again || again === DELPEND_BAD || again.gen !== cur.gen || again.op !== cur.op) return null; // the standing record changed while the homes were read: its fence is not this settlement's to retire
  const legacy = readUserPacks();
  if (legacy === null) return null;
  const legacyPack = Object.prototype.hasOwnProperty.call(legacy, id) ? legacy[id] : null;
  const storedGen = stored && typeof stored.gen === 'string' ? stored.gen : '';
  const legacyGen = legacyPack && typeof legacyPack.gen === 'string' ? legacyPack.gen : '';
  if ((stored && storedGen === cur.gen) || (legacyPack && legacyGen === cur.gen)) return null; // that generation lives: its fence is not this deletion's to retire or replace
  const kept = instTombGen(id) === cur.gen || retiredHas(id, cur.gen);
  if (!kept && !retiredNote(id, cur.gen)) return null;
  return delPendWrite(id, gen);
}
/** @param {string} id @returns {{gen: string, op: string, at: number}|object|null} */
/** @param {string} id @returns {any} the parsed record, DELPEND_BAD, or null */
function delPendRead(id) { // null: no deletion pending; a present-but-unreadable record returns the sentinel, never absence
  let raw = null;
  try { raw = localStorage.getItem(DELPEND_PREFIX + id); } catch (e) { return DELPEND_BAD; } // a thrown read is unreadable, not absent: lsGet cannot tell the two apart
  if (raw === null) return null;
  const v = parseJ(raw, null);
  return (v && typeof v === 'object' && typeof v.gen === 'string' && typeof v.op === 'string') ? v : DELPEND_BAD;
}
/** @param {string} id @param {string} op @returns {void} */
function delPendClear(id, op) { // only this operation's record is this operation's to clear, and the clear is verified
  const cur = delPendRead(id);
  if (!cur || cur === DELPEND_BAD || cur.op !== op) return;
  lsDel(DELPEND_PREFIX + id); // a record that survives the clear stays as a fence: reconciliation retries it
}
/** @param {string} id @param {any} pend */
function finishPendingDeletion(id, pend) { // retire the pending generation and wipe its keys; the record clears only against the verified marker and a verified wipe
  instTombNote(id, pend.gen);
  const rk = routeKeys(id); let wiped = true; for (const k of Object.values(rk)) { if (!txDel(k).ok) wiped = false; }
  instRegForget(id);
  if (wiped && (instTombGen(id) === pend.gen || retiredHas(id, pend.gen))) delPendClear(id, pend.op);
}
/** @param {string} id @returns {void} */
function instRegForget(id) {
  if (!SHIPPED_PACK_IDS.has(id) && instTombGen(id) !== null) instRegNote(id, '!deleted'); // older tabs check registration even after their individual retirement keys rotate out
  else lsDel(INSTREG_PREFIX + id);
  const all = lsGetObj(INSTREG_KEY); if (!(id in all)) return; delete all[id]; // the legacy map residue goes too, so the fallback can never resurrect the instance
  if (Object.keys(all).length) { if (!lsSet(INSTREG_KEY, JSON.stringify(all))) { /* boot reconciliation rewrites the witness */ } } else lsDel(INSTREG_KEY); }
let sessionRouteGen = ''; // the generation this session loaded its route under: the witness compares against it
/** @param {string} gen @returns {void} */
function noteSessionRouteGen(gen) { sessionRouteGen = gen; } // the witness state is written only through its owner
/** @returns {boolean} */
function activeInstanceStale() { // the loaded route's stored instance no longer matches the instance this session loaded: its saves must not land
  if (!routeLoaded || !activeRoute) return false;
  const id = /** @type {string} */ (activeRoute.id);
  // Accept a local transition while its start write is pending, never a different tab's run.
  const start = rawRead(LS.start);
  if (start === RAW_READ_FAILED) return true;
  const stored = storedRunStart(start);
  if (stored !== slotStartSeen && stored !== runStart) return true;
  const reg = instReg()[id];
  if (typeof reg === 'string' && reg !== sessionRouteGen) return true; // a replacement registered synchronously: stale in the same tick it landed, before any async store read could notice
  const pend = delPendRead(id);
  if (pend === DELPEND_BAD) return true; // an ownership record that cannot be read blocks writes
  if (pend && pend.gen === sessionRouteGen) return true; // this instance's deletion is in flight or interrupted: its writers stay fenced
  const tomb = instTombGen(id);
  if (retiredHas(id, sessionRouteGen)) return true;
  if (tomb !== null && tomb === sessionRouteGen) return true; // this session's instance was deleted: nothing it buffers may repopulate the wiped slot
  const row = ROUTE_PACKS.find(idEq(id));
  if (row && row !== activeRoute && packInstanceDiffers(id, activeRoute, row)) return true;
  const legacy = readUserPacks(); // the legacy home can shadow the store: a differing legacy copy is a different instance too
  if (legacy && Object.prototype.hasOwnProperty.call(legacy, id)) {
    const v = normalizePack(legacy[id], {});
    if (v.ok && packInstanceDiffers(id, activeRoute, v.pack)) return true;
  }
  return false;
}
const STALE_DRAFT_KEY = 'snowroute.v2.staledraft'; // fenced edits kept per route+street as {text, gen, at}: gen names their instance
/** @returns {Record<string,any>} */
function staleDrafts() { return lsGetObj(STALE_DRAFT_KEY); }
/** @param {string} id @param {string} n @param {string} txt @returns {void} */
function stashStaleNoteDraft(id, n, txt) { const all = staleDrafts();
  const gen = (activeRoute && activeRoute.id === id && typeof activeRoute.gen === 'string') ? activeRoute.gen : '';
  all[id + '\n' + n] = { text: txt, gen, at: Date.now() };
  lsSet(STALE_DRAFT_KEY, JSON.stringify(all)) /* write-safe: a lost draft loses words, never records */; }
/** @param {string} id @param {string} n @returns {{text: string, gen: string, at: number}|null} */
function peekStaleNoteDraft(id, n) { const v = staleDrafts()[id + '\n' + n]; // a draft is evidence, never an editor value: callers offer it for explicit recovery only
  if (typeof v === 'string') return { text: v, gen: '', at: 0 }; // records written before generations rode along read as their bare text
  return (v && typeof v === 'object' && typeof v.text === 'string') ? { text: v.text, gen: typeof v.gen === 'string' ? v.gen : '', at: +v.at || 0 } : null; }
/** @param {string} id @param {string} n @returns {void} */
function clearStaleNoteDraft(id, n) { const all = staleDrafts(); const k = id + '\n' + n; if (!(k in all)) return; delete all[k];
  if (Object.keys(all).length) lsSet(STALE_DRAFT_KEY, JSON.stringify(all)) /* write-safe: a failed clear is retried by the next landed save of the same street */; else lsDel(STALE_DRAFT_KEY); }
// ===== photo files in the same database ===== one cached connection; every write verified by read-back, like the packs above
let phDbPromise = /** @type {Promise<any>|null} */ (null);
/** @returns {Promise<any>} */
function phDb() { if (!phDbPromise) { phDbPromise = upIdbOpen().then(db => { if (!db) phDbPromise = null; return db; }); } return phDbPromise; }
/** @param {string} mode @param {(store: AppIdbStore) => AppIdbRequest} fn @param {(() => boolean)=} guard @returns {Promise<any>} */
async function phTx(mode, fn, guard) { const db = await phDb(); if (!db) return UP_TX_FAILED;
if (guard && !guard()) return UP_TX_FAILED; // a caller's guard is judged with the database in hand, in the same breath as the transaction it protects
return new Promise(res => {
/** @type {AppIdbRequest|undefined} */
let req; try { const tx = db.transaction(PH_IDB_STORE, mode);
const failTx = () => res(UP_TX_FAILED);
tx.oncomplete = () => res(req ? req.result : true); tx.onerror = failTx; tx.onabort = failTx;
req = fn(tx.objectStore(PH_IDB_STORE)); } catch (e) { res(UP_TX_FAILED); } });
}
/** @param {string} id @returns {Promise<any>} */
async function phGet(id) { const rec = await phTx('readonly', st => { return st.get(id); }); return rec === UP_TX_FAILED ? UP_READ_FAILED : (rec === undefined ? null : rec); }
/** @param {string} id @param {Blob} blob @returns {Promise<boolean>} */
async function phPut(id, blob) { const w = await phTx('readwrite', st => st.put({ id, blob }));
if (w === UP_TX_FAILED) return false;
const back = await phGet(id);
return !!back && back !== UP_READ_FAILED && !!back.blob && back.blob.size === blob.size && back.blob.type === blob.type;
} // a photo counts as stored only when it reads back the same size and type
/** @param {string} id @param {Blob} blob @returns {Promise<boolean|'occupied'>} */
async function phPutNew(id, blob) { const w = await phTx('readwrite', st => st.add({ id, blob }));
if (w === UP_TX_FAILED) { const back = await phGet(id); return (back && back !== UP_READ_FAILED) ? 'occupied' : false; } // the add refused: a record that landed meanwhile stands, never overwritten
const back = await phGet(id);
return !!back && back !== UP_READ_FAILED && !!back.blob && back.blob.size === blob.size && back.blob.type === blob.type ? true : false;
} // create-only, verified like phPut: the absence a restore plan judged is re-proven at the write itself
/** @param {string} id @param {Blob|null} expected @param {Blob} blob @returns {Promise<boolean|'changed'>} */
async function phReplaceIfSame(id, expected, blob) { const db = await phDb(); if (!db) return false;
  let expBytes = /** @type {Uint8Array|null} */ (null);
  try { expBytes = expected ? new Uint8Array(await expected.arrayBuffer()) : null; } catch (e) { return false; } // an unreadable occupant fails the write, never the restore
  const verdict = await new Promise(res => { let out = /** @type {boolean|'changed'} */ (false);
    const fail = () => res(false);
    try { const tx = db.transaction(PH_IDB_STORE, 'readwrite');
      tx.oncomplete = () => res(out); tx.onerror = fail; tx.onabort = fail;
      const st = tx.objectStore(PH_IDB_STORE);
      let occBytes = /** @type {Uint8Array|null|undefined} */ (undefined), tries = 0;
      const judge = (/** @type {*} */ rec) => { // the occupant's bytes are in hand: identity decides, then the write lands in this same transaction
        if (!rec && !expBytes) { st.put({ id, blob }); out = true; return; }
        if (!rec || !rec.blob || !expBytes) { out = 'changed'; return; }
        if (occBytes === undefined) { // the byte read is still running: chained reads keep the transaction alive until it lands
          if (tries++ > 200) { out = 'changed'; return; }
          const again = st.get(id); again.onsuccess = () => judge(rec); again.onerror = fail; return; }
        const ob = occBytes; if (!ob) { out = 'changed'; return; }
        let same = ob.length === expBytes.length;
        for (let i = 0; same && i < ob.length; i++) if (ob[i] !== expBytes[i]) same = false;
        if (same) { st.put({ id, blob }); out = true; } else out = 'changed'; };
      const get = st.get(id);
      get.onsuccess = () => { const rec = get.result;
        if (rec && rec.blob && expBytes) (async () => { try { occBytes = new Uint8Array(await rec.blob.arrayBuffer()); } catch (e) { occBytes = null; } })();
        judge(rec); };
      get.onerror = fail;
    } catch (e) { res(false); } });
  if (verdict !== true) return verdict;
  try { const back = await phGet(id);
    if (!back || back === UP_READ_FAILED || !back.blob) return false;
    const backBytes = new Uint8Array(await back.blob.arrayBuffer()), newBytes = new Uint8Array(await blob.arrayBuffer());
    if (backBytes.length !== newBytes.length) return false;
    for (let i = 0; i < backBytes.length; i++) if (backBytes[i] !== newBytes[i]) return false;
    return true; } catch (e) { return false; } // the read-back is a proof step: its failure is a failed write, not an escape
} // compare-and-replace in one transaction: only the inspected occupant's bytes may be replaced
/** @param {string} id @param {(() => boolean)=} clear @returns {Promise<boolean>} */
async function phDelRun(id, clear) { const w = await phTx('readwrite', st => { return st.delete(id); }, clear);
return w !== UP_TX_FAILED && (await phGet(id)) === null;
} // deletion likewise: verified absent before the caller may treat the photo as gone
/** @param {string} id @returns {Promise<boolean>} */
async function phDel(id) { return phDelRun(id, undefined); }
/** @param {string} id @param {() => boolean} clear @returns {Promise<boolean>} */
async function phDelGuarded(id, clear) { return phDelRun(id, clear); }
/** @returns {Promise<Map<string,Blob>|null>} */
async function phGetAll() { const all = await phTx('readonly', st => { return st.getAll(); }); if (all === UP_TX_FAILED || !Array.isArray(all)) return null;
const map = new Map(); for (const rec of all) if (rec && typeof rec.id === 'string' && rec.blob) map.set(rec.id, rec.blob); return map; }
/** @returns {Promise<UserPacksStatus>} */
async function initUserPacks() { // migration + boot registration; never blocks boot: on failure the app runs on legacy data and the drain retries
  const bootAt = Date.now(); // this launch's start: pending deletion records are judged against it below
  const result = { state: 'done', fromStore: 0, fromLegacy: 0, drained: 0, migrated: false, legacyDeleted: false };
  /** @type {Record<string,any>|null} */ let legacy = null;
  /** @type {Record<string,any>|null} */ let stored = null;
  try {
    legacy = readUserPacks(); // null = corrupt: left exactly as it stands, never deleted blind; its routes sit out this boot
    stored = await upGetAll();
    if (stored) {
      upStoreComplete = true;
      userPackCache = { ...stored };
      // fill-only: a legacy-registered id keeps the legacy copy (an older build's post-downgrade write is the newer copy)
      for (const id of Object.keys(stored)) { if (ROUTE_PACKS.some(idEq(id))) continue; const v = normalizePack(stored[id], {}); if (!v.ok) continue; v.pack.id = id; ROUTE_PACKS.push(v.pack); result.fromStore++; }
    }
    if (legacy) {
      const leg = legacy; // a const alias: the drain's callbacks keep the narrowing the hoisted let cannot
      userPackCache = { ...userPackCache, ...leg };
      result.fromLegacy = Object.keys(leg).length;
      if (stored && result.fromLegacy) { // the drain: every legacy route lands in the store, verified, before the marker may commit
        let drainedAll = true;
        for (const id of Object.keys(leg)) { if (id in stored) continue; if (await upPut(id, leg[id], true)) { result.drained++; stored[id] = leg[id]; } else { drainedAll = false; break; } }
        if (drainedAll) { const check = await upGetAll();
          if (check && Object.keys(leg).every(id => id in check && upCanon(check[id]) === upCanon({ ...leg[id], id }))) {
            if (lsSet(UP_MIG_KEY, '1') && lsGet(UP_MIG_KEY) === '1') { result.migrated = true;
              if (lsDel(USERPACKS_KEY) && localStorage.getItem(USERPACKS_KEY) === null) result.legacyDeleted = true; } } } // parity re-checked against a FRESH full read before the marker commits (never delete the only copy)
      }
    }
  } catch (e) { result.state = 'failed'; }
  migrateRetiredKeys(); // the retired generations fold into one record per route before any judgement reads them this boot
  if (stored) { // generation backfill: after the drain, before the witness reads - a legacy route gains the creation mint, its data untouched
    const freshLegacy = readUserPacks();
    /** @param {string} mid @param {string} gen @param {any} expect @returns {boolean} */
    const mirrorGen = (mid, gen, expect) => { // the standing legacy copy gains the adopted generation, read back before it counts
      const all = readUserPacks();
      if (!all || !Object.prototype.hasOwnProperty.call(all, mid)) return false;
      const rec = all[mid];
      if (!rec || typeof rec !== 'object') return false;
      if (expect && upCanonPack(mid, { ...rec, gen: '' }) !== upCanonPack(mid, { ...expect, gen: '' })) return false; // a replaced entry is never stamped with this instance's generation
      if (expect && (typeof rec.gen === 'string' ? rec.gen : '') !== (typeof expect.gen === 'string' ? expect.gen : '')) return false; // a recreation carrying its own generation is a different instance, however equal its geometry
      all[mid] = { ...rec, gen };
      if (!lsSet(USERPACKS_KEY, JSON.stringify(all))) return false;
      const verified = () => { const back = readUserPacks(); const bp = back ? back[mid] : null; // the landed write, read back
        return !!(bp && typeof bp === 'object' && bp.gen === gen); };
      return verified() || verified(); // one retry: the verdict rests on a read, never on one failed read-back
    };
    for (const id of Object.keys(userPackCache)) {
      if (freshLegacy === null) continue; // the legacy home could not be read this boot: nothing is judged or anchored against an unverified home
      if (SHIPPED_PACK_IDS.has(id)) continue;
      if (delPendRead(id) !== null) continue; // a standing or unreadable pending record governs this id: reconciliation judges it, never the backfill
      if (routeLoaded && activeRoute && activeRoute.id === id) continue; // a live session holds this route under its loaded identity: the backfill defers to a later boot
      const storeRec = Object.prototype.hasOwnProperty.call(stored, id) ? stored[id] : null;
      const legacyRec = (freshLegacy && Object.prototype.hasOwnProperty.call(freshLegacy, id)) ? freshLegacy[id] : null;
      const storeGen = (storeRec && typeof storeRec.gen === 'string') ? storeRec.gen : '';
      const legacyGen = (legacyRec && typeof legacyRec.gen === 'string') ? legacyRec.gen : '';
      const wouldAct = (storeGen && legacyGen && storeGen !== legacyGen) || (legacyGen && !storeGen && !!storeRec) || (storeGen && !legacyGen && !!legacyRec) || (!storeGen && !legacyGen && !!storeRec);
      if (wouldAct) { // the snapshot is the boot's first read: a replacement landing since is never adopted onto it
        const ref = storeRec || legacyRec;
        const fresh = await upGet(id);
        if (!ref || !fresh || fresh === UP_READ_FAILED || typeof fresh !== 'object') continue;
        if (upCanonPack(id, { ...fresh, gen: '' }) !== upCanonPack(id, { ...ref, gen: '' })) continue; // unverified or replaced since the snapshot: this boot writes nothing for the id
        if (storeRec && legacyRec && upCanonPack(id, { ...storeRec, gen: '' }) !== upCanonPack(id, { ...legacyRec, gen: '' })) continue; // the two homes hold different instances: no generation is shared across them
      }
      let adopted = '';
      if (storeGen && legacyGen && storeGen !== legacyGen) adopted = (await upBackfillGen(id, legacyGen, true, storeRec)) || ''; // the legacy copy is the surfaced instance: its generation wins a disagreement
      else if (legacyGen && !storeGen && storeRec) adopted = (await upBackfillGen(id, legacyGen, false, storeRec)) || ''; // anchor the legacy generation into the store
      else if (storeGen && !legacyGen && legacyRec) { const now = await upGet(id); // the snapshot's generation is published only while the stored instance still stands
        adopted = (now && now !== UP_READ_FAILED && typeof now === 'object' && now.gen === storeGen && upCanonPack(id, { ...now, gen: '' }) === upCanonPack(id, { ...storeRec, gen: '' })
          && mirrorGen(id, storeGen, legacyRec)) ? storeGen : ''; }
      else if (!storeGen && !legacyGen && storeRec) { const cand = newRouteGen(); // the creation mint itself, mirrored into the legacy copy before anchoring
        const mirrored = legacyRec ? mirrorGen(id, cand, legacyRec) : false; // a legacy copy that cannot take the generation leaves nothing anchored either
        if (legacyRec && !mirrored) adopted = '';
        else { adopted = (await upBackfillGen(id, cand, false, storeRec)) || ''; // a concurrent boot may have won: reconcile the legacy copy to the adopted generation
          if (!adopted && mirrored) { const now = await upGet(id); // a commit whose read-back failed is not a failed anchor: reconcile to the stored generation
            const ng = (now && now !== UP_READ_FAILED && typeof now === 'object' && typeof now.gen === 'string') ? now.gen : '';
            if (ng && upCanonPack(id, { ...now, gen: '' }) === upCanonPack(id, { ...storeRec, gen: '' })) adopted = ng;
            else { const packs = readUserPacks(); const cur = packs ? packs[id] : null; // roll back only the entry this boot mirrored: a concurrent replacement is preserved
              if (packs && cur && typeof cur === 'object' && cur.gen === cand && upCanonPack(id, { ...cur, gen: '' }) === upCanonPack(id, { ...legacyRec, gen: '' })) { packs[id] = legacyRec;
                if (!lsSet(USERPACKS_KEY, JSON.stringify(packs))) adopted = ''; } } } // the anchor failed after the mirror landed: restore the legacy copy
          if (adopted && (legacyRec || storeRec)) { let nowLegacy = readUserPacks();
            if (nowLegacy === null) nowLegacy = readUserPacks(); // one retry: the judgement below is made on a read, never on the failure itself
            if (nowLegacy === null) { // still unverifiable: a store-only mint is recovered; a mirrored one stands in both homes, unpublished
              if (adopted === cand && !legacyRec) await upUnanchorGen(id, cand, storeRec);
              adopted = ''; }
            else { const nl = Object.prototype.hasOwnProperty.call(nowLegacy, id) ? nowLegacy[id] : null;
              if (nl && typeof nl === 'object' && nl.gen !== adopted && !mirrorGen(id, adopted, legacyRec || storeRec)) { // a landed copy of this instance that cannot take the generation undoes this boot's mint instead
                if (adopted === cand && upCanonPack(id, { ...nl, gen: '' }) === upCanonPack(id, { ...(legacyRec || storeRec), gen: '' })) await upUnanchorGen(id, cand, storeRec);
                adopted = ''; } } } } }
      else adopted = storeGen || legacyGen; // a single home already carrying a generation, or agreeing homes: nothing to write
      if (!adopted) continue; // a failed write leaves the route generation-less for this boot: today's behaviour, retried next boot
      if (routeLoaded && activeRoute && activeRoute.id === id) { // a session opened during this boot's reads: it takes the anchored generation only if it loaded this very instance
        if (!sessionRouteGen && upCanonPack(id, { ...activeRoute, gen: '' }) === upCanonPack(id, { ...(storeRec || legacyRec), gen: '' })) { activeRoute = { ...activeRoute, gen: adopted }; noteSessionRouteGen(adopted); }
        else continue; }
      const cachePack = userPackCache[id];
      if (cachePack && typeof cachePack === 'object' && !(typeof cachePack.gen === 'string' && cachePack.gen)) userPackCache[id] = { ...cachePack, gen: adopted };
      // a row already carrying a generation is a different instance: the standing checks judge it, never overwritten here
      const row = ROUTE_PACKS.find(idEq(id));
      if (row && !(typeof (/** @type {any} */ (row).gen) === 'string' && (/** @type {any} */ (row).gen))) (/** @type {any} */ (row).gen) = adopted;
    }
  }
  { // the witness reconciles against a FRESH store read, never this run's earlier snapshot
    const regBefore = instReg();
    const readAt = Date.now(); // the fresh reads' moment: a record written at or after it postdates the snapshot and is re-judged last-word below
    const fresh = await upGetAll().catch(nullOnFail);
    const storeNow = fresh || stored;
    const freshLegacy = readUserPacks();
    const legacyNow = freshLegacy || legacy; // the legacy home is re-read at reconcile time too, never judged from the first read's snapshot
    const reg = instReg();
    /** @type {Map<string,string>} */ const seen = new Map();
    if (legacyNow) for (const id of Object.keys(legacyNow)) { const lp = legacyNow[id]; const g = (lp && typeof lp === 'object') ? /** @type {any} */ (lp).gen : undefined; if (typeof g === 'string' && g) seen.set(id, g); }
    if (storeNow) for (const id of Object.keys(storeNow)) { const sp = storeNow[id]; const g = (sp && typeof sp === 'object') ? /** @type {any} */ (sp).gen : undefined; if (typeof g === 'string' && g && !seen.has(id)) seen.set(id, g); }
    for (const [id, g] of seen) { if (reg[id] !== regBefore[id]) continue; // an announcement landed during the read: it is newer than the read and wins
      if (reg[id] !== g) { if (!lsSet(INSTREG_PREFIX + id, g)) { /* a lost correction repeats next boot; the row checks still stand */ } } } // each correction lands on its own key
    { // deletion reconciliation: each pending record resolves against the same fresh reads, before any route loads
      let pendIds = [];
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i);
        if (k && k.startsWith(DELPEND_PREFIX)) pendIds.push(k.slice(DELPEND_PREFIX.length)); } }
      catch (e) { pendIds = []; /* enumeration denied: the records stand and fence; a later boot retries */ }
      for (const id of pendIds) {
        const pend = delPendRead(id);
        if (!pend || pend === DELPEND_BAD) continue; // unreadable: the fence stands
        if (SHIPPED_PACK_IDS.has(id)) {
          const dead = readShippedDeleted();
          if (dead === null) continue; // the shipped list cannot be read: the fence stands
          if (!dead.includes(id)) { delPendClear(id, pend.op); continue; } // never committed: the operation aborts, the route stands
          finishPendingDeletion(id, pend); // committed: finish the retirement the interruption left undone
          continue;
        }
        if (!fresh || !freshLegacy) continue; // the homes are judged only on this block's fresh reads: a failed re-read keeps the fence, never the boot snapshot
        let homeStore = fresh, homeLegacy = freshLegacy;
        if (typeof pend.at === 'number' && pend.at >= readAt) { // the operation began while the homes were being read: judge it on a last-word re-read of both homes
          const store2 = await upGetAll().catch(nullOnFail);
          const legacy2 = readUserPacks();
          if (!store2 || !legacy2) continue; // the confirmation could not be read: the fence stands
          homeStore = store2; homeLegacy = legacy2;
        }
        let cur = Object.prototype.hasOwnProperty.call(homeLegacy, id) ? homeLegacy[id]
          : (Object.prototype.hasOwnProperty.call(homeStore, id) ? homeStore[id] : null);
        if (!cur) { // a recreation may have landed during the reads: one last-word read before any wipe
          const store2 = await upGetAll().catch(nullOnFail);
          const legacy2 = readUserPacks();
          if (!store2 || !legacy2) continue; // the confirmation could not be read: the fence stands
          cur = Object.prototype.hasOwnProperty.call(legacy2, id) ? legacy2[id]
            : (Object.prototype.hasOwnProperty.call(store2, id) ? store2[id] : null);
          homeStore = store2; homeLegacy = legacy2; // the last-word read is the judgement's home state: the generation checks below read it too
        }
        if (cur) {
          /** @param {any} p @returns {string} */
          const genOf = p => (p && typeof p === 'object' && typeof p.gen === 'string') ? p.gen : '';
          const storeGen = Object.prototype.hasOwnProperty.call(homeStore, id) ? genOf(homeStore[id]) : null;
          const legacyGen = Object.prototype.hasOwnProperty.call(homeLegacy, id) ? genOf(homeLegacy[id]) : null;
          if (storeGen === pend.gen || legacyGen === pend.gen) { // the named generation still stands in a home: the operation aborts
            if (typeof pend.at === 'number' && pend.at + 60000 <= bootAt) delPendClear(id, pend.op);
            continue;
          }
          if (homeStore === fresh) { // the judgement rests on the first fresh reads: confirm ownership on a last-word re-read before retiring
            const store3 = await upGetAll().catch(nullOnFail);
            const legacy3 = readUserPacks();
            if (!store3 || !legacy3) continue; // the confirmation could not be read: the fence stands
            const storeGen3 = Object.prototype.hasOwnProperty.call(store3, id) ? genOf(store3[id]) : null;
            const legacyGen3 = Object.prototype.hasOwnProperty.call(legacy3, id) ? genOf(legacy3[id]) : null;
            if (storeGen3 === pend.gen || legacyGen3 === pend.gen) { // the named generation stands again: the operation aborts
              if (typeof pend.at === 'number' && pend.at + 60000 <= bootAt) delPendClear(id, pend.op);
              continue;
            }
            if (storeGen3 === null && legacyGen3 === null) { finishPendingDeletion(id, pend); continue; } // nothing stands on the last word: finish the retirement whole
          }
          instTombNote(id, pend.gen); // the named generation is gone from both homes and a replacement stands: retire only the old generation, wipe nothing
          if (instTombGen(id) === pend.gen || retiredHas(id, pend.gen)) delPendClear(id, pend.op);
          continue;
        }
        finishPendingDeletion(id, pend); // no definition in either home: finish the retirement
      }
    }
  }
  upStatus = result;
  if (typeof renderRouteLists === 'function') renderRouteLists();
  return result;
}
/** @param {boolean} [keepUnknown] @returns {Promise<void>} */
async function refreshPickerFromStore(keepUnknown) { // after a delete disagreement: the picker re-syncs with what is actually stored
  const stored = await upGetAll();
  if (!stored) { upStoreComplete = false; if (typeof renderRouteLists === 'function') renderRouteLists(); return; } // a failed read revokes the completeness the flag asserts
  const legacy = readUserPacks();
  if (!legacy) { upStoreComplete = false; if (typeof renderRouteLists === 'function') renderRouteLists(); return; } // an unreadable legacy home is not an empty one: the inventory stays uncertified and the rows stand
  upStoreComplete = true; // this full read + the rebuild below make the route inventory provably complete again
  userPackCache = { ...stored, ...legacy }; // boot precedence: a legacy copy wins its id in the cache too
  if (!keepUnknown) for (let i = ROUTE_PACKS.length - 1; i >= 0; i--) { // every created row is rebuilt below: one absent from both homes stays gone
    if (!SHIPPED_PACK_IDS.has(/** @type {string} */ (ROUTE_PACKS[i].id))) ROUTE_PACKS.splice(i, 1);
  }
  for (const id of Object.keys(stored)) {
    if (SHIPPED_PACK_IDS.has(id)) continue;
    const v = normalizePack(stored[id], {});
    if (!v.ok) continue;
    v.pack.id = id;
    if (keepUnknown) { const ix = ROUTE_PACKS.findIndex(p => p.id === id); if (ix >= 0) { ROUTE_PACKS[ix] = v.pack; continue; } } // a preserving refresh replaces a known row in place: it never duplicates one
    ROUTE_PACKS.push(v.pack);
  }
  mergeUserPacks(); // the boot merge itself: legacy rows replace same-id store rows, as at boot
  if (typeof renderRouteLists === 'function') renderRouteLists();
}
// ===== boundary ends ===== paint ends at the join, fading over the record's fadeM (15 m); junctions are never feathers
const BOUNDARY_FADE_M = 15; // a boundary end's fade length, carried on each record (element 5): the length is per-record data
const DEAD_FADE_M = 10; // a dead end's fade length, likewise per-record
/** @param {number} v @returns {number} */
const r6 = v => Math.round(v * 1e6) / 1e6; // end records carry six-decimal coordinates, rounded once here for both end kinds
/** @param {AnyPoint} p @param {AnyPoint} a @param {AnyPoint} b @returns {number} */
function endsPtSeg(p, a, b) { return ptSegM(p, a, b); } // the end computations share app1's point-to-segment distance
/** @param {RoadsMap} roads @returns {(n: string) => LatLng[][]} */
function makeRunsOf(roads) { const cache = /** @type {Record<string,LatLng[][]>} */ ({}); return n => cache[n] || (cache[n] = stitchRuns(n, roads)); } // one memoised stitchRuns reader per end computation
/** @param {string[]} routeNames @param {(n: string) => LatLng[][]} runsOf @param {string} n @param {LatLng} E @returns {boolean} */
function endsJunction(routeNames, runsOf, n, E) { // another route street's vertex at the run end (<=2 m): the one junction test both end computations judge by
  for (const m of routeNames) { if (m === n) continue; for (const rl of runsOf(m)) for (const v of rl) if (Math.abs(v[0] - E[0]) < 0.00004 && Math.abs(v[1] - E[1]) < 0.00004 && distM(v, E) <= 2) return true; }
  return false;
}
/** @param {RoadsMap} roads @param {RoadsMap} allStreets @returns {Record<string,number[][]>} */
function computeBoundaryEnds(roads, allStreets) {
  const out = /** @type {Record<string,number[][]>} */ ({});
  if (!roads || !allStreets) return out;
  const routeNames = Object.keys(roads);
  const runsOf = makeRunsOf(roads);
  const ptSeg = endsPtSeg;
  /** @param {AnyPoint} a @param {AnyPoint} b @param {AnyPoint} c @param {AnyPoint} d @returns {LatLng|null} */
  const segX = (a, b, c, d) => { // the two segments' crossing point, or null (parallel/collinear included)
    const ax = a[1] * MLNG, ay = a[0] * MLAT, bx = b[1] * MLNG, by = b[0] * MLAT, cx = c[1] * MLNG, cy = c[0] * MLAT, dx = d[1] * MLNG, dy = d[0] * MLAT;
    const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (Math.abs(den) < 1e-9) return null;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  for (const n of routeNames) {
    for (const line of runsOf(n)) {
      const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + distM(line[i - 1], line[i]));
      const total = cum[cum.length - 1];
      /** @param {number} d @returns {LatLng} */
      const atD = d => sliceLine(line, cum, d, d)[0]; // the point at along-run distance d, via sliceLine's interpolation
      for (const atStart of [true, false]) {
        const E = atStart ? line[0] : line[line.length - 1];
        if (endsJunction(routeNames, runsOf, n, E)) continue; // another route street's vertex at E: a route junction owns this end
        const crossings = []; // { street, behind, pt } - behind = metres from E back along the run
        for (const m of Object.keys(allStreets)) {
          if (routeNames.includes(m)) continue;
          const ways = allStreets[m]; if (!Array.isArray(ways)) continue;
          let collinear = false; const mine = [];
          for (const w of ways) {
            if (!Array.isArray(w)) continue;
            for (let i = 1; i < w.length; i++) {
              const a = w[i - 1], b = w[i];
              if (ptSeg(E, a, b) > 45) continue; // nothing this segment does can touch the end's window
              // a segment along the run is the street's own continuation, never a boundary
              const pa = projOnLine(line, cum, a), pb = projOnLine(line, cum, b);
              if (pa.off <= 1 && pb.off <= 1) { collinear = true; continue; }
              for (let j = 1; j < line.length; j++) {
                const dSeg = atStart ? cum[j] : total - cum[j - 1]; // this run segment's nearest behind value
                if (dSeg > 34 && (atStart ? cum[j - 1] : total - cum[j]) > 34) continue;
                const X = segX(line[j - 1], line[j], a, b);
                if (X) { const dX = cum[j - 1] + distM(line[j - 1], X); const behind = atStart ? dX : total - dX; if (behind >= -0.5 && behind <= 32) mine.push({ street: m, behind, pt: X }); }
              }
              for (const v of [a, b]) { // a way ENDING on the run (a T from the far side) is a crossing too
                const pv = projOnLine(line, cum, v);
                if (pv.off <= 0.75) { const behind = atStart ? pv.d : total - pv.d; if (behind >= -0.5 && behind <= 32) mine.push({ street: m, behind, pt: atD(pv.d) }); }
              }
            }
          }
          if (!collinear) crossings.push(...mine);
        }
        if (!crossings.length) continue; // no crossing: not a boundary end - computeDeadEnds below decides dead end (record) or pick end (none)
        let minBehind = Infinity; for (const c of crossings) if (c.behind < minBehind) minBehind = c.behind;
        const street0 = (/** @type {{ street: string, behind: number, pt: any }} */ (crossings.find(c => c.behind === minBehind))).street; // the boundary street is the closest crossing's
        let joinBehind = minBehind; // the join is the street's furthest-back crossing near the end (its first centreline); the cluster bound excludes unrelated crossings
        for (const c of crossings) if (c.street === street0 && c.behind <= minBehind + 20 && c.behind > joinBehind) joinBehind = c.behind;
        const join = atD(atStart ? joinBehind : total - joinBehind);
        (out[n] = out[n] || []).push([r6(E[0]), r6(E[1]), r6(join[0]), r6(join[1]), BOUNDARY_FADE_M]); // element 5 is the fade length, per-record data the engine reads (older 4-element records default to 15 there)
      }
    }
  }
  return out;
}
// ===== dead ends ===== no junction, no boundary end, and the street's geometry terminates there; the join IS the end
/** @param {RoadsMap} roads @param {RoadsMap} allStreets @returns {Record<string,number[][]>} */
function computeDeadEnds(roads, allStreets) {
  if (!roads || !allStreets) return {};
  const boundary = computeBoundaryEnds(roads, allStreets);
  return deadEndsFromBoundary(roads, allStreets, boundary);
}
/** @param {RoadsMap} roads @param {RoadsMap} allStreets @param {Record<string,number[][]>} boundary @returns {Record<string,number[][]>} */
function deadEndsFromBoundary(roads, allStreets, boundary) {
  const out = /** @type {Record<string,number[][]>} */ ({});
  const routeNames = Object.keys(roads);
  const runsOf = makeRunsOf(roads);
  for (const n of routeNames) {
    const ownNames = Object.keys(allStreets).filter(m => m === n || m.startsWith(n + ' ') || n.startsWith(m + ' ')); // exact name first: a draft's full-name key IS a route name and must not be vetoed by route membership
    for (const line of runsOf(n)) {
      for (const atStart of [true, false]) {
        const E = atStart ? line[0] : line[line.length - 1];
        const inward = atStart ? line[1] : line[line.length - 2];
        if (!inward) continue;
        if (endsJunction(routeNames, runsOf, n, E)) continue; // the shared junction test (endsJunction): another route street's vertex at E owns the end
        if ((boundary[n] || []).some(r => distM([r[0], r[1]], E) <= 1.5)) continue; // a boundary end: the 15 m class owns it
        // the run's outward direction at E, flat-metre space
        const ox = (E[1] - inward[1]) * MLNG, oy = (E[0] - inward[0]) * MLAT, oLen = Math.hypot(ox, oy) || 1;
        const ux = ox / oLen, uy = oy / oLen;
        let terminates = false, extendsPast = false, otherNear = false;
        for (const m of Object.keys(allStreets)) {
          const isOwn = ownNames.includes(m);
          if (routeNames.includes(m) && !isOwn) continue; // other selected streets are not evidence either way; the current street's own geometry is (the exact-name case above)
          const ways = allStreets[m]; if (!Array.isArray(ways)) continue;
          for (const w of ways) {
            if (!Array.isArray(w) || w.length < 2) continue;
            if (isOwn) {
              if (!w.some(p => distM(p, E) <= 50)) continue; // a same-prefix street across the city is not this street (the Julian Drive guard)
              if (distM(w[0], E) <= 2 || distM(w[w.length - 1], E) <= 2) terminates = true;
              for (const p of w) { const t = ((p[1] - E[1]) * MLNG) * ux + ((p[0] - E[0]) * MLAT) * uy; if (t > 2) { extendsPast = true; break; } }
            } else {
              if (distM(w[0], E) <= 12 || distM(w[w.length - 1], E) <= 12) { otherNear = true; continue; }
              for (let i = 1; i < w.length; i++) if (endsPtSeg(E, w[i - 1], w[i]) <= 4) { otherNear = true; break; }
            }
            if (extendsPast || otherNear) break;
          }
          if (extendsPast || otherNear) break;
        }
        if (!terminates || extendsPast || otherNear) continue; // a pick end (geometry continues), an end something else nearly touches, or no own geometry in hand: no record
        (out[n] = out[n] || []).push([r6(E[0]), r6(E[1]), r6(E[0]), r6(E[1]), DEAD_FADE_M]);
      }
    }
  }
  return out;
}
/** @param {any} raw @param {PackNormalizeOpts} opts @returns {NormalizePackResult} */
function normalizePack(raw, opts) { // -> { ok: true, pack } | { ok: false, error } - fail-closed with a named error, nothing half-built
  opts = opts || {};
  /** @param {string} m @returns {NormalizePackResult} */
  const bad = m => ({ ok: false, error: m });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('it is not a route pack');
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (name.length > PACK_NAME_MAX) return bad('the route name is too long');
  if (!opts.draft && !name) return bad('the route has no name');
  const area = typeof raw.area === 'string' ? raw.area.trim().slice(0, PACK_AREA_MAX) : '';
  let totalPts = 0;
  let totalLen = 0;
  /** @param {any} obj @param {string} label @returns {CleanRoadsResult} */
  const cleanRoads = (obj, label) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: 'the ' + label + ' are missing or the wrong shape' };
    const out = Object.create(null); const names = Object.keys(obj); // prototype-free: on an object, a first 'constructor'/'__proto__' street read as a duplicate or could not be stored
    if (names.length > PACK_STREETS_MAX) return { error: 'too many streets in the ' + label };
    for (const nm0 of names) {
      const nm = nm0.trim();
      if (!nm || nm.length > PACK_STREET_NAME_MAX) return { error: 'a street name in the ' + label + ' is missing or too long' };
      if (out[nm]) return { error: 'the street "' + nm + '" appears twice' };
      const segsIn = obj[nm0];
      if (!Array.isArray(segsIn) || !segsIn.length || segsIn.length > PACK_SEGS_MAX) return { error: 'the street "' + nm + '" has no usable shape' };
      const segs = [];
      for (const segIn of segsIn) {
        if (!Array.isArray(segIn) || segIn.length < 2 || segIn.length > PACK_SEG_PTS_MAX) return { error: 'the street "' + nm + '" has a bad segment' };
        const seg = [];
        for (const pt of segIn) {
          if (!Array.isArray(pt) || pt.length < 2 || !isFinite(pt[0]) || !isFinite(pt[1]) || Math.abs(pt[0]) > 90 || Math.abs(pt[1]) > 180) return { error: 'the street "' + nm + '" has a bad map point' };
          const p = [Math.round(pt[0] * 1e7) / 1e7, Math.round(pt[1] * 1e7) / 1e7];
          if (!seg.length || seg[seg.length - 1][0] !== p[0] || seg[seg.length - 1][1] !== p[1]) seg.push(p);
          if (++totalPts > PACK_POINTS_MAX) return { error: 'the route is too big' };
        }
        // the length ceiling over cleaned segments: unbounded, one crafted street would make samplesFor lay millions of samples
        if (seg.length > 1) { segs.push(seg); for (let li = 1; li < seg.length; li++) totalLen += distM(seg[li - 1], seg[li]); if (totalLen > PACK_LENGTH_MAX_M) return { error: 'the route is too long' }; }
      }
      if (!segs.length) return { error: 'the street "' + nm + '" has no usable shape' };
      out[nm] = segs;
    }
    return { roads: out };
  };
  const rc = cleanRoads(raw.roads, 'roads'); if (rc.error) return bad(rc.error);
  if (!Object.keys(/** @type {RoadsMap} */ (rc.roads)).length) return bad(opts.draft ? 'the draft has no streets' : 'the route has no streets');
  let reference = /** @type {RoadsMap} */ ({});
  if (raw.reference !== undefined) { const fc = cleanRoads(raw.reference, 'reference features'); if (fc.error) return bad(fc.error); reference = /** @type {RoadsMap} */ (fc.roads);
    for (const nm of Object.keys(reference)) if ((/** @type {RoadsMap} */ (rc.roads))[nm]) delete reference[nm]; }
  const primariesIn = raw.primaries; // the one key, no aliases: an older 'main'/'mains' field normalizes to empty primaries, streets intact, never rejected
  const primaries = /** @type {string[]} */ ([]);
  if (primariesIn !== undefined) {
    if (!Array.isArray(primariesIn)) return bad('the primaries list is the wrong shape');
    for (const m of primariesIn) if (typeof m === 'string' && (/** @type {RoadsMap} */ (rc.roads))[m] && !primaries.includes(m)) primaries.push(m);
  }
  const tileSet = new Set(Object.keys(/** @type {RoadsMap} */ (rc.roads)));
  if (Array.isArray(raw.tileNames)) for (const t of raw.tileNames) if (typeof t === 'string' && t && t.length <= PACK_TILENAME_MAX && tileSet.size < PACK_TILENAMES_MAX) tileSet.add(t);
  if (opts.tileNames) for (const t of opts.tileNames) if (typeof t === 'string' && t && t.length <= PACK_TILENAME_MAX && tileSet.size < PACK_TILENAMES_MAX) tileSet.add(t);
  let box = null;
  if (raw.box && isFinite(raw.box.w) && isFinite(raw.box.s) && isFinite(raw.box.e) && isFinite(raw.box.n) && raw.box.w < raw.box.e && raw.box.s < raw.box.n) box = { w: raw.box.w, s: raw.box.s, e: raw.box.e, n: raw.box.n };
  else { const cb = computeRouteBox({ ...rc.roads, ...reference }); if (cb) box = { w: Math.max(-180, cb.w - 0.03), s: Math.max(-90, cb.s - 0.025), e: Math.min(180, cb.e + 0.03), n: Math.min(90, cb.n + 0.025) }; }
  // extent validation, fail-closed, over declared and derived boxes: a worldwide box enumerates ~356.8M tile URLs and never returns
  if (box && (box.w < -180 || box.e > 180 || box.s < -90 || box.n > 90 || box.e - box.w > PACK_BOX_MAX_DEG || box.n - box.s > PACK_BOX_MAX_DEG)) return bad('the route area is too big');
  const ends = /** @type {Record<string,number[][]>} */ ({}); // boundary records clean leniently: four in-range coordinates on a real road survive; the rest drop, never a rejection
  if (raw.ends && typeof raw.ends === 'object' && !Array.isArray(raw.ends)) {
    for (const nm of Object.keys(raw.ends)) {
      if (!(/** @type {RoadsMap} */ (rc.roads))[nm] || !Array.isArray(raw.ends[nm])) continue;
      const list = [];
      for (const r of raw.ends[nm]) {
        if (!Array.isArray(r) || r.length < 4) continue;
        const a = r[0], b = r[1], c = r[2], d = r[3];
        if (!isFinite(a) || !isFinite(b) || !isFinite(c) || !isFinite(d) || Math.abs(a) > 90 || Math.abs(b) > 180 || Math.abs(c) > 90 || Math.abs(d) > 180) continue;
        const rec = [Math.round(a * 1e6) / 1e6, Math.round(b * 1e6) / 1e6, Math.round(c * 1e6) / 1e6, Math.round(d * 1e6) / 1e6];
        if (isFinite(r[4]) && r[4] > 0 && r[4] <= 100) rec.push(Math.round(r[4] * 10) / 10); // element 5: a sane fade length survives; absent or bad leaves the 4-element form and the engine default
        list.push(rec);
      }
      if (list.length) ends[nm] = list;
    }
  }
  const cleaned = /** @type {Record<string,any>} */ ({ name, area, primaries, spot: {}, tileNames: [...tileSet], box, roads: rc.roads, reference, ends });
  const pack = /** @type {RoutePack} */ ({});
  for (const f of PACK_FIELDS) { if (f in cleaned) pack[/** @type {keyof RoutePack} */ (f)] = cleaned[f];
  else if (raw[f] !== undefined) pack[/** @type {keyof RoutePack} */ (f)] = raw[f]; } // packs are built by walking PACK_FIELDS (app1): a listed field with no cleaner yet carries through, never drops
  if (typeof pack.gen !== 'string') pack.gen = ''; // every normalized pack carries the field: '' names a pre-generation instance, a minted value names the instance
  return { ok: true, pack };
}
function mergeUserPacks() { // boot: shipped + created packs; a created pack wins an id collision (a collision means a hand-edited record)
  const rec = loadUserPacks();
  for (const id of Object.keys(rec)) {
    const v = normalizePack(rec[id], {});
    if (!v.ok) continue; // a created pack that no longer validates is skipped, never half-loaded; its record and slot stay on the device untouched
    v.pack.id = id;
    const ix = ROUTE_PACKS.findIndex(idEq(id));
    if (ix >= 0) ROUTE_PACKS[ix] = v.pack; else ROUTE_PACKS.push(v.pack);
  }
}
// the tombstone applies BEFORE the created-pack merge: a created pack must never be hidden by a shipped pack's tombstone
const shippedDead = loadShippedDeleted(); for (let i = ROUTE_PACKS.length - 1; i >= 0; i--) { if (shippedDead.includes(/** @type {string} */ (ROUTE_PACKS[i].id))) ROUTE_PACKS.splice(i, 1); }
mergeUserPacks(); // the legacy half of boot: the app is fully usable on legacy data before the store read lands
window.__userPacksReady = initUserPacks(); // the store half + drain, exposed for the battery; fire-and-forget, an incomplete drain reruns next boot
window.__userPacksStatus = () => upStatus;
window.__userPacksReady.then(() => { migratePack(); }); // chained on the packs settle so the manifest is the full union; migratePack self-gates when nothing was downloaded
window.__userPacksReady.then(() => { setTimeout(() => { runPhotoReclaim(true); }, 8000); }); // the sweep waits out the boot window: its scans never contend with the intro
/** @param {string} name @returns {string} */
function uniqueRouteId(name) { // a slug from the name, uniqueness-checked against shipped + created ids
  let base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'route';
  let id = base, i = 2;
  // shipped ids stay reserved even when tombstoned: a created one taking one would be misread as shipped
  while (ROUTE_PACKS.some(idEq(id)) || SHIPPED_PACK_IDS.has(id) || Object.prototype.hasOwnProperty.call(userPackCache, id)) { id = base + '-' + i; i++; }
  return id;
}
function nextRouteNameGuess() { let mx = 1; for (const p of ROUTE_PACKS) { const m = /^Route (\d+)$/.exec(p.name || ''); if (m) mx = Math.max(mx, +m[1] + 1); } return 'Route ' + Math.max(mx, ROUTE_PACKS.length + 1); }

