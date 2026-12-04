// 在 GitHub Actions 上运行：抓取维基百科赛事大名单页与俱乐部赛季页，解析球员名单，
// 用 Wikidata 补全出生日期、中文名、位置与照片文件名，输出 data/history/raw.json.gz。
// 本地开发环境无法访问维基百科，所以由 Actions 执行（.github/workflows/fetch-data.yml）。
import fs from 'node:fs';
import zlib from 'node:zlib';
import { TOURNAMENTS, CLUBS } from './sources.mjs';

const UA = 'FootballNexusDataBot/1.0 (https://github.com/stepOnO927/stepOnO927-football-nexus; game history data)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(host, params, tries = 4) {
  const u = `https://${host}/w/api.php?` + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(u, { headers: { 'User-Agent': UA } }); if (r.ok) return await r.json(); if (r.status === 429) await sleep(5000); }
    catch (e) { }
    await sleep(1500 * (i + 1));
  }
  throw new Error('请求失败 ' + u);
}
async function wikitext(titles) {
  for (const t of titles) {
    const j = await api('en.wikipedia.org', { action: 'parse', page: t, prop: 'wikitext', redirects: '1' }).catch(() => null);
    await sleep(250);
    if (j && j.parse) return { title: j.parse.title, text: j.parse.wikitext };
  }
  return null;
}

// ---------- 模板解析 ----------
function templates(text, nameRe) {
  const out = [];
  for (let i = 0; i < text.length - 1; i++) {
    if (text[i] !== '{' || text[i + 1] !== '{') continue;
    let d = 0, j = i;
    for (; j < text.length - 1; j++) {
      if (text[j] === '{' && text[j + 1] === '{') { d++; j++; continue; }
      if (text[j] === '}' && text[j + 1] === '}') { d--; j++; if (d === 0) break; }
    }
    const body = text.slice(i + 2, j - 1);
    const name = body.split('|')[0].trim();
    if (nameRe.test(name)) { out.push({ at: i, name, params: params(body) }); }
    i = j; // 跳过整个模板（嵌套模板不会被单独匹配）
  }
  return out;
}
function params(body) {
  const parts = []; let d = 0, cur = '';
  for (let k = 0; k < body.length; k++) {
    const c = body[k], n = body[k + 1];
    if ((c === '{' && n === '{') || (c === '[' && n === '[')) { d++; cur += c + n; k++; continue; }
    if ((c === '}' && n === '}') || (c === ']' && n === ']')) { d--; cur += c + n; k++; continue; }
    if (c === '|' && d === 0) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  parts.push(cur);
  const p = {}; let pos = 0;
  for (const s of parts.slice(1)) { const m = s.match(/^\s*([\w ]+?)\s*=([\s\S]*)$/); if (m) p[m[1].toLowerCase().replace(/_/g, ' ').trim()] = m[2].trim(); else p[String(++pos)] = s.trim(); }
  return p;
}
const link = s => { if (!s) return null; const m = s.match(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/); return m ? { link: m[1].trim(), text: (m[2] || m[1]).replace(/\s*\(.*?\)\s*$/, '').trim() } : { link: null, text: s.replace(/<[^>]+>|'''?|\{\{[^}]*\}\}/g, '').trim() }; };
const birthOf = s => { if (!s) return null; const m = s.match(/birth date and age2?\s*\|([^}]*)/i); if (!m) return null; const n = m[1].split('|').map(x => x.trim()).filter(x => /^\d+$/.test(x)).map(Number); return n.length >= 6 ? n.slice(3, 6).join('-') : n.length >= 3 ? n.slice(0, 3).join('-') : null; };
const clean = s => (s || '').replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/<!--[\s\S]*?-->/g, '');

function headings(text) { const out = []; const re = /^(={2,4})\s*(.+?)\s*\1\s*$/gm; let m; while ((m = re.exec(text))) out.push({ at: m.index, level: m[1].length, title: m[2] }); return out; }
function teamName(h) {
  const fb = h.match(/\{\{\s*(?:fb|fbw|fb-rt|flagicon|flag)\s*\|\s*([A-Z]{3})/i); if (fb) return { code: fb[1].toUpperCase(), name: null };
  const l = link(h); return { code: null, name: (l && l.text ? l.text : h).replace(/national (football|soccer) team/i, '').trim() };
}

async function parseTournament(src) {
  const page = await wikitext(src.titles); if (!page) return { ...src, missing: true };
  const text = clean(page.text);
  const H = headings(text).filter(h => !/^(group|groups|notes|references|external|see also|statistics|player representation|by |age|coaches|players|average|notes and)/i.test(h.title.replace(/\[\[|\]\]/g, '')));
  const P = templates(text, /^(nat fs g player|nat fs player|nat fs r player|national football squad player)$/i);
  const teams = new Map();
  for (const t of P) {
    const h = H.filter(x => x.at < t.at).pop(); if (!h) continue;
    const key = h.title; if (!teams.has(key)) {
      const seg = text.slice(h.at, (H.find(x => x.at > h.at) || { at: h.at + 3000 }).at);
      const cm = seg.match(/(?:Head coach|Manager|Coach|Head Coach)\s*:?\s*(?:''')?\s*(?:\{\{[^}]*\}\}\s*)?(\[\[[^\]]+\]\])/i);
      teams.set(key, { heading: key, ...teamName(key), coach: cm ? link(cm[1]) : null, players: [] });
    }
    const p = t.params; const nm = link(p.name), cl = link(p.club);
    teams.get(key).players.push({ no: p.no || null, pos: (p.pos || '').toUpperCase(), link: nm && nm.link, text: nm && nm.text, birth: birthOf(p.age), caps: +p.caps || 0, goals: +p.goals || 0, club: cl && cl.text, clubLink: cl && cl.link, clubnat: p.clubnat || null, captain: /captain|\(c\)/i.test(p.other || p.name || '') });
  }
  return { comp: src.comp, year: src.year, title: page.title, teams: [...teams.values()].filter(t => t.players.length >= 11) };
}

