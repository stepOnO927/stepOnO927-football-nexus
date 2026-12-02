// 性能测试：世界生成、单场模拟、周推进、多赛季内存与存档体积
const NX = require('./load.js');
const { mk } = require('./fixtures.js');
const out = {};
let t = Date.now(); const w = NX.World.create({ seed: 'perf', settings: { mode: 'random' } }); out.worldGenMs = Date.now() - t;
t = Date.now(); for (let i = 0; i < 40; i++) { const S = NX.Match.create({ home: mk(75), away: mk(75), seed: 'p' + i }); S.fast = true; NX.Match.simulate(S); } out.fastMatchMs = (Date.now() - t) / 40;
t = Date.now(); for (let i = 0; i < 20; i++) { const S = NX.Match.create({ home: mk(75), away: mk(75), seed: 'q' + i }); NX.Match.simulate(S); } out.fullAIMatchMs = (Date.now() - t) / 20;
const heap = () => Math.round(process.memoryUsage().heapUsed / 1048576);
out.heapStartMB = heap(); out.saveStartMB = +(NX.Save.serialize(w).size / 1048576).toFixed(2);
const weekMs = [];
const seasons = +(process.argv[2] || 5);
for (let s = 0; s < seasons; s++) {
  for (let k = 0; k < 28; k++) { t = Date.now(); NX.Season.advanceWeek(w); if (w.week >= 2 && w.week <= 27) weekMs.push(Date.now() - t); }
  if (global.gc) global.gc();
  out['season' + (s + 1)] = { heapMB: heap(), saveMB: +(NX.Save.serialize(w).size / 1048576).toFixed(2), players: Object.keys(w.players).length, active: Object.values(w.players).filter(p => !p.retired).length, news: w.news.length };
}
out.avgWeekMs = Math.round(weekMs.reduce((a, b) => a + b, 0) / weekMs.length); out.maxWeekMs = Math.max(...weekMs);
console.log(JSON.stringify(out, null, 1));
require('fs').writeFileSync(__dirname + '/perf_results.json', JSON.stringify(out, null, 2));
