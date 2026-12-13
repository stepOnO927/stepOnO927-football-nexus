// Formal negotiations and club strategy, advanced in game weeks.
(function (NX) {
  'use strict';
  const money = n => NX.U.money(n);
  const ledger = w => w.negotiations ||= { next: 0, offers: [] };
  const stamp = w => NX.Classic.weekStamp(w);
  const dayStamp=w=>stamp(w)*7+(w.weekDay||0);
  const daysLeft=(w,t)=>Math.max(0,(Number.isFinite(t.dueDay)?t.dueDay:t.due*7)-dayStamp(w));
  const open = new Set(['waiting', 'accepted', 'counter']);
  const budgets = { casual: 2, normal: 4, hard: 7, expert: 10 };

  function strategy(w, club, table) {
    const manager = NX.Club.staffOf(w, club, 'head');
    const roll = NX.hashStr(w.seed + ':club-policy:' + club.id) % 101;
    const ambition = Math.round(roll * .40 + (manager?.ambition ?? 50) * .42 + club.reputation * .18);
    const rank = table?.findIndex(row => row.id === club.id) ?? -1;
    const size = table?.length || 14;
    const rival = rank < 0 ? 0 : (table[0].pts - table[rank].pts);
    const target = ambition >= 69 && (rank < 0 || rank <= 3) ? '争夺冠军'
      : ambition >= 57 && NX.Club.tierOf(w, club) > 0 ? '冲击升级'
      : rank >= size - 3 && table[rank].p >= 5 ? '确保保级' : ambition >= 46 ? '上半区' : '稳住财政与阵容';
    return { ambition, rank, rival, target, depth: budgets[NX.Diff.get(w).matchAI] || 4 };
  }

  function tables(w) {
    const result = new Map();
    for (const league of w.leagues) {
      const table = NX.Season.table(w, league.id);
      for (const row of table) result.set(row.id, table);
    }
    return result;
  }

  function planClubs(w, standings = tables(w)) {
    const plans = new Map();
    for (const club of Object.values(w.clubs)) {
      if (club.id === w.userClub) continue;
      const plan = strategy(w, club, standings.get(club.id));
      const need = NX.Market.needs(w, club)[0];
      club.marketGoal = plan.target;
      club.marketNeed = need?.fam || null;
      plans.set(club.id, { ...plan, need });
    }
    return plans;
  }

  function assess(w, seller, buyer, player, kind, offer, table) {
    if (!seller) return { ok: true, reason: '球员为自由身，可直接评估个人合同。' };
    if (player.untouchable || player.loan) return { ok: false, reason: player.loan ? '该球员已有有效租借合同。' : '董事会将该球员列为非卖品。' };
    const relationship = NX.Social.terms(w, seller, buyer);
    if (relationship.refusal && !(kind === 'buy' && player.releaseClause && offer.fee >= player.releaseClause)) return { ok: false, reason: relationship.refusal };
    const plan = strategy(w, seller, table);
    const family = NX.M.FAMILY[player.pos];
    const role = seller.squad.map(id => w.players[id]).filter(p => p && p.id !== player.id && NX.M.FAMILY[p.pos] === family && !p.retired && !p.youth)
      .sort((a, b) => NX.M.ratingAt(b, player.pos) - NX.M.ratingAt(a, player.pos));
    const starter = seller.lineup?.slots.includes(player.id) || NX.Market.squadRank(w, seller, player) < ({ G: 1, D: 4, M: 4, A: 2 }[family] || 1);
    const listed = player.listed || ['request', 'castoff', 'distress', 'loan'].includes(player.mkt?.kind);
    const rivalClub = table?.some(row => row.id === buyer.id) && buyer.id !== seller.id;
    const pressure = (starter ? .14 : -.11) + (plan.ambition - 50) / 260 +
      (starter && (plan.target === '争夺冠军' || plan.target === '确保保级') ? .13 : 0);
    let shortage = 0, replacement = null;
    if (plan.depth >= 4) {
      replacement = role.slice(0, plan.depth).find(p => !p.injury && !p.ban);
      shortage = Math.max(0, NX.M.ratingAt(player, player.pos) - (replacement ? NX.M.ratingAt(replacement, player.pos) : player.ovr - 18)) / 78;
    }
    const horizon = plan.depth >= 10 ? 3 : plan.depth >= 7 ? 1 : 0;
    let nextFixtures = 0;
    for (let ahead = 0; ahead < horizon; ahead++) {
      nextFixtures += NX.Season.weekFixtures(w, w.week + ahead).filter(f => f.home === seller.id || f.away === seller.id).length;
    }
    const extra = plan.depth >= 7 && starter ? (rivalClub ? .08 : 0) + nextFixtures * .035 : 0;
    const fiscal = seller.money < 0 ? -.2 : listed ? -.19 : 0;
    const contract = kind === 'buy' && player.contractEnd <= w.year + 1 ? -.1 : 0;
    const factor = Math.max(.68, 1 + pressure + shortage + extra + fiscal + contract);
    const base = kind === 'loan' ? NX.Market.loanFee(w, player) * relationship.multiplier : NX.Market.askingPrice(w, player, buyer);
    const wageRelief = kind === 'loan' ? (1 - offer.share) * (player.wage || 0) * Math.max(0, NX.Classic.lastWeek(w) - w.week) * .075 : 0;
    const floor = Math.max(1000, Math.ceil((base * factor - wageRelief) / 1000) * 1000);
    const enough = role.length >= (family === 'G' ? 1 : 2) && seller.squad.length > 16;
    const clause = kind === 'buy' && player.releaseClause && offer.fee >= player.releaseClause;
    const why = [`本队目标：${plan.target}${plan.rank >= 0 ? '，目前第 ' + (plan.rank + 1) + ' 名' : ''}。`,
      starter ? '他在本队主力计划内。' : '他目前可由轮换球员覆盖。',
      plan.depth >= 4 ? replacement ? `${replacement.name}可接替，位置评分 ${NX.M.ratingAt(replacement, player.pos)}。` : '同位置缺少可用替代者。' : '',
      plan.depth >= 7 && rivalClub && starter ? '贵队与我们同联赛，已计入直接竞争风险。' : '',
      horizon > 1 && nextFixtures > 1 && starter ? '未来三周赛程密集，失去主力的成本较高。' : '',
      seller.money < 0 ? '俱乐部需要缓解财务压力。' : listed ? '球员已进入可谈名单。' : '',
      relationship.multiplier > 1 ? '双方沟通信任偏低，本轮提高了要价。' : ''].filter(Boolean).join('');
    if (clause) return { ok: true, reason: why + '报价满足合同解约金条款。' };
    if (!enough && starter && !listed) return { ok: false, reason: why + '现阶段无法在失去他之后维持阵容深度。' };
    if (offer.fee < floor) return { ok: false, counter: floor, reason: why + '现有条款未能弥补竞技与财务成本。' };
    return { ok: true, reason: why + '董事会同意继续。' };
  }

  function send(w, pid, kind, terms, note) {
    const p = w.players[pid], buyer = w.clubs[w.userClub];
    if (!p || p.retired || p.club === buyer.id || p.loan || w.mode === 'national' || !['buy', 'loan'].includes(kind) || kind === 'loan' && !p.club) return { why: '该球员当前无法谈判。' };
    const restriction = NX.Social.terms(w, w.clubs[p.club], buyer);
    if (restriction.refusal && !(kind === 'buy' && p.releaseClause && terms.fee >= p.releaseClause)) return { why: restriction.refusal };
    const state = ledger(w);
    if (state.offers.some(t => t.pid === pid && t.status === 'waiting')) return { why: '已寄出一封报价，等待对方回复。' };
    const { fee, wage, years, signOn, share, playtime, releaseClause, goalBonus, titleBonus, sellOn } = terms;
    const validAmount = value => Number.isFinite(value) && value >= 0 && value <= 1e12;
    if (!validAmount(fee) || kind === 'loan' && !(share >= 0 && share <= .8) ||
      kind === 'buy' && (![wage, signOn, releaseClause || 0, goalBonus || 0, titleBonus || 0].every(validAmount) ||
        wage <= 0 || !Number.isInteger(years) || years < 1 || years > 5 || !(sellOn >= 0 && sellOn <= .3))) return { why: '请填写有效的合同金额和年限。' };
    if (!p.club && fee !== 0) return { why: '自由球员没有转会费。' };
    const active = state.offers.find(t => t.pid === pid && open.has(t.status));
    if (buyer.money - NX.LivingWorld.reserve(w, buyer.id, active?.id).cash < fee + (kind === 'buy' ? signOn : 0)) return { why: '当前预算不足。' };
    for (const old of state.offers) if (old.pid === pid && open.has(old.status)) old.status = 'cancelled';
    const id = 'letter-' + (++state.next);
    const random = NX.hashStr(w.seed + ':' + id + ':' + pid) % 10;
    const waitDays=NX.U.clamp(Math.round((random+1)/Math.max(.4,NX.Diff.get(w).mailSpeed)),1,10);
    const wait=Math.ceil(((w.weekDay||0)+waitDays)/7);
    const offer = kind === 'loan' ? { fee, share } : { fee, wage, years, signOn, playtime, releaseClause, goalBonus, titleBonus, sellOn };
    const letter = { id, pid, name: p.name, kind, club: p.club || null, buyer: buyer.id, offer, note: String(note || '').trim().slice(0, 800), sent: stamp(w), due: stamp(w) + wait, dueDay:dayStamp(w)+waitDays, status: 'waiting' };
    state.offers.unshift(letter);
    return { ok: true, letter, wait, waitDays };
  }

  function tick(w) {
    if (!w.negotiations) return;
    for (const t of ledger(w).offers) {
      if (t.status !== 'waiting' || daysLeft(w,t)>0) continue;
      const p = w.players[t.pid], buyer = w.clubs[t.buyer], seller = w.clubs[t.club];
      let answer = { ok: false, reason: '球员已离队或合约状态变化，需要重新发函。' };
      if (p && !p.retired && !p.loan && (p.club || null) === t.club) {
        const league = seller && w.leagues.find(l => l.clubs?.includes(seller.id));
        answer = assess(w, seller, buyer, p, t.kind, t.offer, league ? NX.Season.table(w, league.id) : null);
        if (answer.ok) {
          const terms = t.kind === 'buy' ? t.offer : { wage: p.wage, years: 1, playtime: 'key' };
          const player = NX.Market.playerVerdict(w, p, buyer, terms);
          if (!player.ok && !(t.kind === 'loan' && p.mkt?.kind === 'loan')) answer = { ok: false, reason: answer.reason + '球员方面：' + (player.reasons?.join('、') || '对当前条件无意。') };
        }
      }
      t.reason = answer.reason;
      t.status = answer.ok ? 'accepted' : answer.counter ? 'counter' : 'rejected';
      t.counter = answer.counter ?? null;
      w.inbox.unshift({ id: t.id, type: 'deal', pid: t.pid, club: t.club, title: `${seller?.name || '球员经纪人'} · ${t.name} · ${answer.ok ? '同意条款' : answer.counter ? '回报价' : '谢绝提议'}`,
        body: answer.reason + (t.counter ? ' 我方建议费用 ' + money(t.counter) + '。' : answer.ok ? ' 请在邮件中确认成交。' : ''), y: w.year, wk: w.week });
    }
  }

  function finalize(w, id) {
    const t = ledger(w).offers.find(x => x.id === id);
    if (t?.status !== 'accepted') return { why: '这封邮件没有待确认的成交条款。' };
    const p = w.players[t.pid], buyer = w.clubs[t.buyer];
    if (!p || p.retired || p.loan || (p.club || null) !== t.club || buyer.id !== w.userClub) return { why: '球员当前状态已经变化。' };
    const result = t.kind === 'loan' ? NX.Market.loanIn(w, buyer, p, { ...t.offer, approved: true, reservation: t.id })
      : NX.Market.transfer(w, p, buyer, t.offer, { txid: t.id, reservation: t.id });
    if (result.ok) {
      t.status = 'completed';
      const mail = w.inbox.find(m => m.id === t.id);
      if (mail) mail.done = true;
    }
    return result;
  }
  NX.Deals = {dayStamp,daysLeft, ledger, stamp, strategy, tables, planClubs, assess, send, tick, finalize };
})(globalThis.NX = globalThis.NX || {});

