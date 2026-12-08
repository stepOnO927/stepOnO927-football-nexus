// Custom European competition: 25 domestic qualifiers, seven playoff winners.
(function (NX) {
  'use strict';
  const groupWeeks=[5,8,14,17,21,25];
  const knockoutWeeks=[[27,28],[31,32],[36,37],[44]];
  const labels=['十六强','八强','半决赛','决赛'];
  const topCountries=()=>NX.Classic.top.map(x=>x[0]);
  const real=(w,id)=>!!w.clubs[id]?.real;
  const ranked=(w,league,prior)=>[...new Set([...(prior?.[league.id]||[]).filter(id=>league.clubs.includes(id)),...league.clubs.slice().sort((a,b)=>Number(real(w,b))-Number(real(w,a))||w.clubs[b].reputation-w.clubs[a].reputation||a.localeCompare(b))])].filter(id=>w.clubs[id]);
  const realCount=(w,ids)=>ids.filter(id=>real(w,id)).length;
  const capacity=w=>w.leagues.filter(l=>l.tier===0&&topCountries().includes(l.country)).reduce((n,l)=>n+Math.min(l.clubs.includes(w.userClub)&&!real(w,w.userClub)?4:5,realCount(w,l.clubs)),0);
  // Upgrade sparse legacy worlds only before a new season. Never rename or delete existing clubs.
  function ensureRealClubs(w){
    if(!w.classic||capacity(w)>=20)return 0;
    const rng=new NX.RNG(w.seed+':europe-heritage:'+w.year),used=new Set(Object.values(w.clubs).filter(c=>c.realKey).map(c=>c.realKey));
    const previousNames=w._clubNames;w._clubNames=new Set(Object.values(w.clubs).map(c=>c.name));let count=0;
    for(const l of w.leagues.filter(x=>x.tier===0&&topCountries().includes(x.country))){
      const lower=w.leagues.find(x=>x.country===l.country&&x.tier===1);
      if(!lower)continue;
      while(realCount(w,l.clubs)<4){
        const victim=l.clubs.filter(id=>!real(w,id)&&id!==w.userClub).sort((a,b)=>w.clubs[a].reputation-w.clubs[b].reputation)[0];
        if(!victim)break;
        let id=lower.clubs.filter(id=>real(w,id)&&id!==w.userClub).sort((a,b)=>w.clubs[b].reputation-w.clubs[a].reputation)[0];
        if(id){lower.clubs[lower.clubs.indexOf(id)]=victim;}
        else{
          if(lower.clubs.length>=20)break;
          const pair=Object.entries(NX.ClubArchive.clubs).filter(([key,c])=>c.country===l.country&&!used.has(key)).sort((a,b)=>(b[1].level||85)-(a[1].level||85))[0];
          if(!pair)break;
          const [key,meta]=pair,rc=NX.ClubArchive.nearest(key,w.year)||meta,level=rc.level||78;
          const c=NX.World.genClub(w,rng,0,{name:rc.name,short:key,region:l.country,city:rc.city,colors:rc.colors,stadium:rc.stadium,style:rc.template});
          Object.assign(c,{real:true,realKey:key,latin:rc.latin,era:rc.era,archiveLevel:level,rosterSimulated:true,reputation:NX.U.clamp(level+rng.int(-3,3),55,94)});
          NX.World.fillSquad(w,rng,c,level);
          NX.World.genYouth(w,rng,c,5,level-4);
          for(const role of NX.Club.STAFF_ROLES){const s=NX.World.genStaff(w,rng,role.id,level);s.club=c.id;c.staff[role.id]=s.id;}
          NX.Club.autoLineup(w,c);NX.Club.assignSponsor(w,c,rng);
          id=c.id;used.add(key);lower.clubs.push(victim);
        }
        l.clubs[l.clubs.indexOf(victim)]=id;w.clubs[id].league=l.id;w.clubs[victim].league=lower.id;count++;
      }
    }
    if(previousNames)w._clubNames=previousNames;else delete w._clubNames;
    if(count)NX.LivingWorld.init(w,true);
    return count;
  }
  function qualifiers(w,prior) {
    const tops=w.leagues.filter(l=>l.tier===0&&topCountries().includes(l.country));
    const other=w.leagues.filter(l=>l.tier===0&&!topCountries().includes(l.country)&&(NX.HeritageData.countries.has(l.country)||l.country==='EUR'||NX.Classic.extra.some(x=>x[0]===l.country)));
    const lists=tops.map(l=>ranked(w,l,prior)),selections=lists.map(ids=>ids.slice(0,5));
    let domestic=selections.flat();
    // Retain normal league qualifiers whenever possible. If under 20, replace the lowest-ranked
    // fictional direct qualifiers (never the player's qualified club) with the best real reserves.
    const protectedId=w.userClub;
    while(realCount(w,domestic)<20){
      const options=lists.map((ids,i)=>({i,to:ids.findIndex(id=>real(w,id)&&!selections[i].includes(id)),from:selections[i].findLastIndex(id=>!real(w,id)&&id!==protectedId)}))
        .filter(x=>x.from>=0&&x.to>=0).sort((a,b)=>a.to-b.to||b.from-a.from||a.i-b.i);
      if(!options.length)break;
      const {i,to,from}=options[0];selections[i][from]=lists[i][to];domestic=selections.flat();
    }
    const pools=other.map(l=>ranked(w,l,prior));
    // Seven playoff slots; rotating draw across historical European associations, weighted
    // by league finishing rank, with a qualified player club kept in the draw.
    const r=new NX.RNG(w.seed+':heritage-preview:'+w.year);
    const candidates=pools.flatMap(ids=>ids.slice(0,4).map((id,rank)=>({id,rank,score:100-rank*24+Number(real(w,id))*24+r.float(0,36)}))).filter(x=>!domestic.includes(x.id));
    candidates.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    const playoff=candidates.slice(0,14).map(x=>x.id);
    if(candidates.some(x=>x.id===w.userClub&&x.rank===0)&&!playoff.includes(w.userClub)&&playoff.length===14)playoff[13]=w.userClub;
    return {domestic,playoff};
  }
  const row=()=>({p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0,form:[]});
  function reward(w,e,key,id,base) {
    if(e.paid[key])return;
    const amount=Math.round(base*.6*Math.min(1, .55+(w.year-1995)*.015));
    e.paid[key]=amount;
    const c=w.clubs[id];c.money+=amount;
    NX.Club.book(c,'income','europePrize',amount);
  }
  function init(w) {
    const {domestic,playoff}=qualifiers(w,w.classic.qualifiers);
    const r=new NX.RNG(w.seed+':euro-qual:'+w.year);
    const draw=r.shuffle(playoff.slice());
    return {year:w.year,domestic,entrants:[],groups:[],table:{},schedule:Array.from({length:7},(_,i)=>
      ({key:'CL:Q:'+i,comp:'europe',stage:'qualifier',home:draw[i],away:draw[13-i],week:2,knockout:true})),
      results:{},rounds:[],stats:{},paid:{},winner:null};
  }
  function groupDraw(w,e) {
    const winners=e.schedule.filter(f=>f.stage==='qualifier').map(f=>e.results[f.key].winner);
    e.entrants=e.domestic.concat(winners);
    const seeded=e.entrants.slice().sort((a,b)=>w.clubs[b].reputation+(w.clubs[b].continentalTitles||0)*2-w.clubs[a].reputation-(w.clubs[a].continentalTitles||0)*2);
    const r=new NX.RNG(w.seed+':euro-group:'+w.year);
    let best=null, coll=Infinity;
    const country=id=>w.clubs[id].country;
    for(let attempt=0;attempt<192;attempt++){
      const groups=Array.from({length:8},()=>[]);
      let penalty=0;
      for(let pot=0;pot<4;pot++){
        const options=r.shuffle(groups.slice());
        for(const team of r.shuffle(seeded.slice(pot*8,pot*8+8))){
          const i=options.findIndex(g=>!g.some(id=>country(id)===country(team)));
          const group=options.splice(Math.max(i,0),1)[0];
          if(i<0)penalty++;
          group.push(team);
        }
      }
      if(penalty<coll){best=groups;coll=penalty;}
      if(!penalty)break;
    }
    e.groups=best;
    e.table=Object.fromEntries(e.entrants.map(id=>[id,row()]));
    const pairings=[[[0,3],[1,2]],[[2,0],[3,1]],[[0,1],[2,3]]];
    for(const [g,teams] of e.groups.entries())for(let round=0;round<6;round++){
      for(const [i,base] of pairings[round%3].entries()){
        const [a,b]=round<3?base:base.slice().reverse();
        e.schedule.push({key:`CL:G:${g}:${round}:${i}`,comp:'europe',stage:'group',group:g,round,week:groupWeeks[round],home:teams[a],away:teams[b]});
      }
    }
    for(const id of e.entrants)reward(w,e,'entry:'+id,id,15e6);
    NX.News.add(w,'europe','欧冠八组抽签揭晓',e.groups.map((group,i)=>
      String.fromCharCode(65+i)+'组 '+group.map(id=>w.clubs[id].short).join(' / ')).join('；'));
  }
  function change(r,gf,ga){
    r.p++;r.gf+=gf;r.ga+=ga;
    const f=gf>ga?'W':gf<ga?'L':'D';
    r.pts+=f==='W'?3:f==='D'?1:0;
    r[f==='W'?'w':f==='D'?'d':'l']++;
    r.form.push(f);if(r.form.length>5)r.form.shift();
  }
  const sortRows=(a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.id.localeCompare(b.id);
  function table(e,i) {return (e.groups[i]||[]).map(id=>({id,...e.table[id]})).sort(sortRows);}
  function createRound(w,e,index,pairs) {
    const weeks=knockoutWeeks[index];
    const ties=pairs.map(([home,away],i)=>{
      const key=`CL:K:${index}:${i}`;
      const f={key:key+':0',comp:'europe',stage:'knockout',round:index,tie:i,leg:0,home,away,week:weeks[0],knockout:index===3,neutral:index===3};
      e.schedule.push(f);
      if(weeks[1])e.schedule.push({...f,key:key+':1',home:away,away:home,leg:1,week:weeks[1]});
      return {home,away,keys:weeks.map((_,leg)=>key+':'+leg),winner:null};
    });
    e.rounds[index]=ties;
    const prize=[10e6,12e6,15e6,20e6][index];
    for(const id of pairs.flat())reward(w,e,'round:'+index+':'+id,id,prize);
    NX.News.add(w,'europe','欧冠'+labels[index]+'对阵出炉',ties.map(t=>w.clubs[t.home].short+' vs '+w.clubs[t.away].short).join('；'));
  }
  function firstKnockout(w,e) {
    const groups=e.groups.map((_,i)=>table(e,i));
    const winners=groups.map(t=>t[0].id), runners=groups.map(t=>t[1].id);
    const r=new NX.RNG(w.seed+':euro-r16:'+w.year);
    const indexes=r.shuffle(runners.map((_,i)=>i));
    function draw(n,available,avoidCountry) {
      if(n===8)return [];
      for(const i of available){
        if(i===n||(avoidCountry&&w.clubs[winners[n]].league===w.clubs[runners[i]].league))continue;
        const rest=draw(n+1,available.filter(x=>x!==i),avoidCountry);
        if(rest)return [[runners[i],winners[n]],...rest];
      }
      return null;
    }
    createRound(w,e,0,draw(0,indexes,true)||draw(0,indexes,false));
  }
  function aggregate(e,f){
    if(f.stage!=='knockout'||!f.leg)return null;
    const first=e.results[e.rounds[f.round][f.tie].keys[0]];
    return first?[first.as,first.hs]:null;
  }
  function complete(w,f,S) {
    const e=w.season.europe;if(!e||e.results[f.key])return false;
    const hs=S.teams[0].score,as=S.teams[1].score;
    const events=S.events.filter(g=>g.type==='goal').map(g=>({side:g.team??null,minute:g.minute??g.min??null,scorer:g.scorer??null,assist:g.assist??null}));
    const winner=S.result.winner===0?f.home:S.result.winner===1?f.away:null;
    const result=e.results[f.key]={h:f.home,a:f.away,week:f.week,hs,as,winner,events,pens:S.result.pens};
    if(f.stage!=='qualifier')for(const ps of (S._quick?S._ps:NX.Match.playerStats(S))){
      if(!ps.st.mins)continue;
      const p=e.stats[ps.pid]||=( {apps:0,goals:0,assists:0,rating:0,club:ps.team===0?f.home:f.away} );
      if(p.minutes==null&&p.apps>0)p.legacyApps=p.apps;
      p.apps++;p.goals+=ps.st.goals;p.assists+=ps.st.assists;p.rating+=ps.st.rating;p.minutes=(p.minutes||0)+ps.st.mins;p.weightedRating=(p.weightedRating||0)+ps.st.rating*ps.st.mins;
      const player=w.players[ps.pid];if(player&&ps.st.rating>=8){player.euroForm=Math.min(15,(player.euroForm||0)+1);player.value=NX.M.value(player);}
    }
    if(f.stage==='qualifier'){
      if(!e.groups.length&&e.schedule.every(g=>e.results[g.key]))groupDraw(w,e);
    }else if(f.stage==='group'){
      change(e.table[f.home],hs,as);change(e.table[f.away],as,hs);
      if(winner)reward(w,e,f.key,winner,2e6);
      else for(const id of [f.home,f.away])reward(w,e,f.key+':'+id,id,700000);
      if(f.round===5&&!e.rounds.length&&e.schedule.filter(g=>g.stage==='group').every(g=>e.results[g.key]))firstKnockout(w,e);
    }else {
      const ties=e.rounds[f.round],tie=ties[f.tie];
      if(tie.keys.every(key=>e.results[key])){
        const prior=aggregate(e,f)||[0,0];
        tie.aggregate=f.leg?[as+prior[1],hs+prior[0]]:[hs,as];
        tie.winner=winner;
      }
      if(ties.every(t=>t.winner)&&!e.rounds[f.round+1]&&!e.winner){
        if(f.round===3){
          e.winner=winner;const c=w.clubs[winner];c.continentalTitles=(c.continentalTitles||0)+1;
          c.reputation=Math.min(99,c.reputation+3);c.fans=Math.round(c.fans*1.08);
          reward(w,e,'champion',winner,25e6);
          if(winner===w.userClub)NX.Empire.initProfile(w).honours.push({y:w.year,t:'欧洲冠军联赛冠军'});
          for(const id of c.squad)if(e.stats[id]?.club===winner)w.players[id].honors.push(w.year+' 欧冠冠军');
          NX.News.add(w,'europe',c.name+' 捧起欧冠奖杯','中立场决赛 '+hs+'–'+as+(S.result.pens?' · 点球 '+S.result.pens.join('–'):'')+'。',{club:winner});
        }else {
          const adv=new NX.RNG(w.seed+':euro-ko:'+w.year+':'+f.round).shuffle(ties.map(t=>t.winner));
          createRound(w,e,f.round+1,Array.from({length:adv.length/2},(_,i)=>adv.slice(i*2,i*2+2)));
        }
      }
    }
    const today=e.schedule.filter(m=>m.week===f.week);
    if(today.every(m=>e.results[m.key])) {
      const digest=today.map(m=>{const r=e.results[m.key];return w.clubs[m.home].short+' '+r.hs+'–'+r.as+' '+w.clubs[m.away].short;});
      const detail=f.stage==='group'?' · '+e.groups.map((_,i)=>String.fromCharCode(65+i)+'组领跑 '+w.clubs[table(e,i)[0].id].short).join('／'):'';
      NX.News.add(w,'europe',fixtureName(f)+' · 全部赛果',digest.join('；')+detail);
      if(f.stage==='group'){
        e.clinched ||= {};e.eliminated ||= {};
        for(const [i] of e.groups.entries()){
          const rows=table(e,i), lower=rows.slice(2);
          for(const row of rows){
            if(!e.clinched[row.id]&&lower.every(r=>row.pts>r.pts+(6-r.p)*3)){
              e.clinched[row.id]=true;NX.News.add(w,'europe',w.clubs[row.id].name+' 锁定出线','小组积分 '+row.pts+'，已确定晋级。',{club:row.id});
            }
            if(!e.eliminated[row.id]&&row.pts+(6-row.p)*3<rows[1].pts){
              e.eliminated[row.id]=true;NX.News.add(w,'europe',w.clubs[row.id].name+' 确定出局','剩余比赛的最高积分已无法追上小组第二。',{club:row.id});
            }
          }
        }
      }
    }
    if(winner&&f.stage!=='qualifier'){
      const other=winner===f.home?f.away:f.home;
      if(w.clubs[other].reputation-w.clubs[winner].reputation>=10)NX.News.add(w,'europe',w.clubs[winner].name+' 制造冷门',w.clubs[f.home].name+' '+hs+'–'+as+' '+w.clubs[f.away].name,{club:winner});
    }
    return result;
  }
  function preview(w,fixture) {
    if(fixture?.comp!=='europe')return [];
    return w.season.europe.schedule.filter(f=>f.week===fixture.week&&f.key!==fixture.key).map(f=>{
      const result=w.season.europe.results[f.key];
      return result?{f,events:result.events,hs:result.hs,as:result.as}:{f,S:NX.Season.simFixture(w,f)};
    });
  }
  function sync(w,fixture,results=[]) {
    const current=w.season.europe;if(!current)return;
    const planned=new Map(results.map(r=>[r.f.key,r.S]));
    for(const f of current.schedule.filter(f=>f.week===fixture.week&&f.key!==fixture.key&&!current.results[f.key]))NX.Season.playFixture(w,f,planned.get(f.key));
  }
  function liveTable(w,fixture,other,S,minute) {
    const e=w.season.europe,index=fixture.group;
    if(index==null)return [];
    const rows=Object.fromEntries(e.groups[index].map(id=>[id,{id,...e.table[id],form:e.table[id].form.slice()}]));
    if(e.results[fixture.key])return Object.values(rows).sort(sortRows);
    const matches=other.filter(r=>r.f.group===index&&!e.results[r.f.key]).map(r=>{
      const hits=(r.S?.events||r.events).filter(g=>(!r.S||g.type==='goal')&&(g.minute??g.min)<=minute);
      return [r.f.home,r.f.away,hits.filter(g=>(g.side??g.team)===0).length,hits.filter(g=>(g.side??g.team)===1).length];
    });
    matches.push([fixture.home,fixture.away,S.teams[0].score,S.teams[1].score]);
    for(const [h,a,hs,as] of matches){change(rows[h],hs,as);change(rows[a],as,hs);}
    return Object.values(rows).sort(sortRows);
  }
  function bestXI(w,e) {
    const score=([id,x])=>{const avg=!x.legacyApps&&x.minutes>=180&&x.weightedRating!=null?x.weightedRating/x.minutes:x.rating/Math.max(1,x.apps);return avg+Math.min(.20,(x.minutes||x.apps*80)/4500)+Math.min(.15,((x.goals||0)+(x.assists||0))*.025);};
    const stars=Object.entries(e.stats).filter(([id,x])=>x.apps>=3&&w.players[id]&&(!x.minutes||x.minutes>=180||x.legacyApps>=3))
      .sort((a,b)=>score(b)-score(a)||a[0].localeCompare(b[0]));
    return ['G','D','M','A'].flatMap((family,i)=>stars.filter(([id])=>NX.M.FAMILY[w.players[id].pos]===family).slice(0,[1,4,3,3][i]).map(([id])=>id));
  }
  function archive(w,summary) {
    const e=w.season.europe;if(!e)return;
    const xi=bestXI(w,e), final=e.rounds[3]?.[0];
    summary.europe={winner:e.winner,final:e.rounds[3]?.[0]||null,stats:e.stats,groups:e.groups,table:e.table,
      xi,finalists:final?[final.home,final.away]:[],finalResult:final?e.results[final.keys[0]]:null,
      playerNames:Object.fromEntries(Object.keys(e.stats).filter(id=>w.players[id]).map(id=>[id,w.players[id].name]))};
    summary.continental=e.winner;
    w.classic.qualifiers=Object.fromEntries(w.leagues.map(l=>[l.id,NX.Season.table(w,l.id).map(t=>t.id)]));
  }
  function fixtureName(f) {
    const phase=f.stage==='qualifier'?'资格赛':f.stage==='group'?'小组赛第 '+(f.round+1)+' 轮':labels[f.round]+(f.round===3?'':f.leg?' · 次回合':' · 首回合');
    return '欧冠 '+phase;
  }
  function upgrade(w){
    const e=w.season?.europe;if(!w.classic||!e||Object.keys(e.results||{}).length||e.entrants.length)return false;
    if(realCount(w,e.domestic)>=20)return false;
    if(w.week===0&&!w.season.results.length&&!Object.keys(w.season.played||{}).length&&capacity(w)<20){
      const finances=Object.fromEntries(Object.values(w.clubs).map(c=>[c.id,c.fin.season])),stats=Object.fromEntries(Object.values(w.players).map(p=>[p.id,p.stats]));
      if(ensureRealClubs(w)){NX.Season.init(w);for(const [id,x] of Object.entries(finances))w.clubs[id].fin.season=x;for(const [id,x] of Object.entries(stats))w.players[id].stats=x;return true;}
    }
    if(capacity(w)>=20){w.season.europe=init(w);return true;}return false;
  }
  NX.Europe={init,qualifiers,ensureRealClubs,upgrade,realCount,table,aggregate,complete,preview,sync,liveTable,archive,bestXI,fixtureName,labels,groupWeeks,knockoutWeeks};
})(globalThis.NX = globalThis.NX || {});

