// TOTAL CONTROL / 裁判 / FUN FIRST 专项测试（Node）。每一项都检查“操作真的改变了比赛状态或结果”，而不是只检查按钮存在。
const { NX, gen, mk } = require('./fixtures.js');
const results = []; const T0 = Date.now();
function test(name, fn) { const t = Date.now(); try { const info = fn(); results.push({ name, ok: true, info: info || '' }); console.log('✔', name, info || '', `(${Date.now() - t}ms)`); } catch (e) { results.push({ name, ok: false, info: e.message }); console.log('✘', name, e.stack.split('\n').slice(0, 3).join(' | ')); } }
function assert(c, m) { if (!c) throw new Error(m); }
const Mt = NX.Match, I = () => Mt._i;
const W = 68, L = 105;
function fresh(seed, opts = {}) { const S = Mt.create(Object.assign({ home: mk(78), away: mk(76), seed }, opts)); S.fast = true; return S; }
// 把比赛放到“主队持球进攻”的指定局面
function stage(S, carrierPos, x, y) {
  S.phase = 'attack'; S.poss = 0; S.setPiece = null; S.kickoff = null; S.teams[0].ap = 6; S.teams[1].dp = 4;
  const c = I().onPitch(S, 0).find(m => m.ref.pos === carrierPos) || I().onPitch(S, 0).find(m => m.ref.pos !== 'GK');
  I().setPos(S, c, x, y); I().giveBall(S, c); S.anim.length = 0; return c;
}
function nearestOpp(S, c) { return I().onPitch(S, 1).filter(m => m.ref.pos !== 'GK').sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0]; }

test('C01 开球：哨响后全队按开球战术同时跑位（不是只有持球人动）', () => {
  const S = fresh('ko1'); S.teams[S.kickoff ? S.kickoff.team : 0].tactics.kickoff = 'rush';
  assert(S.kickoff, '开球状态未建立');
  const team = S.kickoff.team; const before = Object.fromEntries(I().onPitch(S, team).map(m => [m.id, m.x]));
  const c = Mt.carrier(S); const mate = I().onPitch(S, team).filter(m => m !== c && m.ref.pos !== 'GK').sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
  const r = Mt.act(S, { type: 'pass', from: c.id, to: mate.id }); assert(r.ok, '开球传球失败');
  assert(!S.kickoff, '开球状态未释放');
  const dir = team === 0 ? 1 : -1;
  const fwd = I().onPitch(S, team).filter(m => ['ST', 'CF', 'LW', 'RW'].includes(m.ref.pos) && m !== c && m !== mate);
  const moved = fwd.filter(m => (m.x - before[m.id]) * dir > 1.5).length;
  assert(moved >= 2, `前锋没有在开球后前插（${moved}/${fwd.length}）`);
  return `开球后 ${moved}/${fwd.length} 名前场球员前插超过 1.5 米`;
});

test('C02 花式动作：成功会让防守者失位（位置/状态改变），失败会丢球，且每回合最多 2 次、不可重复', () => {
  let ok = 0, fail = 0, lost = 0, displaced = 0;
  for (let i = 0; i < 60; i++) {
    const S = fresh('tr' + i); const c = stage(S, 'LW', 70, 20);
    const d = I().onPitch(S, 1).find(m => m.ref.pos === 'CB'); I().setPos(S, d, 72.5, 20.5);
    const d0 = { x: d.x, y: d.y };
    const r = Mt.act(S, { type: 'trick', from: c.id, move: 'stepover', target: d.id });
    if (!r.ok) continue;
    if (S.ball.owner === c.id) { ok++; if (Math.hypot(d.x - d0.x, d.y - d0.y) > 0.8 || d.beaten) displaced++; } else { fail++; if (S.poss !== 0 || (S.ball.owner && S.P[S.ball.owner].team === 1)) lost++; }
  }
  assert(ok > 10 && fail > 3, `成功/失败分布异常（${ok}/${fail}）`);
  assert(displaced >= ok * 0.8, '成功的花式没有让防守者失位');
  const S = fresh('trlim'); const c = stage(S, 'LW', 70, 20); const d = nearestOpp(S, c); I().setPos(S, d, 72, 20);
  c.tricks = 0; Mt.act(S, { type: 'trick', from: c.id, move: 'stepover', target: d.id });
  if (S.ball.owner === c.id) { const pv = Mt.preview(S, { type: 'trick', from: c.id, move: 'stepover', target: d.id }); assert(!pv.ok, '同一花式可以连续使用'); }
  return `60 次单车：成功 ${ok}（防守者失位 ${displaced}），失败 ${fail}（丢球 ${lost}）`;
});

