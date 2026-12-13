// 幕后交易与纪律系统（纯虚构经营环境）
// 所有灰色行为只涉及原创裁判/虚构存档事件；AI 违规事件只会发生在原创俱乐部，不附加于任何真实人物或真实俱乐部。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  function D(w) {
    return w.discipline || (w.discipline = { heat: 0, records: [], cases: [], history: [], bribes: {}, tapped: {}, contacts: {}, banUntil: 0, coachBanWeeks: 0, cleanSeasons: 0, seasonDirty: false, forceRelegate: false, pointsPending: 0 });
  }
  const T = (w) => w.year * 100 + w.week;
  const continuous = w => NX.Classic.weekStamp(w);
  function dueAt(w,cs){
    if(Number.isFinite(cs.dueAt))return cs.dueAt;
    // Older saves stored an unreachable week number when the investigation crossed New Year.
    const year=Number.isFinite(cs.y)?cs.y:w.year, due=Number.isFinite(cs.due)?cs.due:(cs.wk??w.week)+3;
    return cs.dueAt=continuous(w)+(year-w.year)*NX.Classic.seasonWeeks(w)+due-w.week;
  }
  function dueLabel(w,cs){const delta=Math.max(0,dueAt(w,cs)-continuous(w)),period=NX.Classic.seasonWeeks(w),at=w.week+delta;return (w.year+Math.floor(at/period))+' 年第 '+(at%period)+' 周';}
  const ACTIONS = {
    bribe: { name: '贿赂原创裁判', sev: 5, desc: '为一场即将进行的比赛向主裁判行贿。裁判可能接受、拒绝或举报。接受后只会让判罚尺度在有限范围内倾向你（犯规与出牌判罚），不保证胜利。' },
    tapup: { name: '违规接触球员', sev: 2, desc: '在未获对方俱乐部许可的情况下私下接触球员，下一次与其谈判时说服力大幅提升。' },
    contact: { name: '私下接触管理人员', sev: 2, desc: '私下游说目标管理人员，使其忽略“平台不足”的顾虑。' },
    leak: { name: '泄露转会传闻', sev: 1, desc: '向媒体放出对手球员的转会传闻：其士气下降，对方要价降低 15%。' },
    bonus: { name: '隐藏违规奖金', sev: 3, desc: '以账外方式向一线队发放奖金：全队士气 +15，花费周薪总额的 1.5 倍。' },
    pressure: { name: '对内部管理层施压', sev: 1, desc: '强迫一名管理人员接受降薪 20%：省钱，但其满意度和忠诚度大幅下降。' },
  };
  // ---------- 行为 ----------
  function act(w, type, opts = {}) {
    const d = D(w), c = w.clubs[w.userClub], A = ACTIONS[type];
    const { r: rng, save } = NX.World.rngOf(w);
    let msg = '', ok = true, sev = A.sev;
    if (type === 'bribe') {
      const f = opts.fixture; if (!f) return { ok: false, why: '请选择比赛' };
      if (d.bribes[f.key]) return { ok: false, why: '本场已经接触过裁判' };
      const ref = refFor(w, f);
      const amount = Math.max(20000, Math.round(opts.amount || 0));
      if (c.money < amount) return { ok: false, why: '资金不足' };
      c.money -= amount; NX.Club.book(c, 'expense', 'misc', amount);
      const want = 30000 + ref.integrity * 3000; // 越廉洁的裁判要价越高
      const accept = ref.integrity < 70 && rng.chance(clamp((amount / want) * (1 - ref.integrity / 90), 0, 0.9));
      if (accept) { d.bribes[f.key] = { ref: ref.id, team: f.home === c.id ? 0 : 1, k: clamp(0.25 + amount / want * 0.2, 0.25, 0.6) }; msg = `裁判 ${ref.name} 收下了钱。判罚尺度会在有限范围内倾向你。`; }
      else if (ref.integrity >= 80 || (ref.strict >= 70 && rng.chance(0.5))) { d.bribes[f.key] = { refused: true }; openCase(w, 'bribe', 7, `裁判 ${ref.name} 拒绝贿赂并向纪律委员会举报`); msg = `裁判 ${ref.name} 拒绝了贿赂，并当场举报！纪律委员会已立案。`; ok = false; sev = 0; }
      else { d.bribes[f.key] = { refused: true }; c.money += Math.round(amount * 0.5); msg = `裁判 ${ref.name} 拒绝了贿赂（退回一半款项），但没有举报。`; ok = false; sev = 2; }
    } else if (type === 'tapup') {
      const p = w.players[opts.pid]; if (!p || !p.club || p.club === c.id) return { ok: false, why: '请选择其他俱乐部的球员' }; if (p.real) return { ok: false, why: '灰色行为只能针对原创人物' };
      d.tapped[p.id] = T(w); msg = `你的人已私下接触 ${p.name}。下次谈判他会更愿意加盟。`;
    } else if (type === 'contact') {
      const s = w.staff[opts.sid]; if (!s) return { ok: false, why: '请选择管理人员' }; if (s.real) return { ok: false, why: '灰色行为只能针对原创人物' };
      d.contacts[s.id] = T(w); msg = `已私下游说 ${s.name}。`;
    } else if (type === 'leak') {
      const p = w.players[opts.pid]; if (!p || !p.club || p.club === c.id) return { ok: false, why: '请选择其他俱乐部的球员' }; if (p.real) return { ok: false, why: '灰色行为只能针对原创人物' };
      p.morale = clamp((p.morale || 70) - 18, 5, 100); p.leakDiscount = T(w);
      NX.News.add(w, 'rumor', `传闻：${p.name} 渴望离队`, `多家媒体报道 ${p.name} 与 ${w.clubs[p.club].name} 关系紧张（消息来源未公开）。`, { player: p.id });
      msg = `传闻已扩散：${p.name} 士气下降，对方要价降低。`;
    } else if (type === 'bonus') {
      const cost = Math.round(c.squad.reduce((a, id) => a + w.players[id].wage, 0) * 1.5);
      if (c.money < cost) return { ok: false, why: `资金不足（需 ${NX.U.money(cost)}）` };
      c.money -= cost; NX.Club.book(c, 'expense', 'misc', cost);
      c.squad.forEach(id => { const p = w.players[id]; p.morale = clamp((p.morale || 70) + 15, 0, 100); });
      msg = `已发放账外奖金 ${NX.U.money(cost)}，全队士气提升。`;
    } else if (type === 'pressure') {
      const s = w.staff[c.staff[opts.role]]; if (!s) return { ok: false, why: '该职位空缺' };
      s.wage = Math.round(s.wage * 0.8); s.satisfaction = clamp((s.satisfaction || 70) - 35, 0, 100); s.loyalty = clamp(s.loyalty - 25, 0, 100);
      msg = `${s.name} 被迫降薪 20%，满意度大幅下降，可能被其他俱乐部挖走。`;
    }
    if (sev > 0) { d.records.push({ type, sev, t: T(w), y: w.year, detected: false }); d.heat = clamp(d.heat + sev * 4, 0, 100); d.seasonDirty = true; }
    save();
    return { ok, msg };
  }
  function refFor(w, f) { const ids = Object.keys(w.referees); return w.referees[ids[NX.hashStr(f.key + w.year) % ids.length]]; }
  // ---------- 调查 ----------
  function openCase(w, cause, sev, title) {
    const d = D(w);
    d.cases.push({ id: 'case' + T(w) + d.cases.length, opened: T(w), y: w.year, wk: w.week, cause, sev, title, due: w.week + 3, dueAt:continuous(w)+3, closed: false });
    NX.News.add(w, 'discipline', `纪律委员会对 ${w.clubs[w.userClub].name} 展开调查`, `${title}。调查预计持续数周。`, { club: w.userClub });
  }
  const transferBan = '转会禁令';
  const banDeadline = until => `${Math.floor(until / 100)} 年第 ${until % 100} 周`;
  const PEN = [
    [3, '警告', (w) => { w.clubs[w.userClub].reputation = clamp(w.clubs[w.userClub].reputation - 1, 1, 99); }],
    [6, '罚款', (w, s) => { const c = w.clubs[w.userClub]; const f = Math.round(Math.max(3e5, Math.max(0, c.money) * 0.03) * Math.min(2, s / 6)); c.money -= f; NX.Club.book(c, 'expense', 'fine', f); return NX.U.money(f); }],
    [9, transferBan, (w) => {
      const d = D(w);
      d.banUntil = (w.year + 1) * 100 + Math.min(27, w.week);
      return banDeadline(d.banUntil) + '解除';
    }],
    [12, '扣除积分', (w, s) => { const pts = Math.min(15, Math.round(s)); const c = w.clubs[w.userClub]; const row = w.season.tables[c.league] && w.season.tables[c.league][c.id]; if (row) row.pts -= pts; return pts + ' 分'; }],
    [15, '管理人员禁赛', (w) => { D(w).coachBanWeeks = 8; return '主教练禁赛 8 周（主教练加成失效）'; }],
    [20, '赞助商解约', (w) => { const c = w.clubs[w.userClub]; const n = c.sponsor ? c.sponsor.name : ''; c.sponsor = null; return n; }],
    [26, '取消冠军', (w) => { const c = w.clubs[w.userClub]; const last = w.history.seasons[w.history.seasons.length - 1]; if (last && Object.values(last.champions).includes(c.id) && c.titles > 0) { c.titles--; for (const k in last.champions) if (last.champions[k] === c.id) last.champions[k] = null; last.stripped = c.id; return '上赛季冠军头衔被取消'; } return '（无可取消的冠军）'; }],
    [32, '强制降级', (w) => { D(w).forceRelegate = true; return '赛季末强制降级'; }],
  ];
  function verdict(w, cs) {
    const d = D(w), c = w.clubs[w.userClub];
    const total = cs.sev + d.records.filter(r => r.detected).reduce((a, r) => a + r.sev, 0) * 0.5 + d.history.length * 2;
    const applied = [];
    for (const [th, name, fn] of PEN) if (total >= th) { const note = fn(w, total); applied.push(name + (note ? '：' + note : '')); }
    c.reputation = clamp(c.reputation - Math.round(total / 3), 1, 99);
    c.fans = Math.round(c.fans * (1 - Math.min(0.2, total / 200)));
    applied.push(`声誉 -${Math.round(total / 3)}`);
    cs.closed = true; cs.result = applied;
    d.history.push({ y: w.year, wk: w.week, title: cs.title, sev: Math.round(total), result: applied });
    NX.News.add(w, 'discipline', `纪律委员会裁定：${c.name} 违规成立`, `${cs.title}。处罚：${applied.join('；')}。`, { club: c.id });
    return applied;
  }
  function weekly(w, rng) {
    const d = D(w);
    if (d.coachBanWeeks > 0) d.coachBanWeeks--;
    // 未被发现的违规记录可能暴露
    const hidden = d.records.filter(r => !r.detected);
    if (hidden.length && !d.cases.some(c => !c.closed)) {
      const p = clamp(hidden.reduce((a, r) => a + r.sev, 0) * 0.012 + d.heat * 0.002 + (NX.Club.sr(w, w.clubs[w.userClub], 'pr') < 50 ? 0.01 : 0), 0, 0.5);
      if (rng.chance(p)) {
        const r = rng.pick(hidden); r.detected = true;
        hidden.filter(x => x !== r && rng.chance(0.4)).forEach(x => { x.detected = true; });
        const sev = d.records.filter(x => x.detected && !x.judged).reduce((a, x) => { x.judged = true; return a + x.sev; }, 0);
        openCase(w, r.type, sev, `媒体调查曝光「${ACTIONS[r.type].name}」等违规线索`);
      }
    }
    d.heat = clamp(d.heat - 1.5, 0, 100);
    for (const cs of d.cases) if (!cs.closed && continuous(w) >= dueAt(w,cs)) verdict(w, cs);
    // AI 原创俱乐部的虚构违规事件（不涉及真实俱乐部与真实人物）
    if (rng.chance(0.03)) {
      const pool = Object.values(w.clubs).filter(c => !c.real && c.id !== w.userClub);
      const c = rng.pick(pool);
      const fine = Math.round(Math.max(2e5, c.money * 0.04));
      const kind = rng.pick(['违规接触球员', '隐藏违规奖金', '财务申报不实']);
      c.money -= fine; c.reputation = clamp(c.reputation - 3, 1, 99);
      NX.News.add(w, 'discipline', `${c.name} 因${kind}被处罚`, `纪律委员会对这家原创俱乐部处以罚款 ${NX.U.money(fine)}，声誉下降。（虚构存档事件）`, { club: c.id });
    }
  }
  function seasonEnd(w) {
    const d = D(w), c = w.clubs[w.userClub];
    if (!d.seasonDirty && !d.cases.some(x => !x.closed)) {
      d.cleanSeasons++;
      c.reputation = clamp(c.reputation + 2, 1, 99);
      if (c.sponsor) c.sponsor.weekly = Math.round(c.sponsor.weekly * 1.05);
      NX.News.add(w, 'club', `${c.name} 获得公平竞赛表彰`, `连续 ${d.cleanSeasons} 个赛季守规经营：声誉 +2，赞助收入 +5%，对球员与管理人员更具吸引力。`, { club: c.id });
    } else d.cleanSeasons = 0;
    d.seasonDirty = false; d.bribes = {}; d.tapped = {}; d.contacts = {};
  }
  const transferBanned = w => !!(w.discipline && w.discipline.banUntil > T(w) || NX.Development?.banned(w));
  function transferBanMessage(w) {
    if (!transferBanned(w)) return null;
    if(NX.Development?.banned(w)&&!(w.discipline?.banUntil>T(w)))return '财政公平审查注册限制生效中：连续两季经营亏损超过容许额度（剩余 '+Math.max(0,w.development.finance.banUntil-continuous(w))+' 周）。';
    const d = w.discipline;
    const hasBan = record => record.result?.some(result => result === transferBan || result.startsWith(transferBan + '：'));
    const ruling = (d.history || []).findLast(hasBan) || (d.cases || []).findLast(hasBan);
    const reason = ruling?.title || '存档未记录具体原因';
    return `${transferBan}生效中（${banDeadline(d.banUntil)}解除）。原因：${reason}`;
  }
  const fairBonus = w => (w.discipline ? Math.min(6, w.discipline.cleanSeasons * 2) : 0);
  // A separate, non-monetary fictional match-prediction board.
  const predictionState=w=>w.predictions||={points:0,entries:[]};
  const predictionFixtures=w=>{const out=[];for(let wk=w.week;wk<=Math.min(NX.Classic.lastWeek(w),w.week+4);wk++)for(const f of NX.Season.weekFixtures(w,wk))if(w.clubs[f.home]&&w.clubs[f.away]&&f.home!==w.userClub&&f.away!==w.userClub&&!w.season.played[f.key])out.push({...f,week:wk});return out;};
  function predict(w,key,pick){
    if(!['home','draw','away'].includes(pick))return {ok:false,why:'无效预测'};
    const f=predictionFixtures(w).find(x=>x.key===key);if(!f)return {ok:false,why:'该场比赛不可预测'};
    const state=predictionState(w),id=w.year+':'+key;if(state.entries.some(x=>x.id===id))return {ok:false,why:'已提交此场预测'};
    state.entries.unshift({id,year:w.year,key,home:f.home,away:f.away,pick,probabilities:NX.Dynasty.probabilities(w,f),status:'pending'});return {ok:true};
  }
  function settlePrediction(w,f,S){const state=w.predictions;if(!state)return;const x=state.entries.find(x=>x.id===w.year+':'+f.key&&x.status==='pending');if(!x)return;const h=S.teams[0].score,a=S.teams[1].score;x.result=h>a?'home':h<a?'away':'draw';x.score=[h,a];x.status=x.result===x.pick?'correct':'incorrect';if(x.status==='correct')state.points+=3;}
  NX.Discipline = { predictionState,predictionFixtures,predict,settlePrediction,ACTIONS, act, weekly, seasonEnd, refFor, transferBanned, transferBanMessage, dueLabel, fairBonus, state: D, PEN };
})(globalThis.NX = globalThis.NX || {});

