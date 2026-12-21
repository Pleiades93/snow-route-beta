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

// Element stubs built from real page bytes: enough DOM for the launcher's own operations.
function parseAttrs(text) {
  return [...text.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(m => ({ name: m[1], value: m[2] ?? '' }));
}
function element(tag, attrs = [], text = '') {
  return {
    tag, attributes: attrs, textContent: text, removed: false,
    hasAttribute(name) { return this.attributes.some(a => a.name === name); },
    getAttribute(name) { return this.attributes.find(a => a.name === name)?.value; },
    setAttribute(name, value) { this.attributes.push({ name, value }); },
    matches(sel) { return sel.split(',').includes(this.tag); },
    remove() { this.removed = true; }
  };
}
function fragment(html) {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .map(m => element('script', parseAttrs(m[1]), m[2]));
  const links = [...html.matchAll(/<link\b([^>]*?)\/?>/g)].map(m => element('link', parseAttrs(m[1])));
  const styleMatch = html.match(/<style\b([^>]*)>([\s\S]*?)<\/style>/);
  const style = styleMatch ? element('style', parseAttrs(styleMatch[1]), styleMatch[2]) : null;
  const metas = [...html.matchAll(/<meta\b([^>]*?)\/?>/g)].map(m => element('meta', parseAttrs(m[1])));
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/);
  const children = [...metas, ...(titleMatch ? [element('title', [], titleMatch[1])] : []), ...links,
    ...(style ? [style] : []), ...scripts];
  return {
    scripts, children,
    querySelectorAll: sel => (sel === 'script' ? scripts : []),
    querySelector: sel => sel === 'style' ? style
      : links.find(l => l.getAttribute('rel') === 'stylesheet') || null
  };
}
function seat() {
  return { appended: [], replacedWith: undefined,
    append(...nodes) { this.appended.push(...nodes); },
    replaceChildren(node) { this.replacedWith = node; } };
}
// Run the returned blue document's own launcher script and record what it does.
async function runLauncher(matchImpl) {
  const m = shell.match(/<script data-scope="([^"]*)" data-cache="([^"]*)" data-digest="([^"]*)">([\s\S]*?)<\/script>/);
  assert.ok(m, 'blue document carries a launcher script');
  const [, scopeAttr, cacheAttr, digestAttr, source] = m;
  const replaced = [], head = seat(), body = seat();
  let frag;
  const document = {
    currentScript: { dataset: { scope: scopeAttr, cache: cacheAttr, digest: digestAttr } },
    hidden: false, head, body,
    createElement(tag) {
      if (tag !== 'template') return element(tag);
      return { set innerHTML(html) { frag = fragment(html); }, get content() { return frag; } };
    }
  };
  await vm.runInNewContext(source, {
    document, URL, TextDecoder, crypto: webcrypto, btoa,
    location: { href: scope, replace: url => replaced.push(String(url)) },
    caches: { match: matchImpl },
    setTimeout, clearTimeout,
    requestAnimationFrame: cb => setTimeout(() => cb(Date.now()), 25)
  });
  return { replaced, head, body, frag };
}
function assertActivatedScript(actual, want) {
  assert.deepEqual(actual.attributes, want.attributes);
  if (!want.hasAttribute('src')) assert.equal(actual.textContent, want.textContent);
}
const expected = fragment(app);
{ // Activation: the cached page checks out, so the launcher builds the real page in place.
  const run = await runLauncher(async key => stored.get(key)?.clone());
  assert.deepEqual(run.replaced, []);
  assert.equal(run.body.replacedWith, run.frag);
  assert.equal(run.head.appended.length, 3);
  assertActivatedScript(run.head.appended[0], expected.scripts[0]);
  assert.ok(run.head.appended[1].getAttribute('href').includes('maplibre-gl.css'));
  assert.equal(run.head.appended[2].textContent, expected.querySelector('style').textContent);
  assert.equal(run.body.appended.length, 3);
  run.body.appended.forEach((script, i) => assertActivatedScript(script, expected.scripts[i + 1]));
  assert.ok(run.frag.scripts.every(s => s.removed));
  assert.ok(run.frag.children.filter(c => c.matches('meta,title,link')).every(c => c.removed));
}
{ // Missing cache: the launcher falls back, and the fallback address serves the full page.
  const run = await runLauncher(async () => undefined);
  assert.equal(run.replaced.length, 1);
  assert.equal(new URL(run.replaced[0]).searchParams.get('fullLaunch'), '1');
  assert.equal(run.body.replacedWith, undefined);
  assert.equal(await launch('?fullLaunch=1'), app);
}
{ // Mismatched cache: a different page under the shell key fails the digest check and falls back.
  const other = app.replace('<title>', '<title>Other ');
  assert.notEqual(other, app);
  const run = await runLauncher(async () => page(other));
  assert.equal(run.replaced.length, 1);
  assert.equal(new URL(run.replaced[0]).searchParams.get('fullLaunch'), '1');
  assert.equal(run.body.replacedWith, undefined);
}
network = async () => { throw Error('offline'); };
assert.equal(await launch('index.html?test=1'), shell);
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
console.log('iPhone shell, launcher activation, cache fallbacks, offline, slow refresh, update and desktop passed');
