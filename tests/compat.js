// 强制验收：旧版本存档兼容 + 转会市场有效供给（真实尝试签约）。
// 旧存档由旧版本代码实际生成（tests/fixtures/saves/*.json.gz，生成脚本见 docs/SAVE_COMPAT.md）。
const NX = require('./load.js');
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const results = []; const T0 = Date.now();
function test(name, fn) { if (process.env.ONLY && !process.env.ONLY.split(',').some(k => name.startsWith(k))) return; const t = Date.now(); try { const info = fn(); results.push({ name, ok: true, info: info || '' }); console.log('✔', name, info || '', `(${Date.now() - t}ms)`); } catch (e) { results.push({ name, ok: false, info: e.message }); console.log('✘', name, '→', e.message, e.stack.split('\n').slice(1, 3).join(' | ')); } }
function assert(c, m) { if (!c) throw new Error(m); }
const DIR = path.join(__dirname, 'fixtures', 'saves');
const FIX = fs.readdirSync(DIR).filter(f => f.endsWith('.json.gz')).sort();
const readRec = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, f))).toString('utf8')).rec;
const loaded = {};

for (const f of FIX) {
  test(`S-${f} 旧存档迁移：资金/阵容/合同/赛季进度/历史全部保留`, () => {
    const rec = readRec(f);
    const raw = JSON.parse(rec.data);
    const dataBefore = rec.data;
    const { w, log } = NX.Save.restore(rec);
    assert(rec.data === dataBefore, '迁移修改了原始存档记录');
    const from = rec.saveVersion || 0;
    assert(log.length === NX.SAVE_VERSION - from && log[log.length - 1] === `v${NX.SAVE_VERSION - 1}→v${NX.SAVE_VERSION}`, '迁移链不完整：' + log.join(','));
    assert(w.saveVersion === NX.SAVE_VERSION, '迁移后存档版本错误');
    const ru = raw.clubs[raw.userClub], uc = w.clubs[w.userClub];
    assert(uc.money === ru.money && uc.debt === ru.debt, `资金被改变 ${ru.money} → ${uc.money}`);
    assert(uc.squad.slice().sort().join() === ru.squad.slice().sort().join(), '阵容被改变');
    for (const id of ru.squad) assert(w.players[id].contractEnd === raw.players[id].contractEnd && w.players[id].wage === raw.players[id].wage, '合同被改变：' + id);
    assert(w.year === raw.year && w.week === raw.week, '赛季进度被改变');
    assert(w.history.seasons.length === raw.history.seasons.length && w.history.transfers.length === raw.history.transfers.length, '历史记录被改变');
    assert(JSON.stringify(uc.facilities) === JSON.stringify(ru.facilities), '设施被改变');
    for (const id of Object.keys(raw.players)) assert(w.players[id], '原有球员丢失：' + id);
    // 新增内容融入且不冲突
    const persons = Object.values(w.players).filter(p => p.real && !p.retired).map(p => p.person);
    assert(new Set(persons).size === persons.length, '同一真实人物出现了两次');
    const newIds = Object.keys(w.players).filter(id => !raw.players[id]);
    if (from < 2) assert(newIds.length > 50, '没有补充新人才');
    // v3：每名本队球员都有一双球鞋，且装备不改变基础属性
    // v3 及以后的存档：原有装备原样保留（新签球员要等员工每周补鞋，没有鞋是合法的游戏状态）
    for (const id of ru.squad) { const p = w.players[id], o = raw.players[id];
      if (from < 3) assert(p.boot && w.gear.inv[p.boot], '迁移后球员没有球鞋：' + id);
      else assert(p.boot === o.boot && (!o.boot || w.gear.inv[p.boot]), '迁移改变了球员装备：' + id);
      assert(JSON.stringify(p.sub) === JSON.stringify(o.sub), '迁移改变了球员基础属性'); }
    if (from >= 3) assert(JSON.stringify(Object.keys(w.gear.inv).sort()) === JSON.stringify(Object.keys(raw.gear.inv).sort()), '迁移改变了装备仓库');
    // 集团数据在 0.4.0 中是首次使用时才创建的（懒初始化）：v3 存档里没有也正常，有就必须保留
    assert(w.profile && w.collect && (from >= 3 ? !!w.group === !!raw.group : w.group), '缺少个人档案/集团/收藏数据');
    // v4：手机系统状态 + 历史传奇注入（只新增，不出现重复人物）
    assert(w.os, '缺少手机系统状态');
    if (from < 4) assert(w.market && w.market.migratedV4, '没有执行 v4 迁移');
    // v5：旧存档保持经典联赛结构；AI 原创俱乐部换成真实俱乐部时不能碰玩家俱乐部
    assert(w.structure === 1 && w.market.migratedV5, '没有执行 v5 迁移');
    assert(w.clubs[w.userClub].name === raw.clubs[raw.userClub].name, 'v5 迁移改动了玩家俱乐部');
    for (const id of Object.keys(w.signatures || {})) assert(NX.Skills.get(id), '专属技能未注册：' + id);
    const d = NX.Talent.distribution(w);
    loaded[f] = w;
    return `${rec.club}（${rec.version}）：迁移 ${log.join(',')}；新增球员 ${newIds.length}${w.market.migratedV2 ? `（真实 ${w.market.migratedV2.realAdded}）` : ''}；球鞋 ${Object.keys(w.gear.inv).length} 双；人才池 90+ ${d.bands['98-99'] + d.bands['95-97'] + d.bands['90-94']} 人、80–89 ${d.bands['80-89']} 人`;
  });
}