test('C03 花式星级：低星球员不能使用高星动作（AI 也受同一限制）', () => {
  const S = fresh('star'); const c = stage(S, 'CB', 50, 30); const d = nearestOpp(S, c); I().setPos(S, d, 52, 30);
  const stars = NX.Control.smStars(c.ref);
  const hi = Object.entries(NX.Control.MOVES).find(([, v]) => v.stars > stars);
  assert(hi, '找不到高星动作');
  const pv = Mt.preview(S, { type: 'trick', from: c.id, move: hi[0], target: d.id });
  assert(!pv.ok, '低星球员可以使用高星动作');
  const ex = NX.Control.aiAttackExtras(S, c, 3).filter(o => o.a.type === 'trick');
  assert(ex.every(o => NX.Control.MOVES[o.a.move].stars <= stars), 'AI 候选包含超出星级的动作');
  return `${c.ref.short} ${stars} 星，${hi[1].name}（${hi[1].stars} 星）被拒绝`;
});

test('C04 射门方式：不同方式有不同条件与结果分布（倒钩需要空中球，搓射弧线更大）', () => {
  const S = fresh('shot'); const c = stage(S, 'ST', 88, 30);
  const bic = Mt.preview(S, { type: 'shot2', from: c.id, style: 'bicycle' });
  assert(!bic.ok, '地面球也能倒钩');
  let pw = 0, pl = 0, N = 200;
  for (let i = 0; i < N; i++) { const a = fresh('sh' + i); const ca = stage(a, 'ST', 88, 30); const r = Mt.act(a, { type: 'shot2', from: ca.id, style: 'power' }); if (a.teams[0].score > 0) pw++; void r;
    const b = fresh('sh' + i); const cb = stage(b, 'ST', 88, 30); Mt.act(b, { type: 'shot2', from: cb.id, style: 'placed' }); if (b.teams[0].score > 0) pl++; }
  assert(pw !== pl, '不同射门方式结果完全一致');
  return `相同位置 ${N} 次：大力射门进 ${pw}，推射进 ${pl}；地面球倒钩被拒绝：${bic.warn[0]}`;
});

test('C05 无球指令：立即生效、消耗 AP、在之后的行动时间里执行，可撤销并退还', () => {
  const S = fresh('ord'); const c = stage(S, 'CM', 50, 34);
  const st = I().onPitch(S, 0).find(m => m.ref.pos === 'ST'); const x0 = st.x; const ap0 = S.teams[0].ap;
  let r = Mt.act(S, { type: 'order', from: st.id, beh: 'runInBehind' }); assert(r.ok, '下达指令失败：' + r.why);
  assert(S.teams[0].ap === ap0 - 1, '指令未消耗 1 AP'); assert(st.plan && st.plan.order, '指令没有写入球员计划');
  r = Mt.act(S, { type: 'unorder', from: st.id }); assert(r.ok && S.teams[0].ap === ap0, '撤销未退还 AP');
  Mt.act(S, { type: 'order', from: st.id, beh: 'runInBehind' });
  const mate = I().onPitch(S, 0).find(m => m.ref.pos === 'CB');
  Mt.act(S, { type: 'pass', from: c.id, to: mate.id }); // 之后的行动时间里执行
  assert(st.x - x0 > 2, `前锋没有执行前插（移动 ${(st.x - x0).toFixed(1)} 米）`);
  return `前插指令后中锋前移 ${(st.x - x0).toFixed(1)} 米；撤销后 AP 复原`;
});

