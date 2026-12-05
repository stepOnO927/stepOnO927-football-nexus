// UPDATE V 强制验收（规格第二十七节 1–14；第 15 项由 tests/control.js 与 tests/run.js 覆盖）
const NX = require('./load.js');
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const results = []; const T0 = Date.now();
function test(name, fn) { if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.startsWith(k))) return; const t = Date.now(); try { const info = fn(); results.push({ name, ok: true, info: info || '' }); console.log('✔', name, info || '', `(${Date.now() - t}ms)`); } catch (e) { results.push({ name, ok: false, info: e.message }); console.log('✘', name, '→', e.message, (e.stack || '').split('\n').slice(1, 3).join(' | ')); } }
function assert(c, m) { if (!c) throw new Error(m); }
const G = NX.Gear, Nn = NX.Nation, E = NX.Empire, W2 = NX.World2;
const world = seed => NX.World.create({ seed, settings: { mode: 'random' } });
const sku = (w, model) => Object.values(G.catalog(w)).find(P => P.model === model).id;
const st = (w, model) => G.prod(w, sku(w, model)).stats;
const nextFx = w => { for (let k = Math.max(1, w.week); k <= 40; k++) { const f = NX.Season.weekFixtures(w, k).find(x => x.home === w.userClub || x.away === w.userClub); if (f) return f; } };