test('S-迁移幂等：同一存档迁移两次结果一致，且新版本存档可再次读写', () => {
  const rec = readRec(FIX[0]);
  const a = NX.Save.restore(rec).w;
  const rec2 = NX.Save.makeRecord(a, 'x', 'x');
  const b = NX.Save.restore(rec2);
  assert(b.log.length === 0, '新版本存档被重复迁移');
  const again = NX.Save.MIGRATIONS[2](NX.Save.MIGRATIONS[1](JSON.parse(rec2.data))); // 再执行一次迁移也不能破坏数据
  assert(again.clubs[again.userClub].money === a.clubs[a.userClub].money, '重复迁移改变了资金');
  return `新存档 ${(rec2.size / 1e6).toFixed(2)}MB，读写一致`;
});

test('S-迁移失败时保留原始存档（不覆盖、不删除），并给出错误', () => {
  const rec = readRec(FIX[1]); const before = rec.data;
  const orig = NX.Save.MIGRATIONS[2];
  NX.Save.MIGRATIONS[2] = w => { const c = w.clubs[w.userClub]; c.money = 0; w.saveVersion = 3; return w; }; // 模拟一个有缺陷的迁移：清空资金
  let err = null; try { NX.Save.restore(rec); } catch (e) { err = e; } finally { NX.Save.MIGRATIONS[2] = orig; }
  assert(err && /迁移校验失败/.test(err.message), '有缺陷的迁移没有被拦截');
  assert(rec.data === before, '原始存档被修改');
  const ok = NX.Save.restore(rec); assert(ok.w.saveVersion === NX.SAVE_VERSION, '修复后仍无法读取');
  return '缺陷迁移被拦截：' + err.message.slice(0, 40);
});

test('S-高版本存档被拒绝、损坏存档被拒绝', () => {
  const rec = readRec(FIX[0]);
  const hi = Object.assign({}, rec); const o = JSON.parse(rec.data); o.saveVersion = 99; hi.data = JSON.stringify(o); hi.checksum = NX.hashStr(hi.data).toString(16);
  let e1 = null; try { NX.Save.restore(hi); } catch (e) { e1 = e; } assert(e1 && /高于/.test(e1.message), '高版本未被拒绝');
  const bad = Object.assign({}, rec, { data: rec.data.slice(0, -10) + '0000000000' });
  let e2 = null; try { NX.Save.restore(bad); } catch (e) { e2 = e; } assert(e2 && /损坏/.test(e2.message), '损坏未被检测');
  return '均被拒绝';
});