async function parseClub(src) {
  const page = await wikitext(src.titles); if (!page) return { ...src, missing: true };
  const text = clean(page.text);
  const box = templates(text, /^infobox football club season$/i)[0];
  const ib = box ? box.params : {};
  // 名单模板有多种写法：fs player / efs player / extended football squad player / football squad player / fb si player / fb ss(x) player
  const P = templates(text, /^(fs player|fs2 player|football squad player|fs player2|efs player|extended football squad player|fb si player|fb ss player|fb ssx player|fb ss2 player|fb ss3 player)$/i);
  const by = new Map();
  const add = (r, src) => { if (!r.text || /^(goalkeeper|defender|midfielder|forward)/i.test(r.link || '')) return; const k = r.link || r.text; const o = by.get(k); if (!o) { by.set(k, { ...r, src: [src] }); return; } for (const [kk, v] of Object.entries(r)) if (o[kk] == null || o[kk] === '' || (kk === 'apps' && v > o[kk])) o[kk] = v; if (!o.src.includes(src)) o.src.push(src); };
  const num = s => String(s || '').split('+').reduce((a, x) => a + (parseInt(x) || 0), 0);
  for (const t of P) {
    const p = t.params; const nm = link(p.name || p.p); if (!nm || !nm.text) continue;
    let apps = null; const tn = t.name.toLowerCase();
    if (/efs|extended/.test(tn)) { apps = 0; for (let i = 1; i <= 12; i += 2) apps += num(p[String(i)]); }
    else if (/fb ss/.test(tn)) { apps = 0; for (let i = 1; i <= 6; i++) apps += num(p['c' + i + 'a']); if (!apps && p.gs) apps = num(p.gs); }
    add({ no: p.no || p.n || null, nat: (p.nat || p.nb || '').toUpperCase(), pos: (p.pos || '').toUpperCase(), link: nm.link, text: nm.text, other: p.other ? link(p.other).text : null, apps }, tn.split(' ')[0] === 'fb' ? tn : 'squad');
  }
  // 表格写法（例如 1998–99 曼联、2019–20 利物浦）：在“名单 / 统计”章节里找含球员姓名与位置列的表格
  for (const tb of wikitables(text)) for (const r of tb) add(r, 'table');
  const players = [...by.values()];
  const mg = link(ib.manager || ib['head coach'] || ib.coach || '');
  return { key: src.key, year: src.year, season: src.season, title: page.title, manager: mg, league: link(ib.league || '') && link(ib.league || '').text, leagueResult: (ib['league result'] || '').replace(/\{\{[^}]*\}\}|<[^>]+>|'''?/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').trim().slice(0, 60), cups: ['cup1', 'cup2', 'cup3', 'cup4'].map(k => ib[k] ? { cup: link(ib[k]).text, result: (ib[k + ' result'] || '').replace(/\{\{[^}]*\}\}|<[^>]+>|'''?/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').trim().slice(0, 60) } : null).filter(Boolean), players };
}

function wikitables(text) {
  const out = []; const H = headings(text);
  const re = /\{\|[\s\S]*?\n\|\}/g; let m;
  while ((m = re.exec(text))) {
    const h = H.filter(x => x.at < m.index).pop(); if (!h || !/squad|players|statistics|appearances|first team|first-team/i.test(h.title)) continue;
    const rows = m[0].split(/\n\|-[^\n]*/).map(r => r.split(/\n[|!]|\|\||!!/).map(c => c.replace(/^[^|\[\]{}]*?(style|scope|align|rowspan|colspan|class)=[^|]*\|/i, '').trim()));
    let hdr = rows.findIndex(r => r.some(c => /^(name|player)/i.test(c.replace(/'''/g, ''))) && r.some(c => /^pos/i.test(c.replace(/'''/g, ''))));
    if (hdr < 0) continue;
    const POS = /^(?:\[\[[^\]|]*\|)?(GK|DF|MF|FW|DEF|MID|FOR|CB|LB|RB|CM|DM|AM|LW|RW|ST|CF|WB)\]?\]?$/i;
    const bad = x => !x || !x.link || /^(file|image|category):|goalkeeper|defender|midfielder|forward|association football|flag of/i.test(x.link) || /px\|/.test(x.link);
    const list = [];
    for (const r of rows.slice(hdr + 1)) {
      if (r.length < 3) continue;
      const ni = r.findIndex(c => !bad(link(c)) && /\[\[/.test(c)); if (ni < 0) continue;
      const nm = link(r[ni]);
      const pc = r.find(c => POS.test(c.replace(/'''?/g, '').trim()));
      const posRaw = pc ? pc.replace(/'''?/g, '').trim().match(POS)[1].toUpperCase() : '';
      const after = r.slice(ni + 1).map(c => c.replace(/\{\{[^}]*\}\}|'''?/g, '').trim()).find(c => /^\d+(\s*\(\d+\))?$/.test(c));
      const apps = after ? (parseInt(after) || 0) + (+((after.match(/\((\d+)\)/) || [0, 0])[1])) : null;
      const noc = r.slice(0, ni).map(c => c.trim()).find(c => /^\d{1,2}$/.test(c));
      list.push({ no: noc || null, nat: '', pos: posRaw, link: nm.link, text: nm.text, birth: birthOf(r.join(' ')), apps });
    }
    if (list.length >= 12) out.push(list);
  }
  return out;
}

// ---------- Wikidata ----------
async function resolvePeople(titles) {
  const people = {}; const list = [...new Set(titles.filter(Boolean))];
  const t2q = {};
  for (let i = 0; i < list.length; i += 50) {
    const j = await api('en.wikipedia.org', { action: 'query', prop: 'pageprops', ppprop: 'wikibase_item', redirects: '1', titles: list.slice(i, i + 50).join('|') });
    const norm = {}; for (const n of (j.query.normalized || []).concat(j.query.redirects || [])) norm[n.to] = (norm[n.to] || []).concat(norm[n.from] || [n.from]);
    for (const pg of j.query.pages || []) { const q = pg.pageprops && pg.pageprops.wikibase_item; if (!q) continue; for (const t of [pg.title].concat(norm[pg.title] || [])) t2q[t] = q; for (const t of norm[pg.title] || []) for (const t0 of norm[t] || []) t2q[t0] = q; }
    await sleep(120);
  }
  const qs = [...new Set(Object.values(t2q))]; const ent = {};
  for (let i = 0; i < qs.length; i += 50) {
    const j = await api('www.wikidata.org', { action: 'wbgetentities', ids: qs.slice(i, i + 50).join('|'), props: 'claims|labels|sitelinks', languages: 'en|zh|zh-hans|zh-cn' });
    for (const [q, e] of Object.entries(j.entities || {})) {
      const c = e.claims || {}; const v = p => c[p] && c[p][0] && c[p][0].mainsnak.datavalue ? c[p][0].mainsnak.datavalue.value : null;
      const b = v('P569'); const L = e.labels || {};
      ent[q] = { qid: q, en: L.en && L.en.value, zh: (L['zh-cn'] || L['zh-hans'] || L.zh || {}).value || null, birth: b ? b.time.slice(1, 11) : null, img: v('P18'), pos: (c.P413 || []).map(x => x.mainsnak.datavalue && x.mainsnak.datavalue.value.id).filter(Boolean).slice(0, 3), height: v('P2048') ? Math.round(+v('P2048').amount * (v('P2048').unit.endsWith('Q11573') ? 100 : 1)) : null, foot: v('P552') ? v('P552').id : null, sl: Object.keys(e.sitelinks || {}).filter(k => k.endsWith('wiki') && !/commons|species|wikidata/.test(k)).length, nat: (c.P1532 || c.P27 || []).map(x => x.mainsnak.datavalue && x.mainsnak.datavalue.value.id).filter(Boolean)[0] || null };
    }
    await sleep(120);
  }
  for (const [t, q] of Object.entries(t2q)) people[t] = ent[q] || { qid: q };
  return people;
}

const OUT = 'data/history';
fs.mkdirSync(OUT, { recursive: true });
const only = process.env.ONLY || '';
const tours = [], clubs = [], log = [];
if (!only || only.includes('t')) for (const s of TOURNAMENTS) { const r = await parseTournament(s); tours.push(r); log.push(`T ${s.comp} ${s.year} ${r.missing ? 'MISSING' : r.teams.length + ' teams ' + r.teams.reduce((a, t) => a + t.players.length, 0) + ' players'}`); console.log(log.at(-1)); }
if (!only || only.includes('c')) for (const s of CLUBS) { const r = await parseClub(s); clubs.push(r); log.push(`C ${s.key} ${s.season} ${r.missing ? 'MISSING' : r.players.length + ' players · ' + (r.manager ? r.manager.text : '?') + ' · ' + r.leagueResult}`); console.log(log.at(-1)); }
const titles = [];
for (const t of tours) for (const tm of t.teams || []) { for (const p of tm.players) titles.push(p.link); if (tm.coach) titles.push(tm.coach.link); }
for (const c of clubs) { for (const p of c.players || []) titles.push(p.link); if (c.manager) titles.push(c.manager.link); }
const people = await resolvePeople(titles);
log.push(`people ${Object.keys(people).length}`);
fs.writeFileSync(`${OUT}/raw.json.gz`, zlib.gzipSync(JSON.stringify({ fetched: new Date().toISOString(), tours, clubs, people })));
fs.writeFileSync(`${OUT}/fetch_log.txt`, log.join('\n') + '\n');
console.log('done', log.at(-1));
