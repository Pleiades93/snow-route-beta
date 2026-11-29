import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Mutation proof: crOverpassFetch's session guard
// (parts/create-fetch.js), called directly - no page
// or prep flow upstream can stall this reading.

const src = readFileSync('parts/create-fetch.js', 'utf8');

const BODY = JSON.stringify({ elements: [{ type: 'way', id: 1 }] });
let fetchCalls = 0;
const ctx = vm.createContext({
  console, setTimeout, clearTimeout,
  AbortController, TextEncoder, TextDecoder,
  OVERPASS_URLS: ['https://example.invalid/a', 'https://example.invalid/b'],
  fetch: async () => {
    fetchCalls++;
    return new Response(BODY, { status: 200, headers: { 'Content-Type': 'application/json' } });
  },
});
vm.runInContext(src + '\nthis.__fetch = crOverpassFetch;', ctx);
const crOverpassFetch = ctx.__fetch;

let fails = 0;
function check(label, cond) { console.log((cond ? 'PASS: ' : 'FAIL: ') + label); if (!cond) fails++; }

const attempt = async (guard) => {
  try { return await crOverpassFetch('out:json;', 8000, 4000, guard, {}); }
  catch (e) { return { ok: false, kind: 'threw', err: String(e && e.message || e) }; }
};

// A dead session is refused before any attempt.
const dead = await attempt(() => false);
check('a session that is already dead lands stale with no fetch attempted',
  dead.ok === false && dead.kind === 'stale' && fetchCalls === 0);

// A live session fetches: the guard must not fire.
const live = await attempt(() => true);
check('a live session fetches and lands ok (the guard stays down)',
  live.ok === true && !!live.json && live.json.elements.length === 1 && fetchCalls === 1);

// No guard at all fetches too.
const open = await attempt(null);
check('with no session guard the fetch lands ok',
  open.ok === true && fetchCalls === 2);

console.log(fails ? `proof-mut-fetch: ${fails} FAILING` : 'proof-mut-fetch: all pass');
process.exit(fails ? 1 : 0);
