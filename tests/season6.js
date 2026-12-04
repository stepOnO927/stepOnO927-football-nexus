// 0.6.0 验收：真实联赛结构、升降级、国内杯赛、欧冠联赛、犯规频率、薪资底线与抢人、断球、定位球主罚
const { NX, mk } = require('./fixtures.js');
let pass = 0, fail = 0; const t0 = Date.now();
function test(name, fn) { const t = Date.now(); try { const info = fn(); pass++; console.log(`✔ ${name} ${info || ''} (${Date.now() - t}ms)`); } catch (e) { fail++; console.log(`✘ ${name} → ${e.message}`); } }
function assert(c, m) { if (!c) throw new Error(m); }
const Mt = NX.Match, I = Mt._i;

let W;
test('S01 新世界：五国两级联赛 + 国际联赛，顶级联赛由真实俱乐部组成，俱乐部不重复', () => {
  const w = W = NX.World.create({ seed: 's6', settings: { mode: 'real', realClub: 'MUN' } });
  assert(w.structure === 2, '没有使用新联赛结构');
  for (const C of NX.LeagueDef.COUNTRIES) { const L1 = w.leagues.find(l => l.id === C.code + '1'), L2 = w.leagues.find(l => l.id === C.code + '2'); assert(L1 && L2 && L1.clubs.length === 14 && L2.clubs.length === 14, C.code + ' 联赛缺失'); }
  const intl = w.leagues.find(l => l.id === 'INT1'); assert(intl && intl.clubs.length === 14, '国际联赛缺失');
  const real = w.leagues.filter(l => l.tier === 0).flatMap(l => l.clubs).filter(id => w.clubs[id].real).length;
  const keys = Object.values(w.clubs).map(c => c.realKey).filter(Boolean); assert(new Set(keys).size === keys.length, '同一真实俱乐部出现两次');
  const persons = {}; for (const p of Object.values(w.players)) if (p.real && !p.retired) { assert(!persons[p.person], '同一真实球员出现两个版本：' + p.person); persons[p.person] = 1; }
  assert(real >= 55, '顶级联赛真实俱乐部太少：' + real);
  assert(w.clubs[w.userClub].league === 'ENG1', '曼联不在英超');
  return `${w.leagues.length} 个联赛、${Object.keys(w.clubs).length} 家俱乐部，顶级联赛真实俱乐部 ${real} 家`;
});
test('S02 完整赛季：国内杯赛与欧冠都决出冠军，升降级只在本国进行，下赛季欧冠按排名产生', () => {
  const w = W; const leagueOf = {}; for (const L of w.leagues) for (const id of L.clubs) leagueOf[id] = L;
  for (let k = 0; k < 40; k++) { const r = NX.Season.advanceWeek(w); if (r.ended) break; }
  const s = w.history.seasons[w.history.seasons.length - 1];
  assert(Object.values(s.cups).every(Boolean) && Object.keys(s.cups).length === 5, '有杯赛没有冠军');
  assert(s.cl && w.clubs[s.cl], '欧冠没有冠军');
  assert(s.promoted.length === 10 && s.relegated.length === 10, `升降级数量不对：${s.promoted.length}/${s.relegated.length}`);
  for (const id of s.promoted.concat(s.relegated)) { const before = leagueOf[id], now = w.leagues.find(l => l.id === w.clubs[id].league); assert(before.country === now.country && Math.abs(before.tier - now.tier) === 1, '跨国升降级'); }
  for (const L of w.leagues) assert(L.clubs.length === 14, L.id + ' 球队数量变了');
  const cl = w.season.cl; assert(cl && cl.teams.length === 16, '下赛季欧冠没有产生');
  const eng = s.tables.ENG1.slice(0, 3).map(r => r.id); assert(eng.every(id => cl.teams.includes(id)), '英超前三没有获得欧冠资格');
  return `欧冠冠军 ${w.clubs[s.cl].name}；杯赛冠军 ${Object.values(s.cups).map(id => w.clubs[id].short).join('/')}；升 ${s.promoted.length} 降 ${s.relegated.length}`;
});
test('S03 旧结构世界（经典金字塔）同样有欧冠联赛，国内杯赛沿用 NEXUS 杯', () => {
  const w = NX.World.create({ seed: 's6old', settings: { mode: 'real', realClub: 'BAR', structure: 1 } });
  assert(w.structure === 1 && w.leagues.length === 4 && w.season.cup && w.season.cl && w.season.cl.teams.length === 16, '旧结构赛事不完整');
  return '4 级联赛 + NEXUS 杯 + 欧冠 16 队';
});
test('S04 自动模拟中的犯规频率下调（场均 1.5–3.5 次，0.5.0 约 3.5 次）', () => {
  let f = 0; const N = 30;
  for (let i = 0; i < N; i++) { const S = Mt.create({ home: mk(78), away: mk(76), seed: 'f6' + i }); S.fast = true; Mt.simulate(S); f += S.refStats.fouls; }
  const avg = f / N; assert(avg >= 1.5 && avg <= 3.5, '场均犯规 ' + avg.toFixed(1)); return `场均犯规 ${avg.toFixed(1)}`;
});
test('S05 高能力球员有薪资底线；自由身高能力球员会被其他俱乐部抢走', () => {
  const w = NX.World.create({ seed: 's6m', settings: { mode: 'real', realClub: 'BAR' } }); const c = w.clubs[w.userClub];
  const top = Object.values(w.players).filter(p => !p.retired && p.ovr >= 90);
  for (const p of top) { const need = NX.Market.demandWage(w, p, c); const floor = 20000 * Math.pow(1.12, p.ovr - 80) * (p.age >= 37 ? 0.6 : p.age >= 34 ? 0.75 : 1); assert(need >= floor * 0.99, `${p.name}（${p.ovr}）只要 ${need}`); }
  const free0 = new Set(w.freeAgents.filter(id => w.players[id].ovr >= 85));
  for (let i = 0; i < 6; i++) NX.Season.advanceWeek(w);
  const gone = [...free0].filter(id => w.players[id].club && w.players[id].club !== w.userClub).length;
  assert(gone >= 2, '其他俱乐部没有抢自由身高能力球员'); assert(gone < free0.size, '所有好球员都被抢光了');
  return `${top.length} 名 90+ 球员全部达到底线；6 周内 ${gone}/${free0.size} 名 85+ 自由球员被其他俱乐部签走`;
});
test('S06 断球指令：预览显示对手传给该接球人的成功率明显下降', () => {
  const S = Mt.create({ home: mk(76), away: mk(76), seed: 'bl6' }); S.fast = true; S.phase = 'defense'; S.poss = 0; S.setPiece = null; S.kickoff = null; S.teams[1].dp = 4;
  const c = I.onPitch(S, 0).find(m => m.ref.pos === 'CM'); I.setPos(S, c, 50, 34); I.giveBall(S, c);
  const t = I.onPitch(S, 0).find(m => m.ref.pos === 'ST');
  const d = I.onPitch(S, 1).filter(m => m.ref.pos !== 'GK').sort((a, b) => Math.hypot(a.x - (c.x + t.x) / 2, a.y - (c.y + t.y) / 2) - Math.hypot(b.x - (c.x + t.x) / 2, b.y - (c.y + t.y) / 2))[0];
  const pv = Mt.defPreview(S, { type: 'blockLane', id: d.id, target: t.id }); assert(pv.ok, '断球预览失败：' + pv.warn.join());
  const m = /(\d+)% → (\d+)%/.exec(pv.risk.join(' ')); assert(m && +m[1] - +m[2] >= 20, '封堵效果不明显：' + pv.risk[0]);
  return pv.risk[0];
});
test('S07 定位球：默认最合适的主罚球员，可在踢出前更换', () => {
  const S = Mt.create({ home: mk(78), away: mk(76), seed: 'sp6' }); S.fast = true;
  I.setPiece(S, 0, 'corner', 105, 0.5, null); const tk = S.P[S.setPiece.taker];
  const best = Math.max(...I.onPitch(S, 0).filter(m => m.ref.pos !== 'GK').map(m => I.A(m, 'crs') * 0.7 + I.A(m, 'lpa') * 0.3));
  assert(Math.abs(I.A(tk, 'crs') * 0.7 + I.A(tk, 'lpa') * 0.3 - best) < 0.01 || S.teams[0].ck === tk.id, '角球不是最合适的人主罚');
  const o = I.onPitch(S, 0).find(m => m !== tk && m.ref.pos !== 'GK'); const r = Mt.changeTaker(S, o.id);
  assert(r.ok && S.setPiece.taker === o.id && S.ball.owner === o.id, '更换主罚失败');
  return `${tk.ref.short} 主罚角球 → 换成 ${o.ref.short}`;
});
test('S08 历史球队开局放进真实国家联赛（巴萨 2010-11 / 阿贾克斯进国际联赛），没有重复俱乐部', () => {
  const out = [];
  for (const [k, y] of [['BAR', 2011], ['AJA', 2019]]) {
    const w = NX.World.create({ seed: 'h6' + k, settings: { mode: 'history', histKey: k, startTier: 0 } }); NX.History.apply(w, { club: k, year: y, mode: 'cross' });
    const uc = w.clubs[w.userClub]; assert(uc.realKey === k && uc.historical.year === y, k + ' 历史版本没有生效');
    assert(Object.values(w.clubs).filter(c => c.realKey === k).length === 1, k + ' 出现两次'); out.push(`${uc.name}→${uc.league}`);
  }
  return out.join('；');
});
test('S09 头球：接高空球后可以头球攻门 / 头球摆渡；争顶比头球能力，强的一方赢得多', () => {
  const S = Mt.create({ home: mk(78), away: mk(76), seed: 'hd6' }); S.setPiece = null; S.kickoff = null;
  const c = Mt.carrier(S); const mate = I.onPitch(S, 0).find(p => p !== c && p.ref.pos !== 'GK'); I.setPos(S, mate, c.x + 6, c.y + 3);
  assert(!Mt.preview(S, { type: 'headPass', from: c.id, to: mate.id }).ok, '地面球也能头球摆渡');
  c.fromCross = true; const pv = Mt.preview(S, { type: 'headPass', from: c.id, to: mate.id }); assert(pv.ok && pv.ap === 1, '头球摆渡预览失败');
  assert(Mt.preview(S, { type: 'header', from: c.id }).ok, '头球攻门不可用');
  assert(Mt.act(S, { type: 'headPass', from: c.id, to: mate.id }).ok, '头球摆渡执行失败');
  // 争顶：头球 95 的中卫 vs 头球 40 的前锋
  let win = 0; const N = 400;
  for (let i = 0; i < N; i++) { const T = Mt.create({ home: mk(76), away: mk(76), seed: 'ad' + i }); const att = I.onPitch(T, 0).find(p => p.ref.pos === 'ST'), def = I.onPitch(T, 1).find(p => p.ref.pos === 'CB');
    att.ref.sub.hea = 40; att.ref.sub.str = 50; def.ref.sub.hea = 95; def.ref.sub.str = 90; I.setPos(T, att, 90, 34); I.setPos(T, def, 91, 34.5); const d = I.aerialDuel(T, att, 90, 34); if (d && d.won) win++; }
  assert(win / N < 0.3, '弱头球前锋赢得太多：' + win / N);
  return `头球摆渡成功率预估 ${Math.round(pv.p * 100)}%；弱头球前锋对强头球中卫争顶胜率 ${Math.round(win / N * 100)}%`;
});
console.log(`\n${pass}/${pass + fail} 通过，总耗时 ${Math.round((Date.now() - t0) / 1000)}s`);
process.exit(fail ? 1 : 0);
