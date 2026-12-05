// UPDATE VI 历史内容验收（规格第三十六节）
const NX = require('./load.js');
const fs = require('fs'), path = require('path');
const results = []; const T0 = Date.now();
function test(name, fn) { if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.startsWith(k))) return; const t = Date.now(); try { const info = fn(); results.push({ name, ok: true, info: info || '' }); console.log('✔', name, info || '', `(${Date.now() - t}ms)`); } catch (e) { results.push({ name, ok: false, info: e.message }); console.log('✘', name, '→', e.message, (e.stack || '').split('\n').slice(1, 3).join(' | ')); } }
function assert(c, m) { if (!c) throw new Error(m); }
const HS = NX.History, DB = NX.HistoryDB;
const newWorld = (club, year, mode = 'cross', seed = 'h' + club + year) => { const w = NX.World.create({ seed, settings: { mode: 'scratch', startTier: 0, custom: { name: 'X', region: 'ENG' }, allowMultiEra: mode === 'sandbox' } }); HS.apply(w, { club, year, mode }); return w; };
const play = (w, n = 1) => { let gf = 0, ga = 0, k = 0; for (let wk = 1; wk <= 40 && k < n; wk++) { const f = NX.Season.weekFixtures(w, wk).find(x => x.home === w.userClub || x.away === w.userClub); if (!f) continue; const S = NX.Match.create(Object.assign(NX.Season.matchSpec(w, f), { seed: 'p' + wk })); S.fast = true; NX.Match.simulate(S); const me = f.home === w.userClub ? 0 : 1; gf += S.teams[me].score; ga += S.teams[1 - me].score; k++; } return [gf, ga, k]; };

