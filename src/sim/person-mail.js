(function(NX){'use strict';
const clamp=NX.U.clamp;
const st=w=>w.personMail||={seq:0,letters:[]};
function contact(w,id){const [kind,key]=String(id).split(':');const p=kind==='player'?w.players[key]:kind==='staff'?w.staff[key]:null;if(!p||p.retired)return null;return {id,name:p.name,club:p.club,group:kind==='staff'&&p.role==='scout'?'scout':kind,role:kind==='player'?NX.M.POS_CN[p.pos]||p.pos:NX.Club.ROLE[p.role]?.cn||p.role,entity:p,kind};}
function evaluate(w,id,offer){
 const who=contact(w,id);if(!who)return {ok:false,why:'联系人不可用'};
 const p=who.entity,c=w.clubs[w.userClub],profile=NX.Social.contactProfile(w,who),own=p.club===c.id;
 const kind=offer.kind||'meeting',wage=Math.max(0,Math.round(Number(offer.wage)||0)),years=clamp(Math.round(Number(offer.years)||2),1,5);
 const reasons=[],factors={};let score=55;
 const effect=(k,v)=>{factors[k]=Math.round(v);score+=v};
 effect('关系与信任',profile.trust*.35-profile.pressure*.25);const memory=w.personMail?.memory?.[id];effect('既往邮件印象',clamp(memory?.rapport||0,-18,18));
 effect('傲气与自信',-(profile.pride-50)*.24-(profile.confidence-50)*.12);
 effect('职业素养',(profile.professionalism-50)*.15);
 if(profile.blockedWeeks)return {ok:true,score:0,allowed:['refuse'],preferred:'refuse',reasons:['对方暂时拒绝联系'],profile,factors,who,kind,wage,years};
 if(kind==='recruit'){
  if(own)return {ok:false,why:'此人已在本队，请选续约或面谈'};
  const need=who.kind==='player'?NX.Market.demandWage(w,p,c):NX.Market.staffAsk(w,p,c);
  effect('工资与待遇',clamp((wage/Math.max(1,need)-1)*105,-70,55));reasons.push('期望周薪约 '+NX.U.money(need));
  effect('平台与野心',clamp((c.reputation-(w.clubs[p.club]?.reputation||50))*profile.ambition/90,-35,35));
  effect('原俱乐部忠诚',p.club?-(profile.loyalty-40)*.4:10);
  effect('合同保障',years>=3?5:0);
  if(who.kind==='player'){const v=NX.Market.playerVerdict(w,p,c,{wage,years,signOn:NX.Market.signOnNeed(w,p)});effect('竞技机会',clamp(v.score/3,-28,28));reasons.push(...v.reasons.slice(0,2));}
  if(wage>NX.Market.wageRoom(w,c))reasons.push('报价超过当前俱乐部可承受工资，成交仍需财务核验');
 }else if(kind==='renew'){
  if(!own)return {ok:false,why:'只能为本队人员提出续约意向'};
  const need=who.kind==='player'?NX.Market.demandWage(w,p,c):NX.Market.staffAsk(w,p,c);
  effect('新合同待遇',clamp((wage/Math.max(1,need)-1)*100,-65,55));effect('留队意愿',(profile.loyalty-50)*.45);reasons.push('期望周薪约 '+NX.U.money(need));
 }else if(kind==='national'){
  if(who.kind!=='player'||!w.nation||!NX.Nation.eligible(w,p,w.nation.code)||w.nation.retiredNT[p.id])return {ok:false,why:'不符合当前国家队征召资格'};
  effect('国家队荣誉',((w.nation.rep||45)-50)*.55+10);effect('伤病与体能',-(p.injury||0)*18-(100-(p.fitness??100))*.4);effect('俱乐部压力',p.club&&!own?-(profile.loyalty-50)*.22:0);
 }else if(kind==='task'){
  if(who.kind!=='staff'||!own||!NX.StaffWork.tasksFor(p.role).some(t=>t.k===offer.task))return {ok:false,why:'任务与本队员工岗位不匹配'};
  const busy=NX.StaffWork.st(w).tasks.some(t=>t.sid===p.id&&!t.done);effect('工作负荷',busy?-65:10);reasons.push(busy?'正在执行另一项任务':'当前有时间处理');
 }else effect('合作意愿',own?12:0);
 score=clamp(Math.round(score),0,100);
 const allowed=score>=75?['accept','counter']:score>=48?['accept','counter','refuse']:score>=28?['counter','refuse']:['refuse'];
 if(kind==='national'&&p.injury>2){allowed.splice(0,allowed.length,'refuse');}
 const preferred=allowed.length===1?allowed[0]:score>=65?'accept':score>=42?'counter':'refuse';
 return {ok:true,score,allowed,preferred,reasons,profile,factors,who,kind,wage,years};
}
const labels={accept:'同意',counter:'需要协商',refuse:'拒绝'};
function send(w,id,offer){
 const v=evaluate(w,id,offer);if(!v.ok)return v;
 if(st(w).letters.some(l=>l.to===id&&l.status==='pending'))return {ok:false,why:'对方还有一封待回复邮件'};
 const letter={id:'pm'+(++st(w).seq),to:id,name:v.who.name,kind:v.kind,wage:v.wage,years:v.years,task:offer.task||null,body:String(offer.body||'').slice(0,1000),status:'pending',year:w.year,week:w.week};
 st(w).letters.unshift(letter);return {ok:true,letter,evaluation:v};
}
function reply(w,id,model){
 const l=st(w).letters.find(x=>x.id===id);if(!l||l.status!=='pending')return null;
 const v=evaluate(w,l.to,l);if(!v.ok){l.status='closed';return null;}
 const raw=String(model?.response||'').trim();const parsed=raw.match(/^(ACCEPT|COUNTER|REFUSE)[：:\s]+([\s\S]{4,350})$/i);const candidate=parsed?.[1].toLowerCase();
 const generated=!!(parsed&&v.allowed.includes(candidate)&&/[\p{Script=Han}]/u.test(parsed[2])&&!/(已经|已为你).{0,5}(签约|完成交易|入队)/.test(parsed[2]));
 const decision=generated?candidate:v.preferred;
 const strongest=Object.entries(v.factors).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))[0]?.[0]||'综合情况';
 l.status=decision;l.score=v.score;l.engine=generated?model.engine:'游戏内人物决策';l.response=generated?parsed[2].trim():((decision==='accept'?'我愿意接受这个方向。':decision==='counter'?'我需要先进一步谈清条件。':'目前我不愿意接受。')+'现阶段我最看重'+strongest+'。'+(v.reasons[0]||''));
 if(decision==='counter'&&['recruit','renew'].includes(l.kind)){const c=w.clubs[w.userClub],p=v.who.entity,need=v.who.kind==='player'?NX.Market.demandWage(w,p,c):NX.Market.staffAsk(w,p,c);l.counterWage=Math.round(Math.max(l.wage,need*(1+Math.max(0,v.profile.pride-50)/350))/100)*100;}
 l.allowed=v.allowed;l.factors=v.factors;const memory=(st(w).memory||={})[l.to]||={rapport:0,accepts:0,counters:0,refusals:0,last:null};memory[decision==='accept'?'accepts':decision==='counter'?'counters':'refusals']++;const stamp=w.year+':'+w.week;if(memory.last!==stamp){const delta=decision==='accept'?2:decision==='refuse'?(v.score<30?-5:-2):0;memory.rapport=clamp(memory.rapport+delta,-18,18);memory.last=stamp;}
 w.inbox.unshift({id:'person-mail:'+l.id,type:'info',title:l.name+' · '+labels[decision],body:l.response,y:w.year,wk:w.week,read:false,done:false,personMail:l.id,personContact:l.to});
 return l;
}
function confirm(w,id){
 const l=st(w).letters.find(x=>x.id===id);if(!l||l.status!=='accept'||l.confirmed)return {ok:false,why:'没有可确认的同意邮件'};
 const v=evaluate(w,l.to,l);if(!v.ok||!v.allowed.includes('accept'))return {ok:false,why:'情况已经变化，请重新联系'};
 const p=v.who.entity,c=w.clubs[w.userClub];let r;
 if(l.kind==='national'){const {r:rng,save}=NX.World.rngOf(w);r=NX.Nation.callUp(w,p.id,rng,{approved:true});save();}
 else if(l.kind==='task')r=NX.StaffWork.assign(w,p.id,l.task);
 else if(l.kind==='recruit'&&v.who.kind==='staff'){if(l.wage>NX.Market.wageRoom(w,c))return {ok:false,why:'工资超预算'};r=NX.Market.hireStaff(w,c,p,l.wage,l.years);}
 else if(l.kind==='meeting'){(st(w).meetings||=[]).push({id:l.id,to:l.to,year:w.year,week:w.week});r={ok:true};}
 else if(l.kind==='renew'&&v.who.kind==='player'){if(l.wage>NX.Market.wageRoom(w,c))return {ok:false,why:'工资超预算'};r=NX.Market.renew(w,c,p,{wage:l.wage,years:l.years});if(!r.ok)r.why=r.reasons?.join('；')||'续约条件不足';}
 else if(l.kind==='renew'&&v.who.kind==='staff'){if(l.wage<NX.Market.staffAsk(w,p,c)*.95||l.wage>NX.Market.wageRoom(w,c))return {ok:false,why:'合同待遇或预算不满足'};p.wage=l.wage;p.contractEnd=w.year+l.years;r={ok:true};}
 else return {ok:false,why:'球员合同请进入正式转会或续约界面确认'};
 if(r.ok)l.confirmed=true;return r;
}
NX.PersonMail={st,contact,evaluate,send,reply,confirm,labels};
})(globalThis.NX=globalThis.NX||{});
