// Source-linked club archive. Materialize only the selected roster; do not flood the career market.
(function(NX){
  'use strict';
  const raw=NX.ClubArchiveRaw, clamp=NX.U.clamp;
  const clean=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const personKey=(name,birth)=>clean(name)+':'+birth;
  const original=new Map(NX.REAL.players.map(e=>[personKey(e.latin,e.birth),e]));
  const G={GK:'GK',DF:'D',MF:'M',FW:'A',FB:'D',DM:'CDM',AM:'CAM',W:'A',CB:'CB',LB:'LB',RB:'RB',CM:'CM',CAM:'CAM',CDM:'CDM',LM:'LM',RM:'RM',LW:'LW',RW:'RW',ST:'ST',CF:'CF'};
  const group={D:['CB','LB','RB','CB'],M:['CM','CDM','CAM','CM'],A:['ST','LW','RW','ST']};
  const shape={GK:[0,2,-2,1,-3,-4],CB:[-5,-26,-7,-12,5,4],LB:[7,-22,0,0,4,0],RB:[7,-22,0,0,4,0],CM:[-3,-4,6,3,-8,0],CDM:[-4,-11,5,-2,5,4],CAM:[4,4,7,6,-22,-5],ST:[5,9,-8,1,-25,4],CF:[4,6,0,3,-24,1],LW:[9,3,0,8,-26,-5],RW:[9,3,0,8,-26,-5],LM:[6,-2,3,5,-15,0],RM:[6,-2,3,5,-15,0]};
  const eras={...NX.REAL.eras},clubs={...NX.REAL.CLUBS};
  const sourceFor=src=>/^https:\/\//i.test(src)?src:'https://en.wikipedia.org/wiki/'+encodeURIComponent(src.replaceAll(' ','_'));
  function meta(key,row){
    const [m]=raw[key], [year,coach,rank,src,players]=row;
    const rankNo=parseInt(rank,10);
    const base=m.level||((['ENG','ESP','FRA','GER','ITA'].includes(m.country)?75:68)+(rankNo&&rankNo<=4?4:0)+(/winner|champion|1st/i.test(rank)?5:0));
    return {club:key,name:m.cn,latin:m.en,country:m.country,city:m.city,stadium:(m.stadia.find(s=>year<=s[0])||m.stadia.at(-1))[1],colors:m.colors,era:year,coach,coachCn:coach||'暂缺资料',coachSkill:null,formation:'4-3-3',template:m.template||'balanced',archive:true,mixed:!!m.mixed,level:clamp(base,62,85),source:sourceFor(src),challenge:m.mixed?'历届国家队报名名单中的历史效力记录混编，不是同一赛季的完整俱乐部名单；每位球员保留原始年代与名单来源。':'历史阵容来源：'+src+'；位置、评分与战术为游戏设计值。',count:players.length};
  }
  for(const [key,[m,rows]] of Object.entries(raw)){
    for(const row of rows)if(!eras[key+':'+row[0]])eras[key+':'+row[0]]=meta(key,row);
    if(!clubs[key])clubs[key]=eras[key+':'+Math.max(...rows.map(r=>r[0]))];
  }
  // Identity-only entries deliberately have no fabricated historic squads or coaches.
  for(const e of NX.HeritageData.entries)if(!clubs[e.key]){
    const level=clamp(58+Math.round(Math.sqrt(e.apps)*5)+(['GER','ESP','ITA','FRA','ENG'].includes(e.country)?6:0),59,85);
    clubs[e.key]={club:e.key,name:e.name,latin:e.latin,country:e.country,city:e.city||e.name,stadium:e.name+' 主场',colors:['#284f85','#d9e2f2'],era:Math.min(2026,Math.max(2000,e.last+1)),formation:'4-3-3',template:'balanced',archive:true,identityOnly:true,level,source:NX.HeritageData.source,coachCn:'模拟教练',challenge:'真实俱乐部身份及历史欧冠参赛记录；没有已核实年代阵容，本队使用模拟球员和比赛参数。'};
  }
  function club(key,year){return eras[key+':'+year]||clubs[key]||null;}
  function nearest(key,year){
    const variants=Object.values(eras).filter(e=>e.club===key);
    return variants.sort((a,b)=>Math.abs(a.era-year)-Math.abs(b.era-year)||a.era-b.era)[0]||clubs[key]||null;
  }
  function roster(key,year){
    const tuned=NX.REAL.players.filter(e=>e.club===key&&e.year===year);
    if(tuned.length>=11)return tuned;
    const r=raw[key]?.[1].find(row=>row[0]===year);
    if(!r)return tuned;
    const c=club(key,year),seen=new Set(tuned.map(e=>personKey(e.latin,e.birth))),result=tuned.slice();
    const counts={D:0,M:0,A:0};
    for(const [latin,cn,birth,nat,position,hint,apps,article,popularity,sourceYear,playerSource] of r[4]){
      if(seen.has(personKey(latin,birth)))continue;
      const old=original.get(personKey(latin,birth))||original.get(personKey(article,birth));
      const g=shape[hint]?hint:(G[position]||G[hint]||'M');
      const pos=shape[g]?g:group[g][counts[g]++%group[g].length];
      const rng=new NX.RNG('club-archive:'+key+':'+year+':'+article),eraYear=sourceYear||year,age=eraYear-birth;
      const rating=clamp(Math.round((c.level||76)-4-(c.country==='CHN'&&nat==='CHN'?12:0)+Math.min(5,Math.max(0,apps)/7)+Math.min(5,popularity/25)+rng.normal(0,3)-(age<21?3:0)-(age>34?2:0)),43,94);
      result.push({key:'hc-'+key+'-'+year+'-'+NX.hashStr(article+':'+birth).toString(36),person:old?.person||'archive:'+clean(article||latin)+':'+birth,cn,latin,nat,birth,year:eraYear,club:key,pos,alt:null,attrs:shape[pos].map(v=>clamp(rating+v+rng.int(-3,3),15,99)),skill:old?.skill||null,verified:true,source:sourceFor(playerSource||r[3]),archive:true,archiveApps:apps});
      seen.add(personKey(latin,birth));
    }
    return result;
  }
  function activeRoster(key,year,max=30){
    const all=roster(key,year);
    if(all.length<=max)return all;
    const score=p=>(p.archiveApps||0)*0.35+p.attrs.reduce((a,b)=>a+b,0)/6;
    const sorted=all.slice().sort((a,b)=>score(b)-score(a));
    const out=[];
    for(const [family,n] of Object.entries({G:3,D:8,M:8,A:7}))out.push(...sorted.filter(p=>NX.M.FAMILY[p.pos]===family).slice(0,n));
    for(const p of sorted)if(out.length<max&&!out.includes(p))out.push(p);
    return out.slice(0,max);
  }
  NX.ClubArchive={clubs,eras,club,nearest,roster,activeRoster,stats:{identities:Object.keys(clubs).length,clubs:Object.keys(raw).length,seasons:Object.values(raw).filter(x=>!x[0].mixed).reduce((n,x)=>n+x[1].length,0),mixedClubs:Object.values(raw).filter(x=>x[0].mixed).length}};
})(globalThis.NX=globalThis.NX||{});
