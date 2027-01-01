// Run only against the throwaway stack created by pages.yml.
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium } = require('playwright-core');
const url = 'http://127.0.0.1:24321';
const key = process.env.NEXUS_LOCAL_KEY;
const inbox = 'http://127.0.0.1:24324/api/v1/';
const used = new Set();

async function mail(path) {
  const res = await fetch(inbox + path);
  assert.ok(res.ok, 'Mailpit returned ' + res.status);
  return res.json();
}

async function login(page, email) {
  await page.evaluate(email => NX.Account.sendCode(email), email);
  for (let i = 0; i < 80; i++) {
    const msg = (await mail('messages')).messages.find(m =>
      !used.has(m.ID) && m.To.some(t => t.Address === email));
    if (msg) {
      used.add(msg.ID);
      const body = await mail('message/' + msg.ID);
      const code = /NEXUS (\d{6,10})\b/.exec(body.HTML)?.[1];
      assert.ok(code, 'Missing email OTP');
      return page.evaluate(async ([email, code]) =>
        (await NX.Account.verify(email, code)).user, [email, code]);
    }
    await delay(250);
  }
  throw Error('OTP delivery timeout');
}

// Same-origin tabs share a real IndexedDB. Pause only the listing tab at two
// source locations, so the writer can commit on either side of the snapshot.
// No sleeps, replaced IDB methods, or test hooks in the shipped game.
async function crossTabPruning(device, context, remote) {
  const { readFileSync } = require('node:fs');
  const { once } = require('node:events');
  const source = readFileSync('src/sim/cloud-saves.js', 'utf8').split('\n');
  const listing = await device(context);
  const writer = await device(context);
  const put = (page, id, data) => page.evaluate(([id, data]) =>
    NX.CloudSaves.put({ id, name: id, updated: Date.now(), data }), [id, data]);
  const get = (page, id) => page.evaluate(async id => (await NX.CloudSaves.get(id))?.data, id);
  const remove = (page, id) => page.evaluate(id => NX.CloudSaves.del(id), id);
  const ids = ['tabs-early', 'tabs-late', 'tabs-revised', 'tabs-gone', 'tabs-stale'];

  // The second device removes the cloud rows, leaving clean local entries.
  for (const id of ids) {
    assert.equal((await put(writer, id, 'original')).id, id);
    assert.equal(await get(remote, id), 'original');
    await remove(remote, id);
  }
  // Both tabs normally serialize on the same Web Lock. Exercise the fallback
  // on the writer only, while the listing tab still holds the real lock.
  await writer.evaluate(() => { Object.defineProperty(navigator, 'locks', { value: undefined }); });
  const cdp = await context.newCDPSession(listing);
  async function stopAt(marker) {
    const lineNumber = source.findIndex(line => line.includes(marker));
    assert.notEqual(lineNumber, -1, 'Missing list boundary: ' + marker);
    const { breakpointId, locations } = await cdp.send('Debugger.setBreakpointByUrl', {
      urlRegex: 'cloud-saves\\.js$', lineNumber, columnNumber: source[lineNumber].indexOf(marker),
    });
    assert.equal(locations.length, 1, 'Unbound list boundary: ' + marker);
    return breakpointId;
  }
  async function queueOffline(id, data) {
    await context.setOffline(true);
    try {
      assert.equal((await put(writer, id, data)).syncPending, true);
    } finally {
      await context.setOffline(false);
    }
  }

  try {
    await cdp.send('Debugger.enable');
    const before = await stopAt('new Set(rows.map');
    const after = await stopAt('ids.has(entry.id)');
    const paused = () => once(cdp, 'Debugger.paused', { signal: AbortSignal.timeout(30000) });
    const first = paused();
    const result = listing.evaluate(() => NX.CloudSaves.list());
    async function checkStop(event, breakpointId) {
      const [pause] = await Promise.race([event, result.then(() => assert.fail('Missed list boundary'))]);
      assert.ok(pause.hitBreakpoints.includes(breakpointId));
      await cdp.send('Debugger.removeBreakpoint', { breakpointId });
    }
    await checkStop(first, before);
    await queueOffline('tabs-early', 'pending before snapshot');
    const second = paused();
    await cdp.send('Debugger.resume');
    await checkStop(second, after);
    await queueOffline('tabs-late', 'pending after snapshot');
    await put(remote, 'tabs-revised', 'new server revision');
    assert.equal(await get(writer, 'tabs-revised'), 'new server revision');
    await remove(writer, 'tabs-gone');
    await cdp.send('Debugger.resume');
    assert.deepEqual((await result).filter(row => ids.includes(row.id)), []);
  } finally {
    await cdp.detach();
    await writer.close();
    await listing.close();
  }

  // Read back offline so that a cloud fetch cannot hide a bad prune.
  const reopened = await device(context);
  await context.setOffline(true);
  try {
    const rows = await reopened.evaluate(() => NX.CloudSaves.list());
    const status = id => rows.find(row => row.id === id)?.syncPending;
    assert.equal(status('tabs-late'), true, 'Pruned an edit made after the snapshot');
    assert.equal(status('tabs-early'), true, 'Pruned an already pending edit');
    assert.equal(status('tabs-revised'), false, 'Pruned a newer clean revision');
    assert.equal(await get(reopened, 'tabs-late'), 'pending after snapshot');
    assert.equal(await get(reopened, 'tabs-early'), 'pending before snapshot');
    assert.equal(await get(reopened, 'tabs-revised'), 'new server revision');
    for (const id of ['tabs-gone', 'tabs-stale']) {
      assert.ok(!rows.some(row => row.id === id), 'Unexpected cached row: ' + id);
      await assert.rejects(get(reopened, id), /未缓存/);
    }
  } finally {
    await context.setOffline(false);
  }
  console.log('PASS shared IndexedDB: pending before/after snapshot, revised, gone, stale and offline reopen');

  await reopened.reload();
  await installModules(reopened);
  await context.setOffline(true);
  try {
    assert.equal(await get(reopened, 'tabs-late'), 'pending after snapshot');
  } finally {
    await context.setOffline(false);
  }

  // Reconnect with normal Web Locks. Concurrent sync from both tabs must
  // preserve each deleted slot as exactly one independently readable copy.
  const peer = await device(context);
  assert.ok(await peer.evaluate(() => !!navigator.locks));
  const sync = page => page.evaluate(() => NX.CloudSaves.sync());
  await Promise.all([sync(reopened), sync(peer)]);
  await sync(peer);
  const copies = await remote.evaluate(async () => (await NX.CloudSaves.list())
    .filter(row => row.id.startsWith('conflict_') && row.name.startsWith('tabs-')));
  assert.equal(copies.length, 2);
  const data = await Promise.all(copies.map(row => get(remote, row.id)));
  assert.deepEqual(data.sort(), ['pending after snapshot', 'pending before snapshot']);
  assert.equal(await get(remote, 'tabs-revised'), 'new server revision');
  await peer.close();
  await reopened.close();
  console.log('PASS reload and shared-tab reconnect: two offline edits, exactly two conflict copies after repeated sync');
}

