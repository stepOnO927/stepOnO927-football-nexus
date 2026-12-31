// 裁判与 VAR：裁判拥有六维属性，独立判断犯规、有利原则、出牌、越位（助理裁判）与 VAR 复核
// 规则理解 rules：判罚标准是否正确（错判率）  观察能力 obs：能否看到犯规/越位（漏判率）
// 判断能力 judge：有利原则与危险程度判断  严格程度 strict：出牌尺度  抗压能力 calm：主场氛围影响  职业素养 pro：稳定性（波动）
// 所有判罚都写入 S.refLog（含原因），关键判罚进入比赛日志，可在“裁判”面板查看。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const MG = NX.MG;
  const ATTR = { rules: '规则理解', obs: '观察能力', judge: '判断能力', strict: '严格程度', calm: '抗压能力', pro: '职业素养' };
  // 旧存档裁判只有 strict/pro/integrity/judge：按已有字段稳定地补全六维（不随机，保证存档兼容）
  function normalize(r) {
    if (!r) return null;
    const h = k => 45 + (NX.hashStr((r.id || r.name || 'ref') + k) % 45);
    return Object.assign({}, r, { rules: r.rules ?? Math.round(((r.pro ?? h('p')) + (r.judge ?? h('j'))) / 2), obs: r.obs ?? h('obs'), judge: r.judge ?? h('j'), strict: r.strict ?? h('s'), calm: r.calm ?? Math.round(((r.integrity ?? h('i')) + h('c')) / 2), pro: r.pro ?? h('p') });
  }
  function gen(rng, name, flag) {
    const a = () => rng.int(40, 96);
    return { name, flag, rules: a(), obs: a(), judge: a(), strict: rng.int(25, 95), calm: a(), pro: a(), persona: rng.pick(['冷静', '强势', '宽松', '严苛', '经验派']) };
  }
  function setup(S, spec) {
    const r = normalize(spec.ref || { name: spec.refName || '主裁判', strict: spec.refStrict || 55 });
    S.ref = Object.assign({ name: '主裁判' }, r);
    S.rules = spec.rules || 'modern';
    S.refStrict = S.ref.strict;
    S.refLog = [];
    S.refStats = { fouls: 0, missed: 0, wrong: 0, advantage: 0, var: 0, varOverturn: 0, cards: 0 };
  }
  const rec = (S, o) => { S.refLog.push(Object.assign({ min: Math.floor(S.minute) }, o)); if (S.refLog.length > 80) S.refLog.shift(); };
  // 主场氛围：抗压能力低的裁判更容易被主场球迷影响（双方都可能受影响，取决于谁是主队）
  function crowd(S, team) { const R = S.ref; if (!S.homeAdv) return 0; const k = (70 - R.calm) / 300; return team === 0 ? k : -k; }
  // ======= 犯规判罚 =======
  // ev: { def, att, kind: 'tackle'|'slide'|'pull'|'push'|'tactical'|'press'|'block', severity 0..1, deliberate, ballFirst }
  // 返回 { call: 'foul'|'none'|'advantage', card, penalty, reason }
  function judgeFoul(S, ev) {
    const R = S.ref, r = S.rng, { def, att } = ev;
    const inBox = MG.inBox(att.team, att.x, att.y);
    const toGoal = MG.goalDist(att.team, att.x, att.y);
    const covering = MG.onPitch(S, def.team).filter(m => m !== def && m.ref.pos !== 'GK' && MG.prog(att.team, m.x) > MG.prog(att.team, att.x) - 1 && Math.abs(m.y - att.y) < 22).length;
    const dogso = toGoal < 32 && covering === 0 && MG.prog(att.team, att.x) > 60;       // 破坏明显进球机会
    const spa = !dogso && MG.prog(att.team, att.x) > 55 && covering <= 1;            // 阻止有希望的进攻
    const sev = clamp(ev.severity ?? 0.4, 0, 1);
    // 1) 是否看到：观察能力 + 动作明显程度；禁区内裁判更专注
    const pSee = clamp(0.6 + R.obs / 250 + sev * 0.2 + (inBox ? 0.05 : 0) + (ev.deliberate ? 0.1 : 0) - (100 - R.pro) / 600, 0.45, 0.99);
    // 主场氛围：对客队犯规更容易被看到/对主队犯规更容易被忽略（受抗压能力影响）
    const seen = r.chance(clamp(pSee + crowd(S, att.team) * 0.5, 0.35, 0.995));
    if (!seen) { S.refStats.missed++; rec(S, { call: 'none', truth: 'foul', def: def.ref.short, att: att.ref.short, reason: `裁判没有看到 ${def.ref.short} 的${KIND_CN[ev.kind] || '犯规'}（观察 ${R.obs}）` }); return { call: 'none', missed: true, inBox, dogso, reason: '裁判没有看到' }; }
    S.refStats.fouls++;
    // 2) 有利原则：判断能力决定是否放行（进攻方在前场且仍控制局面）
    let card = null, reason = [];
    if (dogso) { card = inBox && !ev.deliberate && ev.kind !== 'pull' && ev.kind !== 'push' ? 'yellow' : 'red'; reason.push(inBox && card === 'yellow' ? '禁区内争抢球时破坏明显进球机会（现代规则：点球+黄牌）' : '破坏明显进球机会'); }
    else if (spa || ev.kind === 'tactical') { card = 'yellow'; reason.push(ev.kind === 'tactical' ? '战术犯规中断进攻' : '阻止有希望的进攻'); }
    // 危险动作：鲁莽→黄牌，严重犯规→红牌
    if (sev > 0.85 && r.chance(0.35 + R.strict / 300)) { card = 'red'; reason.push('严重犯规（危及对手安全）'); }
    else if (!card && sev > 0.6 && r.chance(0.1 + R.strict / 250)) { card = 'yellow'; reason.push('鲁莽的动作'); }
    else if (!card && r.chance(Math.max(0, (R.strict - 40) / 900) + (def.foulsThisMatch || 0) * 0.08)) { card = 'yellow'; reason.push((def.foulsThisMatch || 0) >= 2 ? '屡次犯规' : '严格的出牌尺度'); }
    def.foulsThisMatch = (def.foulsThisMatch || 0) + 1;
    // 有利原则：非禁区、非红牌、进攻方仍在推进且附近有队友
    const mates = MG.onPitch(S, att.team).filter(m => m !== att && Math.hypot(m.x - att.x, m.y - att.y) < 12).length;
    const canAdv = !inBox && card !== 'red' && MG.prog(att.team, att.x) > 50 && mates >= 1 && sev < 0.75 && ev.kind !== 'tactical';
    if (canAdv && r.chance(0.25 + R.judge / 220)) {
      S.refStats.advantage++;
      rec(S, { call: 'advantage', def: def.ref.short, att: att.ref.short, card, reason: `有利原则：${att.ref.short} 一方仍有进攻机会` + (card ? `（${card === 'red' ? '红牌' : '黄牌'}在死球时补出：${reason.join('、')}）` : '') });
      return { call: 'advantage', card, inBox, dogso, reason: '有利原则' };
    }
    rec(S, { call: inBox ? 'penalty' : 'foul', def: def.ref.short, att: att.ref.short, card, reason: (inBox ? '禁区内犯规 → 点球' : '直接任意球') + (reason.length ? '；' + reason.join('、') : '') });
    return { call: 'foul', card, penalty: inBox, inBox, dogso, reason: reason.join('、') };
  }
  // 干净的身体对抗/抢断，裁判也可能误判为犯规（规则理解差、主场压力）
  function judgeClean(S, def, att) {
    const R = S.ref;
    const pWrong = clamp((100 - R.rules) / 1600 + (100 - R.judge) / 2400 + crowd(S, att.team) * 0.1, 0, 0.08);
    if (!S.rng.chance(pWrong)) return { call: 'none' };
    S.refStats.wrong++;
    const inBox = MG.inBox(att.team, att.x, att.y);
    rec(S, { call: inBox ? 'penalty' : 'foul', truth: 'clean', def: def.ref.short, att: att.ref.short, reason: `误判：${def.ref.short} 的抢断干净，但裁判判罚犯规（规则理解 ${R.rules}）` });
    return { call: 'foul', wrong: true, penalty: inBox, inBox, reason: '误判' };
  }
  // ======= VAR 复核（现代规则模式） =======
  // 点球：误判点球会被推翻；红牌：误判红牌改为黄牌；进球：越位/前序犯规会被取消
  function varPenalty(S, decision) {
    if (S.rules !== 'modern' || !decision.penalty) return decision;
    S.refStats.var++;
    if (decision.wrong && S.rng.chance(0.88)) {
      S.refStats.varOverturn++;
      rec(S, { call: 'var', reason: 'VAR 复核：防守球员先触球，取消点球，坠球恢复比赛' });
      return Object.assign({}, decision, { call: 'none', penalty: false, varOverturned: true });
    }
    rec(S, { call: 'var', reason: 'VAR 复核：维持点球判罚' });
    return decision;
  }
  function varMissedPenalty(S, def, att) {
    // 禁区内明显犯规被漏判时，VAR 有机会介入改判
    if (S.rules !== 'modern') return false;
    if (!S.rng.chance(0.7)) return false;
    S.refStats.var++; S.refStats.varOverturn++;
    rec(S, { call: 'var', reason: `VAR 介入：${def.ref.short} 对 ${att.ref.short} 的犯规被漏判，主裁判观看回放后改判点球` });
    return true;
  }
  // 助理裁判越位判罚：小于 0.7 米的越位可能被漏看；接近越位线的合法位置也可能被误举旗
  function offsideCall(S, rec2, trueOff, margin) {
    const R = S.ref, r = S.rng;
    const close = Math.abs(margin) < 0.7;
    if (!close) return trueOff;
    const err = clamp((100 - R.obs) / 220 + 0.05, 0.05, 0.35) * (1 - Math.abs(margin) / 0.7);
    if (r.chance(err)) {
      if (trueOff) { S.hiddenOffside = { id: rec2.id, team: rec2.team, margin: +margin.toFixed(2), at: S.clock }; rec(S, { call: 'none', truth: 'offside', reason: `助理裁判漏判越位（${rec2.ref.short} 越位 ${margin.toFixed(2)} 米）` }); return false; }
      rec(S, { call: 'offside', truth: 'onside', reason: `助理裁判误判越位（${rec2.ref.short} 实际在越位线内 ${(-margin).toFixed(2)} 米）` }); S.refStats.wrong++; return true;
    }
    return trueOff;
  }
  // 进球复核：同一次进攻中存在被漏判的越位 → 取消进球
  function varGoal(S, team) {
    if (S.rules !== 'modern') { S.hiddenOffside = null; return { stand: true }; }
    const h = S.hiddenOffside;
    S.hiddenOffside = null;
    S.refStats.var++;
    if (h && h.team === team && S.clock - h.at < 40) {
      S.refStats.varOverturn++;
      rec(S, { call: 'var', reason: `VAR 复核：进攻中 ${S.P[h.id].ref.short} 越位 ${h.margin} 米，进球无效` });
      return { stand: false, reason: `越位 ${h.margin} 米` };
    }
    rec(S, { call: 'var', reason: 'VAR 复核：进球有效' });
    return { stand: true };
  }
  // 手球：封堵射门时手臂位置
  function handball(S, blocker, shooter) {
    const r = S.rng;
    if (!MG.inBox(shooter.team, blocker.x, blocker.y)) return false;
    if (!r.chance(0.06)) return false;
    const seen = r.chance(0.55 + S.ref.obs / 300);
    if (seen) { rec(S, { call: 'penalty', def: blocker.ref.short, reason: `${blocker.ref.short} 手臂扩大防守面积封堵射门 → 手球点球` }); return true; }
    if (varMissedPenalty(S, blocker, shooter)) return true;
    rec(S, { call: 'none', truth: 'handball', reason: `疑似手球未判（${blocker.ref.short}）` });
    return false;
  }
  const KIND_CN = { tackle: '抢断犯规', slide: '滑铲犯规', pull: '拉拽', push: '推人', tactical: '战术犯规', press: '上抢犯规', block: '阻挡', shove: '身体对抗犯规' };
  // Signed depth is measured from the back edge of the line to the ball centre.
  function hawkeye(depth, radius = .11) {
    if (!Number.isFinite(depth) || !(radius > 0 && Number.isFinite(radius))) throw RangeError('门线数据异常');
    return { crossed: depth > radius, mm: Math.round((depth-radius)*1000) };
  }
  function reviewShot(out) {
    if (!out.save || !out.setup || !Number.isFinite(out.save.px)) return null;
    // Only shots already classified as inside the goal mouth reach this point.
    // Project a loose save until the keeper arrests its forward motion.
    const s=out.setup, sc=out.save;
    const delay=out.result==='fumble'?.085:out.result==='parryDanger'?.045:out.result==='catch'?.012:0;
    if(out.result==='goal')return null;
    const depth=
      Math.max(0,delay)*s.v - Math.abs(s.gx-sc.px);
    if(depth < -.45) return null;
    return hawkeye(depth);
  }
  NX.Referee = { hawkeye, reviewShot, ATTR, normalize, gen, setup, judgeFoul, judgeClean, varPenalty, varMissedPenalty, offsideCall, varGoal, handball, KIND_CN };
})(globalThis.NX = globalThis.NX || {});
