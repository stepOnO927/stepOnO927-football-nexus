(function(NX){'use strict';
const clamp=NX.U.clamp;
const st=w=>{const S=w.personMail||={seq:0,letters:[]};S.letters||=[];S.seq||=0;return S;};
const stamp=w=>w.year*100+w.week;
const isContract=kind=>kind==='recruit'||kind==='renew';
const roles={rotation:'轮换',key:'核心主力',backup:'替补'};
function contact(w,id){const [kind,key]=String(id).split(':');const p=kind==='player'?w.players[key]:kind==='staff'?w.staff[key]:null;if(!p||p.retired)return null;return {id,name:p.name,club:p.club,group:kind==='staff'&&p.role==='scout'?'scout':kind,role:kind==='player'?NX.M.POS_CN[p.pos]||p.pos:NX.Club.ROLE[p.role]?.cn||p.role,entity:p,kind};}
function evaluate(w,id,offer){
 const who=contact(w,id);if(!who)return {ok:false,why:'联系人不可用'};
 const p=who.entity,c=w.clubs[w.userClub],profile=NX.Social.contactProfile(w,who),own=p.club===c.id;
 const kind=offer.kind||'message',playtime=Object.hasOwn(roles,offer.playtime)?offer.playtime:'rotation',wage=Math.max(0,Math.round(Number(offer.wage)||0)),years=clamp(Math.round(Number(offer.years)||2),1,5);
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
  if(who.kind==='player'){const v=NX.Market.playerVerdict(w,p,c,{wage,years,playtime,signOn:NX.Market.signOnNeed(w,p)});effect('竞技机会',clamp(v.score/3,-28,28));reasons.push(...v.reasons.slice(0,2));}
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
 }else if(kind==='message')effect('沟通意愿',own?12:0);else effect('合作意愿',own?12:0);
 score=clamp(Math.round(score),0,100);
 const allowed=kind==='message'?['respond','question','defer','refuse']:score>=75?['accept','counter','question','defer']:score>=48?['accept','counter','refuse','question','defer']:score>=28?['counter','refuse','question','defer']:['refuse','question'];
 if(kind==='task'&&reasons.includes('正在执行另一项任务')&&!allowed.includes('defer'))allowed.push('defer');
 if(kind==='national'&&p.injury>2)allowed.splice(0,allowed.length,'defer','refuse','question');
 if(isContract(kind))allowed.splice(0,allowed.length,...(score>=75?['accept','counter','refuse']:score>=48?['accept','counter','refuse']:score>=28?['counter','refuse']:['refuse']));
 const preferred=kind==='message'?(score<20?'refuse':'respond'):kind==='national'&&p.injury>2?'defer':kind==='task'&&reasons.includes('正在执行另一项任务')?'defer':score>=65?'accept':score>=42?'counter':'refuse';
 return {ok:true,score,allowed,preferred:allowed.includes(preferred)?preferred:allowed[0],reasons,profile,factors,who,kind,wage,years,playtime};
}
const labels={pending:'等待回信',accept:'同意',counter:'表示修改',refuse:'拒绝',respond:'回信',question:'需要说明',defer:'稍后答复',closed:'联系结束'};
function thread(w,id,limit=8){return st(w).letters.filter(l=>l.to===id).slice(0,limit).reverse().map(l=>({id:l.id,kind:l.kind,body:l.body,status:l.status,response:l.response,terms:l.counterTerms,year:l.year,week:l.week}));}
function send(w,id,offer){
 const v=evaluate(w,id,offer);if(!v.ok)return v;
 if(st(w).letters.some(l=>l.to===id&&l.status==='pending'))return {ok:false,why:'对方还有一封待回复邮件'};
 const parent=st(w).letters.find(l=>l.id===offer.parentId&&l.to===id);
 const source=w.inbox.find(m=>m.id===offer.sourceMail&&NX.Theychat.sender(w,m)?.id===id);
 const letter={id:'pm'+(++st(w).seq),to:id,name:v.who.name,kind:v.kind,wage:v.wage,years:v.years,playtime:v.playtime||'rotation',task:offer.task||null,body:String(offer.body||'').slice(0,1000),status:'pending',parentId:parent?.id||null,reference:source?{title:source.title,body:String(source.body||'').slice(0,700)}:null,year:w.year,week:w.week,due:stamp(w)+1,replyCount:0};
 st(w).letters.unshift(letter);return {ok:true,letter,evaluation:v};
}
function terms(w,l,v){
 const p=v.who.entity,c=w.clubs[w.userClub],out={};
 if(['renew','recruit'].includes(l.kind)){
  const need=v.who.kind==='player'?NX.Market.demandWage(w,p,c):NX.Market.staffAsk(w,p,c);
  const ask=Math.round(need*(1+Math.max(0,v.profile.pride-50)/350)/100)*100;
  if(l.wage<ask)out.wage=ask;
  if(v.who.kind==='player'&&l.playtime!=='key'&&(v.profile.ambition>=60||v.profile.confidence>=75)&&p.age<34)out.playtime='key';
  if(l.years<3&&p.age<27)out.years=3;
  if(p.age>=34&&l.years>2)out.years=2;
  if(!Object.keys(out).length&&v.score<65&&v.allowed.includes('counter')){const improved=Math.ceil(Math.max(l.wage+100,ask,l.wage*1.08)/100)*100;if(improved<=Math.max(ask*1.5,l.wage*1.2))out.wage=improved;}
 }else if(l.kind==='national')out.review=p.injury?'希望等伤势恢复后再确认':'希望确认预计出场安排和集训日期';
 else if(l.kind==='task')out.review='希望明确工作目标、截止时间和可用资源';
 else out.review='希望明确会谈时间和讨论主题';
 return out;
}
function modelTerms(w,l,v,proposal){
 const suggested=terms(w,l,v);
 if(!proposal||typeof proposal!=='object'||Array.isArray(proposal))return suggested;
 const p=v.who.entity,c=w.clubs[w.userClub],out={};
 if(['recruit','renew'].includes(l.kind)){
  const need=v.who.kind==='player'?NX.Market.demandWage(w,p,c):NX.Market.staffAsk(w,p,c);
  if(Number.isFinite(proposal.wage)&&proposal.wage>=Math.max(l.wage,need*.85)&&proposal.wage<=Math.max(need*1.5,l.wage*1.2)&&proposal.wage!==l.wage)out.wage=Math.round(proposal.wage/100)*100;
  if(Number.isInteger(proposal.years)&&proposal.years>=1&&proposal.years<=5&&proposal.years!==l.years)out.years=proposal.years;
  if(v.who.kind==='player'&&Object.hasOwn(roles,proposal.playtime)&&proposal.playtime!==l.playtime)out.playtime=proposal.playtime;
 }
 if(!isContract(l.kind)&&typeof proposal.review==='string'&&proposal.review.trim().length>=4&&proposal.review.length<=100)out.review=proposal.review.trim();
 if(out.wage===l.wage)delete out.wage;
 return Object.keys(out).length?out:suggested;
}
function changes(l){
 const t=l.counterTerms||{},rows=[];
 if(t.wage!=null&&t.wage!==l.wage)rows.push({key:'wage',label:'周薪',before:NX.U.money(l.wage),after:NX.U.money(t.wage)});
 if(t.years!=null&&t.years!==l.years)rows.push({key:'years',label:'合同期限',before:l.years+' 年',after:t.years+' 年'});
 if(t.playtime&&t.playtime!==l.playtime)rows.push({key:'playtime',label:'出场承诺',before:roles[l.playtime],after:roles[t.playtime]});
 return rows;
}
function describe(out){return [out.wage!=null?'周薪 '+NX.U.money(out.wage):'',out.years?'合同 '+out.years+' 年':'',out.playtime?'出场承诺：'+roles[out.playtime]:'',out.review||''].filter(Boolean).join('；');}
function fallback(w,l,v,d){
 const p=v.who.entity,who=v.who.kind==='player',c=w.clubs[w.userClub],strong=v.profile.pride>=68,trust=v.profile.trust;
 if(d==='defer')return l.kind==='national'&&p.injury?'我很重视国家队，但目前还有伤。我需要等恢复情况明确，再给你正式答复。':l.kind==='task'?'手上的工作还没有结束。我会在安排清楚后再回复这项任务。':'这件事关系到我的下一步安排。我先留一点时间考虑，下周再联系你。';
 if(d==='question')return l.kind==='recruit'||l.kind==='renew'?(who?'除了待遇，我想知道你计划让我承担什么角色？':'请说明我的职责、预算和团队支持。'):l.kind==='national'?'请告诉我这次集训的时间，以及你对我的使用计划。':l.kind==='task'?'我想先确认任务的目标和优先级，你希望我做到什么程度？':'你希望我们具体讨论什么？我愿意听听你的想法。';
 if(d==='counter')return (strong?'我不打算在目前的条件上直接点头。':'谢谢你的提议，我希望先把条件谈清楚。')+'我的条件是：'+describe(l.counterTerms)+'。';
 if(d==='accept')return l.kind==='task'?'这个任务符合我的职责。我愿意接手，确认后我会安排工作。':l.kind==='national'?'我愿意为国家队出战。请在正式名单中确认征召。':l.kind==='meeting'?'可以，我们安排一次面谈吧。':strong?'这个方案值得我认真考虑，我愿意进入正式合同阶段。':'谢谢认可，我愿意按目前的方向进入正式谈判。';
 if(d==='respond'){
  if(l.kind==='message'&&l.body)return NX.Theychat.fallbackReply(w,v.who,l.body);
  if(who&&p.injury)return '谢谢你联系我。我目前还需要 '+p.injury+' 周左右处理伤病，等恢复后我希望能重新参与球队安排。';
  if(who&&p.club===c.id&&p.morale<55)return '我最近在队里的状态不太好。如果你愿意的话，我想谈谈接下来的出场和训练安排。';
  if(!who)return '收到你的来信。我会根据'+v.who.role+'的职责认真考虑，你可以继续告诉我具体想讨论的内容。';
  return trust>20?'谢谢你愿意和我直接沟通，我很重视这段关系。有什么具体安排我们可以继续聊。':strong?'我看过你的邮件了。有关于我的职业安排，我更希望听到具体的计划。':'谢谢你的来信。我愿意继续交流，你可以把具体想法告诉我。';
 }
 if(v.profile.blockedWeeks)return '我现在不希望继续联系，请尊重我的决定。';
 if(l.kind==='recruit'||l.kind==='renew')return v.score<28?'这份待遇与我的预期差距太大，我不打算继续这次谈判。':strong?'目前的条件并不符合我的职业规划。我不会因此改变决定。':'感谢邀请，但我暂时不考虑这份合同。';
 return '我目前无法接受这项安排，请理解。';
}
function inspectReply(w,l,v,model,opts={}){
 const raw=String(model?.response||'').trim();
 let structured;try{structured=JSON.parse(raw);}catch{}
 const parsed=raw.match(/^(ACCEPT|COUNTER|REFUSE|RESPOND|QUESTION|DEFER)[：:\s]+([\s\S]{4,350})$/i);
 const candidate=typeof structured?.action==='string'?structured.action.toLowerCase():parsed?.[1].toLowerCase()||(l.kind==='message'&&raw&&!raw.startsWith('{')?'respond':null);
 const original=typeof structured?.message==='string'?structured.message:parsed?.[2]||(l.kind==='message'?raw:'');const message=NX.Theychat.cleanDialogue(original,350)||'';
 const previous=st(w).letters.filter(x=>x.to===l.to&&x.id!==l.id&&x.response).slice(0,5).map(x=>x.response);
 const invalidCounter=candidate==='counter'&&structured?.terms&&Number.isFinite(structured.terms.wage)&&structured.terms.wage<l.wage;
 const earlyReturn=v.who.kind==='player'&&(v.who.entity.injury||0)>1&&/(?:本周|这周|下周|明天).{0,12}(?:复出|重返赛场|正式比赛)/u.test(message)&&!/(?:不能|不会|无法|不可能|尚不能).{0,8}(?:复出|重返赛场|正式比赛)/u.test(message);
 const invalidPlaytime=v.who.kind==='player'&&!NX.Theychat.groundedPlaytime(w,v.who.entity,message);
 const generated=!!(!invalidCounter&&!earlyReturn&&!invalidPlaytime&&v.allowed.includes(candidate)&&(!opts.final||candidate!=='defer')&&message.length>=4&&message.length<=350&&/[\p{Script=Han}]/u.test(message)&&!/(已经|已为你).{0,5}(签约|完成交易|入队)/.test(message)&&!NX.Theychat.repeatsReply([l.body,...previous],message));
 return {generated,candidate,message,structured};
}
function reply(w,id,model,opts={}){
 const l=st(w).letters.find(x=>x.id===id);if(!l||!(l.status==='pending'||opts.final&&l.status==='defer'))return null;
 const v=evaluate(w,l.to,l);if(!v.ok){l.status=isContract(l.kind)?'refuse':'closed';l.response='对方的身份或当前情况已经变化，无法继续此项安排。';delete l.due;return deliver(w,l);}
 let {generated,candidate,message,structured}=inspectReply(w,l,v,model,opts);
 let decision=generated?candidate:v.preferred;
 if(opts.final&&decision==='defer')decision=v.allowed.includes('question')?'question':'refuse';
 delete l.counterTerms;delete l.counterWage;
 if(decision==='counter'){
  l.counterTerms=modelTerms(w,l,v,generated?structured?.terms:null);
  if(isContract(l.kind)&&!changes(l).length){delete l.counterTerms;decision=v.allowed.includes('accept')&&v.score>=65?'accept':'refuse';generated=false;}
  else l.counterWage=l.counterTerms.wage;
 }
 l.status=decision;l.score=v.score;l.engine=generated?model.engine:'游戏内人物决策';l.allowed=v.allowed;l.factors=v.factors;
 l.response=generated?message:fallback(w,l,v,decision);
 if(decision==='counter'&&generated)l.response+='\n实际协商条件：'+describe(l.counterTerms)+'。';
 if(decision==='counter'&&isContract(l.kind))l.response+='\n修改条款：'+changes(l).map(x=>x.label+' '+x.before+' → '+x.after).join('；')+'。';
 if(decision==='defer'){l.due=stamp(w)+1;}else delete l.due;
 const memory=(st(w).memory||={})[l.to]||={rapport:0,accepts:0,counters:0,refusals:0,last:null};
 if(decision==='accept')memory.accepts=(memory.accepts||0)+1;else if(decision==='counter')memory.counters=(memory.counters||0)+1;else if(decision==='refuse')memory.refusals=(memory.refusals||0)+1;
 const today=w.year+':'+w.week;if(memory.last!==today){const delta=decision==='accept'||decision==='respond'?2:decision==='refuse'?(v.score<30?-5:-2):0;memory.rapport=clamp((memory.rapport||0)+delta,-18,18);memory.last=today;}
 return deliver(w,l);
}
function deliver(w,l){
 l.replyCount=(l.replyCount||0)+1;l.repliedYear=w.year;l.repliedWeek=w.week;
 w.inbox.unshift({id:'person-mail:'+l.id+(l.replyCount>1?':'+l.replyCount:''),type:'info',title:l.name+' · '+labels[l.status],body:l.response,y:w.year,wk:w.week,read:false,done:false,personMail:l.id,personContact:l.to});
 return l;
}
function recoverContracts(w){
 // Old pending/deferred/question contracts must not remain in limbo.
 for(const l of w.personMail?.letters||[]){if(!isContract(l.kind)||!['pending','defer','question'].includes(l.status))continue;l.status='pending';delete l.modelNotice;reply(w,l.id,null,{final:true});}
}
function tick(w){for(const l of w.personMail?.letters||[]){if(l.status==='pending'||l.status==='defer'){if((l.due??(l.year*100+l.week+1))<=stamp(w))reply(w,l.id,null,{final:l.status==='defer'});}}}
function confirm(w,id){
 const l=st(w).letters.find(x=>x.id===id);if(!l||l.status!=='accept'||l.confirmed)return {ok:false,why:'没有可确认的同意邮件'};
 const v=evaluate(w,l.to,l);if(!v.ok||!v.allowed.includes('accept'))return {ok:false,why:'情况已经变化，请重新联系'};
 const p=v.who.entity,c=w.clubs[w.userClub];let r;
 if(l.kind==='national'){const {r:rng,save}=NX.World.rngOf(w);r=NX.Nation.callUp(w,p.id,rng,{approved:true});save();}
 else if(l.kind==='task')r=NX.StaffWork.assign(w,p.id,l.task);
 else if(l.kind==='recruit'&&v.who.kind==='staff'){if(l.wage>NX.Market.wageRoom(w,c))return {ok:false,why:'工资超预算'};r=NX.Market.hireStaff(w,c,p,l.wage,l.years);}
 else if(l.kind==='meeting'){(st(w).meetings||=[]).push({id:l.id,to:l.to,year:w.year,week:w.week});r={ok:true};}
 else if(l.kind==='renew'&&v.who.kind==='player'){if(l.wage>NX.Market.wageRoom(w,c))return {ok:false,why:'工资超预算'};r=NX.Market.renew(w,c,p,{wage:l.wage,years:l.years,playtime:l.playtime||'rotation'});if(!r.ok)r.why=r.reasons?.join('；')||'续约条件不足';}
 else if(l.kind==='renew'&&v.who.kind==='staff'){if(l.wage<NX.Market.staffAsk(w,p,c)*.95||l.wage>NX.Market.wageRoom(w,c))return {ok:false,why:'合同待遇或预算不满足'};p.wage=l.wage;p.contractEnd=w.year+l.years;r={ok:true};}
 else return {ok:false,why:'球员合同请进入正式转会或续约界面确认'};
 if(r.ok)l.confirmed=true;return r;
}
NX.PersonMail={st,contact,evaluate,send,reply,confirm,labels,thread,tick,describe,roles,inspectReply,isContract,changes,recoverContracts};
})(globalThis.NX=globalThis.NX||{});
