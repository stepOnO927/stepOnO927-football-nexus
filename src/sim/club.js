// 俱乐部：管理层职位、阵容自动编排、比赛阵容构建、财政、设施、成长与训练、青训
(function (NX) {
  'use strict';
  const { clamp, avg } = NX.U;
  const M = NX.M;
  // 每个职位都接入了真实的游戏效果（见 effect 字段与引用位置）
  const STAFF_ROLES = [
    { id: 'chair', cn: '俱乐部主席', w: [.1, .4, .15, .15, .1, .1], effect: '改善融资额度、投资和青训拨款；AI俱乐部战略预算' },
    { id: 'ceo', cn: '首席执行官', w: [.2, .35, .2, .1, .1, .05], effect: '提高赞助商适配度与外部合作获批概率' },
    { id: 'technical', cn: '技术总监', w: [.45, .1, .1, .2, .1, .05], effect: '改善战术执行：传球、拦截与临场决策' },
    { id: 'fieldScout', cn: '球探', w: [.2, .05, .1, .5, .1, .05], effect: '与首席球探协作，提高球员报告精度及推荐质量' },
    { id: 'legal', cn: '法律顾问', w: [.3, .15, .12, .13, .1, .2], effect: '降低转会谈判成本和银行贷款利率' },
    { id: 'head', cn: '主教练', w: [.25, .2, .15, .25, .1, .05], effect: '比赛中全队短传/抢断加成；管理技能生效' },
    { id: 'assistant', cn: '助理教练', w: [.3, .1, .2, .3, .05, .05], effect: '赛前提供对手分析与战术建议；评分≥75时全队防守反应点+1' },
    { id: 'director', cn: '体育总监', w: [.15, .25, .2, .3, .05, .05], effect: '转会谈判时对方要价降低（最多-12%）；可授权自动续约' },
    { id: 'attack', cn: '进攻教练', w: [.45, .1, .15, .15, .1, .05], effect: '射门/传球/盘带子属性训练收益提升' },
    { id: 'defense', cn: '防守教练', w: [.45, .1, .15, .15, .1, .05], effect: '防守/身体子属性训练收益提升' },
    { id: 'gk', cn: '门将教练', w: [.5, .05, .1, .2, .1, .05], effect: '门将属性训练收益提升' },
    { id: 'fitness', cn: '体能训练师', w: [.45, .05, .1, .2, .1, .1], effect: '训练收益、体能效率、士气提升；训练和比赛受伤风险下降' },
    { id: 'youthHead', cn: '青训主管', w: [.3, .25, .15, .2, .05, .05], effect: '青训招募数量与质量提升' },
    { id: 'youthCoach', cn: '青训教练', w: [.45, .05, .2, .15, .1, .05], effect: '青训球员每周成长速度提升' },
    { id: 'scout', cn: '首席球探', w: [.2, .05, .1, .5, .1, .05], effect: '球员潜力评估更精准（区间更窄）；发现更多市场人才' },
    { id: 'analyst', cn: '数据分析师', w: [.4, .05, .1, .35, .05, .05], effect: '解锁对手倾向分析；能力越高拦截执行越强' },
    { id: 'physio', cn: '康复师 / 队医', w: [.5, .05, .1, .2, .1, .05], effect: '伤病康复加速、恢复体能和士气；身体训练更安全' },
    { id: 'commercial', cn: '商业总监', w: [.3, .2, .3, .1, .05, .05], effect: '赞助与商品收入提升' },
    { id: 'finance', cn: '财务总监', w: [.3, .3, .1, .2, .05, .05], effect: '债务利息与设施维护费用降低' },
    { id: 'pr', cn: '公关总监', w: [.2, .1, .5, .1, .05, .05], effect: '球迷增长速度提升；负面事件对士气影响降低' },
  ];
  const ROLE = Object.fromEntries(STAFF_ROLES.map(r => [r.id, r]));
  const ATTR_KEYS = ['pro', 'mgmt', 'comm', 'judge', 'exp', 'ethic'];
  const ATTR_CN = { pro: '专业能力', mgmt: '管理能力', comm: '沟通能力', judge: '判断能力', exp: '经验', ethic: '职业素养' };
  function staffRating(s) { const w = (ROLE[s.role] || STAFF_ROLES[0]).w; return Math.round(ATTR_KEYS.reduce((a, k, i) => a + s.attrs[k] * w[i], 0)); }
  function staffOf(w, c, role) { const id = c.staff && c.staff[role]; return id ? w.staff[id] : null; }
  function sr(w, c, role, dflt = 40) { const s = staffOf(w, c, role); return s ? Math.max(0, s.rating - (NX.Social?.staffFriction(w, c, s) || 0)) : dflt; }
  // Temporary staff projects never stack, expire on the season clock, and stop on dismissal.
  function staffProject(w,c,role) {
    const p=c?.staffProjects?.[role]; return p&&p.sid===c.staff?.[role]&&p.year===w.year&&p.until>=w.week?clamp(p.power,0,1):0;
  }
  function staffPower(w,c,role) {return clamp((sr(w,c,role)-40)/55,0,1);}
  function staffImpact(w,c) {
    const q=role=>staffPower(w,c,role), t=role=>staffProject(w,c,role);
    return {
      credit:1+.08*q('chair')+.04*t('chair'), funding:1+.12*q('chair')+.06*t('chair'),
      business:6*q('ceo')+3*t('ceo')+3*q('commercial')+3*t('commercial'),
      legalDiscount:.05*q('legal')+.025*t('legal'), bankRate:1.2*q('legal')+1.3*q('finance')+.5*t('legal'),
      tactical:2*q('technical')+t('technical'), analyze:2*q('analyst')+t('analyst'),
      scouting:clamp(sr(w,c,'scout')+.25*Math.max(0,sr(w,c,'fieldScout')-40)+8*t('fieldScout')+5*t('scout'),40,99),
      lossShield:.30*q('pr')+.10*t('pr'), growthProject:.15*t('youthCoach'), intakeProject:Math.round(2*t('youthHead')),
      director:.04*t('director'), maintenance:.04*t('finance')
    };
  }
  function staffEffectText(w,c,role) {
    const x=staffImpact(w,c), e=staffEffects(w,c), r=sr(w,c,role), t=staffProject(w,c,role),pct=n=>Math.round(n*100)+'%';
    const info={chair:'融资额度 +'+pct(x.credit-1)+'；拨款/投资 +'+pct(x.funding-1),ceo:'赞助与商业适配合计 +'+x.business.toFixed(1),
      technical:'传球/拦截执行 +'+x.tactical.toFixed(1),fieldScout:'综合球探精度 '+Math.round(x.scouting),legal:'转会费谈判 -'+pct(x.legalDiscount)+'；银行利率合计 -'+x.bankRate.toFixed(1)+'百分点',
      head:'比赛传球/抢断 '+clamp((r-60)/10,-1,3).toFixed(1),assistant:r>=75?'防守反应点 +1':'达到75分解锁防守反应点 +1',
      director:'转会费谈判 -'+pct(clamp((r-50)/250,0,.12)+x.director),attack:'进攻训练 ×'+(1+(r-50)/120+.20*t).toFixed(2),defense:'防守/身体训练 ×'+(1+(r-50)/120+.20*t).toFixed(2),gk:'门将训练 ×'+(1+(r-50)/120+.20*t).toFixed(2),
      fitness:'训练 ×'+e.training.toFixed(2)+'；疲劳 ×'+e.fatigue.toFixed(2),physio:'每周额外康复 '+pct(e.rehab)+'；伤病风险 ×'+e.injurySafety.toFixed(2),
      youthHead:'额外青训招募 '+Math.round((r-50)/20+x.intakeProject)+'；质量 '+((r-50)/6).toFixed(1),youthCoach:'青训成长系数 +'+pct((r-50)/100+x.growthProject),
      scout:'综合球探精度 '+Math.round(x.scouting),analyst:'额外拦截 +'+x.analyze.toFixed(1),commercial:'商业适配合计 +'+x.business.toFixed(1)+'；商品收益 ×'+(1+(r-50)/250).toFixed(2),
      finance:'维护/普通债息 -'+pct(clamp((r-40)/300,0,.18)+x.maintenance)+'；银行利率合计 -'+x.bankRate.toFixed(1)+'百分点',pr:'失利士气损失 -'+pct(x.lossShield)};
    return (info[role]||'')+(t?' · 专项至第 '+c.staffProjects[role].until+' 周':'');
  }
  function staffEffects(w,c) {
    const f=clamp((sr(w,c,'fitness')-40)/55,0,1), r=clamp((sr(w,c,'physio')-40)/55,0,1);
    return { training:1+.30*f, physical:1+.15*r, fatigue:1-.32*f, injurySafety:(1-.22*f-.25*r)*(1-(NX.Development?.benefit(w,c,'injury')||0)),
      recovery:22+7*f+5*r, rehab:.55*r+(NX.Development?.benefit(w,c,'rehab')||0), morale:Math.round(3*f+2*r) };
  }
  function recoverPlayer(w,c,p,e=staffEffects(w,c)) {
    const injured=p.injury>0;
    p.fitness=clamp((p.fitness??100)+e.recovery,0,100);
    if(injured) {
      p.rehabProgress=(p.rehabProgress||0)+e.rehab;
      const extra=Math.floor(p.rehabProgress);
      p.rehabProgress-=extra;
      p.injury=Math.max(0,p.injury-1-extra);
      if(!p.injury)p.rehabProgress=0;
    } else p.rehabProgress=0;
    if(e.morale && (injured || (p.morale??70)<75)) p.morale=clamp((p.morale??70)+Math.min(e.morale,Math.max(0,90-(p.morale??70))),0,100);
  }
  const FAC = {
    stadium: { cn: '主球场', base: 6e6, desc: lvl => `容量 +${lvl * 6000}，门票收入提升` },
    training: { cn: '训练基地', base: 4e6, desc: lvl => `全队每周成长 +${lvl * 8}%` },
    youth: { cn: '青训学院', base: 3e6, desc: lvl => `青训招募质量 +${lvl * 3}，天才概率提升` },
    medical: { cn: '医疗研究中心', base: 2.5e6, desc: lvl => `伤病时间 -${lvl * 10}%` },
    commercial: { cn: '商业中心', base: 3.5e6, desc: lvl => `商品与球迷商店收入 +${lvl * 15}%` },
  };
  function facilityCost(c, key) {
    const lvl = c.facilities[key];
    const discount = Math.max(NX.Boss.benefit(c,'build'), key==='youth'?NX.Boss.benefit(c,'academy'):0,
      key==='medical'?NX.Boss.benefit(c,'medical'):0, key==='training'?NX.Boss.benefit(c,'scout'):0);
    return lvl >= 5 ? null : Math.round(FAC[key].base * Math.pow(lvl + 1, 2) / 2 * (1-discount));
  }
  function upgradeFacility(w, c, key) {
    const cost = facilityCost(c, key);
    if (cost == null) return { ok: false, why: '已达最高等级' };
    if (c.money - (NX.LivingWorld?.reserve(w, c.id).cash || 0) + NX.Boss.funds(w,c,key) < cost) return { ok: false, why: '可用资金不足' };
    const contribution = NX.Boss.restricted(w,c,key,cost);
    c.money -= cost-contribution; c.facilities[key]++;
    if (key === 'stadium') c.capacity += 6000;
    book(c, 'expense', 'facility', cost-contribution);
    NX.News.add(w, 'club', `${c.name} 升级${FAC[key].cn}`, `${FAC[key].cn}提升至 ${c.facilities[key]} 级，投入 ${NX.U.money(cost)}。`, { club: c.id });
    return { ok: true };
  }

  // ---------- 阵容 ----------
  function available(w, p) { return p && !p.retired && !(p.injury > 0) && !(p.ban > 0) && !p.youth; }
  function formationSlots(c, name) { const k=name||c.formation, custom=c.customFormations?.[k]; return NX.FORMATIONS[k] || (NX.validFormation(custom)?custom:NX.FORMATIONS['4-3-3']); }
  function autoLineup(w, c, keepFormation) {
    const slots = formationSlots(c);
    let pool = c.squad.map(id => w.players[id]).filter(p => available(w, p));
    // AI 俱乐部：已列入“弃将/可租借/窗口特价”的球员不在主教练计划内（人手不足时才会上场）
    if (c.id !== w.userClub) { const inPlan = pool.filter(p => !(p.mkt && ['castoff', 'loan', 'window'].includes(p.mkt.kind))); if (inPlan.length >= slots.length + 3) pool = inPlan; }
    const used = new Set(); const pick = new Array(slots.length).fill(null);
    const order = slots.map((s, i) => i).sort((a, b) => (slots[a][0] === 'GK' ? -1 : 0) - (slots[b][0] === 'GK' ? -1 : 0));
    for (const i of order) {
      let best = null, bv = -1;
      for (const p of pool) { if (used.has(p.id)) continue; const fit=p.fitness??100;
        // Use the same fatigue curve as Match.fat when rotating AI squads.
        const ready=c.id===w.userClub?1:.72+.28*Math.min(1,Math.max(30,fit)/80);
        const v = M.ratingAt(p, slots[i][0])*ready + fit/50; if (v > bv) { bv = v; best = p; } }
      if (best) { pick[i] = best.id; used.add(best.id); }
    }
    const bench = pool.filter(p => !used.has(p.id)).sort((a, b) => b.ovr - a.ovr);
    const benchIds = [];
    const gk = bench.find(p => p.pos === 'GK'); if (gk) benchIds.push(gk.id);
    for (const p of bench) { if (benchIds.length >= 9) break; if (!benchIds.includes(p.id)) benchIds.push(p.id); }
    const prev = c.lineup || {};
    const xi = pick.filter(Boolean).map(id => w.players[id]);
    const keep = (k, f) => (prev[k] && pick.includes(prev[k]) ? prev[k] : (xi.slice().sort((a, b) => f(b) - f(a))[0] || {}).id || null);
    c.lineup = { slots: pick, bench: benchIds, captain: keep('captain', p => p.leadership), pk: keep('pk', p => (p.sub.pen || 0) + (p.sub.cmp || 0)), fk: keep('fk', p => (p.sub.lsh || 0) + (p.sub.crs || 0)), ck: keep('ck', p => p.sub.crs || 0) };
    return c.lineup;
  }
  function validateLineup(w, c) {
    const L = c.lineup; if (!L) return autoLineup(w, c);
    const slots = formationSlots(c);
    if (!Array.isArray(L.slots)||L.slots.length!==slots.length) return autoLineup(w,c);
    const pool=c.squad.map(id=>w.players[id]).filter(p=>available(w,p));
    const valid=new Set(pool.map(p=>p.id)), used=new Set();
    L.slots=L.slots.map(id=>valid.has(id)&&!used.has(id)?(used.add(id),id):null);
    L.slots.forEach((id,i)=>{if(id)return;const p=pool.filter(p=>!used.has(p.id)).sort((a,b)=>M.ratingAt(b,slots[i][0])-M.ratingAt(a,slots[i][0]))[0];if(p){L.slots[i]=p.id;used.add(p.id);}});
    L.bench=[...new Set([...(Array.isArray(L.bench)?L.bench:[]),...(L.benchManual?[]:pool.slice().sort((a,b)=>b.ovr-a.ovr).map(p=>p.id))])].filter(id=>valid.has(id)&&!used.has(id)).slice(0,9);
    for(const k of ['captain','pk','fk','ck'])if(!used.has(L[k])) L[k]=L.slots.find(Boolean)||null;
    return L;
  }
  function mgrMods(w, c, opp) {
    const impact=staffImpact(w,c); const m = {injurySafety:staffEffects(w,c).injurySafety,pass:impact.tactical,intercept:impact.tactical};
    if(c.id===w.userClub){m.intercept+=(NX.Supply?.effect(w,'analysis')||0)*.5;if(w.oppReport&&w.oppReport.until>=w.week)m.intercept+=w.oppReport.bonus||0;}
    const h = (c.id === w.userClub && w.discipline && w.discipline.coachBanWeeks > 0) ? null : staffOf(w, c, 'head');
    if (h) { const b = clamp((h.rating - 60) / 10, -1, 3); m.pass = (m.pass || 0) + b; m.tackle = (m.tackle || 0) + b; }
    if (h && h.skill === 'mgr_possession') m.pass = (m.pass || 0) + 3;
    if (h && h.skill === 'mgr_mind') { m.oppShot = -3; m.composure = (m.composure || 0) + 3; }
    if (h && h.skill === 'mgr_dressing') m.composure = (m.composure || 0) + 4;
    if (h && h.skill === 'mgr_press') { m.press = (m.press || 0) + 1; m.react = (m.react || 0) + 1; }
    if (sr(w, c, 'assistant') >= 75) m.react = (m.react || 0) + 1;
    m.intercept = (m.intercept || 0) + impact.analyze;
    const cohesion=NX.Dressing?.modifiers(w,c)||0;m.pass=(m.pass||0)+cohesion;m.tackle=(m.tackle||0)+cohesion;
    const sync=NX.Crossroads.report(w,c).bonus;
    m.pass+=sync; m.intercept+=sync*.65;
    return m;
  }
  const SPONSOR_TARGETS = [3, 8, 15];
  function sponsorGoals(w, c) {
    if (!c.sponsor || c.sponsor.until < w.year) return [];
    const wins = w.season.results.filter(f => f.comp === 'league' && (f.h === c.id && f.hs > f.as || f.a === c.id && f.as > f.hs)).length;
    const claimed = c.sponsorGoals?.[w.year] || [];
    return SPONSOR_TARGETS.map((target, i) => ({ target, wins, reward: Math.round(c.sponsor.weekly * (i + 1)*.5), claimed: claimed.includes(target) }));
  }
  function claimSponsorGoal(w, c, target) {
    if (c.id !== w.userClub) return false;
    const goal = sponsorGoals(w, c).find(g => g.target === target);
    if (!goal || goal.claimed || goal.wins < goal.target) return false;
    c.sponsorGoals ||= {};
    (c.sponsorGoals[w.year] ||= []).push(target);
    c.money += goal.reward; book(c, 'income', 'sponsor', goal.reward);
    return true;
  }
  function teamSpec(w, c, ctrl, opts = {}) {
    validateLineup(w, c);
    const L = c.lineup;
    const slots = formationSlots(c);
    // A depleted senior roster must not pass undefined players into the match.
    // Academy cover is temporary; the manager's saved senior XI remains intact.
    const matchIds=L.slots.slice(),used=new Set(matchIds.filter(Boolean));
    const owner=w.clubs[c.id], emergency=[];
    if(owner&&matchIds.some(id=>!id||!w.players[id])){
      const healthy=(owner.youth||[]).map(id=>w.players[id]).filter(p=>p&&!p.retired&&p.age>=16&&!p.injury&&!p.ban&&!used.has(p.id));
      const initialCount=healthy.length;
      const rng=new NX.RNG(w.seed+':academy-cover:'+w.year+':'+w.week+':'+c.id);
      for(let i=0;i<matchIds.length;i++)if(!matchIds[i]||!w.players[matchIds[i]]){
        const pos=slots[i][0];
        let p=healthy.filter(p=>!used.has(p.id)&& (pos==='GK'?p.pos==='GK':p.pos!=='GK')).sort((a,b)=>M.ratingAt(b,pos)-M.ratingAt(a,pos))[0];
        if(!p){
          p=NX.World.genPlayer(w,rng,{pos,age:17,ovr:clamp(Math.round((owner.level||owner.reputation||50)-20),30,60),region:owner.country,wonderChance:0});
          p.club=owner.id;p.youth=true;p.level='U19';p.wage=300;p.contractEnd=w.year+2;
          (owner.youth ||= []).push(p.id);NX.Elite?.tag(w,p,owner);healthy.push(p);
        }
        used.add(p.id);matchIds[i]=p.id;emergency.push(p.id);
      }
      // The first pass may have enlarged the eligible pool. Select from the
      // complete list in slot order, exactly as a second preview would.
      if(healthy.length!==initialCount){
        used.clear();for(const id of L.slots)if(id&&w.players[id])used.add(id);
        emergency.length=0;
        for(let i=0;i<L.slots.length;i++){
          if(L.slots[i]&&w.players[L.slots[i]])continue;
          const pos=slots[i][0];
          const p=healthy.filter(p=>!used.has(p.id)&&(pos==='GK')===(p.pos==='GK'))
            .sort((a,b)=>M.ratingAt(b,pos)-M.ratingAt(a,pos))[0];
          used.add(p.id);matchIds[i]=p.id;emergency.push(p.id);
        }
      }
      delete w._names;
    }
    const bench=L.bench.filter(id=>w.players[id]&&!used.has(id));
    const gp = id => (NX.Gear && opts.gearCtx ? NX.Gear.geared(w, w.players[id], opts.gearCtx) : w.players[id]); // 装备加成只在比赛中临时叠加
    const kit = NX.TaoBao.kit(w, c);
    return { id: c.id, name: c.name, short: c.short, colors: kit ? (opts.away ? kit.away : kit.home) : c.colors, players: matchIds.map(gp), bench: bench.slice(0, 9).map(gp), emergency,
      formation: c.formation, slots, tactics: c.tactics, captain: L.captain, pk: L.pk, fk: L.fk, ck: L.ck, mgr: mgrMods(w, c), ctrl: ctrl || 'ai', reactPolicy: c.reactPolicy || 'balanced' };
  }
  function strength(w, c) { const L = validateLineup(w, c); return Math.round(avg(L.slots.map((id,i) => M.ratingAt(w.players[id],formationSlots(c)[i][0])))); }

  // ---------- 财政 ----------
  function book(c, kind, key, amt) {
    const S = c.fin.season[kind]; S[key] = (S[key] || 0) + amt;
    const wk = c.fin.cur || (c.fin.cur = { income: {}, expense: {} });
    wk[kind][key] = (wk[kind][key] || 0) + amt;
  }
  function assignSponsor(w, c, rng) {
    const names = ['Helix Dynamics', 'NovaTel', 'Quantum Air', 'Aegis Bank', 'Orbit Motors', 'Cyan Energy', 'Vector Labs', 'Zenith Mobile', 'Polaris Foods', 'Ion Sportswear'];
    c.sponsor = { economyVersion:2,name: rng.pick(names), weekly: Math.round(Math.pow(c.reputation, 2) * 28*.55 / 100) * 100, until: w.year + rng.int(1, 3) };
  }
  const TV = [9e5, 3e5, 9e4, 3.6e4];
  function tierOf(w, c) { const L = w.leagues.find(l => l.id === c.league); return L ? L.tier : 3; }
  function weeklyFinance(w, c, homeMatch) {
    const t = tierOf(w, c);
    c.fin.cur = { income: {}, expense: {} };
    if (homeMatch) {
      const demand = clamp(c.fans / (c.capacity * 12) + c.reputation / 160 + (c.formIdx || 0) * 0.05, 0.15, 1);
      const att = Math.round(c.capacity * demand);
      c.lastAttendance = att;
      if(w.mode!=='national') NX.Boss.record(c,'attendance',att);
      book(c, 'income', 'tickets', Math.round(att*c.ticketPrice*(t===0?.82:.94)));
    }
    book(c, 'income', 'tv', Math.round(TV[t] * (c.real ? 1.2 : 1) * (c.id === w.userClub && w.mode !== 'national' ? 1.08 : 1)));
    if (c.sponsor) book(c, 'income', 'sponsor', Math.round(c.sponsor.weekly * (1 + (sr(w, c, 'commercial') - 50) / 200)));
    book(c, 'income', 'merch', Math.round(c.fans * 0.008 * (1 + c.facilities.commercial * 0.15) * (1 + (sr(w, c, 'commercial') - 50) / 250) * (1 + (NX.TaoBao.kit(w, c)?.merch || 0) + NX.Boss.benefit(c,'merch') + NX.Boss.benefit(c,'market')+(NX.Development?.benefit(w,c,'merch')||0))));
    if (NX.Boss.benefit(c,'media')) book(c,'income','bossMedia',Math.round(c.fin.cur.income.tv*NX.Boss.benefit(c,'media')));
    // 租借：借入方按比例支付工资，原俱乐部承担约定份额
    const wages = c.squad.reduce((a, id) => { const p = w.players[id]; return a + (p.wage || 0) * (p.loan && p.loan.to === c.id ? 1 - (p.loan.share || 0) : 1); }, 0) + (c.loanOut || []).reduce((a, id) => { const p = w.players[id]; return a + (p && p.loan && p.loan.from === c.id ? (p.wage || 0) * (p.loan.share || 0) : 0); }, 0) + c.youth.length * 300;
    const staffW = Object.values(c.staff).concat(c.scoutTeam || []).reduce((a, id) => a + ((w.staff[id] || {}).wage || 0), 0);
    book(c, 'expense', 'wages', wages); book(c, 'expense', 'staff', staffW);
    const finRed = 1 - clamp((sr(w, c, 'finance') - 40) / 300, 0, 0.18) - staffImpact(w,c).maintenance;
    const fl = Object.values(c.facilities).reduce((a, b) => a + b, 0);
    book(c, 'expense', 'maintenance', Math.round(fl * 9000 * (1 + (3 - t) * 0.4) * finRed * (1-NX.Boss.benefit(c,'operations'))*(1-(NX.Development?.benefit(w,c,'maintenance')||0))));
    const stadiumUpkeep = NX.TaoBao.upkeep(c);
    if (stadiumUpkeep) book(c, 'expense', 'stadiumUpkeep', stadiumUpkeep);
    book(c, 'expense', 'youth', c.facilities.youth * 6000);
    book(c, 'expense', 'scouting', Math.round(4000 + sr(w, c, 'scout') * 60));
    if (c.debt > 0) book(c, 'expense', 'interest', Math.round(c.debt * 0.05 / 52 * finRed));
    // 难度：只作用于玩家俱乐部的收入/成本（AI 俱乐部按标准经济运行，避免扭曲世界平衡）
    if (NX.Diff && c.id === w.userClub) { const d=NX.Diff.get(w);for(const kind of ['income','expense'])for(const k of Object.keys(c.fin.cur[kind])){if(kind==='expense'&&k==='wages')continue;const before=c.fin.cur[kind][k],after=Math.round(before*(kind==='income'?d.income:d.costs));c.fin.cur[kind][k]=after;c.fin.season[kind][k]=(c.fin.season[kind][k]||0)+after-before;}if(d.infinite)c.money=Math.max(c.money,9e11); }
    const sum = entries => Object.values(entries).reduce((a, b) => a + b, 0);
    c.money += sum(c.fin.cur.income) - sum(c.fin.cur.expense);
    if(w.mode!=='national') {
      NX.Boss.record(c,'sales',c.fin.cur.income.merch);
      NX.Boss.finance(w,c);
    }
    NX.Ownership.weekly(w, c);
    const inc = sum(c.fin.cur.income), exp = sum(c.fin.cur.expense);
    c.fin.week.push({ y: w.year, wk: w.week, inc, exp });
    if (c.fin.week.length > 60) c.fin.week.shift();
    // 球迷自然增长
    c.fans = Math.max(1000, Math.round(c.fans * (1 + (c.formIdx || 0) * 0.002 + (sr(w, c, 'pr') - 50) / 40000)));
    return inc - exp;
  }

  function finalizeWeek(w,c){const row=c.fin?.week?.at(-1);if(row?.y!==w.year||row.wk!==w.week)return;const sum=o=>Object.values(o||{}).reduce((a,b)=>a+b,0);const totals={year:w.year,inc:sum(c.fin.season.income),exp:sum(c.fin.season.expense)},base=c.fin.weekBase;row.inc=base?.year===w.year?Math.max(0,totals.inc-base.inc):sum(c.fin.cur.income);row.exp=base?.year===w.year?Math.max(0,totals.exp-base.exp):sum(c.fin.cur.expense);c.fin.weekBase=totals;}

  // ---------- 成长 / 训练 ----------
  const GROW_KEYS = { A: ['fin', 'pow', 'lsh', 'dri', 'ctl', 'agi', 'cmp', 'acc', 'spd', 'spa', 'vis'], M: ['spa', 'lpa', 'vis', 'crs', 'dri', 'ctl', 'cmp', 'tkl', 'int', 'sta'], D: ['tkl', 'mrk', 'int', 'awr', 'str', 'hea', 'spa', 'acc', 'bal'], G: ['div', 'ref', 'han', 'gpo', 'out', 'kic'] };
  const PHYS = ['acc', 'spd', 'sta', 'str', 'agi', 'bal'];
  const COACH_FOR = k => (['div', 'ref', 'han', 'gpo', 'out', 'kic'].includes(k) ? 'gk' : ['tkl', 'mrk', 'int', 'awr', 'str', 'hea', 'bal', 'sta'].includes(k) ? 'defense' : 'attack');
  function addXP(w, c, p, key, amt) {
    if (p.sub[key] == null) return 0;
    const cap=Math.min(p.cap||99,p.pot+(NX.ArchiveMarket?.ordinary(w,p)?1:4));
    const coach = c ? sr(w, c, COACH_FOR(key)) : 50;
    amt *= 1 + (coach - 50) / 120;
    if (NX.Diff && c && c.id === w.userClub && amt > 0) amt *= NX.Diff.get(w).growth;
    if (p.ovr >= p.pot && amt > 0) amt *= 0.25; // 达到潜力后几乎停滞
    p.xp[key] = (p.xp[key] || 0) + amt;
    let changed = 0;
    while (p.xp[key] >= 1 && p.sub[key] < cap) { p.xp[key] -= 1; p.sub[key]++; changed++; }
    while (p.xp[key] <= -1 && p.sub[key] > 10) { p.xp[key] += 1; p.sub[key]--; changed--; }
    if (p.sub[key] >= cap && p.xp[key] > 0) p.xp[key] = 0;
    return changed;
  }
  function weeklyGrowth(w, p, c, rng) {
    if (p.retired) return;
    const age = p.age;
    const gap = Math.max(0, p.pot - p.ovr);
    const curve = { early: -2, late: 2, normal: 0, steady: 0 }[p.growth || 'normal'];
    let rate;
    const a = age - curve;
    if (a <= 21) rate = 0.06 + gap * 0.022; else if (a <= 24) rate = 0.03 + gap * 0.016; else if (a <= 28) rate = gap * 0.01; else rate = 0;
    rate *= (0.7 + (p.professionalism || 50) / 160) * (p.ovr>=90?.45:p.ovr>=85?.75:1);
    if (c) {
      rate *= 1 + (c.facilities.training - 1) * 0.08+(NX.Development?.benefit(w,c,'growth')||0)+(p.youth?(NX.Development?.benefit(w,c,'youth')||0):0);
      if(c.id===w.userClub)rate*=1+(NX.Supply?.effect(w,'train')||0)*.025+(c.estateBoost?.train||0)+(p.youth?(c.estateBoost?.youth||0)*.03:0);
      const h = staffOf(w, c, 'head'); if (h && h.skill === 'mgr_youth' && age <= 21) rate *= 1.35;
      if (p.youth) rate *= 1 + (sr(w, c, 'youthCoach') - 50) / 100 + (c.facilities.youth - 1) * 0.06 + staffProject(w,c,'youthCoach')*.15;
    }
    if(NX.ArchiveMarket?.ordinary(w,p))rate*=p.ovr>=85?.45:.70;else if(p.real&&w.classic&&age<26)rate*=1.20;
    const mins = p.stats.minsRecent || 0;
    rate *= NX.Crossroads.develop(w,p,c,mins); rate *= 0.75 + Math.min(1, mins / 90) * 0.5;
    const fam = M.FAMILY[p.pos];
    const keys = GROW_KEYS[fam];
    if (rate > 0) addXP(w, c, p, keys[rng.int(0, keys.length - 1)], rate * 3.2);
    // 衰退：身体属性先下降，经验/判断仍保留
    const decl = a >= 31 ? (a - 30) * 0.05 : 0;
    if (decl > 0) { addXP(w, null, p, rng.pick(PHYS.filter(k => p.sub[k] != null).concat(p.pos === 'GK' ? ['ref', 'div'] : [])), -decl * 2.4); if (a >= 33 && rng.chance(0.3)) addXP(w, null, p, 'cmp', 0.3); }
    const before = p.ovr;
    M.recompute(p);
    if (p.ovr !== before) afterChange(w, p, rng);
    p.stats.minsRecent = 0;
  }
  function afterChange(w, p, rng) {
    const r = M.rarityOf(p.ovr);
    const idx = id => M.RARITY.findIndex(x => x.id === id);
    if (idx(r.id) > idx(p.maxRarity || 'COMMON')) {
      p.maxRarity = r.id;
      if (idx(r.id) >= 2) NX.News.add(w, 'player', `${p.name} 稀有度提升至「${r.cn}」`, `评分达到 ${p.ovr}，获得新的稀有度认证。`, { player: p.id });
    }
    p.rarity = idx(r.id) > idx(p.rarity) ? r.id : p.rarity;
    if (NX.Skills.ensureSkills(p, rng)) NX.News.add(w, 'player', `${p.name} 觉醒独家技能「${NX.Skills.get(p.skills[p.skills.length - 1]).name}」`, `达到 ${p.ovr} 评分后，原创技能机制已真实接入比赛引擎。`, { player: p.id });
    if (p.hiddenSkill && !p.hiddenAwake && p.ovr >= 72) { p.hiddenAwake = true; p.skills.push(p.hiddenSkill); p.hiddenSkill = null; NX.News.add(w, 'player', `隐藏天赋觉醒：${p.name}`, `${p.name} 解锁隐藏技能「${NX.Skills.get(p.skills[p.skills.length - 1]).name}」。`, { player: p.id }); }
    p.value = M.value(p);
  }
  // 训练小游戏结果 → 子属性经验（含每日次数、收益衰减、疲劳、潜力限制）
  const TRAIN_MAP = {
    shoot: ['fin', 'lsh', 'pow'], passnet: ['spa', 'lpa', 'vis'], dribble: ['dri', 'agi', 'ctl'], sprint: ['acc', 'spd', 'sta'],
    defend: ['tkl', 'gpo', 'int', 'awr'], physical: ['str', 'bal', 'hea'], keeper: ['ref', 'div', 'han'], freekick: ['lsh', 'crs', 'cmp'], penalty: ['pen', 'cmp'], tactic: ['vis', 'awr', 'cmp'],
  };
  // FUN FIRST：普通成绩也能获得合理收益（S+150% S135% A120% B100% C85% D70%）
  const GRADE = [[0.92, 'S+', 1.5], [0.8, 'S', 1.35], [0.65, 'A', 1.2], [0.5, 'B', 1.0], [0.32, 'C', 0.85], [0, 'D', 0.7]];
  function grade(score01) { for (const g of GRADE) if (score01 >= g[0]) return { g: g[1], mult: g[2] }; return { g: 'D', mult: 0.7 }; }
  const DAILY_LIMIT = 3;
  function applyTraining(w, c, p, game, score01) {
    const key = w.year * 100 + w.week;
    if (p.trainWeek !== key) { p.trainWeek = key; p.trainCount = 0; }
    if (p.trainCount >= DAILY_LIMIT) return { ok: false, why: `本周训练次数已达上限（${DAILY_LIMIT}次）` };
    if (p.injury>0) return {ok:false,why:"正在康复，暂时不能参加高强度训练"};
    if ((p.fitness ?? 100) < 35) return { ok: false, why: '体能过低，需要休息' };
    if (!TRAIN_MAP[game] || !TRAIN_MAP[game].some(k => p.sub[k] != null)) return { ok: false, why: '该训练项目不适用于此球员的位置' };
    const g = grade(score01);
    const decay = [1, 0.6, 0.35][p.trainCount];
    p.trainCount++;
    const effects=c?staffEffects(w,c):{training:1,physical:1,fatigue:1,injurySafety:1,morale:0};
    const fatigue = Math.round((8 + p.trainCount * 3)*effects.fatigue);
    const beforeFit=p.fitness??100;
    p.fitness = clamp(beforeFit - fatigue, 0, 100);
    const keys = TRAIN_MAP[game].filter(k => p.sub[k] != null);
    const gains = {};
    const before = p.ovr;
    let tk = (NX.Diff && c && c.id === w.userClub ? NX.Diff.get(w).train : 1) * (p._autoK || 1);
    // 训练读取当前球鞋：舒适度高 +5%，舒适度很差 −5%
    if (c && c.id === w.userClub && w.collect && w.collect.assets && w.collect.assets.gym) tk *= 1 + Math.min(2, w.collect.assets.gym) * 0.03; // 拍得的二手训练设备
    if (c) tk *= 1 + NX.TaoBao.training(c, game);
    const gi = NX.Gear && w.gear && NX.Gear.itemOf(w, p); if (gi) { const P = NX.Gear.prod(w, gi.sku); if (P) tk *= P.comfort >= 80 ? 1.05 : P.comfort < 40 ? 0.95 : 1; }
    for (const k of keys) { const amt = 0.55 * g.mult * decay * tk * effects.training * (c?1+.20*staffProject(w,c,COACH_FOR(k)):1) * (PHYS.includes(k)?effects.physical:1) * (p.ovr>=90?.8:1); const d = addXP(w, c, p, k, amt); gains[k] = { amt: Math.round(amt * 100) / 100, up: d }; }
    M.recompute(p); if (p.ovr !== before) afterChange(w, p, new NX.RNG(p.id + key));
    const risk=clamp((45-p.fitness)/500,0,.06)*effects.injurySafety;
    const hurt=new NX.RNG('train-safety:'+p.id+':'+key+':'+p.trainCount).chance(risk);
    if(hurt){p.injury=1;p.rehabProgress=0;}
    const moraleGain=hurt?-3:Math.min(effects.morale,Math.max(0,100-(p.morale??70)));
    p.morale=clamp((p.morale??70)+moraleGain,0,100);
    return { ok: true, grade: g.g, gains, fatigue, decay, risk, hurt, moraleGain, left: DAILY_LIMIT - p.trainCount, ovrBefore: before, ovrAfter: p.ovr };
  }
  function autoTrain(w, c, p, gameId) { // 自动训练：按 B 级结算，再乘以教练系数（80%–110%）
    const fam = M.FAMILY[p.pos]; const game = gameId || (fam === 'G' ? 'keeper' : fam === 'D' ? 'defend' : fam === 'M' ? 'passnet' : 'shoot');
    // 自动训练：按教练能力获得约 80%–110% 的基础收益
    const coach = sr(w, c, fam === 'G' ? 'gk' : fam === 'D' ? 'defense' : 'attack');
    p._autoK = 0.8 + clamp((coach - 40) / 50, 0, 1) * 0.3;
    try { return applyTraining(w, c, p, game, 0.5); } finally { p._autoK = 1; }
  }

  // ---------- 青训 ----------
  const Youth = {
    scoutRange(p, scoutRating, rng) {
      const width = Math.max(2, Math.round(28 - scoutRating / 4));
      const r = rng || new NX.RNG('pot:' + p.id + ':' + scoutRating);
      const center = p.pot + Math.round(r.normal(0, width / 4));
      return [clamp(center - Math.round(width / 2), p.ovr, 99), clamp(center + Math.round(width / 2), p.ovr, 99)];
    },
    intake(w, c, rng) {
      const t = tierOf(w, c);
      const n = (c.id === w.userClub ? 3 + c.facilities.youth : 2 + Math.round(c.facilities.youth / 2)) + (c.youthBoost ? 4 : 0) + Math.round((sr(w, c, 'youthHead') - 50) / 20)+staffImpact(w,c).intakeProject;
      const q = NX.World.TIERS[t].ovr + c.facilities.youth * 3 + (sr(w, c, 'youthHead') - 50) / 6 - 6;
      const before = c.youth.length;
      NX.World.genYouth(w,rng,c,Math.max(2,w.classic&&c.id!==w.userClub&&!c.eliteAI?Math.round(n*.65):n),q);
      const fresh = c.youth.slice(before).map(id => w.players[id]);
      fresh.forEach(p => { p.potScout = Youth.scoutRange(p, staffImpact(w,c).scouting); });
      const star = fresh.sort((a, b) => b.pot - a.pot)[0];
      if (star && star.pot >= 88) NX.News.add(w, 'youth', `青训天才现身：${star.name}`, `${c.name} 的青训营迎来一名备受瞩目的 ${star.age} 岁 ${M.POS_CN[star.pos]}，球探评估潜力区间 ${star.potScout[0]}-${star.potScout[1]}。`, { club: c.id, player: star.id });
      return fresh;
    },
    promote(w, c, pid) {
      const p = w.players[pid]; if (!p || !p.youth || p.club !== c.id) return { ok: false, why: '无效青训球员' };
      if (c.squad.length >= 32) return { ok: false, why: '一线队人数已满（32人）' };
      c.youth.splice(c.youth.indexOf(pid), 1); c.squad.push(pid);
      if (/毕尔巴鄂竞技|Athletic (?:Club|Bilbao)/i.test(c.name)) p.basqueEligible = true;
      p.youth = false; p.level = null; p.wage = Math.max(1000, M.wageFor(p)); p.contractEnd = w.year + 3;
      if (c.id === w.userClub || p.pot >= 85) NX.News.add(w, 'youth', `${c.name} 提拔青训球员 ${p.name}`, `${p.age} 岁的 ${M.POS_CN[p.pos]} 正式升入一线队。`, { club: c.id, player: p.id });
      return { ok: true };
    },
    release(w, c, pid) { const i = c.youth.indexOf(pid); if (i < 0) return { ok: false }; c.youth.splice(i, 1); const p = w.players[pid]; p.club = null; p.youth = false; w.freeAgents.push(pid); p.contractEnd = null; return { ok: true }; },
  };
  NX.Youth = Youth;
  NX.Club = { sponsorGoals, claimSponsorGoal, STAFF_ROLES, ROLE, ATTR_KEYS, ATTR_CN, staffRating, staffOf, sr, staffEffects, staffImpact, staffProject, staffPower, staffEffectText, recoverPlayer, FAC, facilityCost, upgradeFacility, autoLineup, validateLineup, teamSpec, strength, available, formationSlots, book, assignSponsor, weeklyFinance, finalizeWeek, weeklyGrowth, addXP, afterChange, applyTraining, autoTrain, TRAIN_MAP, grade, DAILY_LIMIT, tierOf, mgrMods };
})(globalThis.NX = globalThis.NX || {});