test('S-迁移后的旧存档可以继续游戏（推进 4 周、比赛与转会正常）', () => {
  let n = 0;
  for (const f of Object.keys(loaded)) { const w = loaded[f]; for (let i = 0; i < 4; i++) NX.Season.advanceWeek(w); n++; assert(Object.values(w.clubs).every(c => Number.isFinite(c.money)), '财务数值异常'); }
  return `${n} 个存档各推进 4 周`;
});

// ---------------- 转会市场有效供给（真实尝试签约） ----------------
const TIERS = [['业余俱乐部', 'amateur'], ['中型职业俱乐部', 'mid'], ['世界级豪门', 'elite']];
function tryBuy(w, maxN, filter) {
  const uc = w.clubs[w.userClub]; let tried = 0, ok = 0; const got = [];
  const old = w.settings.transferLimit; w.settings.transferLimit = false; // 测试中忽略转会窗口
  const cands = NX.Talent.pool(w).concat(Object.values(w.players).filter(p => p.club && p.club !== uc.id && !p.retired && !p.youth)).filter(filter).sort((a, b) => b.ovr - a.ovr);
  const seen = new Set();
  for (const p of cands) {
    if (seen.has(p.id) || tried >= maxN) continue; seen.add(p.id);
    const v = NX.Talent.viable(w, p, uc); if (!v.ok) continue;
    tried++;
    const r = v.loan ? NX.Market.loanIn(w, uc, p) : NX.Market.negotiate(w, p, uc, { fee: p.club ? v.fee : 0, signOn: v.signOn, wage: v.wage, years: 3, playtime: 'key' });
    if (r.ok) { ok++; got.push(`${p.ovr}${v.loan ? '租' : ''}`); }
  }
  w.settings.transferLimit = old;
  return { tried, ok, got };
}
for (const [label, key] of TIERS) {
  test(`M-${label}：各位置都有可签约的好球员，实际签约成功`, () => {
    const f = FIX.find(x => x.startsWith('v020_') && x.includes(key));
    const w = NX.Save.restore(readRec(f)).w; const uc = w.clubs[w.userClub];
    const room = NX.Market.wageRoom(w, uc);
    // 统计（不执行）：各位置/预算的有效供给
    const eff = Object.values(w.players).filter(p => !p.retired && !p.youth && p.club !== uc.id && p.ovr >= 70).map(p => ({ p, v: NX.Talent.viable(w, p, uc) })).filter(x => x.v.ok);
    const fam = {}; for (const x of eff) if (x.p.ovr >= Math.max(72, NX.Club.strength(w, uc) - 4)) fam[NX.M.FAMILY[x.p.pos]] = (fam[NX.M.FAMILY[x.p.pos]] || 0) + 1;
    for (const k of ['G', 'D', 'M', 'A']) assert((fam[k] || 0) >= 3, `${NX.Talent.FAM_CN[k]} 有效人选不足（${fam[k] || 0}）`);
    const free = eff.filter(x => !x.p.club && x.p.ovr >= 80).length, loans = eff.filter(x => x.v.loan && x.p.ovr >= 80).length, young = eff.filter(x => x.p.age <= 21 && x.p.pot >= 88).length;
    // 实际签约：最多尝试 8 名“可承担且有意愿”的人选
    const r = tryBuy(w, 8, p => p.ovr >= 70);
    assert(r.ok >= 4, `实际签约成功太少：${r.ok}/${r.tried}`);
    return `资金 €${(uc.money / 1e6).toFixed(1)}M，周薪上限 €${Math.round(room / 1000)}k；有效人选（≥阵容水平-4）门将 ${fam.G}/后卫 ${fam.D}/中场 ${fam.M}/前锋 ${fam.A}；80+ 自由球员 ${free}、80+ 可租借 ${loans}、潜力≥88 青年 ${young}；实际尝试 ${r.tried} 次成功 ${r.ok} 次（${r.got.join(' ')}）`;
  });
}

