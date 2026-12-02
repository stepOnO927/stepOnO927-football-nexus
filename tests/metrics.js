// 比赛行为指标采集器：只依赖公共接口（位置/事件/统计），因此可同时评估旧引擎与新引擎
// 用法：node tests/metrics.js [输出文件]  —— 固定种子执行 100 场并按实力/战术/难度分类
const { NX, mk } = require('./fixtures.js');
const MG = NX.MG;
function snapshot(S) { const o = {}; for (const t of [0, 1]) for (const id of S.teams[t].on) { const m = S.P[id]; if (!m.off) o[id] = [m.x, m.y]; } return o; }
function playMatch(spec, opts = {}) {
  const S = NX.Match.create(spec); S.fast = !!opts.fast;
  const M = { dist: {}, idleMax: {}, idleNow: {}, runs: 0, flips: 0, stillSteps: 0, playerSteps: 0, lastVec: {}, uselessPass: 0, passes: 0, formBreak: 0, steps: 0, stuck: 0, autoMoves: 0 };
  let prev = snapshot(S), lastTurn = S.turnIdx, turnStartPos = snapshot(S);
  const evalUseless = (a) => {
    if (a.type !== 'pass' || !a.to) return;
    const c = S.P[a.from], r = S.P[a.to]; if (!c || !r) return;
    M.passes++;
    const back = MG.prog(c.team, r.x) - MG.prog(c.team, c.x);
    const pressed = MG.nearestOpp(S, c).d < 4;
    const openC = MG.nearestOpp(S, c).d, openR = MG.nearestOpp(S, r).d;
    if (back < -8 && !pressed && openR <= openC + 1) M.uselessPass++;
  };
  const after = () => {
    const cur = snapshot(S); M.steps++;
    const actionStep = S.turnIdx === lastTurn;
    for (const id in cur) {
      const p = prev[id]; if (!p) continue;
      const dx = cur[id][0] - p[0], dy = cur[id][1] - p[1], d = Math.hypot(dx, dy);
      if (actionStep && S.ball.owner !== id) { M.playerSteps++; if (d < 0.2) M.stillSteps++; }
      M.dist[id] = (M.dist[id] || 0) + d;
      if (d > 1.5) {
        const lv = M.lastVec[id];
        if (lv && (lv[0] * dx + lv[1] * dy) / (Math.hypot(lv[0], lv[1]) * d) < -0.6) M.flips++;
        M.lastVec[id] = [dx, dy];
        const m = S.P[id];
        if (m.team === S.poss && S.ball.owner !== id && d >= 3) M.runs++;
      }
    }
    // 每个新回合检查静止球员（整回合几乎不动）与阵型失控
    if (S.turnIdx !== lastTurn) {
      for (const id in cur) {
        const s0 = turnStartPos[id]; if (!s0) continue;
        const moved = Math.hypot(cur[id][0] - s0[0], cur[id][1] - s0[1]);
        const m = S.P[id];
        if (moved < 0.5 && m.ref.pos !== 'GK' && S.ball.owner !== id) { M.idleNow[id] = (M.idleNow[id] || 0) + 1; M.idleMax[id] = Math.max(M.idleMax[id] || 0, M.idleNow[id]); } else M.idleNow[id] = 0;
      }
      const dt = 1 - S.poss; const c = NX.Match.carrier(S);
      if (c) {
        const outfield = NX.Match.onPitch(S, dt).filter(m => m.ref.pos !== 'GK');
        const goalSide = outfield.filter(m => MG.prog(dt, m.x) < MG.prog(dt, c.x)).length;
        const backs = outfield.slice().sort((a, b) => MG.prog(dt, a.x) - MG.prog(dt, b.x)).slice(0, 4);
        const depth = Math.max(...backs.map(m => MG.prog(dt, m.x))) - Math.min(...backs.map(m => MG.prog(dt, m.x)));
        if (MG.prog(c.team, c.x) > 55 && (goalSide < 3 || depth > 28)) M.formBreak++;
      }
      lastTurn = S.turnIdx; turnStartPos = cur;
    }
    prev = cur;
  };
  let guard = 0;
  while (!S.ended && guard++ < 9000) {
    if (S.phase === 'halftime') { NX.Match.resumeAfterBreak(S); after(); continue; }
    if (S.phase === 'shootout') { NX.Match.shootoutKick(S); continue; }
    if (S.phase === 'attack') {
      if (NX.Match.needsAdvance(S)) { NX.Match.endAttack(S); after(); continue; }
      if (S.setPiece && S.setPiece.type === 'penalty') { NX.Match.penaltyKick(S, NX.AI.penDir(S)); after(); continue; }
      const a = NX.AI.chooseAttack(S, S.poss); evalUseless(a);
      const r = NX.Match.act(S, a); if (!r.ok) S.teams[S.poss].ap = 0; after(); continue;
    }
    if (S.phase === 'defense') { const D = S.teams[1 - S.poss]; if (D.dp <= 0) { NX.Match.endDefense(S); after(); continue; } const a = NX.AI.chooseDefense(S, D.idx); const r = NX.Match.defAct(S, a); if (!r.ok) D.dp = 0; after(); continue; }
  }
  if (!S.ended) M.stuck++;
  const ids = Object.keys(M.dist);
  const idleLong = ids.filter(id => (M.idleMax[id] || 0) >= 6).length; // 连续 6 个回合几乎不动
  const T = S.teams;
  return {
    goals: T[0].score + T[1].score, shots: T[0].stats.shots + T[1].stats.shots, passes: T[0].stats.passes + T[1].stats.passes, passOk: T[0].stats.passOk + T[1].stats.passOk,
    ints: S.events.filter(e => e.type === 'int').length, tackles: T[0].stats.tackles + T[1].stats.tackles,
    possHome: T[0].stats.possTurns / Math.max(1, T[0].stats.possTurns + T[1].stats.possTurns),
    distPerPlayer: ids.reduce((a, id) => a + M.dist[id], 0) / Math.max(1, ids.length),
    runs: M.runs, stillPct: M.stillSteps / Math.max(1, M.playerSteps) * 100, idleLong, uselessPass: M.uselessPass, flips: M.flips, stuck: M.stuck + (S.forced ? 1 : 0), formBreak: M.formBreak, xg: T[0].stats.xg + T[1].stats.xg,
  };
}
const CATS = [
  { name: '同级 75v75 均衡/普通', home: () => mk(75), away: () => mk(75), diff: 'normal' },
  { name: '实力差 70v76 均衡/普通', home: () => mk(70), away: () => mk(76), diff: 'normal' },
  { name: '战术 高位逼抢 vs 低位防反', home: () => mk(75, '4-3-3', { tactics: NX.Tactics.fromTemplate('highpress') }), away: () => mk(75, '5-3-2', { tactics: NX.Tactics.fromTemplate('lowblock') }), diff: 'normal' },
  { name: '难度 休闲', home: () => mk(75), away: () => mk(75), diff: 'casual' },
  { name: '难度 传奇', home: () => mk(75), away: () => mk(75), diff: 'legend' },
];
function report(perCat = 20, fast = false) {
  const out = [];
  for (const C of CATS) {
    const rows = [];
    for (let i = 0; i < perCat; i++) rows.push(playMatch({ home: C.home(), away: C.away(), seed: 'metric-' + C.name + i, difficulty: C.diff, neutral: true }, { fast }));
    const avg = k => rows.reduce((a, r) => a + r[k], 0) / rows.length;
    out.push({ cat: C.name, n: rows.length, goals: +avg('goals').toFixed(2), shots: +avg('shots').toFixed(1), passAcc: +(rows.reduce((a, r) => a + r.passOk, 0) / Math.max(1, rows.reduce((a, r) => a + r.passes, 0)) * 100).toFixed(1), passes: +avg('passes').toFixed(0), ints: +avg('ints').toFixed(1), tackles: +avg('tackles').toFixed(1), possHome: +(avg('possHome') * 100).toFixed(0), distPerPlayer: +avg('distPerPlayer').toFixed(0), runs: +avg('runs').toFixed(0), stillPct: +avg('stillPct').toFixed(1), idleLong: +avg('idleLong').toFixed(1), uselessPass: +avg('uselessPass').toFixed(1), flips: +avg('flips').toFixed(1), stuck: rows.reduce((a, r) => a + r.stuck, 0), formBreak: +avg('formBreak').toFixed(1), xg: +avg('xg').toFixed(2) });
  }
  return out;
}
module.exports = { playMatch, report, CATS };
if (require.main === module) {
  const t = Date.now(); const r = report(+(process.argv[3] || 20));
  console.table(r);
  const file = process.argv[2]; if (file) require('fs').writeFileSync(file, JSON.stringify({ engine: NX.ENGINE || 'v1', ms: Date.now() - t, rows: r }, null, 2));
  console.log('耗时', ((Date.now() - t) / 1000).toFixed(1) + 's');
}