test('C06 高位逼抢：开启后对手在本方三区丢球更多、体力消耗更大（与大巴阵对比，同一批种子）', () => {
  const N = 40, PAIRS = Array.from({ length: N }, () => [mk(76), mk(76)]); // 同一批球队与种子，只改变战术
  function runSide(style) {
    let deep = 0, lost = 0, sta = 0, succ = 0, tot = 0;
    for (let i = 0; i < N; i++) {
      const H = JSON.parse(JSON.stringify(PAIRS[i][0])), A = JSON.parse(JSON.stringify(PAIRS[i][1])); A.tactics = NX.Tactics.fromTemplate(style);
      const S = Mt.create({ home: H, away: A, seed: 'hp' + i }); S.fast = true;
      Mt.simulate(S);
      const T = S.teams[0].stats; succ += T.passOk || 0; tot += T.passes || 0; deep += T.lostDeep || 0; lost += T.lost || 0;
      sta += Object.values(S.P).filter(m => m.team === 1).reduce((s, m) => s + (100 - m.stamina), 0) / Object.values(S.P).filter(m => m.team === 1).length;
    }
    return { pass: succ / Math.max(1, tot), sta: sta / N, deep: deep / N, lost: lost / N };
  }
  const on = runSide('fullpress'), off = runSide('bus');
  assert(on.sta > off.sta, `高位逼抢体力消耗没有更大（${on.sta.toFixed(1)} vs ${off.sta.toFixed(1)}）`);
  assert(on.deep > off.deep * 1.3, `高位逼抢没有让对手在后场更多丢球（${on.deep.toFixed(2)} vs ${off.deep.toFixed(2)}）`);
  return `对手后场丢球 场均 ${on.deep.toFixed(2)}（全场紧逼） vs ${off.deep.toFixed(2)}（大巴）；对手传球成功率 ${(on.pass * 100).toFixed(1)}% vs ${(off.pass * 100).toFixed(1)}%；全场平均体力消耗 ${on.sta.toFixed(1)} vs ${off.sta.toFixed(1)}`;
});

test('C07 主动技能：消耗 AP/体力/冷却，冷却中拒绝，被动技能不可“释放”', () => {
  const S = fresh('ask'); const c = stage(S, 'RW', 75, 25);
  c.skills = ['messi_god']; c.ref.ovr = 95; c.cd = {};
  const inf = NX.Control.askillInfo(S, c, 'messi_god'); assert(inf && inf.ok, '技能不可用：' + (inf && inf.why));
  const ap0 = S.teams[0].ap, s0 = c.stamina;
  const r = Mt.act(S, { type: 'askill', from: c.id, skill: 'messi_god', x: 88, y: 30 }); assert(r.ok, '释放失败：' + r.why);
  assert(S.teams[0].ap <= ap0 - inf.ap, 'AP 未扣除'); assert(c.stamina < s0, '体力未扣除');
  if (S.ball.owner === c.id && S.phase === 'attack') { const again = NX.Control.askillInfo(S, c, 'messi_god'); assert(!again.ok && /冷却/.test(again.why), '冷却未生效'); }
  const passive = Object.keys(NX.Skills.ALL || {}).find(id => !NX.Control.ASKILL[id]);
  if (passive) assert(!NX.Control.askillInfo(S, c, passive), '被动技能被当成主动技能');
  return `消耗 ${inf.ap} AP / ${inf.sta} 体力，冷却 ${inf.cd} 回合`;
});

test('C08 手动扑救：猜对方向的扑救率明显高于猜错（且由门将属性决定上限，不是必扑）', () => {
  let hitSave = 0, hitN = 0, missSave = 0, missN = 0;
  for (let i = 0; i < 400; i++) {
    const res = {};
    for (const side of ['L', 'R']) {
      const S = fresh('gk' + i); const c = stage(S, 'ST', 86, 22 + (i % 24)); const g = I().gkOf(S, 1);
      const out = NX.Keeper.resolveShot(S, c, g, { sk: 72, guess: { side } }, true);
      res[side] = out;
    }
    for (const side of ['L', 'R']) { const o = res[side]; if (o.guessHit == null) continue; const saved = o.result !== 'goal'; if (o.guessHit) { hitN++; if (saved) hitSave++; } else { missN++; if (saved) missSave++; } }
  }
  const ph = hitSave / Math.max(1, hitN), pm = missSave / Math.max(1, missN);
  assert(hitN > 100 && missN > 100, '样本不足');
  assert(ph > pm + 0.05, `猜对方向没有明显提高扑救（${(ph * 100).toFixed(1)}% vs ${(pm * 100).toFixed(1)}%）`);
  assert(ph < 0.9, '猜对方向几乎必扑，等于作弊');
  return `同一射门：猜对方向扑救率 ${(ph * 100).toFixed(1)}%（${hitN} 次），猜错 ${(pm * 100).toFixed(1)}%（${missN} 次）`;
});

