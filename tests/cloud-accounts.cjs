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

async function run(browser, origin) {
  async function device() {
    const page = await browser.newPage();
    await page.goto(origin);
    await page.evaluate(config => { window.NX = { PUBLIC_AUTH: config }; }, { url, key });
    for (const path of ['src/core/account.js', 'src/sim/cloud-saves.js'])
      await page.addScriptTag({ path });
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
