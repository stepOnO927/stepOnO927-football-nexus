// 全球人才市场：可接触人才池的供给结构、原创球星（专属技能/履历/动机）、市场状态（弃将/清仓/求转会/租借/经纪人推荐/青训/传奇谢幕）、
// 每周动态市场事件、球探推荐与紧急引援。所有市场变化都来自世界状态（球队阵容、财政、士气、合同、年龄），不重复生成已存在的真实球员。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const M = NX.M;
  // 标准难度下“可接触人才池”的目标结构（%）
  const BANDS = [
    { id: '98-99', lo: 98, hi: 99, pct: 1 }, { id: '95-97', lo: 95, hi: 97, pct: 3 }, { id: '90-94', lo: 90, hi: 94, pct: 8 },
    { id: '80-89', lo: 80, hi: 89, pct: 28 }, { id: '65-79', lo: 65, hi: 79, pct: 40 }, { id: '40-64', lo: 40, hi: 64, pct: 20 },
  ];
  const POOL_TARGET = 640;
  const FAM_SHARE = { G: 0.11, D: 0.31, M: 0.32, A: 0.26 };
  const FAM_POS = { G: ['GK'], D: ['CB', 'CB', 'LB', 'RB'], M: ['CDM', 'CM', 'CM', 'CAM', 'LM', 'RM'], A: ['ST', 'ST', 'CF', 'LW', 'RW'] };
  const KIND = {
    free: '自由球员', castoff: '豪门弃将', distress: '财政清仓', request: '主动求转会', loan: '可租借', agent: '经纪人推荐',
    youth: '青训天才', legend: '传奇谢幕', listed: '挂牌出售', window: '窗口特价',
  };
  const MOTIVE = {
    minutes: '希望获得稳定首发', core: '希望成为球队核心', project: '喜欢俱乐部发展计划', endCareer: '接近职业生涯末期',
    coach: '与主教练关系良好', money: '看重薪水与奖金', city: '喜欢所在城市', promotion: '希望帮助球队升级', challenge: '追求新的职业挑战',
  };
  const wk = w => w.year * 100 + w.week;
  const rpick = (rng, arr) => (arr.length ? arr[rng.int(0, arr.length - 1)] : null);
  const bandOf = ovr => BANDS.find(b => ovr >= b.lo && ovr <= b.hi);
  const starterSlots = fam => ({ G: 1, D: 4, M: 4, A: 2 })[fam];
  function rankIn(w, c, p) { const fam = M.FAMILY[p.pos]; return c.squad.map(id => w.players[id]).filter(x => x && x.id !== p.id && M.FAMILY[x.pos] === fam && x.ovr > p.ovr).length; }
  const tierOf = (w, c) => NX.Club.tierOf(w, c);

  // ---------- 可接触人才池 ----------
  function active(w, p) { return p.mkt && (!p.mkt.until || p.mkt.until >= wk(w)); }
  function inPool(w, p) {
    if (!p || p.retired || p.youth || p.club === w.userClub) return false;
    if (!p.club) return true;
    return !!(p.listed || active(w, p));
  }
  function pool(w) { return Object.values(w.players).filter(p => inPool(w, p)); }
  function distribution(w, arr) {
    arr = arr || pool(w);
    const out = { total: arr.length, bands: {}, fam: {} };
    for (const b of BANDS) out.bands[b.id] = 0;
    for (const p of arr) { const b = bandOf(p.ovr); if (b) out.bands[b.id]++; if (p.ovr >= 80) { const f = M.FAMILY[p.pos]; out.fam[f] = (out.fam[f] || 0) + 1; } }
    return out;
  }

  // ---------- 原创球星：专属技能、履历、动机 ----------
  const SYL1 = ['星', '雷', '霜', '焰', '影', '极', '曜', '潮', '铁', '风', '虹', '晶', '岚', '刃', '光', '弧', '脉', '磁'];
  const SYL2 = ['之刃', '回响', '领域', '轨迹', '律动', '壁垒', '引擎', '心核', '视界', '奔流', '穿刺', '统御', '共振', '漩涡', '审判', '号角'];
  const TRIGS = { G: ['always', 'defending', 'late', 'tight'], D: ['defending', 'always', 'late', 'defThird'], M: ['attacking', 'passChain', 'always', 'pressed', 'counter'], A: ['inBox', 'oneOnOne', 'counter', 'wing', 'attacking', 'longRange'] };
  function makeSignature(w, rng, p) {
    if (!NX.Skills.regSig) return null;
    const fam = M.FAMILY[p.pos];
    const keys = (NX.Skills.SIG_KEYS[fam] || []).slice();
    if (!keys.length) return null;
    const n = p.ovr >= 93 ? 3 : 2;
    const eff = {};
    for (let i = 0; i < n && keys.length; i++) { const k = keys.splice(rng.int(0, keys.length - 1), 1)[0]; eff[k] = Math.round((i === 0 ? 10 : 6) + (p.ovr - 85) * 0.6 + rng.int(0, 3)); }
    const spec = { name: rng.pick(SYL1) + rng.pick(SYL1) + rng.pick(SYL2), cat: rng.chance(0.3) ? 'conditional' : 'passive', trigger: rng.pick(TRIGS[fam]), eff, roles: fam, owner: p.id, flavor: `${p.name} 的专属技能` };
    if (spec.trigger === 'always') spec.cat = 'passive';
    const id = 'sig_' + p.id;
    w.signatures = w.signatures || {}; if(NX.ArchiveMarket?.ordinary(w,p))for(const k in eff)eff[k]=Math.max(1,Math.round(eff[k]*.7));
    w.signatures[id] = spec;
    NX.Skills.regSig(id, spec);
    p.skills = p.skills.filter(s => !(NX.Skills.get(s) || {}).trait);
    if (!p.skills.includes(id)) p.skills.unshift(id);
    return id;
  }
  function rehydrate(w) { for (const [id, spec] of Object.entries(w.signatures || {})) NX.Skills.regSig(id, spec); }
  function fakeCareer(w, rng, p) {
    const clubs = Object.values(w.clubs); const n = clamp(Math.floor((p.age - 17) / 3), 1, 5);
    let y = w.year - (p.age - 18);
    for (let i = 0; i < n; i++) { const c = rng.pick(clubs); const span = rng.int(1, 3); p.history.push({ year: y, club: c.name, note: i === 0 ? '职业生涯起点' : `转会加盟（${span} 个赛季）`, apps: rng.int(15, 40) * span, goals: M.FAMILY[p.pos] === 'A' ? rng.int(4, 18) * span : rng.int(0, 5) * span }); y += span; }
    p.career = p.career || { apps: 0, goals: 0, assists: 0 };
    p.career.apps += p.history.reduce((a, h) => a + (h.apps || 0), 0); p.career.goals += p.history.reduce((a, h) => a + (h.goals || 0), 0);
  }
  function pickMotives(rng, p) {
    const m = [];
    if (p.age >= 32) m.push('endCareer');
    const pool = ['minutes', 'core', 'project', 'coach', 'money', 'city', 'promotion', 'challenge'];
    while (m.length < 2) { const k = rng.pick(pool); if (!m.includes(k)) m.push(k); }
    return m;
  }
  // 生成一名原创球员并放入市场
  function spawn(w, rng, o) {
    const p = NX.World.genPlayer(w, rng, { pos: o.pos, ovr: o.ovr, age: o.age, wonderChance: 0 });
    if(o.pot)p.pot=Math.max(p.ovr,Math.min(o.pot,NX.ArchiveMarket?.ordinary(w,p)?NX.ArchiveMarket.potential(w,p):99));
    p.value = M.value(p); p.wage = M.wageFor(p);
    p.motives = pickMotives(rng, p);
    if (p.ovr >= 80 && !p.skills.some(s => { const d = NX.Skills.get(s); return d && !d.trait; })) NX.Skills.ensureSkills(p, rng);
    if (p.ovr >= 85) makeSignature(w, rng, p);
    fakeCareer(w, rng, p);
    p.origin = 'market';
    place(w, rng, p, o.kind);
    return p;
  }
  function place(w, rng, p, kind) {
    const until = wk(w) + 12;
    if (kind === 'free' || kind === 'legend' || kind === 'agent') {
      p.club = null; p.contractEnd = null; if (!w.freeAgents.includes(p.id)) w.freeAgents.push(p.id);
      if (kind !== 'free') p.mkt = { kind, since: wk(w), until };
      return;
    }
    // 放入一家 AI 俱乐部，以挂牌/租借形式出现
    const clubs = Object.values(w.clubs).filter(c => c.id !== w.userClub && c.squad.length < 32);
    let c;
    if (kind === 'castoff' || kind === 'loan') c = rng.pick(clubs.filter(x => x.reputation >= 70)) || rng.pick(clubs);
    else if (kind === 'distress') c = rng.pick(clubs.filter(x => x.money < 20e6)) || rng.pick(clubs);
    else c = rng.pick(clubs);
    if (!c) { p.club = null; p.contractEnd = null; if (!w.freeAgents.includes(p.id)) w.freeAgents.push(p.id); p.mkt = { kind: 'free', since: wk(w), until }; return; }
    p.club = c.id; c.squad.push(p.id); p.joined = w.year - rng.int(1, 3); p.contractEnd = w.year + rng.int(1, 3);
    p.history.push({ year: p.joined, club: c.name, note: '加盟' });
    p.listed = kind !== 'loan';
    p.mkt = { kind, since: wk(w), until, share: kind === 'loan' ? rng.pick([0.3, 0.4, 0.5, 0.6]) : undefined };
  }
  function kindFor(rng, band, age) {
    if (band.lo >= 95) return age >= 33 ? rng.pick(['legend', 'free', 'castoff']) : rng.weighted(['castoff', 'loan', 'agent', 'request', 'distress'], k => ({ castoff: 4, loan: 2, agent: 2, request: 2, distress: 1 })[k]);
    if (band.lo >= 90) return age >= 33 ? rng.pick(['legend', 'free', 'distress']) : rng.weighted(['castoff', 'loan', 'distress', 'request', 'free', 'agent'], k => ({ castoff: 3, loan: 2, distress: 2, request: 2, free: 1, agent: 1 })[k]);
    if (band.lo >= 80) return rng.weighted(['free', 'castoff', 'loan', 'distress', 'request', 'youth', 'agent'], k => ({ free: 3, castoff: 2, loan: 2, distress: 2, request: 1, youth: 1, agent: 1 })[k]);
    return rng.weighted(['free', 'listed', 'loan'], k => ({ free: 5, listed: 3, loan: 1 })[k]);
  }
  function ageFor(rng, band, kind) {
    if (kind === 'legend') return rng.int(33, 37);
    if (kind === 'youth') return rng.int(17, 20);
    const R = band.lo >= 95 ? [[21, 24, 2], [25, 31, 5], [32, 37, 3]] : band.lo >= 90 ? [[20, 24, 2], [25, 31, 5], [32, 36, 3]] : band.lo >= 80 ? [[18, 22, 3], [23, 30, 5], [31, 35, 2]] : [[18, 33, 1]];
    const r = rng.weighted(R, x => x[2]); return rng.int(r[0], r[1]);
  }
  // 补足各评分段与各位置的供给（max：本次最多新增人数）
  function ensureSupply(w, rng, opts = {}) {
    const max = opts.max == null ? 999 : opts.max;
    const arr = pool(w);
    const have = {}; const haveFam = {};
    for (const b of BANDS) { have[b.id] = 0; haveFam[b.id] = { G: 0, D: 0, M: 0, A: 0 }; }
    for (const p of arr) { const b = bandOf(p.ovr); if (!b) continue; have[b.id]++; haveFam[b.id][M.FAMILY[p.pos]]++; }
    const k = (NX.Diff ? clamp(1.25 - NX.Diff.get(w).transfer * 0.25, 0.9, 1.2) : 1); // 难度越低供给越充足
    let made = 0; const log = [];
    const leaders=w.leagues?.filter(l=>l.tier===0).flatMap(l=>l.clubs)||[];
    const elitePressure=(w.history?.seasons?.length||0)>0&&leaders.length>0&&NX.U.avg(leaders.map(id=>NX.Club.strength(w,w.clubs[id])))>87;
    for (const b of BANDS) {
      if (b.lo < 65 || ((w.classic||w.settings?.classic)&&w.settings?.mode!=='sandbox'&&b.lo>=90)) continue; // 40–64 分段的自由球员本来就过剩
      const classicBalance=(w.classic||w.settings?.classic)&&w.settings?.mode!=='sandbox';
      const target = Math.round(POOL_TARGET * b.pct / 100 * k * (elitePressure?(b.lo>=95?.55:b.lo>=90?.75:1):1)*(classicBalance?(b.lo>=90?.22:b.lo>=80?.7:1):1));
      let need = target - have[b.id];
      while (need > 0 && made < max) {
        // 优先补最缺的位置族群
        const fam = Object.keys(FAM_SHARE).sort((x, y) => haveFam[b.id][x] / (FAM_SHARE[x] * target + 0.01) - haveFam[b.id][y] / (FAM_SHARE[y] * target + 0.01))[0];
        const pos = rng.pick(FAM_POS[fam]);
        const kind0 = kindFor(rng, b, 28);
        const age = ageFor(rng, b, kind0);
        let kind = age >= 33 && b.lo >= 85 && kind0 !== 'legend' && rng.chance(0.5) ? 'legend' : (kind0 === 'youth' && age > 21 ? 'free' : kind0);
        if (kind === 'free' && b.lo >= 90 && age < 30) kind = rng.pick(['castoff', 'loan', 'request']); // 年轻世界级球员不会长期无合同
        const ovr = rng.int(b.lo, b.hi);
        const pot = age <= 21 ? rng.int(Math.max(ovr, 92), 99) : undefined;
        const p = spawn(w, rng, { pos, ovr, age, kind, pot });
        haveFam[b.id][fam]++; have[b.id]++; need--; made++;
        if (log.length < 30) log.push(p.id);
      }
    }
    // 自由市场里低水平老球员过剩时，最弱者退出职业足坛（与赛季末容量控制同一机制）
    const lowFree = w.freeAgents.map(id => w.players[id]).filter(p => p && !p.real && p.ovr < 65 && p.origin !== 'national' && (p.age >= 24 || p.pot < 72) && !p.history.some(h => h.club === (w.clubs[w.userClub] || {}).name)).sort((a, b) => a.pot - b.pot || a.ovr - b.ovr);
    const lowTarget = Math.round(POOL_TARGET * 0.2);
    const lowNow = arr.filter(p => p.ovr < 65).length;
    let cut = Math.max(0, lowNow - lowTarget);
    for (const p of lowFree) { if (cut-- <= 0) break; p.retired = true; p.retiredYear = w.year; const i = w.freeAgents.indexOf(p.id); if (i >= 0) w.freeAgents.splice(i, 1); }
    return { made, ids: log };
  }

  // ---------- 从世界状态产生市场状态 ----------
  function setStatus(w, p, kind, weeks, extra) { p.mkt = Object.assign({ kind, since: wk(w), until: wk(w) + (weeks || 10) }, extra || {}); if (kind !== 'loan' && p.club) p.listed = true; }
  function statusRefresh(w, rng, opts = {}) {
    const events = [];
    const clubs = Object.values(w.clubs).filter(c => c.id !== w.userClub);
    // 过期状态
    for (const p of Object.values(w.players)) if (p.mkt && p.mkt.until && p.mkt.until < wk(w)) {
      // 弃将/租借状态到期仍无人问津：继续挂牌，或与俱乐部解约成为自由球员（不会重新回到主力阵容）
      if (p.club && p.club !== w.userClub && ['castoff', 'loan', 'window'].includes(p.mkt.kind)) { if (rng.chance(0.5)) { p.mkt.until = wk(w) + 10; continue; } NX.Market.releaseToFree(w, p, '解约'); p.mkt = null; continue; }
      if (p.club && p.mkt.kind !== 'listed') p.listed = false; p.mkt = null;
    }
    for (const c of clubs) {
      const squad = c.squad.map(id => w.players[id]).filter(Boolean);
      // 豪门弃将：高评分替补
      if (c.reputation >= 72) for (const p of squad) {
        if (p.mkt || p.untouchable || p.ovr < 78) continue;
        const r = rankIn(w, c, p);
        if (r >= starterSlots(M.FAMILY[p.pos]) + (opts.initial ? 0 : 1) && rng.chance(opts.initial ? 0.35 : 0.06)) { setStatus(w, p, rng.chance(0.4) ? 'loan' : 'castoff', 12, { share: rng.pick([0.3, 0.5]) }); events.push({ t: 'castoff', p, c }); }
      }
      // 求转会：士气低、出场少、野心大
      for (const p of squad) {
        if (p.mkt || p.untouchable || p.ovr < 70) continue;
        const benched = rankIn(w, c, p) >= starterSlots(M.FAMILY[p.pos]);
        if ((p.morale < 45 || (benched && p.ambition > 72)) && rng.chance(opts.initial ? 0.25 : 0.05)) { setStatus(w, p, 'request', 10); events.push({ t: 'request', p, c }); }
      }
      // 青训天才进入市场
      for (const id of c.youth) { const p = w.players[id]; if (p && !p.mkt && p.age >= 17 && p.pot >= 86 && rng.chance(opts.initial ? 0.15 : 0.01)) { p.mkt = { kind: 'youth', since: wk(w), until: wk(w) + 10 }; p.youthForSale = true; events.push({ t: 'youth', p, c }); } }
      // 财政困难：公开出售三名主力（每赛季一次）
      if ((c.money < 0 || c.debt > 15e6) && c.distressYear !== w.year) {
        c.distressYear = w.year;
        const top = squad.filter(p => !p.untouchable).sort((a, b) => b.ovr - a.ovr).slice(0, 3);
        top.forEach(p => setStatus(w, p, 'distress', 10));
        if (top.length) events.push({ t: 'distress', c, ps: top });
      }
    }
    return events;
  }
  // 真正的非卖品：豪门的头号核心（少数）
  function markUntouchables(w) {
    for (const c of Object.values(w.clubs)) {
      if (c.id === w.userClub || c.reputation < 85) continue;
      const best = c.squad.map(id => w.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr)[0];
      if (best && best.ovr >= 88 && !best.mkt) best.untouchable = true;
    }
  }

  // ---------- 买家视角：有效供给 ----------
  function viable(w, p, buyer, offerExtra) {
    buyer = buyer || w.clubs[w.userClub];
    if (p.club === buyer.id || p.retired) return { ok: false, why: '本队球员' };
    if (p.untouchable) return { ok: false, why: '对方将其列为非卖品' };
    const loanOnly = p.mkt && p.mkt.kind === 'loan';
    const signOn = NX.Market.signOnNeed(w, p);
    const fee = p.club ? (loanOnly ? NX.Market.loanFee(w, p) : NX.Market.askingPrice(w, p, buyer)) : signOn;
    if (fee > buyer.money) return { ok: false, why: p.club ? '资金不足' : `资金不足（签约奖金约 ${NX.U.money(signOn)}）`, fee };
    const need = NX.Market.demandWage(w, p, buyer);
    const room = NX.Market.wageRoom(w, buyer);
    if ((loanOnly ? need * (1 - ((p.mkt && p.mkt.share) || 0)) : need) > room) return { ok: false, why: `工资超出承受能力（需 ${NX.U.money(need)}/周，可承受约 ${NX.U.money(room)}）`, fee, wage: need };
    const pv = NX.Market.playerVerdict(w, p, buyer, Object.assign({ fee: p.club ? fee : 0, signOn, wage: need, years: 3, playtime: 'key' }, offerExtra || {}));
    return { ok: pv.ok, why: pv.ok ? '' : pv.reasons[0], fee, signOn, wage: need, score: pv.score, pulls: pv.pulls || [], loan: loanOnly };
  }
  function squadFit(w, c, p) {
    const fam = M.FAMILY[p.pos], n = starterSlots(fam);
    const same = c.squad.map(id => w.players[id]).filter(x => x && M.FAMILY[x.pos] === fam).map(x => x.ovr).sort((a, b) => b - a);
    const weakest = same[n - 1] != null ? same[n - 1] : 0;
    return Math.round(p.ovr - weakest);
  }
  function bondFit(w, c, p) {
    const mates = c.squad.map(id => w.players[id]).filter(Boolean);
    const clubsOf = q => new Set((q.history || []).map(h => h.club));
    const pc = clubsOf(p);
    let s = 0; for (const m of mates) { if (m.nat === p.nat) s += 1; if ([...clubsOf(m)].some(x => pc.has(x))) s += 2; }
    return Math.min(10, s);
  }
  // 阵容缺口（紧急引援 / 球探推荐依据）
  function gaps(w, c) {
    const out = [];
    for (const fam of ['G', 'D', 'M', 'A']) {
      const ps = c.squad.map(id => w.players[id]).filter(p => p && M.FAMILY[p.pos] === fam && !p.injury).sort((a, b) => b.ovr - a.ovr);
      const n = starterSlots(fam), str = NX.Club.strength(w, c);
      const missing = Math.max(0, n - ps.length);
      const weak = ps[n - 1] ? ps[n - 1].ovr : 0;
      if (missing > 0 || (fam === 'G' && ps.length < 2) || weak < str - 10) out.push({ fam, missing, weak, urgent: missing > 0 || (fam === 'G' && !ps.length) });
    }
    return out.sort((a, b) => (b.urgent - a.urgent) || (a.weak - b.weak));
  }
  const FAM_CN = { G: '门将', D: '后卫', M: '中场', A: '前锋' };
  // 紧急引援：每个缺口给出不同价格与水平的多个方案（来源：自由球员/租借/低级别联赛/青年球员/合同到期）
  function emergency(w, c) {
    c = c || w.clubs[w.userClub];
    const res = [];
    const myTier = tierOf(w, c);
    for (const g of gaps(w, c).slice(0, 3)) {
      const cands = [];
      for (const p of Object.values(w.players)) {
        if (p.retired || p.club === c.id || M.FAMILY[p.pos] !== g.fam) continue;
        if (p.youth && !p.youthForSale) continue;
        let src = null;
        if (!p.club) src = '自由球员';
        else if (p.mkt && p.mkt.kind === 'loan') src = '租借';
        else if ((p.contractEnd || 9999) <= w.year) src = '合同即将到期';
        else if (p.age <= 20 && p.pot >= 75) src = '青年球员';
        else if (tierOf(w, w.clubs[p.club]) > myTier) src = '低级别联赛';
        else if (p.listed || p.mkt) src = '挂牌';
        if (!src) continue;
        const v = viable(w, p, c); if (!v.ok) continue;
        cands.push({ p, src, fee: v.fee, wage: v.wage, loan: v.loan });
      }
      if (!cands.length) { res.push({ gap: g, label: FAM_CN[g.fam], options: [] }); continue; }
      cands.sort((a, b) => a.fee - b.fee || b.p.ovr - a.p.ovr);
      const cheapest = cands.slice().sort((a, b) => (a.fee + a.wage * 20) - (b.fee + b.wage * 20))[0];
      const best = cands.slice().sort((a, b) => b.p.ovr - a.p.ovr)[0];
      const mid = cands.slice().sort((a, b) => (b.p.ovr / Math.log10(a.fee + 1e5)) - (a.p.ovr / Math.log10(b.fee + 1e5)))[0];
      const seen = new Set(); const options = [];
      for (const [tag, o] of [['最便宜', cheapest], ['性价比', mid], ['最强', best]]) if (o && !seen.has(o.p.id)) { seen.add(o.p.id); options.push(Object.assign({ tag }, o)); }
      for (const o of cands.sort((a, b) => b.p.ovr - a.p.ovr)) { if (options.length >= 5) break; if (!seen.has(o.p.id)) { seen.add(o.p.id); options.push(Object.assign({ tag: o.src }, o)); } }
      res.push({ gap: g, label: FAM_CN[g.fam], options });
    }
    return res;
  }
  // 球探 / 体育总监推荐：按阵容缺口 + 预算 + 意愿
  function recommend(w, c, n = 6) {
    c = c || w.clubs[w.userClub];
    const g = gaps(w, c); const fams = g.length ? g.map(x => x.fam) : ['G', 'D', 'M', 'A'];
    const scout = NX.Club.staffImpact(w,c).scouting;
    const seedW = wk(w);
    const out = [];
    for (const p of pool(w)) {
      if (!fams.includes(M.FAMILY[p.pos])) continue;
      const fit = squadFit(w, c, p); if (fit < 1) continue;
      const v = viable(w, p, c); if (!v.ok) continue;
      // 球探能力越高越能发现性价比
      const valueScore = fit * 2 + (p.pot - p.ovr) * (p.age <= 22 ? 0.6 : 0) - v.fee / 4e6 + (NX.hashStr(p.id + seedW) % 7) * (1+(99-scout)/35);
      out.push({ p, v, fit, score: valueScore });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, n);
  }

  // ---------- 每周动态市场 ----------
  function inbox(w, m) { w.inbox.unshift(Object.assign({ id: 'mk' + wk(w) + '_' + ((w.market = w.market || {}).seq = (w.market.seq || 0) + 1), y: w.year, wk: w.week }, m)); if (w.inbox.length > 120) w.inbox.length = 120; }
  function weekly(w, rng) {
    w.market = w.market || {};
    const uc = w.clubs[w.userClub];
    const ev = statusRefresh(w, rng);
    // 每周小规模更新（世界状态驱动） + 每 4 周大型人才补充与推荐
    if (w.week % 4 === 0) {
      const r = ensureSupply(w, rng, { max: 30 });
      const recs = recommend(w, uc, 5+Math.round(NX.Boss.benefit(uc,'scout')*20));
      if(w.mode!=='national') NX.Boss.scout(w,uc,recs.map(x=>x.p.id));
      if (recs.length) inbox(w, { type: 'info', title: `球探周报：${recs.length} 名推荐人选`, body: recs.map(x => `${x.p.name}（${M.POS_CN[x.p.pos]} ${x.p.ovr}${x.p.age <= 21 ? `/潜力 ${x.p.pot}` : ''}，${x.v.fee ? NX.U.money(x.v.fee) : '自由身'}，适配 +${x.fit}）`).join('；'), pids: recs.map(x => x.p.id) });
      w.market.lastBig = wk(w); w.market.lastMade = r.made;
    }
    // 转会窗口开启首周：特别市场
    if (NX.Season.inWindow(w) && w.market.windowOpened !== w.year * 10 + (w.week < 10 ? 0 : 1)) {
      w.market.windowOpened = w.year * 10 + (w.week < 10 ? 0 : 1);
      const extra = rng.shuffle(Object.values(w.players).filter(p => p.club && p.club !== w.userClub && !p.mkt && !p.untouchable && p.ovr >= 75 && rankIn(w, w.clubs[p.club], p) >= starterSlots(M.FAMILY[p.pos]))).slice(0, 12);
      extra.forEach(p => setStatus(w, p, 'window', 5));
      NX.News.add(w, 'transfer', '转会窗口特别市场开启', `${extra.length} 名球员以窗口特价挂牌，窗口期内有效。`, {});
    }
    // 市场机会事件
    if (rng.chance(0.35)) opportunity(w, rng);
    for (const e of ev) {
      if (e.t === 'distress') { NX.News.add(w, 'finance', `${e.c.name} 财政困难，公开出售三名主力`, e.ps.map(p => `${p.name}（${p.ovr}）`).join('、') + ' 以折扣价挂牌。', { club: e.c.id }); inbox(w, { type: 'info', title: `清仓机会：${e.c.name} 出售三名主力`, body: e.ps.map(p => `${p.name} ${M.POS_CN[p.pos]} ${p.ovr}，要价约 ${NX.U.money(NX.Market.askingPrice(w, p, uc))}`).join('；'), pids: e.ps.map(p => p.id) }); }
    }
  }
  function opportunity(w, rng) {
    const uc = w.clubs[w.userClub];
    const pick = rng.weighted(['bigList', 'legendEnd', 'contactUser', 'loanShare', 'agentGem'], k => ({ bigList: 2, legendEnd: 2, contactUser: 2, loanShare: 2, agentGem: 3 })[k]);
    const others = Object.values(w.players).filter(p => p.club && p.club !== w.userClub && !p.retired && !p.youth && !p.untouchable);
    if (pick === 'bigList') {
      const p = others.filter(p => p.ovr >= 92 && w.clubs[p.club].reputation >= 75 && !p.mkt).sort((a, b) => b.ovr - a.ovr)[rng.int(0, 4)];
      if (!p) return;
      setStatus(w, p, 'castoff', 8);
      NX.News.add(w, 'transfer', `重磅：${w.clubs[p.club].name} 将 ${p.name} 挂牌出售`, `这名 ${p.ovr} 评分的 ${M.POS_CN[p.pos]} 不在新赛季计划内，要价约 ${NX.U.money(NX.Market.askingPrice(w, p, uc))}。`, { player: p.id });
      inbox(w, { type: 'info', title: `豪门挂牌：${p.name}（${p.ovr}）`, body: `${w.clubs[p.club].name} 接受报价。可在“豪门弃将”分类中查看。`, pids: [p.id] });
    } else if (pick === 'legendEnd') {
      const p = rpick(rng, Object.values(w.players).filter(p => !p.retired && !p.youth && p.club !== w.userClub && p.age >= 33 && p.ovr >= 85 && !p.untouchable && p.ambition <= 50 && !['ambitious', 'lone'].includes(p.personality))); // 只有野心不大、不骄傲的老将才会想去小球队养老
      if (!p) return;
      setStatus(w, p, 'legend', 12); p.motives = Array.from(new Set(['endCareer', 'promotion'].concat(p.motives || []))); p.prefersSmall = true;
      NX.News.add(w, 'transfer', `${p.name} 希望在低级别俱乐部结束职业生涯`, `${p.age} 岁的 ${p.name}（${p.ovr}）表示，愿意帮助一支有雄心的球队升级。`, { player: p.id });
      inbox(w, { type: 'info', title: `传奇谢幕：${p.name} 寻找最后一站`, body: `他更看重出场机会与球队目标，而不是俱乐部名气。`, pids: [p.id] });
    } else if (pick === 'contactUser') {
      const p = rpick(rng, others.filter(p => p.ovr >= 85 && rankIn(w, w.clubs[p.club], p) >= starterSlots(M.FAMILY[p.pos]) && !p.mkt));
      if (!p) return;
      setStatus(w, p, 'request', 8, { wantsUser: true }); p.motives = Array.from(new Set(['minutes'].concat(p.motives || [])));
      const fee = Math.round(NX.Market.askingPrice(w, p, uc) * 0.85 / 10000) * 10000;
      inbox(w, { type: 'offer', kind: 'buy', pid: p.id, club: p.club, fee, title: `${p.name} 的经纪人主动联系你`, body: `${p.name}（${M.POS_CN[p.pos]} ${p.ovr}）在 ${w.clubs[p.club].name} 得不到稳定出场，希望加盟你的球队。对方俱乐部可接受 ${NX.U.money(fee)}。` });
    } else if (pick === 'loanShare') {
      const p = rpick(rng, others.filter(p => p.ovr >= 82 && w.clubs[p.club].reputation >= 70 && rankIn(w, w.clubs[p.club], p) >= starterSlots(M.FAMILY[p.pos])));
      if (!p) return;
      const share = rng.pick([0.4, 0.5, 0.6]);
      setStatus(w, p, 'loan', 8, { share });
      inbox(w, { type: 'offer', kind: 'loan', pid: p.id, club: p.club, share, title: `${w.clubs[p.club].name} 提出租借方案：${p.name}`, body: `${p.name}（${p.ovr}）可租借至赛季结束，对方承担 ${Math.round(share * 100)}% 工资，租借费 ${NX.U.money(NX.Market.loanFee(w, p))}。` });
    } else {
      // 经纪人推荐被低估的原创天才（真实存在于世界中的球员；没有合适人选时生成一名新的原创球员）
      let p = rpick(rng, Object.values(w.players).filter(p => !p.real && !p.retired && !p.youth && p.club !== w.userClub && p.age <= 21 && p.pot >= 90 && !p.untouchable));
      if (!p) p = spawn(w, rng, { pos: rng.pick(M.POS), ovr: rng.int(74, 84), age: rng.int(18, 20), kind: 'agent', pot: rng.int(93, 99) });
      else setStatus(w, p, 'agent', 10);
      inbox(w, { type: 'info', title: `经纪人推荐：被低估的天才 ${p.name}`, body: `${p.age} 岁 ${M.POS_CN[p.pos]}，当前 ${p.ovr}，球探评估潜力很高。${p.club ? '所属 ' + w.clubs[p.club].name : '目前是自由身'}。`, pids: [p.id] });
    }
  }
  // 收件箱市场报价（接受 = 真正发起谈判/租借，仍需球员与俱乐部同意、资金足够）
  function resolveOffer(w, m, accept) {
    const uc = w.clubs[w.userClub]; const p = w.players[m.pid];
    m.done = true;
    if (!accept) return { ok: true };
    if (!p || p.retired || p.club === uc.id) return { ok: false, why: '机会已失效' };
    if (p.club !== m.club) return { ok: false, why: '球员已经离开原俱乐部' };
    const old = w.settings.transferLimit; w.settings.transferLimit = false; // 主动方案不受窗口限制（视为预先达成协议）
    try {
      if (m.kind === 'loan') return NX.Market.loanIn(w, uc, p, { share: m.share });
      const offer = { fee: m.fee, wage: NX.Market.demandWage(w, p, uc), years: 3, playtime: 'key' };
      const pv = NX.Market.playerVerdict(w, p, uc, offer);
      if (!pv.ok) return { ok: false, why: pv.reasons[0] };
      return NX.Market.transfer(w, p, uc, offer, { txid: m.id });
    } finally { w.settings.transferLimit = old; }
  }

  // 旧存档：把新增的真实年代版本融入世界（同一真实人物只出现一次；已存在的人物不重复创建）
  function integrateReal(w, rng) {
    w.realUsed = w.realUsed || {};
    const existing = new Set(Object.values(w.players).filter(p => p.real).map(p => p.person));
    let n = 0;
    for (const e of NX.REAL.players) {
      if (w.realUsed[e.person] || existing.has(e.person)) continue;
      w.realUsed[e.person] = e.key; existing.add(e.person);
      const p = NX.World.makeReal(w, rng, e);
      p.motives = pickMotives(rng, p);
      // 一半进入自由市场，一半加入 AI 俱乐部并挂牌（进入正常转会市场）
      if (rng.chance(0.5)) { p.club = null; p.contractEnd = null; w.freeAgents.push(p.id); }
      else {
        const c = rng.pick(Object.values(w.clubs).filter(x => x.id !== w.userClub && x.squad.length < 30));
        if (c) { p.club = c.id; c.squad.push(p.id); p.joined = w.year; p.contractEnd = w.year + rng.int(1, 3); p.history.push({ year: w.year, club: c.name, note: '加盟' }); setStatus(w, p, 'listed', 16); }
        else { p.club = null; w.freeAgents.push(p.id); }
      }
      n++;
    }
    return n;
  }
  // 新世界 / 旧存档：一次性融入
  function seed(w, rng) {
    rehydrate(w);
    // 已有原创高级球员：补专属技能与动机（不改属性、不改合同）
    for (const p of Object.values(w.players)) {
      if (p.retired || p.real) continue;
      if (p.ovr >= 85 && !p.skills.some(s => s.startsWith('sig_'))) makeSignature(w, rng, p);
      if (!p.motives && p.ovr >= 75) p.motives = pickMotives(rng, p);
    }
    markUntouchables(w);
    statusRefresh(w, rng, { initial: true });
    const r = ensureSupply(w, rng);
    w.market = Object.assign(w.market || {}, { v: 1, seeded: wk(w), seedMade: r.made });
    return r;
  }
  NX.Talent = { integrateReal, BANDS, POOL_TARGET, KIND, MOTIVE, FAM_CN, pool, inPool, distribution, ensureSupply, statusRefresh, markUntouchables, viable, squadFit, bondFit, gaps, emergency, recommend, weekly, opportunity, resolveOffer, seed, rehydrate, spawn, makeSignature, active };
})(globalThis.NX = globalThis.NX || {});

