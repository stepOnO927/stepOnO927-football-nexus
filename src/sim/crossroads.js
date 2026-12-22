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
  // Family languages are generated in-game. Learned languages survive transfers.
  function family(p){
    const routes={BEL:['法语','荷兰语'],CAN:['英语','法语'],SUI:['德语','法语','意大利语'],FRA:['阿拉伯语','葡萄牙语'],GER:['土耳其语','波兰语'],USA:['西班牙语'],ESP:['加泰罗尼亚语'],ENG:['法语','西班牙语']};
    const pool=routes[p.nat];if(!pool)return '';
    const n=NX.hashStr(p.id+':family');
    if(n%100>=(['BEL','SUI','CAN'].includes(p.nat)?60:18))return '';
    const choices=pool.filter(l=>l!==native(p));
    return choices[Math.floor(n/100)%choices.length]||'';
  }
  function level(p,lang){
    if(native(p)===lang)return 100;
    const exposure=family(p)===lang?73:lang==='英语'?25:5;
    return Math.max(p.fluency?.[lang]||0,exposure+NX.hashStr(p.id+lang)%25);
  }
  function report(w,c,ids=c.lineup?.slots||c.squad){
    const lang=target(c),team=ids.map(id=>w.players[id]).filter(Boolean);
    const spoken=p=>[native(p),family(p),...Object.keys(p.fluency||{}).filter(x=>level(p,x)>=70)].filter(Boolean);
    const bridge=new Set(team.filter(p=>level(p,lang)>=70).flatMap(spoken));
    const rows=team.map(p=>({p,skill:level(p,lang),help:level(p,lang)<70&&spoken(p).some(l=>bridge.has(l))}));
    const score=Math.round(rows.reduce((a,x)=>a+Math.min(100,x.skill+(x.help?18:0)),0)/Math.max(1,rows.length));
    return {lang,score,rows,bonus:rows.length?clamp((score-70)/16,-3,1.5):0};
  }
  function adapt(p,c,mins){
    const lang=target(c),now=level(p,lang);
    if(p.lastLanguageClub!==c.id){
      p.lastLanguageClub=c.id;
      const localLang=local(country(c));
      if(localLang!==native(p)){
        const history=p.languageHistory||=[];
        if(!history.includes(localLang))history.push(localLang);
      }
    }
    if(p.languageHistory?.length&&lang!==local(country(c))){
      const localLang=local(country(c));
      (p.fluency||={})[localLang]=Math.min(100,level(p,localLang)+.5);
    }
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
      const strict=w.settings.archiveAges==='calendar';
      const due=first+hash%(strict?Math.max(1,Math.min(6,birth+36-first)):10);
      if(strict&&w.year-birth>36){s.seen[key]=true;continue;}
      if(w.year<due||w.year===due&&w.week<10*(Math.floor(hash/10)%4))continue;
      const r=new NX.RNG(w.seed+':path:'+key),pos=r.pick(roles[role]);
      const academy=strict?w.year-birth<19:r.chance(.48);
      const age=strict?w.year-birth:Math.min(w.year-birth,academy?r.int(16,18):r.int(19,25));
      const source=year===2026?'https://github.com/openfootball/worldcup.json/blob/master/2026/worldcup.squads.json':'https://github.com/jfjelstul/worldcup/blob/master/data-csv/squads.csv';
      const base=r.int(48,63)+Math.max(0,Math.min(25,age)-17)*2-Math.max(0,age-31);
      const attrs=Array.from({length:6},()=>clamp(base+r.int(-8,8),30,87));
      if(role!=='GK'){attrs[4]+=role==='DF'?13:-14;attrs[1]+=role==='FW'?12:role==='DF'?-12:0;attrs[2]+=role==='MF'?10:0;}
      const person='wc:'+nat+':'+dob;
      if(w.realUsed?.[person]){s.seen[key]=true;continue;}
      const p=NX.World.makeReal(w,r,{nat,key,person,cn:name,latin:name,birth,year:birth+age,club:nat,verified:true,source,pos,attrs});
      p.origin='crossroads';p.crossroads={dob,year,id,strict};p.era=year;p.eraClub=null;
      p.natCn=NX.Nation.BY[nat].name;p.flag=NX.Nation.BY[nat].flag;
      p.pot=Math.max(p.ovr,clamp(r.int(73,91)+r.int(-5,3),65,94));p.value=NX.M.value(p);
      p.history=[{year:w.year,club:p.natCn,note:year+' 世界杯档案重现 · '+(strict?'按出生年份计算年龄，能力与去向为模拟':'年龄、能力与去向为模拟')}];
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

  // One decision for a four-week window. No retroactive rewards after a skip.
  function partner(w,c){
    if(!c||w.mode==='national'||w.week>NX.Classic.lastWeek(w))return null;
    const key=w.year+'-'+Math.floor(w.week/4);
    if(c.lastPartner===key)return null;
    const value=Math.max(10000,Math.round(c.reputation*c.reputation*23));
    const pool=c.squad.map(id=>w.players[id]).filter(p=>p&&!p.retired).sort((a,b)=>b.ovr-a.ovr);
    const ace=pool[0],young=pool.filter(p=>p.age<=21);
    const options=[
      ['装备商争夺训练服广告位','高价独家合同',{cash:3,lock:4},'允许多品牌合作',{cash:1,fans:260}],
      ['海外季前巡回赛','带主力远征',{cash:2,fans:650,fitness:-8},'安排本地公开训练',{fans:200,morale:2}],
      [(ace?.name||'队长')+' 的肖像权','俱乐部统一经营',{cash:2,star:-8},'与球员分成',{cash:1,star:5}],
      ['球场冠名权','接受冠名',{cash:4,fans:-900},'保留球场原名',{fans:320}],
      ['新赛季球衣定价','发行限量版',{cash:1.8,fans:-300},'推出学生票套装',{cash:-.5,fans:550}],
      ['股东提出追加投资','接受附带分红的注资',{cash:5,debt:6},'保持现有预算',{morale:1}],
      ['合作品牌出现争议','履行剩余合同',{cash:1.2,fans:-560},'提前终止合作',{cash:-.6,fans:450}],
      ['海外球迷见面会','派青年代表团',{cash:-.4,fans:520,young:5},'派一线队出席',{cash:1,fans:370,fitness:-4}]
    ];
    options.push(
      ['社区球场翻修','开放免费训练日',{cash:-.8,fans:830,young:5},'出租场地',{cash:1.1,fans:-170}],
      ['医护品牌推广','安排核心拍摄',{cash:2,star:-4,fitness:-3},'举办康复讲座',{cash:.4,morale:1}],
      ['客场远征补贴','包车接送球迷',{cash:-.6,fans:660},'出售旅行套餐',{cash:1,fans:-160}],
      ['青训直播授权','独家转播',{cash:2,lock:4},'保护青年队训练隐私',{young:5,fans:240}],
      ['球迷会员改制','扩大普通会员权益',{cash:-.4,fans:620},'引入贵宾年卡',{cash:2,fans:-290}],
      ['纪录片摄制组入驻','开放更衣室',{cash:3,morale:-4},'仅开放赛后采访',{cash:1}],
      ['季票续费争议','冻结两季价格',{cash:-1,fans:900},'提高票价',{cash:2,fans:-470}],
      ['本地制造商联名','投资生产线',{cash:-1.2,fans:1100},'授权第三方',{cash:1.4,fans:-100}]
    );
    // Keep each offer stable until the next board meeting, and exclude recent topics.
    const recent=c.boardTopics||[];
    const available=options.map((_,idx)=>idx).filter(idx=>!recent.includes(idx));
    const i=available[NX.hashStr(w.seed+c.id+key+':board')%available.length];
    const [title,a,x,b,y]=options[i];
    const choice=(label,e)=>{
      const cost=Math.round(value*(e.cash||0)),debt=Math.round(value*(e.debt||0));
      const info=[cost?NX.U.money(cost):'',e.fans?'球迷 '+(e.fans>0?'+':'')+e.fans:'',e.star?'核心士气 '+e.star:'',
        e.morale?'全队士气 +'+e.morale:'',e.young?'U21 士气 +5':'',e.fitness?'全队体能 '+e.fitness:'',
        e.lock?'4 周内无法接新挑战':'',debt?'未来 12 周共付 '+NX.U.money(debt):''].filter(Boolean).join(' · ');
      return {label,info,cost,debt,e,blocked:c.money+cost<0&&cost<0||!!(e.debt&&c.dividend)||!!(e.lock&&c.project)};
    };
    return {key,title,topic:i,choices:[choice(a,x),choice(b,y)],ace,young,pool};
  }
  function decide(w,key,index){
    const c=w.clubs[w.userClub],d=partner(w,c),o=d?.choices[index];
    if(!d||key!==d.key||!o||o.blocked)return false;
    c.lastPartner=key;
    c.boardTopics=[d.topic,...(c.boardTopics||[])].slice(0,10);
    if(o.cost)book(c,o.cost);
    if(o.debt)c.dividend={left:o.debt,weeks:12};
    if(o.e.lock)c.brandLock=o.e.lock;
    c.fans=Math.max(0,c.fans+(o.e.fans||0));
    for(const p of d.pool){
      p.fitness=clamp(p.fitness+(o.e.fitness||0),0,100);
      p.morale=clamp(p.morale+(o.e.morale||0)+(p===d.ace?o.e.star||0:0)+(p.age<=21?o.e.young||0:0),0,100);
    }
    if(o.e.star&&d.ace)NX.Theychat.notifyPlayer(w,d.ace.id,o.e.star>0?'谢谢你把肖像收入分给我。':'我的脸到处都是广告，这个分成我不能接受。');
    record(w,d.title+' · '+o.label+' · '+o.info);
    NX.News.add(w,'world',c.name+' · '+d.title,o.label+' · '+o.info,{club:c.id});
    return true;
  }
  function remember(w,p,msg){
    const notes=p.clubMemories||=[];
    notes.unshift({year:w.year,week:w.week,msg});notes.length=Math.min(12,notes.length);
    record(w,p.name+' · '+msg);
  }
  // A dispute runs on the calendar, even when the user simulates several weeks.
  function resolve(w,choice){
    const c=w.clubs[w.userClub],r=c?.rift;
    if(!r||!['senior','junior','joint'].includes(choice)||r.decision)return false;
    const pair=[w.players[r.senior],w.players[r.junior]];
    if(pair.some(p=>!p||p.retired||p.club!==c.id))return false;
    const joint=choice==='joint';
    if(joint&&pair.some(p=>p.fitness<65))return false;
    r.decision=choice;r.minutes=0;
    for(const [i,p] of pair.entries()){
      const backed=p.id===r[choice],change=joint?2:backed?5:-5;
      p.morale=clamp(p.morale+change,0,100);
      if(joint)p.fitness-=5;
      remember(w,p,(joint?'一起加练，尝试修复关系':backed?'主帅支持我竞争首发':'主帅支持了我的竞争对手')+' · '+pair[1-i].name);
    }
    return true;
  }
  function rivalry(w,c){
    const key=w.year+'-'+w.week;
    if(c.riftWeek===key)return;
    c.riftWeek=key;
    const r=c.rift;
    if(r){
      const pair=[w.players[r.senior],w.players[r.junior]];
      if(pair.some(p=>!p||p.retired||p.club!==c.id)){delete c.rift;return;}
      const promised=w.players[r[r.decision]];
      if(promised&&r.minutes<45&&(promised.injury||promised.ban)){r.paused=true;return;}
      r.paused=false;
      if(--r.remaining>0)return;
      const kept=r.decision==='joint'||(r.decision&&r.minutes>=45);
      for(const p of pair){
        const effect=kept?3:r.decision&&r[r.decision]===p.id?-9:-3;
        p.morale=clamp(p.morale+effect,0,100);
        remember(w,p,kept?'更衣室谈判兑现，争执平息':'首发争执悬而未决，对教练失望');
      }
      const allies=c.squad.map(id=>w.players[id]).filter(p=>p&&!pair.includes(p)&&pair.some(q=>[p.mentor,p.mate].includes(q.id)));
      for(const p of allies)p.morale=clamp(p.morale+(kept?1:-2),0,100);
      record(w,'更衣室 · '+(kept?'和解':'失信')+'，波及 '+allies.length+' 名队友');
      c.riftRest=4+NX.hashStr(key+c.id)%5;
      delete c.rift;return;
    }
    if(c.riftRest>0){c.riftRest--;return;}
    if(w.week<2||w.week>NX.Classic.lastWeek(w)-3)return;
    const team=c.squad.map(id=>w.players[id]).filter(p=>p&&!p.retired&&!p.injury&&!p.ban);
    for(const junior of team.filter(p=>p.age<=23&&!c.lineup.slots.includes(p.id)).sort((a,b)=>a.morale-b.morale)){
      const senior=team.find(p=>p.age>=26&&p.pos===junior.pos&&c.lineup.slots.includes(p.id));
      if(!senior)continue;
      const pressure=clamp(3+(75-junior.morale)*.45+(junior.ovr-senior.ovr)*.55+(junior.ambition||50)*.05+(junior.stats.apps===0?5:0),1,36);
      if(NX.hashStr(w.seed+key+junior.id+senior.id)%100>=pressure)continue;
      c.rift={senior:senior.id,junior:junior.id,remaining:3};
      remember(w,junior,'向 '+senior.name+' 挑战首发位置');
      NX.Theychat.notifyPlayer(w,junior.id,'我和'+senior.name+'踢同一个位置。能给我一次首发机会吗？请到更衣室谈谈。');
      break;
    }
  }
  function circles(w,c){
    const group=c.squad.map(id=>w.players[id]).filter(p=>p&&!p.retired);
    const known=new Map(group.map(p=>[p.id,p]));
    const lang=target(c);
    for(const p of group){
      if(p.age>22)delete p.mentor;
      if(p.mentor&&!known.has(p.mentor))delete p.mentor;
      if(p.mentor&&p.age<=22){
        const q=known.get(p.mentor);
        if(level(q,lang)>=70)(p.fluency||={})[lang]=Math.min(100,level(p,lang)+1);
        if(w.week%4===0)p.professionalism=Math.min(100,p.professionalism+(q.professionalism>p.professionalism?1:0));
      }
      if(p.mate&&!known.has(p.mate)){
        const q=w.players[p.mate];delete p.mate;
        if(q){
          p.morale=clamp(p.morale-5,0,100);
          remember(w,p,q.name+' 离队，士气下降');
          NX.Theychat.notifyPlayer(w,p.id,q.name+' 走了，之前都是我们一起加练。能安排我跟其他人搭档吗？');
        }
      }
    }
    if(w.week%4!==1)return;
    const seniors=group.filter(p=>p.age>=27&&p.professionalism>=65).sort((a,b)=>b.leadership-a.leadership);
    const trainee=group.find(p=>p.age<=22&&!p.mentor&&!p.mentorAlumni);
    const coach=trainee&&seniors.find(q=>!group.some(p=>p.mentor===q.id)&&(native(q)===native(trainee)||level(q,lang)>=75));
    if(coach){
      trainee.mentor=coach.id;
      remember(w,trainee,coach.name+' 开始带我加练');
      NX.Theychat.notifyPlayer(w,trainee.id,'今天 '+coach.name+' 留下来带我练了半小时，我们在熟悉场上的口令。');
    }
    const singles=group.filter(p=>!p.mate&&p.stats.apps>=2);
    for(const p of singles){
      const q=singles.find(q=>q!==p&&(native(q)===native(p)||p.nat===q.nat)&&q.stats.apps>=2);
      if(!q)continue;
      p.mate=q.id;q.mate=p.id;
      for(const [a,b] of [[p,q],[q,p]]){a.morale=clamp(a.morale+2,0,100);remember(w,a,'与 '+b.name+' 成为训练搭档');}
      break;
    }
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
    return [from,(from+1)%4].map(i=>({...campaigns[i],i,cost:Math.round(base*campaigns[i].cost),reward:Math.round(base*campaigns[i].reward*(1+(c.partnerTrust||0)*.04))}));
  }
  function book(c,amount){
    c.money+=amount;
    NX.Club.book(c,amount>0?'income':'expense','campaign',Math.abs(amount));
  }
  function sign(w,i){
    const c=w.clubs[w.userClub],a=choices(w,c).find(x=>x.i===i);
    if(!a||c.project||c.brandLock||c.money<a.cost||w.mode==='national'||w.week>NX.Classic.lastWeek(w)-3)return false;
    book(c,-a.cost);
    c.project={...a,year:w.year,end:w.week+3,progress:0,skip:w.season.results.length};
    record(w,'启动'+a.name+' · 支出 '+NX.U.money(a.cost));return true;
  }
  function fixture(w,f,S){
    const c=w.clubs[w.userClub],a=c?.project;
    if(!c||![f.home,f.away].includes(c.id))return;
    const r=c.rift;
    if(r?.decision&&r.decision!=='joint'){
      const selected=r[r.decision];
      const line=(S._quick?S._ps:NX.Match.playerStats(S)).find(ps=>(ps.pid||ps.ref?.id)===selected);
      r.minutes+=(line?.st?.mins||0);
    }
    if(!a||a.i!==0)return;
    const side=f.home===c.id?0:1;
    for(const ps of S._quick?S._ps:NX.Match.playerStats(S)){
      const p=w.players[ps.pid||ps.ref?.id];
      if(ps.team===side&&p?.age<=21)a.progress+=ps.st?.mins||0;
    }
  }
  function weekly(w){
    if(w.mode==='national')return;
    const s=state(w),c=w.clubs[w.userClub],a=c.project;
    circles(w,c);rivalry(w,c);
    if(c.brandLock>0)c.brandLock--;
    if(c.dividend){
      const part=Math.ceil(c.dividend.left/c.dividend.weeks);book(c,-part);
      c.dividend.left-=part;if(--c.dividend.weeks<=0)delete c.dividend;
    }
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
        c.partnerTrust=clamp((c.partnerTrust||0)+(ok?1:-1),-5,5);
        if(ok){book(c,a.reward);c.fans+=a.fans;}
        const ledger=c.partnerHistory||=[];
        ledger.unshift({name:a.name,year:w.year,week:w.week,net:(ok?a.reward:0)-a.cost,ok});
        ledger.length=Math.min(8,ledger.length);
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
  NX.Crossroads={family,resolve,partner,decide,remember,circles,intake,develop,level,native,report,choices,sign,weekly,recap,fixture,record,target};
})(globalThis.NX);