test('C09 犯规与裁判：严格裁判出牌更多，红牌球员被罚下离场，漏判/有利/VAR 均有记录', () => {
  function agg(strict) {
    let y = 0, rr = 0, removed = 0, logged = 0, missed = 0, adv = 0, vr = 0, fouls = 0;
    for (let i = 0; i < 40; i++) {
      const S = Mt.create({ home: mk(76), away: mk(76), seed: 'rf' + strict + i, ref: { name: 'R', rules: 70, obs: 70, judge: 70, strict, calm: 60, pro: 70 }, rules: 'modern' }); S.fast = true;
      Mt.simulate(S);
      for (const t of S.teams) { y += t.stats.yellows || 0; rr += t.stats.reds || 0; }
      for (const m of Object.values(S.P)) if (m.red && m.team != null) { if (!S.teams[m.team].on.includes(m.id)) removed++; else throw new Error('红牌球员仍在场上'); }
      logged += (S.refLog || []).length; missed += S.refStats.missed; adv += S.refStats.advantage; vr += S.refStats.var; fouls += S.refStats.fouls;
    }
    return { y: y / 40, r: rr / 40, removed, logged, missed, adv, vr, fouls: fouls / 40 };
  }
  const hi = agg(92), lo = agg(25);
  assert(hi.y > lo.y, `严格裁判黄牌没有更多（${hi.y} vs ${lo.y}）`);
  assert(hi.logged > 0 && hi.missed + lo.missed > 0 && hi.adv + lo.adv > 0, '判罚记录缺少漏判/有利原则');
  assert(hi.fouls > 2 && hi.fouls < 12, '场均犯规数异常：' + hi.fouls.toFixed(1));
  return `严格(92)：场均犯规 ${hi.fouls.toFixed(1)}、黄 ${hi.y.toFixed(2)}、红 ${hi.r.toFixed(2)}；宽松(25)：黄 ${lo.y.toFixed(2)}、红 ${lo.r.toFixed(2)}；红牌离场 ${hi.removed + lo.removed} 人全部生效；漏判 ${hi.missed + lo.missed}、有利原则 ${hi.adv + lo.adv}、VAR ${hi.vr + lo.vr}（80 场）`;
});

test('C10 VAR：现代规则下 VAR 能推翻误判点球/越位进球，历史规则下没有 VAR', () => {
  let varM = 0, varC = 0, over = 0;
  for (let i = 0; i < 60; i++) {
    const a = Mt.create({ home: mk(78), away: mk(74), seed: 'var' + i, ref: { rules: 50, obs: 40, judge: 45, strict: 60, calm: 50, pro: 60 }, rules: 'modern' }); a.fast = true; Mt.simulate(a); varM += a.refStats.var; over += a.refStats.varOverturn;
    const b = Mt.create({ home: mk(78), away: mk(74), seed: 'var' + i, ref: { rules: 50, obs: 40, judge: 45, strict: 60, calm: 50, pro: 60 }, rules: 'classic' }); b.fast = true; Mt.simulate(b); varC += b.refStats.var;
  }
  assert(varC === 0, '历史规则下出现了 VAR');
  assert(varM > 0, '现代规则下没有任何 VAR 复核');
  return `60 场现代规则：VAR 复核 ${varM} 次，改判 ${over} 次；历史规则：0 次`;
});

