// 用某个已发布版本的代码生成真实存档夹具（每次发布前运行一次并提交，作为以后所有版本的兼容性测试对象）
// 用法：git worktree add /tmp/rel <发布提交>；node tests/make_save_fixture.js /tmp/rel v030
const root = process.argv[2], tag = process.argv[3];
const NX = require(root + '/tests/load.js');
const fs = require('fs');
const cases = [['elite', { mode: 'real', realClub: 'BAR' }, 10], ['mid', { mode: 'random' }, 6], ['amateur', { mode: 'scratch', startTier: 3 }, 30]];
for (const [name, settings, weeks] of cases) {
  const w = NX.World.create({ seed: 'oldsave-' + name, settings });
  for (let i = 0; i < weeks; i++) NX.Season.advanceWeek(w);
  // 模拟玩家操作：签一名自由球员、改一次资金状态
  const c = w.clubs[w.userClub];
  const fa = w.freeAgents.map(id => w.players[id]).filter(p => p).sort((a, b) => b.ovr - a.ovr)[0];
  if (fa) NX.Market.transfer(w, fa, c, { fee: 0, wage: 2000, years: 2 });
  const rec = NX.Save.makeRecord(w, 'old_' + tag + '_' + name, `旧存档 ${tag} ${name}`, 'manual');
  fs.writeFileSync(require('path').join(__dirname, 'fixtures', 'saves', `${tag}_${name}.json.gz`), require('zlib').gzipSync(JSON.stringify({ format: 'football-nexus-save', rec }), { level: 9 }));
  console.log(tag, name, NX.VERSION, 'saveV', rec.saveVersion, 'club', rec.club, 'y/w', rec.year, rec.week, 'size', (rec.size / 1e6).toFixed(2) + 'MB', 'tier', NX.Club.tierOf(w, c), 'money', Math.round(c.money / 1e6) + 'M');
}
