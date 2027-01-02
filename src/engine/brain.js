// 多层级比赛 AI（v2）
//  第一层  球队战略 AI   strategy()：比分/时间/体力/实力差/对手战术/球权状态 → 全队策略
//  第二层  战术小组 AI   assign()  ：后防线/中场/前场/左右路/临时逼抢小组的协同与职责分配
//  第三层  球员个人 AI   choose()  ：每名球员基于画像权重、空间分析与行为惯性选择行为计划
//  第四层  动作执行      tick()    ：在每次行动消耗的真实比赛时间内，按行为计划连续移动（受速度/体力/时间限制）
// 决策与动画分离：tick() 只修改位置并输出带时间戳的动画轨迹。
(function (NX) {
  'use strict';
  const { clamp, dist } = NX.U;
  const MG = NX.MG, SP = NX.Space;
  const L = 105, W = 68;
  const fam = m => NX.M.FAMILY[m.ref.pos];
  const isKeeper = m => m.ref.pos === 'GK' || m.slotRole === 'GK';
  const isFB = m => ['LB', 'RB'].includes(m.slotRole) || (fam(m) === 'D' && (m.anchorFy < 0.25 || m.anchorFy > 0.75));
  const BEH_CN = { hold: '保持阵型', support: '接应持球者', findSpace: '寻找空位', width: '拉开宽度', runInBehind: '贴身反越位前插', overlap: '套边', cutInside: '内切肋部', dropDeep: '回撤接球', boxAttack: '包抄禁区', edgeBox: '禁区弧顶抢第二落点', restDef: '留守保护', coverFB: '补位边后卫', coverCB: '补位中卫', giveAndGo: '传切前插', receive: '跑向接球点', cmd: '执行指令（教练/玩家）',
    press: '第一防守人·施压', cover: '第二防守人·协防', blockLane: '第三防守人·封堵线路', mark: '盯防', zone: '区域站位', holdLine: '保持防线', recover: '回追', protectBox: '保护禁区', counterPress: '丢球后反抢', coverGoal: '回撤保护球门', contain: '延缓（保持距离）', keeper: '门将站位', restart: '定位球站位' };
  const SPRINT = new Set(['press', 'counterPress', 'recover', 'runInBehind', 'overlap', 'giveAndGo', 'receive', 'coverGoal']);
  const JOG = new Set(['hold', 'zone', 'restDef', 'width', 'holdLine', 'keeper']);

  function init(S) {
    S.clock = 0; S.possSince = 0; S.lastPoss = S.poss; S.spaceVer = 1; S.patterns = {}; S.decisions = {}; S.brainStats = { switches: 0, autoMoves: 0 };
    for (const m of Object.values(S.P)) setup(S, m);
    S.teams.forEach((T, i) => { T.strat = strategy(S, i); });
  }
  function setup(S, m) {
    const T = S.teams[m.team], sl = T.slots[m.slot] || T.slots[1];
    m.slotRole = sl ? sl[0] : m.ref.pos; m.anchorFx = sl ? sl[1] : 0.4; m.anchorFy = sl ? sl[2] : 0.5;
    m.prof = NX.Profiles.make(m); m.plan = null; m.distRun = 0;
  }

  // ======================= 第一层：球队战略 =======================
  function strategy(S, t) {
    const T = S.teams[t], O = S.teams[1 - t];
    const diff = T.score - O.score, min = S.minute;
    const on = MG.onPitch(S, t), onO = MG.onPitch(S, 1 - t);
    const avg = a => a.reduce((x, m) => x + m.ref.ovr, 0) / Math.max(1, a.length);
    const gap = avg(on) - avg(onO);
    const sta = on.reduce((x, m) => x + m.stamina, 0) / Math.max(1, on.length);
    const tac = T.tactics;
    let mode = 'balanced', inMode = 'midBlock';
    const level = { casual: 0, normal: 1, hard: 2, expert: 3, legend: 4 }[T.difficulty || S.difficulty] ?? 1;
    const aware = T.ctrl === 'human' || level >= 1;
    if (tac.passing === 'short' && tac.tempo <= 3) mode = 'possession';
    else if (tac.counter || tac.template === 'lowblock') mode = 'counter';
    else if (tac.passing === 'long') mode = 'longBall';
    else if (tac.tempo >= 4) mode = 'fastAttack';
    if (aware) {
      // 针对对手：对手防守窄 → 边路；对手高防线 → 打身后/长传；对手低位 → 中路渗透+外围倒脚
      if (level >= 3 && !((NX.AI.LP[T.difficulty || S.difficulty] || {}).noAdapt)) { if (O.tactics.defWidth <= 2) mode = 'wingPlay'; else if (O.tactics.line >= 4) mode = 'longBall'; else if (O.tactics.line <= 2 && mode !== 'counter') mode = 'centralPenetration'; }
      if (gap < -5 && level >= 2 && mode !== 'possession') mode = 'counter';
      if (min >= 75 && diff < 0) mode = 'allOut';
      else if (min >= 78 && diff > 0) mode = sta < 55 ? 'slowDown' : 'solidDefense';
      else if (min >= 60 && diff < 0 && level >= 1) mode = mode === 'counter' ? 'fastAttack' : mode;
    }
    if (tac.press >= 4) inMode = 'highPress'; else if (tac.line <= 2 || mode === 'counter' || mode === 'solidDefense') inMode = 'lowBlock';
    const ins = T.instr || {};
    if (tac.style) { const ST = { fullpress: ['balanced', 'highPress'], midpress: ['balanced', 'midBlock'], bus: ['solidDefense', 'lowBlock'], tiki: ['possession', 'highPress'], vertical: ['fastAttack', 'midBlock'], wings: ['wingPlay', 'midBlock'], central: ['centralPenetration', 'midBlock'], longball: ['longBall', 'midBlock'], timewaste: ['slowDown', 'lowBlock'], allout: ['allOut', 'highPress'], counter: ['counter', 'lowBlock'] }[tac.style]; if (ST) { mode = ST[0]; inMode = ST[1]; } }
    if (ins.pressMore) inMode = 'highPress'; if (ins.protect) { mode = 'solidDefense'; inMode = 'lowBlock'; }
    if (ins.fast && mode === 'balanced') mode = 'fastAttack'; if (ins.slow) mode = 'slowDown';
    if (mode === 'allOut') inMode = 'highPress';
    if (sta < 45 && inMode === 'highPress' && aware) inMode = 'midBlock';
    const W8 = {
      balanced: { risk: .5, direct: .5, width: 1, tempo: 1, restDef: 2 }, possession: { risk: .35, direct: .25, width: 1.05, tempo: .8, restDef: 2 },
      fastAttack: { risk: .6, direct: .7, width: 1, tempo: 1.3, restDef: 2 }, counter: { risk: .55, direct: .85, width: 1.1, tempo: 1.4, restDef: 3 },
      longBall: { risk: .55, direct: .9, width: 1.05, tempo: 1.1, restDef: 2 }, wingPlay: { risk: .5, direct: .5, width: 1.35, tempo: 1, restDef: 2 },
      centralPenetration: { risk: .55, direct: .55, width: .85, tempo: 1, restDef: 2 }, slowDown: { risk: .2, direct: .2, width: 1.1, tempo: .6, restDef: 3 },
      solidDefense: { risk: .3, direct: .5, width: 1, tempo: .9, restDef: 3 }, allOut: { risk: .95, direct: .85, width: 1.1, tempo: 1.4, restDef: 1 },
    }[mode];
    const CN = { balanced: '均衡', possession: '控球', fastAttack: '快速推进', counter: '防守反击', longBall: '长传进攻', wingPlay: '边路进攻', centralPenetration: '中路渗透', slowDown: '拖慢节奏', solidDefense: '稳固防守', allOut: '紧急进攻', highPress: '高位逼抢', midBlock: '中位防守', lowBlock: '低位防守' };
    return Object.assign({ mode, inMode, cn: CN[mode], inCn: CN[inMode], gap: +gap.toFixed(1), sta: Math.round(sta), level }, W8);
  }

  // ======================= 球权状态 =======================
  // 1 本方稳定控球 2 本方快速进攻 3 本方丢失球权 4 本方紧急反抢 5 对方稳定控球 6 对方快速反击 7 本方重新获得球权 8 死球及定位球
  function possState(S, t) {
    if (S.setPiece) return 'dead';
    const since = S.clock - S.possSince;
    const has = S.poss === t;
    const c = NX.Match.carrier(S);
    const ahead = c ? MG.onPitch(S, 1 - c.team).filter(o => MG.prog(c.team, o.x) > MG.prog(c.team, c.x)).length : 10;
    if (has) { if (since < 3) return 'regained'; if (since < 12 && ahead <= 6) return 'fast'; return 'stable'; }
    const T = S.teams[t];
    if (since < 5 && (T.strat.inMode !== 'lowBlock' || MG.prog(t, S.ball.x) > 55)) return 'counterpress';
    if (since < 3) return 'lost';
    if (since < 12 && ahead <= 6) return 'oppCounter';
    return 'oppStable';
  }
  const STATE_CN = { stable: '本方稳定控球', fast: '本方快速进攻', lost: '本方丢失球权', counterpress: '本方紧急反抢', oppStable: '对方稳定控球', oppCounter: '对方快速反击', regained: '本方重新获得球权', dead: '死球/定位球' };
  function onPossession(S, newTeam) {
    if (S.lastPoss === newTeam) return;
    S.lastPoss = newTeam; S.possSince = S.clock; S.gkLoop = 0;
    // 球权变化后立即取消已失去意义的旧行为
    for (const m of Object.values(S.P)) { if (m.plan && m.plan.beh !== 'cmd') m.plan = null; if (m.team === newTeam) m.markOn = null; }
    SP.invalidate(S);
  }

  // ======================= 动态阵型锚点 =======================
  function lineHeight(S, t) { // 本方后防线距本方底线的距离
    const T = S.teams[t], st = T.strat, tac = T.tactics;
    const ballP = MG.prog(t, S.ball.x);
    let h = st.inMode === 'highPress' ? 42 : st.inMode === 'lowBlock' ? 18 : 30;
    h += (tac.line - 3) * 4;
    if (T.lineShift && S.clock < T.lineShift.until) h += T.lineShift.v;           // 门将/技能指挥防线
    const ins = T.instr || {};
    if (ins.push) h += 6; if (ins.drop) h -= 6; if (ins.protect) h -= 4;
    h = Math.min(h, Math.max(10, ballP - 6));       // 防线不能高过足球太多
    h = Math.max(h, Math.min(ballP - 35, 50));      // 球在前场时整体前压
    h = clamp(h, 6, 55);
    // 防线整体移动有惯性：小幅变化不调整（避免随每次传球前后抖动）
    if (T._lh != null && Math.abs(h - T._lh) < 2.5 && S.poss !== t) return T._lh;
    T._lh = h; return h;
  }
  function anchor(S, m) {
    const t = m.team, T = S.teams[t], tac = T.tactics, st = T.strat;
    const fx = m.anchorFx, fy = m.anchorFy, ballP = MG.prog(t, S.ball.x), by = S.ball.y;
    let px, py;
    if (m.slotRole === 'GK') return null;
    if (S.poss === t) {
      const phase = ballP < 40 ? 'build' : ballP < 70 ? 'progress' : 'final';
      const base = { build: 10, progress: 20, final: 32 }[phase] + (tac.line - 3) * 2;
      px = base + fx * 66;
      if (phase !== 'build' && isFB(m) && m.prof.overlap > 0.7 && tac.width >= 3) px += 8;          // 边后卫压上
      if (phase === 'build' && m.slotRole === 'CDM' && tac.passing === 'short') { px = base + 4; }      // 后腰回撤到中卫之间（3-2-5 / 2-3-5）
      const wMul = (0.8 + tac.width * 0.055) * st.width;
      py = W / 2 + (fy - 0.5) * W * wMul;
      if (['LW', 'RW', 'LM', 'RM'].includes(m.slotRole) && m.prof.cutInside > 1.2 && phase === 'final') py = W / 2 + (fy - 0.5) * W * 0.55; // 内切型边锋进入肋部
      py += (by - W / 2) * 0.12;
      const ins = T.instr || {};
      if (ins.push) px += 5; if (ins.drop) px -= 5;
      if (ins.left || ins.right) { const side = (ins.left ? -1 : 1) * (t === 0 ? 1 : -1); py += side * 7; } // 进攻方向的左/右路
    } else {
      const lh = lineHeight(S, t);
      const span = st.inMode === 'lowBlock' ? 28 : st.inMode === 'highPress' ? 38 : 33;
      let f = fx;
      if (['LW', 'RW'].includes(m.slotRole) && !tac.counter && st.inMode !== 'highPress') f -= 0.2;   // 4-5-1 回收
      px = lh - 2 + Math.max(0, f - 0.17) / 0.6 * span;
      if (fam(m) === 'D') px = lh;                                                                     // 后防线保持一条线
      if (tac.counter && fam(m) === 'A') px = Math.max(px, 45);                                       // 反击：前锋留在前场
      const comp = 0.5 + tac.defWidth * 0.06;
      py = W / 2 + (fy - 0.5) * W * comp + (by - W / 2) * 0.35;
      if (tac.coverFlank && fx < 0.54) py += (tac.coverFlank === 'right' ? 1 : -1) * (t === 0 ? 1 : -1) * 4;
    }
    const x = t === 0 ? clamp(px, 2, L - 2) : L - clamp(px, 2, L - 2);
    return { x, y: clamp(py, 2, W - 2) };
  }

  // ======================= 第二层 + 第三层：职责分配与行为选择 =======================
  function dangerOf(S, team, m) { const sp = SP.build(S, team); const c = SP.cellAt(sp, m.x, m.y); return c.value * (0.4 + 0.6 * c.control) + (MG.inBox(team, m.x, m.y) ? 0.08 : 0); }
  function setPlan(S, m, beh, target, dur, reason, extra) {
    const prev = m.plan;
    if (prev && prev.beh !== beh) S.brainStats.switches++;
    m.plan = Object.assign({ beh, target, since: S.clock, until: S.clock + dur, reason, cn: BEH_CN[beh] || beh }, extra || {});
  }
  function planValid(S, m) {
    const p = m.plan; if (!p) return false;
    if (p.beh === 'cmd') return S.clock < p.until;
    if (S.clock >= p.until) return false;
    if (p.target && Math.hypot(p.target.x - m.x, p.target.y - m.y) < 1.2 && !['mark', 'press', 'cover', 'blockLane', 'holdLine', 'zone', 'hold', 'keeper'].includes(p.beh)) return false; // 已到达
    return true;
  }
  function assign(S) {
    const c = NX.Match.carrier(S);
    for (const t of [0, 1]) {
      const T = S.teams[t];
      if (!T._stratAt || S.clock - T._stratAt > 30) { T.strat = strategy(S, t); T._stratAt = S.clock; }
      T.pstate = possState(S, t);
    }
    if (S.setPiece) return;
    if (!c) return;
    assignAttack(S, c.team, c);
    assignDefense(S, 1 - c.team, c);
  }
  function behTarget(S, m, beh, c) {
    const t = m.team, a = anchor(S, m) || { x: m.x, y: m.y };
    const gx = MG.goalX(t), dir = t === 0 ? 1 : -1;
    const sp = SP.build(S, t);
    const mates = MG.onPitch(S, t).filter(o => o !== m);
    const crowd = (x, y) => mates.reduce((s, o) => { const d = Math.hypot(o.x - x, o.y - y); return s + (d < 7 ? (7 - d) / 7 : 0); }, 0);
    const laneOpen = (x, y) => { const P0 = { x: c.x, y: c.y }, P1 = { x, y }; let k = 1; for (const o of MG.opps(S, c)) { const s = NX.U.segDist(o, P0, P1); if (s.t > 0.1 && s.d < 3) k *= s.d / 3; } return k; };
    switch (beh) {
      case 'hold': case 'restDef': {
        if (beh === 'restDef') { const back = Math.max(MG.prog(t, c.x) - 32, 14); const x = t === 0 ? Math.min(a.x, back) : Math.max(a.x, L - back); return { x, y: a.y * 0.6 + W / 2 * 0.4 }; }
        return a;
      }
      case 'support': {
        const best = SP.bestSpace(S, t, (c.x + a.x) / 2, (c.y + a.y) / 2, 14, (cell, d) => { const dc = Math.hypot(cell.x - c.x, cell.y - c.y); if (dc < 7 || dc > 22) return -9; return cell.control * 0.6 + laneOpen(cell.x, cell.y) * 0.8 - crowd(cell.x, cell.y) * 0.4 - Math.hypot(cell.x - a.x, cell.y - a.y) / 40 + cell.value * 2; });
        return best ? { x: best.x, y: best.y } : a;
      }
      case 'findSpace': {
        const best = SP.bestSpace(S, t, a.x + dir * 6, a.y, 14, cell => (cell.offside ? -9 : cell.value * 3 * cell.control + cell.control * 0.3 - crowd(cell.x, cell.y) * 0.5 - Math.hypot(cell.x - a.x, cell.y - a.y) / 45));
        return best ? { x: best.x, y: best.y } : a;
      }
      case 'width': return { x: a.x, y: m.anchorFy < 0.5 ? 3 : W - 3 };
      case 'runInBehind': {
        const off = sp.offLine; const x = t === 0 ? off - 0.6 : L - off + 0.6;
        return { x, y: clamp(m.y + (W / 2 - m.y) * 0.15, 6, W - 6), behind: { x: t === 0 ? Math.min(L - 6, off + 10) : Math.max(6, L - off - 10), y: clamp(m.y + (W / 2 - m.y) * 0.25, 6, W - 6) } };
      }
      case 'overlap': { const wing = mates.find(o => ['LW', 'LM', 'RW', 'RM'].includes(o.slotRole) && Math.abs(o.anchorFy - m.anchorFy) < 0.3); const bx = wing ? wing.x + dir * 8 : a.x + dir * 18; return { x: clamp(bx, 3, L - 3), y: m.anchorFy < 0.5 ? 4 : W - 4 }; }
      case 'cutInside': return { x: clamp(a.x + dir * 4, 3, L - 3), y: m.anchorFy < 0.5 ? 22 : W - 22 };
      case 'dropDeep': { const off = sp.offLine; const x = t === 0 ? off - 16 : L - off + 16; return { x, y: clamp(m.y + (W / 2 - m.y) * 0.5, 8, W - 8) }; }
      case 'boxAttack': { const slot = m._boxSlot || 0; const near = c.y < W / 2 ? 1 : -1; const ys = [W / 2 - near * 4.5, W / 2, W / 2 + near * 6]; return { x: gx - dir * [5.5, 10, 6.5][slot], y: ys[slot] }; }
      case 'edgeBox': return { x: gx - dir * 19, y: W / 2 + (m.anchorFy - 0.5) * 18 };
      case 'coverFB': { const fb = mates.find(o => o.id === m._coverFor); const fa = (fb && anchor(S, fb)) || a; return { x: (fa.x + a.x) / 2 - dir * 4, y: fa.y * 0.7 + W / 2 * 0.3 }; }
      case 'coverCB': return { x: t === 0 ? Math.max(8, Math.min(a.x, MG.prog(t, c.x) - 12)) : Math.min(L - 8, Math.max(a.x, L - MG.prog(t, c.x) + 12)), y: W / 2 };
      case 'giveAndGo': { const best = SP.bestSpace(S, t, m.x + dir * 11, m.y + (W / 2 - m.y) * 0.2, 10, cell => (cell.offside ? -9 : cell.value * 3 + cell.control)); return best ? { x: best.x, y: best.y } : { x: m.x + dir * 10, y: m.y }; }
    }
    return a;
  }
  function assignAttack(S, t, c) {
    const T = S.teams[t], st = T.strat, ps = T.pstate;
    const players = MG.onPitch(S, t).filter(m => m !== c && !isKeeper(m));
    const cp = MG.prog(t, c.x);
    const wide = c.y < 18 || c.y > W - 18;
    const finalThird = cp > 68;
    const fast = ps === 'fast' || ps === 'regained';
    // 1. 留守人数（战略决定）
    const restN = st.restDef;
    const restCands = players.slice().sort((a, b) => (b.prof.restDef - a.prof.restDef) * 2 + (MG.prog(t, a.x) - MG.prog(t, b.x)) / 20);
    const rest = new Set(restCands.slice(0, restN).map(m => m.id));
    // 2. 禁区包抄名额（边路传中机会）
    let boxSlots = 0;
    const decided = [];
    const space = S.fast ? null : SP.build(S, t);
    for (const m of players) {
      if (m.plan && (m.plan.beh === 'cmd' || m.plan.order) && planValid(S, m)) continue; // 玩家指令优先
      if (m.plan && (m.plan.beh === 'receive' || m.plan.beh === 'giveAndGo') && planValid(S, m)) continue;
      const pr = m.prof;
      const ctx = {
        hold: 0.35, restDef: rest.has(m.id) ? 3 : 0,
        support: Math.hypot(m.x - c.x, m.y - c.y) < 25 ? 0.9 * pr.support : 0.25 * pr.support,
        findSpace: 0.8 * pr.findSpace * (finalThird ? 1.1 : 1),
        width: wide && Math.abs(m.y - c.y) < 20 ? 0.1 : 0.7 * pr.width * st.width,
        runInBehind: (cp > 40 ? 1 : 0.4) * pr.runInBehind * (fast ? 1.5 : 1) * st.direct * 1.4,
        overlap: isFB(m) && cp > 40 && Math.abs(c.y - m.y) < 30 ? 1.0 * pr.overlap * st.width : 0,
        cutInside: ['LW', 'RW', 'LM', 'RM'].includes(m.slotRole) ? 0.8 * pr.cutInside * (finalThird ? 1.2 : 0.8) : 0,
        dropDeep: (['ST', 'CF', 'CAM', 'CM', 'CDM'].includes(m.slotRole) ? 0.6 : 0.1) * pr.dropDeep * (cp < 45 ? 1.3 : 0.8),
        boxAttack: finalThird && wide && fam(m) !== 'D' ? 1.3 * pr.boxAttack : finalThird ? 0.35 * pr.boxAttack : 0,
        edgeBox: finalThird && fam(m) === 'M' ? 0.75 * pr.edgeBox : 0,
      };
      if (space && !rest.has(m.id)) for (const behavior of ['support', 'findSpace', 'runInBehind', 'overlap']) {
        if (!ctx[behavior]) continue;
        const target = behTarget(S, m, behavior, c);
        if (!target) continue;
        const control = SP.cellAt(space, target.x, target.y).control;
        ctx[behavior] *= 0.8 + 0.4 * control;
      }
      if (st.mode === 'possession') { ctx.support *= 1.3; ctx.dropDeep *= 1.2; ctx.runInBehind *= 0.7; }
      if (st.mode === 'counter' || st.mode === 'fastAttack' || st.mode === 'longBall') { ctx.runInBehind *= 1.35; ctx.support *= 0.85; }
      if (st.mode === 'wingPlay') { ctx.width *= 1.4; ctx.overlap *= 1.3; ctx.boxAttack *= 1.2; }
      if (st.mode === 'centralPenetration') { ctx.cutInside *= 1.3; ctx.findSpace *= 1.2; ctx.width *= 0.7; }
      if (st.mode === 'allOut') { ctx.boxAttack *= 1.4; ctx.runInBehind *= 1.2; }
      if (st.mode === 'slowDown') { ctx.support *= 1.3; ctx.runInBehind *= 0.5; ctx.hold = 0.7; }
      const ins = T.instr || {};
      if (ins.fbOverlap && isFB(m)) ctx.overlap = (ctx.overlap || 0.6) * 1.9;
      if (ins.wingIn && ['LW', 'RW', 'LM', 'RM'].includes(m.slotRole)) ctx.cutInside = (ctx.cutInside || 0.5) * 1.9;
      if (ins.stDrop && ['ST', 'CF'].includes(m.slotRole)) ctx.dropDeep = (ctx.dropDeep || 0.4) * 2;
      if (ins.dmDrop && m.slotRole === 'CDM') ctx.restDef = Math.max(ctx.restDef || 0, 2.5);
      if (ins.fast) { ctx.runInBehind *= 1.3; ctx.support *= 0.85; }
      if (ins.slow) { ctx.support *= 1.3; ctx.runInBehind *= 0.6; }
      if (fam(m) === 'D' && !isFB(m) && ins.cbJoin) { ctx.findSpace = 0.5; ctx.hold = 0.5; }
      else if (fam(m) === 'D' && !isFB(m)) { ctx.runInBehind = 0; ctx.boxAttack *= cp > 85 ? 1 : 0; ctx.cutInside = 0; ctx.width = 0; ctx.findSpace *= 0.3; ctx.hold = 1.2; }
      if (m.stamina < 30) { for (const k of ['runInBehind', 'overlap', 'boxAttack']) ctx[k] *= 0.4; ctx.hold += 0.4; }
      // 行为惯性：未到期且仍有意义的计划保持不变（承诺）；只有计划到期、目标达成或行为失去意义时才重新决策
      const cur = planValid(S, m) ? m.plan.beh : null;
      if (cur && ctx[cur] != null && ctx[cur] > 0.15 && !(cur === 'restDef' && !rest.has(m.id))) { decided.push({ m, best: cur, scores: m.plan.scores || {}, cur, kept: true }); continue; }
      const noise = (1.15 - pr.iq) * 0.35;
      let best = null, bv = -1;
      const scores = {};
      for (const k in ctx) { let v = ctx[k]; if (!v) continue; v *= 1 + S.rng.normal(0, noise); if (cur === k) v += 0.45; else if (cur) v -= 0.2; scores[k] = +v.toFixed(2); if (v > bv) { bv = v; best = k; } }
      decided.push({ m, best: best || 'hold', scores, cur });
    }
    // When wide/long efforts repeatedly underperform, send a runner
    // between the centre backs earlier. Keep two outlets and rest defence.
    const finish=T.ctrl==='ai' && T.scout?.lesson?.finish;
    if(finish>.15 && cp>50 && st.mode!=='slowDown'){
      const forwards=decided.filter(d=>fam(d.m)==='A' && !rest.has(d.m.id) &&
        d.m.stamina>=30 && d.best!=='boxAttack')
        .sort((a,b)=>Math.abs(a.m.y-W/2)-Math.abs(b.m.y-W/2));
      for(const d of forwards.slice(0,finish>.55?2:1)){
        d.best=cp>=68?'boxAttack':'runInBehind';
      }
    }
    // 3. 小组协同
    const byBeh = b => decided.filter(d => d.best === b);
    // 包抄人数限制为 3，分配近门柱/点球点/远门柱
    byBeh('boxAttack').sort((a, b) => b.scores.boxAttack - a.scores.boxAttack).forEach((d, i) => { if (i < 3) d.m._boxSlot = i; else d.best = 'edgeBox'; });
    // 套边 → 同侧边锋内切，最近的后腰/中场补位边后卫
    for (const d of byBeh('overlap')) {
      const wing = decided.find(o => ['LW', 'LM', 'RW', 'RM'].includes(o.m.slotRole) && Math.abs(o.m.anchorFy - d.m.anchorFy) < 0.3);
      if (wing && wing.best === 'width') wing.best = 'cutInside';
      const cov = decided.filter(o => ['CDM', 'CM'].includes(o.m.slotRole) && o.best !== 'boxAttack').sort((a, b) => dist(a.m, d.m) - dist(b.m, d.m))[0];
      if (cov) { cov.best = 'coverFB'; cov.m._coverFor = d.m.id; }
    }
    // 中锋回撤 → 一名边锋前插身后
    if (byBeh('dropDeep').some(d => ['ST', 'CF'].includes(d.m.slotRole))) { const w = decided.filter(o => ['LW', 'RW'].includes(o.m.slotRole)).sort((a, b) => (b.scores.runInBehind || 0) - (a.scores.runInBehind || 0))[0]; if (w) w.best = 'runInBehind'; }
    // 中卫带球推进 → 后腰补位
    if (fam(c) === 'D' && !isFB(c) && cp > 30) { const cdm = decided.find(o => o.m.slotRole === 'CDM'); if (cdm) cdm.best = 'coverCB'; }
    // 保证持球人附近至少有两个接应点
    const near = decided.filter(d => d.best === 'support').length;
    if (near < 2) decided.filter(d => !['restDef', 'boxAttack', 'coverCB', 'coverFB'].includes(d.best) && fam(d.m) === 'M').sort((a, b) => dist(a.m, c) - dist(b.m, c)).slice(0, 2 - near).forEach(d => { d.best = 'support'; });
    if (wide && cp>83) {
      // Leave a trailing midfielder open for the cutback without vacating rest defence.
      const trail=decided.filter(o=>fam(o.m)==='M' && !rest.has(o.m.id) &&
        ['support','hold','findSpace','dropDeep'].includes(o.best))
        .sort((a,b)=>dist(a.m,c)-dist(b.m,c))[0];
      if(trail)trail.best='edgeBox';
    }
    // 生成计划
    for (const d of decided) {
      const m = d.m;
      if (d.cur === d.best && planValid(S, m)) {
        // 空间搜索代价较高：同一计划的目标点每 2 秒（或持球人移动较远时）才重新计算
        const cm = m.plan._cpos; if (S.clock - (m.plan._tAt || 0) < 1 && cm && Math.abs(cm[0] - c.x) + Math.abs(cm[1] - c.y) < 4) continue;
        m.plan._tAt = S.clock; m.plan._cpos = [c.x, c.y];
        const nt = behTarget(S, m, d.best, c), ot = m.plan.target;
        if (ot && ['support', 'findSpace', 'dropDeep', 'edgeBox', 'coverFB', 'coverCB'].includes(d.best)) { const k = Math.hypot(nt.x - ot.x, nt.y - ot.y) < 5 ? 0.25 : 0.5; m.plan.target = Object.assign({}, nt, { x: ot.x + (nt.x - ot.x) * k, y: ot.y + (nt.y - ot.y) * k }); }
        else m.plan.target = nt;
        continue;
      }
      const dur = { runInBehind: 9, overlap: 10, boxAttack: 8, cutInside: 8, dropDeep: 6, support: 5, findSpace: 7, width: 9, restDef: 12, hold: 6, edgeBox: 8, coverFB: 10, coverCB: 8 }[d.best] || 6;
      setPlan(S, m, d.best, behTarget(S, m, d.best, c), dur, reasonOf(d.best, m, c), { scores: d.scores });
    }
  }
  function reasonOf(beh, m, c) {
    return { support: `为持球的 ${c.ref.short} 提供安全传球线路`, findSpace: '在防线之间寻找无人控制的区域', width: '拉开宽度扯动对方防线', runInBehind: '在越位线上等待时机打身后', overlap: '从边路外侧套上制造人数优势', cutInside: '内切到肋部创造射门/直塞角度', dropDeep: '回撤到线间接球，拉出中卫', boxAttack: '传中机会出现，包抄禁区', edgeBox: '准备争抢禁区弧顶第二落点', restDef: '保持后场人数，预防反击', hold: '当前位置已经合理，保持阵型', coverFB: '边后卫套边后补位其身后空当', coverCB: '中卫前插后补位' }[beh] || '';
  }
  function assignDefense(S, t, c) {
    const T = S.teams[t], st = T.strat, ps = T.pstate;
    const defs = MG.onPitch(S, t).filter(m => !isKeeper(m) && !(m.plan && (m.plan.beh === 'cmd' || m.plan.order) && planValid(S, m)));
    const ownGoalX = t === 0 ? 0 : L;
    const cDist = Math.hypot(c.x - ownGoalX, c.y - W / 2);
    const tt = m => SP.tReach(m, c.x, c.y) + (fam(m) === 'D' && !isFB(m) && cDist > 30 ? 0.8 : 0) - m.prof.pressEager * 0.25 - (m.plan && ['press', 'counterPress', 'contain'].includes(m.plan.beh) ? 0.45 : m.plan && m.plan.beh === 'cover' ? 0.2 : 0);
    const order = defs.slice().sort((a, b) => tt(a) - tt(b));
    const used = new Set();
    const plan = (m, beh, target, dur, reason, extra) => { used.add(m.id); if (m.plan && m.plan.beh === beh && planValid(S, m) && beh !== 'press') { m.plan.target = target; return; } setPlan(S, m, beh, target, dur, reason, extra); };
    const goalSide = (k, off = 0) => { const dx = ownGoalX - c.x, dy = W / 2 - c.y, d = Math.hypot(dx, dy) || 1; return { x: c.x + dx / d * k, y: c.y + dy / d * k + off }; };
    // 反抢 / 第一防守人
    const counter = ps === 'counterpress';
    const low = st.inMode === 'lowBlock' && cDist > 38;
    const first = order[0];
    // Coaches who repeatedly conceded central chances close the shooting
    // angle first. Preserve the wide trap further away from goal.
    const screen=T.ctrl==='ai' ? T.scout?.lesson?.screen||0 : 0;
    const block=screen*clamp((34-cDist)/10,0,1);
    if (first) {
      if (low && !counter) plan(first, 'contain', goalSide(4.5), 3, '低位防守：延缓推进，不轻易上抢');
      else plan(first, counter ? 'counterPress' : 'press', goalSide(1.6+block*.4, (c.y < W / 2 ? -1 : 1) * 0.8*(1-block)), counter ? 4 : 3, counter ? '刚丢球，立即反抢' : '离持球人最近，负责施压并逼向边路');
    }
    if (order[1]) plan(order[1], counter ? 'counterPress' : 'cover', counter ? goalSide(3) : goalSide(7.5-3*block, (W / 2 - c.y) * 0.1*(1-block)), 4, counter ? '协同反抢' : '在第一防守人身后协防，防止被直接突破');
    // 第三防守人：封堵最危险的传球线路
    const threats = MG.onPitch(S, c.team).filter(o => o !== c && !isKeeper(o)).map(o => ({ o, v: dangerOf(S, c.team, o) })).sort((a, b) => b.v - a.v);
    if(cDist<29 && Math.abs(c.y-W/2)>10){
      // Cover the passing lane to the late runner rather than sending both defenders wide.
      const runner=threats.find(({o})=>Math.abs(o.y-W/2)<10 && Math.abs(o.x-ownGoalX)<21);
      if(runner && order[1] && !counter){
        const o=runner.o;
        plan(order[1],'blockLane',{x:o.x*.72+c.x*.28,y:o.y*.72+c.y*.28},2,'封住底线倒三角，保护点球点');
        threats.splice(threats.indexOf(runner),1);
      }
    }
    const third = order.slice(2).find(m => fam(m) !== 'D' || cDist < 30);
    if (third && threats[0]) { const o = threats[0].o; plan(third, 'blockLane', { x: c.x + (o.x - c.x) * 0.5, y: c.y + (o.y - c.y) * 0.5 }, 3, `封堵 ${c.ref.short} → ${o.ref.short} 的传球线路`); }
    // 高位逼抢：团队分工（不是所有人冲向足球）
    //  前锋压迫持球后卫 / 边锋封堵向边后卫的出球线路 / 中场贴住对方后腰 / 其余球员封堵潜在线路
    if ((st.inMode === 'highPress' || (T.tactics.style === 'fullpress')) && MG.prog(c.team, c.x) < (T.tactics.style === 'fullpress' ? 60 : 42)) {
      const oppOn = MG.onPitch(S, c.team).filter(o => o !== c && !isKeeper(o));
      const free = () => defs.filter(m => !used.has(m.id));
      for (const w of free().filter(m => ['LW', 'RW', 'LM', 'RM'].includes(m.slotRole))) {
        const fb = oppOn.filter(o => ['LB', 'RB'].includes(o.slotRole) || (NX.M.FAMILY[o.ref.pos] === 'D' && (o.anchorFy < 0.25 || o.anchorFy > 0.75))).sort((a, b) => Math.abs(a.y - w.y) - Math.abs(b.y - w.y))[0];
        if (fb) plan(w, 'blockLane', { x: c.x + (fb.x - c.x) * 0.55, y: c.y + (fb.y - c.y) * 0.55 }, 4, `高位逼抢：封堵 ${c.ref.short} → 边后卫 ${fb.ref.short} 的出球线路`);
      }
      const dms = oppOn.filter(o => ['CDM', 'CM'].includes(o.slotRole)).sort((a, b) => MG.prog(c.team, a.x) - MG.prog(c.team, b.x));
      for (const cm of free().filter(m => ['CM', 'CDM', 'CAM'].includes(m.slotRole))) {
        const tgt = dms.find(o => !defs.some(d2 => d2 !== cm && d2.markOn === o.id && used.has(d2.id))); if (!tgt) break;
        const dx = (t === 0 ? 0 : L) - tgt.x, dy = W / 2 - tgt.y, dd = Math.hypot(dx, dy) || 1;
        cm.markOn = tgt.id; plan(cm, 'mark', { x: tgt.x + dx / dd * 1.6, y: tgt.y + dy / dd * 1.6 }, 4, `高位逼抢：前移贴住对方中场 ${tgt.ref.short}`, { mark: tgt.id });
      }
      for (const f of free().filter(m => ['ST', 'CF'].includes(m.slotRole))) {
        const cb = oppOn.filter(o => NX.M.FAMILY[o.ref.pos] === 'D').sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
        if (cb) plan(f, 'blockLane', { x: (c.x + cb.x) / 2, y: (c.y + cb.y) / 2 }, 4, `高位逼抢：切断回传给 ${cb.ref.short} 的线路`);
      }
    }
    // 后防线：保持一条线，必要时回追或保护禁区
    const lh = lineHeight(S, t);
    const lineX = t === 0 ? lh : L - lh;
    for (const m of defs) {
      if (used.has(m.id)) continue;
      if (fam(m) === 'D') {
        const a = anchor(S, m) || { x: m.x, y: m.y };
        const behind = MG.prog(t, m.x) > MG.prog(t, c.x) + 4;
        if (behind && (ps === 'oppCounter' || ps === 'lost')) plan(m, 'recover', { x: lineX, y: a.y }, 4, '被打穿身后，冲刺回追到防线');
        else if (cDist < 24) plan(m, 'protectBox', { x: t === 0 ? Math.max(3, Math.min(lineX, 12)) : Math.min(L - 3, Math.max(lineX, L - 12)), y: a.y * 0.6 + W / 2 * 0.4 }, 3, '对方逼近禁区，收缩保护禁区');
        else plan(m, 'holdLine', { x: lineX, y: a.y }, 4, '与其他后卫保持同一条防线（越位线）');
      }
    }
    // 盯人：危险的无人看管球员 → 最近的未分配防守者（保持原有盯人对象，避免频繁换人）
    const man = T.tactics.marking === 'man';
    for (const { o, v } of threats.slice(0, man ? 6 : 5)) {
      const prev = defs.find(m => m.markOn === o.id && !used.has(m.id));
      if (v < (man ? 0.03 : 0.05) * (prev ? 0.55 : 1)) continue; // 已经在盯的人降低阈值（盯人惯性）
      const cand = prev || defs.filter(m => !used.has(m.id) && (fam(m) !== 'D' || MG.inBox(c.team, o.x, o.y) || man)).sort((a, b) => dist(a, o) - dist(b, o))[0];
      if (!cand || dist(cand, o) > (prev ? 28 : 22)) continue;
      // 防止抱团：持球人 10 米内已有 4 名防守者时，不再让第 5 人去盯球附近的接应者（禁区内除外）
      const nearBall = defs.filter(m => used.has(m.id) && Math.hypot(m.plan && m.plan.target ? m.plan.target.x - c.x : 99, m.plan && m.plan.target ? m.plan.target.y - c.y : 99) < 10).length;
      if (nearBall >= 4 && Math.hypot(o.x - c.x, o.y - c.y) < 12 && !MG.inBox(c.team, o.x, o.y)) continue;
      cand.markOn = o.id;
      const k = 1.4 + (1.4 - cand.prof.markTight) * 1.5;
      const dx = ownGoalX - o.x, dy = W / 2 - o.y, d = Math.hypot(dx, dy) || 1;
      if (fam(cand) === 'D' && cand.plan && cand.plan.beh === 'holdLine' && !MG.inBox(c.team, o.x, o.y)) { used.add(cand.id); continue; }
      plan(cand, 'mark', { x: o.x + dx / d * k, y: o.y + dy / d * k }, 5, `盯防危险球员 ${o.ref.short}`, { mark: o.id });
    }
    for (const m of defs) if (!used.has(m.id)) { const a = anchor(S, m) || { x: m.x, y: m.y }; const behind = MG.prog(t, m.x) > MG.prog(t, c.x) + 6; plan(m, behind && ps === 'oppCounter' ? 'recover' : 'zone', a, 4, behind ? '回追到球门侧' : '保持区域站位，压缩空间'); }
  }

  // ======================= 第四层：连续移动执行 =======================
  function intensity(S, m) {
    const b = m.plan ? m.plan.beh : 'hold';
    if (m.stamina < 22) return 0.45;
    if (SPRINT.has(b) || (m.plan && m.plan.sprint)) return 0.95;
    if (JOG.has(b)) return 0.55;
    return 0.75;
  }
  // dt：本次行动消耗的真实比赛时间（秒）。exclude：本次行动的执行者（其位移由动作本身决定）
  function tick(S, dt, exclude, opts) {
    if (dt <= 0) return;
    S.clock += dt;
    if (S.setPiece) return; // 定位球：双方保持定位球站位
    const at0 = S.tickAt || 0;
    if (S.poss !== S.lastPoss) onPossession(S, S.poss);
    SP.invalidate(S);
    assign(S);
    const off = { 0: SP.offLineOf(S, 0), 1: SP.offLineOf(S, 1) };
    S._sepList = MG.onPitch(S, 0).concat(MG.onPitch(S, 1));
    for (const t of [0, 1]) for (const m of MG.onPitch(S, t)) {
      if (exclude && exclude.has(m.id)) continue;
      if (S.ball.owner === m.id) continue;
      if (m.ref.pos === 'GK' || m.slotRole === 'GK') { NX.Keeper.position(S, m, dt); continue; }
      if (!m.plan) continue;
      let tg = m.plan.target;
      if ((m.plan.beh === 'mark' || (m.plan.beh === 'cmd' && m.plan.mark && S.poss !== t)) && S.P[m.plan.mark] && !S.P[m.plan.mark].off) { const o = S.P[m.plan.mark]; const gx = t === 0 ? 0 : L; const dx = gx - o.x, dy = W / 2 - o.y, d = Math.hypot(dx, dy) || 1; tg = { x: o.x + dx / d * 1.8, y: o.y + dy / d * 1.8 }; }
      if (!tg) continue;
      // 目标死区：位置型行为的小幅目标变化不触发移动，避免来回抖动；小距离反向移动直接忽略
      const DB = { holdLine: 1.8, zone: 2, hold: 2, restDef: 2, support: 1.5, width: 2, findSpace: 1.5, edgeBox: 1.5, protectBox: 1.2, coverFB: 1.5, coverCB: 1.5, cover: 1, blockLane: 1 }[m.plan.beh] || 0;
      if (DB && m._tg && Math.hypot(tg.x - m._tg.x, tg.y - m._tg.y) < DB) tg = m._tg; else m._tg = { x: tg.x, y: tg.y };
      if (DB && m._lv) { const dx = tg.x - m.x, dy = tg.y - m.y, dd = Math.hypot(dx, dy); if (dd < 3.5 && (dx * m._lv[0] + dy * m._lv[1]) / (dd * Math.hypot(m._lv[0], m._lv[1]) || 1) < -0.5) continue; }
      const v = SP.speed(m) * intensity(S, m);
      const d = Math.hypot(tg.x - m.x, tg.y - m.y);
      if (d < 0.3) continue;
      // 防守方需要先观察足球再移动：反应延迟由防守意识/预判决定（双方防守时同样适用）
      const react = opts && opts.react && S.poss !== t ? clamp(0.55 - (m.ref.sub.awr || 55) * 0.0035 - (m.prof.laneRead - 1) * 0.15, 0.12, 0.5) : 0;
      const step = Math.min(d, v * Math.max(0, dt - react));
      if (step <= 0) continue;
      let nx = m.x + (tg.x - m.x) / d * step, ny = m.y + (tg.y - m.y) / d * step;
      // 进攻方无球球员守越位纪律（球不在飞向他时）
      if (S.poss === t && S.ballFlightTo !== m.id && m.plan.beh !== 'cmd') {
        const lim = off[t];
        const pr = MG.prog(t, nx), bp = MG.prog(t, S.ball.x);
        const disc = NX.Skills.mod(S, m, 'offsideSmart') > 0 ? 0.1 : 0.3 + (1 - m.prof.iq) * 0.6; // 反越位技能：贴线更紧
        if (pr > lim - disc && pr > bp && pr > L / 2) { const cap = Math.max(bp, lim - disc); nx = t === 0 ? cap : L - cap; }
      }
      // 分离：不与其他球员重叠（保持约 1.3 米身体间距）
      for (const o of S._sepList || []) { if (o === m) continue; const sx = nx - o.x, sy = ny - o.y, sd = Math.hypot(sx, sy); if (sd < 1.3) { const k = (1.3 - sd) / (sd || 1); nx += (sd ? sx : 0.7) * k * 0.6; ny += (sd ? sy : 0.7) * k * 0.6; } }
      nx = clamp(nx, 0.5, L - 0.5); ny = clamp(ny, 0.5, W - 0.5);
      const moved = Math.hypot(nx - m.x, ny - m.y);
      if (moved < 0.05) continue;
      const inten = intensity(S, m);
      const save = clamp(NX.Skills.mod(S, m, 'staminaSave'), 0, 70);
      m.stamina = clamp(m.stamina - moved * (S.poss !== t && S.teams[t].strat && S.teams[t].strat.inMode === 'highPress' ? 1.25 : 1) * (inten > 0.9 ? 0.05 : inten > 0.7 ? 0.028 : 0.015) * (1 - save / 100) * (1.2 - (m.ref.sub.sta || 60) / 250), 0, 100);
      m.distRun += moved; S.brainStats.autoMoves++;
      const fx = m.x, fy = m.y; m.x = nx; m.y = ny; m._lv = [nx - fx, ny - fy];
      if (!S.fast) S.anim.push({ t: 'move', id: m.id, fx, fy, x: nx, y: ny, at: at0, dur: Math.min(dt, Math.max(0.2, moved / v)), auto: true });
    }
    SP.invalidate(S);
  }
  // 回合之间的整体调整（防守阶段结束 / 时间推进时）
  function reshape(S, secs) { tick(S, secs, null); }
  function explain(S, m) {
    const p = m.plan, T = S.teams[m.team];
    return { name: m.ref.name, role: m.slotRole, beh: p ? p.cn : '—', reason: p ? p.reason : '', target: p && p.target ? { x: +p.target.x.toFixed(1), y: +p.target.y.toFixed(1) } : null, held: p ? +(S.clock - p.since).toFixed(1) : 0, left: p ? +Math.max(0, p.until - S.clock).toFixed(1) : 0, scores: p ? p.scores : null, stamina: Math.round(m.stamina), state: STATE_CN[T.pstate] || '', strat: T.strat ? `${T.strat.cn} / ${T.strat.inCn}` : '', run: Math.round(m.distRun), km: S.clock > 0 ? +(m.distRun * S.minute * 60 / S.clock / 1000).toFixed(1) : 0 };
  }
  NX.ENGINE = 'v2';
  NX.Brain = { init, setup, strategy, possState, onPossession, anchor, assign, tick, reshape, setPlan, planValid, lineHeight, explain, BEH_CN, STATE_CN, behTarget };
})(globalThis.NX = globalThis.NX || {});