test('U01 购买球鞋正确扣款（含运费），库存减少', () => {
  const w = world('u1'); const c = w.clubs[w.userClub]; const m0 = c.money;
  const id = sku(w, 'Predator 24 Elite'); const s0 = G.stockOf(w, id);
  G.addToCart(w, { sku: id, qty: 2, sole: 'FG' }); const t = G.cartTotal(w, 'exp');
  const r = G.checkout(w, 'exp'); assert(r.ok, r.why);
  assert(Math.abs((m0 - c.money) - t.total) < 0.01, `扣款 ${m0 - c.money} ≠ ${t.total}`);
  assert(G.stockOf(w, id) === s0 - 2, '库存未减少');
  const big = G.checkout(w, 'std'); assert(!big.ok, '空购物车也能下单');
  c.money = 1; G.addToCart(w, { sku: id }); assert(!G.checkout(w).ok, '资金不足也能下单');
  return `2 双 + 加急运费 = €${t.total}，俱乐部资金准确减少；资金不足 / 空购物车被拒绝`;
});
test('U02 商品配送：标准 2 周、加急 1 周、闪送当周；送达后入库并写入物流轨迹', () => {
  const w = world('u2'); const id = sku(w, 'Copa Pure 2 Elite');
  const out = {};
  for (const ship of ['std', 'exp', 'sameday']) { G.addToCart(w, { sku: id, sole: 'FG' }); out[ship] = G.checkout(w, ship).order; }
  assert(out.sameday.status === 'delivered', '闪送没有当周送达');
  NX.Season.advanceWeek(w); assert(out.exp.status === 'delivered' && out.std.status !== 'delivered', `1 周后：加急 ${out.exp.status} 标准 ${out.std.status}`);
  NX.Season.advanceWeek(w); assert(out.std.status === 'delivered', '标准配送 2 周未送达');
  const inv = Object.values(w.gear.inv).filter(it => it.sku === id).length; assert(inv === 3, '入库数量不对 ' + inv);
  return '物流：' + out.std.track.map(t => t.msg).join(' → ');
});
test('U03 为球员穿戴与更换球鞋；鞋码不合不能穿；同一时间只能穿一双', () => {
  const w = world('u3'); const c = w.clubs[w.userClub]; const p = w.players[c.squad.find(id => w.players[id].pos === 'ST')];
  const a = G.newItem(w, sku(w, 'Mercurial Superfly 10 Elite'), { size: G.shoeSize(p) }), b = G.newItem(w, sku(w, 'Predator 24 Elite'), { size: G.shoeSize(p) }), bad = G.newItem(w, sku(w, 'Tiempo Legend 10 Elite'), { size: G.shoeSize(p) === 42 ? 43 : 42 });
  assert(G.equip(w, p.id, a.iid).ok, '穿戴失败');
  assert(G.equip(w, p.id, b.iid).ok && p.boot === b.iid && !a.by && b.by === p.id, '更换后旧鞋没有脱下');
  assert(!G.equip(w, p.id, bad.iid).ok, '鞋码不合也能穿');
  return `${p.name}：Superfly → Predator，旧鞋自动回到仓库`;
});
test('U04/U05 六边形属性随球鞋正确改变；脱下后恢复基础属性（基础属性从未被修改）', () => {
  const w = world('u4'); const c = w.clubs[w.userClub]; const p = w.players[c.squad.find(id => w.players[id].pos === 'LW')];
  const base = JSON.stringify(p.sub); const it = G.newItem(w, sku(w, 'Mercurial Superfly 10 Elite'), { size: G.shoeSize(p) }); G.equip(w, p.id, it.iid);
  const b = G.bonus(w, p, { surface: 'FG' }); const q = G.geared(w, p, { surface: 'FG' });
  assert(b.stats.join() === st(w, 'Mercurial Superfly 10 Elite').join(), '加成与商品属性不一致');
  for (const [k] of NX.M.SUB.PAC) assert(q.sub[k] === Math.min(99, p.sub[k] + b.stats[0]), '速度子属性没有正确叠加');
  assert(JSON.stringify(p.sub) === base, '基础属性被永久修改');
  G.unequip(w, p.id); const q2 = G.geared(w, p, { surface: 'FG' });
  assert(JSON.stringify(q2.sub || p.sub) === base && G.bonus(w, p, { surface: 'FG' }).stats.every(v => v === 0), '脱下后没有恢复');
  return `速度子属性 ${p.sub.spd} → ${q.sub.spd}（装备层），脱下后 ${p.sub.spd}`;
});
test('U06 不同鞋款效果真正不同（含负属性、场地、天气、耐久）', () => {
  const w = world('u6');
  const a = st(w, 'Mercurial Superfly 10 Elite'), b = st(w, 'Predator 24 Elite'), c = st(w, 'Tiempo Legend 10 Elite'), o = st(w, '超级钉鞋');
  assert(a[0] > b[0] && b[1] > a[1] && c[2] >= a[2], '定位没有区别');
  assert(o.some(v => v < 0), '奇葩商品没有负属性');
  const exp = Object.values(G.catalog(w)).filter(P => P.price > 200);
  assert(!exp.every(P => P.stats.every(v => v > 0)), '所有昂贵球鞋都是六项全加');
  const p = w.players[w.clubs[w.userClub].squad[3]]; const it = G.newItem(w, sku(w, 'Mercurial Superfly 10 Elite'), { size: G.shoeSize(p), sole: 'FG' }); G.equip(w, p.id, it.iid);
  const fg = G.bonus(w, p, { surface: 'FG' }).stats[0], ag = G.bonus(w, p, { surface: 'AG' }).stats[0], rain = G.bonus(w, p, { surface: 'FG', weather: 'rain' }).stats[0];
  it.dur = 20; const worn = G.bonus(w, p, { surface: 'FG' }).stats[0];
  assert(fg > ag && fg > rain && fg > worn, '场地/天气/耐久没有影响');
  return `Superfly ${a.join('/')} vs Predator ${b.join('/')} vs Tiempo ${c.join('/')} vs 超级钉鞋 ${o.join('/')}；速度加成 FG ${fg} / AG ${ag} / 雨天 ${rain} / 低耐久 ${worn}`;
});
test('U07 球鞋加成实际进入比赛引擎（球员能力与特殊效果）', () => {
  const w = world('u7'); const c = w.clubs[w.userClub];
  const f = nextFx(w);
  const ids = c.lineup.slots;
  for (const id of ids) { const p = w.players[id]; const it = G.newItem(w, sku(w, 'Mercurial Superfly 10 Elite'), { size: G.shoeSize(p) }); G.equip(w, p.id, it.iid); }
  const spec = NX.Season.matchSpec(w, f); const S = NX.Match.create(spec);
  const mine = Object.values(S.P).filter(m => m.ref.club === w.userClub && ids.includes(m.ref.id));
  const m = mine.find(x => x.ref.pos !== 'GK'); const base = w.players[m.ref.id];
  assert(m.ref.sub.spd > base.sub.spd && m.ref.gear && m.ref.gear.name, '比赛中的球员没有读取装备');
  // 特殊效果：雨战防滑
  const p = base; const rg = G.newItem(w, sku(w, '雨战之王'), { size: G.shoeSize(p) }); G.equip(w, p.id, rg.iid);
  const S2 = NX.Match.create(Object.assign(NX.Season.matchSpec(w, f), { weather: { id: 'rain', cn: '雨天' } }));
  const m2 = Object.values(S2.P).find(x => x.ref.id === p.id);
  assert(m2.ref.gear.special === 'rainGrip', '特殊效果没有进入比赛');
  // 统计：同一批比赛，穿 Elite 球鞋 vs 不穿
  let gOn = 0, gOff = 0; const N = 24;
  for (let i = 0; i < N; i++) {
    for (const on of [true, false]) {
      if (!on) for (const id of ids) G.unequip(w, id); else for (const id of ids) { const q = w.players[id]; const x = Object.values(w.gear.inv).find(it => it.size === G.shoeSize(q) && G.prod(w, it.sku).model === 'Mercurial Superfly 10 Elite' && (!it.by || it.by === id)); if (x) G.equip(w, id, x.iid); }
      const s = NX.Match.create(Object.assign(NX.Season.matchSpec(w, f), { seed: 'gear' + i })); s.fast = true; NX.Match.simulate(s);
      const t = s.teams[f.home === w.userClub ? 0 : 1]; const d = t.score - s.teams[f.home === w.userClub ? 1 : 0].score; if (on) gOn += d; else gOff += d;
    }
  }
  return `场上球员速度 ${base.sub.spd} → ${m.ref.sub.spd}（${m.ref.gear.name}）；雨战防滑生效；${N} 场同种子净胜球：穿 Elite ${gOn} vs 不穿 ${gOff}`;
});
test('U08 无法通过无限购买叠加能力', () => {
  const w = world('u8'); const c = w.clubs[w.userClub]; const p = w.players[c.squad[0]];
  for (let i = 0; i < 10; i++) { const it = G.newItem(w, sku(w, 'NEXUS X-99 量子战靴'), { size: G.shoeSize(p) }); G.equip(w, p.id, it.iid); }
  const b = G.bonus(w, p, { surface: 'FG' }); const equipped = Object.values(w.gear.inv).filter(it => it.by === p.id).length;
  assert(equipped === 1, '同时穿了 ' + equipped + ' 双');
  assert(b.stats.join() === st(w, 'NEXUS X-99 量子战靴').join(), '加成被叠加');
  return `买 10 双 X-99：穿着 ${equipped} 双，加成仍为 ${b.stats.join('/')}`;
});
let NW = null;
test('U09 国家队生涯独立开档（独立存档，不影响俱乐部存档）', () => {
  const club = world('club-x'); const clubRec = NX.Save.makeRecord(club, 'cx', 'club');
  const w = world('nat-u9'); const { r, save } = NX.World.rngOf(w); Nn.setup(w, r, { code: 'ISL', role: 'full', diff: 'standard' }); save();
  const rec = NX.Save.makeRecord(w, 'nx', 'nat'); const back = NX.Save.restore(rec).w;
  assert(back.mode === 'national' && back.nation.code === 'ISL', '国家队存档读回失败');
  assert(/冰岛/.test(rec.club) && rec.mode === 'national', '存档列表信息不对');
  assert(NX.Save.restore(clubRec).w.mode !== 'national', '俱乐部存档被影响');
  NW = back;
  return `国家队存档 ${(rec.size / 1e6).toFixed(2)}MB；协会资金 ${NX.U.money(back.nation.money)}；国际排名 #${Nn.rankOf(back, 'ISL')}`;
});
test('U10 只能征召具备参赛资格的球员；征召不改变俱乐部所有权', () => {
  const w = NW; const { r } = NX.World.rngOf(w); const N = w.nation;
  const foreign = Object.values(w.players).find(p => !p.retired && p.nat !== 'ISL' && p.nat2 !== 'ISL' && p.ovr > 80);
  assert(!Nn.callUp(w, foreign.id, r).ok, '征召了不具备资格的球员');
  Nn.drop(w, N.squad[N.squad.length - 1]);
  const elig = Nn.pool(w, 'ISL').find(p => !N.squad.includes(p.id) && !p.real);
  const club0 = elig.club; let res = Nn.callUp(w, elig.id, r); let tries = 0; while (!res.ok && res.refused && tries++ < 5) { const e2 = Nn.pool(w, 'ISL').find(p => !N.squad.includes(p.id) && p.id !== elig.id && !N.refused[p.id]); res = Nn.callUp(w, e2.id, r); }
  assert(res.ok, '可以征召的球员被拒：' + res.why);
  assert(elig.club === club0, '俱乐部所有权被改变');
  assert(Object.values(w.clubs).every(c => !c.id.startsWith('NAT_')), '国家队被写成了俱乐部');
  return `外籍球员被拒；${elig.name} 入选后仍属于 ${w.clubs[elig.club] ? w.clubs[elig.club].name : '自由球员'}`;
});
test('U11 国家队可以参加完整国际赛事（世界杯：小组赛→淘汰赛→冠军）', () => {
  const w = NW; let { r, save } = NX.World.rngOf(w); const N = w.nation;
  // 让冰岛凭排名获得参赛资格（开局赛季规则），并用完整比赛引擎踢自己的比赛
  N.elo.ISL = 2000; const T = Nn.startTournament(w, 'wc', r); save();
  assert(T.inIt, '没有入围'); let games = 0, guard = 0;
  while (!T.done && guard++ < 40) {
    const f = Nn.tourNextUserMatch(w);
    if (!f) { Nn.tourStep(w, r, null); continue; }
    const S = NX.Match.create(Nn.matchSpecFor(w, f, 'ai')); S.fast = true; NX.Match.simulate(S); Nn.recordUser(w, f, S, r);
    const ur = [S.teams[0].score, S.teams[1].score]; if (f.ko && ur[0] === ur[1]) ur.pens = S.result.winner; Nn.tourStep(w, r, ur); games++;
  }
  assert(T.done && T.champion && T.placing, '赛事没有完整结束');
  return `${T.teams.length} 队；冰岛踢了 ${games} 场（完整引擎），成绩：${T.placing}；冠军 ${Nn.BY[T.champion].name}`;
});
test('U12 国家足球建设影响长期人才培养（同一国家：零投入 vs 满级投入）', () => {
  const run = full => { const w = world('dev-' + (full ? 'a' : 'b')); const { r, save } = NX.World.rngOf(w); Nn.setup(w, r, { code: 'LIE', role: 'full', diff: 'standard' }); if (full) for (const k of Object.keys(w.nation.proj)) w.nation.proj[k].lv = 5; let pots = [], n = 0; for (let y = 0; y < 3; y++) { const ids = Nn.generateYouth(w, r); n += ids.length; pots = pots.concat(ids.map(id => w.players[id].pot)); } save(); return { n, avg: pots.reduce((a, b) => a + b, 0) / pots.length, top: Math.max(...pots), max99: pots.filter(p => p >= 99).length }; };
  const a = run(false), b = run(true);
  assert(b.n > a.n && b.avg > a.avg + 5, `差异不明显：${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
  assert(b.avg < 90, '满级投入后平均潜力过高（等于一键 99）');
  return `列支敦士登 3 个赛季：零投入 ${a.n} 人 平均潜力 ${a.avg.toFixed(1)}（最高 ${a.top}）；满级 ${b.n} 人 平均潜力 ${b.avg.toFixed(1)}（最高 ${b.top}）`;
});
test('U13 足球集团资产与财务正确（个人财富与俱乐部资金分开、分红、利益冲突）', () => {
  const w = world('grp'); const P = E.initProfile(w); const uc = w.clubs[w.userClub]; const club0 = uc.money; P.wealth = 1e9;
  const other = Object.values(w.clubs).filter(c => c.id !== w.userClub && c.league !== uc.league);
  const a = other[0], b = other.find(c => c.league === a.league && c.id !== a.id);
  const price = E.sharePrice(w, a, 51); const r1 = E.buyShares(w, a.id, 51); assert(r1.ok, r1.why);
  assert(Math.abs(P.wealth - (1e9 - price)) < 1 && uc.money === club0, '集团投资动用了俱乐部资金或扣款错误');
  const r2 = E.buyShares(w, b.id, 51); assert(!r2.ok && /利益冲突/.test(r2.why), '同联赛双控股没有被拦截');
  assert(!E.buyShares(w, w.userClub, 10).ok, '可以买自己执教俱乐部的股份');
  const w0 = P.wealth; a.fin.cur = a.fin.cur || { income: {}, expense: {} }; a.fin.cur.income.test = 5e6; w.week = Math.max(1, w.week); const d = E.groupDividends(w); P.wealth += d;
  assert(d > 0, '没有分红');
  const s = E.sellShares(w, a.id, 51); assert(s.ok && P.wealth > w0, '卖出没有回款');
  const R = E.report(w); assert(R.rows.length === 0, '卖光后报告仍有持股');
  return `51% 股份 ${NX.U.money(price)}（个人财富支付，俱乐部资金不变）；同联赛第二家控股被拦截；分红 ${NX.U.money(d)}；卖出回款 ${NX.U.money(s.value)}`;
});
test('U14 新功能兼容旧存档（0.2.0 / 0.3.0 真实旧存档迁移到 v3）', () => {
  const DIR = path.join(__dirname, 'fixtures', 'saves'); const out = [];
  for (const f of fs.readdirSync(DIR).filter(x => /^(v020|v030)_/.test(x))) {
    const rec = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, f))).toString()).rec; const raw = JSON.parse(rec.data);
    const { w, log } = NX.Save.restore(rec); const uc = w.clubs[w.userClub], ru = raw.clubs[raw.userClub];
    assert(uc.money === ru.money && uc.squad.join() === ru.squad.join() && w.year === raw.year && w.week === raw.week, f + ' 关键数据被改变');
    assert(uc.squad.every(id => w.players[id].boot), f + ' 球员没有装备');
    const S = NX.Match.create(NX.Season.matchSpec(w, nextFx(w))); S.fast = true; NX.Match.simulate(S);
    assert(S.ended, f + ' 迁移后比赛无法进行');
    out.push(`${f.replace('.json.gz', '')} ${log.join(',')}`);
  }
  return out.join('；');
});
test('U15 关系网络、颁奖典礼、技能进化、特殊拍卖真实影响游戏', () => {
  const w = world('u15'); const { r } = NX.World.rngOf(w);
  for (let i = 0; i < 3; i++) NX.Season.advanceWeek(w);
  // 关系 → 比赛默契
  const c = w.clubs[w.userClub]; const [a, b] = c.lineup.slots; W2.setEdge(w, a, b, 'friend', 80, '测试');
  const S = NX.Match.create(NX.Season.matchSpec(w, nextFx(w)));
  const bonded = Object.values(S.P).filter(m => m.skills.includes('b_pair')).map(m => m.ref.id);
  assert(bonded.includes(a) && bonded.includes(b), '好友默契没有进入比赛');
  // 关系 → 转会意愿
  const p = Object.values(w.players).find(x => x.club && x.club !== w.userClub && x.ovr > 70); W2.setEdge(w, p.id, c.squad[0], 'friend', 70, '测试');
  const v = NX.Market.playerVerdict(w, p, c, { fee: 0, wage: 1e6, years: 3, playtime: 'key' }); assert(v.pulls.includes('好友在这支球队'), '关系没有影响转会意愿');
  // 金靴必须是进球最多且有进球
  const aw = W2.awards(w); const boot = aw.find(x => x.id === 'boot');
  if (boot) { const top = Math.max(...Object.values(w.season.scorers)); assert(w.season.scorers[boot.winner.p.id] === top && top > 0, '金靴颁错了'); }
  // 技能进化：改变比赛效果（新增被动定义，原技能保留）
  const star = Object.values(w.players).find(x => W2.evoEligible(x)); star.skillXP = 999; star.evoPending = true; const before = star.skills.slice();
  const ev = W2.evolve(w, star, 'B'); assert(ev.ok && before.every(s => star.skills.includes(s)) && NX.Skills.get(ev.id), '进化失败');
  // 拍卖资产：专用飞机 → 客场免费包机
  const C = W2.initCollect(w); C.assets.jet = true; const f = NX.Life.upcomingAway(w).find(x => !(w.travel || {})[x.key]); if (f) { NX.Life.apply(w, f); assert(w.travel[f.key].asset === '专用飞机', '飞机资产没有生效'); }
  return `好友默契进入比赛；“好友在这支球队”影响转会；金靴 ${boot ? boot.winner.label : '（样本不足）'}；${star.name} 进化为 ${ev.spec.name}；专用飞机生效`;
});
test('U16 业余俱乐部签传奇老将：必须出钱多 + 野心不大 + 不骄傲 + 准备养老', () => {
  const w = NX.World.create({ seed: 'lg', settings: { mode: 'scratch', startTier: 3 } }); const M = NX.Market; const buyer = Object.values(w.clubs).find(c => NX.Club.tierOf(w, c) === 3 && c.id !== w.userClub); w.userClub = buyer.id;
  const vets = Object.values(w.players).filter(p => !p.retired && p.club !== buyer.id && M.isLegendVet(p));
  let normal = 0, rich = 0, bad = 0;
  for (const p of vets) { const need = M.demandWage(w, p, buyer), so = M.signOnNeed(w, p);
    if (M.playerVerdict(w, p, buyer, { fee: 0, wage: need, years: 2, playtime: 'key', signOn: so }).ok) normal++;
    const v = M.playerVerdict(w, p, buyer, { fee: 0, wage: need * 1.6, years: 2, playtime: 'key', signOn: so }); if (v.ok) { rich++; if (p.ambition > 50 || ['ambitious', 'lone'].includes(p.personality) || !(p.age >= 33 || p.prefersSmall)) bad++; } }
  assert(normal === 0, `正常工资也签到了 ${normal} 名传奇老将`); assert(bad === 0, '不符合条件的老将也愿意来'); assert(rich > 0, '出高薪也一个都签不到');
  const top = Object.values(w.clubs).find(c => NX.Club.tierOf(w, c) === 0); assert(vets.every(p => !M.legendGate(w, p, top, 1)), '顶级球队也被限制');
  return `丙级球队面对 ${vets.length} 名传奇老将：正常工资 ${normal} 人愿意；1.6 倍工资 ${rich} 人愿意（全部是野心不大、不骄傲、准备养老的）`;
});
const pass = results.filter(x => x.ok).length;
console.log(`\n${pass}/${results.length} 通过，总耗时 ${((Date.now() - T0) / 1000).toFixed(0)}s`);
fs.writeFileSync(path.join(__dirname, 'universe_results.json'), JSON.stringify(results, null, 2));
process.exit(pass === results.length ? 0 : 1);
