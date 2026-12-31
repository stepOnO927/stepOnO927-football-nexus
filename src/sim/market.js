// 全球自由市场：转会、租借、合同谈判、续约、挖人、AI 俱乐部自主转会
(function (NX) {
  'use strict';
  const { clamp, avg } = NX.U;
  const M = NX.M;
  const clubOf = (w, p) => (p.club ? w.clubs[p.club] : null);
  function squadRank(w, c, p) { // 球员在目标队同位置族群中的排名（0=最佳）
    const fam = M.FAMILY[p.pos];
    const same = c.squad.map(id => w.players[id]).filter(x => x && x.id !== p.id && M.FAMILY[x.pos] === fam).map(x => x.ovr).sort((a, b) => b - a);
    return same.filter(v => v > p.ovr).length;
  }
  function starterSlots(fam) { return { G: 1, D: 4, M: 4, A: 2 }[fam]; }
  function askingPrice(w, p, buyer) { return priceInfo(w, p, buyer).fee; }
  // 要价 = 身价 × 一组可解释的因素（年龄、合同、状态、市场状态、卖方财政、球员意愿、主力地位、体育总监、难度）
  const MKT_PRICE = { castoff: [0.65, '豪门弃将'], distress: [0.6, '卖方财政困难'], request: [0.72, '球员主动求转会'], legend: [0.5, '传奇谢幕之旅'], agent: [0.9, '经纪人推荐'], window: [0.8, '窗口特价'], youth: [1, '青训天才'] };
  function priceInfo(w, p, buyer) {
    const c = clubOf(w, p); if (!c) return { fee: 0, factors: [['自由身', 0]] };
    const F = []; const mul = (k, label) => { if (Math.abs(k - 1) > 0.005) F.push([label, k]); };
    let v = p.value || M.value(p);
    const yrs = Math.max(0, (p.contractEnd || w.year) - w.year);
    mul(yrs <= 0 ? 0.35 : yrs === 1 ? 0.75 : 1 + Math.min(3, yrs - 2) * 0.08, yrs <= 0 ? '合同本赛季到期' : yrs === 1 ? '合同仅剩 1 年' : `长合同（${yrs} 年）`);
    if (p.age >= 33) mul(Math.max(0.45, 0.85 - (p.age - 33) * 0.1), `${p.age} 岁`);
    const mk = p.mkt && (!p.mkt.until || p.mkt.until >= w.year * 100 + w.week) ? MKT_PRICE[p.mkt.kind] : null;
    if (mk) mul(mk[0], mk[1]); else if (p.listed) mul(0.85, '已挂牌');
    if (p.leakDiscount && w.year * 100 + w.week - p.leakDiscount < 8) mul(0.85, '内幕消息');
    if (!mk && squadRank(w, c, p) < starterSlots(M.FAMILY[p.pos])) mul(1.25, '对方主力');
    if (c.money < 0 && !(mk && p.mkt.kind === 'distress')) mul(0.85, '卖方资金为负');
    if (p.form != null) mul(p.form < 6 ? 0.9 : p.form > 7.6 ? 1.1 : 1, p.form < 6 ? '近期状态低迷' : '近期状态火热');
    if (p.mkt && p.mkt.wantsUser && buyer && buyer.id === w.userClub) mul(0.85, '球员希望加盟你');
    if (buyer && buyer.id === w.userClub) mul(1 - clamp((NX.Club.sr(w, buyer, 'director') - 50) / 250, 0, 0.12), '体育总监谈判');
    if (buyer) { const i=NX.Club.staffImpact(w,buyer); mul(1-i.legalDiscount,'法律顾问条款谈判'); mul(1-i.director,'体育总监专项谈判'); }
    if (buyer && NX.Diff && buyer.id === w.userClub) mul(NX.Diff.get(w).transfer, '难度：转会要价');
    if (buyer && NX.Social) mul(NX.Social.terms(w, c, buyer).multiplier, '俱乐部外交信任');
    for (const [, k] of F) v *= k;
    if(buyer?.id&&p.buyback?.club===buyer.id&&p.buyback.until>=w.year&&p.buyback.fee>0&&v>p.buyback.fee){
      v=p.buyback.fee;F.push(['原队回购权',1]);
    }
    if (p.releaseClause && v > p.releaseClause) { v = p.releaseClause; F.push(['解约金封顶', 1]); }
    return { fee: Math.max(50000, Math.round(v / 10000) * 10000), base: p.value || M.value(p), factors: F };
  }
  function loanFee(w, p) { const share = p.mkt && p.mkt.kind === 'loan'; return Math.max(20000, Math.round(p.value * (share ? 0.03 : 0.06) / 1000) * 1000); }
  function demandWage(w, p, buyer) {
    let wg = M.wageFor(p) * (1 + (p.ambition - 50) / 200);
    if (buyer) wg *= 1 + clamp((p.ovr - buyer.reputation) / 160, -0.2, 0.25);
    if (p.mkt && ['legend', 'request'].includes(p.mkt.kind)) wg *= 0.8; // 为出场机会/谢幕而来，愿意降薪
    if (p.age >= 34) wg *= 0.85;
    if (p.real) wg *= 1.2;
    // 能力底线：高能力球员知道自己的市场价值，不会因为年龄大或者被挂牌就只要很低的薪水
    if (p.ovr >= 78) { const fl = 20000 * Math.pow(1.12, p.ovr - 80) * (p.age >= 37 ? 0.6 : p.age >= 34 ? 0.75 : 1); wg = Math.max(wg, fl); }
    return Math.max(500, Math.round(wg / 100) * 100);
  }
  // 可承受的周薪上限：现金储备 + 周收入（与玩家能否长期负担这份合同直接相关）
  // = 周经营收入的 75% + 现金储备摊到两个赛季 − 现有工资；转会收入不计入经营收入
  function wageRoom(w, c) {
    const cur = c.fin && c.fin.cur ? c.fin.cur.income : {};
    const inc = Object.entries(cur).filter(([k]) => !['transfers', 'sellOn', 'loans'].includes(k)).reduce((a, [, v]) => a + v, 0) / Math.max(1, Math.min(w.week, 26));
    const est = Math.max(inc, c.reputation * c.reputation * 18);
    const bill = c.squad.reduce((a, id) => a + ((w.players[id] || {}).wage || 0), 0);
    return Math.max(2500, Math.round(est * 0.75 + Math.max(0, c.money) / 104 - bill * 0.6));
  }
  // 自由球员的签约奖金要求（年轻的顶级自由球员很贵，老将很便宜）
  function signOnNeed(w, p) { if (p.club) return 0; const k = p.age >= 33 ? 0.03 : p.age >= 30 ? 0.08 : 0.15; return Math.round((p.value || M.value(p)) * k / 10000) * 10000; }
  const _str = new WeakMap();
  function strengthOf(w, c) { const key = w.year + ':' + w.week + ':' + c.squad.join(','); const entry = _str.get(c); if (entry?.key === key) return entry.value; const value = NX.Club.strength(w, c); _str.set(c, { key, value }); return value; }
  // 评估球员是否接受报价（返回拒绝原因，原因均基于实际数值）
  const PROUD = ['ambitious', 'lone'];
  const isLegendVet = p => p.age >= 31 && (p.ovr >= 85 || (p.real && p.pot >= 90 && p.ovr >= 80));
  function legendGate(w, p, buyer, wr) {
    if (!isLegendVet(p) || NX.Club.tierOf(w, buyer) < 2) return null;
    const why = [];
    if (wr < 1.4) why.push('业余球队想签他，工资至少要给到期望的 1.4 倍');
    if (p.ambition > 50) why.push(`野心太大（${p.ambition}），不愿去业余球队`);
    if (PROUD.includes(p.personality)) why.push('性格骄傲，看不上低级别球队');
    if (!(p.age >= 33 || (p.motives || []).includes('endCareer') && p.prefersSmall)) why.push('还没打算养老，想继续在高水平踢球');
    return { ok: !why.length, why };
  }
  function playerVerdict(w, p, buyer, offer) {
    const reasons = []; let score = 0;
    const need = demandWage(w, p, buyer);
    const son = signOnNeed(w, p);
    const wr = (offer.wage + Math.max(0, (offer.signOn || 0) - son) / 52 / Math.max(1, offer.years)) / need;
    if (son > 0 && (offer.signOn || 0) < son * 0.8) { score -= 20; reasons.push(`签约奖金不足（期望约 ${NX.U.money(son)}）`); }
    score += (wr - 1) * 60;
    if (wr < 0.9) reasons.push(`工资不足（期望约 ${NX.U.money(need)}/周）`);
    const cur = clubOf(w, p);
    const pulls = []; const pull = (k, v) => { score += v; pulls.push(k); };
    // 吸引因素：首发、核心、发展计划、生涯末期、主教练、城市、升级、挑战（逐项可解释）
    const rank = squadRank(w, buyer, p), start = starterSlots(M.FAMILY[p.pos]);
    const motives = p.motives || [];
    const h = k => NX.hashStr(p.id + k) % 100;
    const str = strengthOf(w, buyer);
    const tier = NX.Club.tierOf(w, buyer);
    if (rank < start) pull('希望获得稳定首发', motives.includes('minutes') ? 12 : 6);
    if (rank === 0 && p.ovr >= str + 4) pull('希望成为球队核心', motives.includes('core') ? 12 : 6);
    if (p.age >= 32) pull('接近职业生涯末期', Math.min(16, (p.age - 31) * 3) + (motives.includes('endCareer') ? 4 : 0));
    const fac = buyer.facilities ? (buyer.facilities.training + buyer.facilities.youth + buyer.facilities.stadium) / 3 : 2;
    if (motives.includes('project') && (fac >= 3 || buyer.money > 30e6)) pull('喜欢俱乐部发展计划', 8);
    const head = buyer.staff && buyer.staff.head; if (head && NX.hashStr(p.id + head) % 100 < (motives.includes('coach') ? 45 : 12)) pull('与主教练关系良好', 8);
    if (h(buyer.city || buyer.id) < (motives.includes('city') ? 50 : 15)) pull('喜欢所在城市', 5);
    if (tier >= 1 && motives.includes('promotion')) pull('希望帮助球队升级', 9);
    if (motives.includes('challenge') || p.personality === 'ambitious' && h('ch') < 30) pull('追求新的职业挑战', 6);
    if (p.prefersSmall && tier >= 1) pull('想在低级别球队谢幕', 12);
    if (p.mkt && p.mkt.wantsUser && buyer.id === w.userClub) pull('主动希望加盟', 15);
    if (NX.World2 && w.rel && NX.World2.friendsAt(w, p, buyer.id).length) pull('好友在这支球队', 7); // 人物关系影响转会
    if (p.mkt && ['request', 'castoff'].includes(p.mkt.kind)) pull('急于离开当前球队', 6);
    // 阻力：声望/实力差距（有上限，并被吸引因素抵消；约三分之一球员对小球会更开放）
    const open = h('small') < 35 ? 0.4 : 1;
    const repGap = buyer.reputation - (cur ? cur.reputation : 30);
    score += clamp(repGap * 0.25 * (p.ambition / 60), -14, 10);
    const gap = p.ovr - buyer.reputation - 15;
    if (gap > 0) { const pen = Math.min(18, gap * 0.5) * open * (p.ambition / 60); score -= pen; if (pen > 6) reasons.push('俱乐部声望太低'); }
    if (str + 10 < p.ovr && p.ambition > 60) { const pen = Math.min(10, (p.ovr - str - 10) * 0.6) * open; score -= pen; if (pen > 4) reasons.push('不满意球队实力'); }
    const promise = offer.playtime || 'rotation';const ego=NX.Temperament.profile(w,p);if(ego.arrogant&&promise==='backup'&&p.age<33){score-=8;reasons.push('自信强势，不愿接受长期替补');}if(ego.arrogant&&wr<1){score-=Math.min(12,(1-wr)*20);reasons.push('认为报价低于自身价值');}
    if (promise === 'key' && rank >= start + 1) { score -= 8; reasons.push('不相信主力承诺（阵中有更强竞争者）'); }
    if (promise === 'backup' && p.age < 31 && p.ovr >= str - 3) { score -= 14; reasons.push('无法获得足够出场机会'); }
    if (promise === 'key') score += 8;
    if (cur && cur.id !== buyer.id) { score -= (p.loyalty - 50) * 0.25; if (p.loyalty > 78) reasons.push('与当前俱乐部关系良好'); }
    const style = p.prefStyle; if (style && buyer.tactics && buyer.tactics.template !== style && p.professionalism < 50) { score -= 5; reasons.push('不喜欢球队战术'); }
    if (tier >= 2 && p.ovr >= 80 && p.age < 31) { const pen = 8 * open; score -= pen; if (pen > 4) reasons.push('不愿去低级别联赛'); }
    if (p.homeOnly && buyer.country !== p.nat) { score -= 15; reasons.push('拒绝所在联赛或地区'); }
    const rival = NX.hashStr(p.id + w.year + w.week) % 100;
    if (p.ovr >= 75 && rival < 18) { score -= 8; reasons.push('已收到更具吸引力的报价'); }
    score += (offer.goalBonus || 0) / Math.max(1, need) * 4 + (offer.titleBonus || 0) / Math.max(1, need * 10);
    if (offer.releaseClause && offer.releaseClause < p.value * 1.5) score += 4;
    if (offer.years > 4 && p.age > 30) score += 4;
    if (w.discipline && w.discipline.tapped[p.id] && buyer.id === w.userClub) score += 12; // 违规接触的效果
    if (buyer.id === w.userClub) score += NX.Discipline.fairBonus(w);
    if (buyer.id === w.userClub && NX.Diff) score += (1 - NX.Diff.get(w).transfer) * 20; // FUN FIRST：休闲/标准更容易
    // 业余 / 低级别俱乐部（乙级、丙级）签传奇老将：必须同时满足 出钱多 + 野心不大 + 不骄傲 + 准备养老，否则无论其他条件都不来
    const gate = legendGate(w, p, buyer, wr);
    if (gate && !gate.ok) { score = Math.min(score, -10); reasons.unshift(...gate.why); }
    const ok = score >= -2;
    return { ok, score: Math.round(score), reasons: ok ? [] : (reasons.length ? reasons : ['综合条件不够吸引']), need, pulls, gate };
  }
  function clubVerdict(w, p, buyer, fee) {
    const c = clubOf(w, p); if (!c) return { ok: true };
    if (c.id === buyer.id) return { ok: false, why: '已是本队球员' };
    if(p.buyback?.club===buyer.id&&p.buyback.until>=w.year&&p.buyback.fee>0&&fee>=p.buyback.fee)return {ok:true,clause:true};
    if (p.untouchable) return { ok: false, why: '对方将其列为非卖品' };
    const ask = askingPrice(w, p, buyer);
    if (p.releaseClause && fee >= p.releaseClause) return { ok: true, clause: true };
    if (fee >= ask) return { ok: true };
    return { ok: false, why: `报价低于对方要价（${NX.U.money(ask)}）`, counter: ask };
  }
  let txSeq = 0;
  // 执行转会：严格单次扣款，资金不足/重复执行均被拒绝
  function transfer(w, p, buyer, offer, opts = {}) {
    if (opts.txid && w.txDone && w.txDone[opts.txid]) return { ok: false, why: '该交易已完成' };
    if (!p || p.retired || p.loan) return { ok: false, why: '球员不可转会' };
    const ban = buyer.id === w.userClub && NX.Discipline.transferBanMessage(w);
    if (ban) return { ok: false, why: ban };
    const seller = clubOf(w, p);
    const fee = Math.max(0, Math.round(offer.fee || 0)), sign = Math.max(0, Math.round(offer.signOn || 0));
    if (!Number.isFinite(fee + sign + offer.wage + offer.years) || !(offer.wage > 0) || !(offer.years >= 1)) return { ok: false, why: '合同条款无效' };
    if (p.retired || p.loan || NX.LivingWorld && !NX.LivingWorld.eligible(buyer, p)) return { ok: false, why: '球员无法注册' };
    if (w.livingWorld?.precontracts[p.id] && !seller) return { ok: false, why: '球员已签署预备合同' };
    if (!opts.exchange && fee + sign + (opts.deferred ? offer.bonus : 0) > buyer.money - (NX.LivingWorld?.reserve(w, buyer.id, opts.reservation).cash || 0)) return { ok: false, why: '资金不足' };
    if (buyer.squad.length >= 34) return { ok: false, why: '阵容人数已满' };
    if (seller && seller.id === buyer.id) return { ok: false, why: '已是本队球员' };
    if (w.settings.transferLimit && !NX.Season.inWindow(w) && seller) return { ok: false, why: '转会窗口未开启（自由球员不受限制）' };
    if (seller?.id === w.userClub && NX.World2) NX.World2.onPlayerLeft(w, p.id);
    if (seller?.id === w.userClub && p.boot && NX.Gear) NX.Gear.unequip(w, p.id);
    const paid = opts.deferred ? NX.LivingWorld.defer(w, p, buyer, seller, offer, opts.txid) : fee;
    buyer.money -= paid + sign;
    NX.Club.book(buyer, 'expense', 'transfers', paid + sign, opts.txid);
    if (seller) {
      let toSeller = paid;
      if (p.sellOn && p.sellOn.club && w.clubs[p.sellOn.club] && p.sellOn.club !== buyer.id) { const cut = Math.round(paid * p.sellOn.pct); w.clubs[p.sellOn.club].money += cut; NX.Club.book(w.clubs[p.sellOn.club], 'income', 'sellOn', cut); toSeller -= cut; }
      seller.money += toSeller; NX.Club.book(seller, 'income', 'transfers', toSeller);
      seller.squad = seller.squad.filter(id => id !== p.id);
      seller.youth = (seller.youth || []).filter(id => id !== p.id);
      if (seller.lineup) { seller.lineup.slots = seller.lineup.slots.map(id => (id === p.id ? null : id)); seller.lineup.bench = seller.lineup.bench.filter(id => id !== p.id); }
      NX.Club.autoLineup(w, seller);
    } else { const i = w.freeAgents.indexOf(p.id); if (i >= 0) w.freeAgents.splice(i, 1); }
    p.sellOn = offer.sellOn && seller ? { club: seller.id, pct: offer.sellOn } : null;
    p.buyback = offer.buyback && seller ? { club: seller.id, fee: offer.buyback, until: w.year + 2 } : null;
    p.club = buyer.id; buyer.squad.push(p.id);NX.Elite?.tag(w,p,buyer); p.listed = false; p.mkt = null; p.youth = false; p.joined = w.year; p.loan = null;
    p.wage = Math.round(offer.wage); p.contractEnd = w.year + Math.round(offer.years); p.releaseClause = offer.releaseClause || null;
    p.promise = offer.playtime || null; p.goalBonus = offer.goalBonus || 0; p.titleBonus = offer.titleBonus || 0;
    p.morale = clamp((p.morale || 70) + 10, 0, 100);
    const rec = { y: w.year, wk: w.week, pid: p.id, name: p.name, from: seller ? seller.id : null, to: buyer.id, fee };
    w.history.transfers.push(rec); if (w.history.transfers.length > 600) w.history.transfers.shift();
    if (!w.history.records.mostExpensive || fee > w.history.records.mostExpensive.fee) w.history.records.mostExpensive = rec;
    buyer.recordSigning = !buyer.recordSigning || fee > buyer.recordSigning.fee ? rec : buyer.recordSigning;
    p.history.push({ year: w.year, club: buyer.name, note: seller ? `转会自 ${seller.name}（${NX.U.money(fee)}）` : '自由签约' });
    if (opts.txid) { w.txDone = w.txDone || {}; w.txDone[opts.txid] = w.year; }
    if (buyer.id === w.userClub || (seller && seller.id === w.userClub) || fee >= 20e6 || p.ovr >= 85)
      NX.News.add(w, 'transfer', seller ? `转会完成：${p.name} 加盟 ${buyer.name}` : `${buyer.name} 签下自由球员 ${p.name}`, seller ? `${seller.name} 以 ${NX.U.money(fee)} 的价格出售了这名 ${M.POS_CN[p.pos]}。` : `合同 ${offer.years} 年，周薪 ${NX.U.money(offer.wage)}。`, { player: p.id, club: buyer.id });
    NX.Glory?.deal(w,p,seller,buyer,fee);
    registerRecruit(w, buyer, p);
    return { ok: true, fee };
  }
  function negotiate(w, p, buyer, offer) {
    const cv = clubVerdict(w, p, buyer, offer.fee || 0);
    if (!cv.ok) return { ok: false, stage: 'club', why: cv.why, counter: cv.counter };
    const pv = playerVerdict(w, p, buyer, offer);
    if (!pv.ok) return { ok: false, stage: 'player', reasons: pv.reasons, need: pv.need };
    return transfer(w, p, buyer, offer, { txid: `${p.id}:${w.year}:${w.week}:${buyer.id}` });
  }
  function releaseToFree(w, p, why) {
    const c = clubOf(w, p);
    if (c) { c.squad = c.squad.filter(id => id !== p.id); c.youth = c.youth.filter(id => id !== p.id); if (c.lineup) { c.lineup.slots = c.lineup.slots.map(id => (id === p.id ? null : id)); c.lineup.bench = c.lineup.bench.filter(id => id !== p.id); } }
    p.club = null; p.contractEnd = null; p.listed = false; p.loan = null; p.youth = false;
    if (!w.freeAgents.includes(p.id)) w.freeAgents.push(p.id);
  }
  function release(w, c, p) {
    const yrs = Math.max(0, (p.contractEnd || w.year) - w.year);
    const comp = Math.round(p.wage * 26 * Math.max(0.5, yrs));
    if (c.money < comp) return { ok: false, why: `需支付解约补偿 ${NX.U.money(comp)}，资金不足` };
    c.money -= comp; NX.Club.book(c, 'expense', 'release', comp);
    releaseToFree(w, p); NX.Club.autoLineup(w, c);
    return { ok: true, comp };
  }
  function renew(w, c, p, offer) {
    const pv = playerVerdict(w, p, c, Object.assign({ playtime: 'rotation' }, offer));
    if (!pv.ok) return { ok: false, reasons: pv.reasons, need: pv.need };
    p.wage = Math.round(offer.wage); p.contractEnd = w.year + offer.years; p.releaseClause = offer.releaseClause || null; p.renewAgreed = true;
    p.morale = clamp(p.morale + 8, 0, 100);
    NX.News.add(w, 'contract', `${p.name} 与 ${c.name} 续约`, `新合同至 ${p.contractEnd} 年，周薪 ${NX.U.money(p.wage)}。`, { player: p.id, club: c.id });
    return { ok: true };
  }
  function loanIn(w, buyer, p, opts = {}) {
    const c = clubOf(w, p); if (!c || c.id === buyer.id) return { ok: false, why: '无法租借' };
    if (p.loan) return { ok: false, why: '该球员已处于租借中' };
    if (buyer.id === w.userClub && NX.Discipline.transferBanned(w) || NX.LivingWorld && !NX.LivingWorld.eligible(buyer, p)) return { ok: false, why: '注册条件不满足' };
    if (!NX.Season.inWindow(w) && w.settings.transferLimit) return { ok: false, why: '转会窗口未开启' };
    const listed = p.mkt && p.mkt.kind === 'loan';
    if (!opts.approved && !listed && squadRank(w, c, p) < starterSlots(M.FAMILY[p.pos])) return { ok: false, why: '对方不愿租借主力球员' };
    if (buyer.squad.length >= 34) return { ok: false, why: '阵容人数已满' };
    // 球员本人也要愿意（出场时间、球队情况）
    const pv = playerVerdict(w, p, buyer, { wage: p.wage, years: 1, playtime: 'key' });
    if (!opts.approved && !pv.ok && !listed) return { ok: false, why: '球员不愿租借加盟：' + pv.reasons[0] };
    const fee = opts.approved ? opts.fee : loanFee(w, p);
    if (!Number.isFinite(fee) || fee < 0 || fee > 0 && buyer.money - (NX.LivingWorld?.reserve(w, buyer.id, opts.reservation).cash || 0) < fee) return { ok: false, why: '资金不足' };
    const share = clamp(opts.share != null ? opts.share : listed ? (p.mkt.share || 0) : 0, 0, 0.8);
    buyer.money -= fee; c.money += fee; NX.Club.book(buyer, 'expense', 'loans', fee); NX.Club.book(c, 'income', 'loans', fee);
    c.squad = c.squad.filter(id => id !== p.id); c.youth = (c.youth || []).filter(id => id !== p.id); buyer.squad.push(p.id);
    p.youth = false;
    if (c.lineup) { c.lineup.slots = c.lineup.slots.map(id => (id === p.id ? null : id)); c.lineup.bench = c.lineup.bench.filter(id => id !== p.id); }
    p.loan = { from: c.id, to: buyer.id, until: w.year, share }; p.club = buyer.id;NX.Elite?.tag(w,p,buyer); p.mkt = null; p.listed = false;
    c.loanOut = (c.loanOut || []).concat(p.id);
    NX.Club.autoLineup(w, c); registerRecruit(w, buyer, p);
    NX.News.add(w, 'transfer', `${p.name} 租借加盟 ${buyer.name}`, `租期至本赛季结束，租借费 ${NX.U.money(fee)}${share ? `，原俱乐部承担 ${Math.round(share * 100)}% 工资` : ''}。`, { player: p.id });
    return { ok: true, fee, share };
  }
  function registerRecruit(w, club, player) {
    if (club.id !== w.userClub) { NX.Club.autoLineup(w, club); return; }
    const L = NX.Club.validateLineup(w, club);
    const arrivals = (club.recruits || []).filter(id => id !== player.id && club.squad.includes(id));
    club.recruits = [player.id, ...arrivals].slice(0, 8);
    if (NX.Club.available(w, player) && !L.slots.includes(player.id) && !L.bench.includes(player.id)) {
      if (L.bench.length >= 9) {
        const replace = L.bench.findLastIndex(id => w.players[id]?.pos !== 'GK' || player.pos === 'GK');
        if (replace >= 0) L.bench.splice(replace, 1);
      }
      if (L.bench.length < 9) L.bench.unshift(player.id);
    }
  }

  function endLoan(w, p) {
    const to = w.clubs[p.loan.to], from = w.clubs[p.loan.from];
    if (to) to.squad = to.squad.filter(id => id !== p.id);
    if (from) { from.loanOut = (from.loanOut || []).filter(id => id !== p.id); from.squad.push(p.id); p.club = from.id; } else releaseToFree(w, p);
    p.loan = null;
  }
  // ---------- 市场查询（分页/筛选/排序） ----------
  const SCOPES = {
    stars: p => p.ovr >= 88, legends: p => p.real, castoff: p => isMkt(w0, p, ['castoff', 'window']), gems: p => p.ovr < 86 && (p.pot - p.ovr >= 12 && p.age <= 23 || Math.max(...Object.values(p.sub)) >= 92 || p.skills.some(s => String(s).startsWith('sig_'))),
    loan: p => isMkt(w0, p, ['loan']), bargain: p => isMkt(w0, p, ['distress', 'window', 'request', 'legend']) || (p.listed && p.ovr >= 70), veteran: p => p.age >= 33 && p.ovr >= 78,
    skills: p => p.skills.some(s => { const d = NX.Skills.get(s); return d && !d.trait && !d.bond; }) && p.ovr < 90,
  };
  let w0 = null;
  function isMkt(w, p, kinds) { return p.mkt && kinds.includes(p.mkt.kind) && (!p.mkt.until || p.mkt.until >= w.year * 100 + w.week); }
  function query(w, f = {}) {
    let ids; w0 = w;
    const uc = w.clubs[w.userClub];
    if (f.scope === 'picks') { const recs = NX.Talent.recommend(w, uc, 40); ids = recs.map(r => r.p.id); }
    else if (f.scope === 'emergency') { const em = NX.Talent.emergency(w, uc); return pageOf(em.flatMap(g => g.options.map(o => o.p)), f); }
    else if (SCOPES[f.scope]) ids = Object.keys(w.players).filter(id => { const p = w.players[id]; return p && !p.retired && (!p.youth || p.youthForSale) && SCOPES[f.scope](p) && (f.scope === 'legends' || f.scope === 'stars' || f.scope === 'skills' || f.scope === 'veteran' || NX.Talent.inPool(w, p) || f.scope === 'gems'); });
    else if (f.scope === 'young') ids = Object.keys(w.players).filter(id => { const p = w.players[id]; return !p.retired && (!p.youth || p.youthForSale) && p.age <= 21 && p.pot >= (f.minPot || 85); });
    else if (f.scope === 'free') ids = w.freeAgents.slice();
    else if (f.scope === 'listed') ids = Object.values(w.clubs).flatMap(c => c.squad.filter(id => w.players[id].listed));
    else if (f.scope === 'expiring') ids = Object.values(w.clubs).flatMap(c => c.squad.filter(id => (w.players[id].contractEnd || 9999) <= w.year));
    else if (f.scope === 'real') ids = Object.keys(w.players).filter(id => w.players[id].real && !w.players[id].retired);
    else if (f.scope === 'mine') ids = w.clubs[w.userClub].squad.slice();
    else ids = Object.keys(w.players).filter(id => !w.players[id].retired && !w.players[id].youth);
    let arr = ids.map(id => w.players[id]).filter(Boolean);
    if (f.excludeMine) arr = arr.filter(p => p.club !== w.userClub);
    if (f.pos) arr = arr.filter(p => p.pos === f.pos || p.alt === f.pos);
    if (f.nat) arr = arr.filter(p => p.nat === f.nat);
    if (f.minOvr) arr = arr.filter(p => p.ovr >= f.minOvr);
    if (f.minPot) arr = arr.filter(p => p.pot >= f.minPot);
    if (f.maxAge) arr = arr.filter(p => p.age <= f.maxAge);
    if (f.minAge) arr = arr.filter(p => p.age >= f.minAge);
    if (f.maxPrice) arr = arr.filter(p => (p.club ? askingPrice(w, p) : 0) <= f.maxPrice);
    if (f.skill) arr = arr.filter(p => p.skills.some(s => { const d = NX.Skills.get(s); return d && !d.trait; }));
    if (f.personality) arr = arr.filter(p => p.personality === f.personality);
    if (f.text) { const t = f.text.toLowerCase(); arr = arr.filter(p => (p.name + ' ' + (p.latin || '')).toLowerCase().includes(t)); }
    return pageOf(arr, f);
  }
  // 排序（含性价比、加盟意愿、阵容/羁绊适配）+“只显示预算内且愿意加盟”
  function pageOf(arr, f) {
    const w = w0, uc = w.clubs[w.userClub];
    const V = new Map(); const via = p => { if (!V.has(p.id)) V.set(p.id, NX.Talent.viable(w, p, uc)); return V.get(p.id); };
    if (f.viable) arr = arr.filter(p => p.club !== uc.id && via(p).ok);
    const price = p => (p.club ? (p.mkt && p.mkt.kind === 'loan' ? loanFee(w, p) : askingPrice(w, p, uc)) : 0);
    const key = f.sort || 'ovr', dir = f.dir === 'asc' ? 1 : -1;
    const get = {
      ovr: p => p.ovr, pot: p => p.pot, age: p => p.age, value: p => p.value, price, wage: p => demandWage(w, p, uc), name: p => p.name,
      ratio: p => (p.ovr - 45) * (p.ovr - 45) / Math.log10(price(p) + 1e5), pos: p => M.POS.indexOf(p.pos), skills: p => p.skills.filter(s => { const d = NX.Skills.get(s); return d && !d.trait; }).length,
      willing: p => via(p).score != null ? via(p).score : -99, contract: p => p.contractEnd || 0, squadFit: p => NX.Talent.squadFit(w, uc, p), bondFit: p => NX.Talent.bondFit(w, uc, p),
    }[key] || (p => p.ovr);
    const cache = new Map(); const g = p => { if (!cache.has(p.id)) cache.set(p.id, get(p)); return cache.get(p.id); };
    arr = arr.slice().sort((a, b) => (g(a) > g(b) ? 1 : g(a) < g(b) ? -1 : 0) * dir);
    const per = f.per || 24, page = Math.max(0, f.page || 0);
    return { total: arr.length, pages: Math.max(1, Math.ceil(arr.length / per)), page, items: arr.slice(page * per, page * per + per) };
  }
  // ---------- AI 俱乐部：自主转会 ----------
  function needs(w, c) {
    const out = [];
    for (const fam of ['G', 'D', 'M', 'A']) {
      const ps = c.squad.map(id => w.players[id]).filter(p => M.FAMILY[p.pos] === fam).sort((a, b) => b.ovr - a.ovr);
      const n = starterSlots(fam);
      const weakest = ps[n - 1] ? ps[n - 1].ovr : 0;
      const depth = ps.length;
      out.push({ fam, weakest, depth, want: depth < n + (fam === 'G' ? 1 : 2) ? 2 : 1 });
    }
    return out.sort((a, b) => a.weakest - b.weakest);
  }
  function aiWeek(w, rng) {
    const clubs = Object.values(w.clubs).filter(c => c.id !== w.userClub);
    rng.shuffle(clubs);
    const tables = NX.Deals.tables(w);
    const plans = NX.Deals.planClubs(w, tables);
    const playerIds = Object.keys(w.players);
    let deals = 0;
    for (const c of clubs) {
      const plan = plans.get(c.id), nd = plan.need;
      if (!nd || deals >= 10 || c.squad.length >= 34 || !rng.chance(.04 + plan.ambition / 730 + (nd.want > 1 ? .06 : 0))) continue;
      const budget = Math.max(0, c.money * 0.45);
      const lvl = NX.Club.strength(w, c);
      // 候选：自由球员 + 低级别俱乐部 + 挂牌球员
      const pool = [];
      for (let i = 0; i < 14 + plan.depth * 4; i++) {
        const id = rng.chance(0.5) && w.freeAgents.length ? rng.pick(w.freeAgents) : rng.pick(playerIds);
        const p = w.players[id];
        if (!p || p.retired || p.youth || p.club === c.id || M.FAMILY[p.pos] !== nd.fam || p.loan) continue;
        if (p.club === w.userClub) continue;
        if (p.ovr <= Math.max(nd.weakest, lvl - 6) || p.untouchable) continue;
        if (p.ovr > lvl + 3) continue; // AI 俱乐部按自身水平引援（不会把市场上的顶级球星全部吸走）
        const ask = p.club ? askingPrice(w, p, c) : signOnNeed(w, p);
        if (ask > budget) continue;
        if (demandWage(w, p, c) > wageRoom(w, c)) continue; // 工资负担得起才签
        pool.push({ p, ask, score: p.ovr - ask / 2e7 + (p.age < 24 ? 2 : 0) });
      }
      pool.sort((a, b) => b.score - a.score);
      const t = pool[0]; if (!t) continue;
      const offer = { fee: t.p.club ? t.ask : 0, signOn: t.p.club ? 0 : t.ask, wage: demandWage(w, t.p, c), years: rng.int(2, 4), playtime: 'rotation' };
      const pv = playerVerdict(w, t.p, c, offer);
      if (!pv.ok) continue;
      const seller = clubOf(w, t.p);
      if (seller && seller.squad.length <= 18) continue;
      if (seller && !NX.Deals.assess(w, seller, c, t.p, 'buy', offer, tables.get(seller.id)).ok) continue;
      const r = transfer(w, t.p, c, offer);
      if (r.ok) deals++;
      // 出售冗余
      if (c.squad.length > 27) {
        const sp = c.squad.map(id => w.players[id]).sort((a, b) => a.ovr - b.ovr)[0];
        if (sp) releaseToFree(w, sp, '冗余');
      }
    }
    // 偶发转会传闻（基于真实关注）
    if (rng.chance(0.3)) {
      const stars = Object.values(w.players).filter(p => p.club && p.ovr >= 82 && !p.retired);
      if (stars.length) { const p = rng.pick(stars); const suitor = rng.pick(Object.values(w.clubs).filter(c => c.id !== p.club && c.money > askingPrice(w, p) * 0.8)); if (suitor) { NX.News.add(w, 'rumor', `传闻：${suitor.name} 关注 ${p.name}`, `消息称 ${suitor.name} 正在评估对这名球员的报价可能性（当前要价约 ${NX.U.money(askingPrice(w, p))}）。`, { player: p.id }); p.rumor = { by: suitor.id, y: w.year, wk: w.week }; } }
    }
    // AI 对玩家球员报价 → 收件箱
    const uc = w.clubs[w.userClub];
    if (rng.chance(0.25) && uc.squad.length > 16) {
      const p = w.players[rng.pick(uc.squad)];
      if (p && !p.loan && p.ovr >= 60) {
        const family = M.FAMILY[p.pos];
        const prospects = clubs.map(c => ({ c, plan: plans.get(c.id) })).filter(({ c }) =>
          c.squad.length < 34 && c.money > p.value * .9 && c.reputation >= uc.reputation - 10 && demandWage(w, p, c) <= wageRoom(w, c));
        const bidder = prospects.sort((a,b) =>
          (Number(b.plan.need?.fam === family) - Number(a.plan.need?.fam === family)) * 35 + b.plan.ambition - a.plan.ambition)[0];
        if (bidder) {
          const c = bidder.c, plan = bidder.plan;
          const fee = Math.round(askingPrice(w, p, c) * rng.float(.86, 1.17) / 10000) * 10000;
          if (fee <= c.money) w.inbox.unshift({ id: 'bid' + w.year + w.week + p.id, type: 'bid', pid: p.id, club: c.id, fee,
            title: `${c.name} · 正式报价 ${p.name}`, body: `本队目标是${plan.target}，董事会批准了 ${NX.U.money(fee)} 的报价。${plan.need?.fam === family ? '该球员能补强我们当前最薄弱的位置。' : '我们希望他为阵容增加竞争。'}`, y: w.year, wk: w.week });
        }
      }
    }
    // AI 挖玩家的管理人员
    if (rng.chance(0.08)) {
      const roles = Object.keys(uc.staff); if (roles.length) {
        const s = w.staff[uc.staff[rng.pick(roles)]];
        const club = rng.pick(Object.values(w.clubs).filter(c => c.id !== uc.id && c.reputation > uc.reputation));
        if (s && club && s.ambition > 60) w.inbox.unshift({ id: 'poach' + w.year + w.week + s.id, type: 'poach', sid: s.id, club: club.id, title: `${club.name} 试图挖走 ${s.name}`, body: `${NX.Club.ROLE[s.role].cn} ${s.name} 收到对方邀约。可提高其周薪 30% 挽留，否则其将离开。`, y: w.year, wk: w.week });
      }
    }
    return deals;
  }
  // AI 日常：确保阵容人数与门将数量合法
  function aiSquadCare(w, rng) {
    for (const c of Object.values(w.clubs)) {
      if (c.id === w.userClub) continue;
      for (let guard = 0; guard < 12; guard++) {
        const gks = c.squad.filter(id => w.players[id].pos === 'GK').length;
        if (c.squad.length >= 18 && gks >= 2) break;
        // 资金为负时无法签任何人：把赤字转为债务（与赛季末债务重组同一机制），保证能签下零转会费的自由球员
        if (c.money < 0) { c.debt += -c.money; c.money = 0; }
        const fam = gks < 2 ? 'G' : (needs(w, c)[0] || {}).fam;
        // 先找本位置最强者；签不起就依次尝试更便宜的人选，最后放宽位置（避免阵容人数长期不足）
        const pool = w.freeAgents.map(id => w.players[id]).filter(p => p && !p.retired && !w.livingWorld?.precontracts[p.id] && (!NX.LivingWorld || NX.LivingWorld.eligible(c, p)));
        const tops = c.squad.map(id => w.players[id]).filter(Boolean).map(p => p.ovr).sort((a, b) => b - a).slice(0, 11);
        const lvl = tops.length ? tops.reduce((a, b) => a + b, 0) / tops.length : 60; // 阵容可能刚经历退役，不依赖首发名单
        const cands = pool.filter(p => (!fam || M.FAMILY[p.pos] === fam) && p.ovr <= lvl + 4).sort((a, b) => b.ovr - a.ovr).slice(0, 6).concat(gks < 2 ? [] : pool.filter(p => p.ovr <= lvl + 4).sort((a, b) => b.ovr - a.ovr).slice(0, 4))
          .concat(pool.filter(p => gks >= 2 || M.FAMILY[p.pos] === 'G').sort((a, b) => demandWage(w, a, c) - demandWage(w, b, c)).slice(0, 4)); // 资金紧张时：签最便宜的人选
        let signed = false;
        for (const cand of cands) {
          const offer = { fee: 0, wage: demandWage(w, cand, c), years: 1 };
          const old = w.settings.transferLimit; w.settings.transferLimit = false; const r = transfer(w, cand, c, offer); w.settings.transferLimit = old;
          if (r.ok) { signed = true; break; }
        }
        if (!signed) break;
      }
    }
  }
  function resolveInbox(w, id, accept) {
    const m = w.inbox.find(x => x.id === id); if (!m || m.done) return { ok: false };
    if (m.staffDeal) return NX.LivingWorld.resolveStaff(w, m, accept);
    if (m.deal && m.dealKind === 'offer') return NX.LivingWorld.resolveInbox(w, m, accept);
    const uc = w.clubs[w.userClub];
    if (m.type === 'bid') {
      const p = w.players[m.pid], club = w.clubs[m.club];
      if (!p || p.club !== uc.id || !club) { m.done = true; return { ok: false, why: '球员或买方状态已变化' }; }
      if (accept) {
        const terms = { fee: m.fee, wage: demandWage(w, p, club), years: 3, playtime: 'rotation' };
        const agreed = playerVerdict(w, p, club, terms);
        if (!agreed.ok) return { ok: false, why: agreed.reasons.join('、') || '球员未同意合同' };
        const r = transfer(w, p, club, terms, { txid: m.id });
        if (r.ok) m.done = true;
        return r;
      }
      p.morale = clamp(p.morale - (p.ambition > 70 ? 8 : 2), 0, 100); m.done = true; return { ok: true };
    }
    if (m.type === 'offer') return NX.Talent.resolveOffer(w, m, accept);
    if (m.type === 'poach') {
      const s = w.staff[m.sid];
      if (accept) { s.wage = Math.round(s.wage * 1.3); s.loyalty = clamp(s.loyalty + 10, 0, 99); m.done = true; return { ok: true }; }
      const club = w.clubs[m.club];
      if (uc.staff[s.role] === s.id) delete uc.staff[s.role];
      const old = club.staff[s.role] ? w.staff[club.staff[s.role]] : null;
      if (old) { old.club = null; w.staffFree.push(old.id); }
      s.club = club.id; club.staff[s.role] = s.id;
      NX.News.add(w, 'staff', `${s.name} 跳槽至 ${club.name}`, `${uc.name} 的${NX.Club.ROLE[s.role].cn}岗位空缺。`, { club: uc.id });
      m.done = true; return { ok: true };
    }
    return { ok: false };
  }
  // ---------- 管理人员市场 ----------
  function staffAsk(w, s, club) { return Math.round(s.wage * (1 + clamp((s.rating - club.reputation) / 150, -0.2, 0.5)) / 100) * 100; }
  function hireStaff(w, c, s, offerWage, years = 2) {
    if (s.club === c.id) return { ok: false, why: '已在本俱乐部任职' };
    const ask = staffAsk(w, s, c);
    if (offerWage < ask * 0.95) return { ok: false, why: `薪资低于期望（约 ${NX.U.money(ask)}/周）` };
    if (s.rating > c.reputation + 30 && s.ambition > 60 && !(w.discipline && w.discipline.contacts[s.id])) return { ok: false, why: '认为俱乐部平台不足' };
    let comp = 0;
    if (s.club) { const from = w.clubs[s.club]; comp = Math.round(s.wage * 20); if (c.money < comp) return { ok: false, why: `需支付违约金 ${NX.U.money(comp)}` }; c.money -= comp; from.money += comp; delete from.staff[s.role]; if(from.staffProjects)delete from.staffProjects[s.role]; NX.News.add(w, 'staff', `${c.name} 从 ${from.name} 挖来 ${s.name}`, `支付违约金 ${NX.U.money(comp)}，出任${NX.Club.ROLE[s.role].cn}。`, { club: c.id }); }
    else { const i = w.staffFree.indexOf(s.id); if (i >= 0) w.staffFree.splice(i, 1); }
    const old = c.staff[s.role] ? w.staff[c.staff[s.role]] : null;
    if (old) { old.club = null; w.staffFree.push(old.id); }
    if(c.staffProjects)delete c.staffProjects[s.role]; s.club = c.id; s.wage = offerWage; s.contractEnd = w.year + years; s.satisfaction = 75; c.staff[s.role] = s.id;
    return { ok: true, comp };
  }
  function fireStaff(w, c, role) {
    const s = c.staff[role] ? w.staff[c.staff[role]] : null; if (!s) return { ok: false };
    const comp = Math.round(s.wage * 12 * Math.max(1, s.contractEnd - w.year));
    if (c.money < comp) return { ok: false, why: `需支付补偿 ${NX.U.money(comp)}` };
    c.money -= comp; delete c.staff[role]; if(c.staffProjects)delete c.staffProjects[role]; s.club = null; w.staffFree.push(s.id);
    return { ok: true, comp };
  }
  NX.Market = { signOnNeed, wageRoom, priceInfo, loanFee, strengthOf, askingPrice, demandWage, playerVerdict, legendGate, isLegendVet, clubVerdict, negotiate, transfer, release, releaseToFree, renew, loanIn, endLoan, query, aiWeek, aiSquadCare, resolveInbox, staffAsk, hireStaff, fireStaff, squadRank, needs };
})(globalThis.NX = globalThis.NX || {});

