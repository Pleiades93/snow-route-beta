import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, webcrypto } from 'node:crypto';
import vm from 'node:vm';

const scope = 'https://example.org/snow-route-beta/';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = read('index.html');
const hash = value => createHash('sha384').update(value).digest('base64');
const page = text => new Response(text, { headers: { 'Content-Type': 'text/html' } });
const stored = new Map();
const cache = {
  put: async (key, value) => stored.set(key, value),
  match: async key => stored.get(key)?.clone()
};
let handle, network, refresh;
const self = {
  registration: { scope }, location: new URL(scope), navigator: { userAgent: 'iPhone' },
  addEventListener(name, fn) { if (name === 'fetch') handle = fn; }
};
vm.runInNewContext(read('sw.js'), {
  self, URL, Headers, Response, TextDecoder, TextEncoder, crypto: webcrypto, btoa,
  caches: { open: async () => cache }, fetch: () => network(),
  setTimeout: (fn, ms) => setTimeout(fn, ms).unref()
});
async function launch(path = '') {
  let result;
  handle({
    request: { method: 'GET', mode: 'navigate', url: scope + path },
    respondWith(promise) { result = promise; },
    waitUntil(promise) { refresh = promise; }
  });
  return (await result).text();
}
network = async () => page(app);
const shell = await launch();
assert.ok(shell.length < 12000 && !shell.includes('id="snowCv"'));
assert.ok(shell.includes('data-digest="' + hash(app) + '"'));
assert.equal(shell.match(/apple-touch-startup-image/g).length, 12);
for (const [, body] of shell.matchAll(/<(?:script|style)[^>]*>([\s\S]*?)<\/(?:script|style)>/g)) {
  assert.ok(shell.includes("'sha384-" + hash(body) + "'"));
}
assert.equal(await cache.match(scope).then(r => r.text()), app);
network = async () => { throw Error('offline'); };
assert.equal(await launch('index.html?test=1'), shell);
assert.equal(await launch('?fullLaunch=1'), app);
let finish;
network = () => new Promise(resolve => { finish = resolve; });
const keepAlive = setTimeout(() => {}, 4000);
assert.equal(await launch(), shell);
clearTimeout(keepAlive);
const updated = app.replace('<title>', '<title>Updated ');
assert.notEqual(updated, app);
finish(page(updated));
await refresh;
network = async () => page(updated);
assert.equal(await launch('?updnav=1'), updated);
assert.ok((await launch()).includes('data-digest="' + hash(updated) + '"'));
self.navigator.userAgent = 'desktop';
assert.equal(await launch(), updated);
console.log('iPhone shell, offline, fallback, slow refresh, update and desktop passed');
