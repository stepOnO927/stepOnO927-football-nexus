// Career desk. All persistent data lives in the world so saves and workers agree.
(function(NX){
'use strict';
const clamp=(x,a=0,b=100)=>Math.max(a,Math.min(b,x));
const roles=['老板','主教练','球探总监','经纪人代表'];
const jobs=['青年队助教','助理教练','代理主帅','一线队主帅','体育总监'];
const challenges=['零元购','青春风暴','老将复兴','财政自救','低控夺冠','本土首发','联赛不败','死敌克星','不买巨星','防守大师','青训首秀','双冠王'];
function state(w){
 return w.glory ||= {role:0,career:0,xp:0,trust:55,agents:{},scouts:{},fans:[60,60,60,60],book:[],reports:{},alumni:[],leagues:{},record:[],line:[],policy:0};
}
function note(w,msg){const a=state(w).book;a.unshift(w.year+' · W'+w.week+'  '+msg);a.length=Math.min(60,a.length)}
function seed(w){
 if(w.mode==='national'||state(w).pool||!w.freeAgents||!w.players)return;
 const rng=new NX.RNG(w.seed+':glory'), names=w._names;
 w._names=new Set(Object.values(w.players).map(p=>p.name+p.nat));
 for(let i=0;i<240;i++){
   const p=NX.World.genPlayer(w,rng,{pos:rng.pick(NX.World.SQUAD_TEMPLATE),ovr:rng.int(49,76),age:rng.int(17,29),wonderChance:.01});
   p.discovery=true;p.contractEnd=null;w.freeAgents.push(p.id);
 }
 if(names)w._names=names;else delete w._names;
 state(w).pool=240;
}
function reports(w,f){
 const r=w.glory?.reports||{};
 return [r[f.away]||{},r[f.home]||{}];
}
function result(w,f,S){
 if(w.mode==='national')return;
 const g=state(w),ids=[f.home,f.away],i=ids.indexOf(w.userClub);
 for(const [j,t] of S.teams.entries()){
   const last=g.reports[ids[j]]||{},scores=S.hl?.goals||[];
   const goal=scores.find(x=>w.players[x.pid]?.club===ids[j])||S._ps?.find(x=>x.team===j&&x.st.goals);
   const ten=t.tendency||{},wide=(ten.left||0)+(ten.right||0);
   const left=wide?((last.left??.5)*.4+.6*ten.left/wide):last.left??.5;
   const vertical=(ten.through||0)+(ten.long||0),total=vertical+(ten.short||0);
   const direct=total?((last.direct??.3)*.4+.6*vertical/total):last.direct??.3;
   const start=t.openingPlan||t.tactics;
   const blend=k=>Math.round(((last[k]??start?.[k]??3)+2*(start?.[k]??3))/3);
   g.reports[ids[j]]={left,direct,threat:.6*(last.threat??1)+.4*(t.stats?.xg??1),line:blend('line'),press:blend('press'),star:goal?.pid||last.star||null,games:(last.games||0)+1};
 }
 if(i<0)return;
 const c=w.clubs[w.userClub],opp=w.clubs[ids[1-i]],d=Math.sign(S.teams[i].score-S.teams[1-i].score);
 const derby=c.rivals?.includes(opp.id), XI=S.teams[i].startingPlayers||[];
 const players=XI.map(id=>w.players[id?.id||id]).filter(Boolean);
 const homegrown=players.filter(p=>p.gloryAcademy||p.age<=21).length;
 const changes=[derby?d*6:d,d*3,homegrown>=2?2:-1,S.teams[i].score>=2?2:-1];
 g.fans=g.fans.map((v,k)=>clamp(v+changes[k]));
 g.trust=clamp(g.trust+d*3+(derby?d*3:0));g.xp+=2+d;
 if(g.challenge?.year===w.year){
   const a=g.challenge;a.played++;
   if(f.comp==='league'){a.league=(a.league||0)+1;if(d<0)a.lost=true}
   if(derby){a.derbies=(a.derbies||0)+1;if(d!==1)a.derbyFail=true}
   a.ga=(a.ga||0)+S.teams[1-i].score;
   if(players.some(p=>p.age<=21&&!p.career.apps))a.debut=true;
   if(!players.length&&[1,2,5].includes(a.id))a.failed=true;
   if((a.id===1&&players.some(p=>p.age>21))||(a.id===2&&players.some(p=>p.age<32))||(a.id===5&&players.some(p=>p.nat!==c.country)))a.failed=true;
   const pos=S.teams[i].stats?.possTurns,other=S.teams[1-i].stats?.possTurns;
   if(pos+other>0){a.pos+=pos/(pos+other);a.sample++}
 }
 for(const x of S.hl?.goals||[]){
   const p=w.players[x.pid];
   if(p?.formerClubs?.includes(w.userClub)&&p.club===opp.id){
     note(w,p.name+' 代表 '+opp.name+' 攻破老东家的球门。');
     if(!c.rivals.includes(opp.id)){c.rivals.push(opp.id);if(!opp.rivals.includes(c.id))opp.rivals.push(c.id)}
   }
 }
 for(const x of S.lineReviews||[])g.line.unshift(w.year+' / '+opp.name+' · '+Math.round(x.minute)+'′ '+(x.crossed?'越线 ':'未越线 ')+x.mm+' mm');
 g.line.length=Math.min(g.line.length,12);
}
function deal(w,p,seller,buyer,fee){
 delete p.gloryClause;
 if(seller)p.formerClubs=[...new Set([...(p.formerClubs||[]),seller.id])].slice(-6);
 if(buyer.id!==w.userClub&&seller?.id!==w.userClub)return;
 const g=state(w),incoming=buyer.id===w.userClub;
 if(incoming&&p.ovr>=80&&g.challenge?.id===8)g.challenge.failed=true;
 if(incoming&&fee>0&&g.challenge?.id===0)g.challenge.failed=true;
 g.agents[p.agent]=clamp((g.agents[p.agent]??50)+(incoming?5:-3));
 if(!incoming&&p.career.apps>100)g.fans[0]=clamp(g.fans[0]-8);
 note(w,p.name+(incoming?' 加盟':' 离队')+' · '+NX.U.money(fee));
}
function spend(w,n){
 const c=w.clubs[w.userClub];
 if(!(n>=0&&c.money-(NX.LivingWorld?.reserve(w,c.id)?.cash||0)>=n))return false;
 c.money-=n;NX.Club.book(c,'expense','transfers',n);return true;
}
function scout(w,p){
 const g=state(w),k=g.scouts[p.id]||0;
 if(k>=3||p.retired||p.club===w.userClub)return '已结束考察';
 if(!spend(w,(k+1)*(g.role===2?7500:10000)))return '可用资金不足';
 g.scouts[p.id]=k+1;return '考察报告已更新';
}
function report(w,p){
 const k=state(w).scouts[p.id]||0;
 if(!k)return '未考察';
 const r=[0,8,3,0][k],v=p.ovr+(NX.hashStr(p.id+w.seed)%(2*r+1))-r;
 return k===3?'能力 '+p.ovr+' · 潜力 '+p.pot+' · 伤病倾向 '+p.injuryProne:
 '能力 '+clamp(v-r,1,99)+'–'+clamp(v+r,1,99);
}
function quote(w,p){
 const g=state(w),c=w.clubs[w.userClub],relation=g.agents[p.agent]??50;
 const hype=clamp((p.stats.goals+p.stats.assists)*.012,0,.28);
 const fee=NX.Market.askingPrice(w,p,c)||0,wage=NX.Market.demandWage(w,p,c);
 const commission=Math.round(wage*52*clamp(.09+(50-relation)*.001-(g.role===3?.02:0),.025,.16));
 return {fee,wage,commission,estimate:Math.round(p.value*(1+hype)),signOn:NX.Market.signOnNeed(w,p)};
}
function bid(w,p,years,bonus,sell,terms={}){
 const c=w.clubs[w.userClub],g=state(w);
 if(!p||p.youth||w.players[p.id]!==p||![1,2,3,4,5].includes(years)||![0,.1,.2].includes(sell)||![0,5000,20000].includes(bonus)||p.club===c.id||p.retired||p.loan)return '报价无效';
 const q=quote(w,p),a=g.clock;
 if(a?.key===w.year+'-'+w.week&&a.hours<=0)return '本轮谈判已结束';
 const buyback=terms.buyback&&p.club?Math.round(q.fee*1.5):0;
 const invalid=NX.LivingWorld.validate(w,p,c,{kind:'buy',fee:q.fee,wage:q.wage,signOn:q.signOn,bonus:0,upfront:1,installments:1,years,buyback,sellOn:sell});
 if(invalid)return invalid;
 if(NX.LivingWorld.liveFor(w,p.id).length)return '已有竞争报价，请通过转会邮件参与竞价';
 if(c.money-(NX.LivingWorld?.reserve(w,c.id)?.cash||0)<q.fee+q.signOn+q.commission)return '可用资金不足';
 const r=NX.Market.negotiate(w,p,c,{releaseClause:terms.release?Math.round(p.value*1.4):null,titleBonus:terms.title?50000:0,buyback,fee:q.fee,wage:q.wage,years,goalBonus:bonus,sellOn:sell,signOn:q.signOn,playtime:'rotation'});
 if(!r.ok)return r.why||r.reasons?.join(' · ')||'谈判未果';
 p.gloryClause={club:c.id,relegation:!!terms.relegation};
 spend(w,q.commission);return '签约成功 · '+p.name;
}
function tick(w,step=3){
 const g=state(w),key=w.year+'-'+w.week;
 if(!NX.Classic.windows(w).some(x=>x[1]===w.week))return '仅限转会窗最后一周';
 if(g.clock?.key!==key)g.clock={key,hours:24};
 const a=g.clock;if(!a.hours)return '截止日已结束';
 a.hours=Math.max(0,a.hours-(step===1?1:3));
 const p=w.players[Object.keys(g.scouts).find(id=>w.players[id]?.club&&w.players[id].club!==w.userClub&&!w.players[id].retired)];
 if(p&&a.hours%6===0){p.value=Math.round(p.value*1.03);note(w,'截止日 · '+p.name+' 市场估值上涨 3%')}
 if(a.hours===0)note(w,'本轮截止日谈判结束');
 return '距离关窗 '+a.hours+' 小时';
}
// Keep U15 prospects out of the senior transfer pool until the academy registers them.
function academy(w){
 const g=state(w),c=w.clubs[w.userClub];
 if(!g.academy)g.academy={kids:[],games:[]};
 const a=g.academy;
 if(a.intake!==w.year){
   const r=new NX.RNG(w.seed+':school:'+w.year);
   for(let i=0;i<3;i++)a.kids.push({name:NX.makeName(r,c.country in NX.REGIONS?c.country:'ENG').full,
     birth:w.year-12-i,pos:r.pick(NX.World.SQUAD_TEMPLATE),form:r.int(24,51),height:r.int(140,163),focus:'技术'});
   a.intake=w.year;
 }
 return a;
}
function train(w){
 const c=w.clubs[w.userClub],a=academy(w);
 if(w.week%4!==2||!a.kids.length)return;
 const rng=new NX.RNG(w.seed+':junior:'+w.year+'-'+w.week);
 let team=0;
 for(const k of a.kids){
   k.form=clamp(k.form+rng.int(0,k.focus==='技术'?2:1),20,68);
   if(k.height<194&&rng.chance(.48))k.height++;
   team+=k.form+(k.focus==='比赛'?7:0);
 }
 const home=rng.int(0,3)+(team/a.kids.length>48?1:0),away=rng.int(0,4);
 a.games.unshift(w.year+' W'+w.week+' · U15 地区交流赛 '+home+' – '+away);
 a.games.length=Math.min(8,a.games.length);
 if(home>away)for(const k of a.kids)k.form=clamp(k.form+1,20,68);
}
function register(w,k){
 const c=w.clubs[w.userClub],a=academy(w);
 if(!a.kids.includes(k)||w.year-k.birth<14||w.year-k.birth>16||c.youth.length>=24)return '年龄或梯队名额不符';
 if(!spend(w,25000))return '资金不足';
 const rng=new NX.RNG(w.seed+':graduate:'+k.name+k.birth);
 const names=w._names;
 const p=NX.World.genPlayer(w,rng,{pos:k.pos,age:w.year-k.birth,region:c.country,ovr:k.form});
 if(!names)delete w._names;
 Object.assign(p,{name:k.name,short:k.name,height:k.height,weight:Math.round(k.height-106),gloryAcademy:true,
   club:c.id,youth:true,level:p.age<=15?'U15':'U17',wage:300,contractEnd:w.year+3,potScout:NX.Youth.scoutRange(p,50,rng)});
 c.youth.push(p.id);a.kids.splice(a.kids.indexOf(k),1);note(w,p.name+' 注册进入 '+p.level);return '注册成功';
}
function week(w){
 if(w.mode==='national')return;
 const g=state(w),c=w.clubs[w.userClub],key=w.year+'-'+w.week;
 if(g.processed===key)return;g.processed=key;train(w);
 if(w.week%4===0){
   const support=g.fans.reduce((a,b)=>a+b)/4;
   c.fans=Math.round(c.fans*(1+(support-60)/10000));
   const p=w.players[g.pupil],m=w.players[g.mentor];
   if(p?.club===c.id&&m?.club===c.id&&p.age<=21&&m.age>=28&&!m.retired){
     p.morale=clamp(p.morale+3);p.professionalism=clamp(p.professionalism+1,1,99);p.gloryAcademy=true;
     note(w,m.name+' 带教 '+p.name+' · 职业素养 +1');
   }
   if(g.hired){const y=w.players[c.youth[0]];if(y)y.morale=clamp(y.morale+3)}
 }
 if(w.week%9===3&&!g.case)g.case={type:Math.floor(w.week/9)%3,week:w.week};
 if(g.case&&w.week-g.case.week>=2)resolve(w,false);
 if(g.trust<20&&g.career>0){g.career=0;g.trust=40;note(w,'教练被解职，老板保留控制权。')}
}
function resolve(w,act){
 const g=state(w);if(!g.case)return;
 const k=g.case.type;
 if(act&&!spend(w,30000))return '可用资金不足';
 g.fans[k]=clamp(g.fans[k]+(act?5:-6));g.trust=clamp(g.trust+(act?3:-4));
 if(k===1&&!act)for(const id of w.clubs[w.userClub].squad)w.players[id].morale=clamp(w.players[id].morale-4);
 note(w,['匿名泄密','更衣室抗议','票价争议'][k]+(act?' · 完成独立调查':' · 舆情恶化'));g.case=null;
}
function year(w,s){
 const g=state(w),c=w.clubs[w.userClub];if(!c||w.mode==='national')return;
 const champs=Object.values(s.champions),won=champs.includes(c.id);
 for(const [id,champ] of Object.entries(s.champions)){
   const v=w.clubs[champ],old=g.leagues[id]||50;
   g.leagues[id]=clamp(Math.round(old*.85+v.reputation*.15));
   v.reputation=clamp(v.reputation+2,1,99);
   const awards=v.squad.reduce((sum,pid)=>{const p=w.players[pid];return sum+(p?.stats.apps>0&&Number.isFinite(p.titleBonus)&&p.titleBonus>0?p.titleBonus:0)},0);
   if(awards){v.money-=awards;NX.Club.book(v,'expense','wages',awards)}
 }
 const a=g.challenge;
 if(a?.year===w.year){const special=[true,true,true,true,true,true,a.league&&!a.lost,a.derbies&&!a.derbyFail,true,a.ga<=a.played*.75,a.debut,won&&(s.cup===c.id||s.continental===c.id)];
 const ok=special[a.id]&&a.played&&!a.failed&&(a.id!==3||c.money>a.cash)&&(a.id!==4||(won&&a.sample&&a.pos/a.sample<.4));note(w,challenges[a.id]+(ok?' · 达成':' · 未达成'));g.challenge=null}
 for(const id of s.relegated||[]){
   const club=w.clubs[id];
   for(const pid of [...club.squad]){
     const p=w.players[pid];
     if(p?.gloryClause?.club===id&&p.gloryClause.relegation&&p.contractEnd>w.year&&!p.loan){
       delete p.gloryClause;NX.Market.releaseToFree(w,p,'降级解约条款');
       if(id===c.id)note(w,p.name+' 行使降级解约条款');
       NX.Club.autoLineup(w,club);
     }
   }
 }
 if(g.policy){
   const votes=Object.values(w.clubs).filter(x=>x.league===c.league);
   const yes=votes.filter(x=>x===c||(g.policy===1?x.youth.length>=5:x.money<20000000)).length;
   if(yes>votes.length/2)for(const x of votes){
     if(g.policy===1)x.facilities.youth=Math.min(5,x.facilities.youth+1);
     else{x.money+=250000;NX.Club.book(x,'income','friendly',250000)}
   }
   note(w,'联赛表决 '+yes+'/'+votes.length+(yes>votes.length/2?' · 通过':' · 否决'));g.policy=0;
 }
 if(g.academy)g.academy.kids=g.academy.kids.filter(k=>w.year-k.birth<16);
 g.record.unshift({year:w.year,champions:champs.map(id=>w.clubs[id].name),money:c.money,fans:c.fans});
 g.record.length=Math.min(30,g.record.length);g.case=null;
}
function retire(w,p,c){
 if(c?.id!==w.userClub&&!p.formerClubs?.includes(w.userClub))return;
 const a=state(w).alumni;a.unshift({name:p.name,year:w.year,clubs:(p.history||[]).slice(-8).map(x=>[x.year,x.club,x.note].filter(Boolean).join(' · ')),honors:p.honors.length,apps:p.career.apps,goals:p.career.goals,assists:p.career.assists,job:['球探','青训教练','助教'][NX.hashStr(p.id)%3]});a.length=Math.min(a.length,50);
}
function branch(w,id){
 const b=JSON.parse(NX.Save.serialize(w).data);
 b.seed=w.seed+'-b'+id;b.name=w.name+' · 平行线 '+id;b.glory ||=state(b);b.glory.origin={seed:w.seed,year:w.year,week:w.week};
 return b;
}
NX.Glory={academy,register,state,roles,jobs,challenges,seed,reports,result,deal,scout,report,quote,bid,tick,week,resolve,year,retire,branch,spend};
})(globalThis.NX);
