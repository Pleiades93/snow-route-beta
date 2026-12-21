import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractFn } from '../browser/extract-fn.mjs';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const part = name => read('parts/' + name + '.js');

const a = part('app4'), b = part('app5');
const manifest = extractFn(a, 'async function freshPackManifest(');
const migrate = extractFn(b, 'async function migratePack(');
const known = 'https://example.org/5w', north = 'https://example.org/north';
const tiles = new Set([known, north]);
let stored = null, releases = 0, flags = 0, locked = false, registered = [known];
const cache = {
  keys: async () => [...tiles].map(url => ({url})), delete: async url => tiles.delete(url),
  match: async url => tiles.has(url.url || url) ? new Response('tile') : undefined
};
const run = Function('env', 'with(env){' + manifest + migrate + ';return migratePack}')({
  window: { caches: {} }, caches: {open: async () => cache}, noop(){},
  takePackWriteTurn: async () => { locked = true; return () => { locked = false; releases++; }; },
  initUserPacks: async () => { assert(locked); return {state:'done'}; },
  upGetAll: async () => stored, readUserPacks: () => ({}),
  normalizePack: raw => ({ok:true,pack:raw}), packTileUrls: pack => [pack.url],
  preloadUrlList: () => registered, hrefOf: u => u, packMigFingerprint: () => 'fp',
  anyPreloadRecord: () => true, lsGet: () => null, PACKMIG_KEY:'flag', PACKSIZE_KEY:'sizes',
  PACKMIG_CENSUS_KEY:'counts', lsSet: () => {flags++; return true;}, lsDel(){},
  packSizesLoad: () => new Map(), packSizesSave(){}, OFFLINE_PACK_CAP_BYTES:1000
});
assert.equal((await run()).why, 'registration');
stored = {north:{url:north}};
assert.equal((await run()).why, 'registration');
assert.deepEqual([...tiles], [known,north]);
assert.equal(flags, 0);
registered = [known,north];
tiles.add('https://example.org/obsolete');
const result = await run();
assert.equal(result.ok, true, JSON.stringify(result));
assert.deepEqual([...tiles], [known,north]);
assert.equal(releases, 3);
assert.equal(flags, 1);

console.log('PASS: migration preserves unproven tiles and prunes verified orphans');
