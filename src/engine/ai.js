// AI 教练：基于期望价值评估传切、突破、射门、技能与防守站位，而非随机选择
(function (NX) {
  'use strict';
  const { clamp, sigmoid, dist } = NX.U;
  const MG = NX.MG, Sk = NX.Skills;
  const W = 68;
  const NOISE = { casual: 0.078, normal: 0.055, hard: 0.028, expert: 0.012, legend: 0.004 };
  const LOOK = { casual: 0, normal: 0, hard: 1, expert: 1, legend: 1 };

  function shotQ(team, x, y) {
    const d = MG.goalDist(team, x, y), ang = MG.goalAngle(team, x, y);
    return sigmoid(ang * 2.0 - 0.07 * d - 1.3) * sigmoid(3.0 - d / 6);
  }
  function posValue(S, team, x, y, self) {
    // Only the closest defender matters. Avoid two arrays and 11 square roots per candidate.
    let d2=64;
    for(const id of S.teams[1-team].on){
      const o=S.P[id];if(o.off)continue;
      const dx=o.x-x,dy=o.y-y,dd=dx*dx+dy*dy;
      if(dd<d2)d2=dd;
    }
    const open=Math.sqrt(d2);
    const pr = MG.prog(team, x) / 105;
    const edge = (y < 2 || y > 66) ? -0.01 : 0;
    return 0.02 + 0.06 * Math.pow(pr, 1.5) + NX.TUNE.vShot * shotQ(team, x, y) * (0.5 + 0.5 * open / 8) + open / 8 * 0.008 + edge;
  }
  function lossCost(S, team, x, y, cur) {
    const opp = 1 - team;
    const pr = MG.prog(opp, x) / 105;
    let c = 0.02 + 0.06 * Math.pow(pr, 1.5) + 0.55 * shotQ(opp, x, y) + 0.3 * cur;
    const T = S.teams[team], O = S.teams[opp];
    if (S.minute >= 70 && T.score < O.score) c *= 0.6;
    if (S.minute >= 70 && T.score > O.score) c *= 1.5;
    return c;
  }
  // 一步前瞻：若到达该位置后仍有射门行动点，则以真实射门成功率估值
  function shotPot(S, m, x, y, header, lp) {
    lp = lp || NX.TUNE;
    if (lp.lookK < 0.001 || MG.goalDist(m.team, x, y) > 30) return 0; // 关闭前瞻时不做计算
    const ox = m.x, oy = m.y; m.x = x; m.y = y;
    // 预判防守回追：到达该位置需要时间，最近的防守者会在这段时间内逼近（防守方同样会移动，不能假设对手静止）
    const moved = [];
    if (lp.anticipate) {
      const tArr = Math.hypot(x - ox, y - oy) / 7 + 0.8;
      for (const o of MG.onPitch(S, 1 - m.team)) { if (o.ref.pos === 'GK') continue; const d = Math.hypot(o.x - x, o.y - y); if (d < 16 && d > 1.5) { const k = Math.min(d - 1.5, NX.Space.speed(o) * tArr * 0.55) / d; moved.push([o, o.x, o.y]); o.x += (x - o.x) * k; o.y += (y - o.y) * k; } }
    }
    const sc = NX.Match.calcShot(S, m, !!header, null);
    for (const [o, px, py] of moved) { o.x = px; o.y = py; }
    m.x = ox; m.y = oy;
    if (header) return (sc.p * lp.shotW * 0.45 + 0.03 * sc.pOT) * lp.lookK; // 传中后的争顶：需要先赢得落点
    return (sc.p * lp.shotW + 0.05 * sc.pOT * sc.keep) * lp.lookK;
  }
  function nearestTo(S, team, x, y, excl) { let b = null, bd = 1e9; for (const o of MG.onPitch(S, 1 - team)) { if (o.ref.pos === 'GK' || o === excl) continue; const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; b = o; } } return bd < 12 ? b : null; }
  const LEVEL = { casual: 0, normal: 1, hard: 2, expert: 3, legend: 4 };
  // 两步前瞻：接球后下一步最佳传球/射门的价值（高难度使用，不改变任何属性）
  function nextBest(S, rec, x, y, team) {
    const ox = rec.x, oy = rec.y; rec.x = x; rec.y = y;
    let best = 0;
    try {
      best = shotPot(S, rec, x, y);
      const mates = MG.onPitch(S, team).filter(m => m !== rec && m.ref.pos !== 'GK' && MG.prog(team, m.x) > MG.prog(team, x) - 5).map(m => ({ m, v: posValue(S, team, m.x, m.y) })).sort((p, q) => q.v - p.v).slice(0, 3);
      // 下一步的期望值必须扣除下一脚传球失败的代价，否则“取最大值”会系统性高估冒险传球
      for (const { m, v } of mates) { const k = NX.Match.passKind(S, rec, m.x, m.y); const pc = NX.Match.calcPass(S, rec, m.x, m.y, k, m, null); if (!pc.offside) best = Math.max(best, pc.p * Math.max(v, shotPot(S, m, m.x, m.y) * 0.9) - (1 - pc.p) * lossCost(S, team, (x + m.x) / 2, (y + m.y) / 2, 0)); }
    } finally { rec.x = ox; rec.y = oy; }
    return best;
  }
  // 传球效用 = 成功率 × (当前价值 + 推进/机会收益 × 个人与战术权重) − 失败率 × 丢球代价 × 安全权重 + 战术契合
  function chooseAttack(S, team) {
    const T = S.teams[team], D = S.teams[1 - team];
    const c = NX.Match.carrier(S);
    if (!c || c.team !== team) return { type: 'end' };
    if (c.ref.pos === 'GK' && NX.Keeper && !S.setPiece) { const d = NX.Keeper.distribute(S, c); if (d.type === 'pass') { record(S, c, d.opts.slice(0, 6).map(o => ({ label: d.label === o.label ? d.label : o.label, to: o.m.ref.short, p: +o.p.toFixed(2), u: +o.v.toFixed(3) })), d.label); return { type: 'pass', from: c.id, to: d.to }; } }
    const diff = T.difficulty || S.difficulty || 'normal'; // 难度可按球队设置（AI 一方），仅影响决策质量
    const level = LEVEL[diff] != null ? LEVEL[diff] : 1;
    const pr = c.prof || NX.Profiles.make(c);
    // 难度参数：不同难度使用不同的决策模型参数（经模拟对抗校准），不修改任何球员属性
    const LPm = Object.assign({ shotW: NX.TUNE.shotW, lookK: NX.TUNE.lookK, safeK: 1, holdK: 1 }, (NX.AI.LP || {})[diff] || {});
    // A large on-pitch quality advantage should turn sterile possession into chances.
    // This affects action utility only, never directly changes scores or player attributes.
    const quality=side=>side.on.reduce((sum,id)=>sum+(S.P[id]?.ref?.ovr||50),0)/Math.max(1,side.on.length);
    const dominance=clamp((quality(T)-quality(D)-18)/30,0,1);
    LPm.shotW*=1+dominance*.7;LPm.safeK*=1-dominance*.2;
    const st = T.strat || { risk: .5, direct: .5, mode: 'balanced' };
    const noise = (LPm.noise != null ? LPm.noise : NOISE[diff] != null ? NOISE[diff] : 0.05) * (1.3 - (pr.iq || 0.7));
    const r = S.rng;
    const opts = [];
    const reactF = D.react > 0 ? 0.9 : 1;
    const space = NX.Space.build(S,team);
    const cur = posValue(S, team, c.x, c.y, c) + (NX.TUNE.ctlK != null ? NX.TUNE.ctlK : 0.035) * (NX.Space.cellAt(space, c.x, c.y).control - 0.5);
    const loss = lossCost(S, team, c.x, c.y, cur);
    const disc = (cost, x) => (T.ap - cost >= NX.Match.AP.shot || MG.prog(team, x == null ? c.x : x) < 70 ? 1 : 0.8);
    const late = S.minute >= 80 && T.score < D.score;
    const safeMul = (0.75 + 0.25 * pr.safety * (1.5 - st.risk)) * LPm.safeK;
    const wMul = w => 0.75 + 0.25 * w;
    const SPM = space;
    const ctl = (x, y) => (NX.TUNE.ctlK != null ? NX.TUNE.ctlK : 0.035) * (NX.Space.cellAt(SPM, x, y).control - 0.5);
    const depth = S.fast ? (level >= 2 ? 2 : 1) : level >= 3 ? 4 : level >= 1 ? 2 : 1;
    const look = (rec, x, y, cost, aerial) => {
      let v = posValue(S, team, x, y, rec) + ctl(x, y);
      if (T.ap - cost >= NX.Match.AP.shot && (!S.fast || MG.goalDist(team, x, y) < 24)) v = Math.max(v, shotPot(S, rec, x, y, aerial, LPm) * 0.95);

      return v;
    };
    // 紧迫度：刚断球/快速进攻时对手尚未落位，向前推进的收益更高（时间敏感），横回传的价值下降
    const ps = T.pstate || 'stable';
    const urg = (ps === 'fast' || ps === 'regained' ? 1.7 : st.mode === 'counter' || st.mode === 'fastAttack' || st.mode === 'allOut' ? 1.25 : 1)*(1+dominance*.35);
    const util = (p, v, w, lossAt, cost, x, fit) => p * disc(cost, x) * (cur + (v - cur) * wMul(w) * (v > cur ? urg : 1)) - (1 - p) * lossAt * safeMul + (fit || 0);
    // 射门
    if (T.ap >= NX.Match.AP.shot || (c.fromCross && T.ap >= 2)) {
      // 高空来球：头球攻门和脚下射门（凌空 / 停球后射门）都考虑，取更好的
      for (const header of c.fromCross ? [true, false] : [false]) {
        if (!header && T.ap < NX.Match.AP.shot) continue;
        const s = NX.Match.calcShot(S, c, header, null);
        const noLong = (T.instr || {}).noLong && s.d > 20;
        let ev = s.d > 35 || (header && s.d > 18) || (noLong && s.p < 0.12) ? -1 : (s.p * reactF * LPm.shotW + 0.05 * s.pOT * s.keep - (1 - s.p) * 0.01) * wMul(s.d > 20 ? pr.longShot : pr.shoot);
        if(s.d<22 && s.p>=.055 && ev>0) ev=ev*1.15+.006;
        if(s.d<16 && s.p>=.12 && ev>0) ev+=.018;
        if(s.d>23 && s.p<.05 && !late && T.ap>NX.Match.AP.shot)ev*=.76;
        if (late) ev *= 1.4;
        if (T.ap <= NX.Match.AP.shot) ev *= 1.15;
        opts.push({ a: { type: header ? 'header' : 'shot', from: c.id }, ev, kind: 'shot', label: header ? '头球攻门' : s.d > 20 ? '远射' : '射门', p: s.p, xg: s.xg });
      }
    }
    const cp = MG.prog(team, c.x);
    const flat=S.passChain && S.buildUp?.team===team ? S.buildUp.flat : 0;
    const pressed=MG.nearestOpp(S,c).d<3.5;
    const protect=T.score>D.score && S.minute>=80;
    const tempo=protect ? 0.32 : (late ? 1.35 : 1);
    // 传球（脚下 / 提前量 / 回做 / 转移 / 传中）
    for (const id of T.on) {
      const m = S.P[id]; if (m === c || m.off) continue;
      const lp = NX.Match.leadPoint(S, c, m);
      const kind = NX.Match.passKind(S, c, lp.x, lp.y);
      const cost = kind === 'pass' ? 1 : 2; if (cost > T.ap) continue;
      let pc = NX.Match.calcPass(S, c, lp.x, lp.y, kind, m, null);
      if (pc.offside) continue;
      if (D.react > 0) { if (S.fast) pc = Object.assign({}, pc, { p: pc.p * 0.9 }); else { const rd = nearestTo(S, team, (c.x + lp.x) / 2, (c.y + lp.y) / 2); if (rd) { const prr = NX.Match.calcPass(S, c, lp.x, lp.y, kind, m, rd.id); pc = Object.assign({}, pc, { p: (pc.p + prr.p * 2) / 3 }); } } }
      let v = look(m, lp.x, lp.y, cost, kind === 'cross');
      const mp = MG.prog(team, lp.x), dy = Math.abs(lp.y - c.y);
      // 空间控制项已包含在 look() 中：接球点越处于本方控制区域（对手难以先到），价值越高（传球、带球、直塞统一使用）
      let label = kind === 'cross' ? '传中' : kind === 'long' ? '长传' : '短传', w = v > cur ? pr.progress : 1, fit = 0;
      if (kind === 'cross') { w = pr.cross; if (st.mode === 'wingPlay') fit += 0.006; }
      else if (dy > 28 && kind === 'long') {
        label = '转移'; w = pr.switchPlay; if (st.mode === 'wingPlay' || st.mode === 'possession') fit += 0.004;
        // 弱侧：持球一侧越拥挤、接球一侧越空旷，转移越有价值（对手需要整体横移，防线会被拉开）
        const opps = MG.opps(S, c), crowdC = opps.filter(o => Math.hypot(o.x - c.x, o.y - c.y) < 15).length, crowdR = opps.filter(o => Math.hypot(o.x - lp.x, o.y - lp.y) < 12).length;
        fit += 0.008 * Math.max(0, crowdC - crowdR - 1) * pr.switchPlay;
      }
      else if (cp > 88 && mp < cp - 2 && (MG.inBox(team, lp.x, lp.y) || MG.goalDist(team, lp.x, lp.y) < 22) && (c.y < 20 || c.y > W - 20)) { label = '倒三角回传'; w = pr.chance * 1.1; fit += 0.008; v *= 1.2; /* 回做球：防守者面向本方球门、门将需重新站位 → 射门质量更高 */ }
      else if (lp.lead > 2) { label = '提前量传球'; fit += 0.002; }
      else if (mp < cp - 6) { label = '回传'; w = pr.safety; }
      if (st.mode === 'possession' && kind === 'pass') fit += 0.004;
      if ((st.mode === 'longBall' || st.mode === 'counter') && kind !== 'pass' && mp > cp) fit += 0.005;
      if (T.tactics.passing === 'short' && kind === 'pass') fit += 0.004;
      if (T.tactics.passing === 'long' && kind !== 'pass') fit += 0.004;
      // Preserve pressured escapes and one-twos. Penalize unproductive chains.
      const urgent=T.score<D.score && S.minute>=70;
      const safe=pc.p>.64, gain=mp-cp;
      const cutback=label==='倒三角回传';
      if (!pressed && gain<=2 && !cutback && dy<25) {
        fit-=tempo*(flat+(urgent?2:0))*(S.assistCand===m.id?.006:.0025);
        if(S.assistCand===m.id) fit-=.030;
      }
      if (safe && gain>6 && cp<81) fit+=tempo*(.002+Math.min(4,flat)*.0025+(urgent?.003:0));
      if (pc.p>.49 && MG.inBox(team,lp.x,lp.y) && Math.abs(lp.y-W/2)<13 && MG.nearestOpp(S,m).d>1.6)
        fit+=cutback?.085:(cp<88?.075:.019);
      if (pc.p>.48 && MG.inBox(team,m.x,m.y) && MG.nearestOpp(S,m).d>1.3 && (gain>1 || cutback)) fit+=.088;
      if (cp>63 && cp<87 && gain>4 && safe && Math.abs(lp.y-34)<14) fit+=.012;
      if (cp<38 && gain<0 && MG.nearestOpp(S,m).d<4) fit-=.014;
      if (m.ref.pos === 'GK' && (S.gkLoop || 0) >= 1) fit -= 0.02 * S.gkLoop;
      const ins = T.instr || {};
      if ((ins.left || ins.right) && mp > cp) { const leftSide = team === 0 ? lp.y < W / 2 : lp.y > W / 2; if (ins.left === leftSide || ins.right === !leftSide) fit += 0.006; }
      if (m.request && S.clock - m.request < 8) fit += 0.012; // 队友请求传球
      const lossAt = lossCost(S, team, (c.x + lp.x) / 2, (c.y + lp.y) / 2, cur);
      // 接到高空球时可以直接头球摆渡给附近队友（不用先停球，对手来不及上抢）
      if (c.fromCross && kind === 'pass' && Math.hypot(m.x - c.x, m.y - c.y) <= 20 && T.ap >= 1 && (MG.opps(S, c).some(o => Math.hypot(o.x - c.x, o.y - c.y) < 3.5) || MG.inBox(team, c.x, c.y))) { const hp = NX.Match._i.calcHeadPass(S, c, m); opts.push({ a: { type: 'headPass', from: c.id, to: m.id }, ev: util(hp.p, v, w, lossAt, 1, lp.x, fit - 0.002), kind: 'pass', label: '头球摆渡', p: hp.p, to: m }); }
      opts.push({ a: { type: kind === 'cross' ? 'cross' : 'pass', from: c.id, to: m.id }, ev: util(pc.p, v, w, lossAt, cost, lp.x, fit), kind: kind === 'pass' ? 'pass' : 'longPass', label, p: pc.p, to: m, cmp: S.fast ? null : { progress: +((mp - cp) / 105).toFixed(3), chance: +v.toFixed(3), safety: +pc.p.toFixed(2), intercept: +(1 - pc.p).toFixed(2), loss: +lossAt.toFixed(3), fit: +fit.toFixed(3) } });
      // 撞墙配合
      if ((c.bondMates || []).includes(m.id) && T.ap >= 2 && dist(c, m) < 22) {
        const gx = MG.goalX(team), dir = Math.sign(gx - c.x);
        const tx = clamp(c.x + dir * 11, 1, 104), ty = clamp(c.y + (34 - c.y) * 0.2, 2, 66);
        const pv = NX.Match.preview(S, { type: 'onetwo', from: c.id, to: m.id, x: tx, y: ty });
        if (pv.ok) opts.push({ a: { type: 'onetwo', from: c.id, to: m.id, x: tx, y: ty }, ev: pv.p * disc(2, tx) * posValue(S, team, tx, ty) - (1 - pv.p) * loss, kind: 'pass', label: '撞墙配合', p: pv.p });
      }
      // 直塞：优先传向正在前插球员的跑动路线（身后空间）
      if (T.ap >= 2 && MG.prog(team, m.x) > cp - 4 && NX.M.FAMILY[m.ref.pos] !== 'D' || (T.ap >= 2 && m.plan && m.plan.beh === 'overlap')) {
        const gx = MG.goalX(team), dir = Math.sign(gx - m.x);
        const pts = [];
        if (m.plan && m.plan.beh === 'runInBehind' && m.plan.target && m.plan.target.behind) pts.push(m.plan.target.behind);
        else if (m.plan && ['runInBehind', 'overlap', 'giveAndGo'].includes(m.plan.beh) && m.plan.target) { const tg = m.plan.target; pts.push({ x: clamp(tg.x + dir * 6, 1, 104), y: tg.y }); }
        for (const k of (S.fast ? [9] : [6, 11])) pts.push({ x: clamp(m.x + dir * k, 1, 104), y: clamp(m.y + (34 - m.y) * 0.25, 2, 66) });
        if (!S.fast && level >= 1) for (const dy of [-5, 5]) pts.push({ x: clamp(m.x + dir * 8, 1, 104), y: clamp(m.y + dy, 2, 66) });
        for (const pt of pts.slice(0, S.fast ? 2 : 5)) {
          const tc = NX.Match.calcThrough(S, c, m, pt.x, pt.y, null);
          if (tc.p <= 0) continue;
          const v2 = look(m, pt.x, pt.y, 2);
          const fit = (tc.p>.55 && MG.inBox(team,pt.x,pt.y) && Math.abs(pt.y-34)<12 && cp<88 ? .038:0) + (st.mode === 'counter' || st.mode === 'fastAttack' || st.mode === 'centralPenetration' ? 0.005 : 0) + (m.plan && m.plan.beh === 'runInBehind' ? 0.003 : 0);
          opts.push({ a: { type: 'through', from: c.id, to: m.id, x: pt.x, y: pt.y }, ev: util(tc.p * reactF, v2, pr.through, lossCost(S, team, (c.x + pt.x) / 2, (c.y + pt.y) / 2, cur), 2, pt.x, fit), kind: 'through', label: '直塞身后', p: tc.p, to: m });
        }
      }
    }
    // 盘带 / 带球推进
    const gx = MG.goalX(team), dir = Math.sign(gx - c.x);
    const range = NX.Match.carryRange(S, c) * 0.92;
    for (const angDeg of (S.fast ? [0, 35, -35] : [0, 35, -35, 70, -70])) {
      const ang = angDeg * Math.PI / 180;
      const tx = clamp(c.x + Math.cos(ang) * dir * range, 1, 104), ty = clamp(c.y + Math.sin(ang) * range, 1.5, 66.5);
      let cc = NX.Match.calcCarry(S, c, tx, ty, null);
      if (D.react > 0) { if (S.fast) cc = { p: cc.p * 0.92 }; else { const rd = nearestTo(S, team, (c.x + tx) / 2, (c.y + ty) / 2); if (rd) { const prr = NX.Match.calcCarry(S, c, tx, ty, rd.id); cc = { p: (cc.p + prr.p * 2) / 3 }; } } }
      const cCost = 1 + Math.min(2, c.carries || 0); if (cCost > T.ap) continue;
      let v = posValue(S, team, tx, ty) + ctl(tx, ty);
      if (T.ap - cCost >= NX.Match.AP.shot) v = Math.max(v, shotPot(S, c, tx, ty, false, LPm));
      const inward = (c.y < W / 2) === (ty > c.y) && Math.abs(angDeg) >= 35;
      const w = inward ? pr.cutInside * 0.6 + pr.progress * 0.4 : pr.progress;
      opts.push({ a: { type: 'carry', from: c.id, x: tx, y: ty }, ev: util(cc.p, v, w, lossCost(S, team, tx, ty, cur), cCost, tx, -(cCost - 1) * 0.01 + (cc.p>.76 && !pressed && cp<85 && Math.abs(angDeg)<45 ? tempo*(.003+.0015*flat) : 0)), kind: 'carry', label: inward ? '内切带球' : '带球推进', p: cc.p });
      if (T.ap >= 2 + Math.min(2, c.carries || 0) && angDeg !== 70 && angDeg !== -70) {
        const r2 = range + 3; const dx = clamp(c.x + Math.cos(ang) * dir * r2, 1, 104), dy = clamp(c.y + Math.sin(ang) * r2, 1.5, 66.5);
        let dc = NX.Match.calcDribble(S, c, dx, dy, null);
        if (D.react > 0 && dc.def && !S.fast) { const rd = nearestTo(S, team, c.x, c.y, dc.def); if (rd) { const prr = NX.Match.calcDribble(S, c, dx, dy, rd.id); dc = Object.assign({}, dc, { p: (dc.p + prr.p * 2) / 3 }); } }
        let dv = posValue(S, team, dx, dy) + ctl(dx, dy); if (T.ap - 2 - Math.min(2, c.carries || 0) >= NX.Match.AP.shot) dv = Math.max(dv, shotPot(S, c, dx, dy, false, LPm));
        if (dc.def) opts.push({ a: { type: 'dribble', from: c.id, x: dx, y: dy }, ev: util(dc.p, dv, pr.dribble, loss * 1.1, 2, dx, 0), kind: 'dribble', label: `突破 ${dc.def.ref.short}`, p: dc.p });
      }
    }
    // 花式动作 / 主动独家技能（与玩家相同的动作接口与判定）
    if (NX.Control && !S.setPiece) {
      for (const x of NX.Control.aiAttackExtras(S, c, level)) {
        let ev;
        if (x.kind === 'askillShot') { const sc = NX.Match.calcShot(S, c, false, null); ev = Math.min(0.97, x.p * 1.35) * NX.TUNE.shotW * 0.9; void sc; }
        else {
          const dir = Math.sign(MG.goalX(team) - c.x);
          const dest = x.dest || (x.kind === 'turn' || x.kind === 'feint' || x.kind === 'shield' ? { x: c.x, y: c.y } : { x: c.x + dir * 4, y: c.y });
          const soft = x.kind === 'turn' || x.kind === 'feint' || x.kind === 'shield';
          if (soft && Math.hypot((NX.MG.nearestOpp(S, c).o || c).x - c.x, (NX.MG.nearestOpp(S, c).o || c).y - c.y) > 2.2) continue; // 只有贴身压迫时才做摆脱动作
          let v = soft ? cur * 1.02 : posValue(S, team, dest.x, dest.y);
          if (T.ap - x.ap >= NX.Match.AP.shot) v = Math.max(v, shotPot(S, c, dest.x, dest.y, false, LPm));
          ev = x.p * disc(x.ap, dest.x) * (cur + (v - cur) * wMul(pr.dribble)) - (1 - x.p) * loss * safeMul * (x.kind === 'turn' || x.kind === 'shield' ? 0.3 : 0.7) - 0.008;
        }
        opts.push({ a: x.a, ev, kind: x.kind === 'askillShot' ? 'shot' : 'dribble', label: x.label, p: x.p });
      }
    }
    // 保持球权（结束回合，让队友完成跑位）
    const holdEv = cur * LPm.holdK * (S.stallCount[team] >= 2 ? 0.5 : st.mode === 'slowDown' ? 0.8 : 0.65) * (urg > 1.5 ? 0.7 : 1) - (MG.nearestOpp(S, c).d < 3 ? cur * 0.15 : 0);
    opts.push({ a: { type: 'end' }, ev: holdEv, kind: 'end', label: '控球等待队友跑位', p: 1 });
    for (const o of opts) o.ev += r.normal(0, noise) * Math.max(0.02, Math.abs(o.ev));
    {
      const report=S.reports?.[team]||{}, late=S.minute>=72, chase=late&&T.score<D.score;
      for(const o of opts){
        if(!o.to || !Number.isFinite(o.p)) continue;
        const gain=MG.prog(team,o.to.x)-cp;
        const split=o.kind==='through'||o.kind==='longPass';
        const forward=Math.max(0,Math.min(1,gain/18));
        if(pressed && split && o.p>.56) o.ev+=.016*forward;
        if((T.reading?.high || report.press>=4) && split) o.ev+=.021*forward*o.p;
        if(report.line>=4 && o.kind==='through') o.ev+=.024*forward*o.p;
        if(T.reading?.stalled && o.p>.62) o.ev+=.012*forward;
        if(T.reading?.beaten && cp<40 && o.p<.65) o.ev-=.018;
        if(chase) o.ev+=.026*forward*o.p;
        if(late&&T.score>D.score&&!pressed) o.ev-=.038*(1-o.p);
      }
    }
    // Compare legal finishes using the same preview as a human. The
    // coach's record corrects systematic over/underestimates in each zone.
    const lesson=T.ctrl==='ai' && T.scout?.lesson;
    if(lesson && !S.setPiece && !c.fromCross && NX.Control && T.ap>=2){
      const shot=opts.find(o=>o.a.type==='shot');
      const distance=MG.goalDist(team,c.x,c.y);
      if(shot && shot.ev>0 && distance<=29 && shot.p>.012){
        const zone=distance<=16?'near':'far';
        const table=lesson.finishing?.[zone];
        if(table){
          let best=shot.p+(table.normal||0);
          let choice=null;
          for(const style of ['finesse','chip','knuckle','power','placed']){
            const a={type:'shot2',from:c.id,style};
            const pv=NX.Match.preview(S,a);
            if(!pv.ok || pv.p<shot.p*.75)continue;
            const value=pv.p+(table[style]||0);
            if(value>best){best=value;choice={a,pv};}
          }
          if(choice){
            shot.ev*=clamp(best/shot.p,.85,1.5);
            shot.a=choice.a;shot.p=choice.pv.p;shot.xg=choice.pv.xg;
            shot.label=NX.Control.SHOTS[choice.a.style].name;
          }
        }
      }
    }
    // When a coach has seen a lot of possession without shots, also
    // consider beating the first line by sprinting into a clear channel.
    // Use the normal action, stamina cost and defender reactions.
    if(lesson?.penetration>.16 && !protect && !S.setPiece && NX.Control &&
       c.stamina>36 && cp>22 && cp<90 && !c.carries){
      const reach=NX.Match.carryRange(S,c)*1.43;
      const centre=Math.atan2(34-c.y,105-cp);
      for(const angle of [centre,centre-.53,centre+.53]){
        const x=clamp(c.x+Math.cos(angle)*dir*reach,1,104);
        const y=clamp(c.y+Math.sin(angle)*reach,1.5,66.5);
        const a={type:'carry2',style:'sprint',from:c.id,x,y};
        const pv=NX.Match.preview(S,a);
        if(!pv.ok || pv.p<.72 || MG.prog(team,x)<cp+4)continue;
        const p=pv.p*(D.react>0 ? .92 : 1);
        const value=posValue(S,team,x,y)+ctl(x,y);
        const gain=MG.goalDist(team,c.x,c.y)-MG.goalDist(team,x,y);
        const fit=(.64*lesson.penetration+.36*lesson.turnovers)*.027*clamp(gain/9,0,1);
        opts.push({a,kind:'carry',label:'加速突入空当',p,ev:util(p,value,pr.progress,loss,1,x,fit)});
      }
    }
    if (depth && opts.length) {
      const shortlist = opts.filter(o => o.to && ['pass', 'longPass', 'through'].includes(o.kind)).sort((a, b) => b.ev - a.ev).slice(0, depth);
      for (const o of shortlist) {
        const point = o.a.type === 'through' ? o.a : NX.Match.leadPoint(S, c, o.to);
        const cost = o.kind === 'pass' ? 1 : 2;
        if (T.ap - cost < 1 || o.p < 0.45) continue;
        // Prune branches whose maximum future bonus cannot change the decision.
        if(o.ev + .03 < shortlist[0].ev) break;
        const future = nextBest(S, o.to, point.x, point.y, team);
        o.ev += Math.min(0.03, Math.max(0, future - posValue(S, team, point.x, point.y)) * o.p * 0.18);
      }
    }
    opts.sort((a, b) => b.ev - a.ev);
    let best = opts[0];
    // Keep some variety on casual without discarding a clear scoring opportunity.
    if (diff === 'casual' && r.chance(0.15)) {
      const choices = opts.slice(0,4).filter(o=>o.ev >= best.ev - .012);
      if (choices.length>1) best = choices[r.int(0,choices.length-1)];
    }
    // 技能
    for (const sid of c.skills) {
      const d = Sk.get(sid); if (!d || !d.active) continue;
      if (!Sk.canUse(S, c, sid).ok) continue;
      const relevant = (best.kind === 'shot' && (d.eff.shot || d.eff.longShot)) || (best.kind === 'dribble' && (d.eff.dribble || d.eff.evade)) || (best.kind === 'carry' && d.eff.carry) || (best.kind === 'through' && d.eff.through) || ((best.kind === 'pass' || best.kind === 'longPass') && (d.eff.pass || d.eff.oppIntercept || d.eff.longPass));
      const apSkill = d.eff.apTeam && T.ap >= 3;
      const costOK = T.ap - d.ap >= (best.a.type === 'end' ? 1 : NX.Match.preview(S, best.a).ap);
      if ((relevant || apSkill) && costOK && (d.ult ? best.kind === 'shot' || S.minute > 60 : true)) { record(S, c, opts, '发动技能 ' + d.name); return { type: 'skill', from: c.id, skill: sid }; }
    }
    if (!pressed && !protect && best.to && best.to.id===S.assistCand && MG.prog(team,best.to.x)<=cp+2 &&
        !MG.inBox(team,best.to.x,best.to.y) && Math.abs(best.to.y-c.y)<24) {
      const outlet=opts.find(o=>o.ev>best.ev-.037 && ((o.kind==='carry' && o.p>.74) ||
        (o.to && o.to!==best.to && o.p>.70 && MG.prog(team,o.to.x)>cp+3)));
      if(outlet)best=outlet;
    }
    if (!pressed && !protect && best.to && best.to.id===S.assistCand && MG.prog(team,best.to.x)<=cp+2 && !MG.inBox(team,best.to.x,best.to.y)) {
      const split=opts.find(o=>o.to && o.to!==best.to && o.p>.60 && o.ev>best.ev-.065 && MG.prog(team,o.to.x)>cp+4);
      if(split)best=split;
    }
    if (level >= 2 && best.kind !== 'shot') {
      const shotOpt = opts.find(o => o.kind === 'shot');
      if (shotOpt && shotOpt.ev > best.ev * 0.92 && T.ap <= NX.Match.AP.shot + 1) best = shotOpt;
    }
    // 传切：短传向前后，传球人按个人倾向前插要回球（多步进攻套路）
    if (best.kind === 'pass' && best.to && MG.prog(team, best.to.x) > cp - 3 && c.ref.pos !== 'GK' && NX.M.FAMILY[c.ref.pos] !== 'D' && r.chance(clamp(0.25 * pr.runInBehind + 0.15 * pr.findSpace, 0, 0.6))) {
      S._giveGo = { id: c.id, at: S.clock };
    }
    record(S, c, opts, best.label);
    return best.a;
  }
  function record(S, c, opts, chosen) {
    if (!S.decisions || S.fast) return; // 后台快速模拟不记录决策明细
    S.decisions[c.id] = { t: +(S.clock || 0).toFixed(1), min: Math.floor(S.minute), name: c.ref.short, chosen, opts: opts.slice(0, 7).map(o => ({ label: o.label + (o.to ? ' → ' + (o.to.ref ? o.to.ref.short : o.to) : ''), p: o.p != null ? +(+o.p).toFixed(2) : null, u: o.ev != null ? +o.ev.toFixed(3) : o.u, cmp: o.cmp || null })) };
  }

  function chooseDefense(S, team) {
    const D = S.teams[team], c = NX.Match.carrier(S);
    if (!c) return { type: 'dend' };
    if (D.dp > 0) {
      let tackle;
      for (const m of MG.onPitch(S, team)) {
        if(dist(m,c)>3.2) continue;
        const action = { type: 'standTackle', id: m.id };
        const pv = NX.Match.defPreview(S, action);
        const value=pv.ok ? pv.p-(pv.foulP||0)*(MG.inBox(c.team,c.x,c.y)?2:1)-(m.yellow?.10:0) : 0;
        if(!tackle||value>tackle.value)tackle={action,value};
      }
      if (tackle && tackle.value >= 0.38) return tackle.action;
    }
    if (NX.Control) { const lv = { casual: 0, normal: 1, hard: 2, expert: 3, legend: 4 }[S.teams[team].difficulty || S.difficulty] ?? 1; const x = NX.Control.aiDefenseExtras(S, team, lv); if (x && NX.Match.defPreview(S, x).ok) return x; }
    if ((D._dTurn || 0) !== S.turnIdx) { D._dTurn = S.turnIdx; D._used = {}; }
    const mine = MG.onPitch(S, team).filter(m => m.ref.pos !== 'GK' && !D._used[m.id]);
    const danger = clamp((MG.prog(c.team, c.x) - 35) / 60, 0, 1);
    // 防守技能
    for (const m of mine) for (const sid of m.skills) {
      const d = Sk.get(sid); if (!d || !d.active || d.trigger !== 'defending') continue;
      if (Sk.canUse(S, m, sid).ok && danger > 0.5 && dist(m, c) < 15) { D._used[m.id] = 1; return { type: 'dskill', id: m.id, skill: sid }; }
    }
    // 逼抢
    if (D.dp >= 2) {
      let best = null, bp = 0;
      for (const m of mine) { const pv = NX.Match.defPreview(S, { type: 'press', id: m.id }); if (pv.ok && pv.p > bp) { bp = pv.p; best = m; } }
      const th = 0.46 - (D.tactics.press - 3) * 0.06 - (S.stallCount[c.team] >= 1 ? 0.1 : 0);
      if (best && (bp > th || (danger > 0.55 && bp > th - 0.14))) { D._used[best.id] = 1; return { type: 'press', id: best.id }; }
    }
    // 盯防最危险的无人看管球员
    const threats = MG.onPitch(S, c.team).filter(m => m !== c && m.ref.pos !== 'GK').map(m => ({ m, v: posValue(S, c.team, m.x, m.y)+(S.reports?.[team]?.star===m.ref.id?.038:0) })).sort((a, b) => b.v - a.v);
    for (const th of threats.slice(0, 3)) {
      if (th.v < 0.035) break;
      const marked = MG.onPitch(S, team).some(d => d.mark === th.m.id || d.markOn === th.m.id);
      if (marked) continue;
      const cand = mine.filter(d => dist(d, th.m) < NX.Match.moveRange(S, d) + 2).sort((a, b) => dist(a, th.m) - dist(b, th.m))[0];
      if (cand) { D._used[cand.id] = 1; return { type: 'mark', id: cand.id, target: th.m.id }; }
    }
    // 封堵传球线路
    const tgt = threats[0];
    if (tgt) {
      const px = c.x + (tgt.m.x - c.x) * 0.45, py = c.y + (tgt.m.y - c.y) * 0.45;
      const cand = mine.filter(d => Math.hypot(d.x - px, d.y - py) <= NX.Match.moveRange(S, d)).sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py))[0];
      if (cand && Math.hypot(cand.x - px, cand.y - py) > 2) { D._used[cand.id] = 1; return { type: 'dmove', id: cand.id, x: px, y: py }; }
    }
    return { type: 'dend' };
  }
  function penDir(S) { return S.rng.weighted([0, 1, 2], d => d === 1 ? 0.5 : 1); }
  // 难度参数（经同属性 200 场对抗模拟校准，见 docs/difficulty_duels.json）：
  //  · 静态“射门前瞻”假设防守者不动，会高估机会 → 普通及以上关闭
  //  · 完全确定性的选择容易陷入重复套路被连续防守化解；适度的选择多样性（noise≈0.045）明显更强
  //  · 两步前瞻（取下一脚最佳）在连续防守下过于乐观 → 关闭
  const LP = { normal: { lookK: 0.0001, safeK: 1.1 }, hard: { lookK: 0.0001, safeK: 1.1, noise: 0.045, noNext: true }, expert: { lookK: 0.0001, safeK: 1.1, noise: 0.045, noNext: true }, legend: { lookK: 0.0001, safeK: 1.1, noise: 0.045, noNext: true } };
  NX.AI = { LP, chooseAttack, chooseDefense, posValue, penDir, shotQ, lossCost, nextBest };
})(globalThis.NX = globalThis.NX || {});



