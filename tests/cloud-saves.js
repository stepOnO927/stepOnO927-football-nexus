const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { webcrypto } = require('node:crypto');

const rows = new Map(), local = new Map(), sessions = new Map(), conflicts = [];
const navigator = { onLine: true };
const clone = value => structuredClone(value);
let beforeCacheRead;
function idb() {
  return { open() {
    const req = {};
    queueMicrotask(() => {
      req.result = {
        createObjectStore: () => ({ createIndex() {} }),
        transaction() {
          const tx = { objectStore: () => ({
            get: key => {
              beforeCacheRead?.(String(key));
              return finish(local.get(String(key)));
            },
            put: entry => { local.set(String([entry.user, entry.id]), clone(entry)); return finish(entry.id); },
            delete: key => { local.delete(String(key)); return finish(); },
            index: () => ({ getAll: user => finish([...local.values()].filter(entry => entry.user === user)) }),
          }) };
          function finish(result) {
            const request = { result: clone(result) };
            queueMicrotask(() => { request.onsuccess?.(); tx.oncomplete(); });
            return request;
          }
          return tx;
        },
      };
      req.onupgradeneeded();
      req.onsuccess();
    });
    return req;
  } };
}
const response = (status, data) => new Response(data === undefined ? null : JSON.stringify(data), { status });
function session(user) {
  return { user: { id: user, email: user + '@example.com' }, access_token: user + '-access', refresh_token: user + '-refresh', expires_in: 3600 };
}
let serverSession;
const url = 'https://example.supabase.co';
async function fetchMock(address, options) {
  const request = new URL(address);
  const body = options.body && JSON.parse(options.body);
  const method = options.method;
  const token = options.headers.Authorization?.slice(7);
  const account = token?.split('-')[0];
  const id = request.searchParams.get('save_id')?.slice(3);
  assert.equal(options.headers.apikey, 'sb_publishable_test');
  if (request.pathname === '/auth/v1/otp') {
    assert.equal(body.create_user, true);
    return response(200, {});
  }
  if (request.pathname === '/auth/v1/verify') {
    assert.equal(body.type, 'email');
    assert.equal(body.token, '123456');
    serverSession = session(body.email.split('@')[0]);
    return response(200, serverSession);
  }
  if (request.pathname === '/auth/v1/token') {
    assert.equal(request.searchParams.get('grant_type'), 'refresh_token');
    return response(200, session(body.refresh_token.split('-')[0]));
  }
  if (request.pathname === '/auth/v1/logout') return response(204);
  assert.equal(request.pathname, '/rest/v1/football_nexus_saves');
  if (!account) return response(401, {});
  if (method !== 'POST') assert.equal(request.searchParams.get('owner_id'), 'eq.' + account);
  if (method === 'POST') {
    assert.equal(body.owner_id, undefined);
    const key = account + '/' + body.save_id;
    if (rows.has(key)) return response(409, {});
    rows.set(key, { ...body });
    return response(201, [{ save_id: body.save_id }]);
  }
  const key = account + '/' + id;
  const row = rows.get(key);
  if (method === 'PATCH') {
    if (request.searchParams.get('revision') !== 'eq.' + row?.revision) return response(200, []);
    rows.set(key, { ...row, ...body });
    return response(200, [{ save_id: id }]);
  }
  if (method === 'DELETE') {
    rows.delete(key);
    return response(200, []);
  }
  if (id) return response(200, row ? [row] : []);
  return response(200, [...rows].filter(([key]) => key.startsWith(account + '/')).map(([, row]) => row));
}

const context = {
  NX: { PUBLIC_AUTH: { url, key: 'sb_publishable_test' } },
  AbortSignal, Event, CustomEvent, navigator, indexedDB: idb(), crypto: webcrypto,
  location: { protocol: 'https:', pathname: '/football/index.html' },
  localStorage: {
    getItem: key => sessions.get(key),
    setItem: (key, value) => sessions.set(key, value),
    removeItem: key => sessions.delete(key),
  },
  fetch: fetchMock,
  window: { dispatchEvent: event => conflicts.push(event) },
};
for (const file of ['src/core/account.js', 'src/sim/cloud-saves.js']) runInNewContext(readFileSync(file, 'utf8'), context);

