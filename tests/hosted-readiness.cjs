// Only public endpoints, no signup, session, user data or mutations.
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const site = 'https://stepono927.github.io/stepOnO927-football-nexus/';
function settings(html) {
  const match = /NX\.PUBLIC_AUTH = (\{[^;]+\});/.exec(html);
  if (!match) throw new Error('Cannot locate public build config');
  return JSON.parse(match[1]);
}
async function check(name, {url, key}) {
  if (!url && !key) {
    console.log(name + ' LOCAL_ONLY — hosted login is disabled');
    return;
  }
  assert.ok(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key), 'Invalid public config');
  const get = path => fetch(url + path, { redirect: 'error', headers: { apikey: key }, signal: AbortSignal.timeout(15000) });
  const auth = await get('/auth/v1/settings');
  console.log(name + ' public Auth HTTP ' + auth.status);
  assert.ok(auth.ok && (await auth.json()).external?.email, 'Email provider unavailable');
  const db = await get('/rest/v1/football_nexus_saves?select=save_id&limit=0');
  console.log(name + ' anonymous, zero-row save query HTTP ' + db.status);
  assert.ok([401, 403].includes(db.status) && (await db.json()).code === '42501', 'Expected database permission denial for anonymous access');
}
async function main() {
  const candidate = settings(readFileSync('dist/index.html','utf8'));
  await check('candidate', candidate);
  const res = await fetch(site, { signal: AbortSignal.timeout(20000), redirect: 'error' });
  assert.ok(res.ok, 'Published site HTTP ' + res.status);
  const live = settings(await res.text());
  console.log('Published and candidate configuration match: ' + (live.url === candidate.url && live.key === candidate.key));
  await check('published', live);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
