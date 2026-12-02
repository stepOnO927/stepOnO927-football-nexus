// 场景测试：16 个战术场景 × 多种子；20 个门将场景 × 多种子 × 多名门将
const NX = require('./load.js');
const SC = NX.Scenarios;
function tactic(seeds = 10) {
  const out = [];
  for (const sc of SC.TACTIC) {
    let pass = 0, metric = 0, sample = '';
    for (let i = 0; i < seeds; i++) { const r = SC.runTactic(sc, sc.id + ':' + i); if (r.pass) pass++; metric += +r.metric || 0; if (i === 0) sample = r.value; }
    out.push({ id: sc.id, name: sc.name, passRate: +(pass / seeds).toFixed(2), avgMetric: +(metric / seeds).toFixed(2), sample: String(sample).slice(0, 90) });
  }
  return out;
}
function gk(seeds = 30, gks = [60, 88]) {
  const out = [];
  for (const sc of SC.GKS) for (const g of gks) {
    const rows = []; for (let i = 0; i < seeds; i++) rows.push(SC.runGK(sc, sc.id + ':' + i, g));
    const cnt = k => rows.filter(r => r.result === k).length;
    const on = rows.filter(r => r.onTarget);
    const row = { id: sc.id, name: sc.name, gk: g, n: seeds,
      goal: +(rows.filter(r => r.goal).length / seeds).toFixed(2),
      savePct: on.length ? +(on.filter(r => !r.goal).length / on.length).toFixed(2) : null,
      catch: cnt('catch'), parryWide: cnt('parryWide') + cnt('tipOver'), parrySide: cnt('parrySide'), parryDanger: cnt('parryDanger'), fumble: cnt('fumble'), post: cnt('post'),
      react: on.length ? +(on.reduce((a, r) => a + (r.react || 0), 0) / on.length).toFixed(2) : null,
      posErr: +(rows.reduce((a, r) => a + r.posErr, 0) / seeds).toFixed(2),
      other: [...new Set(rows.map(r => r.result))].slice(0, 6).join('/') };
    if (sc.action === 'through') { row.sweepGo = rows.filter(r => r.sweepGo).length; row.gkWon = cnt('gkWon'); row.defWon = cnt('defWon'); row.attWon = cnt('attWon'); row.offside = cnt('offside'); }
    if (sc.action === 'cross' || sc.action === 'corner') { row.claim = cnt('claim'); row.punch = cnt('punch'); row.gkError = cnt('gkError'); row.attWon = cnt('attWon'); row.defWon = cnt('defWon'); row.stay = rows.filter(r => r.decision === 'stay').length; }
    if (sc.action === 'penalty') row.guessed = rows.filter(r => r.guessed).length;
    if (sc.action === 'dist') { row.backToDef = rows.filter(r => r.backToDef).length; row.kept = rows.filter(r => r.kept).length; row.pressedTarget = rows.filter(r => r.pressedTarget).length; }
    if (sc.follow) row.secondGK = rows.filter(r => r.second === 'gk').length, row.secondAtt = rows.filter(r => r.second === 'attacker').length;
    if (sc.action === 'position') row.depth = +(rows.reduce((a, r) => a + r.depth, 0) / seeds).toFixed(1);
    out.push(row);
  }
  return out;
}
module.exports = { tactic, gk };
if (require.main === module) {
  const t = Date.now();
  const T = tactic(+process.argv[2] || 10); console.table(T.map(r => ({ id: r.id, name: r.name, passRate: r.passRate, avgMetric: r.avgMetric })));
  const G = gk(+process.argv[3] || 30, [60, 88, 'neuer13', 'casillas08', 'courtois22', 'ederson19']);
  console.table(G.filter(r => r.gk === 60 || r.gk === 88).map(r => { const o = Object.assign({}, r); delete o.name; return o; }));
  require('fs').writeFileSync(process.argv[4] || 'docs/scenario_results.json', JSON.stringify({ tactic: T, gk: G, ms: Date.now() - t }, null, 1));
  console.log('耗时', (Date.now() - t) / 1000, 's');
}
