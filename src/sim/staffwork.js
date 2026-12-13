// 员工的实际工作：给员工分配任务 → 若干周后完成 → 员工在 NEXUS CHAT 里汇报 → 产生真实效果。
// 另有：员工简历（职业履历、性格、推荐语，按员工 ID 稳定生成）、面试问答、招聘职位、挖人补偿。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const H = s => NX.hashStr(String(s));
  const R = seed => { let x = H(seed) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; };
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
  const say = (w,sid,text)=>NX.Theychat?.notifyStaff(w,sid,text);
  const st = w => { const S = w.staffWork = w.staffWork || {}; S.tasks = S.tasks || []; S.posts = S.posts || []; S.history = S.history || []; S.seq = S.seq || 0; S.reviews = S.reviews || {}; return S; };

  // ---------- 任务定义：哪个岗位能做、需要几周、完成后的效果 ----------
  function project(w,s) {
    const c=w.clubs[w.userClub], power=clamp(NX.Club.sr(w,c,s.role)/95,.20,1);
    (c.staffProjects||={})[s.role]={sid:s.id,year:w.year,until:w.week+3,power};
    return '专项方案已执行，未来4周生效（不叠加）：'+NX.Club.staffEffectText(w,c,s.role);
  }
  const TASKS = {
    board_plan:{roles:['chair'],t:'制定融资与拨款方案',weeks:2,run:project},
    business_plan:{roles:['ceo'],t:'协调商业合作与招商',weeks:2,run:project},
    tactical_plan:{roles:['technical'],t:'训练战术执行和传控体系',weeks:2,run:project},
    legal_review:{roles:['legal'],t:'审查转会与融资条款',weeks:1,run:project},
    specialist_drill:{roles:['attack','defense','gk'],t:'制定专项技术训练计划',weeks:1,run:project},
    scouting_plan:{roles:['scout','fieldScout'],t:'改进球探报告和数据采集',weeks:1,run:project},
    academy_plan:{roles:['youthHead','youthCoach'],t:'制定青训专项培养计划',weeks:1,run:project},
    director_plan:{roles:['director'],t:'拟定转会谈判方案',weeks:1,run:project},
    analyst_plan:{roles:['analyst'],t:'改进比赛数据分析模型',weeks:1,run:project},
    finance_plan:{roles:['finance'],t:'优化运营维护预算',weeks:1,run:project},
    reputation_plan:{roles:['pr'],t:'制定舆情沟通与更衣室支持方案',weeks:1,run:project},
    scout_league: { roles: ['scout','fieldScout'], t: '考察一个联赛的潜力新星', weeks: 2, run: (w, s, T) => { const c = w.clubs[w.userClub]; const L = Object.values(w.players).filter(p => !p.retired && p.club !== c.id && p.age <= 23 && p.pot >= 78).sort((a, b) => (b.pot - b.ovr) - (a.pot - a.ovr)).slice(0, 3 + Math.round(s.rating / 30)); w.shortlist = Array.from(new Set((w.shortlist || []).concat(L.map(p => p.id)))); return `老板，考察结束。我把 ${L.length} 个值得关注的年轻人加进了观察名单：${L.map(p => `${p.name}（${p.age} 岁，潜力 ${Math.min(99, p.pot + Math.round((NX.hashStr(p.id) % 7) - 3))}）`).join('、')}。`; } },
    analyze_opp: { roles: ['analyst', 'assistant'], t: '分析下一个对手', weeks: 1, run: (w, s) => { const f = NX.Life ? NX.Life.upcoming(w, 1)[0] : null; const opp = f ? w.clubs[f.home === w.userClub ? f.away : f.home] : null; w.oppReport = { club: opp ? opp.id : null, until: w.week + 2, bonus: s.rating >= 75 ? 2 : 1 }; return opp ? `${opp.name} 的报告做好了：他们 ${pick(R(opp.id), ['右路传中很多', '喜欢高位逼抢', '定位球防守有漏洞', '中场转身慢', '门将出击犹豫'])}。下一场比赛全队拦截会更有针对性。` : '最近没有比赛，报告先放着。'; } },
    rehab: { roles: ['physio', 'fitness'], t: '为伤员制定康复计划', weeks: 1, run: (w, s) => { const c = w.clubs[w.userClub]; const inj = c.squad.map(id => w.players[id]).filter(p => p && p.injury > 0); for (const p of inj) p.injury = Math.max(0, p.injury - (s.rating >= 80 ? 2 : 1)); return inj.length ? `康复计划已执行：${inj.map(p => p.name).join('、')} 的伤停时间缩短了。` : '目前没有伤员，我顺便给大家做了一轮预防性拉伸。'; } },
    find_sponsor: { roles: ['commercial','ceo'], t: '寻找新的赞助商', weeks: 2, run: (w,s)=>project(w,s)+'。可在赞助市场查看提升后的适配评分。' },
    renew_talks: { roles: ['director'], t: '和合同即将到期的球员谈续约', weeks: 2, run: (w, s) => { const c = w.clubs[w.userClub]; const L = c.squad.map(id => w.players[id]).filter(p => p && p.contractEnd <= w.year + 1).slice(0, 3); for (const p of L) p.morale = clamp((p.morale || 70) + 6, 0, 100); return L.length ? `和 ${L.map(p => p.name).join('、')} 都聊过了，他们愿意坐下来谈续约，心态也更稳定。` : '目前没有合同快到期的球员。'; } },
    youth_trip: { roles: ['youthHead', 'youthCoach'], t: '去周边学校挑选青训苗子', weeks: 2, run: (w, s) => { const c = w.clubs[w.userClub]; c.youthBoost = (c.youthBoost || 0) + (s.rating >= 75 ? 2 : 1); return `跑了 6 所学校。下次青训招募，候选人会更多、质量也更好。`; } },
    team_talk: { roles: ['head', 'assistant'], t: '召开全队会议，提振士气', weeks: 1, run: (w, s) => { const c = w.clubs[w.userClub]; for (const id of c.squad) { const p = w.players[id]; if (p) p.morale = clamp((p.morale || 70) + (s.rating >= 80 ? 5 : 3), 0, 100); } return '开完会了。大家把话说开了，更衣室气氛好了不少。'; } },
    fan_event: { roles: ['pr', 'commercial'], t: '策划一次球迷开放日', weeks: 2, run: (w, s) => { const c = w.clubs[w.userClub]; const inc = Math.round(20000 + s.rating * 900); c.money += inc; NX.Club.book(c, 'income', 'merch', inc, '球迷开放日周边销售'); if (NX.Media) { try { NX.Media.post(w, 'club:' + c.id, `感谢今天来到开放日的每一位球迷！#${c.name.replace(/\s/g, '')}`, { likes: 800 + s.rating * 40 }); } catch (e) { } } return `开放日来了很多人，周边卖了 ${NX.U.money(inc)}。`; } },
    budget_review: { roles: ['finance'], t: '审核本赛季预算', weeks: 2, run: (w, s) => { const c = w.clubs[w.userClub]; const save = Math.round(10000 + s.rating * 700); c.money += save; NX.Club.book(c, 'income', 'misc', save, '财务审核：取消重复订阅和闲置合同'); return `查出几笔重复的订阅和闲置合同，每年能省下一笔钱，这次先退回了 ${NX.U.money(save)}。`; } },
  };
  function tasksFor(role) { return Object.entries(TASKS).filter(([, T]) => T.roles.includes(role)).map(([k, T]) => ({ k, t: T.t, weeks: T.weeks })); }
  function assign(w, sid, k) {
    const S = st(w); const s = w.staff[sid]; const T = TASKS[k]; if (!s || s.club!==w.userClub || !T || !T.roles.includes(s.role)) return { ok: false, why: '无法分配' };
    if (S.tasks.find(t => t.sid === sid && !t.done)) return { ok: false, why: `${s.name} 手上还有任务` };
    const wk = Math.max(1, Math.ceil((T.weeks - (NX.Club.sr(w,w.clubs[w.userClub],s.role) >= 85 ? 1 : 0))/Math.max(.4,NX.Diff.get(w).staffAuto??1)));
    const t = { id: 'ST' + (++S.seq), sid, k, who: s.name, title: T.t, start: w.week, due: w.week + wk, dueAt:NX.Classic.weekStamp(w)+wk, y: w.year, done: false };
    S.tasks.push(t); w.staffTasks = S.tasks;
    say(w, sid, pick(R(t.id), ['收到，我马上开始。', '好的老板，预计 ' + wk + ' 周内给你结果。', '明白。我会随时汇报进展。']));
    return { ok: true, t };
  }
  function weekly(w) {
    const S = w.staffWork; if (!S) return;
    for (const t of S.tasks) {
      if(t.done)continue;
      if(!Number.isFinite(t.dueAt))t.dueAt=NX.Classic.weekStamp(w)+(t.y-w.year)*NX.Classic.seasonWeeks(w)+t.due-w.week;
      if(t.dueAt>NX.Classic.weekStamp(w))continue;
      const s = w.staff[t.sid]; t.done = true; if (!s || s.club !== w.userClub) { t.result = '员工已离职，任务取消'; continue; }
      t.result = TASKS[t.k]?.run(w, s, t)||'任务已无法执行'; S.history.unshift({ y: w.year, wk: w.week, who: s.name, title: t.title, result: t.result });
      if (S.history.length > 60) S.history.length = 60;
      say(w, t.sid, t.result);
      if (NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'chat', title: `${s.name} 完成了任务`, body: t.title });
    }
    S.tasks = S.tasks.filter(t => !t.done || t.y === w.year && w.week - t.due < 6); w.staffTasks = S.tasks;
    // 招聘职位：发布后每周带来新简历
    for (const p of S.posts.filter(x => x.open)) { const r = R(p.id + w.week); if (r() < Math.min(.95,.75*(NX.Diff.get(w).staffAuto??1))) { const lvl = clamp(Math.round(p.level + (r() - 0.5) * 20), 30, 90); const { r: rng, save } = NX.World.rngOf(w); const s = NX.World.genStaff(w, rng, p.role, lvl);save(); (w.staffFree = w.staffFree || []).push(s.id); p.applicants.push(s.id); } }
  }

  // ---------- 简历：职业履历、性格、推荐语 ----------
  const FUN = ['曾担任兄弟旅馆前台经理（负责解释为什么房间里有鸽子）', '曾在 747 航空公司负责客户投诉', '曾经是一名评分 42 的职业前锋', '曾在老杰克杂货铺负责进货', '业余时间经营一家足球主题咖啡馆', '曾给三家破产俱乐部做过财务（他坚称不是他的错）', '大学时组织过全校 5 人制联赛', '曾是电视台的足球节目剪辑师', '在青年队当过 8 年门将，后来发现自己更擅长数表格'];
  const TRAITS = ['准时到近乎苛刻', '幽默，能缓和紧张气氛', '倔强，认定的事很难改变', '细节控', '喜欢用数据说话', '和球员关系特别好', '有点爱抱怨，但干活靠谱', '人脉很广', '安静，存在感低但效率高', '对年轻人特别耐心'];
  function resume(w, s) {
    const r = R('cv' + s.id); const role = NX.Club.STAFF_ROLES.find(x=>x.id===s.role)||{cn:s.role}; const years = Math.max(2, s.age - 24);
    const clubs = Object.values(w.clubs).filter(c => c.id !== s.club); const n = 2 + Math.floor(r() * 3); const hist = []; let y = w.year;
    if (s.club && w.clubs[s.club]) { hist.push({ from: w.year - 1 - Math.floor(r() * 3), to: '至今', org: w.clubs[s.club].name, title: role.cn }); y = hist[0].from; }
    for (let i = 0; i < n; i++) { const len = 1 + Math.floor(r() * 4); const c = clubs[Math.floor(r() * clubs.length)]; hist.push({ from: y - len, to: y, org: c ? c.name : '地区足协', title: i === n - 1 && r() < 0.5 ? '实习' + role.cn : pick(r, [role.cn, '助理' + role.cn, role.cn + '（兼职）']) }); y -= len; }
    if (r() < 0.45 || s.rating < 50) hist.push({ from: y - 2, to: y, org: '足球圈外', title: pick(r, FUN) });
    const traits = [pick(r, TRAITS), pick(r, TRAITS)].filter((v, i, a) => a.indexOf(v) === i);
    const refs = [{ by: pick(r, ['前同事', '前主教练', '前体育总监', '球员代表']), text: s.rating >= 75 ? pick(r, ['他是我合作过最专业的人之一。', '交给他的事，你可以不用再管。', '球员们都愿意听他的。']) : s.rating >= 55 ? pick(r, ['靠谱，偶尔需要提醒截止日期。', '态度很好，经验还在积累。']) : pick(r, ['人很好。工作上……人很好。', '他泡的咖啡是全队最好的。']) }];
    return { years, hist, traits, refs, edu: pick(r, ['欧足联 Pro 级教练证书', '体育管理硕士', '运动医学学士', '数据科学硕士', '欧足联 A 级教练证书', '自学成才', '足协 B 级证书']), langs: ['英语', s.nat === 'ESP' ? '西班牙语' : null, pick(r, ['法语', '德语', '葡萄牙语', '意大利语', '中文'])].filter(Boolean) };
  }
  // 面试：三道问题，回答风格取决于员工的沟通、判断和职业素养
  function interview(w, s) {
    const r = R('iv' + s.id + w.year); const a = s.attrs;
    const Q = [['你为什么想来我们俱乐部？', a.ethic >= 70 ? '我研究过你们最近两个赛季的比赛，我相信我能让这支球队更进一步。' : a.ambition >= 70 ? '说实话，这是我职业生涯的跳板，但我会全力以赴。' : '我住得比较近。还有，我很喜欢你们的队徽。'],
      ['遇到球员不服从安排，你会怎么做？', a.comm >= 72 ? '先单独聊，了解原因。大多数问题在更衣室外就能解决。' : a.mgmt >= 72 ? '规则面前人人平等，我会按队规处理。' : '……我会去找主教练。'],
      ['你最大的缺点是什么？', a.judge >= 75 ? '有时候太相信数据，所以我会让同事挑战我的结论。' : pick(r, ['我太追求完美了。', '我经常加班……这算缺点吗？', '我不擅长拒绝别人。'])]];
    const score = Math.round((a.comm + a.judge + a.ethic) / 3 + (r() - 0.5) * 10);
    return { qa: Q, score, verdict: score >= 80 ? '面试表现出色' : score >= 65 ? '表现稳定' : score >= 50 ? '表现一般' : '面试表现不佳' };
  }
  function postJob(w, role, level) { const S = st(w); const p = { id: 'JP' + (++S.seq), role, level, open: true, y: w.year, wk: w.week, applicants: [] }; S.posts.unshift(p); return p; }
  function closeJob(w, id) { const p = st(w).posts.find(x => x.id === id); if (p) p.open = false; }
  // 挖人：对方俱乐部要求 8 周工资作为补偿
  function poachCost(w, s) { return s.club && s.club !== w.userClub ? Math.round(s.wage*20) : 0; }
  function hire(w,s,wage,years){const c=w.clubs[w.userClub];return NX.Market.hireStaff(w,c,s,wage,years);}
  function review(w, sid, stars, text) { const S = st(w); (S.reviews[sid] = S.reviews[sid] || []).unshift({ stars, text, y: w.year, wk: w.week }); }
  function promote(w, sid) { const s = w.staff[sid]; if (!s) return { ok: false }; s.wage = Math.round(s.wage * 1.15 / 100) * 100; s.satisfaction = clamp((s.satisfaction || 70) + 15, 0, 100); s.loyalty = clamp((s.loyalty || 50) + 8, 0, 100); s.title = (s.title || 0) + 1; return { ok: true }; }
  NX.StaffWork = { TASKS, tasksFor, assign, weekly, resume, interview, postJob, closeJob, poachCost, hire, review, promote, st };
})(globalThis.NX = globalThis.NX || {});
