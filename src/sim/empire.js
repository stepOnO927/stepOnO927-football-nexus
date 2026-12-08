// 玩家个人职业生涯 + 足球集团（俱乐部股份/收购/卫星俱乐部/青训网络/共享球探/分红/统一资产报告）
// 规则：俱乐部资产与个人资产分开计算——集团投资使用玩家个人财富，不使用俱乐部资金。
// 多俱乐部所有权：同一联赛中最多控股（>50%）一家俱乐部（简化的利益冲突规则，界面上标注）。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const wk = w => w.year * 100 + w.week;
  // ---------- 个人档案 ----------
  function initProfile(w, opt = {}) {
    if (w.profile && w.profile.v) {
      if (w.mode !== 'national' && !w.profile.ownerRole) {
        if (w.profile.name === '玩家经理') w.profile.name = '俱乐部老板';
        for (const entry of w.profile.history) if (entry.role === '俱乐部经理') entry.role = '俱乐部老板';
        w.profile.ownerRole = true;
      }
      return w.profile;
    }
    w.profile = { v: 1, ownerRole: w.mode !== 'national', name: opt.name || (w.mode === 'national' ? '国家队管理者' : '俱乐部老板'), nat: opt.nat || 'ENG', age: opt.age || 38, avatar: 'mgr_' + (w.seed || 'x'), wealth: opt.wealth != null ? opt.wealth : 2e6, salary: 0, mgmt: 55, nego: 50, bizRep: 30, footRep: 40, history: [{ y: w.year, role: w.mode === 'national' ? '国家队管理者' : '俱乐部老板', where: w.mode === 'national' ? (w.nation && NX.Nation.BY[w.nation.code].name) : (w.clubs[w.userClub] || {}).name }], honours: [], partners: [], offers: [], titles: [] };
    w.profile.salary = w.mode === 'national' ? 18000 : Math.round(8000 + ((w.clubs[w.userClub] || {}).reputation || 40) * 400);
    return w.profile;
  }
  function weeklyProfile(w) {
    const P = initProfile(w);
    const pay=weeklyIncome(w);P.wealth+=pay;if(w.mode!=='national'){const c=w.clubs[w.userClub];if(c&&pay){c.money-=pay;NX.Club.book(c,'expense','ownerSalary',pay);}}
    const div = groupDividends(w); P.wealth += div;
    if (w.week === 1) P.age++;
    return div;
  }
  function weeklyIncome(w) {
    const P = initProfile(w);
    if(w.mode==='national')return Math.max(0,Math.round(P.salary||0));const c=w.clubs[w.userClub];return Math.max(0,Math.min(Math.round((P.salary||0)*.55),Math.floor(Math.max(0,c?.money||0)*.01)));
  }
  function seasonProfile(w, rng) {
    const P = initProfile(w); const c = w.clubs[w.userClub];
    if (w.mode !== 'national' && c) {
      const L = w.leagues.find(l => l.id === c.league); const pos = L && NX.Season.table ? NX.Season.table(w, L.id).findIndex(r => r.id === c.id) + 1 : 0;
      P.footRep = clamp(P.footRep + (pos === 1 ? 8 : pos && pos <= 4 ? 4 : pos && pos > L.clubs.length - 3 ? -4 : 1), 0, 100);
      P.mgmt = clamp(P.mgmt + 1, 0, 99);
      if (pos === 1) P.honours.push({ y: w.year, t: `${L.name}冠军（${c.name}）` });
    }
    P.bizRep = clamp(P.bizRep + Object.keys((w.group || {}).holdings || {}).length, 0, 100);
    P.offers = [];
    if (w.mode === 'national' && w.nation) {
      const N = w.nation; const good = N.history.filter(h => h.y === w.year && /冠军|亚军|四强/.test(h.placing)).length;
      if (good || P.footRep > 60) { const opts = NX.Nation.RAW.filter(n => n.code !== N.code && n.rep > N.rep - 10 && n.rep < N.rep + 25); for (let i = 0; i < Math.min(2, opts.length); i++) { const n = rng.pick(opts); if (!P.offers.some(o => o.nation === n.code)) P.offers.push({ nation: n.code, salary: 20000 + n.rep * 300, until: w.year + 1 }); } }
    }
  }
  function acceptJob(w, idx) {
    const P = initProfile(w); const o = P.offers[idx]; if (!o) return { ok: false, why: '邀请已失效' };
    if (w.mode !== 'national' || !o.nation) return { ok: false, why: '该聘请邀请已失效' };
    if (o.nation) { const N = w.nation; P.history.push({ y: w.year, role: '国家队管理者', where: NX.Nation.BY[N.code].name, left: true }); N.prevCodes = (N.prevCodes || []).concat(N.code); N.code = o.nation; N.squad = []; N.captain = null; N.rep = NX.Nation.BY[o.nation].rep; NX.Nation.autoCallup(w); const { r } = NX.World.rngOf(w); NX.Nation.newTasks(w, r); NX.Nation.scheduleSeason(w, r); P.salary = o.salary; P.offers = []; P.history.push({ y: w.year, role: '国家队管理者', where: NX.Nation.BY[o.nation].name }); return { ok: true }; }
  }
  // 竞选虚构的足球协会管理职位
  const POSTS = [['地区足协理事', 30, 2e5], ['全国足协副主席', 55, 6e5], ['NEXUS 足球联合会执委', 75, 1.5e6]];
  function runElection(w, i, rng) {
    const P = initProfile(w); const [t, need, fee] = POSTS[i];
    if (P.titles.includes(t)) return { ok: false, why: '你已经担任该职位' };
    if (P.wealth < fee) return { ok: false, why: `竞选活动需要个人资金 ${NX.U.money(fee)}` };
    P.wealth -= fee;
    const chance = clamp(0.3 + (P.footRep + P.bizRep) / 2 / 100 - need / 200, 0.05, 0.9);
    if (rng.chance(chance)) { P.titles.push(t); P.honours.push({ y: w.year, t: `当选${t}` }); P.salary += Math.round(fee / 40); return { ok: true, msg: `当选${t}！（胜率约 ${Math.round(chance * 100)}%）` }; }
    return { ok: false, why: `竞选失败（胜率约 ${Math.round(chance * 100)}%）` };
  }
  // ---------- 足球集团 ----------
  function initGroup(w) { if (!w.group) w.group = { v: 1, name: '', holdings: {}, satellites: [], log: [], divTotal: 0 }; return w.group; }
  function valuation(w, c) {
    const sq = c.squad.reduce((a, id) => a + ((w.players[id] || {}).value || 0), 0);
    return Math.round(Math.max(2e6, c.reputation * c.reputation * 9000 + sq * 0.35 + Math.max(0, c.money) * 0.8 - NX.Ownership.debt(c) * 0.6));
  }
  function sharePrice(w, c, pct) { return Math.round(valuation(w, c) * pct / 100 * (pct >= 50 ? 1.25 : 1.05)); } // 控股溢价
  function controlled(w, exceptId) { const g = initGroup(w); return Object.entries(g.holdings).filter(([id, h]) => h.pct > 50 && id !== exceptId).map(([id]) => id).concat(w.mode === 'national' ? [] : [w.userClub]); }
  function buyShares(w, clubId, pct) {
    const g = initGroup(w); const P = initProfile(w); const c = w.clubs[clubId];
    if (!c || clubId === w.userClub) return { ok: false, why: '你已经是当前俱乐部的老板' };
    const cur = (g.holdings[clubId] || { pct: 0 }).pct; if(!Number.isFinite(pct)||pct<=0||cur>=100)return {ok:false,why:'持股比例无效或已全资持有'};pct=clamp(Math.round(pct),1,100-cur);
    if (cur + pct > 50) { const sameLeague = controlled(w, clubId).find(id => w.clubs[id] && w.clubs[id].league === c.league); if (sameLeague) return { ok: false, why: `利益冲突：你已控股同一联赛的 ${w.clubs[sameLeague].name}（简化规则：同一赛事最多控股一家）` }; }
    const price = sharePrice(w, c, pct);
    if (P.wealth < price) return { ok: false, why: `个人资金不足（需要 ${NX.U.money(price)}，个人财富 ${NX.U.money(P.wealth)}）` };
    P.wealth -= price;
    g.holdings[clubId] = { pct: cur + pct, since: g.holdings[clubId] ? g.holdings[clubId].since : wk(w), cost: ((g.holdings[clubId] || {}).cost || 0) + price, mgmt: (g.holdings[clubId] || {}).mgmt || 'auto' };
    g.log.unshift({ at: wk(w), t: `买入 ${c.name} ${pct}% 股份（${NX.U.money(price)}）` });
    if (cur + pct >= 100) NX.News.add(w, 'finance', `${P.name} 完成对 ${c.name} 的全资收购`, `交易对价约 ${NX.U.money(price)}。`, {});
    return { ok: true, price, pct: cur + pct };
  }
  function sellShares(w, clubId, pct) {
    const g = initGroup(w); const P = initProfile(w); const h = g.holdings[clubId]; const c = w.clubs[clubId];
    if (!h||!c||!Number.isFinite(pct)||pct<=0) return { ok: false, why: '持股或出售比例无效' }; pct = clamp(Math.round(pct), 1, h.pct);
    const v = Math.round(valuation(w, c) * pct / 100 * 0.95); P.wealth += v;
    h.cost = Math.round(h.cost * (1 - pct / h.pct)); h.pct -= pct; if (h.pct <= 0) { delete g.holdings[clubId]; g.satellites = g.satellites.filter(x => x !== clubId); }
    g.log.unshift({ at: wk(w), t: `卖出 ${c.name} ${pct}% 股份（${NX.U.money(v)}）` });
    return { ok: true, value: v };
  }
  // 分红：持股俱乐部本周经营盈余的 30% × 持股比例
  function groupDividends(w) {
    const g=w.group;if(!g||g.lastDividend===wk(w))return 0;g.lastDividend=wk(w);let tot=0;
    for (const [id, h] of Object.entries(g.holdings)) { const c = w.clubs[id]; if (!c || !c.fin || !c.fin.cur) continue; const inc = Object.values(c.fin.cur.income).reduce((a, b) => a + b, 0), exp = Object.values(c.fin.cur.expense).reduce((a, b) => a + b, 0); const profit=inc-exp;if(profit>0&&c.money>0){const d=Math.min(Math.floor(c.money*.01),Math.round(profit*.15*h.pct/100));c.money-=d;NX.Club.book(c,'expense','shareholderDividend',d);tot+=d;h.div=(h.div||0)+d;} }
    g.divTotal += tot; return tot;
  }
  function setSatellite(w, clubId, on) { const g = initGroup(w); const h = g.holdings[clubId]; if (!h || h.pct <= 50) return { ok: false, why: '需要控股（>50%）才能设为卫星俱乐部' }; g.satellites = g.satellites.filter(x => x !== clubId); if (on) g.satellites.push(clubId); return { ok: true }; }
  // 卫星俱乐部：免租借费租借（工资由卫星俱乐部承担 50%）；共享青训：卫星俱乐部潜力≥80 的青训球员出现在报告中
  function satelliteLoan(w, pid, toClubId) {
    const g = initGroup(w); const p = w.players[pid];
    if (!g.satellites.includes(toClubId)) return { ok: false, why: '目标不是你的卫星俱乐部' };
    if (!p || p.club !== w.userClub) return { ok: false, why: '只能外租本队球员' };
    const to = w.clubs[toClubId], from = w.clubs[w.userClub];
    if (to.league === from.league) return { ok: false, why: '同一联赛的俱乐部之间不能进行集团内租借（简化规则）' };
    from.squad = from.squad.filter(x => x !== pid); to.squad.push(pid); p.loan = { from: from.id, to: to.id, until: w.year, share: 0.5 }; p.club = to.id; from.loanOut = (from.loanOut || []).concat(pid);
    if (from.lineup) { from.lineup.slots = from.lineup.slots.map(x => (x === pid ? null : x)); from.lineup.bench = from.lineup.bench.filter(x => x !== pid); }
    NX.Club.autoLineup(w, from); NX.Club.autoLineup(w, to);
    return { ok: true };
  }
  function youthNetwork(w) { const g = initGroup(w); return g.satellites.flatMap(id => (w.clubs[id] ? w.clubs[id].youth : []).map(x => w.players[x]).filter(p => p && p.pot >= 78)).sort((a, b) => b.pot - a.pot).slice(0, 20); }
  function report(w) {
    const g = initGroup(w); const P = initProfile(w);
    const rows = Object.entries(g.holdings).map(([id, h]) => { const c = w.clubs[id]; const v = Math.round(valuation(w, c) * h.pct / 100); return { id, name: c.name, pct: h.pct, cost: h.cost, value: v, gain: v - h.cost, div: h.div || 0, satellite: g.satellites.includes(id), control: h.pct > 50, league: (w.leagues.find(l => l.id === c.league) || {}).name }; });
    return { rows, totalValue: rows.reduce((a, r) => a + r.value, 0), totalCost: rows.reduce((a, r) => a + r.cost, 0), divTotal: g.divTotal, wealth: P.wealth, netWorth: P.wealth + rows.reduce((a, r) => a + r.value, 0) };
  }
  // 投资足球相关企业（虚拟，使用个人财富；收益按企业经营随机波动）
  const FIRMS = [['FOOTLOOP 股份', 0.06, 0.15], ['NexusTube 媒体', 0.05, 0.2], ['金靴工坊', 0.08, 0.25], ['球场餐饮集团', 0.04, 0.08]];
  function investFirm(w, i, amt) { const P = initProfile(w); const g = initGroup(w); if(!FIRMS[i]||!Number.isSafeInteger(amt)||amt<=0)return {ok:false,why:'投资金额或企业无效'};if (P.wealth < amt) return { ok: false, why: '个人资金不足' }; P.wealth -= amt; g.firms = g.firms || {}; g.firms[i] = (g.firms[i] || 0) + amt; return { ok: true }; }
  function firmsWeekly(w, rng) { const g = w.group; if (!g || !g.firms) return; for (const [i, v] of Object.entries(g.firms)) { const [, mu, sd] = FIRMS[i]; g.firms[i] = Math.max(0, Math.round(v * (1 + (mu + (rng.next() - 0.5) * 2 * sd) / 52))); } }
  function weekly(w, rng) { if (!w.profile) initProfile(w); weeklyProfile(w); firmsWeekly(w, rng); }
  NX.Empire = { initProfile, weekly, weeklyIncome, seasonProfile, acceptJob, POSTS, runElection, initGroup, valuation, sharePrice, buyShares, sellShares, setSatellite, satelliteLoan, youthNetwork, report, FIRMS, investFirm, groupDividends };
})(globalThis.NX = globalThis.NX || {});