test('M-市场刷新有效：12 周内出现新的市场状态、球探周报与机会事件', () => {
  const w = NX.Save.restore(readRec(FIX.find(x => x.includes('v020_mid')))).w;
  const snap = new Set(NX.Talent.pool(w).map(p => p.id));
  const inbox0 = w.inbox.length;
  for (let i = 0; i < 12; i++) NX.Season.advanceWeek(w);
  const now = NX.Talent.pool(w); const fresh = now.filter(p => !snap.has(p.id)).length;
  const mails = w.inbox.slice(0, w.inbox.length - inbox0).filter(m => /球探周报|经纪人|挂牌|清仓|租借|传奇|联系你/.test(m.title)).length;
  assert(fresh >= 30, '市场 12 周几乎没有变化：' + fresh);
  assert(mails >= 3, '没有市场邮件：' + mails);
  return `12 周内新进入人才池 ${fresh} 人；市场相关邮件 ${mails} 封`;
});

test('M-连续模拟两个赛季后供给仍然健康（不会被 AI 吸干，也不会膨胀）', () => {
  const w = NX.Save.restore(readRec(FIX.find(x => x.includes('v020_mid')))).w;
  const d0 = NX.Talent.distribution(w);
  for (let i = 0; i < 56; i++) NX.Season.advanceWeek(w);
  const d1 = NX.Talent.distribution(w);
  const top = d => d.bands['98-99'] + d.bands['95-97'] + d.bands['90-94'];
  assert(top(d1) >= top(d0) * 0.6, `顶级人才被吸干：${top(d0)} → ${top(d1)}`);
  assert(d1.total < 1400, '人才池无限膨胀：' + d1.total);
  const L0 = w.leagues[0]; const avg = L0.clubs.map(id => NX.Club.strength(w, w.clubs[id])).reduce((a, b) => a + b, 0) / L0.clubs.length;
  assert(avg < 90, '顶级联赛实力膨胀：' + avg.toFixed(1));
  return `人才池 ${d0.total} → ${d1.total}；90+ ${top(d0)} → ${top(d1)}；80+ 门将 ${d0.fam.G} → ${d1.fam.G}；顶级联赛平均实力 ${avg.toFixed(1)}`;
});

test('M-性能：市场扩充后查询与周推进不卡顿', () => {
  const w = loaded[Object.keys(loaded)[0]];
  let t = Date.now(); for (const s of ['all', 'stars', 'free', 'castoff', 'gems', 'loan', 'bargain', 'picks', 'emergency']) NX.Market.query(w, { scope: s, sort: 'ratio' }); const q = Date.now() - t;
  t = Date.now(); NX.Market.query(w, { scope: 'all', viable: true, sort: 'willing' }); const qv = Date.now() - t;
  const { r } = NX.World.rngOf(w);
  t = Date.now(); for (let i = 0; i < 4; i++) { w.week = (w.week % 26) + 1; NX.Talent.weekly(w, r); } const tk = (Date.now() - t) / 4;
  t = Date.now(); NX.Season.advanceWeek(w); const wk = Date.now() - t;
  assert(qv < 1500 && tk < 400, `过慢：查询 ${qv}ms，市场周更新 ${tk}ms`);
  return `9 个分类查询共 ${q}ms；全库“预算内且愿意”筛选 ${qv}ms；市场每周更新 ${tk.toFixed(0)}ms；推进一周（含全世界比赛模拟）${wk}ms；球员总数 ${Object.keys(w.players).length}`;
});

const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} 通过，总耗时 ${((Date.now() - T0) / 1000).toFixed(0)}s`);
fs.writeFileSync(path.join(__dirname, 'compat_results.json'), JSON.stringify(results, null, 2));
process.exit(pass === results.length ? 0 : 1);