async function installModules(page) {
  await page.evaluate(config => { window.NX = { PUBLIC_AUTH: config }; }, { url, key });
  for (const path of ['src/core/account.js', 'src/sim/cloud-saves.js'])
    await page.addScriptTag({ path });
}

async function run(browser, origin) {
  async function device(context) {
    context ??= await browser.newContext();
    const page = await context.newPage();
    await page.goto(origin);
    await installModules(page);
    return page;
  }
  const put = (page, data) => page.evaluate(data =>
    NX.CloudSaves.put({ id: 'slot', name: 'Career', updated: Date.now(), data }), data);
  const read = (page, id = 'slot') => page.evaluate(async id =>
    (await NX.CloudSaves.get(id)).data, id);
  const list = page => page.evaluate(async () => (await NX.CloudSaves.list()).map(x => x.id));
  const a = await device(), other = await device();
  const email = 'a@example.com';
  const owner = await login(a, email);
  assert.ok(owner);
  await put(a, 'first');
  await delay(1500);
  assert.equal(await login(other, email), owner);
  assert.equal(await read(other), 'first');
  await other.evaluate(() => {
    const A = NX.Account;
    localStorage.setItem(A.scope, JSON.stringify({ ...A.current(), expires: 0 }));
  });
  assert.deepEqual(await list(other), ['slot']);
  assert.ok(await other.evaluate(() => NX.Account.current().expires > Date.now()));
  console.log('PASS signup, repeat OTP, cross-device read, token refresh');

  await a.context().setOffline(true);
  assert.equal((await put(a, 'queued')).syncPending, true);
  assert.equal(await read(other), 'first');
  await a.context().setOffline(false);
  await a.evaluate(() => NX.CloudSaves.sync());
  assert.equal(await read(other), 'queued');

  await a.context().setOffline(true);
  assert.equal((await put(a, 'offline')).syncPending, true);
  await put(other, 'online');
  await a.context().setOffline(false);
  await a.evaluate(() => NX.CloudSaves.sync());
  const ids = await list(other);
  assert.equal(ids.length, 2);
  const copy = ids.find(id => id.startsWith('conflict_'));
  assert.ok(copy);
  assert.equal(await read(other, copy), 'offline');
  assert.equal(await read(a), 'online');
  console.log('PASS offline replay and concurrent edit conflict');

  const route = '**/rest/v1/football_nexus_saves*';
  await a.route(route, request => request.fulfill({
    status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, json: { message: 'temporary outage' }
  }));
  assert.equal((await put(a, 'locally queued')).syncPending, true);
  assert.equal(await read(a), 'locally queued');
  assert.equal(await read(other), 'online');
  await put(other, 'other device');
  await a.unroute(route);
  const resumed = await a.evaluate(() => NX.CloudSaves.get('slot'));
  assert.match(resumed.id, /^conflict_/);
  assert.equal(resumed.data, 'locally queued');
  assert.equal(await read(other, resumed.id), 'locally queued');
  assert.equal(await read(other), 'other device');
  console.log('PASS temporary server failure, recovery, concurrent change and independent cloud copies');

  await crossTabPruning(device, a.context(), other);

  await a.evaluate(() => NX.Account.signOut());
  assert.equal(await a.evaluate(() => NX.Account.current()), null);
  const second = await login(a, 'b@example.com');
  assert.ok(second && second !== owner);
  assert.deepEqual(await list(a), []);
  await a.context().setOffline(true);
  assert.deepEqual(await list(a), []);
  await a.context().setOffline(false);
  // Omit the client's owner filter so the database must enforce isolation.
  for (const method of ['GET', 'PATCH', 'DELETE']) {
    const count = await a.evaluate(async method => {
      const A = NX.Account;
      const rows = await A.saveRequest(A.current().user, '?select=save_id&save_id=eq.slot', {
        method, headers: { Prefer: 'return=representation' },
        body: method === 'PATCH' ? { payload: 'unexpected' } : undefined
      });
      return rows.length;
    }, method);
    assert.equal(count, 0);
  }
  await put(a, 'B');
  assert.equal(await read(a), 'B');
  await a.evaluate(() => NX.CloudSaves.del('slot'));
  assert.deepEqual(await list(a), []);
  assert.equal(await read(other), 'other device');
  assert.equal(await read(other, copy), 'offline');
  console.log('PASS account switch, RLS read/update/delete, duplicate slot IDs');
}

(async () => {
  assert.ok(key);
  const server = createServer((req, res) => res.end('<!doctype html><title>Nexus</title>'));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome' });
    await run(browser, 'http://127.0.0.1:' + server.address().port);
  } finally {
    server.close();
    await browser?.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
