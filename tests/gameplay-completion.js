// 0.6.0 验收：真实联赛结构、升降级、国内杯赛、欧冠联赛、犯规频率、薪资底线与抢人、断球、定位球主罚
const { NX, mk } = require('./fixtures.js');
let pass = 0, fail = 0; const t0 = Date.now();
function test(name, fn) { const t = Date.now(); try { const info = fn(); pass++; console.log(`✔ ${name} ${info || ''} (${Date.now() - t}ms)`); } catch (e) { fail++; console.log(`✘ ${name} → ${e.message}`); } }
function assert(c, m) { if (!c) throw new Error(m); }
const Mt = NX.Match, I = Mt._i;

test('S04 自动模拟中的犯规频率下调（场均 1.5–3.5 次，0.5.0 约 3.5 次）', () => {
  let f = 0; const N = 30;
  for (let i = 0; i < N; i++) { const S = Mt.create({ home: mk(78), away: mk(76), seed: 'f6' + i }); S.fast = true; Mt.simulate(S); f += S.refStats.fouls; }
  const avg = f / N; assert(avg >= 1.5 && avg <= 3.5, '场均犯规 ' + avg.toFixed(1)); return `场均犯规 ${avg.toFixed(1)}`;
});
test('S05 高能力球员有薪资底线', () => {
  const w = NX.World.create({ seed: 's6m', settings: { mode: 'real', realClub: 'BAR' } }); const c = w.clubs[w.userClub];
  const top = Object.values(w.players).filter(p => !p.retired && p.ovr >= 90);
  for (const p of top) { const need = NX.Market.demandWage(w, p, c); const floor = 20000 * Math.pow(1.12, p.ovr - 80) * (p.age >= 37 ? 0.6 : p.age >= 34 ? 0.75 : 1); assert(need >= floor * 0.99, `${p.name}（${p.ovr}）只要 ${need}`); }
  return `${top.length} 名 90+ 球员全部达到底线`;
});
test('S06 断球指令：预览显示对手传给该接球人的成功率明显下降', () => {
  const S = Mt.create({ home: mk(76), away: mk(76), seed: 'bl6' }); S.fast = true; S.phase = 'defense'; S.poss = 0; S.setPiece = null; S.kickoff = null; S.teams[1].dp = 4;
  const c = I.onPitch(S, 0).find(m => m.ref.pos === 'CM'); I.setPos(S, c, 50, 34); I.giveBall(S, c);
  const t = I.onPitch(S, 0).find(m => m.ref.pos === 'ST');
  const d = I.onPitch(S, 1).filter(m => m.ref.pos !== 'GK').sort((a, b) => Math.hypot(a.x - (c.x + t.x) / 2, a.y - (c.y + t.y) / 2) - Math.hypot(b.x - (c.x + t.x) / 2, b.y - (c.y + t.y) / 2))[0];
  const pv = Mt.defPreview(S, { type: 'blockLane', id: d.id, target: t.id }); assert(pv.ok, '断球预览失败：' + pv.warn.join());
  const m = /(\d+)% → (\d+)%/.exec(pv.risk.join(' ')); assert(m && +m[1] - +m[2] >= 20, '封堵效果不明显：' + pv.risk[0]);
  return pv.risk[0];
});
test('S07 定位球：默认最合适的主罚球员，可在踢出前更换', () => {
  const S = Mt.create({ home: mk(78), away: mk(76), seed: 'sp6' }); S.fast = true;
  I.setPiece(S, 0, 'corner', 105, 0.5, null); const tk = S.P[S.setPiece.taker];
  const best = Math.max(...I.onPitch(S, 0).filter(m => m.ref.pos !== 'GK').map(m => I.A(m, 'crs') * 0.7 + I.A(m, 'lpa') * 0.3));
  assert(Math.abs(I.A(tk, 'crs') * 0.7 + I.A(tk, 'lpa') * 0.3 - best) < 0.01 || S.teams[0].ck === tk.id, '角球不是最合适的人主罚');
  const o = I.onPitch(S, 0).find(m => m !== tk && m.ref.pos !== 'GK'); const r = Mt.changeTaker(S, o.id);
  assert(r.ok && S.setPiece.taker === o.id && S.ball.owner === o.id, '更换主罚失败');
  return `${tk.ref.short} 主罚角球 → 换成 ${o.ref.short}`;
});
test('S09 头球：接高空球后可以头球攻门 / 头球摆渡；争顶比头球能力，强的一方赢得多', () => {
  const S = Mt.create({ home: mk(78), away: mk(76), seed: 'hd6' }); S.setPiece = null; S.kickoff = null;
  const c = Mt.carrier(S); const mate = I.onPitch(S, 0).find(p => p !== c && p.ref.pos !== 'GK'); I.setPos(S, mate, c.x + 6, c.y + 3);
  assert(!Mt.preview(S, { type: 'headPass', from: c.id, to: mate.id }).ok, '地面球也能头球摆渡');
  c.fromCross = true; const pv = Mt.preview(S, { type: 'headPass', from: c.id, to: mate.id }); assert(pv.ok && pv.ap === 1, '头球摆渡预览失败');
  assert(Mt.preview(S, { type: 'header', from: c.id }).ok, '头球攻门不可用');
  assert(Mt.act(S, { type: 'headPass', from: c.id, to: mate.id }).ok, '头球摆渡执行失败');
  // 争顶：头球 95 的中卫 vs 头球 40 的前锋
  let win = 0; const N = 400;
  for (let i = 0; i < N; i++) { const T = Mt.create({ home: mk(76), away: mk(76), seed: 'ad' + i }); const att = I.onPitch(T, 0).find(p => p.ref.pos === 'ST'), def = I.onPitch(T, 1).find(p => p.ref.pos === 'CB');
    att.ref.sub.hea = 40; att.ref.sub.str = 50; def.ref.sub.hea = 95; def.ref.sub.str = 90; I.setPos(T, att, 90, 34); I.setPos(T, def, 91, 34.5); const d = I.aerialDuel(T, att, 90, 34); if (d && d.won) win++; }
  assert(win / N < 0.3, '弱头球前锋赢得太多：' + win / N);
  return `头球摆渡成功率预估 ${Math.round(pv.p * 100)}%；弱头球前锋对强头球中卫争顶胜率 ${Math.round(win / N * 100)}%`;
});
test('S10 加薪仅面向低薪首发并有8周冷却',()=>{
  const w=NX.World.create({seed:'raise-cooldown',settings:{mode:'real',realClub:'BAR'}});
  const c=w.clubs[w.userClub], players=c.squad.map(id=>w.players[id]);
  const rng={chance:()=>true,pick:items=>items.find(x=>x.id==='raise')||items[0]};
  w.inbox=[]; for(const p of players) p.wage=NX.Market.demandWage(w,p,c)*2;
  NX.Season.Events.maybe(w,rng); assert(!w.inbox.length,'高薪球员仍申请加薪');
  const p=w.players[c.lineup.slots.find(Boolean)]; p.wage=1; p.injury=0;
  NX.Season.Events.maybe(w,rng); assert(w.inbox[0]?.pid===p.id,'低薪首发未申请');
  NX.Season.Events.resolve(w,w.inbox[0].id,1);
  w.week+=1; NX.Season.Events.maybe(w,rng); assert(w.inbox.length===1,'冷却期间重复申请');
  w.week+=7; NX.Season.Events.maybe(w,rng); assert(w.inbox.length===2,'冷却结束后未恢复');
});
console.log(`\n${pass}/${pass + fail} 通过，总耗时 ${Math.round((Date.now() - t0) / 1000)}s`);
process.exit(fail ? 1 : 0);