async function run() {
  const { Account, CloudSaves } = context.NX;
  const record = { id: 'career_1', data: 'original', updated: 1, name: 'My career' };
  await assert.rejects(CloudSaves.list(), /登录/);
  await Account.sendCode('A@example.com');
  await Account.verify('A@example.com', '123456');
  assert.equal(Account.current().user, 'a');
  await CloudSaves.put(record);
  assert.equal((await CloudSaves.get(record.id)).data, 'original');

  // A second tab edits a clean entry between listing and the delete transaction.
  const stale = { user: 'a', id: 'missing', pending: false, base: 'old', rec: record };
  local.set('a,missing', stale);
  beforeCacheRead = key => {
    if (key === 'a,missing') local.set(key, { ...stale, pending: true });
  };
  await CloudSaves.list();
  assert.equal(local.get('a,missing')?.pending, true);
  beforeCacheRead = undefined;
  local.set('a,missing', stale);
  await CloudSaves.list();
  assert.equal(local.has('a,missing'), false);

  // Refresh is scoped to the same account.
  sessions.set(Account.scope, JSON.stringify({ ...Account.current(), expires: 0 }));
  await CloudSaves.list();
  assert.ok(Account.current().expires > Date.now());

  navigator.onLine = false;
  assert.equal((await CloudSaves.get(record.id)).data, 'original');
  assert.equal((await CloudSaves.put({ ...record, data: 'offline progress' })).syncPending, true);
  assert.equal((await CloudSaves.list())[0].syncPending, true);
  assert.equal(rows.get('a/career_1').payload, 'original');

  // B has the same slot ID in a separate account and cannot see A's browser copy.
  navigator.onLine = true;
  await Account.signOut();
  await Account.verify('B@example.com', '123456');
  assert.equal((await CloudSaves.list()).length, 0);
  await CloudSaves.put({ ...record, data: 'B progress' });
  await CloudSaves.del(record.id);
  assert.equal(rows.get('a/career_1').payload, 'original');
  navigator.onLine = false;
  assert.equal((await CloudSaves.list()).length, 0);
  await assert.rejects(CloudSaves.get(record.id), /未缓存/);

  // Another device changes A's save while A is offline.
  rows.set('a/career_1', { ...rows.get('a/career_1'), revision: webcrypto.randomUUID(), payload: 'other device' });
  navigator.onLine = true;
  await Account.signOut();
  await Account.verify('A@example.com', '123456');
  await CloudSaves.sync();
  assert.equal((await CloudSaves.get(record.id)).data, 'other device');
  const copy = conflicts.find(event => event.type === 'nx-save-conflict').detail.newId;
  assert.equal((await CloudSaves.get(copy)).data, 'offline progress');
  await CloudSaves.sync();
  assert.equal((await CloudSaves.list()).length, 2);

  for (const status of [408, 429, 500, 503, 504, 200]) {
    context.fetch = async () => response(status, {});
    const draft = { ...record, id: 'retry_' + status, data: 'pending ' + status };
    assert.equal((await CloudSaves.put(draft)).syncPending, true);
    assert.equal((await CloudSaves.get(draft.id)).data, draft.data);
    assert.ok((await CloudSaves.list()).find(r => r.id === draft.id).syncPending);
    context.fetch = fetchMock;
    await CloudSaves.sync();
    assert.equal(rows.get('a/' + draft.id).payload, draft.data);
  }
  context.fetch = async () => response(403, {});
  await assert.rejects(CloudSaves.get(record.id), error => error.status === 403 && !error.offline);
  context.fetch = async () => response(503, {});
  assert.equal((await CloudSaves.put({ ...record, data: 'this device' })).syncPending, true);
  rows.set('a/career_1', { ...rows.get('a/career_1'), revision: webcrypto.randomUUID(), payload: 'remote' });
  context.fetch = fetchMock;
  const resolved = await CloudSaves.get(record.id);
  assert.match(resolved.id, /^conflict_/);
  assert.equal(resolved.data, 'this device');
  await CloudSaves.put({ ...resolved, data: 'resumed' });
  assert.equal((await CloudSaves.get(record.id)).data, 'remote');
  assert.equal((await CloudSaves.get(resolved.id)).data, 'resumed');
  console.log('PASS transient HTTP, malformed success, denied access, retry and resume on the correct slot');
  console.log('Account API, account-scoped cache, refresh, offline writes and conflict copies passed (mock network and IndexedDB)');
}
async function testLocalSaves() {
  const entries = new Map();
  const indexedDB = {
    open() {
      const req = {};
      queueMicrotask(() => {
        req.result = {
          transaction() {
            const tx = { objectStore: () => ({
              put(rec) { entries.set(rec.id, structuredClone(rec)); return result(rec.id); },
              get(id) { return result(entries.get(id)); },
              getAll() { return result([...entries.values()]); },
            }) };
            function result(value) {
              const request = { result: structuredClone(value) };
              queueMicrotask(() => { request.onsuccess?.(); tx.oncomplete?.(); });
              return request;
            }
            return tx;
          },
        };
        req.onsuccess();
      });
      return req;
    },
  };
  const localContext = { indexedDB };
  // Restore must run the same module graph as the browser, not just RNG and Save.
  for (const path of require('../build-order.json').logic) runInNewContext(readFileSync(path, 'utf8'), localContext);
  const { Save, World } = localContext.NX;
  assert.equal(localContext.NX.CloudSaves, undefined);
  const w = World.create({ seed: 'browser-career-integration', settings: { classic: true, mode: 'real', realClub: 'BAR' } });
  w.week = 5;
  // Pre-business saves can lack these optional fields even when the save version matches.
  delete w.profile;
  delete w.group;
  delete w.collect;
  delete w.sponsorship;
  const fingerprint = JSON.stringify(Save.fingerprint(w));
  const rec = await Save.save(w, null, w.name);
  assert.equal(typeof rec.id, 'string');
  const opened = await Save.load(rec.id);
  assert.equal(opened.resolvedId, rec.id);
  const loaded = opened.w;
  assert.equal(loaded.week, 5);
  assert.equal(JSON.stringify(Save.fingerprint(loaded)), fingerprint);
  assert.ok(loaded.profile && loaded.group && loaded.collect && loaded.sponsorship);
  assert.ok(loaded.classic && loaded.livingWorld);
  assert.equal(JSON.stringify(loaded.season.europe), JSON.stringify(w.season.europe));
  assert.equal((await Save.load(rec.id)).w.userClub, w.userClub);
  const backup = await Save.backup(rec, 'compat');
  const restored = await Save.restoreBackup(backup.id);
  assert.equal(typeof restored.id, 'string');
  assert.notEqual(restored.id, rec.id);
  assert.equal((await Save.load(restored.id)).w.userClub, w.userClub);
  assert.equal(JSON.stringify(Save.fingerprint((await Save.load(restored.id)).w)), fingerprint);
  console.log('Browser-only IndexedDB create, reopen and backup restore passed (mock IndexedDB)');
}

run().then(testLocalSaves).catch(error => { console.error(error); process.exitCode = 1; });
