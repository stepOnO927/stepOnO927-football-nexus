// 空间分析系统：基于“双方预计到达时间”的动态控制图，而不是球员之间的直线距离
// 每个 5×5 米格子评估：进攻价值、控制度（谁先到）、防守压力、射门角度、越位风险、丢球风险
(function (NX) {
  'use strict';
  const MG = NX.MG;
  const L = 105, W = 68, CS = 5, NX_ = 21, NY = 14;
  const REACT = 0.3;
  function speed(m) { const s = (m.ref.sub.spd || 50) * 0.6 + (m.ref.sub.acc || 50) * 0.4; return (4.6 + s * 0.035) * (0.8 + 0.2 * Math.min(1, m.stamina / 70)); }
  // 到达时间：反应 + 距离/速度（面向错误方向时多一次转身）
  function tReach(m, x, y, team) {
    const d = Math.hypot(x - m.x, y - m.y);
    let t = REACT + d / speed(m);
    if (team != null && m.team !== team) { /* 防守方需要回身 */ const back = MG.prog(m.team, x) < MG.prog(m.team, m.x) - 3; if (back) t += 0.25; }
    return t;
  }
  // 静态格子信息（进攻价值/射门角度只与位置和进攻方向有关）预先计算一次
  const STATIC = [null, null];
  function statics(team) {
    if (STATIC[team]) return STATIC[team];
    const arr = new Array(NX_ * NY);
    for (let i = 0; i < NX_; i++) for (let j = 0; j < NY; j++) {
      const x = i * CS + CS / 2, y = j * CS + CS / 2, pr = MG.prog(team, x);
      const sq = NX.AI ? NX.AI.shotQ(team, x, y) : 0;
      arr[i * NY + j] = { x, y, pr, value: 0.03 + 0.07 * Math.pow(pr / L, 1.6) + 0.6 * sq, angle: MG.goalAngle(team, x, y) };
    }
    if (NX.AI) STATIC[team] = arr;
    return arr;
  }
  function offLineOf(S, team) { const d = MG.onPitch(S, 1 - team).map(o => MG.prog(team, o.x)).sort((a, b) => b - a); return d.length > 1 ? Math.max(L / 2, d[1]) : L; }
  function build(S, team) {
    const key = S.spaceVer + ':' + team;
    if (S._space && S._space[team] && S._space[team].key === key) return S._space[team];
    const att = MG.onPitch(S, team), def = MG.onPitch(S, 1 - team);
    const offLine = offLineOf(S, team);
    const st = statics(team);
    // 预先提取位置与速度，避免在 294 个格子 × 22 名球员的循环中重复计算
    const na = att.length, nd = def.length;
    const ax = new Float64Array(na), ay = new Float64Array(na), av = new Float64Array(na);
    const dx = new Float64Array(nd), dy = new Float64Array(nd), dv = new Float64Array(nd), dp = new Float64Array(nd);
    att.forEach((m, k) => { ax[k] = m.x; ay[k] = m.y; av[k] = 1 / speed(m); });
    def.forEach((o, k) => { dx[k] = o.x; dy[k] = o.y; dv[k] = 1 / speed(o); dp[k] = MG.prog(o.team, o.x); });
    // 惰性计算：只有被查询到的格子才计算（AI 每次只关心局部区域），检查器需要时可一次性计算全部
    const cells = new Array(NX_ * NY);
    const calc = c => {
      const s0 = st[c], x = s0.x, y = s0.y;
      let ta = 99, td = 99, press = 0;
      for (let k = 0; k < na; k++) { const ex = x - ax[k], ey = y - ay[k]; const t = REACT + Math.sqrt(ex * ex + ey * ey) * av[k]; if (t < ta) ta = t; }
      const pdef = L - s0.pr;
      for (let k = 0; k < nd; k++) { const ex = x - dx[k], ey = y - dy[k]; const d = Math.sqrt(ex * ex + ey * ey); let t = REACT + d * dv[k]; if (pdef < dp[k] - 3) t += 0.25; if (t < td) td = t; if (d < 8) press += (8 - d) / 8; }
      const control = 1 / (1 + Math.exp(-(td - ta) * 2.2));
      return (cells[c] = { x, y, ta, td, control, press, value: s0.value, offside: s0.pr > offLine + 0.5, angle: s0.angle, risk: 1 - control });
    };
    const out = { key, team, cells, offLine, get: c => cells[c] || calc(c), all() { for (let c = 0; c < cells.length; c++) if (!cells[c]) calc(c); return cells; } };
    if (!S._space || S._space.ver !== S.spaceVer) S._space = { ver: S.spaceVer };
    S._space[team] = out;
    return out;
  }
  function cellAt(sp, x, y) { const i = Math.max(0, Math.min(NX_ - 1, Math.floor(x / CS))), j = Math.max(0, Math.min(NY - 1, Math.floor(y / CS))); return sp.get(i * NY + j); }
  // 在指定区域内寻找最佳空当（可加入权重函数）
  function bestSpace(S, team, cx, cy, r, scoreFn) {
    const sp = build(S, team); let best = null, bv = -1e9;
    const i0 = Math.max(0, Math.floor((cx - r) / CS)), i1 = Math.min(NX_ - 1, Math.floor((cx + r) / CS)), j0 = Math.max(0, Math.floor((cy - r) / CS)), j1 = Math.min(NY - 1, Math.floor((cy + r) / CS));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const cx2 = i * CS + CS / 2, cy2 = j * CS + CS / 2;
      const d = Math.hypot(cx2 - cx, cy2 - cy); if (d > r) continue;
      const c = sp.get(i * NY + j);
      const v = scoreFn ? scoreFn(c, d) : c.value * c.control - (c.offside ? 1 : 0);
      if (v > bv) { bv = v; best = c; }
    }
    return best;
  }
  function invalidate(S) { S.spaceVer = (S.spaceVer || 0) + 1; }
  NX.Space = { offLineOf, build, cellAt, bestSpace, invalidate, tReach, speed, CS, NX: NX_, NY };
})(globalThis.NX = globalThis.NX || {});
