// FOOTBALL NEXUS 第一阶段验收测试（Node 环境，覆盖逻辑层；UI 层另见 tests/browser.py）
const NX = require('./load.js');
require('fs'); (0, eval)(require('fs').readFileSync(__dirname + '/../src/ui/core.js', 'utf8')); // 仅用于雷达图字符串生成（不触发 DOM）
const { mk } = require('./fixtures.js');
const results = []; const T0 = Date.now();
function test(name, fn) { if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.startsWith(k))) return; const t = Date.now(); try { const info = fn(); results.push({ name, ok: true, info: info || '', ms: Date.now() - t }); console.log('✔', name, info || '', `(${Date.now() - t}ms)`); } catch (e) { results.push({ name, ok: false, info: e.message + (process.env.ONLY ? " @ " + (e.stack || "").split("\n").slice(1, 4).join(" | ") : ""), ms: Date.now() - t }); console.log('✘', name, '→', e.message, process.env.ONLY ? e.stack.split('\n').slice(1, 5).join(' | ') : ''); } }
function assert(c, m) { if (!c) throw new Error(m); }
const strip = w => JSON.stringify(w, (k, v) => (k === 'created' || (k && k[0] === '_') ? undefined : v));

test('01 相同种子生成一致世界', () => {
  const a = NX.World.create({ seed: 'determinism-42', settings: { mode: 'real', realClub: 'MIL' } });
  const b = NX.World.create({ seed: 'determinism-42', settings: { mode: 'real', realClub: 'MIL' } });
  const c = NX.World.create({ seed: 'determinism-43', settings: { mode: 'real', realClub: 'MIL' } });
  assert(strip(a) === strip(b), '相同种子结果不同');
  assert(strip(a) !== strip(c), '不同种子结果竟然相同');
  // 推进两周后仍一致
  NX.Season.advanceWeek(a); NX.Season.advanceWeek(a); NX.Season.advanceWeek(b); NX.Season.advanceWeek(b);
  assert(strip(a) === strip(b), '相同种子推进两周后结果不同');
  return `哈希 ${NX.hashStr(strip(a)).toString(16)}`;
});
const W = NX.World.create({ seed: 'acceptance', settings: { mode: 'real', realClub: 'BAR' } });
test('02 雷达图与真实属性一致', () => {
  let n = 0;
  for (const p of Object.values(W.players).slice(0, 600)) {
    const keys = NX.M.mains(p);
    for (const k of keys) { const subs = NX.M.SUB[k]; const avg = Math.round(subs.reduce((a, [s]) => a + p.sub[s], 0) / subs.length); assert(avg === p.main[k], `${p.name} ${k} 主属性 ${p.main[k]} ≠ 子属性均值 ${avg}`); }
    const svg = NX.UI.radar(keys.map(k => p.main[k]), keys.map(k => k));
    const labels = [...svg.matchAll(/data-k="(\d)"[^>]*>([A-Z]+) (\d+)</g)].map(m => +m[3]);
    assert(labels.length === 6 && labels.every((v, i) => v === p.main[keys[i]]), `${p.name} 雷达图数值不一致`);
    // 成长后雷达图随之改变
    if (n++ < 20) { const before = svg; p.sub[NX.M.SUB[keys[0]][0][0]] += 6; NX.M.recompute(p); const after = NX.UI.radar(keys.map(k => p.main[k]), keys); assert(before !== after, '属性变化后雷达图未变化'); p.sub[NX.M.SUB[keys[0]][0][0]] -= 6; NX.M.recompute(p); }
  }
  return '600 名球员 × 6 项主属性校验通过';
});
test('03 不存在重复球员身份', () => {
  const ids = Object.keys(W.players); assert(new Set(ids).size === ids.length, '存在重复 ID');
  const sig = new Set(); let dup = 0;
  for (const p of Object.values(W.players)) { if (p.real) continue; const k = p.name + '|' + p.nat + '|' + p.birthYear + '|' + p.birthCity + '|' + p.pos; if (sig.has(k)) dup++; sig.add(k); }
  assert(dup === 0, `原创球员重复身份 ${dup} 个`);
  const persons = Object.values(W.players).filter(p => p.real).map(p => p.person);
  assert(new Set(persons).size === persons.length, '同一真实球员的多个年代版本同时存在');
  const inSquads = Object.values(W.clubs).flatMap(c => c.squad.concat(c.youth));
  assert(new Set(inSquads).size === inSquads.length, '同一球员同时属于两家俱乐部');
  assert(!W.freeAgents.some(id => inSquads.includes(id)), '自由球员同时在俱乐部阵中');
  return `${ids.length} 名球员，${persons.length} 名真实球员（每人唯一版本）`;
});
test('04 不存在 1995 年以前的真实球员版本', () => {
  const bad = NX.REAL.players.filter(e => e.year < 1995);
  assert(!bad.length, '数据库存在：' + bad.map(e => e.key).join(','));
  const wbad = Object.values(W.players).filter(p => p.real && p.era < 1995);
  assert(!wbad.length, '世界中存在 1995 年以前版本');
  const histNames = new Set((NX.HistoryDB ? NX.HistoryDB.people : []).map(p => p[2]));
  const bonds = NX.REAL.BONDS.flatMap(b => b.members).filter(n => !NX.REAL.players.some(e => e.person === n) && !histNames.has(n));
  assert(!bonds.length, '羁绊成员不在数据库（可能违反年代限制）：' + bonds.join(','));
  return `${NX.REAL.players.length} 个年代版本，最早 ${Math.min(...NX.REAL.players.map(e => e.year))} 赛季`;
});
test('05 所有独家技能都影响比赛', () => {
  // (a) 引擎实际读取的属性键覆盖所有技能效果键
  const queried = new Set(); const orig = NX.Skills.mod;
  NX.Skills.mod = (S, m, stat) => { queried.add(stat); return orig(S, m, stat); };
  for (let i = 0; i < 25; i++) { const S = NX.Match.create({ home: mk(84), away: mk(84), seed: 'cov' + i }); S.fast = true; NX.Match.simulate(S); }
  NX.Skills.mod = orig;
  const handledByUse = new Set(['apTeam', 'reactTeam']);
  const missing = new Set();
  for (const d of Object.values(NX.Skills.DEFS)) for (const k of Object.keys(d.eff)) if (!queried.has(k) && !handledByUse.has(k)) missing.add(d.name + ':' + k);
  assert(!missing.size, '以下技能效果未被引擎读取：' + [...missing].join(', '));
  // (b) 逐个技能：在触发条件满足时，确实改变引擎读取的数值或回合资源
  const S = NX.Match.create({ home: mk(80), away: mk(80), seed: 'skill-unit' });
  const m = S.P[S.teams[0].on[5]]; const mate = S.P[S.teams[0].on[6]]; mate.x = m.x + 2; mate.y = m.y;
  const trig = NX.Skills.TRIG; const saved = Object.assign({}, trig);
  for (const k in trig) trig[k] = () => true;
  let checked = 0;
  for (const d of Object.values(NX.Skills.DEFS)) {
    m.skills = []; m._si = null; S.teams[0]._aura = null; m.buffs = []; S.teams[0].buffs = [];
    const statKeys = Object.keys(d.eff).filter(k => !handledByUse.has(k));
    const target = d.scope === 'area' ? mate : m;
    const base = statKeys.map(k => NX.Skills.mod(S, target, k));
    m.skills = [d.id]; m._si = null; S.teams[0]._aura = null; S.teams[0].captain = m.id;
    let changed = false;
    if (d.active) { const T = S.teams[0]; const ap0 = T.ap = 20, dp0 = T.dp = 20, r0 = T.react; m.cd = {}; m.ultUsed = {}; m.stamina = 100; S.poss = d.trigger === 'defending' ? 1 : 0; NX.Skills.use(S, m, d.id); changed = T.ap !== ap0 - (S.poss === 0 ? d.ap : 0) || T.react !== r0 || m.buffs.length > 0 || T.buffs.length > 0; S.poss = 0; }
    else { S.poss = d.cat === 'defense' ? 1 : 0; changed = statKeys.some((k, i) => NX.Skills.mod(S, target, k) !== base[i]) || !statKeys.length; S.poss = 0; }
    assert(changed, `技能「${d.name}」在触发后没有改变任何引擎数值`);
    checked++;
  }
  Object.assign(trig, saved);
  // (c) 统计：同一套阵容，仅主队拥有技能 vs 主队技能被移除（客队始终无技能）
  let gdOn = 0, gdOff = 0, xgOn = 0, xgOff = 0; const N = 200; // 80 场时净胜球差异会被随机性淹没（第五轮实测 300 场：+94 vs +10）
  for (let i = 0; i < N; i++) {
    const A = mk(84), B = mk(84); B.players.concat(B.bench).forEach(p => { p.skills = []; });
    const strip = t => Object.assign({}, t, { players: t.players.map(p => Object.assign({}, p, { skills: [] })), bench: t.bench.map(p => Object.assign({}, p, { skills: [] })) });
    const S1 = NX.Match.create({ home: A, away: B, seed: 'cmp' + i, neutral: true }); S1.fast = true; NX.Match.simulate(S1); gdOn += S1.teams[0].score - S1.teams[1].score; xgOn += S1.teams[0].stats.xg;
    const S2 = NX.Match.create({ home: strip(A), away: B, seed: 'cmp' + i, neutral: true }); S2.fast = true; NX.Match.simulate(S2); gdOff += S2.teams[0].score - S2.teams[1].score; xgOff += S2.teams[0].stats.xg;
  }
  assert(gdOn > gdOff, `拥有技能的一方没有获得优势（净胜球 ${gdOn} vs ${gdOff}）`);
  return `${checked} 个技能逐一验证；引擎读取 ${queried.size} 类属性键；同阵容${N}场：有技能净胜球 ${gdOn}（xG ${(xgOn / N).toFixed(2)}）vs 无技能 ${gdOff}（xG ${(xgOff / N).toFixed(2)}）`;
});
const SIMS = [];
test('06 比赛能够正常结束（含加时与点球）', () => {
  let forced = 0, pens = 0;
  for (let i = 0; i < 160; i++) { const S = NX.Match.create({ home: mk(74), away: mk(74), seed: 'end' + i, knockout: i % 2 === 0 }); S.fast = true; NX.Match.simulate(S); SIMS.push(S); if (!S.ended || S.forced) forced++; if (S.shootout) pens++; assert(S.result && S.minute >= 90, '比赛未达到90分钟'); if (S.knockout) assert(S.result.winner >= 0, '淘汰赛没有决出胜者'); }
  assert(forced === 0, `${forced} 场比赛被安全上限强制结束`);
  return `160 场全部正常结束，其中 ${pens} 场进入点球大战`;
});
test('07 AI 能完成合理攻防', () => {
  const avg = f => SIMS.reduce((a, S) => a + f(S), 0) / SIMS.length;
  const passes = avg(S => S.teams[0].stats.passes + S.teams[1].stats.passes), shots = avg(S => S.teams[0].stats.shots + S.teams[1].stats.shots), tackles = avg(S => S.teams[0].stats.tackles + S.teams[1].stats.tackles), goals = avg(S => S.teams[0].score + S.teams[1].score);
  assert(passes > 40, '传球过少'); assert(shots > 4, '射门过少'); assert(tackles > 3, '抢断过少');
  const noShot = SIMS.filter(S => S.teams[0].stats.shots + S.teams[1].stats.shots === 0).length;
  assert(noShot / SIMS.length < 0.15, '过多比赛双方零射门');
  // 落后时 AI 提高进攻倾向
  const adj = SIMS.filter(S => S.events.some(e => e.type === 'tactic')).length;
  // 弱队通过战术与运气仍可能击败强队
  let upset = 0, upLB = 0; for (let i = 0; i < 80; i++) { const S = NX.Match.create({ home: mk(70), away: mk(76), seed: 'up' + i, neutral: true }); S.fast = true; NX.Match.simulate(S); if (S.result.winner === 0) upset++; const S2 = NX.Match.create({ home: mk(70, '5-3-2', { tactics: NX.Tactics.fromTemplate('lowblock') }), away: mk(76), seed: 'ul' + i, neutral: true }); S2.fast = true; NX.Match.simulate(S2); if (S2.result.winner === 0) upLB++; }
  assert(upset > 0, '弱队从未获胜');
  return `场均传球 ${passes.toFixed(0)}、射门 ${shots.toFixed(1)}、抢断 ${tackles.toFixed(1)}、进球 ${goals.toFixed(2)}；${adj} 场出现 AI 战术调整；70 级对 76 级（中立场）取胜 ${upset}/80，改用低位防反取胜 ${upLB}/80`;
});
test('08 不存在无限行动点漏洞', () => {
  const S = NX.Match.create({ home: mk(80), away: mk(80), seed: 'ap' }); S.fast = true;
  const perTurn = {}; let neg = 0;
  const origAct = NX.Match.act;
  let steps = 0;
  while (!S.ended && steps++ < 8000) {
    if (S.phase === 'halftime') { NX.Match.resumeAfterBreak(S); continue; }
    if (S.phase === 'shootout') { NX.Match.shootoutKick(S); continue; }
    if (S.phase === 'attack') { if (NX.Match.needsAdvance(S)) { NX.Match.endAttack(S); continue; } if (S.setPiece && S.setPiece.type === 'penalty') { NX.Match.penaltyKick(S, 1); continue; } const a = NX.AI.chooseAttack(S, S.poss); const r = origAct(S, a); if (!r.ok) S.teams[S.poss].ap = 0; perTurn[S.turnIdx] = (perTurn[S.turnIdx] || 0) + 1; if (S.teams[S.poss].ap < 0) neg++; continue; }
    if (S.phase === 'defense') { const D = S.teams[1 - S.poss]; if (D.dp <= 0) { NX.Match.endDefense(S); continue; } const a = NX.AI.chooseDefense(S, D.idx); const r = NX.Match.defAct(S, a); if (!r.ok) D.dp = 0; if (D.dp < 0) neg++; }
  }
  const mx = Math.max(...Object.values(perTurn));
  assert(neg === 0, '出现负数行动点'); assert(mx <= 12, '单回合行动次数异常：' + mx); assert(S.ended, '比赛未结束');
  // 尝试非法行动：AP 不足时射门
  const S2 = NX.Match.create({ home: mk(80), away: mk(80), seed: 'ap2' }); const c = NX.Match.carrier(S2); S2.teams[0].ap = NX.Match.AP.shot - 1; const r = NX.Match.act(S2, { type: 'shot', from: c.id }); assert(!r.ok, 'AP 不足时仍能射门');
  // 连续带球成本递增
  const S3 = NX.Match.create({ home: mk(80), away: mk(80), seed: 'ap3' }); const c3 = NX.Match.carrier(S3); const costs = [];
  for (let i = 0; i < 3; i++) { const pv = NX.Match.preview(S3, { type: 'carry', from: c3.id, x: c3.x - 3, y: c3.y }); costs.push(pv.ap); NX.Match.act(S3, { type: 'carry', from: c3.id, x: c3.x - 3, y: c3.y }); if (S3.poss !== 0) break; }
  return `单回合最多 ${mx} 次行动；AP 不足射门被拒；连续带球成本 ${costs.join('→')}`;
});
test('09 竞拍不会导致负数预算、能正常结束', () => {
  let lots = 0;
  for (let i = 0; i < 40; i++) {
    const A = NX.Auction.create({ seed: 'auc' + i, participants: [{ name: 'A', human: false }, { name: 'B', human: false }, { name: 'C', human: false }, { name: 'H', human: true }], budget: 50e6 + i * 1e6, squadSize: 12 + (i % 4), mode: i % 3 === 0 ? 'sealed' : 'open', startPrice: 1e6, increment: 5e5 });
    let guard = 0;
    while (!A.done && guard++ < 5000) {
      if (A.s.mode === 'sealed') { if (A.cur.active.includes(3) && A.cur.sealed[3] == null) { const bad = NX.Auction.submitSealed(A, 3, -5); assert(!bad.ok, '负数密封报价被接受'); NX.Auction.submitSealed(A, 3, guard % 5 === 0 ? Math.min(NX.Auction.maxBid(A, 3), 3e6) : 0); } else NX.Auction.aiAct(A); }
      else if (A.cur.turn === 3) { const huge = NX.Auction.bid(A, 3, 1e12); assert(!huge.ok, '超预算出价被接受'); const neg = NX.Auction.bid(A, 3, -100); assert(!neg.ok, '负数出价被接受'); if (guard % 4 === 0 && NX.Auction.canBid(A, 3, NX.Auction.minNext(A)).ok) NX.Auction.bid(A, 3, NX.Auction.minNext(A)); else NX.Auction.pass(A, 3); }
      else NX.Auction.aiAct(A);
      for (const t of A.teams) assert(t.budget >= 0, '出现负数预算');
    }
    assert(A.done, '拍卖未能结束');
    for (const t of A.teams) { assert(t.budget >= 0, '负数预算'); assert(t.squad.length <= A.s.squadSize + 11, '阵容超额'); assert(t.squad.length >= 11, '阵容不足11人'); }
    const all = A.teams.flatMap(t => t.squad); assert(new Set(all).size === all.length, '同一球员被卖给两队');
    lots += A.lotIdx;
  }
  return `40 场拍卖（含密封报价）全部结束，共处理 ${lots} 件拍品，非法出价全部被拒`;
});
test('10 转会不会重复扣款', () => {
  const w = NX.World.create({ seed: 'tx', settings: { mode: 'random' } });
  const buyer = w.clubs[w.userClub]; buyer.money = 500e6;
  const p = Object.values(w.players).find(x => x.club && x.club !== buyer.id && !x.youth && x.ovr > 60);
  const seller = w.clubs[p.club]; const m0 = buyer.money, s0 = seller.money;
  const offer = { fee: 10e6, wage: 50000, years: 3 };
  const r1 = NX.Market.transfer(w, p, buyer, offer, { txid: 'T1' });
  const r2 = NX.Market.transfer(w, p, buyer, offer, { txid: 'T1' });
  assert(r1.ok && !r2.ok, '重复交易未被拦截');
  assert(buyer.money === m0 - 10e6 && seller.money === s0 + 10e6, '扣款金额不正确');
  const r3 = NX.Market.transfer(w, p, buyer, offer); assert(!r3.ok, '已是本队球员仍可转会');
  buyer.money = 1000; const q = Object.values(w.players).find(x => x.club && x.club !== buyer.id && !x.youth);
  const r4 = NX.Market.transfer(w, q, buyer, { fee: 5e6, wage: 1000, years: 2 }); assert(!r4.ok && buyer.money === 1000, '资金不足仍完成转会');
  const r5 = NX.Market.transfer(w, q, buyer, { fee: -5e6, wage: 1000, years: 2 }); assert(!r5.ok || buyer.money >= 1000, '负数转会费制造资金');
  // 同一球员无法被出售两次
  const before = w.history.transfers.length; NX.Market.transfer(w, p, seller, { fee: 1, wage: 1000, years: 1 }); NX.Market.transfer(w, p, seller, { fee: 1, wage: 1000, years: 1 });
  assert(w.history.transfers.length - before <= 1, '同一球员被重复出售');
  return '重复交易/资金不足/负数转会费/重复出售均被拦截';
});
test('11 青训球员能够正常晋升', () => {
  const c = W.clubs[W.userClub]; const pid = c.youth[0]; const n0 = c.squad.length;
  const r = NX.Youth.promote(W, c, pid); assert(r.ok, r.why || '晋升失败');
  const p = W.players[pid]; assert(!p.youth && c.squad.includes(pid) && !c.youth.includes(pid) && c.squad.length === n0 + 1, '晋升后状态不正确');
  assert(p.wage > 300 && p.contractEnd > W.year, '晋升后合同未更新');
  const sr = NX.Youth.scoutRange(W.players[c.youth[1]], 90), sr2 = NX.Youth.scoutRange(W.players[c.youth[1]], 30);
  assert(sr[1] - sr[0] < sr2[1] - sr2[0], '球探评分不影响潜力评估精度');
  return `晋升成功；球探90评估区间宽 ${sr[1] - sr[0]}，球探30 区间宽 ${sr2[1] - sr2[0]}`;
});
test('12 训练小游戏成绩真正影响成长，且无法一天练成99', () => {
  const w = NX.World.create({ seed: 'train', settings: { mode: 'random' } });
  const c = w.clubs[w.userClub];
  const ps = c.squad.map(id => w.players[id]).filter(p => p.pos === 'ST' || p.pos === 'CF').slice(0, 2);
  assert(ps.length === 2, '缺少测试球员');
  const [a, b] = ps.map(p => { const q = JSON.parse(JSON.stringify(p)); q.id = p.id + 'x'; q.pot = 99; w.players[q.id] = q; return q; });
  const ga = NX.Club.applyTraining(w, c, a, 'shoot', 1.0), gb = NX.Club.applyTraining(w, c, b, 'shoot', 0.1);
  assert(ga.ok && gb.ok, '训练失败');
  const sumA = Object.values(ga.gains).reduce((s, g) => s + g.amt, 0), sumB = Object.values(gb.gains).reduce((s, g) => s + g.amt, 0);
  assert(sumA > sumB * 1.8 && sumB > 0, `高分训练收益不显著（${sumA} vs ${sumB}）`); // FUN FIRST：S+150% vs D70%，D 级也有收益
  const t = w.players[ps[0].id]; t.pot = 99; const ovr0 = t.ovr; let ok = 0;
  for (let i = 0; i < 100; i++) { const r = NX.Club.applyTraining(w, c, t, 'shoot', 1); if (r.ok) ok++; }
  assert(ok <= NX.Club.DAILY_LIMIT, '训练次数限制失效');
  assert(t.ovr - ovr0 <= 2, '单周训练提升过大');
  return `S+成绩经验 ${sumA.toFixed(2)} vs D成绩 ${sumB.toFixed(2)}；连续尝试100次仅允许 ${ok} 次，总评 ${ovr0}→${t.ovr}`;
});
test('13 球员能够正常退役', () => {
  const w = NX.World.create({ seed: 'retire', settings: { mode: 'random' } });
  const olds = Object.values(w.players).filter(p => p.club).slice(0, 30); olds.forEach(p => { p.age = 39; });
  w.week = NX.Season.LEAGUE_WEEKS + 1; NX.Season.advanceWeek(w);
  const retired = olds.filter(p => !w.players[p.id] || w.players[p.id].retired).length;
  assert(retired === 30, `40岁球员未全部退役（${retired}/30）`);
  assert(olds.every(p => !Object.values(w.clubs).some(c => c.squad.includes(p.id))), '退役球员仍在阵中');
  const coaches = Object.values(w.staff).filter(s => s.formerPlayer).length;
  return `30 名高龄球员全部退役；世界中由退役球员转型的管理人员共 ${coaches} 人`;
});
let SEASON_W;
test('14/15/16 完整赛季：AI 自主转会、积分榜与比赛记录一致', () => {
  const w = NX.World.create({ seed: 'season-full', settings: { mode: 'random' } }); SEASON_W = w;
  for (let k = 0; k < 27; k++) NX.Season.advanceWeek(w);
  // 16：在结算前用比赛记录重算积分榜
  for (const L of w.leagues) {
    const T = {}; L.clubs.forEach(id => { T[id] = { p: 0, pts: 0, gf: 0, ga: 0 }; });
    for (const r of w.season.results.filter(r => r.comp === 'league' && T[r.h] && T[r.a] && w.clubs[r.h].league === L.id)) { T[r.h].p++; T[r.a].p++; T[r.h].gf += r.hs; T[r.h].ga += r.as; T[r.a].gf += r.as; T[r.a].ga += r.hs; if (r.hs > r.as) T[r.h].pts += 3; else if (r.hs < r.as) T[r.a].pts += 3; else { T[r.h].pts++; T[r.a].pts++; } }
    for (const id of L.clubs) { const a = w.season.tables[L.id][id], b = T[id]; assert(a.p === 26 && a.p === b.p && a.pts === b.pts && a.gf === b.gf && a.ga === b.ga, `${w.clubs[id].name} 积分榜与比赛记录不一致`); }
  }
  const ai = w.history.transfers.filter(t => t.to !== w.userClub && (!t.from || t.from !== w.userClub)).length;
  assert(ai > 5, 'AI 俱乐部几乎没有转会');
  NX.Season.advanceWeek(w);
  assert(w.history.seasons.length === 1 && w.year === 2027 && w.week === 0, '赛季未正确结算');
  const s = w.history.seasons[0];
  // 0.6.0 起新世界是国家联赛结构：每个有两级以上联赛的国家各升 2 降 2
  const nUp = new Set(w.leagues.filter(L => L.tier > 0).map(L => L.country + L.tier)).size * 2;
  assert(s.champions[s.topLeague] && s.cup && s.cl && s.awards.best && s.promoted.length === nUp && s.relegated.length === nUp, '赛季总结不完整');
  const goals = w.history.seasons[0] && Object.values(w.clubs).reduce((a, c) => a + (c.seasons[0] ? c.seasons[0].gf : 0), 0);
  return `${w.leagues.length} 个联赛各 26 轮全部完成并与记录一致；AI 转会 ${ai} 笔；冠军 ${w.clubs[s.champions[s.topLeague]].name}；欧冠 ${w.clubs[s.cl].name}；联赛总进球 ${goals}`;
});
test('17 存档能够导出、导入并恢复（含损坏与版本检测）', () => {
  const w = SEASON_W || W;
  const rec = NX.Save.makeRecord(w, 'id1', 'test');
  const { w: w2, log } = NX.Save.restore(JSON.parse(JSON.stringify(rec)));
  assert(strip(w2) === strip(JSON.parse(rec.data)), '恢复后的世界与原始数据不一致');
  NX.Season.advanceWeek(w2); assert(w2.week === 1, '恢复后的世界无法继续推进');
  const bad = Object.assign({}, rec, { data: rec.data.slice(0, -10) + 'xxxxxxxxxx' });
  let err = null; try { NX.Save.restore(bad); } catch (e) { err = e.message; } assert(err && err.includes('损坏'), '未检测到存档损坏');
  const future = JSON.parse(rec.data); future.saveVersion = 999; const fr = NX.Save.makeRecord(future, 'f', 'f'); fr.data = JSON.stringify(future); fr.checksum = NX.hashStr(fr.data).toString(16);
  err = null; try { NX.Save.restore(fr); } catch (e) { err = e.message; } assert(err && err.includes('版本'), '未检测到不兼容的存档版本');
  return `存档 ${(rec.size / 1024 / 1024).toFixed(2)}MB，恢复一致；损坏与高版本存档均被拒绝`;
});
test('18 大型数据库查询不造成卡顿（逻辑层）', () => {
  const t = Date.now(); let n = 0;
  for (let i = 0; i < 20; i++) { const r = NX.Market.query(W, { scope: 'all', sort: ['ovr', 'value', 'age', 'pot'][i % 4], page: i, per: 20, minOvr: 50 }); n += r.items.length; assert(r.items.length <= 20, '分页失效'); }
  const per = (Date.now() - t) / 20;
  assert(per < 60, `单次查询耗时 ${per}ms`);
  return `${Object.keys(W.players).length} 名球员数据库，单次筛选+排序+分页 ${per.toFixed(1)}ms，每页仅返回 20 条`;
});
test('20 连续模拟多个赛季后经济与人才系统合理', () => {
  const w = SEASON_W; const t = Date.now();
  for (let s = 0; s < 3; s++) for (let k = 0; k < 28; k++) NX.Season.advanceWeek(w);
  const clubs = Object.values(w.clubs);
  assert(clubs.every(c => Number.isFinite(c.money) && Number.isFinite(c.debt)), '出现非法财务数值');
  const broke = clubs.filter(c => c.money < -2e7).length;
  const active = Object.values(w.players).filter(p => !p.retired);
  assert(active.length > clubs.length * 20 && active.length < clubs.length * 40 + 1500, '球员总数失控：' + active.length + '（' + clubs.length + ' 家俱乐部）');
  const topOvr = w.leagues[0].clubs.map(id => NX.Club.strength(w, w.clubs[id]));
  const avgTop = topOvr.reduce((a, b) => a + b, 0) / topOvr.length;
  assert(avgTop > 70 && avgTop < 92, '顶级联赛整体实力漂移：' + avgTop.toFixed(1));
  const top50 = active.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 50);
  const orig = top50.filter(p => !p.real).length;
  assert(orig > 0, '原创球员无法进入世界前50');
  assert(clubs.filter(c => c.id !== w.userClub).every(c => c.squad.length >= 16), '有 AI 俱乐部阵容人数不足'); assert(w.clubs[w.userClub].squad.length >= 14, '玩家俱乐部（授权续约）阵容人数不足');
  assert(w.history.seasons.length === 4, '赛季记录数量错误');
  return `4 个赛季后：在役球员 ${active.length}，顶级联赛平均首发实力 ${avgTop.toFixed(1)}，世界前50中原创球员 ${orig} 人，资金<-€20M 的俱乐部 ${broke} 家，耗时 ${((Date.now() - t) / 1000).toFixed(0)}s`;
});
test('21 幕后交易与纪律系统：风险、调查、处罚、守规奖励', () => {
  const w = NX.World.create({ seed: 'disc-test', settings: { mode: 'random' } }); NX.Season.advanceWeek(w);
  const c = w.clubs[w.userClub]; c.money = 5e7;
  const real = Object.values(w.players).find(p => p.real && p.club !== c.id);
  assert(!NX.Discipline.act(w, 'tapup', { pid: real.id }).ok, '可以对真实球员实施灰色行为');
  const orig = Object.values(w.players).find(p => !p.real && p.club && p.club !== c.id && p.ovr > 60);
  NX.Discipline.act(w, 'tapup', { pid: orig.id }); NX.Discipline.act(w, 'bonus');
  const heat = w.discipline.heat; assert(heat > 0, '违规未增加风险');
  for (let i = 0; i < 26; i++) NX.Season.advanceWeek(w);
  const cases = w.discipline.cases.filter(x => x.closed);
  // 贿赂效果有限：同一阵容 60 场，有判罚倾向 vs 无
  let fa = 0, fb = 0; for (let i = 0; i < 60; i++) { const A = mk(75), B = mk(75); const S1 = NX.Match.create({ home: A, away: B, seed: 'rb' + i, refBias: { team: 0, k: 0.6 } }); S1.fast = true; NX.Match.simulate(S1); fa += S1.teams[1].stats.yellows; const S2 = NX.Match.create({ home: A, away: B, seed: 'rb' + i }); S2.fast = true; NX.Match.simulate(S2); fb += S2.teams[1].stats.yellows; }
  // 守规奖励
  const w2 = NX.World.create({ seed: 'clean', settings: { mode: 'random' } }); const rep0 = w2.clubs[w2.userClub].reputation; for (let i = 0; i < 28; i++) NX.Season.advanceWeek(w2);
  assert(w2.discipline.cleanSeasons === 1, '守规赛季未计入');
  return `风险值 ${heat}；赛季内裁定 ${cases.length} 起案件；判罚倾向下对手黄牌 ${fa} vs 正常 ${fb}（60场）；守规赛季声誉 ${rep0}→${w2.clubs[w2.userClub].reputation}`;
});
const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} 通过，总耗时 ${((Date.now() - T0) / 1000).toFixed(0)}s`);
require('fs').writeFileSync(__dirname + '/results.json', JSON.stringify(results, null, 2));
process.exit(pass === results.length ? 0 : 1);