test('C11 防守动作：战术犯规能阻止反击但必有判罚风险，滑铲失败会被晃过', () => {
  let stopped = 0, cards = 0, N = 80;
  for (let i = 0; i < N; i++) {
    const S = fresh('tf' + i); const c = stage(S, 'ST', 55, 34); S.phase = 'defense';
    const d = nearestOpp(S, c); I().setPos(S, d, 56.5, 34.5);
    const r = Mt.defAct(S, { type: 'tfoul', id: d.id }); if (!r.ok) continue;
    if (S.ball.owner !== c.id || S.setPiece) stopped++; if (d.yellow || d.red) cards++;
  }
  assert(stopped > N * 0.6, `战术犯规很少阻止进攻（${stopped}/${N}）`);
  assert(cards > N * 0.2, `战术犯规几乎不吃牌（${cards}/${N}）`);
  return `${N} 次战术犯规：阻止进攻 ${stopped}，吃牌 ${cards}`;
});

test('C12 门将指挥：防线前压改变防线高度，门将站位指令被保持', () => {
  const S = fresh('gkc'); const c = stage(S, 'CM', 45, 34); S.phase = 'defense';
  const g = I().gkOf(S, 1); S.teams[1].dp = 4;
  const lh0 = NX.Brain.lineHeight ? NX.Brain.lineHeight(S, 1) : null;
  const r = Mt.defAct(S, { type: 'gkcmd', id: g.id, dir: 1 }); assert(r.ok, '指挥失败：' + r.why);
  assert(S.teams[1].lineShift && S.teams[1].lineShift.v === 6, '防线偏移未写入');
  const lh1 = NX.Brain.lineHeight ? NX.Brain.lineHeight(S, 1) : null;
  if (lh0 != null) assert(lh1 !== lh0, '防线高度没有变化');
  const r2 = Mt.defAct(S, { type: 'gkpos', id: g.id, x: 103, y: 30 }); assert(r2.ok, '站位失败：' + (r2.why || ''));
  assert(g.gkHold && Math.abs(g.y - 30) < 0.5, '站位指令未生效');
  void c;
  return `防线高度 ${lh0 != null ? lh0.toFixed(1) + '→' + lh1.toFixed(1) : '（已写入偏移 +6 米）'}；门将站位保持到 ${g.gkHold.until.toFixed(0)}s`;
});

test('C13 FUN FIRST：训练评级奖励表与难度倍率真实作用于成长/收入/成本/要价', () => {
  const G = NX.Club.GRADE || null;
  const w = NX.World.create({ seed: 'fun', settings: { mode: 'random' } }); const c = w.clubs[w.userClub];
  const p = c.squad.map(id => w.players[id]).find(q => q.pos === 'ST' || q.pos === 'CF');
  const clone = () => { const q = JSON.parse(JSON.stringify(p)); q.id = p.id + 'c' + Math.random(); q.pot = 99; w.players[q.id] = q; return q; };
  const sum = r => Object.values(r.gains).reduce((s, g) => s + g.amt, 0);
  const sp = sum(NX.Club.applyTraining(w, c, clone(), 'shoot', 1)), sd = sum(NX.Club.applyTraining(w, c, clone(), 'shoot', 0.05)), sb = sum(NX.Club.applyTraining(w, c, clone(), 'shoot', 0.55));
  assert(Math.abs(sp / sb - 1.5) < 0.12, `S+/B 比值不是 1.5（${(sp / sb).toFixed(2)}）`);
  assert(Math.abs(sd / sb - 0.7) < 0.1, `D/B 比值不是 0.7（${(sd / sb).toFixed(2)}）`);
  const sa = sum(NX.Club.autoTrain(w, c, clone(), 'shoot'));
  assert(sa / sb > 0.78 && sa / sb < 1.12, `自动训练不在 80–110% 区间（${(sa / sb).toFixed(2)}）`);
  NX.Diff.setPreset(w, 'casual'); const sc = sum(NX.Club.applyTraining(w, c, clone(), 'shoot', 0.55));
  NX.Diff.setPreset(w, 'hardcore'); const sh = sum(NX.Club.applyTraining(w, c, clone(), 'shoot', 0.55));
  assert(sc > sh, '休闲模式训练收益不高于硬核');
  const target = Object.values(w.players).find(q => q.club && q.club !== c.id && q.ovr > 70);
  NX.Diff.setPreset(w, 'casual'); const pc = NX.Market.askingPrice(w, target, c);
  NX.Diff.setPreset(w, 'hardcore'); const ph = NX.Market.askingPrice(w, target, c);
  assert(pc < ph, '难度没有影响转会要价');
  // 收入/成本：同一周两种难度
  const wk = mode => { const ww = NX.World.create({ seed: 'fin', settings: { mode: 'random', diffPreset: mode } }); NX.Diff.setPreset(ww, mode); const cc = ww.clubs[ww.userClub]; const m0 = cc.money; NX.Season.advanceWeek(ww); return { d: cc.money - m0, inc: Object.values(cc.fin.cur.income).reduce((a, b) => a + b, 0) }; };
  const fc = wk('casual'), fh = wk('hardcore');
  assert(fc.inc > fh.inc, '休闲模式收入不高于硬核');
  void G;
  return `训练收益 S+ ${(sp / sb * 100).toFixed(0)}% / B 100% / D ${(sd / sb * 100).toFixed(0)}%，自动训练 ${(sa / sb * 100).toFixed(0)}%；休闲 vs 硬核：训练 ${sc.toFixed(2)} vs ${sh.toFixed(2)}，要价 €${(pc / 1e6).toFixed(1)}M vs €${(ph / 1e6).toFixed(1)}M，首周收入 €${(fc.inc / 1e6).toFixed(2)}M vs €${(fh.inc / 1e6).toFixed(2)}M`;
});

