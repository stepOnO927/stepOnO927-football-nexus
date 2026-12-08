// Shared calendar, domestic pyramids and international appointments.
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const top = [
    ['ENG','Premier League 英超',20], ['ESP','La Liga 西甲',20], ['GER','Bundesliga 德甲',18],
    ['ITA','Serie A 意甲',20], ['FRA','Ligue 1 法甲',18],
  ];
  const extra = [
    ['POR','Primeira Liga 葡超',8,['Benfica','Porto','Sporting CP','Braga']],
    ['NED','Eredivisie 荷甲',8,['Ajax','PSV','Feyenoord','AZ']],
    ['BEL','Pro League 比甲',8,['Club Brugge','Anderlecht','Genk','Union SG']],
    ['SCO','Premiership 苏超',8,['Celtic','Rangers','Hearts','Aberdeen']],
  ];
  // Non-European domestic leagues are deliberately excluded from European qualification.
  const asian = [['CHN','中国超级联赛 · 历史混编',16]];
  const domestic = [...top,...extra,...asian];
  const intl = [6,12,18,29,39];
  const leagueWeeks = Array.from({length:43},(_,i)=>i+1).filter(n=>!intl.includes(n));
  const cupWeeks = [4,10,16,24,33,41];
  const lastWeek = w => w.classic ? 51 : NX.Season.LEAGUE_WEEKS;
  const seasonWeeks = w => w.classic ? lastWeek(w) + 1 : NX.Season.END_WEEK + 1;
  const weekStamp = w => w.year * seasonWeeks(w) + w.week + (w.classic?.weekOffset ?? (w.classic ? w.year * (NX.Season.END_WEEK + 1 - seasonWeeks(w)) : 0));
  const windows = w => w.classic ? [[0,4],[21,24],[45,51]] : NX.Season.WINDOWS;
  const rankCountry = (a,b) => b.reputation-a.reputation || a.id.localeCompare(b.id);
  const countryOf = c => NX.REAL.CLUBS[c.realKey]?.country || c.country || 'INT';
  function makeClub(w,rng,country,tier,name) {
    const c=NX.World.genClub(w,rng,tier,{region:country in NX.REGIONS ? country : 'ENG',name});
    c.country=country;c.flag=NX.Nation.BY[country]?.flag||c.flag;
    NX.World.fillSquad(w,rng,c,NX.World.TIERS[tier].ovr);
    NX.World.genYouth(w,rng,c,5,NX.World.TIERS[tier].ovr);
    for(const role of NX.Club.STAFF_ROLES) {
      const s=NX.World.genStaff(w,rng,role.id,NX.World.TIERS[tier].ovr);
      s.club=c.id;c.staff[role.id]=s.id;
    }
    NX.Club.autoLineup(w,c);NX.Club.assignSponsor(w,c,rng);
    return c;
  }
  function install(w) {
    if(w.classic)return;
    const rng=new NX.RNG(w.seed+':classic:'+w.year), savedClubs=Object.values(w.clubs);
    w._clubNames=new Set(savedClubs.map(c=>c.name));
    const user=w.clubs[w.userClub], previousTier=w.leagues.find(l=>l.id===user.league)?.tier??0;
    const placed=new Set(), leagues=[];
    if(w.nation?.tournament&&!w.nation.tournament.done)w.nation.legacyTournament=w.nation.tournament;
    w.classic={ v:1, invitationYear:null,
      // Keep existing commercial dates continuous at the rollover.
      commercialOffset:(w.year-1995)*(27-52)*7 };
    w.classic.weekOffset=w.year*(NX.Season.END_WEEK+1-seasonWeeks(w));
    const assign=(id,tier,country,name,clubs)=>{
      for(const c of clubs){placed.add(c.id);c.league=id;}
      leagues.push({id,tier,country,name,short:country,clubs:clubs.map(c=>c.id)});
    };
    for(const [i,[country,name,max]] of domestic.entries()){
      const pool=savedClubs.filter(c=>countryOf(c)===country).sort((a,b)=>Number(!!b.real)-Number(!!a.real)||NX.HeritageData.priority(b)-NX.HeritageData.priority(a)||rankCountry(a,b));
      const twoTiers=i<5||country==='CHN';
      const preserveLower=pool.includes(user)&&!user.real&&previousTier>0&&twoTiers;
      const leaders=pool.filter(c=>!preserveLower||c!==user).slice(0,max);
      const named=extra.find(row=>row[0]===country)?.[3]||[];
      for(const brand of named) if(leaders.length<max&&!pool.some(c=>[c.name,c.latin].some(s=>s&&s.toLowerCase().includes(brand.toLowerCase())))) leaders.push(makeClub(w,rng,country,0,brand));
      while(leaders.length<max)leaders.push(makeClub(w,rng,country,0));
      assign(i===0?'L0':country+'1',0,country,name,leaders);
      const reserves=pool.filter(c=>!placed.has(c.id));
      if(twoTiers) {
        while(reserves.length<8) reserves.push(makeClub(w,rng,country,1));
        assign(country+'2',1,country,name+' · 第二级',reserves);
      }
    }
    const rest=savedClubs.filter(c=>!placed.has(c.id));
    const groups={};
    for(const c of rest)(groups[countryOf(c)] ||= []).push(c);
    const neutral=[],smallEurope=[];
    for(const [country,clubs] of Object.entries(groups)) {
      if(leagues.some(l=>l.country===country&&l.tier===0)) neutral.push(...clubs);
      else if(clubs.some(c=>c.real)){
        if(NX.HeritageData.countries.has(country)&&clubs.length<2){smallEurope.push(...clubs);continue;}
        if(!NX.HeritageData.countries.has(country))while(clubs.length<8)clubs.push(makeClub(w,rng,country,0));
        assign('R-'+country,0,country+'', (NX.Nation.BY[country]?.name||country)+' 地区联赛',clubs);
      }else if(clubs.length<4)neutral.push(...clubs);
      else assign('R-'+country,0,country,country+' 地区联赛',clubs);
    }
    if(smallEurope.length===1){const c=smallEurope.pop();const l=leagues.find(l=>l.id.startsWith('R-')&&NX.HeritageData.countries.has(l.country)&&l.clubs.length<20);if(l){l.clubs.push(c.id);c.league=l.id;placed.add(c.id);}else smallEurope.push(c);}
    if(smallEurope.length)assign('EU-REG',0,'EUR','欧洲地区联赛',smallEurope);
    if(neutral.length) {
      while(neutral.length<4)neutral.push(makeClub(w,rng,'INT',2));
      const count=Math.ceil(neutral.length/20);
      for(let i=0;i<count;i++)assign('INT'+(i+1),2,'INT','NEXUS 国际联赛 '+(i+1),neutral.filter((_,n)=>n%count===i));
    }
    w.leagues=leagues;
    NX.Nation.ensurePools(w,new NX.RNG(w.seed+':national-pool'));
    NX.LivingWorld.init(w,true);
    delete w._clubNames;
    delete w.classicPending;
  }
  function prepare(w) {
    if(w.mode==='national'){
      w.mode='club';
      if(w.nation&&!w.nation.contract) w.nation.contract={signed:w.year,until:w.year+2,salary:18000,target:48};
    }
    if(!w.classic)w.classicPending=true;
    return w;
  }
  function migrateNow(source) {
    if(!source.classicPending||source.classic)throw new Error('该存档无需提前迁移');
    const w=NX.Save.restore(NX.Save.makeRecord(source,'classic-transition','')).w;
    const oldYear=w.year, elapsed=w.week;
    const players=Object.fromEntries(Object.values(w.players).filter(p=>p.stats?.apps).map(p=>[p.id,p.stats]));
    (w.history.leagueTransitions ||= []).push({year:oldYear,week:elapsed,leagues:w.leagues,season:w.season,playerStats:players});
    install(w);
    w.classic.commercialOffset+=elapsed*7;
    w.classic.weekOffset+=elapsed;
    NX.Season.init(w);
    if(w.nation){
      (w.nation.previousSchedules ||= []).push({year:oldYear,fixtures:w.nation.fixtures});
      const {r,save}=NX.World.rngOf(w);
      NX.Nation.newSeason(w,r);
      save();
    }
    return w;
  }
  function position(w,code) {
    const c=w.clubs[w.userClub], n=NX.Nation.BY[code], p=w.profile;
    const seasons=c.seasons.slice(-3);
    const success=seasons.length?seasons.reduce((k,s)=>k+(s.pos<=5?7:2),0):0;
    const form=Math.round((c.formIdx||0)*9);
    const style=c.tactics?.template||'balanced';
    const preference=['balanced','press','possession','counter'][NX.hashStr(code)%4];
    const score=Math.round(c.reputation*.63+(p?.footRep||40)*.35+success+form+(style===preference?6:0));
    return {score,threshold:Math.round(n.rep*.63+14),salary:7000+n.rep*330,style,preference};
  }
  function apply(w,code) {
    if(!NX.Nation.BY[code]||w.nation?.contract)return {why:'主席团暂无法处理这次申请'};
    const evaluation=position(w,code);
    if(evaluation.score<evaluation.threshold)return {why:'足协审核后拒绝。综合分 '+evaluation.score+'，要求 '+evaluation.threshold};
    return appoint(w,code,evaluation);
  }
  function appoint(w,code,offer=position(w,code)) {
    if(w.nation?.contract||!NX.Nation.BY[code])return {why:'请先结束目前的国家队合同'};
    const {r,save}=NX.World.rngOf(w);
    const history=w.nationalHistory ||= {};
    if(history[code]){
      w.nation=history[code];delete history[code];
      if(!Array.isArray(w.nation.fixtures)||w.nation.fixtures.every(f=>!String(f?.key||'').includes(String(w.year)))){NX.Nation.repair(w);NX.Nation.newSeason(w,r);}
    }else NX.Nation.setup(w,r,{code,role:'coach',diff:w.settings.diffPreset,combined:true});
    NX.Nation.repair(w);
    w.nation.fixtures=w.nation.fixtures.filter(f=>f.done||f.week>=w.week);
    w.nation.contract={signed:w.year,until:w.year+2,salary:offer.salary,target:Math.round(NX.Nation.BY[code].rep*.72)};
    NX.Empire.initProfile(w).history.push({y:w.year,role:'国家队主教练',where:NX.Nation.BY[code].name});
    delete w.nationalInvitation;
    save();return {ok:true};
  }
  function leave(w,reason) {
    if(!w.nation?.contract)return false;
    const N=w.nation;(w.nationalHistory ||= {})[N.code]=N;
    delete N.contract;
    if(reason)w.inbox.unshift({id:'national-end:'+w.year+':'+N.code,type:'info',y:w.year,wk:w.week,title:reason,body:'俱乐部职位和原国家队履历已保留。'});
    w.nation=null;return true;
  }
  function invitation(w) {
    if(!w.classic||w.nation?.contract||w.classic.invitationYear===w.year||w.week!==8)return;
    const qualified=NX.Nation.RAW.filter(n=>position(w,n.code).score>=position(w,n.code).threshold)
      .sort((a,b)=>b.rep-a.rep);
    const choice=qualified[0];if(!choice)return;
    w.classic.invitationYear=w.year;
    w.nationalInvitation={code:choice.code,year:w.year};
    w.inbox.unshift({id:'national-job:'+w.year,type:'info',y:w.year,wk:w.week,title:choice.name+'足协发出主教练邀请',body:'可从经典模式的国家队管理中查看目标及薪资。'});
  }
  const nationalWeeks=w=>w.classic?intl:NX.Nation.WINDOWS;
  function nationalFixture(w) {
    const N=w.nation;
    if(!N)return null;
    if(w.week>=45&&w.week<=51&&N.tournament&&!N.tournament.done&&N.lastTourWeek!==w.week)
      return NX.Nation.tourNextUserMatch(w)||'ai';
    return N.fixtures.filter(f=>f.week<=w.week&&!f.done).sort((a,b)=>a.week-b.week)[0]||null;
  }
  function prepareInternational(w) {
    const N=w.nation;if(!N||!w.classic||(w.week<45||w.week>51)||N.completedInternationalYear===w.year)return;
    const {r,save}=NX.World.rngOf(w);
    const comp=NX.Nation.isWC(w.year)?'wc':NX.Nation.isCont(w.year)?NX.Nation.CONT[NX.Nation.BY[N.code].conf]:null;
    if(N.legacyTournament){N.tournament=N.legacyTournament;delete N.legacyTournament;}
    else if(comp)NX.Nation.startTournament(w,comp,r);
    N.completedInternationalYear=w.year;
    save();
  }
  function playNational(w,f,S) {
    if(!w.nation||!f)return null;
    const N=w.nation,{r,save}=NX.World.rngOf(w);
    if(f==='ai'){
      if(N.lastTourWeek===w.week||nationalFixture(w)!=='ai')return null;
      NX.Nation.tourStep(w,r,null);N.lastTourWeek=w.week;save();return null;
    }
    const current=nationalFixture(w);
    if(!current||typeof current!=='object'||current.key!==f.key)return null;
    f=current;
    if(f.done||(f.tour&&N.lastTourWeek===w.week))return null;
    if(!S){S=NX.Match.create(NX.Nation.matchSpecFor(w,f,'ai'));S.fast=true;NX.Match.simulate(S);}
    const result=NX.Nation.recordUser(w,f,S,r);
    if(f.tour){
      const goals=S.teams.map(t=>t.score);
      goals.pens=S.result.pens?S.result.winner:undefined;
      NX.Nation.tourStep(w,r,goals);N.lastTourWeek=w.week;
    }else if(['wcq','nl'].includes(f.comp))NX.Nation.simGroupOthers(w,f.comp,r);
    save();return result;
  }
  function simulateNation(w) {
    prepareInternational(w);
    let next=nationalFixture(w);
    for(let i=0;next&&i<64;i++){const key=next==='ai'?'ai':next.key;playNational(w,next);next=nationalFixture(w);if(next&&(next==='ai'?'ai':next.key)===key)break;}
  }
  function nationalOpponents(w) {
    if(!w.classic||!intl.includes(w.week))return;
    NX.Nation.ensurePools(w);
    const key=w.year+':'+w.week;
    if(w.classic.lastNationalOpponents===key)return;
    w.classic.lastNationalOpponents=key;
    const r=new NX.RNG(w.seed+':AI-international:'+key), c=w.clubs[w.userClub], own=w.nation?.code;
    const occupied=new Set((w.nation?.fixtures||[]).filter(f=>f.week===w.week).flatMap(f=>[f.home,f.away]));
    occupied.add(own);
    const available=r.shuffle(NX.Nation.RAW.filter(n=>!occupied.has(n.code)));
    const squads=new Map(available.map(n=>[n.code,NX.Nation.bestXI(w,NX.Nation.aiSquad(w,n.code))]));
    const teams=available.filter(n=>squads.get(n.code).length>=7);
    const rows=[];
    while(teams.length>1){
      const n=teams.shift(), code=n.code;
      const nearby=teams.findIndex(x=>Math.abs(x.strength-n.strength)<20);
      const [{code:other}]=teams.splice(Math.max(nearby,0),1);
      const [gf,ga]=NX.Nation.quick(w,code,other,r,.13);
      const selected=[...squads.get(code),...squads.get(other)];
      rows.push({code,other,gf,ga,players:selected.map(p=>p.id)});
      for(const [side,players] of [squads.get(code),squads.get(other)].entries())for(const p of players){
        p.caps=(p.caps||0)+1;p.fitness=Math.max(40,(p.fitness||100)-r.int(9,19));
        if(side===0?gf>ga:ga>gf){p.internationalForm=Math.min(10,(p.internationalForm||0)+1);p.value=NX.M.value(p);}
        if(r.chance(.02))p.injury=Math.max(p.injury||0,r.int(1,3));
      }
    }
    if(rows.length){
      (w.classic.internationalResults ||= {})[key]=rows;
      const reports=rows.map(x=>({...x,players:x.players.filter(id=>w.players[id]?.club===c.id)})).filter(x=>x.players.length);
      if(reports.length){
        const body=reports.map(x=>NX.Nation.BY[x.code].name+' '+x.gf+'–'+x.ga+' '+NX.Nation.BY[x.other].name+' · '+x.players.map(id=>w.players[id].name).join('、')).join('；');
        NX.News.add(w,'national','国家队窗口 · 俱乐部球员征召动态',body,{club:w.userClub});
      }
    }
  }
  function closeNationalYear(w,rng) {
    const N=w.nation;if(!N?.contract)return;
    const {contract}=N;
    NX.Nation.seasonEnd(w,rng);
    if(N.rep<contract.target-8)leave(w,'国家足协提前解约');
    else if(contract.until<=w.year)contract.until=w.year+2;
  }
  function cupInit(w,rng) {
    const cups={};
    for(const [country] of domestic){
      const clubs=rng.shuffle(w.leagues.filter(l=>l.country===country).flatMap(l=>l.clubs));
      if(clubs.length<2)continue;
      const power=2**Math.floor(Math.log2(clubs.length));
      const prelim=(clubs.length-power)*2;
      cups[country]={rounds:[pair(clubs.slice(0,prelim))],byes:clubs.slice(prelim),round:0,results:[],winner:null};
      if(!prelim){cups[country].rounds[0]=pair(clubs);cups[country].byes=[];}
    }
    return cups;
  }
  const pair=clubs=>Array.from({length:clubs.length/2},(_,i)=>clubs.slice(i*2,i*2+2));
  function cupFixtures(w,week) {
    const round=cupWeeks.indexOf(week);if(round<0)return [];
    return Object.entries(w.season.domestic||{}).flatMap(([country,c])=>(c.rounds[round]||[]).map(([home,away],i)=>
      ({key:`DC:${country}:${round}:${i}`,comp:'cup',domestic:country,round,home,away})));
  }
  function cupResult(w,f,S) {
    const c=w.season.domestic[f.domestic],winner=S.result.winner===0?f.home:f.away;
    c.results.push({key:f.key,round:f.round,winner,h:f.home,a:f.away,hs:S.teams[0].score,as:S.teams[1].score});
    const rows=c.results.filter(r=>r.round===f.round);
    if(rows.length!==c.rounds[f.round].length)return;
    const teams=rows.map(r=>r.winner).concat(f.round===0?c.byes:[]);
    if(teams.length===1){
      c.winner=teams[0];w.clubs[c.winner].cups++;
      NX.News.add(w,'title',w.clubs[c.winner].name+' 赢得国内杯赛',f.domestic+'杯赛决赛已结算。',{club:c.winner});
    }else c.rounds[f.round+1]=pair(teams);
  }
  function clubRotation(w,c,f) {
    if(!w.classic||c.id===w.userClub)return c;
    const roster=c.squad.map(id=>w.players[id]).filter(Boolean);
    const other=w.season.europe?.schedule.some(m=>m.week>=w.week&&m.week<=w.week+1&&(m.home===c.id||m.away===c.id));
    const tired=roster.filter(p=>p.fitness<66).map(p=>p.id);
    const blocked=f.comp==='league'&&(tired.length||other)?roster.filter(p=>p.fitness<(other?77:66)).map(p=>p.id):[];
    if(!blocked.length)return c;
    const rotated={...c,squad:c.squad.filter(id=>!blocked.includes(id)),lineup:null};
    if(rotated.squad.length<16)return c;
    NX.Club.autoLineup(w,rotated);return rotated;
  }
  function poisson(rng, lam) { const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= rng.next(); } while (p > L && k < 12); return k - 1; }
  function quickSim(w, f, rng) {
    const hc = clubRotation(w,w.clubs[f.home],f), ac = clubRotation(w,w.clubs[f.away],f);
    const strength = c => NX.Club.strength(w,c) + (NX.Club.sr(w,c,'head')-50)/12 +
      NX.U.avg(c.lineup.slots.map(id=>w.players[id]?.fitness||60))/12 + (c.formIdx||0)*2;
    const plan=(c,o)=>{const r=NX.Dynasty.record(w,c);if(!r||r.matches<5)return 0;const p=NX.Dynasty.report(w,c,o);return Math.min(1.2,Math.max(0,p.notes.length-1)*.4+(r.matches>=20?.4:0));};
    const sh = strength(hc)+plan(hc,ac), sa = strength(ac)+plan(ac,hc);
    const lh = clamp(1.4 * Math.exp((sh - sa) / 14) + (f.final ? 0 : 0.18), 0.2, 4.5), la = clamp(1.15 * Math.exp((sa - sh) / 14), 0.15, 4.2);
    let hs = poisson(rng, lh), as = poisson(rng, la);
    let pens = null, winner = hs > as ? 0 : hs < as ? 1 : -1;
    const ko = f.comp === 'cup';
    if (winner < 0 && ko) { const ph = 3 + Math.round(rng.next() * 2), pa = 3 + Math.round(rng.next() * 2); pens = ph === pa ? [ph + 1, pa] : [ph, pa]; winner = pens[0] > pens[1] ? 0 : 1; }
    const S = { _quick: true, teams: [{ score: hs,id:hc.id,idx:0,formation:hc.formation,tactics:NX.Dynasty.report(w,hc,ac).tactics,tendency:{} }, { score: as,id:ac.id,idx:1,formation:ac.formation,tactics:NX.Dynasty.report(w,ac,hc).tactics,tendency:{} }], result: { winner, pens }, events: [], pairs: {}, hl: null, _ps: [] };
    [hc, ac].forEach((c, ti) => {
      NX.Club.validateLineup(w, c);
      const selected=c.lineup.slots.map(id=>w.players[id]).filter(Boolean);
      const xi=(selected.length===11?selected:NX.Club.teamSpec(w,c,'ai').players).map((p,i)=>NX.M.matchRole(p,NX.Club.formationSlots(c)[i][0]));
      S.teams[ti].startingPlayers=xi.map(p=>p.id);
      const safety=NX.Club.staffEffects(w,c).injurySafety;
      const goals = ti ? as : hs;
      const atk = p => ({ ST: 6, CF: 6, LW: 4, RW: 4, CAM: 3.5, LM: 2.5, RM: 2.5, CM: 1.6, CDM: 0.7, LB: 0.6, RB: 0.6, CB: 0.5, GK: 0 }[p.pos] || 1) * (0.5 + p.ovr / 100);
      const st = {}; xi.forEach(p => { st[p.id] = { mins: 90, goals: 0, assists: 0, rating: 6.2 + (p.ovr - 70) / 40 + rng.next() * 0.8 }; });
      for (let g = 0; g < goals; g++) {
        const sc = rng.weighted(xi, atk); if (!sc) continue; st[sc.id].goals++; st[sc.id].rating += 0.9;
        S.events.push({ type: 'goal', min: 1 + Math.floor(rng.next() * 90), scorer: sc.id });
        if (rng.next() < 0.75) { const as_ = rng.weighted(xi.filter(x => x !== sc), p => atk(p) + 1.5); if (as_) { st[as_.id].assists++; st[as_.id].rating += 0.5; } }
      }
      const conceded = ti ? hs : as; xi.forEach(p => { if (['GK', 'CB', 'LB', 'RB'].includes(p.pos)) st[p.id].rating += conceded === 0 ? 0.6 : -0.25 * conceded; });
      const won = winner === ti; xi.forEach(p => { st[p.id].rating = clamp(+(st[p.id].rating + (won ? 0.3 : winner === 1 - ti ? -0.3 : 0)).toFixed(1), 4, 10); S._ps.push({ pid: p.id, role:p.pos, team: ti, st: st[p.id], stamina: clamp((p.fitness || 100) - 22 - rng.next() * 8, 30, 100), injured: rng.next() < 0.012*safety, red: rng.next() < 0.0025, yellow: rng.next() < 0.07 ? 1 : 0 }); });
    });
    return S;
  }
  NX.Classic={top,extra,asian,domestic,intl,leagueWeeks,lastWeek,seasonWeeks,weekStamp,windows,install,prepare,migrateNow,position,apply,appoint,leave,invitation,quickSim,
    nationalWeeks,nationalFixture,prepareInternational,playNational,simulateNation,nationalOpponents,closeNationalYear,cupInit,cupFixtures,cupResult,clubRotation};
})(globalThis.NX = globalThis.NX || {});

