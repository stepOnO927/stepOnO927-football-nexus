// AI 教练：基于期望价值评估传切、突破、射门、技能与防守站位，而非随机选择
(function (NX) {
  'use strict';
  const { clamp, sigmoid, dist } = NX.U;
  const MG = NX.MG, Sk = NX.Skills;
  const NOISE = { casual: 0.12, normal: 0.055, hard: 0.028, expert: 0.012, legend: 0.004 };
  const LOOK = { casual: 0, normal: 0, hard: 1, expert: 1, legend: 1 };

  function shotQ(team, x, y) {
    const d = MG.goalDist(team, x, y), ang = MG.goalAngle(team, x, y);
    return sigmoid(ang * 2.0 - 0.07 * d - 1.3) * sigmoid(3.0 - d / 6);
  }
  function posValue(S, team, x, y, self) {
    let open = 8;
    for (const o of MG.onPitch(S, 1 - team)) { const d = Math.hypot(o.x - x, o.y - y); if (d < open) open = d; }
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
  function shotPot(S, m, x, y) {
    if (MG.goalDist(m.team, x, y) > 30) return 0;
    const ox = m.x, oy = m.y; m.x = x; m.y = y;
    const sc = NX.Match.calcShot(S, m, false, null);
    m.x = ox; m.y = oy; return (sc.p * NX.TUNE.shotW + 0.05 * sc.pOT * sc.keep) * NX.TUNE.lookK;
  }
  function nearestTo(S, team, x, y, excl) { let b = null, bd = 1e9; for (const o of MG.onPitch(S, 1 - team)) { if (o.ref.pos === 'GK' || o === excl) continue; const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; b = o; } } return bd < 12 ? b : null; }
  function chooseAttack(S, team) {
    const T = S.teams[team], D = S.teams[1 - team];
    const c = NX.Match.carrier(S);
    if (!c || c.team !== team) return { type: 'end' };
    const diff = S.difficulty || 'normal';
    const noise = NOISE[diff] != null ? NOISE[diff] : 0.05;
    const r = S.rng;
    const opts = [];
    const reactF = D.react > 0 ? 0.9 : 1;
    const cur = posValue(S, team, c.x, c.y, c);
    const loss = lossCost(S, team, c.x, c.y, cur);
    const disc = (cost, x) => (T.ap - cost >= 3 || MG.prog(team, x == null ? c.x : x) < 70 ? 1 : 0.8);
    const late = S.minute >= 80 && T.score < D.score;
    // 射门
    if (T.ap >= 3 || (c.fromCross && T.ap >= 2)) {
      const header = c.fromCross && T.ap >= 2 && (c.ref.sub.hea || 0) >= (c.ref.sub.fin || 0) - 5;
      const s = NX.Match.calcShot(S, c, header, null);
      let ev = s.d > 35 ? -1 : s.p * reactF * NX.TUNE.shotW + 0.05 * s.pOT * s.keep - (1 - s.p) * 0.01;
      if (late) ev *= 1.4;
      if (T.ap <= (header ? 2 : 3)) ev *= 1.15;
      opts.push({ a: { type: header ? 'header' : 'shot', from: c.id }, ev, kind: 'shot' });
    }
    // 传球
    for (const id of T.on) {
      const m = S.P[id]; if (m === c || m.off) continue;
      const kind = NX.Match.passKind(S, c, m.x, m.y);
      const cost = kind === 'pass' ? 1 : 2; if (cost > T.ap) continue;
      let pc = NX.Match.calcPass(S, c, m.x, m.y, kind, m, null);
      if (pc.offside) continue;
      if (D.react > 0) { if (S.fast) pc = Object.assign({}, pc, { p: pc.p * 0.9 }); else { const rd = nearestTo(S, team, (c.x + m.x) / 2, (c.y + m.y) / 2); if (rd) { const pr = NX.Match.calcPass(S, c, m.x, m.y, kind, m, rd.id); pc = Object.assign({}, pc, { p: (pc.p + pr.p * 2) / 3 }); } } }
      let v = posValue(S, team, m.x, m.y, m);
      if (T.ap - cost >= 3 && (!S.fast || MG.goalDist(team, m.x, m.y) < 24)) v = Math.max(v, shotPot(S, m, m.x, m.y) * 0.95);
      const p = pc.p;
      let ev = p * disc(cost, m.x) * v - (1 - p) * lossCost(S, team, (c.x + m.x) / 2, (c.y + m.y) / 2, cur);
      if (T.tactics.passing === 'short' && kind === 'pass') ev += 0.004;
      if (T.tactics.passing === 'long' && kind !== 'pass') ev += 0.004;
      opts.push({ a: { type: kind === 'cross' ? 'cross' : 'pass', from: c.id, to: m.id }, ev, kind: kind === 'pass' ? 'pass' : 'longPass' });
      // 撞墙配合
      if ((c.bondMates || []).includes(m.id) && T.ap >= 2 && dist(c, m) < 22) {
        const gx = MG.goalX(team), dir = Math.sign(gx - c.x);
        const tx = clamp(c.x + dir * 11, 1, 104), ty = clamp(c.y + (34 - c.y) * 0.2, 2, 66);
        const pv = NX.Match.preview(S, { type: 'onetwo', from: c.id, to: m.id, x: tx, y: ty });
        if (pv.ok) opts.push({ a: { type: 'onetwo', from: c.id, to: m.id, x: tx, y: ty }, ev: pv.p * disc(2, tx) * posValue(S, team, tx, ty) - (1 - pv.p) * loss, kind: 'pass' });
      }
      // 直塞
      if (T.ap >= 2 && MG.prog(team, m.x) > MG.prog(team, c.x) - 4 && NX.M.FAMILY[m.ref.pos] !== 'D') {
        const gx = MG.goalX(team), dir = Math.sign(gx - m.x);
        for (const k of (S.fast ? [9] : [6, 11])) {
          const tx = clamp(m.x + dir * k, 1, 104), ty = clamp(m.y + (34 - m.y) * 0.25, 2, 66);
          const tc = NX.Match.calcThrough(S, c, m, tx, ty, null);
          if (tc.p <= 0) continue;
          let v = posValue(S, team, tx, ty);
          if (T.ap - 2 >= 3) v = Math.max(v, shotPot(S, m, tx, ty) * 0.95);
          opts.push({ a: { type: 'through', from: c.id, to: m.id, x: tx, y: ty }, ev: tc.p * reactF * disc(2, tx) * v - (1 - tc.p) * lossCost(S, team, (c.x + tx) / 2, (c.y + ty) / 2, cur), kind: 'through' });
        }
      }
    }
    // 盘带 / 带球推进
    const gx = MG.goalX(team), dir = Math.sign(gx - c.x);
    const range = NX.Match.carryRange(S, c) * 0.92;
    for (const angDeg of (S.fast ? [0, 35, -35] : [0, 35, -35, 70, -70])) {
      const ang = angDeg * Math.PI / 180;
      const tx = clamp(c.x + Math.cos(ang) * dir * range, 1, 104), ty = clamp(c.y + Math.sin(ang) * range, 1.5, 66.5);
      let v = posValue(S, team, tx, ty);
      let cc = NX.Match.calcCarry(S, c, tx, ty, null);
      if (D.react > 0) { if (S.fast) cc = { p: cc.p * 0.92 }; else { const rd = nearestTo(S, team, (c.x + tx) / 2, (c.y + ty) / 2); if (rd) { const pr = NX.Match.calcCarry(S, c, tx, ty, rd.id); cc = { p: (cc.p + pr.p * 2) / 3 }; } } }
      if (T.ap - 1 - Math.min(2, c.carries || 0) >= 3) v = Math.max(v, shotPot(S, c, tx, ty));
      const cCost = 1 + Math.min(2, c.carries || 0); if (cCost > T.ap) continue;
      opts.push({ a: { type: 'carry', from: c.id, x: tx, y: ty }, ev: cc.p * disc(cCost, tx) * v - (cCost - 1) * 0.01 - (1 - cc.p) * lossCost(S, team, tx, ty, cur), kind: 'carry' });
      if (T.ap >= 2 + Math.min(2, c.carries || 0) && angDeg !== 70 && angDeg !== -70) {
        const r2 = range + 3; const dx = clamp(c.x + Math.cos(ang) * dir * r2, 1, 104), dy = clamp(c.y + Math.sin(ang) * r2, 1.5, 66.5);
        let dc = NX.Match.calcDribble(S, c, dx, dy, null);
        if (D.react > 0 && dc.def && !S.fast) { const rd = nearestTo(S, team, c.x, c.y, dc.def); if (rd) { const pr = NX.Match.calcDribble(S, c, dx, dy, rd.id); dc = Object.assign({}, dc, { p: (dc.p + pr.p * 2) / 3 }); } }
        let dv = posValue(S, team, dx, dy); if (T.ap - 2 - Math.min(2, c.carries || 0) >= 3) dv = Math.max(dv, shotPot(S, c, dx, dy));
        if (dc.def) opts.push({ a: { type: 'dribble', from: c.id, x: dx, y: dy }, ev: dc.p * disc(2, dx) * dv - (1 - dc.p) * loss * 1.1, kind: 'dribble' });
      }
    }
    // 保持（结束回合）
    opts.push({ a: { type: 'end' }, ev: cur * (S.stallCount[team] >= 2 ? 0.5 : 0.65) - (MG.nearestOpp(S, c).d < 3 ? cur * 0.15 : 0), kind: 'end' });
    for (const o of opts) o.ev += r.normal(0, noise) * Math.max(0.02, Math.abs(o.ev));
    opts.sort((a, b) => b.ev - a.ev);
    let best = opts[0];
    if (diff === 'casual' && r.chance(0.15)) best = opts[Math.min(opts.length - 1, r.int(0, 3))];
    // 技能：若最佳行动与技能加成相关且行动点允许，则先释放技能
    for (const sid of c.skills) {
      const d = Sk.get(sid); if (!d || !d.active) continue;
      if (!Sk.canUse(S, c, sid).ok) continue;
      const relevant = (best.kind === 'shot' && (d.eff.shot || d.eff.longShot)) || (best.kind === 'dribble' && (d.eff.dribble || d.eff.evade)) || (best.kind === 'carry' && d.eff.carry) || (best.kind === 'through' && d.eff.through) || ((best.kind === 'pass' || best.kind === 'longPass') && (d.eff.pass || d.eff.oppIntercept || d.eff.longPass));
      const apSkill = d.eff.apTeam && T.ap >= 3;
      const costOK = T.ap - d.ap >= (best.a.type === 'end' ? 1 : NX.Match.preview(S, best.a).ap);
      if ((relevant || apSkill) && costOK && (d.ult ? best.kind === 'shot' || S.minute > 60 : true)) return { type: 'skill', from: c.id, skill: sid };
    }
    // 无球跑位支援
    if (best.a.type === 'end' && T.ap >= 1) {
      if ((T._runTurn || 0) !== S.turnIdx) { T._runTurn = S.turnIdx; T._runs = 0; }
      if (T._runs < 2) {
        let bm = null, gain = 0.01;
        for (const id of T.on) {
          const m = S.P[id]; if (m === c || m.off || m.moved || m.ref.pos === 'GK' || NX.M.FAMILY[m.ref.pos] === 'D') continue;
          const v0 = posValue(S, team, m.x, m.y);
          const rr = NX.Match.moveRange(S, m);
          const tx = clamp(m.x + dir * rr * 0.8, 1, 104);
          const fake = { team, x: tx, y: m.y };
          if (NX.Match.isOffside(S, fake)) continue;
          const g = posValue(S, team, tx, m.y) - v0;
          if (g > gain) { gain = g; bm = m; }
        }
        if (bm) { T._runs++; return { type: 'run', from: bm.id }; }
      }
    }
    // 高难度：一步前瞻，若传给更好位置的队友后可直接射门则加权
    if (LOOK[diff] && best.kind !== 'shot') {
      const shotOpt = opts.find(o => o.kind === 'shot');
      if (shotOpt && shotOpt.ev > best.ev * 0.92 && T.ap <= 3) best = shotOpt;
    }
    return best.a;
  }

  function chooseDefense(S, team) {
    const D = S.teams[team], c = NX.Match.carrier(S);
    if (!c) return { type: 'dend' };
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
    const threats = MG.onPitch(S, c.team).filter(m => m !== c && m.ref.pos !== 'GK').map(m => ({ m, v: posValue(S, c.team, m.x, m.y) })).sort((a, b) => b.v - a.v);
    for (const th of threats.slice(0, 3)) {
      if (th.v < 0.035) break;
      const marked = MG.onPitch(S, team).some(d => d.mark === th.m.id);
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
  NX.AI = { chooseAttack, chooseDefense, posValue, penDir, shotQ };
})(globalThis.NX = globalThis.NX || {});
