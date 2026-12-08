// 俱乐部融资、商务合同和老板收入。
(function (NX) {
  'use strict';
  const TERMS = [8, 16, 26];
  const PARTNERS = {
    sponsor: [['当地运动用品商', 28], ['星环运动', 65]],
    ads: [['市区商圈', 20], ['云帆传媒', 60]],
    investor: [['城市体育基金', 35], ['远峰体育资本', 72]],
    grant: [['市政府体育发展办公室', 0]],
  };
  const LABELS = { sponsor: '赞助商', ads: '广告商', investor: '投资人', grant: '政府支持' };
  const state = c => c.ownership ||= { clock: 0, requests: {}, contracts: {} };
  const balance = c => c.ownership?.loan?.balance || 0;
  const debt = c => (c.debt || 0) + balance(c);
  const round = n => Math.round(n / 1000) * 1000;

  function profile(w, c) {
    const ratings = c.squad.map(id => w.players[id]?.ovr || 0).sort((a, b) => b - a).slice(0, 11);
    const strength = Math.round(NX.U.avg(ratings)) || 0;
    const tier = NX.Club.tierOf(w, c);
    const score = Math.round(strength * .38 + c.reputation * .42 + (3 - tier) * 5 + Math.min(5, c.capacity / 12000));
    const staff=NX.Club.staffImpact(w,c);
    const limit = Math.floor(Math.max(0, Math.min(120e6,
      strength ** 2 * 370 + c.reputation ** 2 * 1200 + c.capacity * 60 + c.fans * 1.5 +
      Math.min(15e6, Math.max(0, c.money) * .25) - (c.debt || 0) * .85)*staff.credit) / 10000) * 10000;
    return { strength, tier, score, limit, rate: Math.max(5, Math.min(14, 16 - Math.floor(score / 8) - staff.bankRate)) };
  }

  function quote(w, c, amount, weeks) {
    const { limit, rate } = profile(w, c);
    if (c.id !== w.userClub || w.mode === 'national') return { why: '仅俱乐部老板可申请' };
    if (balance(c)) return { why: '请先结清现有 York Bank 贷款' };
    if (!TERMS.includes(weeks) || !Number.isSafeInteger(amount) || amount < 10000 || amount > limit) return { why: '金额需在 €10,000 与当前额度之间，并选择有效期限' };
    const interest = Math.ceil(amount * rate * weeks / 2600);
    return { amount, weeks, rate, interest, total: amount + interest, installment: Math.ceil((amount + interest) / weeks) };
  }

  function borrow(w, c, amount, weeks) {
    const terms = quote(w, c, amount, weeks);
    if (terms.why) return terms;
    const s = state(c);
    s.loan = { ...terms, started: s.clock, paid: 0, balance: terms.total };
    c.money += amount;
    return { ok: true };
  }

  function repay(c, amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0) return 0;
    const loan = c.ownership?.loan;
    const paid = Math.max(0, Math.min(Math.floor(c.money), amount, balance(c)));
    if (!paid) return 0;
    const interest = Math.min(paid, Math.max(0, loan.interest - loan.paid));
    c.money -= paid;
    loan.paid += paid;
    loan.balance -= paid;
    if (interest) NX.Club.book(c, 'expense', 'yorkInterest', interest);
    return paid;
  }

  function repayment(c) {
    const s = c.ownership, loan = s?.loan;
    if (!loan) return null;
    const elapsed = s.clock - loan.started;
    return { ...loan, remaining: Math.max(0, loan.weeks - elapsed),
      arrears: Math.max(0, Math.min(loan.total, loan.installment * elapsed) - loan.paid),
      next: Math.max(0, Math.min(loan.total, loan.installment * (elapsed + 1)) - loan.paid) };
  }

  function offers(w, c, kind) {
    return (PARTNERS[kind] || []).map(([name, target], index) => ({ name, target, index }));
  }

  function pitch(w, c, kind, index) {
    const firm = offers(w, c, kind)[index];
    if (!firm || c.id !== w.userClub || w.mode === 'national') return { why: '该机构不可申请' };
    const s = state(c), prior = s.requests[kind];
    if (s.contracts[kind]?.until > s.clock || prior?.status === 'pending' || prior?.retry > s.clock) return { why: '等待现有申请、合同或冷却结束' };
    if (kind === 'grant' && s.grantYear === w.year) return { why: '本赛季已获批政府拨款' };
    s.requests[kind] = { index, due: s.clock + 1, status: 'pending' };
    return { ok: true };
  }

  function decide(w, c, s, kind, record) {
    const { name, target } = offers(w, c, kind)[record.index];
    const { score, tier } = profile(w, c);
    const commercial = NX.Club.sr(w, c, 'commercial');
    const impact=NX.Club.staffImpact(w,c);
    const chance = NX.U.clamp(.55+impact.business/100 + (score - target) / 85 + (commercial - 50) / 160 + (c.formIdx || 0) * .035, .12, .94);
    const roll = (NX.hashStr([w.seed, c.id, kind, name, s.clock].join(':')) % 10000) / 10000;
    const grantEligible = c.facilities.youth >= 2 && c.youth.length >= 6;
    const approved = kind === 'grant' ? grantEligible && !repayment(c)?.arrears : roll < chance;
    record.status = approved ? 'accepted' : 'rejected';
    record.retry = s.clock + 4;
    const scale = Math.max(1, (score + target / 3) / 36);
    let body = kind === 'grant' ? '政府未批准。要求青训设施至少 2 级、至少 6 名青训球员且无逾期款。' : '对方评估了俱乐部体量、战绩与商业能力，决定暂不签约。';
    if (approved && kind === 'grant') {
      const amount = round(((4 - tier) * 90000 + c.facilities.youth * 45000)*impact.funding);
      s.grantYear = w.year;
      credit(c, 'government', amount);
      body = `青训发展补贴 ${NX.U.money(amount)} 已进入俱乐部账户。`;
    } else if (approved && kind === 'investor') {
      const amount = round(220000 * scale*impact.funding);
      s.contracts[kind] = { name, until: s.clock + 16, share: .1 };
      credit(c, 'partnerInvestment', amount);
      body = `投资 ${NX.U.money(amount)} 已到账。未来 16 周，投资人获得转播、商品和赞助收入的 10%。`;
    } else if (approved) {
      const weekly = round((kind === 'sponsor' ? 18000 : 12000) * scale);
      s.contracts[kind] = { name, until: s.clock + 12, weekly };
      body = `对方已签约，未来 12 周每周支付 ${NX.U.money(weekly)}。`;
    }
    w.inbox.unshift({ id: `ownership:${c.id}:${kind}:${s.clock}`, type: 'info', y: w.year, wk: w.week,
      title: `${name} · ${approved ? '批准' : '谢绝'}`, body });
  }

  function credit(c, key, amount) {
    c.money += amount;
    NX.Club.book(c, 'income', key, amount);
  }

  function weekly(w, c) {
    if (!c.ownership) return;
    const s = c.ownership, week = w.year * 100 + w.week;
    if (s.lastWeek === week) return;
    s.lastWeek = week;
    s.clock++;
    for (const [kind, contract] of Object.entries(s.contracts)) {
      if (s.clock > contract.until) continue;
      if (contract.weekly) credit(c, kind === 'sponsor' ? 'partnerSponsor' : 'advertising', contract.weekly);
      if (contract.share) {
        const i = c.fin.cur.income;
        const fee = Math.round(((i.tv || 0) + (i.merch || 0) + (i.sponsor || 0) + (i.partnerSponsor || 0) + (i.bossSponsor||0)) * contract.share);
        c.money -= fee;
        NX.Club.book(c, 'expense', 'investorShare', fee);
      }
    }
    const loan = repayment(c);
    if (loan?.arrears) repay(c, loan.arrears);
    for (const [kind, request] of Object.entries(s.requests)) {
      if (request.status === 'pending' && request.due <= s.clock) decide(w, c, s, kind, request);
    }
  }

  function matchBonus(w, c, comp, winner, drawn) {
    const scale = [1, .64, .4, .25][NX.Club.tierOf(w, c)] || .25;
    const amount = round((comp === 'continental' || comp==='europe' ? 180000 : comp === 'cup' ? 95000 : 65000) * scale * (winner ? 1 : drawn ? .36 : .12));
    const owner = NX.Empire.initProfile(w);
    const fee = Math.round(amount * .04);
    credit(c, 'prize', amount-fee);
    owner.matchIncome = (owner.matchIncome || 0) + fee;
    owner.wealth += fee;
  }

  NX.Ownership = { TERMS, LABELS, profile, quote, borrow, repay, repayment, debt, offers, pitch, weekly, matchBonus };
})(globalThis.NX = globalThis.NX || {});