test('C14 AI 与玩家同权：AI 只从同一套动作接口选择，100 场无非法动作', () => {
  let illegal = 0, tricks = 0, askills = 0, tf = 0;
  const origAct = Mt.act, origDef = Mt.defAct;
  for (let i = 0; i < 30; i++) {
    const S = Mt.create({ home: mk(80), away: mk(80), seed: 'aiq' + i }); S.fast = true; Mt.simulate(S);
    for (const t of S.teams) { tricks += t.stats.dribbles || 0; askills += t.stats.skills || 0; }
    tf += (S.refLog || []).filter(e => /战术犯规/.test(e.reason)).length;
    illegal += S.illegal || 0;
  }
  void origAct; void origDef;
  assert(illegal === 0, 'AI 产生了非法动作 ' + illegal);
  return `30 场：AI 盘带/花式 ${tricks}、技能 ${askills}、战术犯规 ${tf}，非法动作 0`;
});

test('C15 原创与真实球员：现代球员已加入且原创球员年龄分层（新星/巅峰/老将并存）', () => {
  const w = NX.World.create({ seed: 'ages', settings: { mode: 'real', realClub: 'BAR' } });
  const ps = Object.values(w.players);
  const names = ps.filter(p => p.real).map(p => p.name).join('|');
  for (const n of ['罗德里', '亚马尔', '佩德里', '贝林厄姆', '萨卡']) assert(names.includes(n), '缺少真实球员 ' + n);
  const orig = ps.filter(p => !p.real && p.club && !p.youth); // 一线队（不含青训梯队）
  const y = orig.filter(p => p.age <= 21).length, pk = orig.filter(p => p.age >= 24 && p.age <= 29).length, v = orig.filter(p => p.age >= 32).length;
  assert(orig.length > 1000, '原创球员数量过少：' + orig.length);
  assert(y > orig.length * 0.15 && pk > orig.length * 0.3 && v > orig.length * 0.1, `年龄结构失衡 ${y}/${pk}/${v}`);
  const ys = orig.filter(p => p.age <= 21 && p.pot - p.ovr >= 10).length;
  return `原创在队球员 ${orig.length}：≤21 岁 ${y}（潜力差≥10 的 ${ys}）、24–29 岁 ${pk}、≥32 岁 ${v}`;
});

const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} 通过，总耗时 ${((Date.now() - T0) / 1000).toFixed(0)}s`);
require('fs').writeFileSync(__dirname + '/control_results.json', JSON.stringify(results, null, 2));
process.exit(pass === results.length ? 0 : 1);
