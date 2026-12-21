// Crossroads: independent seeded streams; no random draws while rendering.
(function(NX){
  'use strict';
  const {clamp}=NX.U;
  const groups={
    英语:'ENG SCO WAL IRL USA CAN AUS NZL GHA NGA JAM FIJ SOL', 西班牙语:'ESP ARG URU CHI MEX COL ECU PER PAR CRC PAN',
    法语:'FRA SEN CIV MLI CMR TAH', 葡萄牙语:'POR BRA', 德语:'GER AUT LIE',
    意大利语:'ITA SMR', 荷兰语:'NED', 阿拉伯语:'KSA QAT ALG MAR TUN EGY',
    韩语:'KOR',日语:'JPN',中文:'CHN',土耳其语:'TUR',波兰语:'POL',冰岛语:'ISL',
    丹麦语:'DEN',瑞典语:'SWE',挪威语:'NOR',克罗地亚语:'CRO',塞尔维亚语:'SRB',
    波斯语:'IRN',捷克语:'CZE',乌克兰语:'UKR',加泰罗尼亚语:'AND'
  };
  const language={};
  for(const [lang,list] of Object.entries(groups))for(const n of list.split(' '))language[n]=lang;
  // Simulated profiles, not claims of personal language proficiency.
  const local=n=>language[n]||({BEL:'荷兰语',SUI:'德语',SCA:'瑞典语'})[n]||'英语';
  function native(p){
    const pool={SUI:['德语','德语','法语','意大利语'],BEL:['法语','荷兰语'],CAN:['英语','英语','法语'],SCA:['瑞典语','丹麦语','挪威语']}[p.nat];
    return pool?pool[NX.hashStr(p.id)%pool.length]:local(p.nat);
  }
  const country=c=>c.id.startsWith('NAT_')?c.id.slice(4):c.country;
  const target=c=>c.teamLanguage||local(country(c));
  function level(p,lang){
    if(native(p)===lang)return 100;
    const exposure=lang==='英语'?25:5;
    return Math.max(p.fluency?.[lang]||0,exposure+NX.hashStr(p.id+lang)%25);
  }
  function report(w,c,ids=c.lineup?.slots||c.squad){
    const lang=target(c),team=ids.map(id=>w.players[id]).filter(Boolean);
    const bridge=new Set(team.filter(p=>level(p,lang)>=70).map(native));
    const rows=team.map(p=>({p,skill:level(p,lang),help:bridge.has(native(p))&&level(p,lang)<70}));
    const score=Math.round(rows.reduce((a,x)=>a+Math.min(100,x.skill+(x.help?18:0)),0)/Math.max(1,rows.length));
    return {lang,score,rows,bonus:rows.length?clamp((score-70)/16,-3,1.5):0};
  }
  function adapt(p,c,mins){
    const lang=target(c),now=level(p,lang);
    if(now>=100)return;
    (p.fluency||={})[lang]=Math.min(100,now+1+(mins>=30?1:0)+(c.languageCoach?2:0));
  }
  function develop(w,p,c,mins){
    if(!c)return 1;
    adapt(p,c,mins);
    const promise=p.rolePromise;
    if(promise&&promise.club!==c.id)delete p.rolePromise;
    if(p.rolePromise&&!p.injury&&!p.ban&&w.week){
      promise.minutes+=mins;
      if(++promise.weeks>=8){
        const ok=promise.minutes>=promise.target;
        p.morale=clamp(p.morale+(ok?5:-12),0,100);
        p.loyalty=clamp((p.loyalty||50)+(ok?3:-6),0,100);
        p.lastPromise={year:w.year,club:c.id,ok,minutes:promise.minutes};
        if(c.id===w.userClub){
          const msg=p.name+' · '+promise.minutes+'/'+promise.target+' 分钟，'+(ok?'兑现承诺，信任提升':'未兑现承诺，士气下降');
          record(w,msg);w.inbox.unshift({id:'role-'+p.id+'-'+w.year+'-'+w.week,type:'info',title:'出场承诺复盘',body:msg,pid:p.id,y:w.year,wk:w.week});
        }
        delete p.rolePromise;
      }
    }
    if(!w.classic||p.age>24||p.injury||p.ban||!w.week)return 1;
    const d=p.pathway||={weeks:0,minutes:0,trend:0};
    d.weeks++;d.minutes+=mins;
    const needed=p.youth?70:p.pos==='GK'?270:225;
    if(d.weeks>=10){
      const bad=d.minutes<needed/3,good=d.minutes>=needed&&p.morale>=55;
      const old=p.pot;
      const limit=NX.ArchiveMarket.ordinary(w,p)?NX.ArchiveMarket.potential(w,p):99;
      const delta=bad?(p.youth?-1:-2):good&&p.professionalism>=50?1:0;
      p.pot=Math.max(p.ovr,Math.min(Math.max(old,limit),old+delta));
      d.trend=p.pot-old;d.last=d.minutes;d.minutes=d.weeks=0;
      if(d.trend){
        p.value=NX.M.value(p);
        if(p.youth)p.potScout=NX.Youth.scoutRange(p,NX.Club.sr(w,c,'youthHead'));
        if(c.id===w.userClub)record(w,p.name+' · '+d.last+' 分钟，'+(bad?'缺少实战，成长放缓':'训练兑现，潜力上调'));
      }
    }
    return d.trend<0?.42:d.trend>0?1.18:1;
  }
  const state=w=>w.crossroads||={start:w.year,seen:{},log:[],history:[]};
  function record(w,msg){
    const s=state(w);s.log.unshift({year:w.year,week:w.week,msg});s.log.length=Math.min(s.log.length,24);
  }
  const roles={GK:['GK'],DF:['CB','LB','RB','CB'],MF:['CM','CAM','CDM','RM','LM'],FW:['ST','LW','RW','CF']};
  function intake(w){
    if(!w.classic||w.settings?.mode==='sandbox')return 0;
    const s=state(w),stamp=w.year+'-'+w.week;
    if(s.checked===stamp)return 0;
    s.checked=stamp;
    if(w.week%10)return 0;
    const count=Object.keys(s.seen).length;
    if(count>=500)return 0;
    const clubs=Object.values(w.clubs).filter(c=>!c.eliteAI&&c.youth);
    let added=0;
    for(const [nat,id,name,dob,role,year] of NX.CrossroadsRows){
      const key='wc-'+year+'-'+nat+'-'+id,birth=Number(dob.slice(0,4));
      if(s.seen[key])continue;
      const hash=NX.hashStr(w.seed+key);
      const first=Math.max(s.start,birth+16);
      const due=first+(hash%10);
      if(w.year<due||w.year===due&&w.week<10*(Math.floor(hash/10)%4))continue;
      const r=new NX.RNG(w.seed+':path:'+key),pos=r.pick(roles[role]);
      const academy=r.chance(.48);
      const age=Math.min(w.year-birth,academy?r.int(16,18):r.int(19,25));
      const source=year===2026?'https://github.com/openfootball/worldcup.json/blob/master/2026/worldcup.squads.json':'https://github.com/jfjelstul/worldcup/blob/master/data-csv/squads.csv';
      const base=r.int(48,63)+Math.max(0,age-17)*2;
      const attrs=Array.from({length:6},()=>clamp(base+r.int(-8,8),30,87));
      if(role!=='GK'){attrs[4]+=role==='DF'?13:-14;attrs[1]+=role==='FW'?12:role==='DF'?-12:0;attrs[2]+=role==='MF'?10:0;}
      const person='wc:'+nat+':'+dob;
      if(w.realUsed?.[person]){s.seen[key]=true;continue;}
      const p=NX.World.makeReal(w,r,{nat,key,person,cn:name,latin:name,birth,year:birth+age,club:nat,verified:true,source,pos,attrs});
      p.origin='crossroads';p.crossroads={dob,year,id};p.era=year;p.eraClub=null;
      p.natCn=NX.Nation.BY[nat].name;p.flag=NX.Nation.BY[nat].flag;
      p.pot=Math.max(p.ovr,clamp(r.int(73,91)+r.int(-5,3),65,94));p.value=NX.M.value(p);
      p.history=[{year:w.year,club:p.natCn,note:year+' 世界杯档案重现 · 年龄、能力与去向为模拟'}];
      (w.realUsed||={})[person]=key;s.seen[key]=true;added++;
      const viable=c=>c.youth.length<24&&NX.LivingWorld.eligible(c,p);
      const home=clubs.filter(c=>c.country===nat&&viable(c));
      const user=w.clubs[w.userClub];
      const club=academy||age<19?(user&&viable(user)&&r.chance(user.country===nat?.24:.035)?user:r.pick(home.length?home:clubs.filter(viable))):null;
      if(club){
        p.youth=true;p.club=club.id;p.level=age<=16?'U17':'U19';p.wage=300;p.contractEnd=w.year+3;
        p.potScout=NX.Youth.scoutRange(p,NX.Club.sr(w,club,'youthHead'));club.youth.push(p.id);
        if(club.id===w.userClub)record(w,name+' 加入本队 '+p.level+' · '+pos);
      }else{p.contractEnd=null;w.freeAgents.push(p.id);}
    }
    if(added)NX.News.add(w,'youth','新一批球员进入青训与自由市场',added+' 名世界杯档案球员重现，未来发展取决于训练与出场。');
    return added;
  }

  const campaigns=[
    {name:'青训开放日',unit:'年轻球员分钟',goal:180,cost:1,reward:2.2,fans:480},
    {name:'城市足球直播',unit:'进球',goal:5,cost:2,reward:4.8,fans:300},
    {name:'球迷季票计划',unit:'不败场次',goal:3,cost:1,reward:1.65,fans:900},
    {name:'零封挑战',unit:'零封场次',goal:2,cost:1.5,reward:3.5,fans:350}
  ];
  function choices(w,c){
    const from=(NX.hashStr(w.seed+c.id+w.year)+Math.floor(w.week/4))%4;
    const base=Math.max(8000,Math.round((c.reputation||40)**2*18));
    return [from,(from+1)%4].map(i=>({...campaigns[i],i,cost:Math.round(base*campaigns[i].cost),reward:Math.round(base*campaigns[i].reward)}));
  }
  function book(c,amount){
    c.money+=amount;
    NX.Club.book(c,amount>0?'income':'expense','campaign',Math.abs(amount));
  }
  function sign(w,i){
    const c=w.clubs[w.userClub],a=choices(w,c).find(x=>x.i===i);
    if(!a||c.project||c.money<a.cost||w.mode==='national'||w.week>NX.Classic.lastWeek(w)-3)return false;
    book(c,-a.cost);
    c.project={...a,year:w.year,end:w.week+3,progress:0,skip:w.season.results.length};
    record(w,'启动'+a.name+' · 支出 '+NX.U.money(a.cost));return true;
  }
  function fixture(w,f,S){
    const c=w.clubs[w.userClub],a=c?.project;
    if(!a||a.i!==0||![f.home,f.away].includes(c.id))return;
    const side=f.home===c.id?0:1;
    for(const ps of S._quick?S._ps:NX.Match.playerStats(S)){
      const p=w.players[ps.pid||ps.ref?.id];
      if(ps.team===side&&p?.age<=21)a.progress+=ps.st?.mins||0;
    }
  }
  function weekly(w){
    if(w.mode==='national')return;
    const s=state(w),c=w.clubs[w.userClub],a=c.project;
    if(c.languageCoach){
      if(c.money>=4500){c.money-=4500;NX.Club.book(c,'expense','language',4500);}
      else {c.languageCoach=false;record(w,'资金不足，语言课暂停');}
    }
    if(a){
      for(const f of w.season.results.slice(a.skip)){
        if(f.h!==c.id&&f.a!==c.id)continue;
        const [gf,ga]=f.h===c.id?[f.hs,f.as]:[f.as,f.hs];
        a.progress+=[0,gf,Number(gf>=ga),Number(ga===0)][a.i];
      }
      a.skip=w.season.results.length;
      if(a.end<=w.week||a.year!==w.year){
        const ok=a.progress>=a.goal;
        if(ok){book(c,a.reward);c.fans+=a.fans;}
        const msg=a.name+' '+a.progress+'/'+a.goal+(ok?' 达标 · 净赚 '+NX.U.money(a.reward-a.cost)+' · 球迷 +'+a.fans:' 未达标 · 损失 '+NX.U.money(a.cost));
        record(w,msg);NX.News.add(w,'world',c.name+' · 商业结算',msg);delete c.project;
      }
    }
    intake(w);
  }
  function recap(w){
    if(w.mode==='national')return;
    const c=w.clubs[w.userClub],s=state(w),row=c.fin.week.at(-1);
    const scores=w.season.results.filter(f=>f.wk===w.week&&(f.h===c.id||f.a===c.id))
      .map(f=>w.clubs[f.h]?.short+' '+f.hs+'–'+f.as+' '+w.clubs[f.a]?.short);
    const pos=NX.Season.table(w,c.league).findIndex(a=>a.id===c.id)+1;
    s.history.unshift({year:w.year,week:w.week,scores,pos,cash:row?row.inc-row.exp:0,score:report(w,c).score,
      events:s.log.filter(l=>l.year===w.year&&l.week===w.week).map(l=>l.msg)});
    s.history.length=Math.min(10,s.history.length);
  }
  NX.Crossroads={intake,develop,level,native,report,choices,sign,weekly,recap,fixture,record,target};
})(globalThis.NX);
