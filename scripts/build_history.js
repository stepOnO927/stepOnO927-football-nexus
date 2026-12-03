// 把抓取的维基百科 / Wikidata 原始数据（data/history/raw.json.gz）整理成游戏使用的紧凑历史数据库 src/data/history_db.js。
// 只保留 1995 年及以后的赛季版本。记录来源页面标题，供界面显示“资料来源”。
const fs = require('fs'), zlib = require('zlib');
const NX = require('../tests/load.js');
const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('data/history/raw.json.gz')));
const N = NX.Nations;
const ALIAS = { SPA: 'ESP', NGR: 'NGA', FRY: 'YUG', ROM: 'ROU', SLO: 'SVN', JAP: 'JPN', PRC: 'CHN', CHE: 'SUI', SWI: 'SUI', DEU: 'GER', HRV: 'CRO', PRT: 'POR', NLD: 'NED', CHL: 'CHI', PRY: 'PAR', SER: 'SRB', DRC: 'COD', ZAIRE: 'COD', BRASIL: 'BRA', KVX: 'KOS', LAT: 'LVA', BUR: 'BFA', MNE: 'MNE', 'FR YUGOSLAVIA': 'YUG', 'BA\'ATHIST SYRIA': 'SYR' };
const byUpper = {}; for (const n of N.LIST) { byUpper[n.en.toUpperCase()] = n.code; byUpper[n.code] = n.code; }
for (const [k, v] of Object.entries(N.BY_EN)) if (v) byUpper[k.toUpperCase()] = v.code;
const natOf = s => { if (!s) return ''; const u = String(s).trim().toUpperCase(); return ALIAS[u] || byUpper[u] || (u.length === 3 ? u : ''); };
const ROLE = { Q201330: 'GK', Q268258: 'CB', Q90173132: 'FB', Q336286: 'DF', Q18691898: 'DM', Q193592: 'MF', Q11681748: 'AM', Q90326494: 'AM', Q6008848: 'CM', Q8025128: 'W', Q280658: 'FW', Q9731197: 'SS', Q1489923: 'CB' };
const photos = new Set(fs.existsSync('data/history/photo_people.json') ? JSON.parse(fs.readFileSync('data/history/photo_people.json', 'utf8')).map(x => x.id) : []);
const pid = link => 'h' + (NX.hashStr(link) >>> 0).toString(36);
const P = [], PI = new Map();
function person(link) {
  if (PI.has(link)) return PI.get(link);
  const e = raw.people[link]; if (!e || !e.birth) return -1;
  const b = e.birth.replace(/-/g, ''); const role = (e.pos || []).map(q => ROLE[q]).filter(Boolean);
  // 主位置 = Wikidata 列出的第一个位置；若是笼统的“后卫/中场/前锋”，用同一大类里更具体的位置细化
  const FAM = { CB: 'D', FB: 'D', DF: 'D', DM: 'M', CM: 'M', AM: 'M', MF: 'M', W: 'A', SS: 'A', FW: 'A', GK: 'G' };
  let best = role[0] || ''; if (['DF', 'MF', 'FW'].includes(best)) { const sp = role.find(r => !['DF', 'MF', 'FW'].includes(r) && FAM[r] === FAM[best]); if (sp) best = sp; }
  const i = P.length; P.push([link, e.zh || '', e.en || link.replace(/ \(.*\)$/, ''), +b.slice(0, 8) || 0, e.sl || 0, best, e.height || 0, photos.has(pid(link)) ? 1 : 0]); PI.set(link, i); return i;
}
const seasons = [];
for (const c of raw.clubs) {
  if (!c.players || !c.players.length || c.year < 1996) continue;
  const pl = [];
  for (const x of c.players) { const i = person(x.link); if (i < 0) continue; if (pl.find(y => y[0] === i)) continue; const apps = x.apps != null && x.apps < 80 ? x.apps : -1; pl.push([i, natOf(x.nat), x.pos || '', apps, +x.no || 0]); }
  if (pl.length < 14) continue;
  seasons.push({ k: c.key, y: c.year, s: c.season, m: c.manager ? c.manager.text : '', lg: c.league || '', lr: c.leagueResult || '', cups: (c.cups || []).map(u => [u.cup, u.result]), src: c.title, p: pl });
}
const tours = [];
for (const t of raw.tours) {
  const teams = [];
  for (const tm of t.teams) { const code = (N.BY_EN[tm.name] || {}).code || natOf(tm.name); if (!code) continue; const pl = []; for (const x of tm.players) { const i = person(x.link); if (i < 0) continue; pl.push([i, x.pos || '', x.caps || 0, x.goals || 0, x.club || '']); } if (pl.length >= 15) teams.push({ n: tm.name, code, coach: tm.coach ? tm.coach.text : '', p: pl }); }
  if (teams.length) tours.push({ c: t.comp, y: t.year, src: t.title, t: teams });
}
const out = `// 自动生成（scripts/build_history.js），请勿手改。来源：英文维基百科赛季页 / 赛事大名单页 + Wikidata（出生日期、中文名、位置、知名度）。
// people: [维基条目, 中文名, 英文名, 出生日期YYYYMMDD, 维基语言版本数, 位置细分, 身高, 是否有照片]
// seasons: 俱乐部赛季 { k 俱乐部, y 赛季结束年份, s 赛季, m 主教练, lg 联赛, lr 联赛名次, cups 杯赛, src 来源页, p: [人员序号, 国籍, 位置, 出场(-1未知), 号码] }
// tours: 国家队赛事 { c 赛事, y 年份, src 来源页, t: [{ n 国家, code, coach, p: [人员序号, 位置, 出场次数, 进球, 当时俱乐部] }] }
(function (NX) { NX.HistoryDB = ${JSON.stringify({ people: P, seasons, tours })}; })(globalThis.NX = globalThis.NX || {});
`;
fs.writeFileSync('src/data/history_db.js', out);
const vers = seasons.reduce((a, s) => a + s.p.length, 0) + tours.reduce((a, t) => a + t.t.reduce((b, x) => b + x.p.length, 0), 0);
console.log(`people ${P.length} · club seasons ${seasons.length} (${new Set(seasons.map(s => s.k)).size} clubs) · tournaments ${tours.length} · national versions ${tours.reduce((a, t) => a + t.t.length, 0)} · player-versions ${vers} · ${(out.length / 1e6).toFixed(2)} MB`);
