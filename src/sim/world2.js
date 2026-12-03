// 足球宇宙（第三阶段）：特殊拍卖与收藏市场、人物关系网络、年度颁奖典礼、独家技能进化、网络知名度
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const M = NX.M;
  const wk = w => w.year * 100 + w.week;
  // ======================== 特殊拍卖 / 地下收藏市场 ========================
  // 物品可能是假货、品质不一；鉴定师（需要雇佣）可以在出价前给出判断，准确率取决于能力。
  const LOTS = [
    ['legendBoot', '传奇球鞋', 'collect', [5e3, 8e4]], ['jersey', '退役球员签名球衣', 'collect', [2e3, 5e4]], ['ball', '经典比赛用球', 'collect', [1e3, 3e4]], ['notes', '训练笔记', 'collect', [500, 2e4]],
    ['trophy', '历史奖杯复制品', 'collect', [800, 1.5e4]], ['seat', '老球场座椅', 'collect', [200, 4e3]], ['bankrupt', '破产俱乐部资产包', 'club', [2e5, 3e6]], ['gym', '二手训练设备', 'club', [5e4, 6e5]],
    ['bus', '豪华球队大巴', 'club', [3e5, 1.2e6]], ['jet', '专用飞机', 'club', [6e6, 2.5e7]], ['rareGear', '原创稀有装备', 'collect', [1e3, 2e4]], ['card', '奇葩会员卡', 'collect', [20, 800]],
  ];
  const FLAVOR = { card: ['终身免费热狗卡（仅限 1998 年）', '某球会 VVIP 卡，背面写着“请勿相信”', '球迷协会第 0001 号会员卡'], notes: ['据称是某传奇主帅的战术笔记，第三页画着一只猫', '青训教练手写的 200 页训练日志'], seat: ['老球场 B 区 12 排 7 号座椅', '据说有人在这把椅子上见证了绝杀'] };
  function initCollect(w) { if (!w.collect) w.collect = { v: 1, lots: [], owned: [], appraiser: null, log: [], seq: 0, assets: {} }; return w.collect; }
  function legendName(w, rng) { const leg = (w.history && w.history.legends || []).map(x => x.name).concat(Object.values(w.players).filter(p => p.retired && p.career && p.career.apps > 300).map(p => p.name)); return rng.pick(leg.length ? leg : ['一位退役传奇']); }
  function genLot(w, rng) {
    const C = initCollect(w); const [kind, name, cat, [lo, hi]] = rng.pick(LOTS);
    const quality = rng.int(1, 5); const fake = cat === 'collect' && rng.chance(kind === 'legendBoot' || kind === 'jersey' ? 0.28 : 0.15);
    const base = Math.round(rng.float(lo, hi) * (0.6 + quality * 0.15));
    let title = name, prov = [];
    if (kind === 'jersey') title = `${legendName(w, rng)} 签名球衣`;
    if (kind === 'legendBoot') { const s = rng.pick(NX.BootData.REAL.filter(r => r.year < 2012)); title = `${s.brand} ${s.model}（据称为比赛实穿）`; }
    if (FLAVOR[kind]) title = rng.pick(FLAVOR[kind]);
    prov = [`${w.year - rng.int(5, 30)} 年：首次出现在私人收藏`, rng.chance(0.5) ? `${w.year - rng.int(1, 4)} 年：在 FootBay 转手` : '来源记录不完整', fake ? '（证书印章与同期文件不一致——只有鉴定能发现）' : '附带俱乐部出具的证书'];
    const lot = { id: 'lot' + (++C.seq), kind, cat, title, quality, fake, trueValue: fake ? Math.round(base * 0.05) : base, estimate: Math.round(base * rng.float(0.75, 1.35)), prov: prov.filter(x => !x.startsWith('（')), hidden: prov, ends: wk(w) + 2, bids: [] };
    C.lots.push(lot); return lot;
  }
  function hireAppraiser(w, tier) { const C = initCollect(w); const T = [['见习鉴定师', 0.6, 2e3], ['资深鉴定师', 0.8, 8e3], ['传奇鉴定师', 0.95, 2.5e4]][tier]; const P = NX.Empire.initProfile(w); if (P.wealth < T[2]) return { ok: false, why: '个人资金不足' }; P.wealth -= T[2]; C.appraiser = { name: T[0], acc: T[1], uses: 5 }; return { ok: true }; }
  function appraise(w, lotId, rng) {
    const C = initCollect(w); const lot = C.lots.find(l => l.id === lotId);
    if (!C.appraiser || C.appraiser.uses <= 0) return { ok: false, why: '需要先雇佣鉴定师（每次雇佣可鉴定 5 件）' };
    C.appraiser.uses--; const right = rng.chance(C.appraiser.acc);
    const verdict = right ? !lot.fake : lot.fake; // 判断失误时结论相反
    lot.appraised = { authentic: verdict, value: Math.round((verdict ? lot.trueValue || lot.estimate : lot.estimate * 0.05) * rng.float(0.85, 1.15)), by: C.appraiser.name };
    return { ok: true, lot };
  }
  // 出价：与 AI 收藏家竞价（AI 的出价围绕真实价值，因此假货往往很少人追高）
  function bid(w, lotId, amount, rng) {
    const C = initCollect(w); const lot = C.lots.find(l => l.id === lotId); if (!lot) return { ok: false, why: '拍品已结束' };
    const payer = lot.cat === 'club' ? w.clubs[w.userClub] : NX.Empire.initProfile(w);
    const funds = lot.cat === 'club' ? payer.money : payer.wealth;
    if (amount > funds) return { ok: false, why: lot.cat === 'club' ? '俱乐部资金不足' : '个人资金不足' };
    const rival = Math.round((lot.fake ? lot.estimate * rng.float(0.2, 0.7) : lot.trueValue * rng.float(0.7, 1.3)));
    lot.bids.push({ who: '你', amt: amount }, { who: rng.pick(['匿名收藏家', '中东财团代表', '某俱乐部老板', '球鞋博主 Sneaker_K']), amt: rival });
    C.lots = C.lots.filter(l => l !== lot);
    if (amount <= rival) { C.log.unshift({ at: wk(w), t: `竞拍失败：${lot.title}（对手出价 ${NX.U.money(rival)}）` }); return { ok: false, why: `被 ${lot.bids[1].who} 以 ${NX.U.money(rival)} 拍走` }; }
    const price = Math.max(Math.round(rival * 1.05), Math.round(lot.estimate * 0.3));
    if (lot.cat === 'club') { payer.money -= price; NX.Club.book(payer, 'expense', 'assets', price); } else payer.wealth -= price;
    const item = Object.assign({}, lot, { paid: price, got: wk(w), prov: lot.hidden.concat([`${w.year} 年：在 NEXUS 特殊拍卖中以 ${NX.U.money(price)} 拍得`]) });
    C.owned.push(item);
    if (lot.kind === 'bus') C.assets.bus = true; if (lot.kind === 'jet') C.assets.jet = true; if (lot.kind === 'gym') C.assets.gym = (C.assets.gym || 0) + 1;
    if (lot.kind === 'bankrupt') { const club = w.clubs[w.userClub]; club.facilities.training = Math.min(5, club.facilities.training + 1); }
    C.log.unshift({ at: wk(w), t: `拍得：${lot.title}（${NX.U.money(price)}）${lot.fake ? '' : ''}` });
    return { ok: true, price, item, revealFake: false };
  }
  function sellCollect(w, id) { const C = initCollect(w); const i = C.owned.findIndex(x => x.id === id); if (i < 0) return { ok: false, why: '找不到' }; const it = C.owned[i]; const v = Math.round(it.trueValue * (0.9 + it.quality * 0.03)); if (it.cat === 'club') { const c = w.clubs[w.userClub]; c.money += v; NX.Club.book(c, 'income', 'assets', v); if (it.kind === 'bus') C.assets.bus = false; if (it.kind === 'jet') C.assets.jet = false; if (it.kind === 'gym') C.assets.gym = Math.max(0, (C.assets.gym || 1) - 1); } else NX.Empire.initProfile(w).wealth += v; C.owned.splice(i, 1); return { ok: true, value: v, fake: it.fake }; }
  function weeklyCollect(w, rng) { const C = initCollect(w); C.lots = C.lots.filter(l => l.ends >= wk(w)); while (C.lots.length < 6) genLot(w, rng); }
  // ======================== 人物关系网络 ========================
  const REL = { friend: '好友', mentor: '师徒', teammate: '队友', rival: '竞争对手', biz: '商业伙伴', coach: '教练与球员', agent: '经纪代理', enemy: '敌对', partner: '长期合作' };
  const key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  function initRel(w) {
    if (w.rel && w.rel.v) return w.rel;
    w.rel = { v: 1, e: {}, log: [], agents: {} };
    rebuildSquad(w); return w.rel;
  }
  function edge(w, a, b) { return (w.rel && w.rel.e[key(a, b)]) || null; }
  function setEdge(w, a, b, type, v, why) { const R = initRel(w); const k = key(a, b); const old = R.e[k]; R.e[k] = { type, v: clamp(Math.round(v), -100, 100) }; if (why) R.log.unshift({ at: wk(w), a, b, type, v: R.e[k].v, why, prev: old ? old.v : null }); if (R.log.length > 80) R.log.length = 80; }
  // 本队关系：同国籍或有共同前东家 → 好友；年龄差 ≥8 同位置族群 → 师徒；同位置相近评分 → 竞争对手；玩家与每名球员 → 教练与球员
  function rebuildSquad(w) {
    const R = w.rel; const c = w.clubs[w.userClub]; if (!c) return;
    const ps = c.squad.map(id => w.players[id]).filter(Boolean);
    const clubs = p => new Set((p.history || []).map(h => h.club));
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j], k = key(a.id, b.id); if (R.e[k]) continue;
      const sameNat = a.nat === b.nat, shared = [...clubs(a)].some(x => clubs(b).has(x)), fam = M.FAMILY[a.pos] === M.FAMILY[b.pos];
      if (fam && Math.abs(a.age - b.age) >= 8 && NX.hashStr(k) % 3 === 0) R.e[k] = { type: 'mentor', v: 40 };
      else if ((sameNat && NX.hashStr(k) % 4 === 0) || shared) R.e[k] = { type: 'friend', v: 45 + NX.hashStr(k) % 30 };
      else if (a.pos === b.pos && Math.abs(a.ovr - b.ovr) <= 4 && NX.hashStr(k) % 3 === 0) R.e[k] = { type: 'rival', v: -10 - NX.hashStr(k) % 20 };
    }
    for (const p of ps) { const k = key('ME', p.id); if (!R.e[k]) R.e[k] = { type: 'coach', v: Math.round(((p.morale || 70) - 50) / 2) }; }
    // 经纪人（虚构）
    const AG = ['星途体育经纪', 'Golden Gate Agency', '北极星经纪', 'Nexus Talent', '老杰克经纪工作室'];
    for (const p of ps) if (p.ovr >= 70 && !R.agents[p.id]) R.agents[p.id] = AG[NX.hashStr(p.id + 'ag') % AG.length];
  }
  function friendsAt(w, p, clubId) { const R = w.rel; if (!R) return []; const c = w.clubs[clubId]; if (!c) return []; return c.squad.filter(id => { const e = R.e[key(p.id, id)]; return e && (e.type === 'friend' || e.type === 'mentor') && e.v >= 40; }); }
  // 每周：关系变化事件 + 对士气/更衣室的真实影响（有上限，避免一次转会引发大规模不满）
  function weeklyRel(w, rng) {
    const R = initRel(w); rebuildSquad(w); const c = w.clubs[w.userClub]; if (!c) return;
    const ps = c.squad.map(id => w.players[id]).filter(Boolean); const starters = new Set(c.lineup ? c.lineup.slots : []);
    for (const p of ps) {
      let d = 0;
      for (const q of ps) { if (q === p) continue; const e = R.e[key(p.id, q.id)]; if (!e) continue; if (e.type === 'friend' && starters.has(q.id)) d += 0.3; if (e.type === 'enemy') d -= 0.6; if (e.type === 'rival' && starters.has(q.id) && !starters.has(p.id)) d -= 0.3; }
      const ce = R.e[key('ME', p.id)]; if (ce) d += ce.v / 100;
      p.morale = clamp((p.morale || 70) + clamp(d, -2, 2), 5, 100);
    }
    if (rng.chance(0.5) && ps.length > 2) {
      const a = rng.pick(ps), b = rng.pick(ps.filter(x => x !== a)); const e = R.e[key(a.id, b.id)];
      const ev = rng.weighted(['celebrate', 'training', 'dinner', 'argue', 'help'], x => ({ celebrate: 3, training: 2, dinner: 2, argue: 1, help: 2 })[x]);
      const why = { celebrate: '一起庆祝进球', training: '训练中激烈对抗', dinner: '一起去吃了火锅', argue: '为点球主罚权争吵', help: '老队员主动指导年轻人' }[ev];
      const dv = { celebrate: 10, training: -6, dinner: 8, argue: -15, help: 12 }[ev];
      const nv = (e ? e.v : 0) + dv; const type = nv <= -40 ? 'enemy' : ev === 'help' && Math.abs(a.age - b.age) >= 6 ? 'mentor' : nv >= 40 ? 'friend' : e ? e.type : 'teammate';
      setEdge(w, a.id, b.id, type, nv, why);
    }
  }
  // 出售一名球员：只影响他的好友（每人 −3，最多 5 人）
  function onPlayerLeft(w, pid) { const R = w.rel; if (!R) return; let n = 0; for (const [k, e] of Object.entries(R.e)) { if (n >= 5) break; if (!k.split('|').includes(pid) || !(e.type === 'friend' && e.v >= 40)) continue; const other = k.split('|').find(x => x !== pid); const p = w.players[other]; if (p && p.club === w.userClub) { p.morale = clamp((p.morale || 70) - 3, 5, 100); n++; } } }
  // 谈话：效果取决于关系
  function talk(w, pid, tone) {
    const R = initRel(w); const p = w.players[pid]; const e = R.e[key('ME', pid)] || { type: 'coach', v: 0 };
    const good = tone === 'praise' ? 8 : tone === 'demand' ? (e.v >= 30 ? 6 : -8) : tone === 'promise' ? 5 : 0;
    setEdge(w, 'ME', pid, 'coach', e.v + good, { praise: '公开表扬', demand: '严格要求', promise: '承诺更多出场' }[tone]);
    p.morale = clamp((p.morale || 70) + good / 2, 5, 100);
    const line = good > 0 ? (e.v >= 40 ? '“教练，我明白，我会做得更好。”' : '“谢谢，我会努力的。”') : '“……我需要一点时间。”（关系变差）';
    return { ok: true, line, v: R.e[key('ME', pid)].v };
  }
  // ======================== 年度颁奖典礼 ========================
  function awards(w) {
    const ps = Object.values(w.players).filter(p => !p.retired && p.stats && p.stats.apps >= 8);
    const avgR = p => p.stats.rsum / Math.max(1, p.stats.apps);
    const top = (arr, f, n = 5) => arr.slice().sort((a, b) => f(b) - f(a)).slice(0, n);
    const scorers = Object.entries(w.season.scorers || {}).map(([id, g]) => ({ p: w.players[id], g })).filter(x => x.p && x.g > 0).sort((a, b) => b.g - a.g);
    const champs = new Set((w.leagues || []).map(L => { const t = NX.Season.table(w, L.id); return t[0] && t[0].id; }));
    const ballScore = p => avgR(p) * 10 + p.stats.goals * 1.2 + p.stats.assists * 0.8 + (champs.has(p.club) ? 8 : 0) + p.ovr * 0.3;
    const gks = ps.filter(p => p.pos === 'GK');
    const out = [];
    const A = (id, name, real, criteria, noms, winnerLine) => { if (!noms.length) return; out.push({ id, name, real, criteria, noms: noms.map(x => ({ pid: x.p ? x.p.id : x.pid, label: x.label, club: x.club })), winner: Object.assign({ pid: noms[0].p ? noms[0].p.id : noms[0].pid, label: noms[0].label, club: noms[0].club }, noms[0].p ? { p: noms[0].p } : {}) }); };
    A('ballon', '金球奖', true, '平均评分、进球、助攻、球队荣誉与能力综合', top(ps, ballScore).map(p => ({ p, label: `${p.stats.goals} 球 ${p.stats.assists} 助 · 评分 ${avgR(p).toFixed(2)}` })));
    A('fifa', '世界足球先生', true, '平均评分与能力为主，进球权重较低', top(ps, p => avgR(p) * 12 + p.ovr * 0.5 + p.stats.goals * 0.5).map(p => ({ p, label: `评分 ${avgR(p).toFixed(2)} · 能力 ${p.ovr}` })));
    A('boot', '金靴奖', true, '本赛季联赛与杯赛进球数（必须有进球）', scorers.slice(0, 5).map(x => ({ p: x.p, label: `${x.g} 球` })));
    A('yashin', '雅辛奖', true, '门将零封场次与平均评分', top(gks, p => p.stats.cs * 3 + avgR(p) * 5).map(p => ({ p, label: `${p.stats.cs} 场零封 · 评分 ${avgR(p).toFixed(2)}` })));
    A('young', '最佳青年球员', true, '21 岁及以下球员的综合表现', top(ps.filter(p => p.age <= 21), ballScore).map(p => ({ p, label: `${p.age} 岁 · ${p.stats.goals} 球 · 评分 ${avgR(p).toFixed(2)}` })));
    const heads = (w.leagues || []).map(L => { const t = NX.Season.table(w, L.id); return t[0] && w.clubs[t[0].id]; }).filter(Boolean);
    A('coach', '最佳主教练', true, '执教球队联赛夺冠（按联赛级别排序）', heads.map(c => { const hd = NX.Club.staffOf(w, c, 'head'); return { pid: null, label: `${hd ? hd.name : (c.id === w.userClub ? (w.profile ? w.profile.name : '你') : '主教练')} · ${c.name}`, club: c.id }; }));
    if (w.mode === 'national' && w.nation) A('ntcoach', '最佳国家队教练', true, '国家队本赛季战绩与大赛成绩', [{ pid: null, label: `${w.profile ? w.profile.name : '你'}（${NX.Nation.BY[w.nation.code].name}：${w.nation.stats.won} 胜）` }]);
    const xfers = (w.history.transfers || []).filter(t => t.year === w.year && t.fee > 0).map(t => ({ t, p: w.players[t.pid] })).filter(x => x.p);
    A('xfer', '年度最佳转会', true, '新球队中的表现 / 转会费', top(xfers, x => (x.p.stats.apps ? avgR(x.p) : 5) * 1e7 / (x.t.fee + 1e6)).map(x => ({ p: x.p, label: `${NX.U.money(x.t.fee)} 加盟 ${(w.clubs[x.t.to] || {}).name || ''}` })));
    A('director', '最佳体育总监', true, '本赛季转会净投入与球队成绩的性价比', heads.slice(0, 3).map(c => { const d = NX.Club.staffOf(w, c, 'director'); return { pid: null, label: `${d ? d.name : '体育总监'} · ${c.name}`, club: c.id }; }));
    if (w.group && Object.keys(w.group.holdings).length) A('owner', '最佳俱乐部老板', true, '集团资产增值与分红', [{ pid: null, label: `${w.profile.name} · 持有 ${Object.keys(w.group.holdings).length} 家俱乐部股份` }]);
    A('academy', '最佳青训学院', true, '青训设施等级与青训球员潜力', Object.values(w.clubs).sort((a, b) => (b.facilities.youth * 10 + b.youth.length) - (a.facilities.youth * 10 + a.youth.length)).slice(0, 3).map(c => ({ pid: null, label: `${c.name}（青训 Lv${c.facilities.youth}）`, club: c.id })));
    if (w.mode === 'national' && w.nation) A('ntdev', '最佳国家足球发展项目', true, '发展项目总等级与青训产出', [{ pid: null, label: `${NX.Nation.BY[w.nation.code].name}：发展项目总等级 ${Object.values(w.nation.proj).reduce((a, p) => a + p.lv, 0)}` }]);
    const H = w.season.hl || {};
    if (H.goal && w.players[H.goal.pid]) A('goal', '年度最佳进球', true, '本赛季距离最远的进球（比赛记录）', [{ p: w.players[H.goal.pid], label: `第 ${H.goal.week} 周 · ${H.goal.dist} 米${H.goal.header ? '头球' : '远射'}` }]);
    if (H.save && w.players[H.save.pid]) A('save', '年度最佳扑救', true, '本赛季被扑出的最高 xG 射门', [{ p: w.players[H.save.pid], label: `第 ${H.save.week} 周 · 扑出 xG ${H.save.xg.toFixed(2)} 的射门` }]);
    // ---- 原创娱乐奖项（与上面的“参照现实奖项名称”的游戏内奖项分开） ----
    const weird = (w.news || []).filter(n => /错误|订错|拖鞋|火锅|假货|滑雪场|网络红人|颠球/.test(n.title + (n.body || ''))).slice(0, 3).concat((w.nation ? w.nation.events : []).slice(0, 2));
    if (weird.length) A('weird', '年度最离谱事件', false, '新闻与事件中最离谱的一件', weird.map(n => ({ pid: null, label: n.title })));
    A('unlucky', '年度最倒霉球员', false, '本赛季受伤次数最多', top(Object.values(w.players).filter(p => p.stats && p.stats.injN), p => p.stats.injN).map(p => ({ p, label: `受伤 ${p.stats.injN} 次` })));
    A('viral', '年度网络红人', false, '网络知名度（可能超过顶级球星）', top(Object.values(w.players).filter(p => p.fame), p => p.fame).map(p => ({ p, label: `知名度 ${Math.round(p.fame)} · 评分 ${p.ovr}` })));
    A('orig', '年度最佳原创球员', false, '原创球员的综合表现', top(ps.filter(p => !p.real), ballScore).map(p => ({ p, label: `${p.stats.goals} 球 · 评分 ${avgR(p).toFixed(2)}` })));
    if (NX.Gear && w.gear) { const cnt = {}; for (const it of Object.values(w.gear.inv)) { const P = NX.Gear.prod(w, it.sku); if (P) cnt[P.model] = (cnt[P.model] || 0) + 1; } const best = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3); if (best.length) A('boot2', '年度最受欢迎球鞋', false, '你的俱乐部装备仓库中数量最多的鞋款', best.map(([m, n]) => ({ pid: null, label: `${m}（${n} 双）` }))); }
    const SPEECH = ['感谢我的队友和教练，这座奖杯属于所有人。', '我要感谢我的妈妈，她每周都帮我洗球衣。', '说实话我没准备获奖感言……我能先去吃饭吗？', '这是我职业生涯最重要的夜晚。', '感谢 FOOTLOOP 的超级钉鞋——开玩笑的，我没穿过。'];
    for (const a of out) a.speech = SPEECH[NX.hashStr(a.id + w.year) % SPEECH.length];
    return out;
  }
  function holdCeremony(w) {
    const list = awards(w);
    w.awards = w.awards || {};
    w.awards[w.year] = list.map(a => ({ id: a.id, name: a.name, real: a.real, winner: { pid: a.winner.pid, label: a.winner.label, club: a.winner.club }, criteria: a.criteria, noms: a.noms, speech: a.speech }));
    for (const a of list) { const pid = a.winner.p ? a.winner.p.id : a.winner.pid; const p = pid && w.players[pid]; if (p) { p.awards = (p.awards || []).concat([{ y: w.year, name: a.name }]); if (['ballon', 'fifa'].includes(a.id)) p.value = Math.round(p.value * 1.1); } }
    return w.awards[w.year];
  }
  // ======================== 网络知名度 ========================
  function weeklyFame(w, rng) {
    for (const p of Object.values(w.players)) if (p.fame) p.fame = Math.max(0, p.fame * 0.985);
    if (rng.chance(0.3)) { const p = rng.pick(Object.values(w.players).filter(p => !p.retired && p.ovr < 60)); if (p) { p.fame = (p.fame || 0) + rng.int(30, 90); NX.News.add(w, 'league', `网络爆红：${p.name} 的颠球视频播放量破千万`, `评分只有 ${p.ovr} 的他，社交媒体粉丝数超过了多位顶级球星。`, { player: p.id }); if (p.club === w.userClub) { const c = w.clubs[w.userClub]; const v = Math.round(p.fame * 2000); c.money += v; NX.Club.book(c, 'income', 'merch', v); } } }
  }
  // ======================== 独家技能进化（技能树） ========================
  const ROUTES = {
    M: [['A', '组织型大师', { pass: 4, through: 4, longPass: 3 }, '连续传递时传球更精准'], ['B', '进攻型大师', { longShot: 4, shot: 3, move: 2 }, '强化远射、前插与创造机会'], ['C', '全能型大师', { tackle: 3, intercept: 3, pass: 2 }, '攻防转换与多位置适应']],
    A: [['A', '终结者', { shot: 5, header: 2 }, '禁区内终结能力'], ['B', '突击手', { dribble: 4, carry: 3, move: 2 }, '突破与持球推进'], ['C', '支点', { header: 4, pass: 2, composure: 3 }, '背身做球与串联']],
    D: [['A', '铁闸', { tackle: 5, block: 3 }, '抢断与封堵'], ['B', '出球后卫', { pass: 3, longPass: 4 }, '后场出球与长传'], ['C', '指挥官', { intercept: 4, composure: 3 }, '预判与防线指挥']],
    G: [['A', '扑救专家', { save: 5 }, '近距离扑救'], ['B', '清道夫门将', { sweep: 4, pass: 2 }, '出击与脚下技术'], ['C', '点球克星', { save: 3, composure: 3 }, '一对一与点球']],
  };
  const XP_NEED = 100;
  function evoEligible(p) { return p.ovr >= 80 && (p.skills || []).some(s => { const d = NX.Skills.get(s); return d && !d.trait && !d.bond && (d.signature || d.original || d.real || /^[a-z]+_[a-z]+$/.test(s)); }); }
  function gainSkillXP(w, p, amt) { if (!evoEligible(p)) return; p.skillXP = (p.skillXP || 0) + amt; if (p.skillXP >= XP_NEED && !p.evoPending && (p.evoLv || 0) < 3) { p.evoPending = true; if (p.club === w.userClub) w.inbox.unshift({ id: 'evo' + p.id + (p.evoLv || 0), type: 'info', y: w.year, wk: w.week, title: `${p.name} 的独家技能可以进化了`, body: '在球员资料中选择进化方向（三条路线效果不同）。', pids: [p.id] }); } }
  function evolve(w, p, route) {
    const fam = M.FAMILY[p.pos]; const R = ROUTES[fam].find(x => x[0] === route); if (!R) return { ok: false, why: '路线不存在' };
    if (!p.evoPending) return { ok: false, why: '技能经验尚未达到进化要求' };
    const lv = (p.evoLv || 0) + 1; const id = `evo_${p.id}_${lv}`;
    const base = (p.skills || []).map(s => NX.Skills.get(s)).find(d => d && !d.trait && !d.bond);
    const eff = Object.fromEntries(Object.entries(R[2]).map(([k, v]) => [k, v + lv]));
    const spec = { name: `${base ? base.name : '独家技能'}·${R[1]} Lv${lv}`, cat: 'passive', trigger: route === 'A' ? 'passChain' : route === 'B' ? 'attacking' : 'always', eff, roles: fam, owner: p.id, flavor: R[3], counter: route === 'B' ? 'press' : 'none' };
    if (!['passChain', 'attacking', 'always'].includes(spec.trigger) || !NX.Skills.TRIG[spec.trigger]) spec.trigger = 'always';
    w.evoSkills = w.evoSkills || {}; w.evoSkills[id] = spec; NX.Skills.regSig(id, spec);
    p.skills = p.skills.filter(s => !s.startsWith(`evo_${p.id}_`)).concat([id]); // 进化技能作为同名伴生被动叠加，原主动技能保留可释放
    p.evoLv = lv; p.evoRoute = (p.evoRoute || '') + route; p.evoPending = false; p.skillXP = 0;
    return { ok: true, id, spec };
  }
  function rehydrateEvo(w) { for (const [id, spec] of Object.entries(w.evoSkills || {})) NX.Skills.regSig(id, spec); }
  function autoEvolveAI(w, rng) { for (const p of Object.values(w.players)) if (p.evoPending && p.club !== w.userClub) evolve(w, p, rng.pick(['A', 'B', 'C'])); }
  // 比赛后：技能经验（出场 + 进球/助攻 + 高评分）
  function afterMatchXP(w, S) { for (const ps of NX.Match.playerStats(S)) { const p = w.players[ps.pid]; if (!p || !(ps.st.mins > 0)) continue; gainSkillXP(w, p, 4 + ps.st.goals * 6 + ps.st.assists * 4 + (ps.st.rating >= 8 ? 6 : 0)); } }
  // ======================== 每周 / 赛季 ========================
  function weekly(w, rng) {
    if (w.mode !== 'national') { weeklyCollect(w, rng); weeklyRel(w, rng); }
    weeklyFame(w, rng); autoEvolveAI(w, rng);
  }
  NX.World2 = { LOTS, initCollect, genLot, hireAppraiser, appraise, bid, sellCollect, weeklyCollect, REL, initRel, edge, setEdge, rebuildSquad, friendsAt, weeklyRel, onPlayerLeft, talk, awards, holdCeremony, weeklyFame, ROUTES, XP_NEED, evoEligible, gainSkillXP, evolve, rehydrateEvo, afterMatchXP, weekly };
})(globalThis.NX = globalThis.NX || {});
