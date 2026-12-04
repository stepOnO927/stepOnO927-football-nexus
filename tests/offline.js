const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

async function testWorker() {
  const root = 'https://example.github.io/football-nexus/';
  const entry = root + 'index.html';
  const html = readFileSync('dist/index.html', 'utf8');
  const { build } = JSON.parse(readFileSync('dist/version.json', 'utf8'));
  const worker = readFileSync('dist/sw.js', 'utf8');
  const stores = new Map(), listeners = {};
  const sibling = 'football-nexus-shell:/another-project/:unrelated';
  let network = 'online', requests = 0, claimed = false;
  const page = (data = html, type = 'text/html; charset=utf-8') => new Response(data, { headers: { 'Content-Type': type } });
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      return { put: async (key, value) => stores.get(name).set(key, value.clone()) };
    },
    async match(key, { cacheName }) { return stores.get(cacheName)?.get(key)?.clone(); },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
  };
  const self = {
    registration: { scope: root }, async skipWaiting() {},
    addEventListener(event, fn) { listeners[event] = fn; },
    clients: { async claim() { claimed = true; } },
  };
  runInNewContext(worker, { self, caches, URL, Headers, Response, TextDecoder, AbortController, clearTimeout,
    setTimeout(fn) { const t = setTimeout(fn, 8); return t; },
    async fetch(_, { signal }) {
      requests++;
      if (network === 'offline') throw new TypeError('offline');
      if (network === 'hang') return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
      if (network === 'portal') return page('<title>Log in to Wi-Fi</title>');
      if (network === 'new') return page(html.replace("NX.BUILD = '" + build + "'", "NX.BUILD = 'aaaaaaaaaa'"));
      return page();
    },
  }, { filename: 'dist/sw.js' });

  const lifecycle = name => new Promise((resolve, reject) => listeners[name]({ waitUntil: job => job.then(resolve, reject) }));
  const intercept = (url, opts) => {
    let result;
    listeners.fetch({ request: new Request(url, opts), respondWith: promise => { result = promise; } });
    return result;
  };

  network = 'new';
  await assert.rejects(lifecycle('install'), /does not match/);
  network = 'online';
  await lifecycle('install');
  await caches.open(sibling);
  await lifecycle('activate');
  assert.ok(claimed && stores.has(sibling));
  const ownCache = 'football-nexus-shell:/football-nexus/:' + build;
  assert.ok(stores.has(ownCache));
  assert.equal(await (await intercept(root)).text(), html);

  for (const condition of ['offline', 'portal', 'hang']) {
    network = condition;
    assert.equal(await (await intercept(root + '?v=' + build)).text(), html);
    assert.equal(await (await intercept(entry)).text(), html);
  }

  const count = requests;
  for (const path of ['version.json', 'sw.js', '../another-project/index.html', 'https://commons.wikimedia.org/logo.svg']) {
    assert.equal(intercept(new URL(path, root)), undefined);
  }
  assert.equal(intercept(entry, { method: 'POST' }), undefined);
  assert.equal(requests, count);

  network = 'new';
  assert.match(await (await intercept(root + '?v=aaaaaaaaaa')).text(), /NX\.BUILD = 'aaaaaaaaaa'/);
  network = 'offline';
  assert.equal(await (await intercept(root)).text(), html);
  stores.delete(ownCache);
  assert.equal((await intercept(root)).status, 503);
  assert.ok(!html.includes('download:'));
  assert.ok(!html.includes('导入存档文件'));
  assert.doesNotMatch(html, /<script[^>]*\bsrc=|<link[^>]*rel=["']stylesheet/);
  console.log('离线缓存：构建匹配、首访缓存、断网及超时回退、版本切换、路径隔离与网页版通过');
}

testWorker().catch(error => { console.error(error); process.exitCode = 1; });