test('H01 历史球队数量与版本统计', () => {
  const s = HS.stats(); assert(s.clubSeasons >= 300, '历史俱乐部赛季不足 300：' + s.clubSeasons); assert(s.natVersions >= 120, '国家队版本不足'); assert(s.persons >= 4000 && s.playerVersions >= 6000, '球员数量不足');
  const multi = HS.clubs().filter(c => c.seasons.length >= 5).length;
  return `${s.clubs} 家俱乐部 ${s.clubSeasons} 个赛季（${multi} 家 ≥5 个年代）· ${s.nations} 个国家/地区 ${s.natVersions} 个国家队版本 · ${s.persons} 名真实球员 · ${s.playerVersions} 个年代版本`;
});
test('H02 重点俱乐部拥有多个年代，且不同年代阵容确有差异', () => {
  const out = [];
  for (const k of ['BAR', 'RMA', 'MUN', 'ARS', 'CHE', 'LIV', 'MIL', 'INT', 'JUV', 'FCB', 'BVB', 'PSG']) {
    const S = HS.clubs().find(c => c.key === k); assert(S && S.seasons.length >= 5, k + ' 年代版本不足');
    const a = S.seasons[0], b = S.seasons[S.seasons.length - 1]; const A = new Set(a.p.map(x => x[0])), B = b.p.map(x => x[0]); const overlap = B.filter(x => A.has(x)).length / B.length;
    assert(overlap < 0.3, `${k} ${a.s} 与 ${b.s} 阵容重合 ${Math.round(overlap * 100)}%`); out.push(`${k}×${S.seasons.length}`);
  }
  const p1 = HS.preview('BAR', 2006), p2 = HS.preview('BAR', 2011); const ov = p2.xi.filter(e => p1.xi.find(x => x.person === e.person)).length;
  return out.join(' ') + ` · 2005–06 与 2010–11 巴萨首发只重合 ${ov} 人`;
});
test('H03 所有真实球员版本不早于 1995 年，年龄合理，来源齐全', () => {
  let bad = 0, n = 0, ages = [99, 0];
  for (const s of DB.seasons) { assert(s.y >= 1996, '出现 1995 年以前的赛季 ' + s.s); for (const row of s.p) { const P = HS.person(row[0]); const a = HS.ageAt(P, s.y); n++; if (a < 14 || a > 45) bad++; ages[0] = Math.min(ages[0], a); ages[1] = Math.max(ages[1], a); } assert(s.src && /season/.test(s.src), '缺少来源 ' + s.k + s.y); }
  for (const t of DB.tours) assert(t.y >= 1996 && t.src, '赛事来源缺失');
  assert(bad / n < 0.003, `年龄异常 ${bad}/${n}`);
  return `${n} 个俱乐部版本，年龄范围 ${ages[0]}–${ages[1]} 岁，异常 ${bad} 个（出生日期来自 Wikidata）`;
});
test('H04 默认世界中真实球员身份没有非法重复；沙盒模式允许', () => {
  const dup = w => { const m = {}; for (const p of Object.values(w.players)) if (p.real && !p.retired) m[p.person] = (m[p.person] || 0) + 1; return Object.values(m).filter(v => v > 1).length; };
  const out = [];
  for (const [k, y] of [['BAR', 2011], ['MUN', 1999], ['MIL', 2007], ['RMA', 2017]]) { const w = newWorld(k, y); const d = dup(w); assert(d === 0, `${k}${y} 有 ${d} 个重复人物`); out.push(`${k}${y}:0`); }
  const s = newWorld('BAR', 2011, 'sandbox'); return out.join(' ') + ` · 沙盒重复人物 ${dup(s)}`;
});
test('H05 十支不同俱乐部 / 年代可以开局并比赛（历史战术实际运行）', () => {
  const out = [];
  for (const [k, y] of [['BAR', 2011], ['LEI', 2016], ['INT', 2010], ['ARS', 2004], ['B04', 2024], ['LIV', 2005], ['ATM', 2014], ['BVB', 2013], ['POR', 2008], ['AJA', 2019], ['DEP', 2000], ['FCP', 2004]]) {
    if (!HS.season(k, y)) continue; const w = newWorld(k, y); const c = w.clubs[w.userClub]; assert(c.historical && c.historical.key === k, k + ' 未转换');
    const [gf, ga, n] = play(w, 2); assert(n === 2, k + ' 无法比赛'); out.push(`${c.name}${c.historical.season}(${c.style}) ${gf}-${ga}`);
  }
  assert(out.length >= 10, '可用历史版本不足 10 个'); return out.join(' · ');
});
test('H06 历史沉浸模式：其他年代真实球员不会出现', () => {
  const w = newWorld('MUN', 2008, 'immersion'); const off = Object.values(w.players).filter(p => p.real && !p.retired && p.era && p.era !== 2008).length; const hist = Object.values(w.clubs).filter(c => c.historical).map(c => c.name + c.historical.season);
  assert(off === 0, `仍有 ${off} 名其他年代真实球员`); return `同年份历史球队：${hist.join('、')}`;
});
test('H07 历史羁绊在比赛中触发', () => {
  const w = newWorld('LEI', 2016); const c = w.clubs[w.userClub]; const want = ['Jamie Vardy', 'Riyad Mahrez', "N'Golo Kanté"]; const ids = want.map(n => c.squad.find(id => w.players[id].person === n)); assert(ids.every(Boolean), '莱斯特三人不全');
  for (const id of ids) if (!c.lineup.slots.includes(id)) { const out = c.lineup.slots.findIndex(x => !ids.includes(x) && w.players[x].pos !== 'GK' && w.players[x].pos !== 'CB'); c.lineup.slots[out] = id; }
  let f; for (let k = 1; k < 30 && !f; k++) f = NX.Season.weekFixtures(w, k).find(x => x.home === w.userClub || x.away === w.userClub);
  const S = NX.Match.create(NX.Season.matchSpec(w, f)); const B = S.activeBonds[f.home === w.userClub ? 0 : 1]; assert(B.some(b => b.name === '莱斯特城奇迹'), '羁绊未触发：' + JSON.stringify(B));
  const m = Object.values(S.P).find(x => x.ref.person === 'Jamie Vardy'); assert(m.skills.some(s => s.startsWith('b_')), '羁绊技能未进入引擎');
  return `${B.map(b => b.name + '（' + b.members.join('、') + '）').join('；')}`;
});
test('H08 五支国家队历史版本开局并比赛', () => {
  const out = [];
  for (const [code, comp, year] of [['BRA', 'wc', 2002], ['ESP', 'wc', 2010], ['FRA', 'wc', 1998], ['ARG', 'wc', 2022], ['ENG', 'euro', 2021], ['JPN', 'wc', 2018]]) {
    const v = HS.natVersions(code).find(x => x.comp === comp && x.year === year); assert(v, `${code}${year} 版本缺失`);
    const w = NX.World.create({ seed: 'n' + code + year, settings: { mode: 'random' } }); const { r, save } = NX.World.rngOf(w); NX.Nation.setup(w, r, { code, role: 'full', diff: 'standard' }); save();
    const res = HS.applyNational(w, v.ti, v.mi); assert(res.ok && w.nation.squad.length >= 20, code + ' 名单不足');
    assert(w.nation.squad.every(id => NX.Nation.eligible(w, w.players[id], code) !== false), code + ' 有不合资格球员');
    out.push(`${code}${year}: ${w.nation.squad.length} 人，首发 ${w.nation.squad.slice(0, 3).map(id => w.players[id].name).join('、')}`);
  }
  return out.join(' · ');
});
test('H09 历史球队完整参加一个赛季', () => {
  const w = newWorld('ARS', 2004); const y0 = w.year; let guard = 0; while (w.year === y0 && guard++ < 70) NX.Season.advanceWeek(w);
  const c = w.clubs[w.userClub]; const hs = (w.history.seasons || []).slice(-1)[0];
  assert(w.year === y0 + 1, '赛季没有结束'); return `${c.name} 完成 ${y0} 赛季${hs && hs.tables ? '' : ''}，阵容 ${c.squad.length} 人`;
});
test('H10 球员市场在不同预算下都有可签约的优秀球员', () => {
  const w = newWorld('LEI', 2016); const uc = w.clubs[w.userClub]; const out = []; const start = uc.money;
  for (const [budget, min, need] of [[start, 82, 30], [start * 0.4, 78, 10], [start * 0.15, 72, 5]]) { uc.money = budget; const r = NX.Market.query(w, { viable: true, excludeMine: true, minOvr: min, per: 500 }); const pos = new Set(r.items.map(p => NX.M.FAMILY[p.pos])).size; out.push(`€${Math.round(budget / 1e6)}M：${min}+ 可签 ${r.total} 人（覆盖 ${pos} 类位置）`); assert(r.total >= need, `预算 €${Math.round(budget / 1e6)}M 下 ${min}+ 可签球员只有 ${r.total}`); }
  return out.join('；');
});
test('H11 大规模数据库不造成明显卡顿', () => {
  let t = Date.now(); let n = 0; for (const c of HS.clubs()) for (const s of c.seasons) { HS.preview(c.key, s.y); n++; } const tp = Date.now() - t;
  t = Date.now(); newWorld('RMA', 2017); const tw = Date.now() - t; assert(tp / n < 40 && tw < 8000, `预览 ${tp / n}ms/个，开局 ${tw}ms`);
  return `${n} 个历史赛季全部预览 ${tp}ms（${(tp / n).toFixed(1)}ms/个）· 生成历史世界 ${tw}ms · 数据库 ${(fs.statSync(path.join(__dirname, '..', 'src/data/history_db.js')).size / 1e6).toFixed(2)}MB`;
});
test('H12 历史版本评分标注为游戏评分；来源与核实状态记录', () => {
  const e = HS.entryFromSeason(HS.season('BAR', 2011).si, DB.seasons[HS.season('BAR', 2011).si].p[0]); assert(e.source && /维基百科/.test(e.source) && e.verified, '缺少来源');
  return `示例：${e.cn} ${e.year} · ${e.source}`;
});
const pass = results.filter(x => x.ok).length;
console.log(`\n${pass}/${results.length} 通过，总耗时 ${((Date.now() - T0) / 1000).toFixed(0)}s`);
fs.writeFileSync(path.join(__dirname, 'history_results.json'), JSON.stringify(results, null, 2));
process.exit(pass === results.length ? 0 : 1);
