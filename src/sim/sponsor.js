// NEXUS SPONSOR：全球赞助平台。现实品牌的合作均为游戏内架空模拟，不代表存在任何真实赞助关系。
// 星级越高资金越多、任务越难；任务进度读取真实比赛数据，奖励只在完成后支付。保留 FUN FIRST：任务都可达成，失败只是拿不到奖金。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const H = s => NX.hashStr(String(s));
  const BRANDS = [
    { id: 'apple', name: 'Apple', kind: '科技', tier: 5, color: '#111111', real: true }, { id: 'nvidia', name: 'NVIDIA', kind: '科技', tier: 5, color: '#76b900', real: true }, { id: 'microsoft', name: 'Microsoft', kind: '科技', tier: 5, color: '#0078d4', real: true },
    { id: 'nike', name: 'Nike', kind: '运动品牌', tier: 5, color: '#111111', real: true }, { id: 'adidas', name: 'Adidas', kind: '运动品牌', tier: 5, color: '#000000', real: true }, { id: 'sony', name: 'Sony', kind: '电子娱乐', tier: 4, color: '#1d1d1f', real: true },
    { id: 'nxair', name: 'NEXUS Airways', kind: '航空公司', tier: 4, color: '#0a5bd8' }, { id: 'aurora', name: 'Aurora Pacific', kind: '航空公司', tier: 4, color: '#5b2a86' }, { id: 's747', name: '747 Airlines', kind: '航空公司', tier: 2, color: '#c2410c' },
    { id: 'regent', name: 'Regent Hotels Group', kind: '酒店集团', tier: 3, color: '#8b5e34' }, { id: 'brohotel', name: '兄弟旅馆连锁', kind: '酒店集团', tier: 1, color: '#d97706' },
    { id: 'voltmotors', name: 'Volt Motors', kind: '汽车企业', tier: 4, color: '#dc2626' }, { id: 'atlasbank', name: 'Atlas Bank', kind: '银行', tier: 4, color: '#0f3d2e' }, { id: 'nexuscap', name: 'NEXUS Capital', kind: '原创商业集团', tier: 3, color: '#334155' },
    { id: 'brother', name: '兄弟便利店', kind: '便利店', tier: 1, color: '#f59e0b' }, { id: 'jack', name: '老杰克家族企业', kind: '原创商业集团', tier: 2, color: '#6b3f1d' },
    { id: 'citygov', name: '市政府体育发展基金', kind: '地方政府', tier: 2, color: '#2563eb' }, { id: 'natsport', name: '国家体育总局青训计划', kind: '国家体育机构', tier: 3, color: '#b91c1c' },
  ];
  const TASKS = [
    { k: 'wins', t: n => `${n.w} 周内赢下 ${n.n} 场比赛`, base: [2, 6], weeks: [4, 10] }, { k: 'goals', t: n => `${n.w} 周内打进 ${n.n} 个进球`, base: [6, 20], weeks: [4, 10] }, { k: 'cs', t: n => `${n.w} 周内取得 ${n.n} 场零封`, base: [1, 5], weeks: [4, 10] },
    { k: 'unbeaten', t: n => `连续 ${n.n} 场不败`, base: [2, 8], weeks: [8, 14] }, { k: 'youth', t: n => `让 ${n.n} 名 21 岁以下球员首发出场`, base: [1, 4], weeks: [6, 14] }, { k: 'fans', t: n => `社交媒体粉丝增长 ${n.n} 万`, base: [2, 30], weeks: [6, 14] },
    { k: 'event', t: n => `出席 ${n.n} 次品牌活动（日历中安排）`, base: [1, 2], weeks: [3, 8] }, { k: 'rank', t: n => `赛季结束时联赛排名前 ${n.n}`, base: [8, 2], weeks: [0, 0] },
  ];
  function st(w) { const S = w.sponsorHub = w.sponsorHub || {}; S.brands = BRANDS; S.contracts = S.contracts || []; S.apps = S.apps || []; S.seq = S.seq || 0; S.history = S.history || []; return S; }
  function rep(w) { const c = w.clubs[w.userClub]; return c ? c.reputation : 40; }
  function offersFor(w) {
    const S = st(w); const r0 = rep(w); const per = w.year * 10 + Math.floor(w.week / 6);
    return BRANDS.map(b => { const k = H(b.id + per); const need = [0, 20, 40, 58, 72, 84][b.tier]; const avail = r0 + 8 >= need; const weekly = Math.round(Math.pow(b.tier, 2.2) * 7000 * (0.8 + (k % 40) / 100) * (r0 / 60) / 100) * 100; const n = 2 + (b.tier >= 4 ? 1 : 0);
      const tasks = []; for (let i = 0; i < n; i++) { const T = TASKS[(k >>> (i * 3)) % TASKS.length]; if (tasks.find(x => x.k === T.k)) continue; const diff = b.tier / 5; const nn = T.k === 'rank' ? Math.max(1, Math.round(T.base[0] - (T.base[0] - T.base[1]) * diff)) : Math.round(T.base[0] + (T.base[1] - T.base[0]) * diff); const wk = T.weeks[1] ? Math.round(T.weeks[0] + (T.weeks[1] - T.weeks[0]) * (1 - diff * 0.5)) : 0; tasks.push({ k: T.k, n: nn, w: wk, text: T.t({ n: nn, w: wk }), bonus: Math.round(weekly * (3 + b.tier) * (1 + i * 0.3) / 1000) * 1000 }); }
      return { brand: b, weekly, years: 1 + (k % 3), tasks, avail, need, signed: !!S.contracts.find(c => c.brand === b.id && c.active) }; });
  }
  function snapshot(w) { const c = w.clubs[w.userClub]; const R = (w.season.results || []).filter(x => x.h === c.id || x.a === c.id); return { y: w.year, wk: w.week, n: R.length, followers: (NX.Media && NX.Media.account(w, 'me') || {}).followers || 0 }; }
  function sign(w, off, opts = {}) {
    const S = st(w); const c = w.clubs[w.userClub]; if (!off.avail) return { ok: false, why: `需要俱乐部声望约 ${off.need}` }; if (S.contracts.find(x => x.brand === off.brand.id && x.active)) return { ok: false, why: '已经签约' };
    const mult = opts.agent ? 1.06 : opts.bump ? 1 + opts.bump : 1;
    const ct = { id: 'SC' + (++S.seq), brand: off.brand.id, name: off.brand.name, weekly: Math.round(off.weekly * mult / 100) * 100, until: w.year + off.years, active: true, start: snapshot(w), tasks: off.tasks.map(t => Object.assign({}, t, { prog: 0, done: false, failed: false, deadline: t.w ? w.week + t.w : 99, y: w.year })) };
    S.contracts.push(ct); if (!c.sponsor || c.sponsor.weekly < ct.weekly) c.sponsor = { name: ct.name, weekly: ct.weekly, until: ct.until };
    if (NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'sponsor', title: `已签约：${ct.name}`, body: `每周 ${NX.U.money(ct.weekly)} · ${ct.tasks.length} 项合作任务` });
    return { ok: true, ct };
  }
  // 自由文字谈判：写出金额（例如“每周 8 万”）或说明诉求，对方根据星级和俱乐部声望回应
  function negotiate(w, off, text) {
    const amt = NX.Mail ? NX.Mail.parseMoney(text) : null; const r0 = rep(w); const max = off.weekly * (1 + (r0 - off.need) / 200 + 0.08);
    if (!amt) return { reply: /任务|太难|降低/.test(text) ? '任务要求是品牌的底线，但我们可以把奖金提高 10%。' : '请告诉我们你的具体期望（每周金额）。', bump: /任务|太难|降低/.test(text) ? 0 : 0 };
    if (amt <= off.weekly) return { reply: `可以，我们按每周 ${NX.U.money(off.weekly)} 签约（比你的报价还高一点）。`, bump: 0, ok: true };
    if (amt <= max) return { reply: `我们接受每周 ${NX.U.money(amt)}。请点击“签约”确认。`, bump: amt / off.weekly - 1, ok: true };
    return { reply: `每周 ${NX.U.money(amt)} 超出了我们的预算。我们最多可以给到 ${NX.U.money(Math.round(max / 100) * 100)}。`, bump: max / off.weekly - 1 };
  }
  function weekly(w) {
    const S = w.sponsorHub; if (!S) return; const c = w.clubs[w.userClub]; if (!c) return;
    const R = (w.season.results || []).filter(x => x.h === c.id || x.a === c.id);
    for (const ct of S.contracts.filter(x => x.active)) {
      if (w.year > ct.until) { ct.active = false; S.history.push(ct.id); continue; }
      const since = R.slice(ct.start.y === w.year ? ct.start.n : 0);
      const mine = x => x.h === c.id ? [x.hs, x.as] : [x.as, x.hs];
      for (const t of ct.tasks) {
        if (t.done || t.failed) continue;
        if (t.k === 'wins') t.prog = since.filter(x => { const [a, b] = mine(x); return a > b; }).length;
        if (t.k === 'goals') t.prog = since.reduce((s, x) => s + mine(x)[0], 0);
        if (t.k === 'cs') t.prog = since.filter(x => mine(x)[1] === 0).length;
        if (t.k === 'unbeaten') { let run = 0; for (const x of since) { const [a, b] = mine(x); run = a >= b ? run + 1 : 0; } t.prog = run; }
        if (t.k === 'youth') t.prog = Math.min(t.n, Object.values(w.players).filter(p => p.club === c.id && p.age < 21 && p.stats && p.stats.apps > 0).length);
        if (t.k === 'fans') t.prog = Math.round(((NX.Media ? NX.Media.account(w, 'me').followers : 0) - ct.start.followers) / 1e4);
        if (t.k === 'event') t.prog = (w.calendarEvents || []).filter(e => e.sponsor === ct.id && e.week < w.week).length;
        if (t.k === 'rank') { const tb = NX.Season.table ? NX.Season.table(w, c.league) : null; const pos = tb ? tb.findIndex(r => r.id === c.id) + 1 : 99; t.prog = pos; if (w.week >= NX.Season.LEAGUE_WEEKS) { if (pos && pos <= t.n) t.done = true; else t.failed = true; } continue; }
        if (t.prog >= t.n) { t.done = true; c.money += t.bonus; NX.Club.book(c, 'income', 'sponsor', t.bonus, `${ct.name} 任务奖金：${t.text}`); if (NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'sponsor', title: `任务完成：${t.text}`, body: `${ct.name} 奖金 ${NX.U.money(t.bonus)} 已到账` }); }
        else if (t.deadline < w.week && t.y === w.year) t.failed = true;
      }
    }
  }
  function scheduleEvent(w, ct) { const wk = w.week + 1; (w.calendarEvents = w.calendarEvents || []).push({ id: 'spev' + ct.id + wk, week: wk, title: `品牌活动：${ct.name}`, kind: 'meeting', sponsor: ct.id }); return wk; }
  NX.SponsorHub = { BRANDS, st, offersFor, sign, negotiate, weekly, scheduleEvent };
})(globalThis.NX = globalThis.NX || {});
