// The commercial market advances on the existing season clock, including when the app is closed.
(function (NX) {
  'use strict';
  const { list, byId, rights } = NX.SponsorCatalog;
  const { clamp, money } = NX.U;
  // Sustainable payout scale: normal brands -65%, state deals -82%.
  const economyFactor=p=>p?.country?.length?0.18:0.35;
  const annualCap=(w,c)=>{const tier=NX.Club.tierOf(w,c),rep=clamp(c.reputation||0,0,100);return Math.round(([75e6,28e6,9e6,3e6][tier]||3e6)*(0.65+rep*.005));};
  const clubRoom=(w,c,exclude,at)=>Math.max(0,annualCap(w,c)-getActive(w,c.id,at).reduce((n,o)=>n+o.annual,0)-Object.values(w.sponsorship?.deals||{}).filter(d=>d.id!==exclude&&d.club===c.id&&d.status==='offer'&&d.offer?.expires>at).reduce((n,d)=>n+d.offer.annual,0));
  const round = n => Math.round(n / 1000) * 1000;
  const seasonDays = w => ((w ? NX.Classic.lastWeek(w) : NX.Season.LEAGUE_WEEKS) + 1) * 7;
  const day = w => (w.year - 1995) * seasonDays(w) + w.week * 7 + (w.classic?.commercialOffset||0);
  const hash = (...parts) => NX.hashStr(parts.join(':'));
  const blank = () => ({ seq:0, deals:{}, contracts:{}, relations:{}, events:[], last:null });
  const state = w => w.sponsorship ||= blank();
  const live = (contract, at) => contract.status === 'active' && contract.ends > at;
  const ongoing = status => ['review','counter','offer'].includes(status);
  const getActive = (w,cid,at=day(w)) => Object.values(w.sponsorship?.contracts || {}).filter(x=>x.club===cid && live(x,at));
  const metrics = {
    homeWins:'主场胜场', wins:'各项赛事胜场', attendance:'累计主场观众', community:'社区足球活动',
    exposure:'品牌宣传活动', fanGain:'新增球迷', tours:'国际巡回赛', continental:'洲际赛事胜场', continentalTitle:'洲际赛事冠军',
    youthApps:'年轻球员首发人次', nativeYouth:'合作地区青年首发人次', scouted:'新增高潜力球探档案',
    analysis:'完成比赛战术报告', training:'训练基地等级', academy:'青训学院等级', stadium:'球场设施等级',
    commercial:'商业中心等级', medical:'医疗中心等级', sales:'商品销售收入', music:'音乐活动',
    eventAttendance:'商业活动参与人数', promotion:'联赛升级',
  };
  const physical = {training:'training',academy:'youth',stadium:'stadium',commercial:'commercial',medical:'medical'};
  const regions = { ES:'ESP',PT:'POR',CN:'CHN',SA:'KSA',AE:'UAE',QA:'QAT',JP:'JPN',DE:'GER',FR:'FRA',
    BR:'BRA',AR:'ARG',US:'USA',GB:'ENG',KR:'KOR',IT:'ITA',NO:'NOR',CH:'SUI' };
  const activities = {
    community:['举办社区足球日',15000,'community'], publicity:['举行球迷见面会',25000,'exposure'],
    music:['组织球场音乐节',210000,'music'], tour:['安排国际商业巡回赛',340000,'tours'],
  };
  const market = {
    review:'审核中', counter:'对方评估还价', offer:'待确认报价', signed:'已签署', rejected:'未入选', withdrawn:'已拒绝 / 撤回', expired:'报价过期',
  };
  function profile(w,c) {
    const league = w.leagues.find(l=>l.id===c.league);
    const rep = c.reputation || 0, fans = c.fans || 0, cash = c.money || 0, f=c.facilities;
    const tier = league?.tier ?? 3;
    const squad = c.squad.map(id=>w.players[id]).filter(Boolean);
    const business = c.bossBusiness || {};
    const history = business.completed || 0, failed = business.failed || 0;
    const scandal = c.id === w.userClub ? (w.discipline?.heat || 0) : 0;
    return { rep, tier, fans, science:(f.training*13+f.medical*5+NX.Club.sr(w,c,'analyst')*.4),
      youth:f.youth*15+squad.filter(p=>p.age<22&&p.pot>=72).length*2,
      form:50+(c.formIdx||0)*45, local:Math.min(100,70+(3-tier)*4+Math.log10(Math.max(1000,fans))*2),
      stars:squad.filter(p=>p.ovr>=82).length*8, solvency:clamp(55+(cash-NX.Ownership.debt(c))/1e6,0,100),
      international:rep*.62+(3-tier)*9+(c.continentalTitles||0)*5+(w.season?.europe?.entrants.includes(c.id)?8:0),
      trust:clamp(58+history*2-failed*4-scandal*.4,0,100), history:clamp(50+history*4-failed*5,0,100),
      income:clamp(Math.log10(Math.max(10000,cash))*11,0,100), culture:clamp(35+f.stadium*6+(business.stats?.music||0)*7,0,100),
      reach:clamp(10+Math.log10(Math.max(100,fans))*10+(3-tier)*5,0,100), };
  }

  function openProject(w,p) {
    if (p.since>w.year) return false;
    const cycle=Math.floor(day(w)/28);
    if (p.stars<=2) return true;
    const opening = p.stars===6 ? 3 : p.stars===5 ? 7 : 12;
    return hash(w.seed,p.id,cycle)%16<opening;
  }
  function eligible(w,p,c,stats=profile(w,c)) {
    const { rep,tier,trust,international }=stats;
    if (p.since>w.year) return false;
    if (p.stars<=2) return true;
    if (p.stars===3) return rep>=36;
    if (p.stars===4) return rep>=58 && tier<=2;
    if (p.stars===5) return rep>=76 && tier<=1 && trust>=48 && (w.week>=4 || c.seasons.length>0);
    return rep>=85 && tier===0 && trust>=58 && international>=72 && c.seasons.length>0 && c.facilities.youth+c.facilities.training>=5;
  }
  function relationship(w,p,cid) { return w.sponsorship?.relations[p.id+':'+cid] ?? 50; }
  function annualRange(w,p,c,stats=profile(w,c)) {
    const history = clamp(.67+(w.year-1995)*.011,.67,1.18);
    const scale = history * (.82+stats.rep/330) * (1-stats.tier*.063);
    return p.range.map(n=>Math.max(1000,round(n*scale*economyFactor(p))));
  }
  function score(w,p,c,stats=profile(w,c)) {
    if (!eligible(w,p,c,stats)) return -1;
    const weights = {...p.weights,...p.weight};
    const blend=Object.entries(weights).reduce((a,[k,n])=>a+(k==='tier'?(3-stats.tier)*31:stats[k]??50)*n,0)/
      Object.values(weights).reduce((a,b)=>a+b,0);
    return clamp(blend*.72+stats.trust*.12+relationship(w,p,c.id)*.16+NX.Club.staffImpact(w,c).business+(p.region==='本地'&&stats.tier>=2?10:0),0,100);
  }
  function quota(p) { return [8,7,5,3,2,1][p.stars-1]; }
  function budget(p) { return Math.round((p.range[0]+p.range[1])*.66*quota(p)*economyFactor(p)); }
  function capacity(w,p,exclude,at=day(w)) {
    const s=w.sponsorship;
    const reserved=Object.values(s?.deals || {}).filter(d=>d.sponsor===p.id&&d.status==='offer'&&d.id!==exclude&&d.offer.expires>at);
    const signed=Object.values(s?.contracts || {}).filter(c=>c.sponsor===p.id&&live(c,at));
    const used=[...reserved.map(d=>d.offer),...signed].reduce((n,o)=>n+Math.ceil(o.annual*1.35),0);
    return { total:budget(p), available:Math.max(0,budget(p)-used), places:Math.max(0,quota(p)-signed.length-reserved.length) };
  }
  const inboxId = message => 'boss-mail:'+message.id;
  function tell(w,d,body,at,question=false) {
    const s=state(w), message={id:++s.seq,text:body,at,question};
    d.messages.push(message);
    if (d.club===w.userClub) w.inbox.unshift({id:inboxId(message),type:'info',title:byId[d.sponsor].name+' · 商务合作',
      body:body+' 前往手机 BOSS直聘查看合同和申请。',y:w.year,wk:w.week,bossDeal:d.id});
  }
  function read(w,d) {
    const ids=new Set(d.messages.filter(m=>!m.mine).map(inboxId));
    let changed=false;
    for (const m of d.messages) if (!m.mine&&!m.read) { m.read=true;changed=true; }
    for (const mail of w.inbox) if (ids.has(mail.id)&&!mail.read) { NX.Theychat.markMail(w,mail.id);changed=true; }
    return changed;
  }
  function unread(w) {
    const readMail=new Set(w.inbox.filter(NX.Theychat.mailRead).map(m=>m.id));
    return Object.values(w.sponsorship?.deals||{}).filter(d=>d.club===w.userClub)
      .reduce((n,d)=>n+unreadDeal(w,d,readMail),0);
  }
  function unreadDeal(w,d,readMail=new Set(w.inbox.filter(NX.Theychat.mailRead).map(m=>m.id))) {
    return d.messages.filter(m=>!m.mine&&!m.read&&!readMail.has(inboxId(m))).length;
  }
  function termConflict(w,p,c,terms,at) {
    const active=getActive(w,c.id,at);
    if(active.length>=6) return active[0];
    return active.find(x=>x.right===terms.right ||
      p.country&&byId[x.sponsor].country ||
      byId[x.sponsor].group===p.group ||
      (terms.exclusive||x.exclusive)&&byId[x.sponsor].sector===p.sector);
  }
  function validTerms(w,p,c,t) {
    const max=annualRange(w,p,c)[1];
    return Number.isSafeInteger(t.annual)&&t.annual>=1000&&t.annual<=max*1.3&&
      [1,2,3].includes(t.years)&&Object.hasOwn(rights,t.right)&&
      ['local','national','global'].includes(t.exposure)&&['balanced','ambitious'].includes(t.target)&&
      (t.build===''||Object.hasOwn(NX.Club.FAC,t.build))&&typeof t.exclusive==='boolean';
  }
  function defaults(w,p,c) {
    const [low,high]=annualRange(w,p,c);
    return {annual:round((low+high)*.5),years:1,right:p.right,exposure:'local',target:'balanced',exclusive:p.stars>=4,build:'',extra:''};
  }
  function clean(t) {
    return {annual:t.annual,years:t.years,right:t.right,exposure:t.exposure,target:t.target,
      exclusive:t.exclusive,build:t.build,extra:String(t.extra||'').slice(0,280)};
  }
  function delay(w,p,cid,roundN) {
    const n=hash(w.seed,p.id,cid,roundN);
    return p.stars===6?11+n%15:p.stars===5?3+n%8:1+n%3;
  }
  function create(w,p,c,terms,at,origin) {
    const s=state(w), id='p'+(++s.seq);
    return s.deals[id]={id,sponsor:p.id,club:c.id,status:'review',terms:clean(terms),
      origin,economyVersion:2,round:0,due:at+delay(w,p,c.id,0),messages:[]};
  }
  function apply(w,id,terms) {
    const p=byId[id],c=w.clubs[w.userClub];
    if (!p||!c||!openProject(w,p)||!eligible(w,p,c)) return {why:'项目当前未开放或俱乐部尚未达到条件'};
    if (!validTerms(w,p,c,terms)) return {why:'检查金额、年限和广告权益'};
    if (termConflict(w,p,c,terms,day(w))) return {why:'广告位、独家行业或国家合作存在冲突'};
    const existing=Object.values(state(w).deals).find(d=>d.club===c.id&&d.sponsor===id&&ongoing(d.status));
    if (existing) return {why:'该品牌已有一笔进行中的谈判'};
    return {ok:true,deal:create(w,p,c,terms,day(w),'application')};
  }
  // Player-facing table negotiation: request a concrete offer directly, no interview.
  function quote(w,id) {
    const p=byId[id],c=w.clubs[w.userClub];
    if(!p||!c)return {why:'赞助项目不存在'};
    const t=defaults(w,p,c);
    const available=[p.right,...Object.keys(rights).filter(k=>k!==p.right)].find(right=>!termConflict(w,p,c,{...t,right},day(w)));
    if(available)t.right=available;
    const result=apply(w,id,t);
    if(!result.ok)return result;
    reconsider(w,result.deal,day(w));
    return result;
  }
  function revise(w,id,terms) {
    const d=state(w).deals[id],previous=d?.offer?{...d.offer}:null;
    const result=counter(w,id,terms);
    if(!result.ok)return result;
    d.question=null;
    reconsider(w,d,day(w),previous);
    d.revision={requested:clean(terms),returned:d.offer?clean(d.offer):null,decision:d.status==='offer'?(Object.keys(clean(terms)).every(k=>clean(terms)[k]===clean(d.offer)[k])?'accept':'counter'):'refuse'};
    return {ok:true,deal:d};
  }
  function counter(w,id,terms,text) {
    const d=state(w).deals[id],c=w.clubs[w.userClub],p=d&&byId[d.sponsor];
    if (!p||d.club!==c.id||d.status!=='offer'||d.offer.expires<=day(w)) return {why:'这份报价已不可还价'};
    if (d.round>=3) return {why:'已到最后一轮，请接受或撤回'};
    if (!validTerms(w,p,c,terms)) return {why:'检查新的报价条件'};
    d.offer=null;d.status='counter';d.terms=clean(terms);d.round++;
    d.due=day(w)+delay(w,p,c.id,d.round);
    if (text?.trim()) d.messages.push({id:++state(w).seq,mine:true,at:day(w),text:text.trim().slice(0,1000)});
    return {ok:true};
  }
  function note(w,id,text,topic='overview') {
    const s=state(w),d=s.deals[id];
    if (d?.club!==w.userClub||!ongoing(d.status)||!text.trim()||d.question) return {why:'请等待上一条消息得到答复'};
    d.messages.push({id:++s.seq,mine:true,at:day(w),text:text.trim().slice(0,1000)});
    d.question={at:day(w)+delay(w,byId[d.sponsor],d.club,d.round),topic};
    return {ok:true};
  }
  function withdraw(w,id) {
    const d=state(w).deals[id];
    if (d?.club!==w.userClub||!ongoing(d.status)) return false;
    d.status='withdrawn';d.offer=null;d.question=null;return true;
  }
  function credit(c,key,n) { if(n>0){c.money+=n;NX.Club.book(c,'income',key,n);} }
  function reconsider(w,d,at,previous=null) {
    const p=byId[d.sponsor],c=w.clubs[d.club],s=state(w),t=d.terms;
    const fit=score(w,p,c);
    const rival=Object.values(s.deals).filter(x=>x.id!==d.id&&x.sponsor===p.id&&ongoing(x.status)&&x.club!==d.club).length;
    const funding=capacity(w,p,d.id,at);
    const [low,high]=annualRange(w,p,c);
    const exposure={local:0,national:2,global:5}[t.exposure];
    const matchRight=t.right===p.right?5:0;
    const buildFit=(p.facilities?.includes(t.build)||(p.sector==='tech'&&t.build==='training')||(p.sector==='youth'&&t.build==='youth'))?3:0;
    const commitment=previous?(t.years-1)*2.5:0;
    const value=fit+exposure+matchRight+buildFit+(t.target==='ambitious'?3:0)+(t.exclusive?2:0)-Math.max(0,(t.annual/high-.7)*22)-commitment;
    const floor=[37,42,48,54,63,72][p.stars-1];
    const conflict=termConflict(w,p,c,t,at);
    const stateInfo=`同轮另有 ${rival} 家俱乐部洽谈。项目剩余预算 ${money(funding.available)}。`;
    const annual=Math.min(t.annual,round(low+(high-low)*clamp((value-floor)/38,.05,.92)),Math.floor(funding.available/1.35/1000)*1000,Math.floor(clubRoom(w,c,d.id,at)/1000)*1000);
    if (conflict||fit<0||value<floor||!funding.places||annual<low*.72) {
      if(previous&&previous.expires>at&&fit>=0&&funding.places&&funding.available>=Math.ceil(previous.annual*1.35)&&clubRoom(w,c,d.id,at)>=previous.annual&&!termConflict(w,p,c,previous,at)){
        d.status='offer';d.offer=previous;d.terms=clean(previous);
        tell(w,d,'修改未获批准：'+(conflict?'新广告权益与现有合同冲突。':'新条款的预算或权益回报不足。')+'原报价仍然有效，可同意或拒绝。',at);
        return;
      }
      d.status='rejected';d.offer=null;
      tell(w,d,`本轮未入选。${conflict?'申请权益和现有合同冲突。':!funding.places?'合作席位已满。':fit<0?'俱乐部未达到项目准入条件。':'该报价的权益回报或预算未达到委员会要求。'} ${stateInfo}`,at);
      return;
    }
    d.status='offer';
    d.offer={...t,annual,economyVersion:2,expires:at+20,fit:Math.round(fit),rival};
    tell(w,d,`${previous?(annual===t.annual?'已同意修改条件，请确认新合同。':'部分同意修改：金额按预算与权益回报调整，请查看新报价。'):'正式报价已生成。'} 第 ${d.round+1} 轮：每季 ${money(annual)}，${t.years} 年，${rights[t.right]}${t.exclusive?'，行业独家':''}。${stateInfo}`,at);
    if(c.id!==w.userClub) sign(w,d,at);
  }
  function metric(c,key,p) {
    if (Object.hasOwn(physical,key)) return c.facilities[physical[key]]||0;
    if (key==='fanGain') return c.fans||0;
    if (key==='continentalTitle') return c.continentalTitles||0;
    if(key==='nativeYouth') return c.bossBusiness?.stats?.['youth-'+regions[p.country]]||0;
    return c.bossBusiness?.stats?.[key]||0;
  }
  function missions(w,c,p,offer,at) {
    const stages=['日常','月度','赛季','长期','隐藏','终极'];
    const flagship={
      NVIDIA:[['training',1],['analysis',20],['scouted',3]],
      Spotify:[['music',3],['eventAttendance',30000],['fanGain',Math.round(c.fans*.1)]],
      Apple:[['commercial',1],['exposure',3],['continentalTitle',1]],
      ES:[['training',1],['nativeYouth',5],['continental',2]],
      PT:[['academy',1],['scouted',5],['tours',1]],
      CN:[['stadium',1],['academy',1],['tours',1],['nativeYouth',5]],
    };
    const numbers={attendance:[3500,10000,25000,50000,90000,120000],eventAttendance:[4000,10000,18000,23000,28000,30000],fanGain:[600,1500,4000,10000,16000,22000],sales:[5000,15000,50000,100000,170000,280000],analysis:[1,3,6,10,15,20],scouted:[1,1,2,3,4,5],music:[1,1,2,2,3,3],youthApps:[2,4,8,14,20,25],nativeYouth:[1,3,5,10,14,18]};
    return stages.map((category,i)=>{
      const original=p.metrics[i%p.metrics.length],key=Object.hasOwn(physical,original)&&metric(c,original,p)>=5?(p.metrics.find(k=>!Object.hasOwn(physical,k))||'wins'):original, baseline=metric(c,key,p), ambitious=offer.target==='ambitious'?1.25:1;
      const target=Object.hasOwn(physical,key)?Math.max(1,Math.min(5-baseline,i<3?1:2)):
        Math.max(1,Math.ceil((numbers[key]?.[i]||[1,1,2,3,4,5][i])*ambitious*(c.id===w.userClub?NX.U.clamp(NX.Diff.get(w).sponsor??1,.4,2):1)));
      const reward=Math.max(10,Math.round(offer.annual*[.003,.005,.008,.012,.015,.025][i]/10)*10);
      const criteria=i===5&&flagship[p.group];
      let objectives=criteria?criteria.map(([k,n])=>{
        const base=metric(c,k,p);
        return {key:k,baseline:base,target:Object.hasOwn(physical,k)?Math.min(5-base,n):n};
      }):[{key,baseline,target}];
      objectives=objectives.filter(o=>o.target>0);if(!objectives.length)objectives=[{key:'wins',baseline:metric(c,'wins',p),target:3}];
      return {id:i,key,category,name:i===5?p.focus:category+' · '+metrics[key],baseline,target,
        deadline:at+Math.min(offer.years*seasonDays(w),[35,56,91,126,154,seasonDays(w)*2][i]),
        reward:criteria?Math.max(reward,Math.min(Math.round(offer.annual*.04),p.group==='NVIDIA'?1500000:p.group==='Spotify'?1000000:reward)):reward,
        objectives,
        special:i===5?p.focus:'合作好感上升',status:'open'};
    });
  }
  function business(c) { return c.bossBusiness ||= {stats:{},completed:0,failed:0,projects:[]}; }
  function record(c,key,n=1) {
    if (!n||!Number.isFinite(n)) return;
    const stats=business(c).stats;stats[key]=(stats[key]||0)+n;
  }
  function sign(w,d,at=day(w)) {
    const s=state(w),p=byId[d.sponsor],c=w.clubs[d.club],o=d.offer;
    if (d.status!=='offer'||!o||at>=o.expires||termConflict(w,p,c,o,at)) return {why:'报价已过期或权益被占用'};
    const pool=capacity(w,p,d.id,at);
    if(o.annual>clubRoom(w,c,d.id,at))return {why:'超过俱乐部可承受的年度商业合同上限'};
    if (!pool.places||pool.available<Math.ceil(o.annual*1.35)) return {why:'对方剩余预算不足'};
    const id='c'+(++s.seq), weeks=o.years*(NX.Classic.lastWeek(w)+1);
    s.contracts[id]={id,sponsor:p.id,club:c.id,...o,starts:at,ends:at+weeks*7,weeks,paid:0,paidWeeks:0,
      restricted:0,spent:0,status:'active',missions:missions(w,c,p,o,at)};
    d.status='signed';d.contract=id;
    rebuild(w,at);
    tell(w,d,`合同生效。从下一次财务结算分期发放 ${money(o.annual)}／季。${p.country?'35% 划入指定设施建设专项。':''}`,at);
    if(c.id!==w.userClub&&p.stars>=5) NX.News.add(w,'finance',p.name+' 签约 '+c.name,'球队将获得分期资金和经营资源。',{club:c.id});
    return {ok:true,id};
  }
  function accept(w,id) {
    const d=state(w).deals[id];
    return d?.club===w.userClub?sign(w,d):{why:'未找到你的报价'};
  }
  function expire(w,x,at) {
    const p=byId[x.sponsor],c=w.clubs[x.club];x.status='expired';
    if (relationship(w,p,c.id)>=62&&eligible(w,p,c)&&!termConflict(w,p,c,x,at)) {
      const d=create(w,p,c,defaults(w,p,c),at,'renewal');
      tell(w,d,'旧合同已到期。根据此前任务表现，我们邀请你评估下一季续约条件。',at);
      if(c.id===w.userClub)reconsider(w,d,at);
    }
  }
  function terminate(w,x,at) {
    const p=byId[x.sponsor],c=w.clubs[x.club];
    if (!(p.group==='Apple'||p.country||p.sector==='finance') || profile(w,c).trust>=32 ||
      x.missions.filter(m=>m.status==='failed').length<3) return;
    x.status='terminated';x.ends=at;
    const d=Object.values(state(w).deals).find(d=>d.contract===x.id);
    if(d)tell(w,d,'因商业信誉低于 32，且本期至少三项任务失败，品牌委员会提前终止合同。已结算款项保留，未发放款项和临时权益停止。',at);
  }
  function updateMissions(w,x,at) {
    const p=byId[x.sponsor],c=w.clubs[x.club],b=business(c),s=state(w),key=p.id+':'+c.id;
    for (const m of x.missions) {
      if(m.status!=='open') continue;
      if((m.objectives||[m]).every(o=>metric(c,o.key,p)-o.baseline>=o.target)&&at<=m.deadline) {
        m.status='complete';b.completed++;s.relations[key]=clamp(relationship(w,p,c.id)+(m.id===5?12:5),0,100);
        credit(c,'bossMission',m.reward);
        if(m.id===5) {
          b.unlocks ||= {};b.unlocks[p.id]=p.focus;
          if(c.id===w.userClub) w.inbox.unshift({id:'boss-reward:'+x.id,type:'info',y:w.year,wk:w.week,
            title:p.focus+' · 已解锁',body:'终极任务完成，奖励 '+money(m.reward)+' 已到账。'});
        }
      } else if(at>=m.deadline){
        m.status='failed';b.failed++;s.relations[key]=clamp(relationship(w,p,c.id)-4,0,100);
      }
    }
  }
  function finance(w,c) {
    const at=day(w)+7;
    for (const x of getActive(w,c.id,at-1)) {
      if(at<=x.starts||x.paidWeeks>=x.weeks||x.lastPayment===at) continue;
      x.lastPayment=at;
      x.paidWeeks++;
      const plan=x.paymentPlan;
      const target=plan?plan.basePaid+Math.floor(plan.remainingTotal*Math.min(1,(x.paidWeeks-plan.baseWeeks)/Math.max(1,x.weeks-plan.baseWeeks))):Math.floor(x.annual*x.years*x.paidWeeks/x.weeks);
      const n=Math.max(0,target-x.paid);
      x.paid+=n;
      const earmarked=byId[x.sponsor].country?Math.floor(n*.35):0;
      x.restricted+=earmarked;credit(c,'bossSponsor',n-earmarked);
    }
  }
  function rebalance(w){
    const s=w.sponsorship;if(!s)return;
    const at=day(w),legacy=Object.values(s.contracts||{}).filter(x=>live(x,at)&&x.economyVersion!==2);
    const groups=new Map();
    for(const x of legacy){const p=byId[x.sponsor],c=w.clubs[x.club];if(!p||!c)continue;const a=groups.get(x.club)||[];a.push(x);groups.set(x.club,a);}
    for(const [cid,items] of groups){
      const c=w.clubs[cid],sum=items.reduce((n,x)=>n+x.annual*economyFactor(byId[x.sponsor]),0),limit=annualCap(w,c);
      const ratio=Math.min(1,limit/Math.max(1,sum));
      for(const x of items){
        const scale=economyFactor(byId[x.sponsor])*ratio;
        x.annual=Math.max(1000,round(x.annual*scale));x.economyVersion=2;
        const baseWeeks=clamp(x.paidWeeks||0,0,x.weeks),basePaid=Math.max(0,x.paid||0);
        x.paymentPlan={baseWeeks,basePaid,remainingTotal:Math.floor(x.annual*x.years*Math.max(0,x.weeks-baseWeeks)/Math.max(1,x.weeks))};
        for(const m of x.missions||[])if(m.status==='open'){m.reward=Math.max(10,Math.round(m.reward*scale*.45/10)*10);const objectives=m.objectives||[m];if(objectives.every(o=>o.target<=0)){m.objectives=[{key:'wins',baseline:metric(c,'wins',byId[x.sponsor]),target:3}];m.key='wins';m.name='补充条件 · 主场与联赛表现';m.target=3;m.baseline=metric(c,'wins',byId[x.sponsor]);}}
        const d=Object.values(s.deals||{}).find(d=>d.contract===x.id);
        if(d&&c.id===w.userClub)tell(w,d,'经济平衡调整：已到账及专项余额不变；剩余赞助款按每季 '+money(x.annual)+' 重新分期。',at);
      }
    }
    for(const d of Object.values(s.deals||{})){if(!ongoing(d.status)||d.economyVersion===2)continue;const p=byId[d.sponsor],c=w.clubs[d.club];if(!p||!c)continue;const scale=economyFactor(p);if(d.terms)d.terms.annual=Math.max(1000,round(d.terms.annual*scale));if(d.offer){d.offer.annual=Math.max(1000,round(d.offer.annual*scale));d.offer.economyVersion=2;}d.economyVersion=2;}
  }
  function benefit(c,key) { return c?.bossBenefits?.[key]||0; }
  function funds(w,c,key) {
    return getActive(w,c.id).filter(x=>byId[x.sponsor].facilities?.includes(key))
      .reduce((n,x)=>n+x.restricted-x.spent,0);
  }
  function restricted(w,c,key,amount) {
    let result=0;
    for(const x of getActive(w,c.id).filter(x=>byId[x.sponsor].facilities?.includes(key))){
      const use=Math.min(amount-result,x.restricted-x.spent);
      if(use>0){x.spent+=use;result+=use;}
    }
    return result;
  }
  function project(w,id,c=w.clubs[w.userClub]) {
    const a=activities[id];
    if(!a) return {why:'找不到这项活动'};
    const b=business(c),discount=benefit(c,id==='tour'?'air':'events'),cost=Math.round(a[1]*(1-discount));
    if(b.projects.some(x=>x.id===id)) return {why:'已有同类活动正在筹备'};
    if(c.money<cost) return {why:'俱乐部现金不足'};
    c.money-=cost;NX.Club.book(c,'expense','bossEvents',cost);
    b.projects.push({id,due:day(w)+(id==='tour'?14:7),cost});
    return {ok:true};
  }
  function runProjects(w,c,at) {
    const b=c.bossBusiness;
    if(!b) return;
    for(const item of b.projects.filter(x=>x.due<=at)){
      const crowd=Math.round(Math.min(c.capacity,Math.max(500,c.fans/60))*(.75+(hash(w.seed,c.id,item.id,at)%30)/100));
      const income=Math.round(crowd*(item.id==='music'?7:item.id==='tour'?9:2));
      record(c,activities[item.id][2]);record(c,'eventAttendance',crowd);credit(c,'bossEvents',income);
      if(c.id===w.userClub) w.inbox.unshift({id:'boss-event:'+item.id+':'+at,type:'info',y:w.year,wk:w.week,
        title:activities[item.id][0]+' · 结算',body:`现场 ${crowd} 人，活动收入 ${money(income)}。`});
    }
    b.projects=b.projects.filter(x=>x.due>at);
  }
  function matchResult(w,f,S) {
    const winner=S.result.winner, hs=S.teams[0].score,as=S.teams[1].score;
    for(const [side,cid] of [f.home,f.away].entries()) {
      const european=f.comp==='continental'||f.comp==='europe'&&f.stage!=='qualifier';
      const knockout=f.comp==='cup'||f.comp==='continental'&&f.round>=3||f.knockout;
      const c=w.clubs[cid], won=knockout?winner===side:side===0?hs>as:as>hs;
      if(won){record(c,'wins');if(side===0&&!f.neutral)record(c,'homeWins');if(european)record(c,'continental');}
      const young=S.teams[side].startingPlayers||[];
      for (const entry of young) {
        const p=w.players[typeof entry==='string'?entry:entry?.id];
        if(p?.age<23){record(c,'youthApps');if(p.nat) record(c,'youth-'+p.nat);}
      }
      if(NX.Club.staffOf(w,c,'analyst')) record(c,'analysis');
    }
  }
  function scout(w,c,ids,reports) {
    const b=business(c);b.scouted ||= {};
    for(const id of ids) if(!b.scouted[id]&&(reports ? reports[id]?.potential : w.players[id]?.pot)>=78){
      b.scouted[id]=true;record(c,'scouted');
    }
  }
  function pipeline(w,x,at) {
    const p=byId[x.sponsor],c=w.clubs[x.club],region=regions[p.country];
    if(!p.country||at%28!==0) return;
    const reports=w.livingWorld?.clubs[c.id]?.targets;
    if(reports&&c.id!==w.userClub){
      const discovered=Object.values(reports).filter(t=>t.reports>=2&&t.potential>=78&&w.players[t.pid]?.nat===region&&w.players[t.pid]?.age<22);
      scout(w,c,discovered.map(t=>t.pid),reports);
      return;
    }
    const discovered=Object.values(w.players).filter(y=>y.nat===region&&y.age<22&&y.club!==c.id&&!y.retired&&y.pot>=78)
      .sort((a,b)=>b.pot-a.pot).filter(y=>!business(c).scouted?.[y.id]).slice(0,4);
    scout(w,c,discovered.map(y=>y.id));
    if(c.id===w.userClub&&discovered.length) w.inbox.unshift({id:'boss-scout:'+x.id+':'+at,type:'info',y:w.year,wk:w.week,
      title:p.name+' · 青年球探网络',body:discovered.map(y=>y.name+' · 潜力 '+y.pot).join('、'),pids:discovered.map(y=>y.id)});
    if(at%56!==0||!NX.REGIONS[region]||c.youth.length>=18) return;
    const rng=new NX.RNG(w.seed+':boss-academy:'+x.id+':'+at);
    const y=NX.World.genPlayer(w,rng,{pos:rng.pick(NX.M.POS),region,ovr:35+c.facilities.youth*3,age:16,wonderChance:.025});
    y.club=c.id;y.youth=true;c.youth.push(y.id);
    if(c.id===w.userClub) w.inbox.unshift({id:'boss-intake:'+x.id+':'+at,type:'info',y:w.year,wk:w.week,
      title:p.name+' · 海外青训入队',body:y.name+' 已加入俱乐部青训学院。',pids:[y.id]});
  }
  function planAI(w,x,at) {
    if(x.club===w.userClub||at%28!==0) return;
    const c=w.clubs[x.club];
    const task=x.missions.find(m=>m.status==='open'&&m.deadline-at>=14);
    if(!task) return;
    const key=physical[task.key];
    if(key) {
      const cost=NX.Club.facilityCost(c,key);
      if(cost&&c.money+funds(w,c,key)>cost*1.6) NX.Club.upgradeFacility(w,c,key);
    }
    const activity=Object.keys(activities).find(id=>activities[id][2]===task.key);
    if(activity&&c.money>activities[activity][1]*5) project(w,activity,c);
  }
  function rebuild(w,at) {
    for(const c of Object.values(w.clubs)) if(c.bossBenefits) delete c.bossBenefits;
    for(const x of Object.values(state(w).contracts)) if(live(x,at)){
      const p=byId[x.sponsor],c=w.clubs[x.club],b=c.bossBenefits ||= {};
      b[p.benefit]=Math.max(b[p.benefit]||0,.025*p.stars+(c.bossBusiness?.unlocks?.[p.id] ? .02 : 0));
      if(p.country)b.market=Math.max(b.market||0,.13);
    }
  }
  function seedMarket(w,at,clubs) {
    const s=state(w);
    const scheduled=list.filter(p=>p.since<=w.year && openProject(w,p) && hash(w.seed,p.id,Math.floor(at/7))%7===0);
    const stats=new Map(clubs.map(c=>[c.id,profile(w,c)]));
    for(const p of scheduled){
      const pool=capacity(w,p,null,at);
      if(!pool.places) continue;
      const options=clubs.map(c=>({c,fit:score(w,p,c,stats.get(c.id))})).filter(x=>x.fit>29&&!termConflict(w,p,x.c,defaults(w,p,x.c),at))
        .filter(x=>!Object.values(s.deals).some(d=>d.club===x.c.id&&d.sponsor===p.id&&ongoing(d.status)))
        .sort((a,b)=>b.fit-a.fit||hash(w.seed,p.id,a.c.id,at)-hash(w.seed,p.id,b.c.id,at));
      for(const {c} of options.filter(x=>x.c.id!==w.userClub).slice(0,p.stars>=5?3:2)) {
        create(w,p,c,defaults(w,p,c),at,'scouted');
      }
      const player=options.find(x=>x.c.id===w.userClub);
      if(player&&hash(w.seed,p.id,at)%5===0){
        const d=create(w,p,player.c,defaults(w,p,player.c),at,'invitation');
        tell(w,d,`我是 ${p.representative}。我们正在筛选 ${p.focus} 伙伴；贵队商业适配 ${Math.round(player.fit)}/100。`,at);
        reconsider(w,d,at);
      }
    }
  }
  function tick(w) {
    if(w.mode==='national') return;
    const s=state(w), at=day(w)+7;
    if(s.last===at)return;
    s.last=at;
    for(const c of Object.values(w.clubs))runProjects(w,c,at);
    for(const x of Object.values(s.contracts)) if(x.status==='active'){
      if(x.ends>at){pipeline(w,x,at);planAI(w,x,at);}
      updateMissions(w,x,at);
      if(x.ends<=at)expire(w,x,at);
      else terminate(w,x,at);
    }
    for(const d of Object.values(s.deals)){
      if(d.status==='offer'&&d.offer.expires<=at)d.status='expired';
      const question=d.question;
      if(question&&(question.at??question)<=at){
        d.question=null;
        if(ongoing(d.status)){
          const offer=d.offer, t=offer||d.terms, p=byId[d.sponsor], c=w.clubs[d.club], pool=capacity(w,p,d.id,at);
          const clauses={
            finance:`调整报价前请考虑预算余额 ${money(pool.available)} 和 ${pool.places} 个其他可用席位。报价将按赛季分期，正式签署后才开始支付。`,
            rights:`当前谈判围绕 ${rights[t.right]}，条款为${t.exclusive?'同业排他':'非同业排他'}。我们首选 ${rights[p.right]}，更改位置会重新评估。`,
            goals:`项目重点是 ${p.metrics.map(k=>metrics[k]).join('、')}。当前为${t.target==='ambitious'?'挑战':'常规'}任务组合。${t.build?'设施计划列为 '+NX.Club.FAC[t.build]?.cn+'。':''}`,
            resources:`${NX.SponsorCatalog.benefits[p.benefit]}已列入项目。${p.country?'35% 资金只能投入 '+p.facilities.map(k=>NX.Club.FAC[k].cn).join('、')+'。':''}${t.extra?'额外需求已记录，只有正式合同内的资源会兑现。':''}`,
          };
          const detail=clauses[question.topic]||`贵队适配 ${Math.round(score(w,p,c))}/100；我方可用预算 ${money(pool.available)}。`;
          tell(w,d,`${market[d.status]}。当前条件为 ${money(t.annual)}／季、${t.years} 年、${rights[t.right]}。${detail}${offer?'可以通过报价表提交确切反提案。':'评审完成后会发送详细报价。'}`,at,true);
        }
      }
    }
    const due=Object.values(s.deals).filter(d=>(d.status==='review'||d.status==='counter')&&d.due<=at);
    const rank=d=>score(w,byId[d.sponsor],w.clubs[d.club])+(d.terms.exclusive?3:0)-d.terms.annual/byId[d.sponsor].range[1]*14;
    due.sort((a,b)=>rank(b)-rank(a));
    for(const d of due) reconsider(w,d,at);
    if(at%14===0)seedMarket(w,at,Object.values(w.clubs));
    rebuild(w,at);
    for(const d of Object.values(s.deals)) if(d.club!==w.userClub&&!ongoing(d.status)&&at-d.due>seasonDays()*2) delete s.deals[d.id];
    for(const x of Object.values(s.contracts)) if(x.club!==w.userClub&&x.status!=='active'&&at-x.ends>seasonDays()) delete s.contracts[x.id];
  }
  NX.Boss = { state,day,seasonDays,getActive,profile,openProject,eligible,score,annualRange,capacity,relationship,defaults,apply,quote,revise,counter,note,missions,
    withdraw,read,unread,unreadDeal,accept,record,scout,matchResult,tick,finance,benefit,funds,restricted,project,activities,metric,metrics,market,annualCap,clubRoom,rebalance };
})(globalThis.NX = globalThis.NX || {});

