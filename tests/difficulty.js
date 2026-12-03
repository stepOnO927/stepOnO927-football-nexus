// 难度对抗：双方属性完全相同，只改变 AI 决策难度（不加任何属性），统计胜负与机会质量
const NX = require('./load.js'); const { mk } = require('./fixtures.js');
function duel(dA, dB, n) {
  let w = [0, 0, 0], g = [0, 0], xg = [0, 0], sh = [0, 0];
  for (let i = 0; i < n; i++) {
    const A = mk(75), B = mk(75);
    const swap = i % 2 === 1; // 主客场轮换，消除主场因素
    const S = NX.Match.create({ home: swap ? B : A, away: swap ? A : B, seed: 'diff' + dA + dB + i, neutral: true, formSd: 0 });
    S.fast = true; S.teams[swap ? 1 : 0].difficulty = dA; S.teams[swap ? 0 : 1].difficulty = dB;
    NX.Match.simulate(S);
    const ia = swap ? 1 : 0, ib = 1 - ia;
    g[0] += S.teams[ia].score; g[1] += S.teams[ib].score; xg[0] += S.teams[ia].stats.xg; xg[1] += S.teams[ib].stats.xg; sh[0] += S.teams[ia].stats.shots; sh[1] += S.teams[ib].stats.shots;
    const r = S.result.winner; w[r === ia ? 0 : r === ib ? 2 : 1]++;
  }
  return { A: dA, B: dB, n, winA: w[0], draw: w[1], winB: w[2], goals: g.map(x => +(x / n).toFixed(2)), xg: xg.map(x => +(x / n).toFixed(2)), shots: sh.map(x => +(x / n).toFixed(1)) };
}
Object.assign(NX.TUNE, JSON.parse(process.env.TUNE || '{}'));
const n = +process.argv[2] || 40;
const rows = [duel('legend', 'casual', n), duel('hard', 'casual', n), duel('normal', 'casual', n), duel('legend', 'normal', n), duel('casual', 'casual', n)];
console.table(rows);
if (process.argv[3]) require('fs').writeFileSync(process.argv[3], JSON.stringify(rows, null, 1));
