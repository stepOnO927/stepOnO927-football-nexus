// Autonomous club management. The career calendar owns every transition.
(function (NX) {
  'use strict';
  const { clamp, money } = NX.U;
  const M = NX.M;
  const stamp = w => NX.Classic.weekStamp(w);
  const seeded = (w, ...keys) => new NX.RNG([w.seed, ...keys].join(':'));
  const sr = (w, c, role) => NX.Club.sr(w, c, role);
  const roster = (w, c) => c.squad.map(id => w.players[id]).filter(p => p && !p.retired);
  const open = o => o.state === 'open';
  const profiles = [
    [/皇家马德里|Real Madrid|巴黎圣日耳曼|Paris Saint/i, 0.4, 0.4, 1.4, 0.25, 0.9],
    [/巴塞罗那|Barcelona|阿贾克斯|Ajax/i, 1.45, 0.8, 0.2, 1.3, 0.5],
    [/拜仁|Bayern/i, 0.5, 1.1, 0.7, 0.7, 1.5],
    [/曼城|曼彻斯特城|Manchester City/i, 0.8, 1.3, 0.8, 0.8, 0.3],
    [/多特蒙德|Dortmund|本菲卡|Benfica|波尔图|Porto/i, 1.5, 1.15, 0.15, 0.9, 0.2],
    [/布莱顿|Brighton/i, 1.0, 1.6, 0.05, 0.6, 0.4],
    [/马德里竞技|马竞|Atlético|国际米兰|Inter Milan/i, 0.35, 1.0, 0.4, 1.2, 0.6],
    [/AC米兰|AC Milan/i, 0.85, 0.9, 0.6, 0.7, 0.6],
    [/利雅得|Riyadh|Al Nassr|Al Hilal/i, 0.1, 0.5, 1.5, 0.2, 0.2],
  ];
  const coreRoles = ['head', 'assistant', 'chair', 'ceo', 'director', 'technical', 'finance', 'scout', 'fieldScout', 'youthHead', 'analyst', 'physio', 'commercial', 'legal'];
  const phases = ['长期观察', '感兴趣', '重点关注', '准备报价', '正式谈判'];
  const basque = c => /毕尔巴鄂竞技|Athletic (?:Club|Bilbao)/i.test(c.name);
  const eligible = (c, p) => (c.eliteKey!=='hogwarts'||!!p.hogwartsKey) && (!c.eliteAI||!p.real) && (!basque(c) || p.basqueEligible === true || p.youth && p.club === c.id || /^(Bilbao|Bilbo|Barakaldo|Vitoria-Gasteiz|Donostia|San Sebastián|Pamplona|Iruña|Bayonne|Biarritz|毕尔巴鄂|潘普洛纳|圣塞瓦斯蒂安)$/i.test(p.birthCity || ''));

  function staffProfile(w, s) {
    const r = seeded(w, 'staff', s.id);
    s.personality ??= r.pick(['审慎', '进取', '务实', '协作']);
    s.preferences ??= r.pick(['执教自主权', '青年培养', '财务稳定', '国际舞台', '本地工作']);
    s.resume ??= [{ year: w.year, club: s.club, role: s.role }];
    if (s.role === 'scout' || s.role === 'fieldScout') {
      s.scoutSkills ??= Object.fromEntries(['ability', 'potential', 'fit', 'personality', 'value', 'intelligence'].map(k => [k, clamp(Math.round(r.normal(s.rating, 7)), 15, 99)]));
    }
  }
  function newStaff(w, c, role) {
    const s = NX.World.genStaff(w, seeded(w, c.id, role, stamp(w)), role, clamp(c.reputation + 4, 38, 88));
    s.club = c.id;
    c.staff[role] = s.id;
    staffProfile(w, s);
    return s;
  }
  function strategy(w, c) {
    const preset = c.eliteAI&&NX.EliteData.by[c.eliteKey]?[null,...NX.EliteData.by[c.eliteKey].strategy]:profiles.find(([pattern]) => pattern.test(c.name));
    const tier = NX.Club.tierOf(w, c);
    const [, youth, data, stars, fit, home] = preset || [null, 0.8, 0.85, 0.45, 0.7, tier >= 2 ? 1.35 : 0.65];
    const dir = NX.Club.staffOf(w, c, 'director');
    return { youth: youth + (dir?.preferences === '青年培养' ? 0.35 : 0), data, stars: stars + (dir?.preferences === '国际舞台' ? 0.25 : 0), fit, home, bargain: tier >= 2 ? 1.4 : 0.7 };
  }
  function init(w, refreshClubs = false) {
    if (w.mode === 'national') return null;
    if (w.livingWorld && !refreshClubs) return w.livingWorld;
    if (!w.livingWorld) for (const s of Object.values(w.staff)) staffProfile(w, s);
    const world = w.livingWorld ||= { clubs: {}, offers: {}, liabilities: [], precontracts: {}, events: [], seq: 0 };
    for (const c of Object.values(w.clubs)) {
      if (c.id === w.userClub || world.clubs[c.id]) continue;
      for (const role of coreRoles) if (!NX.Club.staffOf(w, c, role)) newStaff(w, c, role);
      world.clubs[c.id] = { strategy: strategy(w, c), targets: {}, meetings: [], assignments: [], projects: [], needs: [] };
      if (c.reputation >= 68) {
        const s = NX.World.genStaff(w, seeded(w, c.id, 'field-team'), 'fieldScout', c.reputation - 5);
        s.club = c.id;
        staffProfile(w, s);
        (c.scoutTeam ||= []).push(s.id);
      }
    }
    return world;
  }
  function event(w, kind, details) {
    const events = w.livingWorld.events;
    events.push({ kind, y: w.year, wk: w.week, ...details });
    if (events.length > 800) events.shift();
  }
  function assess(w, c) {
    const players = roster(w, c);
    const positions = NX.Club.formationSlots(c).map(s => s[0]);
    const unique = [...new Set(positions)];
    const europe = w.season?.europe;
    const competing = europe?.schedule.some(f => f.week >= w.week && (f.home === c.id || f.away === c.id) && !europe.results[f.key]);
    return unique.map(pos => {
      const required = positions.filter(p => p === pos).length;
      const candidates = players.filter(p => p.pos === pos || p.alt === pos).sort((a, b) => M.ratingAt(b, pos) - M.ratingAt(a, pos));
      const active = candidates.filter(p => NX.Club.available(w, p));
      const best = candidates[0];
      const level = c.level || c.reputation || 60;
      const youth = c.youth.map(id => w.players[id]).find(p => p && !p.injury && p.age >= 16 && p.pos === pos && p.ovr >= level - 3);
      const depth = Math.max(0, required + (competing ? 2 : 1) - candidates.length);
      const cover = Math.max(0, required - active.length);
      const weakness = Math.max(0, level - (active[required - 1] ? M.ratingAt(active[required - 1], pos) : level - 12));
      const succession = best && (best.age >= 33 || best.contractEnd <= w.year + (w.week >= 14 ? 1 : 0));
      const pace = pos === 'CB' && c.tactics.line >= 4 && best && best.sub.spd < level - 8 ? 4 : 0;
      return { pos, fam: M.FAMILY[pos], depth, cover, youth: youth?.id, weakest: active[required - 1] ? M.ratingAt(active[required - 1], pos) : 0,
        urgent: cover > 0, loan: cover > 0 && candidates.some(p => p.injury > 1), score: Math.max(0, depth * 5 + cover * 9 + weakness + (succession ? 7 : 0) + pace - (youth ? 8 : 0)) };
    }).sort((a, b) => b.score - a.score);
  }
  function meeting(w, c, d, emergency) {
    d.strategy = strategy(w, c);
    const tier = NX.Club.tierOf(w, c), top = c.reputation >= 80;
    const pressure = Math.max(0, c.debt - c.money);
    const europe = w.season?.europe;
    const competing = europe?.schedule.some(f => f.week >= w.week && (f.home === c.id || f.away === c.id) && !europe.results[f.key]);
    const spend = clamp(0.32 + sr(w, c, 'chair') / 400 - sr(w, c, 'finance') / 600 - (pressure ? 0.15 : 0) + (competing ? 0.05 : 0), 0.12, 0.55);
    const first = d.needs[0];
    d.plan = { year: w.year, season: pressure ? '改善现金流' : competing ? '兼顾联赛与欧冠' : top ? '争夺联赛冠军' : tier >= 2 ? '保级并稳定工资' : '争取升级或洲际赛事资格',
      threeYears: d.strategy.youth > 1 ? '培养年轻核心并提升青训' : d.strategy.stars > 1 ? '打造国际化一线队' : '改善阵容效率和财政',
      window: first?.pos, allocation: spend, at: stamp(w) };
    const proposals = [
      { role: 'head', pos: first?.pos, weight: first?.score || 0 },
      { role: 'director', pos: d.needs[1]?.pos, weight: sr(w, c, 'director') / 10 },
      { role: 'finance', budget: Math.round(Math.max(0, c.money) * spend), weight: sr(w, c, 'finance') / 10 },
      { role: 'scout', pos: first?.pos, alternatives: Object.values(d.targets).filter(x => x.pos === first?.pos).length },
      { role: 'chair', goal: d.plan.threeYears, weight: sr(w, c, 'chair') / 10 },
    ];
    d.meetings.push({ at: stamp(w), emergency, proposals, decision: { ...d.plan } });
    if (d.meetings.length > 16) d.meetings.shift();
  }
  function region(p, w) {
    const club = w.clubs[p.club];
    if (!club) return 'free';
    if (NX.Club.tierOf(w, club) >= 2) return 'lower';
    return club.country || p.nat;
  }
  function observe(w, c, d, need, candidates) {
    const s = NX.Club.staffOf(w, c, 'scout');
    const scouts = [NX.Club.staffOf(w, c, 'fieldScout'), ...(c.scoutTeam || []).map(id => w.staff[id])].filter(x => x?.club === c.id);
    if (s) staffProfile(w, s);
    const r = seeded(w, c.id, stamp(w), need.pos);
    const all = candidates.filter(p => p.club !== c.id && !p.loan && !p.untouchable && eligible(c, p) && (p.pos === need.pos || p.alt === need.pos));
    const markets = [...new Set(all.map(p => region(p, w)))];
    const picks = [...new Set([c.country, 'free', 'lower', ...r.shuffle(markets.slice()).slice(0, scouts.length + 2)])];
    const level = NX.Diff?.get(w).matchAI;
    const capacity = (level === 'casual' ? 3 : level === 'legend' ? 10 : level === 'expert' ? 9 : level === 'hard' ? 7 : 5) + scouts.length * 3 + Math.floor((s?.rating || 35) / 23);
    const tracked = Object.values(d.targets).filter(t => t.pos === need.pos && t.phase >= 1).sort((a, b) => b.priority - a.priority).slice(0, 5);
    const tracking = new Set(tracked.map(t => t.pid));
    const samples = all.filter(p => picks.includes(region(p, w)) || tracking.has(p.id)).map(p => {
      const publicScore = (p.stats?.apps || 0) > 3 ? (p.stats.rsum / p.stats.apps - 6.5) * 4 : 0;
      const appeal = publicScore + (p.age <= 22 ? d.strategy.youth * 4 : 0) + (p.nat === c.country ? d.strategy.home * 4 : 0) + (!p.club ? d.strategy.bargain * 3 + Math.max(0, p.ovr - 80) * 0.9 : 0);
      return { p, score: appeal + r.float(0, 19) + (tracking.has(p.id) ? 16 : 0) };
    }).sort((a, b) => b.score - a.score).slice(0, capacity);
    d.assignments.push({ at: stamp(w), pos: need.pos, markets: picks, staff: scouts.map(x => x.id), count: samples.length });
    if (d.assignments.length > 18) d.assignments.shift();
    for (const [index, { p }] of samples.entries()) {
      const observer = scouts[index % (scouts.length || 1)] || s;
      if (observer) staffProfile(w, observer);
      const skills = observer?.scoutSkills || {};
      const old = d.targets[p.id];
      const count = (old?.reports || 0) + 1;
      const accuracy = key => Math.max(2, (105 - (skills[key] || 38)) / (3 * Math.sqrt(count)));
      const measure = (key, actual) => Math.round(clamp(actual + r.float(-accuracy(key), accuracy(key)), 1, 99));
      const estimate = measure('ability', M.ratingAt(p, need.pos)), potential = measure('potential', p.pot || p.ovr);
      const fit = measure('fit', M.ratingAt(p, need.pos) + (p.sub.vis || 55) / 8 - 6);
      const cost = p.club ? NX.Market.askingPrice(w, p, c) : NX.Market.signOnNeed(w, p);
      const value = Math.round(cost * (1 + r.float(-accuracy('value'), accuracy('value')) / 100));
      const wage = NX.Market.demandWage(w, p, c);
      const rivals = liveFor(w, p.id).filter(o => o.buyer !== c.id && (skills.intelligence || 38) >= 45).length;
      const willingness = measure('personality', 56 + c.reputation - (w.clubs[p.club]?.reputation || c.reputation - 5) + (p.ambition - 50) / 5);
      const commercial = Math.round(clamp(p.ovr + (p.real ? 8 : -8), 1, 99));
      // Compare three seasons of ownership cost, cover for expiring deals and competitive pressure.
      const planning = level==='legend'||level==='expert'?1:level==='hard'?.65:level==='normal'?.3:0;
      const spend = (Math.max(0,value)+wage*156)/Math.max(1e6,c.money);
      const urgency = Math.min(4,rivals*1.5)*(willingness>45?1:-1);
      const security = p.age>=31?Math.min(7,(p.age-30)*1.25):0;
      const priority = planning*(urgency-security-Math.min(15,spend*4)+Math.max(-4,Math.min(4,(fit-estimate)*.8))) + (estimate - (c.level || c.reputation)) * 1.6 + Math.max(0, potential - estimate) * d.strategy.youth * 0.65
        + (fit - 65) * d.strategy.fit * 0.18 + (commercial - 65) * d.strategy.stars * 0.25
        + need.score * 0.5 + (p.nat === c.country ? d.strategy.home * 3 : 0)
        - value / Math.max(c.money, 1e6) * 10 * d.strategy.bargain - (p.injury || 0)
        + (p.contractEnd && p.contractEnd <= w.year + 1 ? 2 * d.strategy.bargain : 0);
      d.targets[p.id] = { pid: p.id, pos: need.pos, since: old?.since ?? stamp(w), observed: stamp(w), owner: p.club, reports: count,
        estimate, potential, error: Math.ceil(accuracy('potential')), fit, value, wage, rivals, willingness, injuryRisk: measure('personality', p.injuryProne || 30),
        commercial, priority, phase: liveFor(w, p.id).some(o => o.buyer === c.id) ? 4 : count >= 2 && priority >= -4 ? 3 : count >= 2 ? 2 : priority >= 0 ? 1 : 0 };
    }
  }

  function liveFor(w, pid) {
    return Object.values(w.livingWorld?.offers || {}).filter(o => open(o) && o.pid === pid && o.expires >= stamp(w) && w.players[pid]?.club === o.seller);
  }
  function reserve(w, club, except) {
    const world = w.livingWorld;
    let cash = 0, wage = 0;
    if (!world) return { cash, wage };
    for (const o of Object.values(world.offers)) {
      if (open(o) && o.buyer === club && o.id !== except && o.expires >= stamp(w) && w.players[o.pid]?.club === o.seller) {
        cash += o.terms.fee + o.terms.signOn + o.terms.bonus;
        wage += o.terms.wage;
      }
    }
    for (const payment of world.liabilities) if (payment.from === club) cash += payment.amount;
    for (const pc of Object.values(world.precontracts)) if (pc.buyer === club && pc.pid !== except) { cash += pc.terms.signOn; wage += pc.terms.wage; }
    for (const letter of w.negotiations?.offers || []) if (letter.buyer === club && letter.id !== except && ['waiting', 'accepted'].includes(letter.status) && (w.players[letter.pid]?.club || null) === letter.club) {
      cash += letter.offer.fee + (letter.offer.signOn || 0);
      wage += letter.offer.wage || 0;
    }
    return { cash, wage };
  }
  function normalize(offer) {
    return { ...offer, fee: Number(offer.fee ?? 0), wage: Number(offer.wage), signOn: Number(offer.signOn ?? 0), years: Number(offer.years),
      bonus: Number(offer.bonus ?? 0), upfront: Number(offer.upfront ?? 1), installments: Number(offer.installments ?? 1), sellOn: Number(offer.sellOn ?? 0), buyback: Number(offer.buyback ?? 0) };
  }
  function validate(w, p, c, terms, except) {
    if (!p || p.retired || p.loan || c.id === p.club || !eligible(c, p)) return '该球员目前无法加盟';
    if (w.livingWorld?.precontracts[p.id]) return '球员已有生效的预备合同';
    if (p.club && w.settings.transferLimit && !NX.Season.inWindow(w)) return '当前转会窗口未开启';
    if (c.squad.length >= 34 || c.id === w.userClub && NX.Discipline.transferBanned(w)) return '注册条件不满足';
    if (![terms.fee, terms.wage, terms.signOn, terms.bonus, terms.years, terms.installments, terms.buyback].every(v => Number.isSafeInteger(v) && v >= 0 && v <= 1e12)
      || terms.wage < 1 || terms.years < 1 || terms.years > 5 || terms.upfront < 0.1 || terms.upfront > 1 || !Number.isFinite(terms.upfront)
      || terms.installments < 1 || terms.installments > 3 || !Number.isFinite(terms.sellOn) || terms.sellOn < 0 || terms.sellOn > 0.5
      || terms.exchange && terms.loanBack) return '报价或合同条款无效';
    if (!p.club && (terms.fee || terms.bonus || terms.sellOn || terms.loanBack || terms.exchange || terms.buyback || terms.kind === 'loan')) return '自由球员只能签订个人合同';
    if (terms.buyback && (terms.kind === 'loan' || terms.buyback < terms.fee)) return '回购价格必须不低于本次固定转会费';
    if (terms.exchange) {
      const other = w.players[terms.exchange], seller = w.clubs[p.club];
      if (!other || other.club !== c.id || other.retired || other.loan || other.youth || other.id === p.id || !seller || !eligible(seller, other)) return '交换球员不符合交易资格';
    }
    if (terms.kind === 'loan' && (!p.club || terms.exchange || terms.loanBack || terms.bonus || terms.upfront !== 1 || !Number.isFinite(terms.share) || terms.share < 0 || terms.share > 0.8)) return '租借条款无效';
    if (terms.loanBack && p.club === w.userClub && NX.Discipline.transferBanned(w)) return '原俱乐部当前无法登记租回球员';
    const room = reserve(w, c.id, except);
    if (terms.fee + terms.signOn + terms.bonus > c.money - room.cash) return '可用转会资金不足';
    if (terms.wage > NX.Market.wageRoom(w, c) - room.wage) return '可用工资预算不足';
    return null;
  }
  function termsText(t) {
    const base = t.kind === 'loan' ? '租借至赛季结束' : '正式转会';
    return `${base} · 固定费用 ${money(t.fee)} · 首付 ${Math.round(t.upfront * 100)}% · 余款 ${t.installments} 期 · 表现奖金 ${money(t.bonus)} · 二次转会分成 ${Math.round(t.sellOn * 100)}%\n周薪 ${money(t.wage)} · 合同 ${t.years} 年 · 签字费 ${money(t.signOn)}${t.loanBack ? '\n附带赛季租回' : ''}${t.exchange ? '\n附带球员交换' : ''}${t.buyback ? '\n出售方可在两个赛季内以 ' + money(t.buyback) + ' 回购' : ''}`;
  }
  function send(w, o, kind, subject, body) {
    if (o.buyer !== w.userClub && o.seller !== w.userClub) return;
    const club = o.buyer === w.userClub ? o.seller : o.buyer;
    const id = `${o.id}:${o.version}:${kind}`;
    if (w.inbox.some(m => m.id === id)) return;
    w.inbox.unshift({ id, type: kind === 'offer' ? 'bid' : 'deal', pid: o.pid, club, fee: o.terms.fee,
      deal: o.id, revision: o.version, dealKind: kind, title: subject, body, y: w.year, wk: w.week });
  }
  function close(w, o, state, reason) {
    if (!open(o)) return;
    o.state = state;
    o.reason = reason;
    o.closed = stamp(w);
    for (const m of w.inbox) if (m.deal === o.id && m.dealKind === 'offer') m.done = true;
    send(w, o, state, `转会：${w.players[o.pid]?.name || o.pid}`, reason);
    event(w, state, { deal: o.id, pid: o.pid, buyer: o.buyer, seller: o.seller, reason });
  }
  function quote(w, p, c, offer, cap, revision) {
    const world = init(w);
    if (!world) return { ok: false, why: '当前生涯不支持此转会' };
    const old = liveFor(w, p.id).find(o => o.buyer === c.id);
    if (revision != null && old?.version !== revision) return { ok: false, why: '该报价已有新版本，请刷新邮件' };
    const terms = normalize(offer);
    const why = validate(w, p, c, terms, old?.id);
    if (why) return { ok: false, why };
    if (cap != null && terms.fee + terms.bonus + terms.signOn > cap) return { ok: false, why: '超出批准的报价上限' };
    if (old && JSON.stringify(old.terms) === JSON.stringify(terms)) return { ok: true, pending: true, deal: old };
    const now = stamp(w);
    const o = old || { id: 'lw' + ++world.seq, pid: p.id, buyer: c.id, seller: p.club, opened: now, expires: now + 2, version: 0, state: 'open', history: [] };
    if (old) for (const m of w.inbox) if (m.deal === old.id && m.dealKind === 'offer') m.done = true;
    o.terms = terms;
    o.version++;
    o.selected = false;
    delete o.directReply;
    o.cap = cap ?? old?.cap ?? null;
    o.history.push({ version: o.version, at: now, terms: { ...terms } });
    world.offers[o.id] = o;
    event(w, 'quote', { deal: o.id, pid: p.id, buyer: c.id, seller: p.club, version: o.version, fee: terms.fee });
    if (o.seller === w.userClub) send(w, o, 'offer', `${c.name} 正式报价：${p.name}`, `我方希望就 ${p.name} 的${terms.kind === 'loan' ? '租借' : '转会'}展开谈判。报价第 ${o.version} 版，有效期至游戏日历第 ${o.expires % (NX.Season.END_WEEK + 1)} 周。\n\n${termsText(terms)}`);
    if (o.buyer === w.userClub) send(w, o, 'submitted', `已收到对 ${p.name} 的报价`, `卖方与球员将分别审核条件。\n\n${termsText(terms)}`);
    if (old == null && c.id !== w.userClub && c.reputation >= 77) NX.News.add(w, 'rumor', `${c.name} 已为 ${p.name} 提交报价`, '转会市场已确认该俱乐部提交了正式报价。', { club: c.id, player: p.id });
    return { ok: true, pending: true, deal: o };
  }
  function sellerScore(w, p, o) {
    const seller = w.clubs[o.seller], buyer = w.clubs[o.buyer], t = o.terms;
    if (!seller) return 1;
    const recent=(seller.departures||[]).filter(d=>d.to===buyer.id&&d.year>=w.year-2).length;
    const ask = NX.Market.askingPrice(w, p, buyer)*(1+Math.min(.18,recent*.06));
    if (t.kind === 'loan') {
      if (seller.squad.length <= 18 || p.pos === 'GK' && roster(w, seller).filter(x => x.pos === 'GK').length <= 2) return 0;
      return t.fee / NX.Market.loanFee(w, p) * (p.listed || p.mkt?.kind === 'loan' ? 1.3 : 0.9);
    }
    if (t.upfront === 1 && (p.releaseClause && t.fee >= p.releaseClause || p.buyback?.club === buyer.id && p.buyback.until >= w.year && t.fee >= p.buyback.fee)) return 5;
    if (p.untouchable || seller.squad.length <= 18 || p.pos === 'GK' && roster(w, seller).filter(x => x.pos === 'GK').length <= 2 && w.players[t.exchange]?.pos !== 'GK') return 0;
    const player = w.players[t.exchange];
    const exchange = player ? player.value * (assess(w, seller).slice(0, 2).some(n => n.fam === M.FAMILY[player.pos]) ? 0.82 : 0.42) : 0;
    const paid = t.fee * (t.upfront + (1 - t.upfront) * (seller.money < 0 ? 0.55 : 0.82));
    const clauses = t.bonus * 0.4 + ask * t.sellOn * (p.age < 24 ? 0.75 : 0.25) + (t.loanBack ? ask * 0.12 : 0);
    const legal = sr(w, seller, 'legal');
    return (paid + clauses * (0.8 + legal / 250) + exchange) / Math.max(1, ask);
  }
  function pitch(t){
    const note=String(t.note||'').slice(0,800);
    if(/不保证|不能保证|无法保证|不承诺|no guarantee|not guaranteed/i.test(note))return null;
    if(/保证主力|承诺首发|保证首发|guaranteed starter/i.test(note))return {role:'key',target:360};
    if(/承诺轮换|保证轮换|guaranteed rotation/i.test(note))return {role:'rotation',target:160};
    return null;
  }
  function playerScore(w, p, o) {
    const buyer = w.clubs[o.buyer], t = o.terms;
    const verdict = NX.Market.playerVerdict(w, p, buyer, t);
    const development = p.age <= 22 ? (buyer.facilities.training + buyer.facilities.youth) * 0.8 + (t.loanBack ? 2 : 0) : 0;
    const promise=pitch(t),trust=p.lastPromise?.club===buyer.id?(p.lastPromise.ok?2:-5):0;
    const roleFit=promise?(promise.role===t.playtime?3:-6):0;
    return { ok: verdict.ok, score: verdict.score + development + roleFit + trust, reasons: verdict.reasons };
  }
  function settle(w, o) {
    const p = w.players[o.pid], buyer = w.clubs[o.buyer], seller = w.clubs[o.seller], t = o.terms;
    if (!open(o) || p?.club !== o.seller || o.expires < stamp(w) || !buyer) return { ok: false, why: '报价已经失效' };
    const why = validate(w, p, buyer, t, o.id);
    if (why) return { ok: false, why };
    const verdict = playerScore(w, p, o);
    if (!verdict.ok) return { ok: false, why: verdict.reasons.join('、') || '球员拒绝个人合同' };
    const other = w.players[t.exchange];
    const exchangeTerms = other && { fee: 0, years: t.years, wage: NX.Market.demandWage(w, other, seller), playtime: 'rotation' };
    if (other && (seller.squad.length - Number(seller.squad.includes(p.id)) >= 34 || seller.id === w.userClub && NX.Discipline.transferBanned(w)
      || !NX.Market.playerVerdict(w, other, seller, exchangeTerms).ok || exchangeTerms.wage > NX.Market.wageRoom(w, seller) - reserve(w, seller.id).wage)) return { ok: false, why: '交换球员或接收方未同意个人合同' };
    // All validation above is synchronous. The shared market commits the same rosters,
    // kit handling, contract history and accounts used by the player's other actions.
    const deal = t.kind === 'loan'
      ? NX.Market.loanIn(w, buyer, p, { approved: true, fee: t.fee, share: t.share, reservation: o.id })
      : NX.Market.transfer(w, p, buyer, t, { txid: o.id, reservation: o.id, deferred: true });
    if (!deal.ok) return deal;
    if(seller&&t.kind!=='loan'){
      seller.departures=(seller.departures||[]).filter(x=>x.year>=w.year-2).slice(-39);
      seller.departures.push({to:buyer.id,year:w.year,pid:p.id});
    }
    const promise=pitch(t);
    if(promise&&promise.role===t.playtime&&!t.loanBack){
      p.rolePromise={club:buyer.id,target:promise.target,weeks:0,minutes:0};
      if(buyer.id===w.userClub)NX.Crossroads.record(w,p.name+' · 8 个可用周承诺 '+promise.target+' 分钟');
    }
    if (other) NX.Market.transfer(w, other, seller, exchangeTerms, { txid: o.id + ':exchange', reservation: o.id, exchange: true });
    if (seller && t.loanBack) NX.Market.loanIn(w, seller, p, { approved: true, fee: 0, share: 0, reservation: o.id });
    close(w, o, 'signed', `${p.name} 已与 ${buyer.name} 完成${t.kind === 'loan' ? '租借' : '签约'}。\n${termsText(t)}`);
    for (const rival of Object.values(w.livingWorld.offers)) if (rival.pid === p.id && open(rival)) close(w, rival, 'lost', `${p.name} 已选择其他俱乐部。`);
    for (const c of [buyer, seller]) if (c && w.livingWorld.clubs[c.id]) w.livingWorld.clubs[c.id].needs = assess(w, c);
    return deal;
  }
  function directPlayerResponse(w,o){
    const p=w.players[o.pid],c=w.clubs[o.buyer],t=o.terms,seller=w.clubs[o.seller];
    if(!p||!c||!open(o)||o.buyer!==w.userClub)return null;
    if(o.directReply?.version===o.version)return o.directReply;
    const invalid=validate(w,p,c,t,o.id);if(invalid){o.directReply={version:o.version,status:'refuse',patch:{},reasons:[invalid]};close(w,o,'rejected','拒绝：'+invalid);return o.directReply;}
    const personal=playerScore(w,p,o),sale=sellerScore(w,p,o);
    const rivals=liveFor(w,p.id).filter(x=>x.id!==o.id&&open(x));
    const rivalSale=Math.max(0,...rivals.map(x=>sellerScore(w,p,x)));
    const threshold=Math.max(.86,rivalSale*.88);
    const patch={};
    const isLoan=t.kind==='loan';
    if(!isLoan&&!personal.ok){
      const need=NX.Market.demandWage(w,p,c),ego=NX.Temperament.profile(w,p);
      if(t.wage<need*1.2)patch.wage=Math.ceil(Math.max(t.wage+100,need*(1.05+Math.max(0,ego.pride-50)/300))/100)*100;
      if(!seller&&t.signOn<NX.Market.signOnNeed(w,p))patch.signOn=NX.Market.signOnNeed(w,p);
      if(t.playtime!=='key'&&(p.ambition??50)>=60)patch.playtime='key';
      if(t.years<3&&p.age<27)patch.years=3;
    }
    if(seller&&sale>0&&sale<threshold){
      const ask=isLoan?NX.Market.loanFee(w,p):NX.Market.askingPrice(w,p,c);
      patch.fee=Math.ceil(Math.max(t.fee+1000,ask*threshold,t.fee*threshold/Math.max(.1,sale))/1000)*1000;
      if(!isLoan&&t.upfront<.75)patch.upfront=.75;
      if(!isLoan&&t.buyback&&t.buyback<patch.fee)patch.buyback=patch.fee;
    }
    const accept=personal.ok&&sale>=threshold;
    const possible=sale>0&&Object.keys(patch).length>0&&(!personal.ok?playerScore(w,p,{...o,terms:{...t,...patch}}).ok||personal.score>=-20:true);
    const status=accept?'accept':possible?'counter':'refuse';
    o.directReply={version:o.version,status,patch:status==='counter'?patch:{},reasons:personal.reasons};
    if(status==='accept'){
      o.selected=true;o.expires=stamp(w)+2;
      send(w,o,'confirmation','同意：'+p.name,'球员与出售方（如有）均同意当前正式条款，请确认成交。\n'+termsText(t));
    }else if(status==='counter'){
      o.selected=false;
      const labels={fee:'转会 / 租借费',wage:'周薪',signOn:'签字费',years:'年限',playtime:'出场承诺',upfront:'首付比例',buyback:'回购价'};
      const display=(k,v)=>k==='years'?v+' 年':k==='playtime'?({key:'核心主力',rotation:'轮换',backup:'替补'}[v]||v):k==='upfront'?Math.round(v*100)+'%':money(v);
      const rows=Object.entries(patch).filter(([k,v])=>v!==t[k]).map(([k,v])=>({key:k,label:labels[k]||k,before:display(k,t[k]),after:display(k,v)}));
      o.directReply.changes=rows;
      send(w,o,'counter','表示修改：'+p.name,'对方愿继续谈判，但要求修改以下条款：\n'+rows.map(x=>x.label+' '+x.before+' → '+x.after).join('\n'));
    }else close(w,o,'rejected','拒绝：'+p.name+' 的个人合同或出售方权益条件未达要求。'+(personal.reasons.length?' '+personal.reasons.join('；'):''));
    return o.directReply;
  }
  function recoverPlayerBids(w){for(const o of Object.values(w.livingWorld?.offers||{})){if(open(o)&&o.buyer===w.userClub&&!o.directReply&&o.expires>=stamp(w)&&!o.selected&&w.players[o.pid]?.club===o.seller)directPlayerResponse(w,o);}}
  function playerBid(w, p, c, terms, direct=false) {
    const result = quote(w, p, c, terms);
    if (!result.ok) return result;
    const rivals = liveFor(w, p.id).filter(o => o.buyer !== c.id);
    return { ...result, rivals: rivals.length, ...(direct&&c.id===w.userClub?{response:directPlayerResponse(w,result.deal)}:{}) };
  }
  function finishPlayerBid(w, m, accept) {
    const o = w.livingWorld?.offers[m.deal];
    if (!o || !open(o) || o.version !== m.revision || o.buyer !== w.userClub || o.expires < stamp(w)) return { ok: false, why: '该报价已失效' };
    if (accept) return o.selected ? settle(w, o) : { ok: false, why: '仍在等待出售方与球员决定' };
    close(w, o, 'withdrawn', '买方撤回了此报价。');
    return { ok: true };
  }
  function tryOffer(w, c, d, target, need) {
    const p = w.players[target.pid];
    if (!p || p.club === c.id || target.observed < stamp(w) - 4 || p.club !== target.owner || !eligible(c, p)) return;
    if (p.club && !NX.Season.inWindow(w) && w.settings.transferLimit) return;
    const old = liveFor(w, p.id).find(o => o.buyer === c.id);
    const competitors = liveFor(w, p.id).filter(o => o.buyer !== c.id);
    const available = reserve(w, c.id, old?.id);
    const speed = sr(w, c, 'director');
    const right = p.buyback?.club === c.id && p.buyback.until >= w.year ? p.buyback.fee : null;
    const asking = p.club ? Math.min(NX.Market.askingPrice(w, p, c), right ?? Infinity) : NX.Market.signOnNeed(w, p);
    const flexibility = d.strategy.stars * 0.12 + Math.max(0, target.priority) / 200;
    const cap = Math.floor(Math.min(Math.max(0, c.money - available.cash) * (d.plan?.allocation || 0.35), target.value * (1.15 + flexibility)));
    const wage = Math.ceil(target.wage * (1.12 + d.strategy.stars * 0.12) / 100) * 100;
    const loan = p.club && (need.loan || d.strategy.bargain > 1.2 && p.mkt?.kind === 'loan') && !old;
    if (old && (old.selected || !competitors.length || old.version >= 3 || old.expires <= stamp(w))) return;
    const top = Math.max(0, ...competitors.map(o => o.terms.fee));
    const fee = !p.club ? 0 : loan ? NX.Market.loanFee(w, p) : right ?? Math.round(Math.max(asking * (0.94 + speed / 1000), top && Math.min(top * 1.035, cap)) / 100) * 100;
    const terms = { fee, signOn: p.club ? 0 : asking, wage: loan ? p.wage : wage, years: loan ? 1 : target.estimate >= 75 ? 4 : 3,
      kind: loan ? 'loan' : 'transfer', share: loan ? (p.mkt?.share || 0) : 0, playtime: need.urgent || target.estimate > need.weakest + 4 ? 'key' : 'rotation',
      sellOn: p.club && !loan && p.age < 22 ? 0.08 : 0, upfront: 1,
      buyback: p.club && !loan && p.age < 21 && d.strategy.youth >= 1.3 ? Math.round(fee * 1.8) : 0 };
    const res = quote(w, p, c, terms, loan ? Math.max(0, cap) : cap);
    if (res.ok) target.phase = 4;
    return res.ok;
  }
  function clearMarket(w) {
    const world = w.livingWorld;
    const ids = new Set();
    for (const o of Object.values(world.offers)) {
      if (!open(o)) continue;
      const p = w.players[o.pid];
      if (!p || p.retired || p.club !== o.seller) close(w, o, 'lost', '球员状态已变化，报价失效。');
      else if (o.expires < stamp(w)) close(w, o, 'expired', '报价已过期，资金和工资预留已释放。');
      else {
        ids.add(o.pid);
        if (o.buyer === w.userClub && o.expires === stamp(w)) send(w, o, 'deadline', `转会截止提醒：${p.name}`, '本周将决定这份报价的结果。');
      }
    }
    for (const id of ids) {
      const p = w.players[id];
      if (p.club === w.userClub) continue;
      const offers = liveFor(w, id);
      const now = stamp(w);
      if (offers.every(o => now < o.opened + 1) && !(NX.Season.inWindow(w) && !NX.Season.inWindow({ week: w.week + 1 }))) continue;
      const selected = offers.find(o => o.selected);
      if (selected && selected.expires > now) continue;
      if (selected) close(w, selected, 'expired', '确认期限已过，卖方可以转向其他报价。');
      const scored = offers.filter(open).map(o => ({ o, seller: sellerScore(w, p, o), player: playerScore(w, p, o) })).sort((a, b) => b.seller - a.seller);
      const best = scored[0];
      if (!best) continue;
      const acceptable = scored.filter(x => x.o.directReply?.status!=='counter'&&x.seller >= Math.max(0.86, best.seller * 0.88) && x.player.ok)
        .sort((a, b) => b.player.score - a.player.score || b.seller - a.seller);
      for (const { o } of acceptable) {
        if (o.buyer === w.userClub) {
          if (w.settings.transferLimit && p.club && !NX.Season.inWindow({ week: w.week + 1 })) {
            close(w, o, 'expired', '转会窗口即将关闭，已无法安排下周确认。');
            continue;
          }
          o.selected = true;
          o.expires = now + 2;
          send(w, o, 'confirmation', `待确认成交：${p.name}`, `出售方与球员接受了你的条件。请于下一次周结算前确认。\n\n${termsText(o.terms)}`);
          break;
        }
        const result = settle(w, o);
        if (result.ok) break;
        close(w, o, 'withdrawn', result.why);
      }
      for (const o of offers.filter(open)) {
        if (o.selected) continue;
        if (o.expires === now) close(w, o, 'rejected', '条款未能同时满足出售方和球员，谈判结束。');
        else if (o.buyer === w.userClub && !o.directReply && scored.some(x => x.o !== o && open(x.o))) send(w, o, 'competition', `转会竞争：${p.name}`, `出售方已收到 ${scored.filter(x => x.o !== o && open(x.o)).length} 份其他正式报价。你可以修改金额、首付和合同条款。`);
      }
    }
    for (const o of Object.values(world.offers)) if (!open(o) && o.closed < stamp(w) - 56) delete world.offers[o.id];
  }

  function resolveInbox(w, m, accept) {
    const o = w.livingWorld?.offers[m.deal];
    if (!o || !open(o) || o.version !== m.revision || o.seller !== w.userClub || o.expires < stamp(w)) return { ok: false, why: '该版本报价已经失效' };
    if (accept) return settle(w, o);
    const p = w.players[o.pid];
    if (p?.club === w.userClub && playerScore(w, p, o).ok) p.morale = clamp(p.morale - (p.ambition > 70 ? 6 : 2), 0, 100);
    close(w, o, 'declined', '出售方拒绝了报价。');
    return { ok: true };
  }
  function parseRevision(body) {
    // Parse field, operation and amount together. Unspecified fields inherit the last
    // confirmed proposal. Text never performs a transfer or sends an unreviewed bid.
    const text = body.normalize('NFKC').replace(/(?<=\d),(?=\d{3}(?:\D|$))/g, '');
    const amount = '(?:€\\s*)?(\\d+(?:\\.\\d+)?)\\s*(亿|千万|百万|万|千|m|k|欧元|欧)?';
    const fields = [
      ['fee', '固定转会费|总价|转会费|报价|fee', amount],
      ['bonus', '表现奖金|附加奖金|出场奖金|bonus', amount],
      ['wage', '周薪|工资|wage', amount],
      ['signOn', '签字费|签约费|signing fee', amount],
      ['buyback', '回购金额|回购价|buyback', amount],
      ['upfront', '首付|upfront', '(\\d+(?:\\.\\d+)?)\\s*%'],
      ['sellOn', '二次转会分成|转售分成|分成|sell-on', '(\\d+(?:\\.\\d+)?)\\s*%'],
      ['installments', '分期|余款(?:部分)?分|剩余(?:部分)?分|installments', '(\\d+|[一二两三])\\s*(?:期|年)?'],
      ['years', '合同年限|合同期限|合同|contract', '(\\d+)\\s*(?:年|years?)'],
    ];
    const change = {};
    const scales = { 亿: 1e8, 千万: 1e7, 百万: 1e6, 万: 1e4, 千: 1e3, m: 1e6, k: 1e3 };
    for (const [field, label, pattern] of fields) {
      const prefix = `(?:${label})(?:\\s*(?:比例|金额))?\\s*(?:从\\s*\\d+(?:\\.\\d+)?\\s*[%万mMkK]?\\s*)?(?:调整为|改成|改为|设为|提高到|降到|降至|至少|最低|为|变为|to|到|至|=|:)?\\s*`;
      const matches = [...text.matchAll(new RegExp(prefix + pattern, 'gi'))];
      const match = matches.at(-1);
      if (!match) continue;
      if (field === 'upfront' || field === 'sellOn') change[field] = Number(match[1]) / 100;
      else change[field] = Math.round((({ 一: 1, 二: 2, 两: 2, 三: 3 })[match[1]] ?? Number(match[1])) * (scales[match[2]?.toLowerCase()] || 1));
    }
    const minimum = text.match(new RegExp('(?:最低|至少|minimum)\\s*' + amount, 'i'));
    if (minimum && Object.keys(change).length === 0) change.fee = Math.round(Number(minimum[1]) * (scales[minimum[2]?.toLowerCase()] || 1));
    if (/(?:取消|去掉|不含)\s*(?:赛季)?租回|remove loan-back/i.test(text)) change.loanBack = false;
    else if (/(?:加入|追加|附带|提供)\s*(?:赛季)?租回|include loan-back/i.test(text)) change.loanBack = true;
    return change;
  }
  function previewReply(w, m, text) {
    const o = w.livingWorld?.offers[m.deal];
    if (!o || !open(o) || o.version !== m.revision || o.expires < stamp(w)
      || o.buyer !== w.userClub && o.seller !== w.userClub) return { reply: '这份报价已失效。请查看最新邮件。' };
    const patch = parseRevision(text);
    const current = Object.keys(patch).length ? { ...o.terms, ...patch } : o.terms;
    const p = w.players[o.pid], c = w.clubs[o.buyer];
    if (!p || !c || p.club !== o.seller) return { reply: '球员状态已变化，请重新询价。' };
    const lines = [`${p.name} · 第 ${o.version} 版报价`, termsText(current)];
    const proposed = Object.keys(patch).length > 0;
    if (!proposed) {
      lines.push('如需更改条款，请写明新金额或比例，例如“固定转会费 2500 万，首付降到 40%，分期 2 期，二次转会分成 12%”。');
      return { reply: lines.join('\n\n') };
    }
    const why = validate(w, p, c, current, o.id);
    const over = o.cap != null && current.fee + current.bonus + current.signOn > o.cap;
    const verdict = playerScore(w, p, { ...o, terms: current });
    if (over || why || !verdict.ok) {
      lines.push(over ? '该条件超出买方批准的估值范围。' : why || `球员目前的顾虑：${verdict.reasons.join('、')}。`);
      return { reply: lines.join('\n\n') };
    }
    lines.push('请核对以上条款。确认后会生成新版本，并使旧报价失效。');
    return { reply: lines.join('\n\n'), proposal: { deal: o.id, version: o.version, terms: current } };
  }
  function confirmReply(w, proposal) {
    const o = w.livingWorld?.offers[proposal.deal];
    if (!o || !open(o) || o.version !== proposal.version || o.expires < stamp(w) || o.buyer !== w.userClub && o.seller !== w.userClub) return { ok: false, why: '该报价已修改或失效' };
    const direct=!!o.directReply;const result=quote(w,w.players[o.pid],w.clubs[o.buyer],proposal.terms,o.cap,o.version);
    if(result.ok&&direct&&o.buyer===w.userClub)result.response=directPlayerResponse(w,result.deal);
    return result;
  }

  function weekly(w) {
    const world = init(w);
    if (!world || world.lastWeek === stamp(w)) return;
    world.lastWeek = stamp(w);
    payLiabilities(w);
    for (const m of w.inbox) if (m.staffDeal && !m.done && m.expires <= stamp(w)) {
      const result = resolveStaff(w, m, false);
      if (!result.ok) m.done = true;
    }
    const pool = Object.values(w.players).filter(p => !p.retired && (!p.youth || p.age >= 16));
    for (const [id, d] of Object.entries(world.clubs)) {
      const c = w.clubs[id];
      if (!c || c.id === w.userClub) continue;
      d.needs = assess(w, c);
      if (!d.plan || w.week === 0 || (stamp(w) + NX.hashStr(id) % 4) % 4 === 0 || d.needs[0]?.urgent && d.plan.window !== d.needs[0].pos) meeting(w, c, d, !!d.needs[0]?.urgent);
      c.marketGoal = d.plan.season;
      c.marketNeed = d.needs[0]?.fam || null;
      const needs = d.needs.filter(n => n.score >= 4).slice(0, 2);
      for (const need of needs) observe(w, c, d, need, pool);
      for (const t of Object.values(d.targets)) if (t.observed < stamp(w) - 16 || w.players[t.pid]?.club !== t.owner) delete d.targets[t.pid];
      if (Object.values(world.offers).filter(o => open(o) && o.buyer === id).length < 3) {
        for (const need of needs) {
          const current = Object.values(world.offers).find(o => open(o) && o.buyer === id && M.FAMILY[w.players[o.pid]?.pos] === need.fam);
          const targets = current ? [d.targets[current.pid]] : Object.values(d.targets).filter(t => t.pos === need.pos && t.phase >= 3)
            .sort((a, b) => b.priority - a.priority).slice(0, 4);
          targets.some(t => t && tryOffer(w, c, d, t, need));
        }
      }
      maintainClub(w, c, d);
    }
    clearMarket(w);
  }

  function payLiabilities(w) {
    const world = w.livingWorld;
    for (const item of world.liabilities.slice()) {
      if (item.at > stamp(w)) continue;
      const buyer = w.clubs[item.from], seller = w.clubs[item.to];
      const p = w.players[item.pid];
      if (!buyer || !seller) continue;
      const owner = p?.loan?.from || p?.club;
      if (item.apps && owner === buyer.id && (p?.loan || (p.career?.apps || 0) < item.apps) && item.until > stamp(w)) continue;
      world.liabilities.splice(world.liabilities.indexOf(item), 1);
      if (item.apps && (owner !== buyer.id || p?.loan || (p.career?.apps || 0) < item.apps)) continue;
      if (buyer.money < item.amount) {
        buyer.debt += item.amount - buyer.money;
        buyer.money = item.amount;
      }
      buyer.money -= item.amount;
      const previous = item.sellOn && item.sellOn.club !== buyer.id && w.clubs[item.sellOn.club];
      const cut = previous ? Math.round(item.amount * item.sellOn.pct) : 0;
      if (cut) {
        previous.money += cut;
        NX.Club.book(previous, 'income', 'sellOn', cut);
      }
      seller.money += item.amount - cut;
      NX.Club.book(buyer, 'expense', 'transfers', item.amount, item.deal);
      NX.Club.book(seller, 'income', 'transfers', item.amount - cut, item.deal);
      event(w, 'payment', { deal: item.deal, amount: item.amount, buyer: buyer.id, seller: seller.id });
    }
  }
  function defer(w, p, buyer, seller, t, deal) {
    if (!seller) return t.fee;
    const upfront = Math.round(t.fee * t.upfront);
    let remaining = t.fee - upfront;
    const length = NX.Classic.seasonWeeks(w);
    for (let i = 1; i <= t.installments && remaining > 0; i++) {
      const amount = Math.round(remaining / (t.installments - i + 1));
      remaining -= amount;
      w.livingWorld.liabilities.push({ deal, pid: p.id, from: buyer.id, to: seller.id, amount, at: stamp(w) + i * length, sellOn: p.sellOn });
    }
    if (t.bonus) w.livingWorld.liabilities.push({ deal, pid: p.id, from: buyer.id, to: seller.id, amount: t.bonus, at: stamp(w) + 1,
      apps: (p.career?.apps || 0) + 12, until: stamp(w) + 2 * length });
    return upfront;
  }

  function maintainClub(w, c, d) {
    const now = stamp(w), room = reserve(w, c.id);
    const balance = c.money - room.cash;
    const payroll = roster(w, c).reduce((sum, p) => sum + p.wage, 0);
    if (balance < payroll * 3 && c.squad.length > 20) {
      const surplus = roster(w, c).filter(p => !p.loan && (p.pos !== 'GK' || roster(w, c).filter(q => q.pos === 'GK').length > 2) && NX.Market.squadRank(w, c, p) >= 2)
        .sort((a, b) => b.wage - a.wage)[0];
      if (surplus && !surplus.listed) {
        surplus.listed = true;
        surplus.mkt = { kind: 'castoff', since: w.year * 100 + w.week, until: w.year * 100 + w.week + 6 };
        event(w, 'listed', { club: c.id, pid: surplus.id });
      }
    }
    for (const project of d.projects) {
      if (project.done || project.at > now) continue;
      project.done = true;
      c.facilities[project.key] = Math.min(5, c.facilities[project.key] + 1);
      if (project.key === 'stadium') c.capacity += 6000;
      event(w, 'facility', { club: c.id, key: project.key, level: c.facilities[project.key] });
    }
    if (w.week % 4 === NX.hashStr(c.id) % 4 && !d.projects.some(p => !p.done) && !d.needs[0]?.urgent) {
      const preference = d.strategy.youth >= 1 ? ['youth', 'training', 'medical', 'commercial'] : ['training', 'medical', 'commercial', 'youth'];
      const key = preference.find(k => c.facilities[k] < 5);
      const cost = key && NX.Club.facilityCost(c, key);
      if (cost && balance > cost * 4 + payroll * 5) {
      const contribution = NX.Boss.restricted(w, c, key, cost);
      c.money -= cost - contribution;
      NX.Club.book(c, 'expense', 'facility', cost - contribution);
        d.projects = d.projects.filter(p => !p.done).concat({ key, cost, at: now + 4 });
      }
      staffMarket(w, c);
    }
    const youth = w.players[d.needs[0]?.youth];
    if (youth && c.squad.length < 29 && eligible(c, youth) && (d.strategy.youth > 1 || d.needs[0].urgent)) {
      NX.Youth.promote(w, c, youth.id);
      event(w, 'promotion', { club: c.id, pid: youth.id });
      d.needs = assess(w, c);
    }
    if (w.week === 14 || w.week === 22) {
      for (const p of roster(w, c).filter(p => p.contractEnd === w.year && p.age < 34 && !p.loan && p.ovr >= (c.level || c.reputation) - 3)) {
        const wage = Math.ceil(Math.max(p.wage, NX.Market.demandWage(w, p, c)) * 1.12);
        if (!w.livingWorld.precontracts[p.id] && wage - p.wage <= Math.max(0, NX.Market.wageRoom(w, c) - room.wage)) NX.Market.renew(w, c, p, { wage, years: 2 });
      }
      if (w.week >= 14) pursueFree(w, c, d);
    }
  }
  function pursueFree(w, c, d) {
    const pc = w.livingWorld.precontracts;
    if (Object.values(pc).some(x => x.buyer === c.id)) return;
    const target = Object.values(d.targets).filter(t => t.phase >= 2 && t.priority >= 0).sort((a, b) => b.priority - a.priority)
      .find(t => { const p = w.players[t.pid]; return p && p.age >= 18 && p.club && p.club !== c.id && p.club !== w.userClub && !p.loan && p.contractEnd === w.year && !p.renewAgreed && eligible(c, p); });
    if (!target) return;
    const p = w.players[target.pid], prev = pc[p.id], room = reserve(w, c.id);
    const terms = { fee: 0, wage: Math.round(target.wage * 1.27), signOn: Math.round(target.value * 0.08), years: 3, playtime: 'key' };
    if (terms.signOn > Math.max(0, (c.money - room.cash) * 0.17) || terms.wage > NX.Market.wageRoom(w, c) - room.wage) return;
    const pv = NX.Market.playerVerdict(w, p, c, terms);
    if (!pv.ok || prev && prev.score >= pv.score) return;
    pc[p.id] = { pid: p.id, old: p.club, buyer: c.id, year: w.year + 1, terms, score: pv.score };
    event(w, 'precontract', { pid: p.id, buyer: c.id, seller: p.club });
  }
  function registerPrecontracts(w) {
    const world = w.livingWorld;
    if (!world) return;
    for (const pc of Object.values(world.precontracts)) {
      if (pc.year > w.year) continue;
      delete world.precontracts[pc.pid];
      const p = w.players[pc.pid], buyer = w.clubs[pc.buyer];
      if (!p || p.retired || p.club || !buyer || !eligible(buyer, p)) continue;
      const result = NX.Market.transfer(w, p, buyer, pc.terms, { txid: `pre:${pc.pid}:${pc.year}` });
      if (result.ok) event(w, 'precontract-signed', { pid: pc.pid, buyer: pc.buyer, seller: pc.old });
    }
  }
  function hire(w, c, s, wage) {
    const old = NX.Club.staffOf(w, c, s.role);
    const former = w.clubs[s.club];
    if (former?.staff[s.role] === s.id) delete former.staff[s.role];
    if (old && old.id !== s.id) { old.club = null; if (!w.staffFree.includes(old.id)) w.staffFree.push(old.id); }
    w.staffFree = w.staffFree.filter(id => id !== s.id);
    s.club = c.id;
    s.wage = wage;
    s.contractEnd = w.year + 3;
    staffProfile(w, s);
    s.resume.push({ year: w.year, club: c.id, role: s.role });
    c.staff[s.role] = s.id;
    event(w, 'hire', { club: c.id, from: former?.id || null, sid: s.id, role: s.role });
    if (former) NX.News.add(w, 'staff', `${s.name} 加入 ${c.name}`, `由 ${former.name} 转任 ${NX.Club.ROLE[s.role].cn}。`, { club: c.id });
    return { ok: true };
  }
  function staffMarket(w, c) {
    if(c.eliteKey==='hogwarts'&&c.hogwartsPhase==='dormant')return;
    const roles = coreRoles.filter(role => !['chair', 'ceo'].includes(role));
    const role = roles.find(r => !NX.Club.staffOf(w, c, r)) || roles[(stamp(w) + NX.hashStr(c.id)) % roles.length];
    const old = NX.Club.staffOf(w, c, role);
    if(old?.elitePersonKey==='troy'&&old.loyalty>=95){if(old.contractEnd<=w.year)old.contractEnd=w.year+5;return;}
    if (old && old.contractEnd <= w.year) old.contractEnd = w.year + (old.loyalty >= 55 ? 3 : 1);
    const standings = role === 'head' ? NX.Season.table(w, c.league) : [];
    const row = standings.find(r => r.id === c.id);
    const coachPressure = row?.p >= 8 && row.form.filter(x => x === 'L').length >= 4;
    const candidates = Object.values(w.staff).filter(s => !s.retired && s.role === role && s.club !== c.id
      && (!old || s.rating >= old.rating + (coachPressure ? 2 : 10))
      && (!s.club || s.ambition >= 58 && c.reputation - (w.clubs[s.club]?.reputation || 0) + (s.ambition - s.loyalty) / 4 >= 10))
      .sort((a, b) => b.rating - a.rating);
    const s = candidates[0];
    if (!s) { if (!old) newStaff(w, c, role); return; }
    const wage = Math.round(s.wage * (s.club ? 1.36 : 1.04));
    const compensation = s.club ? s.wage * Math.max(2, Math.min(20, (s.contractEnd - w.year) * 8)) : 0;
    if (wage > Math.max(800, c.reputation * c.reputation * 1.65) || c.money - reserve(w, c.id).cash < wage * 14 + compensation) return;
    if (s.club === w.userClub) {
      if (w.inbox.some(m => m.staffDeal && m.sid === s.id && !m.done)) return;
      w.inbox.unshift({ id: 'lwstaff' + ++w.livingWorld.seq, staffDeal: true, type: 'poach', sid: s.id, club: c.id,
        wage, compensation, expires: stamp(w) + 2, y: w.year, wk: w.week, title: `${c.name} 邀请 ${s.name} 跳槽`, body: `对方提供周薪 ${money(wage)}。同意放人可收取补偿 ${money(compensation)}，或加薪挽留。` });
      return;
    }
    payStaff(w, c, s, compensation);
    hire(w, c, s, wage);
  }
  function payStaff(w, buyer, s, amount) {
    const seller = w.clubs[s.club];
    if (!seller || !amount) return;
    buyer.money -= amount;
    seller.money += amount;
    NX.Club.book(buyer, 'expense', 'staff', amount);
    NX.Club.book(seller, 'income', 'staff', amount);
  }
  function resolveStaff(w, m, retain) {
    const c = w.clubs[m.club], s = w.staff[m.sid], uc = w.clubs[w.userClub];
    if (!s || !c || s.club !== uc.id || c.money - reserve(w, c.id).cash < m.compensation + m.wage * 10) return { ok: false, why: '员工邀约已失效' };
    if (retain) {
      if (uc.money - reserve(w, uc.id).cash < m.wage * 4) return { ok: false, why: '工资预算不足' };
      s.wage = Math.max(s.wage, m.wage);
      s.loyalty = clamp(s.loyalty + 8, 1, 99);
    } else {
      payStaff(w, c, s, m.compensation);
      hire(w, c, s, m.wage);
    }
    m.done = true;
    return { ok: true };
  }
  function recordMatch(w, S) {
    if (!w.livingWorld) return;
    for (const T of S.teams) {
      const c = w.clubs[T.id];
      if (!c) continue;
      const history = c.matchScouting ||= [];
      const start=T.openingPlan||T.tactics;
      history.push({ opening:{press:start.press,line:start.line,defWidth:start.defWidth,passing:start.passing},formation:T.originalShape||T.formation,press:start.press,passing:start.passing, tendency: { ...T.tendency }, score: T.score, conceded: S.teams[1 - T.idx]?.score || 0 });
      if (history.length > 10) history.shift();
    }
  }
  function prepareMatch(w, c, opp, spec) {
    if (c.id === w.userClub || !w.livingWorld?.clubs[c.id]) return spec;
    const coach = sr(w, c, 'head'), analyst = sr(w, c, 'analyst'), technical = sr(w, c, 'technical');
    const history = (opp.matchScouting || []).slice(-(2 + Math.floor(analyst / 20)));
    const learned=NX.Dynasty?.record(w,c), tactics = {...spec.tactics,...(learned?.matches>=5?NX.Dynasty.report(w,c,opp).tactics:{})};
    const average = field => history.reduce((n, h) => n + (h.tendency[field] || 0), 0);
    const press = history.reduce((n, h) => n + h.press, 0) / (history.length || 1);
    const left = average('left'), right = average('right');
    if (history.length >= 2 && coach + analyst >= 100) {
      if (press >= 4) { tactics.passing = 'long'; tactics.counter = true; tactics.press = Math.min(tactics.press, 3); }
      if (left + right >= 12 && Math.max(left, right) > (left + right) * 0.62) {
        tactics.coverFlank = left > right ? 'right' : 'left';
        tactics.defWidth = Math.max(tactics.defWidth, 4);
      }
      if (average('through') > average('long') * 1.25 && average('through') > 10) tactics.line = Math.min(tactics.line, 3);
    }
    const oppStyle = history.filter(h => h.formation === '4-2-3-1').length;
    if (history.length >= 3 && technical >= 62 && oppStyle >= history.length * 0.66 && !tactics.counter) tactics.marking = 'man';
    if (history.length >= 3 && coach >= 69 && history.reduce((sum, h) => sum + (h.conceded || 0), 0) / history.length >= 2) tactics.tempo = Math.max(tactics.tempo, 4);
    const plan=NX.Dynasty.prepare(w,c,opp,spec,tactics);
    return { ...spec,...plan,coach,mgr:{} };
  }

  function intel(w, p) {
    const reports = [];
    for (const o of liveFor(w, p.id)) {
      if (o.buyer === w.userClub || o.seller === w.userClub) continue;
      const source = w.news.find(n => n.type === 'rumor' && n.club === o.buyer && n.player === p.id);
      if (source) reports.push({ club: w.clubs[o.buyer].name, source: source.outlet, date: `${source.y}·W${source.wk}`, state: '已确认正式报价' });
    }
    return reports;
  }

  NX.LivingWorld = { init, weekly, stamp, liveFor, reserve, validate, playerBid, recoverPlayerBids, finishPlayerBid, resolveInbox, resolveStaff, termsText, settle, defer, eligible, phases, registerPrecontracts, recordMatch, prepareMatch, parseRevision, previewReply, confirmReply, intel };
})(globalThis.NX = globalThis.NX || {});


