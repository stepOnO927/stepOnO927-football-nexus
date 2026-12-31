// 赛季系统：赛程、联赛积分榜、杯赛、周推进、赛季末结算（升降级/颁奖/老化/退役/新球员）
(function (NX) {
  'use strict';
  const { clamp, avg } = NX.U;
  const LEAGUE_WEEKS = 26, END_WEEK = 27;
  const CUP_WEEKS = [3, 7, 11, 15, 19, 23];
  const CUP_NAMES = ['第一轮', '1/16决赛', '1/8决赛', '1/4决赛', '半决赛', '决赛'];
  const CONTINENTAL_WEEKS = [5, 9, 13, 18, 22];
  const CONTINENTAL_ROUNDS = ['小组赛第 1 轮', '小组赛第 2 轮', '小组赛第 3 轮', '半决赛', '决赛'];
  function continentalInit(w, rng) {
    const top = w.leagues[0].clubs.slice().sort((a, b) => {
      const prev = w.clubs[a].seasons?.at(-1), other = w.clubs[b].seasons?.at(-1);
      return (prev?.pos ?? 99) - (other?.pos ?? 99) || w.clubs[b].reputation - w.clubs[a].reputation;
    }).slice(0, 8);
    if (top.length < 8) return null;
    const draw = rng.shuffle(top.slice());
    const groups = [draw.slice(0, 4), draw.slice(4)];
    const schedules = groups.map(g => roundRobin(g, rng).slice(0, 3));
    return { groups, rounds: schedules[0].map((round, i) => round.concat(schedules[1][i])), table: newTable(draw), results: [], winner: null };
  }
  function continentalTable(cup, group) {
    return cup.groups[group].map(id => ({ id, ...cup.table[id] })).sort((a, b) =>
      b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.id.localeCompare(b.id));
  }
  function continentalAdvance(w) {
    const cup = w.season.continental, round = CONTINENTAL_WEEKS.indexOf(w.week);
    if (!cup || round < 2 || !cup.rounds[round]?.length) return;
    const results = cup.results.filter(x => x.round === round);
    if (results.length !== cup.rounds[round].length) return;
    if (round === 2 && !cup.rounds[3]) {
      const [a, b] = [continentalTable(cup, 0), continentalTable(cup, 1)];
      cup.rounds[3] = [[a[0].id, b[1].id], [b[0].id, a[1].id]];
    }
    if (round === 3 && !cup.rounds[4]) cup.rounds[4] = [results.map(x => x.winner)];
    if (round === 4 && !cup.winner) {
      cup.winner = results[0].winner;
      const club = w.clubs[cup.winner];
      club.continentalTitles = (club.continentalTitles || 0) + 1;
      NX.News.add(w, 'title', `${club.name} 夺得洲际冠军联赛冠军！`, `${w.year} 赛季洲际冠军联赛落幕。`, { club: club.id });
    }
  }
  function fixtureName(f, week) {
    if(f.comp==='europe')return NX.Europe.fixtureName(f);
    if(f.domestic)return f.domestic+' 国内杯赛 · 第 '+(f.round+1)+' 轮';
    if (f.comp === 'continental') return '洲际冠军联赛 · ' + CONTINENTAL_ROUNDS[f.round];
    if (f.comp === 'cup') return 'NEXUS 杯 · ' + CUP_NAMES[f.round];
    return '联赛第 ' + (f.leagueRound ?? week) + ' 轮';
  }
  const WINDOWS = [[0, 4], [13, 15]];
  function inWindow(w) { return NX.Classic.windows(w).some(([a, b]) => w.week >= a && w.week <= b); }

  function roundRobin(ids, rng) {
    const t = ids.slice(); rng.shuffle(t);
    if (t.length % 2) t.push(null);
    const n = t.length, rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const games = [];
      for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; if (a && b) games.push(r % 2 ? [b, a] : [a, b]); }
      rounds.push(games);
      t.splice(1, 0, t.pop());
    }
    return rounds.concat(rounds.map(g => g.map(([a, b]) => [b, a])));
  }
  function newTable(ids) { const t = {}; ids.forEach(id => { t[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }; }); return t; }
  function init(w) {
    if(w.classic){NX.Heritage.ensure(w);NX.Europe.ensureRealClubs(w);NX.Elite.ensure(w);NX.Classic.normalizeRegional(w);NX.ArchiveMarket.balance(w);NX.ArchiveMarket.intake(w);}
    const rng = new NX.RNG(w.seed + ':season:' + w.year);
    w.week = 0;
    w.season = { year: w.year, fixtures: {}, tables: {}, results: [], scorers: {}, cup: null, played: {} };
    if(w.classic)w.season.leagueCalendar={};
    for (const L of w.leagues) {
      let rounds=roundRobin(L.clubs,rng);
      // A custom small regional league plays extra balanced home/away cycles;
      // other shorter divisions are spread over the complete domestic calendar.
      if(w.classic&&!NX.Classic.domestic.some(x=>x[0]===L.country)&&L.clubs.length>=2&&rounds.length<20){
        const cycle=rounds;while(rounds.length<20&&rounds.length+cycle.length<=NX.Classic.leagueWeeks.length)rounds=rounds.concat(cycle);
      }
      w.season.fixtures[L.id]=rounds;w.season.tables[L.id]=newTable(L.clubs);
      if(w.classic)w.season.leagueCalendar[L.id]=rounds.map((_,i)=>NX.Classic.leagueWeeks[Math.round(i*(NX.Classic.leagueWeeks.length-1)/Math.max(1,rounds.length-1))]);
    }
    // 杯赛：顶级8队首轮轮空
    const all = w.leagues.flatMap(L => L.clubs);
    const seeds = w.leagues[0].clubs.slice().sort((a, b) => w.clubs[b].reputation - w.clubs[a].reputation).slice(0, 8);
    const rest = rng.shuffle(all.filter(id => !seeds.includes(id)));
    const r1 = []; for (let i = 0; i < rest.length; i += 2) r1.push([rest[i], rest[i + 1]]);
    w.season.cup = { name: 'NEXUS 杯', rounds: [r1], byes: seeds, results: [], winner: null };
    if (w.classic) {
      w.season.domestic = NX.Classic.cupInit(w,rng);
      w.season.europe = NX.Europe.init(w);
    } else if (w.mode !== 'national') w.season.continental = continentalInit(w, new NX.RNG(w.seed + ':continental:' + w.year));
    for (const c of Object.values(w.clubs)) { c.fin.season = { income: {}, expense: {} }; }
    for (const p of Object.values(w.players)) { p.stats = { apps: 0, goals: 0, assists: 0, cs: 0, rsum: 0, yel: 0, minsRecent: 0 }; }
    NX.Development?.startSeason(w);
    NX.Crossroads.intake(w);
  }
  function table(w, lid) {
    const T = w.season.tables[lid];
    const rows=Object.entries(T).map(([id,r])=>({id,gd:r.gf-r.ga,...r}));
    const country=w.leagues.find(l=>l.id===lid)?.country, direct={};
    if(w.classic&&(country==='ESP'||country==='ITA')){
      const points={};
      for(const row of rows)(points[row.pts]||=[]).push(row.id);
      const buckets=Object.values(points).filter(ids=>ids.length>1).map(ids=>({ids:new Set(ids),pairs:{},score:{}}));
      for(const m of w.season.results){
        if(m.comp!=='league')continue;
        const group=buckets.find(g=>g.ids.has(m.h)&&g.ids.has(m.a));
        if(!group)continue;
        const key=[m.h,m.a].sort().join(':');group.pairs[key]=(group.pairs[key]||0)+1;
        const H=group.score[m.h]||=[0,0],A=group.score[m.a]||=[0,0];
        H[0]+=m.hs>m.as?3:m.hs===m.as?1:0;A[0]+=m.as>m.hs?3:m.as===m.hs?1:0;
        H[1]+=m.hs-m.as;A[1]+=m.as-m.hs;
      }
      for(const group of buckets)if(Object.values(group.pairs).filter(n=>n===2).length===group.ids.size*(group.ids.size-1)/2)Object.assign(direct,group.score);
    }
    return rows.sort((a,b)=>b.pts-a.pts||(direct[b.id]?.[0]||0)-(direct[a.id]?.[0]||0)||
      (direct[b.id]?.[1]||0)-(direct[a.id]?.[1]||0)||b.gd-a.gd||b.gf-a.gf||w.clubs[a.id].name.localeCompare(w.clubs[b.id].name)||a.id.localeCompare(b.id));
  }
  function weekFixtures(w, week = w.week) {
    const out = [];
    if(w.classic){
      out.push(...(w.season.europe?.schedule.filter(f=>f.week===week)||[]),...NX.Classic.cupFixtures(w,week));
      for(const L of w.leagues){
        const round=(w.season.leagueCalendar?.[L.id]||NX.Classic.leagueWeeks).indexOf(week);
        if(round>=0)(w.season.fixtures[L.id]?.[round]||[]).forEach(([home,away],i)=>
          out.push({key:`L:${L.id}:${week}:${i}`,comp:'league',lid:L.id,home,away,week,leagueRound:round+1}));
      }
      return out;
    }
    if (week >= 1 && week <= LEAGUE_WEEKS) for (const L of w.leagues) (w.season.fixtures[L.id][week - 1] || []).forEach(([h, a], i) => out.push({ key: `L:${L.id}:${week}:${i}`, comp: 'league', lid: L.id, home: h, away: a }));
    const ci = CUP_WEEKS.indexOf(week);
    if (ci >= 0 && w.season.cup.rounds[ci]) w.season.cup.rounds[ci].forEach(([h, a], i) => out.push({ key: `C:${ci}:${i}`, comp: 'cup', round: ci, home: h, away: a }));
    const continental = w.season.continental, round = CONTINENTAL_WEEKS.indexOf(week);
    if (continental && round >= 0 && continental.rounds[round]) continental.rounds[round].forEach(([home, away], i) => {
      out.push({ key: `EU:${round}:${i}`, comp: 'continental', round, home, away });
    });
    return out;
  }
  function userFixtures(w) { return weekFixtures(w).filter(f => (f.home === w.userClub || f.away === w.userClub) && !w.season.played[f.key]); }
  // 人物关系 → 比赛默契：本队关系值 ≥60 的好友/师徒同时在场时获得“默契搭档”加成（最多 6 对）
  function relBonds(w, f) {
    const out = Object.assign({}, w.bonds || {});
    if (!w.rel || !(f.home === w.userClub || f.away === w.userClub)) return out;
    const c = w.clubs[w.userClub]; const on = new Set(c && c.lineup ? c.lineup.slots : []);
    const pairs = Object.entries(w.rel.e).filter(([k, e]) => (e.type === 'friend' || e.type === 'mentor') && e.v >= 60 && k.split('|').every(id => on.has(id))).sort((a, b) => b[1].v - a[1].v).slice(0, 6); // 首发中关系最好的 6 对
    for (const [k, e] of pairs) out[k] = { active: true, name: e.type === 'friend' ? '好友默契' : '师徒默契' };
    return out;
  }
  function matchSpec(w, f, ctrlHome, ctrlAway) {
    if(['europe','continental'].includes(f.comp)){ctrlHome='ai';ctrlAway='ai';}
    if (NX.Life) NX.Life.apply(w, f); // 客场出行与酒店对体能/士气的影响
    const hc = NX.Classic.clubRotation(w,w.clubs[f.home],f), ac = NX.Classic.clubRotation(w,w.clubs[f.away],f);
    const aggregate=f.comp==='europe'?NX.Europe.aggregate(w.season.europe,f):null;
    // 天气由比赛决定（确定性），场地类型由主队球场决定；两者共同影响球鞋效果
    const WX = [['clear', '晴朗', 55], ['rain', '雨天', 18], ['wind', '大风', 12], ['snow', '雪天', 5], ['night', '夜场灯光', 10]];
    let hv = NX.hashStr(f.key + ':' + w.year) % 100, wx = WX[0]; for (const x of WX) { if (hv < x[2]) { wx = x; break; } hv -= x[2]; }
    const weather = { id: wx[0], cn: wx[1] };
    const gearCtx = { surface: NX.Gear ? NX.Gear.pitchOf(w, hc) : 'FG', weather: weather.id };
    const ref = w.referees[Object.keys(w.referees)[NX.hashStr(f.key + w.year) % Object.keys(w.referees).length]];
    const br = w.discipline && w.discipline.bribes[f.key];
    const home = NX.LivingWorld.prepareMatch(w, hc, ac, NX.Club.teamSpec(w, hc, ctrlHome, { gearCtx }));
    const away = NX.LivingWorld.prepareMatch(w, ac, hc, NX.Club.teamSpec(w, ac, ctrlAway, { gearCtx, away: true }));
    return { reports:NX.Glory?.reports(w,f), ref: NX.Referee ? NX.Referee.normalize(ref) : null, rules: (w.settings && w.settings.rules) || 'modern', refBias: br && !br.refused ? { team: br.team, k: br.k } : null, weather, surface: gearCtx.surface, home, away, seed: `${w.seed}:${w.year}:${f.key}`, knockout: f.comp === 'cup' || f.comp === 'continental' && f.round >= 3 || !!f.knockout || !!aggregate, aggregate, refStrict: ref.strict, refName: ref.name, difficulty: (NX.Diff ? NX.Diff.get(w).matchAI : w.settings.difficulty) || 'normal', injuryK: NX.Diff && (f.home === w.userClub || f.away === w.userClub) ? NX.Diff.get(w).injury : 1, userClub: w.userClub, neutral: !!f.neutral || f.comp === 'cup' && f.round === 5 || f.comp === 'continental' && f.round >= 3, dynBonds: relBonds(w, f) };
  }
  function simFixture(w, f) {
    const S = NX.Match.create(matchSpec(w, f));
    S.fast = true;
    NX.Match.simulate(S);
    return S;
  }
  // 将一场比赛结果写入世界（积分榜、统计、伤病、停赛、羁绊、纪录、新闻）
  function afterFitness(p,ps,quick){
    const start=p.fitness??100;
    if(!(ps.st.mins>0))return start;
    // Match stamina drains during every action. Between matches carry a
    // minute-scaled load comparable to Classic's six 15-minute phases.
    const minutes=clamp(ps.st.mins,0,125);
    const used=Math.max(0,start-ps.stamina);
    const load=quick?used:Math.min(minutes*.4,minutes*.22+used*.11);
    return Math.min(start,clamp(Math.round(start-load),20,100));
  }
  function applyResult(w, f, S, rng) {
    if (w.season.played[f.key]) return;
    // Consume only suspensions that existed before this fixture. New cards apply to the next match.
    const userClub=w.clubs[w.userClub],unavailable=userClub?.squad.filter(id=>w.players[id]?.injury>0||w.players[id]?.ban>0)||[];
    NX.Suspensions.serve(w,f);
    NX.LivingWorld.recordMatch(w, S);
    NX.Dynasty?.recordMatch(w,f,S);
    w.season.played[f.key] = { h: S.teams[0].score, a: S.teams[1].score, pens: S.result.pens };
    NX.Discipline?.settlePrediction(w,f,S);
    const hc = w.clubs[f.home], ac = w.clubs[f.away];
    const hs = S.teams[0].score, as = S.teams[1].score;
    NX.Glory?.result(w,f,S);
    const userSide = f.home === w.userClub ? 0 : f.away === w.userClub ? 1 : -1;
    if (w.mode !== 'national') NX.Boss.matchResult(w, f, S);
    if (userSide >= 0) NX.Theychat.recordMatch(w, S.teams[userSide].startingPlayers||[], S.weather,{key:w.year+':'+f.key,stats:(S._quick?S._ps:NX.Match.playerStats(S)).filter(ps=>ps.team===userSide),unavailable});
    if (userSide >= 0 && w.mode !== 'national') {
      const knockout = f.comp === 'cup' || f.comp === 'continental' && f.round >= 3 || !!f.knockout || f.comp === 'europe' && f.stage === 'knockout' && f.leg === 1;
      const won = knockout ? S.result.winner === userSide : userSide === 0 ? hs > as : as > hs;
      NX.Ownership.matchBonus(w, w.clubs[w.userClub], f.comp, won, !knockout && hs === as);
    }
    w.season.results.push({ key: f.key, comp: f.comp, wk: w.week, h: f.home, a: f.away, hs, as, pens: S.result.pens });
    NX.MatchReplay.record(w,f,S);
    if (w.season.results.length > (w.classic?9000:1200)) w.season.results.shift();
    if (f.comp === 'continental') {
      w.season.continental.results.push({ round: f.round, h: f.home, a: f.away, hs, as, pens: S.result.pens, winner: S.result.winner === 0 ? f.home : S.result.winner === 1 ? f.away : null });
    }
    if (f.comp === 'league' || f.comp === 'continental' && f.round < 3) {
      const T = f.comp === 'league' ? w.season.tables[f.lid] : w.season.continental.table;
      const H = T[f.home], A = T[f.away];
      H.p++; A.p++; H.gf += hs; H.ga += as; A.gf += as; A.ga += hs;
      if (hs > as) { H.w++; A.l++; H.pts += 3; H.form.push('W'); A.form.push('L'); }
      else if (hs < as) { A.w++; H.l++; A.pts += 3; H.form.push('L'); A.form.push('W'); }
      else { H.d++; A.d++; H.pts++; A.pts++; H.form.push('D'); A.form.push('D'); }
      if (H.form.length > 5) H.form.shift(); if (A.form.length > 5) A.form.shift();
    } else if (f.domestic) {
      NX.Classic.cupResult(w,f,S);
    } else if (f.comp === 'cup') {
      w.season.cup.results.push({ round: f.round, h: f.home, a: f.away, hs, as, pens: S.result.pens, winner: S.result.winner === 0 ? f.home : f.away });
    }
    [hc, ac].forEach((c, i) => { const won = S.result.winner === i, lost = S.result.winner === 1 - i; c.formIdx = clamp((c.formIdx || 0) * 0.7 + (won ? 1 : lost ? -1 : 0) * 0.3, -1, 1); });
    if (NX.World2 && !S._quick) NX.World2.afterMatchXP(w, S); // 独家技能经验
    // 年度颁奖素材：本场最佳进球（距离最远）与最佳扑救（被扑出射门的 xG 最高）
    if (S.hl) { const H = w.season.hl || (w.season.hl = { goal: null, save: null }); for (const g of S.hl.goals) if (!H.goal || g.dist > H.goal.dist) H.goal = Object.assign({ week: w.week, fx: f.key }, g); for (const s of S.hl.saves) if (!H.save || s.xg > H.save.xg) H.save = Object.assign({ week: w.week, fx: f.key }, s); }
    NX.Crossroads.fixture(w,f,S);
    // 球员统计
    for (const ps of (S._quick?S._ps:NX.Match.playerStats(S))) {
      const p = w.players[ps.pid]; if (!p) continue;
      const club = ps.team === 0 ? hc : ac;
      if (ps.st.mins > 0) {
        if(ps.st.goals>0&&p.goalBonus>0&&Number.isFinite(p.goalBonus)){
          const bonus=ps.st.goals*p.goalBonus;
          club.money-=bonus;NX.Club.book(club,'expense','wages',bonus);
        }
        p.stats.apps++; p.stats.goals += ps.st.goals; p.stats.assists += ps.st.assists; p.stats.rsum += ps.st.rating; p.stats.minsRecent = (p.stats.minsRecent || 0) + ps.st.mins;
        if(club.id===w.userClub&&p.career.apps===0&&p.age<=21){
          NX.Crossroads.remember(w,p,'一线队首秀 · '+hc.short+' '+hs+'–'+as+' '+ac.short);
          NX.Theychat.notifyPlayer(w,p.id,'第一次穿这身球衣出场，我会一直记得今天。谢谢你给我机会！');
        }
        p.career.apps++; p.career.goals += ps.st.goals; p.career.assists += ps.st.assists;
        if ((ps.role||p.pos) === 'GK' && S.teams[1 - ps.team].score === 0 && ps.st.mins >= 60) p.stats.cs++;
        if (ps.st.goals) w.season.scorers[p.id] = (w.season.scorers[p.id] || 0) + ps.st.goals;
        p.morale = clamp((p.morale || 70) + (ps.st.rating - 6.5) * 3 * (ps.st.rating<6.5?1-NX.Club.staffImpact(w,club).lossShield:1), 10, 100);
      }
      p.fitness = afterFitness(p,ps,S._quick);
      if (NX.Gear && ps.st.mins > 0 && p.club === w.userClub) NX.Gear.wear(w, p.id, 3 * ps.st.mins / 90); // 比赛磨损
      if (ps.injured && !(p.injury > 0)) p.stats.injN = (p.stats.injN || 0) + 1;
      if (ps.injured && !(p.injury > 0)) {
        const med = club.facilities.medical * 0.1 + (NX.Club.sr(w, club, 'physio') - 50) / 200;
        p.injury = Math.max(1, Math.round(rng.int(1, 7) * (1 - clamp(med, 0, 0.6)) * (0.7 + p.injuryProne / 100)));
        if (club.id === w.userClub || p.ovr >= 78) NX.News.add(w, f.comp==='europe'?'europe':'injury', `${p.name} 受伤`, `${club.name} 的 ${p.name} 在对阵中受伤，预计缺阵 ${p.injury} 周。`, { player: p.id, club: club.id });
        if (club.id === w.userClub) NX.Theychat.notifyInjury(w, p);
      }
      NX.Suspensions.record(p,f,ps,w.year);
    }
    // 动态羁绊：长期成功配合
    for (const key in S.pairs) {
      const [a, b] = key.split('|'); const pa = w.players[a], pb = w.players[b]; if (!pa || !pb) continue;
      const B = w.bonds[key] || (w.bonds[key] = { count: 0, active: false, since: w.year });
      B.count += S.pairs[key];
      let need = 70; if (pa.nat === pb.nat) need -= 12; if (pa.academy && pa.academy === pb.academy) need -= 15; if (pa.style && pa.style === pb.style) need -= 5;
      if (!B.active && B.count >= need && pa.club === pb.club) {
        B.active = true; B.name = `${pa.short}×${pb.short}`;
        const c = w.clubs[pa.club];
        NX.News.add(w, 'player', `新羁绊诞生：${B.name}`, `${c ? c.name : ''} 的 ${pa.name} 与 ${pb.name} 长期配合默契，激活动态羁绊「默契搭档」并解锁撞墙配合。`, { club: pa.club });
      }
    }
    // 纪录
    const diff = Math.abs(hs - as);
    const rec = w.history.records;
    if (!rec.biggestWin || diff > rec.biggestWin.diff) { rec.biggestWin = { diff, txt: `${hc.name} ${hs}-${as} ${ac.name}`, y: w.year }; if (diff >= 5) NX.News.add(w, 'record', '世界纪录：最大比分胜利', `${hc.name} ${hs}-${as} ${ac.name} 刷新存档最大分差纪录。`); }
    [[hc, hs - as], [ac, as - hs]].forEach(([c, d]) => {
      c.streak = c.streak || { w: 0, u: 0 };
      if (d > 0) c.streak.w++; else c.streak.w = 0;
      if (d >= 0) c.streak.u++; else c.streak.u = 0;
      c.best = c.best || { win: 0, unbeaten: 0, bigWin: 0, bigTxt: '' };
      if (c.streak.w > c.best.win) c.best.win = c.streak.w;
      if (c.streak.u > c.best.unbeaten) c.best.unbeaten = c.streak.u;
      if (d > c.best.bigWin) { c.best.bigWin = d; c.best.bigTxt = `${hc.short} ${hs}-${as} ${ac.short}（${w.year}）`; }
    });
    if (f.home === w.userClub || f.away === w.userClub) {
      const u = f.home === w.userClub ? hc : ac;
      const ug = f.home === w.userClub ? hs : as, og = f.home === w.userClub ? as : hs;
      const scorers = S.events.filter(e => e.type === 'goal').map(e => `${e.min}' ${w.players[e.scorer] ? w.players[e.scorer].short : ''}`).join('、');
      NX.News.add(w, 'match', `${hc.name} ${hs}-${as} ${ac.name}`, `${fixtureName(f, w.week)}。${scorers ? '进球：' + scorers + '。' : ''}${ug > og ? u.name + ' 取得胜利。' : ug < og ? u.name + ' 遗憾落败。' : '双方战平。'}`, { club: u.id });
    } else if (diff >= 4 && f.comp === 'league' && NX.Club.tierOf(w,hc)===0) NX.News.add(w, 'match', `大比分：${hc.name} ${hs}-${as} ${ac.name}`, '顶级联赛出现一场悬殊比分。');
    if(f.comp==='europe')NX.Europe.complete(w,f,S);
  }
  function advanceCup(w, ci, rng) {
    const cup = w.season.cup;
    const res = cup.results.filter(r => r.round === ci).map(r => r.winner);
    if (ci === 5) { cup.winner = res[0]; const c = w.clubs[res[0]]; if (c) { c.cups++; NX.News.add(w, 'title', `${c.name} 夺得 NEXUS 杯冠军！`, `${w.year} 赛季 NEXUS 杯决赛落幕。`, { club: c.id }); } return; }
    let teams = res.slice(); if (ci === 0) teams = teams.concat(cup.byes);
    rng.shuffle(teams);
    const next = []; for (let i = 0; i + 1 < teams.length; i += 2) next.push([teams[i], teams[i + 1]]);
    cup.rounds[ci + 1] = next;
  }
  // ---------- 周推进 ----------
  // userMatches: { fixtureKey: MatchState }（玩家亲自比赛/观战的结果）
  function advanceWeek(w, userMatches = {}, progress) {
    if (w.week > NX.Classic.lastWeek(w)) { const { r, save } = NX.World.rngOf(w); endSeason(w, r); if(w.classic&&w.nation)NX.Nation.newSeason(w,r); NX.Deals.tick(w); NX.News.issue(w); save(); return { ended: true }; }
    const t0 = Date.now();
    const fx = pendingFixtures(w);
    let done=0;
    for (const f of fx) {
      playFixture(w, f, userMatches[f.key]);
      done++;
      if(progress&&(done%12===0||done===fx.length||f.home===w.userClub||f.away===w.userClub)){
        const r=w.season.played[f.key];
        progress(done,fx.length,r?w.clubs[f.home].short+' '+r.h+'–'+r.a+' '+w.clubs[f.away].short:'');
      }
    }
    progress?.(done,fx.length,'结算工资、训练与商业合作',true);
    finishWeek(w);
    return { ms: Date.now() - t0, results: fx.length };
  }
  function pendingFixtures(w) { return weekFixtures(w).filter(f => !w.season.played[f.key]); }
  const fixtureDay = { league: 2, cup: 4, continental: 5, europe: 5 };
  const classicFixtureDay = { league: 5, cup: 3, europe: 2 };
  function dayFixtures(w) {
    const day = w.weekDay ?? 0;
    const days = w.classic ? classicFixtureDay : fixtureDay;
    return pendingFixtures(w).filter(f => (days[f.comp] ?? 6) <= day);
  }
  function advanceDay(w, userMatches = {}) {
    if (w.week > NX.Classic.lastWeek(w)) return advanceWeek(w, userMatches);
    const day = w.weekDay ?? 0;
    const fixtures = dayFixtures(w);
    for (const f of fixtures) playFixture(w, f, userMatches[f.key]);
    if (day === 6) finishWeek(w);
    else {w.weekDay = day + 1;NX.Deals.tick(w);NX.PersonMail?.tick(w);}
    return { results: fixtures.length, weekFinished: day === 6 };
  }
  function playFixture(w, f, S, simultaneous) {
    if (w.season.played[f.key]) return null;
    const { r, save } = NX.World.rngOf(w);
    const background=w.classic&&f.comp!=='europe'&&f.home!==w.userClub&&f.away!==w.userClub;
    if(['europe','continental'].includes(f.comp)&&S&&(!S.fast||S.teams.some(t=>t.ctrl!=='ai')))S=null;
    S = S || (background?NX.Classic.quickSim(w,f,new NX.RNG(w.seed+':'+w.year+':'+f.key)):simFixture(w, f));
    applyResult(w, f, S, r); save();
    if(f.comp==='europe'&&(f.home===w.userClub||f.away===w.userClub))NX.Europe.sync(w,f,simultaneous);
    return S;
  }
  function finishWeek(w) {
    // _names is a transient generator cache, stripped by saves and workers.
    // Rebuild lazily from the same world on both sides of a round trip.
    delete w._names;
    const { r: rng, save } = NX.World.rngOf(w);
    const fx = weekFixtures(w);
    const ci = w.classic?-1:CUP_WEEKS.indexOf(w.week); if (ci >= 0 && w.season.cup.rounds[ci] && !w.season.cup.rounds[ci + 1] && ci < 5) advanceCup(w, ci, rng); else if (ci === 5 && !w.season.cup.winner) advanceCup(w, ci, rng);
    continentalAdvance(w);
    const homes = new Set(fx.map(f => f.home));
    NX.Development?.weekly(w);
    NX.Crossroads.weekly(w);
    NX.Glory?.week(w);
    for (const c of Object.values(w.clubs)) {
      NX.Club.weeklyFinance(w, c, homes.has(c.id));
      const staff = NX.Club.staffEffects(w,c);
      for (const id of c.squad.concat(c.youth)) {
        const p = w.players[id];
        NX.Club.recoverPlayer(w,c,p,staff);
        // Suspension is served per actual fixture, not at weekly rollover.
        NX.Club.weeklyGrowth(w, p, c, rng);
      }
      if (c.id !== w.userClub) NX.Club.autoLineup(w, c);
    }
    for (const id of w.freeAgents) { const p = w.players[id]; if (p) NX.Club.weeklyGrowth(w, p, null, rng); }
    if(w.classic || w.classicPending && w.nation){
      save();NX.Classic.simulateNation(w);rng.s=w.rngState;
      NX.Classic.nationalOpponents(w);
      NX.Classic.invitation(w);
      if(w.nation?.contract){NX.Nation.weekly(w,rng);NX.Empire.initProfile(w).wealth+=w.nation.contract.salary;}
    }
    if (NX.Empire) NX.Empire.weekly(w, rng); // 个人薪水、集团分红、企业投资
    if (NX.World2) NX.World2.weekly(w, rng);
    NX.Social.weekly(w); NX.Dressing?.weekly(w); // 收藏拍卖、人物关系、网络知名度、AI 技能进化
    if (w.mode === 'national' && NX.Nation) NX.Nation.weekly(w, rng); // 国家队生涯：协会财政、发展项目、任务、事件
    if(w.mode!=='national'){ NX.Supply.weekly(w); NX.Estate.weekly(w); NX.StaffWork.weekly(w); }
    if (NX.Gear) NX.Gear.weekly(w, rng); // 装备：配送、磨损、自动补充、赞助、联名销售、限量发售
    if (NX.Talent) NX.Talent.weekly(w, rng); // 动态市场：状态刷新、每 4 周补充与球探周报、窗口特别市场、机会事件
    if (w.mode === 'national') {
      if (inWindow(w)) NX.Market.aiWeek(w, rng);
    } else NX.LivingWorld.weekly(w);
    NX.Market.aiSquadCare(w, rng);
    if (w.mode === 'national' && w.week >= 1 && w.week <= LEAGUE_WEEKS) aiCoachChanges(w, rng);
    Events.maybe(w, rng);
    NX.Discipline.weekly(w, rng);
    if (w.week === 20) {
      const uc = w.clubs[w.userClub];
      const exp = uc.squad.map(id => w.players[id]).filter(p => p.contractEnd && p.contractEnd <= w.year && !p.renewAgreed);
      if (exp.length) w.inbox.unshift({ id: 'exp' + w.year, type: 'info', title: `${exp.length} 名球员合同将在赛季末到期`, body: `${exp.map(p => p.name).join('、')}。${(uc.delegate || {}).renew !== false ? '已授权体育总监按需自动续约（可在管理层页面关闭）。' : '请及时续约，否则他们将以自由身离队。'}`, y: w.year, wk: w.week });
    }
    if (w.mode !== 'national') NX.Theychat.weekly(w);
    NX.Boss.tick(w);
    for(const c of Object.values(w.clubs))NX.Club.finalizeWeek(w,c);
    NX.Crossroads.recap(w);
    delete w.weekDay;
    w.week++;
    NX.PersonMail?.tick(w);
    if(w.classic&&w.week===45){save();NX.Classic.prepareInternational(w);rng.s=w.rngState;}
    NX.Deals.tick(w);
    NX.News.issue(w);
    if (w.mode !== 'national') for (const c of Object.values(w.clubs)) NX.TaoBao.tick(w, c);
    save();
  }
  function aiCoachChanges(w, rng) {
    for (const L of w.leagues) {
      const tb = table(w, L.id);
      tb.slice(-2).forEach(row => {
        const c = w.clubs[row.id]; if (c.id === w.userClub || row.p < 8 || c.eliteKey==='hogwarts'&&c.hogwartsPhase==='dormant') return;
        const lost = row.form.filter(x => x === 'L').length;
        if (lost >= 4 && rng.chance(0.25)) {
          const old = NX.Club.staffOf(w, c, 'head');
          const cand = w.staffFree.map(id => w.staff[id]).filter(s => s.role === 'head').sort((a, b) => b.rating - a.rating)[0];
          if (!old || !cand || old.elitePersonKey==='troy'&&old.loyalty>=95) return;
          old.club = null; w.staffFree.push(old.id); w.staffFree.splice(w.staffFree.indexOf(cand.id), 1);
          cand.club = c.id; c.staff.head = cand.id;
          NX.News.add(w, 'staff', `${c.name} 主教练 ${old.name} 下课`, `战绩低迷，俱乐部任命 ${cand.name}（评分 ${cand.rating}）为新任主教练。`, { club: c.id });
        }
      });
    }
  }
  // ---------- 赛季末 ----------
  const PRIZE = [[18e6, 0.92], [4.5e6, 0.9], [1.6e6, 0.9], [5e5, 0.9]];
  function endSeason(w, rng) {
    const year = w.year;
    if (NX.World2) { try { NX.World2.holdCeremony(w); } catch (e) { /* 颁奖失败不影响赛季结算 */ } }
    if (NX.Empire) NX.Empire.seasonProfile(w, rng);
    const summary = { year, champions: {}, cup: w.season.cup.winner, continental: w.season.continental?.winner ?? null, awards: {}, promoted: [], relegated: [], tables: {} };
    if(w.classic){
      NX.Classic.closeNationalYear(w,rng);
      NX.Europe.archive(w,summary);
      summary.domestic=Object.fromEntries(Object.entries(w.season.domestic).map(([code,c])=>[code,c.winner]));
      summary.cup=summary.domestic[w.leagues.find(l=>l.id===w.clubs[w.userClub].league)?.country]||null;
    }
    if(w.classic||w.classicPending)summary.results=w.season.results.slice();
    // 冠军与奖金
    for (const L of w.leagues) {
      const tb = table(w, L.id);
      summary.tables[L.id] = tb.map(r => ({ id: r.id, name: w.clubs[r.id].name, pts: r.pts, gd: r.gd }));
      const champ = w.clubs[tb[0].id]; champ.titles++; summary.champions[L.id] = champ.id;
      NX.News.add(w, 'title', `${champ.name} 加冕 ${L.name} 冠军！`, `${year} 赛季以 ${tb[0].pts} 分登顶。`, { club: champ.id });
      if(w.classic&&L.tier===0){
        const prior=champ.titleRun;
        champ.titleRun={league:L.id,year,count:prior?.year===year-1&&prior.league===L.id?prior.count+1:1};
        if(champ.titleRun.count>=2){
          const bonus=Math.round(champ.squad.reduce((sum,id)=>sum+(w.players[id].stats.apps>=5?w.players[id].wage||0:0),0)*Math.min(3,champ.titleRun.count-1));
          champ.money-=bonus;NX.Club.book(champ,'expense','retention',bonus);
          NX.News.add(w,'title',champ.name+' · '+champ.titleRun.count+' 连冠','主力阵容获得卫冕奖金 '+NX.U.money(bonus)+'。',{club:champ.id});
        }
      }
      champ.squad.forEach(id => { const p = w.players[id]; if (p.stats.apps >= 5) p.honors.push(`${year} ${L.name}冠军`); });
      tb.forEach((r, i) => { const c = w.clubs[r.id]; const prize = Math.round(PRIZE[L.tier][0] * Math.pow(PRIZE[L.tier][1], i)); c.money += prize; NX.Club.book(c, 'income', 'prize', prize); c.seasons.push({ y: year, league: L.name, tier: L.tier, pos: i + 1, pts: r.pts, gf: r.gf, ga: r.ga }); });
    }
    if (summary.cup) w.clubs[summary.cup].squad.forEach(id => { const p = w.players[id]; if (p.stats.apps >= 1) p.honors.push(`${year} NEXUS杯冠军`); });
    // 颁奖（以顶级联赛为主）
    const topIds = (w.classic?w.leagues.filter(l=>l.tier===0):w.leagues.slice(0,1)).flatMap(l=>l.clubs.flatMap(id=>w.clubs[id].squad));
    const ps = topIds.map(id => w.players[id]);
    const boot = ps.slice().sort((a, b) => b.stats.goals - a.stats.goals)[0];
    const best = ps.filter(p => p.stats.apps >= 12).sort((a, b) => b.stats.rsum / b.stats.apps - a.stats.rsum / a.stats.apps)[0];
    const young = ps.filter(p => p.age <= 21 && p.stats.apps >= 8).sort((a, b) => b.stats.rsum / b.stats.apps - a.stats.rsum / a.stats.apps)[0];
    const gk = ps.filter(p => p.pos === 'GK').sort((a, b) => b.stats.cs - a.stats.cs)[0];
    const assist = ps.slice().sort((a, b) => b.stats.assists - a.stats.assists)[0];
    const champCoach = NX.Club.staffOf(w, w.clubs[summary.champions.L0], 'head');
    const aw = (k, p, label, v) => { if (!p) return; summary.awards[k] = { id: p.id, name: p.name, club: p.club, v }; p.honors.push(`${year} ${label}`); };
    aw('boot', boot, '金靴奖', boot && boot.stats.goals); aw('best', best, '最佳球员', best && (best.stats.rsum / best.stats.apps).toFixed(2)); aw('young', young, '最佳年轻球员', young && (young.stats.rsum / young.stats.apps).toFixed(2)); aw('gk', gk, '金手套', gk && gk.stats.cs); aw('assist', assist, '助攻王', assist && assist.stats.assists);
    if (champCoach) summary.awards.coach = { id: champCoach.id, name: champCoach.name, club: champCoach.club };
    if (best) NX.News.add(w, 'title', `${best.name} 当选 ${year} 赛季最佳球员`, `场均评分 ${summary.awards.best.v}。金靴：${boot ? boot.name + '（' + boot.stats.goals + '球）' : '-'}。`);
    if (boot && (!w.history.records.topScorerSeason || boot.stats.goals > w.history.records.topScorerSeason.goals)) w.history.records.topScorerSeason = { goals: boot.stats.goals, name: boot.name, y: year };
    // 生涯记录
    for (const p of Object.values(w.players)) {
      if (p.stats.apps > 0) p.history.push({ year, club: p.club ? w.clubs[p.club].name : '自由身', apps: p.stats.apps, goals: p.stats.goals, assists: p.stats.assists, avg: +(p.stats.rsum / p.stats.apps).toFixed(2) });
      if (p.history.length > 40) p.history.shift();
    }
    NX.Development?.seasonAudit(w);
    NX.Discipline.seasonEnd(w);
    // 升降级
    for (let t = 0; t < w.leagues.length - 1; t++) {
      if(w.classic && (!w.leagues[t].country||w.leagues[t].country!==w.leagues[t+1].country||w.leagues[t].tier!==0||w.leagues[t+1].tier!==1))continue;
      const up = table(w, w.leagues[t + 1].id).slice(0, 2).map(r => r.id); let down = table(w, w.leagues[t].id).slice(-2).map(r => r.id);
      const dz = w.discipline; if (dz && dz.forceRelegate && w.leagues[t].clubs.includes(w.userClub) && !down.includes(w.userClub)) { down = [down[0], w.userClub]; dz.forceRelegate = false; NX.News.add(w, 'discipline', `${w.clubs[w.userClub].name} 被强制降级`, '纪律委员会的处罚生效。'); }
      const A = w.leagues[t], B = w.leagues[t + 1];
      A.clubs = A.clubs.filter(id => !down.includes(id)).concat(up); B.clubs = B.clubs.filter(id => !up.includes(id)).concat(down);
      up.forEach(id => { w.clubs[id].league = A.id; summary.promoted.push(id); NX.Boss.record(w.clubs[id], 'promotion'); NX.News.add(w, 'title', `${w.clubs[id].name} 升入 ${A.name}`, '新赛季将在更高级别联赛亮相。', { club: id }); });
      down.forEach(id => { w.clubs[id].league = B.id; summary.relegated.push(id); NX.News.add(w, 'club', `${w.clubs[id].name} 降入 ${B.name}`, '俱乐部将面临收入下降与阵容调整。', { club: id }); });
    }
    w.history.seasons.push(summary);
    // 老化、退役、合同
    NX.Glory?.year(w,summary);
    const retired = [];
    for (const p of Object.values(w.players)) {
      if (p.retired) continue;
      p.age++; p.birthYear = p.birthYear; p.honors = p.honors.slice(-30);
      let pr = 0;
      if (p.age >= 33) pr = (p.age - 32) * 0.17 + (p.ovr < 62 ? 0.15 : 0);
      if(w.classic&&p.real&&p.ovr>=82&&p.age<38)pr*=.60;
      if (p.age >= 40) pr = 1;
      if (!p.club && p.age >= 31 && p.ovr < 60) pr += 0.35;
      if (!p.club && p.age >= 23 && p.ovr < 50) pr += 0.5;
      if (rng.chance(pr)) retired.push(p);
    }
    for (const p of retired) retire(w, p, rng);
    for (const s of Object.values(w.staff)) { s.age++; if (s.age >= 70 && rng.chance(0.4)) { if (s.club) { const c = w.clubs[s.club]; if (c.staff[s.role] === s.id) delete c.staff[s.role]; } s.retired = true; s.club = null; const i = w.staffFree.indexOf(s.id); if (i >= 0) w.staffFree.splice(i, 1); } }
    for (const c of Object.values(w.clubs)) contractsAtSeasonEnd(w, c, rng);
    // Registered free-agent precontracts are protected from emergency signings.
    NX.Market.aiSquadCare(w, rng);
    // 青训：U19 超龄处理 + 新一年招募
    for (const c of Object.values(w.clubs)) {
      for (const id of c.youth.slice()) {
        const p = w.players[id]; if (p.age < 19) { p.level = p.age <= 15 ? 'U15' : p.age <= 16 ? 'U17' : 'U19'; continue; }
        const range = p.potScout || NX.Youth.scoutRange(p, NX.Club.sr(w, c, 'youthHead'));
        if ((c.eliteKey==='hogwarts'||(range[0] + range[1]) / 2 >= NX.World.TIERS[NX.Club.tierOf(w, c)].ovr - 2) && c.squad.length < 30) NX.Youth.promote(w, c, id); else NX.Youth.release(w, c, id);
      }
      NX.Youth.intake(w, c, rng);
      // 空缺岗位自动补招
      for (const r of NX.Club.STAFF_ROLES) if (!c.staff[r.id] && c.id !== w.userClub) { const cand = w.staffFree.map(id => w.staff[id]).filter(s => s.role === r.id)[0]; if (cand) { cand.club = c.id; c.staff[r.id] = cand.id; w.staffFree.splice(w.staffFree.indexOf(cand.id), 1); } }
    }
    // 自由市场容量控制：过多时最弱者离开职业足坛
    if (w.freeAgents.length > 650) {
      const generic=w.freeAgents.map(id=>w.players[id]).filter(p=>p&&!p.real&&p.origin!=='national'&&p.origin!=='national-archive');
      const extra=generic.sort((a,b)=>a.ovr-b.ovr).slice(0,Math.max(0,generic.length-650));
      extra.forEach(p=>retire(w,p,rng));
    }
    // 补充新原创自由球员，保证世界持续拥有新人
    const target = 400;
    let made = 0;
    while (w.freeAgents.length < target && made < 220) {
      const pos = rng.pick(NX.World.SQUAD_TEMPLATE);
      const p = NX.World.genPlayer(w, rng, { pos, ovr: Math.round(rng.normal(57, 9)), age: rng.int(17, 29), wonderChance: 0.03 });
      p.contractEnd = null; w.freeAgents.push(p.id); made++;
    }
    for (let i = 0; i < 6; i++) { const s = NX.World.genStaff(w, rng, rng.pick(NX.Club.STAFF_ROLES).id, rng.int(45, 82)); w.staffFree.push(s.id); }
    // AI 设施建设
    for (const c of Object.values(w.clubs)) {
      if (c.id === w.userClub) continue;
      if (w.mode === 'national') for (const k of ['training', 'youth', 'stadium', 'medical', 'commercial']) { const cost = NX.Club.facilityCost(c, k); if (cost && c.money > cost * 3.5) { c.money -= cost; c.facilities[k]++; if (k === 'stadium') c.capacity += 6000; break; } }
      if (c.money < -5e6) { c.debt += -c.money + 5e6; c.money = 5e6; NX.News.add(w, 'finance', `${c.name} 陷入财政危机`, `俱乐部通过举债 ${NX.U.money(c.debt)} 维持运营。`, { club: c.id }); }
      if (c.sponsor && c.sponsor.until <= w.year) NX.Club.assignSponsor(w, c, rng);
    }
    const uc = w.clubs[w.userClub]; if (uc.sponsor && uc.sponsor.until <= w.year) NX.Club.assignSponsor(w, uc, rng);
    NX.Market.aiSquadCare(w, rng); // 债务重组后再补一次阵容（之前资金为负时签不了人）
    if (NX.Gear && w.gear) { const ups = NX.Gear.brandGrowth(w, rng); for (const id of ups) { const B = NX.BootData.BRANDS.find(x => x.id === id); NX.News.add(w, 'finance', `${B.name} 升级为 Lv${w.gear.brands[id].lv} 品牌`, '推出了全新的鞋款系列，可在 FOOTLOOP 品牌专区查看。', {}); } }
    cleanup(w);
    NX.Travel?.rollover(w);
    w.year++;
    if(w.classicPending)NX.Classic.install(w);
    init(w);
    NX.LivingWorld.registerPrecontracts(w);
    for (const c of Object.values(w.clubs)) NX.Club.autoLineup(w, c);
    NX.News.add(w, 'world', `${w.year} 赛季开始`, `夏季转会窗口开启（第0-4周）。`);
  }
  function retire(w, p, rng) {
    const c = p.club ? w.clubs[p.club] : null;
    if (c) { c.squad = c.squad.filter(id => id !== p.id); c.youth = c.youth.filter(id => id !== p.id); }
    const fi = w.freeAgents.indexOf(p.id); if (fi >= 0) w.freeAgents.splice(fi, 1);
    NX.Glory?.retire(w,p,c);
    p.retired = true; p.retiredYear = w.year; p.club = null;
    const legend = p.career.apps >= 150 || p.honors.length >= 4 || p.ovr >= 88;
    if(c&&c.id===w.userClub&&legend&&p.professionalism>=65){
      const staff=NX.World.genStaff(w,rng,'youthCoach',Math.min(88,p.ovr),{cn:p.name,latin:p.latin||p.name,nat:p.nat});
      staff.age=p.age;staff.real=!!p.real;staff.formerPlayer=p.id;w.staffFree.push(staff.id);
      NX.News.add(w,'retire',p.name+' 转任青训教练','可从管理层邀请他回到俱乐部。',{club:c.id});
    }
    if (legend) { w.history.legends.push({ id: p.id, name: p.name, y: w.year, apps: p.career.apps, goals: p.career.goals, honors: p.honors.length }); }
    if (legend || (c && c.id === w.userClub)) NX.News.add(w, 'retire', `${p.name} 宣布退役`, `生涯出场 ${p.career.apps} 次，进球 ${p.career.goals}，荣誉 ${p.honors.length} 项。`, { player: p.id });
    // 退役球员转职
    if (!(c&&c.id===w.userClub&&legend&&p.professionalism>=65) && p.leadership >= 55 && p.age <= 39 && rng.chance(0.45)) {
      const role = p.pos === 'GK' ? 'gk' : rng.pick(['head', 'assistant', 'attack', 'defense', 'scout', 'youthCoach']);
      const s = NX.World.genStaff(w, rng, role, clamp(Math.round(45 + p.leadership * 0.25 + p.ovr * 0.15), 40, 85));
      s.name = p.name; s.nat = p.nat; s.flag = p.flag; s.age = p.age; s.formerPlayer = p.id; s.attrs.exp = clamp(40 + Math.round(p.career.apps / 10), 30, 95); s.rating = NX.Club.staffRating(s);
      w.staffFree.push(s.id);
      NX.News.add(w, 'staff', `${p.name} 转型为${NX.Club.ROLE[role].cn}`, `退役后进入管理人员自由市场。`);
    }
  }
  function contractsAtSeasonEnd(w, c, rng) {
    const lvl = avg(c.squad.map(id => w.players[id].ovr));
    for (const id of c.squad.slice()) {
      const p = w.players[id];
      if (p.loan && p.loan.until <= w.year) { NX.Market.endLoan(w, p); continue; }
      if (!p.contractEnd || p.contractEnd > w.year) continue;
      if (w.livingWorld?.precontracts[id]?.old === c.id) { NX.Market.releaseToFree(w, p, '已与其他俱乐部签预备合同'); continue; }
      if (c.id === w.userClub) {
        if (p.renewAgreed) { p.renewAgreed = false; continue; }
        const del = c.delegate || {};
        if (del.renew !== false && p.ovr >= lvl - 6 && p.age < 33 && NX.Club.staffOf(w, c, 'director')) {
          p.contractEnd = w.year + rng.int(1, 3); p.wage = Math.round(NX.M.wageFor(p) * rng.float(1.0, 1.15));
          NX.News.add(w, 'contract', `体育总监完成续约：${p.name}`, `已授权体育总监处理续约，新合同至 ${p.contractEnd} 年。`, { club: c.id, player: p.id });
          continue;
        }
        NX.Market.releaseToFree(w, p, '合同到期');
        NX.News.add(w, 'contract', `${p.name} 合同到期离队`, `${c.name} 未能与其续约，球员以自由身离开。`, { club: c.id, player: p.id });
        continue;
      }
      const keep = p.ovr >= lvl - 5 && p.age < 33 && rng.chance(0.75);
      if (keep) { p.contractEnd = w.year + rng.int(1, 4); p.wage = Math.round(NX.M.wageFor(p) * rng.float(0.95, 1.15)); }
      else NX.Market.releaseToFree(w, p, '合同到期');
    }
    for (const role in c.staff) { const s = w.staff[c.staff[role]]; if (s && s.contractEnd <= w.year) { if (c.id !== w.userClub || s.renewAgreed) { s.contractEnd = w.year + rng.int(1, 3); s.renewAgreed = false; } else { delete c.staff[role]; s.club = null; w.staffFree.push(s.id); NX.News.add(w, 'staff', `${s.name} 合同到期离开 ${c.name}`, `${NX.Club.ROLE[s.role].cn}岗位出现空缺。`, { club: c.id }); } } }
  }
  // 清理长期退役且无历史意义的球员，避免存档无限膨胀
  function cleanup(w) {
    const keep = new Set(w.history.legends.map(l => l.id));
    for (const s of w.history.seasons) for (const k in s.awards) if (s.awards[k].id) keep.add(s.awards[k].id);
    for (const [id, p] of Object.entries(w.players)) {
      if (p.retired && !keep.has(id) && w.year - p.retiredYear >= 2) delete w.players[id];
    }
    for (const [id, s] of Object.entries(w.staff)) if (s.retired) delete w.staff[id];
    for (const k in w.bonds) if (!w.players[k.split('|')[0]] || !w.players[k.split('|')[1]]) delete w.bonds[k];
  }

  // ---------- 随机事件（提供有意义的选择） ----------
  const Events = {
    defs: [
      { id: 'transferRequest', manual: true, choices: [
        { label: '同意挂牌', fx: (w, c, p) => { p.listed = true; NX.World2.setEdge(w, 'ME', p.id, 'coach', (NX.World2.edge(w, 'ME', p.id)?.v || 0) + 4, '同意球员的挂牌请求'); } },
        { label: '暂时留队', fx: (w, c, p) => { p.morale = Math.max(10, (p.morale ?? 70) - 5); NX.World2.setEdge(w, 'ME', p.id, 'coach', (NX.World2.edge(w, 'ME', p.id)?.v || 0) - 5, '暂缓球员的挂牌请求'); } },
      ] },
      { id: 'raise', title: p => `${p.name} 要求加薪`, body: p => `${p.name} 认为自己的表现值得更高的薪水（当前周薪 ${NX.U.money(p.wage)}）。`, pickPlayer: true,
        choices: [{ label: '加薪 20%（士气大增）', fx: (w, c, p) => { p.wage = Math.round(p.wage * 1.2); p.morale = Math.min(100, p.morale + 20); p.loyalty = Math.min(99, p.loyalty + 5); } },
          { label: '拒绝（士气下降，可能挂牌）', fx: (w, c, p) => { p.morale = Math.max(10, p.morale - 12); p.loyalty = Math.max(1, p.loyalty - 5); if (p.ambition > 70) p.unhappy = true; } }] },
      { id: 'sponsor', title: () => '新赞助商抛出橄榄枝', body: () => '一家科技企业愿意提供一次性 €400K 赞助，但要求一线队本周参加商业活动（全队体能 -15）。',
        choices: [{ label: '接受（+€400K，体能-15）', fx: (w, c) => { c.money += 4e5; NX.Club.book(c, 'income', 'sponsor', 4e5); c.squad.forEach(id => { const p = w.players[id]; p.fitness = Math.max(30, (p.fitness || 100) - 15); }); } },
          { label: '婉拒（球员专注比赛）', fx: (w, c) => { c.squad.forEach(id => { w.players[id].morale = Math.min(100, (w.players[id].morale || 70) + 3); }); } }] },
      { id: 'dressing', title: () => '更衣室出现矛盾', body: (p, c) => `两名主力在训练中发生争执，队内气氛紧张。`,
        choices: [{ label: '召开全队会议（主教练沟通能力判定）', fx: (w, c) => { const h = NX.Club.staffOf(w, c, 'head'); const ok = h && h.attrs.comm >= 60; c.squad.forEach(id => { w.players[id].morale = Math.max(10, Math.min(100, (w.players[id].morale || 70) + (ok ? 6 : -6))); }); NX.News.add(w, 'event', ok ? `${c.name} 化解更衣室矛盾` : `${c.name} 更衣室矛盾升级`, ok ? '主教练的沟通让球队重新团结。' : '会议效果不佳，球员士气受挫。', { club: c.id }); } },
          { label: '纪律警告（士气下降）', fx: (w, c) => { c.squad.slice(0, 11).forEach(id => { w.players[id].morale = Math.max(10, (w.players[id].morale || 70) - 4); }); } }] },
      { id: 'fans', title: () => '球迷请愿降低票价', body: c => '球迷组织请求俱乐部降低本赛季票价。',
        choices: [{ label: '降价 15%（球迷 +3%）', fx: (w, c) => { c.ticketPrice = Math.round(c.ticketPrice * 0.85); c.fans = Math.round(c.fans * 1.03); } },
          { label: '维持票价', fx: (w, c) => { c.fans = Math.round(c.fans * 0.995); } }] },
      { id: 'investor', title: () => '董事会注资提案', body: () => '一位投资人愿意提供 €2M 的债务融资，俱乐部须偿还全部本金。',
        choices: [{ label: '接受（+€2M 现金，+€2M 债务）', fx: (w, c) => { c.money += 2e6; c.debt += 2e6; } }, { label: '拒绝', fx: () => {} }] },
      { id: 'friendly', title: () => '海外友谊赛邀请', body: () => '海外赛事方邀请球队参加友谊赛：出场费 €250K，球迷增长，但全队体能 -10。',
        choices: [{ label: '参加', fx: (w, c) => { c.money += 25e4; NX.Club.book(c, 'income', 'friendly', 25e4); c.fans = Math.round(c.fans * 1.02); c.squad.forEach(id => { const p = w.players[id]; p.fitness = Math.max(30, (p.fitness || 100) - 10); }); } }, { label: '拒绝', fx: () => {} }] },
    ],
    maybe(w, rng) {
      if (!rng.chance(0.14) || w.inbox.filter(m => m.type === 'event' && m.def !== 'transferRequest' && !m.done).length >= 2) return;
      const c = w.clubs[w.userClub]; const d = rng.pick(Events.defs.filter(event => !event.manual));
      const ES = w.eventSeen || (w.eventSeen = {}), now = NX.Classic.weekStamp(w);
      if(['sponsor','investor','friendly'].includes(d.id)&&ES[d.id]!=null&&now-ES[d.id]<16)return;
      if (['raise','dressing'].includes(d.id) && (!rng.chance(Math.min(1, NX.Diff.get(w).unrest ?? 1)) || (ES[d.id] != null && now - ES[d.id] < 8))) return;
      let p = null;
      if (d.pickPlayer) {
        const starters = new Set(c.lineup?.slots || []);
        const cand = c.squad.map(id => w.players[id]).filter(x => x && starters.has(x.id) && !x.injury && x.wage < NX.Market.demandWage(w,x,c) * 0.8);
        if (!cand.length) return; p = rng.pick(cand);
      }
      ES[d.id] = now;
      w.inbox.unshift({ id: 'e' + w.year + '_' + w.week + '_' + d.id, type: 'event', def: d.id, pid: p ? p.id : null, title: d.title(p || {}, c), body: d.body(p || c, c), choices: d.choices.map(x => x.label), y: w.year, wk: w.week });
    },
    resolve(w, id, idx) {
      const m = w.inbox.find(x => x.id === id); if (!m || m.done) return false;
      const d = Events.defs.find(x => x.id === m.def); const c = w.clubs[w.userClub];
      const p = m.pid ? w.players[m.pid] : null;
      if (!d?.choices[idx] || (m.pid && p?.club !== c.id)) return false;
      d.choices[idx].fx(w, c, p); m.done = true; m.choice = idx; return true;
    },
  };
  NX.Season = { afterFitness, continentalTable, CONTINENTAL_WEEKS, CONTINENTAL_ROUNDS, fixtureName, init, table, weekFixtures, userFixtures, dayFixtures, pendingFixtures, playFixture, finishWeek, matchSpec, simFixture, applyResult, advanceDay, advanceWeek, endSeason, inWindow, LEAGUE_WEEKS, END_WEEK, CUP_WEEKS, CUP_NAMES, WINDOWS, Events };
})(globalThis.NX = globalThis.NX || {});


