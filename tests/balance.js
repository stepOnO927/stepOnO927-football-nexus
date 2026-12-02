// 平衡基准：不同实力差/战术下的胜平负、进球、射门（使用背景快速AI）
const { NX, mk } = require('./fixtures.js');
function run(label, A, B, N = 120) {
  let w = [0, 0, 0], g = [0, 0], sh = 0, xg = 0;
  for (let i = 0; i < N; i++) { const S = NX.Match.create({ home: A(), away: B(), seed: label + i, neutral: true }); S.fast = true; NX.Match.simulate(S); w[S.result.winner === 0 ? 0 : S.result.winner === 1 ? 2 : 1]++; g[0] += S.teams[0].score; g[1] += S.teams[1].score; sh += S.teams[0].stats.shots + S.teams[1].stats.shots; xg += S.teams[0].stats.xg + S.teams[1].stats.xg; }
  const r = { label, wdl: w.map(x => Math.round(x / N * 100)).join('/'), goals: ((g[0] + g[1]) / N).toFixed(2), split: `${(g[0] / N).toFixed(2)}-${(g[1] / N).toFixed(2)}`, shots: (sh / N).toFixed(1), conv: ((g[0] + g[1]) / sh * 100).toFixed(0) + '%' };
  console.log(JSON.stringify(r)); return r;
}
const T = k => NX.Tactics.fromTemplate(k);
const which = process.argv[2] || 'all';
const out = [];
if (which === 'all' || which === 'eq') { out.push(run('60v60', () => mk(60), () => mk(60))); out.push(run('75v75', () => mk(75), () => mk(75))); out.push(run('85v85', () => mk(85), () => mk(85))); }
if (which === 'all' || which === 'gap') { out.push(run('73v76', () => mk(73), () => mk(76))); out.push(run('70v76', () => mk(70), () => mk(76))); }
if (which === 'all' || which === 'tac') { out.push(run('70LB v76', () => mk(70, '5-3-2', { tactics: T('lowblock') }), () => mk(76))); out.push(run('70CT v76', () => mk(70, '4-4-2', { tactics: T('counter') }), () => mk(76))); out.push(run('75HP v75', () => mk(75, '4-3-3', { tactics: T('highpress') }), () => mk(75))); }
module.exports = out;
