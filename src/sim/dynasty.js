(function(NX){'use strict';
// Additive, JSON-safe state: coach identity persists through transfers; no real-world personal claims.
const {clamp}=NX.U, clock=w=>NX.Deals.stamp(w);
const state=w=>w.dynasty||={coaches:{},needs:{},lastNeed:{},room:{},lastWeek:null};
const active=(w,c)=> (c?.squad||[]).map(id=>w.players[id]).filter(p=>p&&p.club===c.id&&!p.retired);
const head=(w,c)=>w.staff[c?.staff?.head];
const styles={possession:'控球哲学',press:'高位压迫',counter:'快速反击',defensive:'防守组织',balanced:'务实均衡'};
function style(t={}){return t.counter?'counter':t.press>=4?'press':t.line<=2?'defensive':t.passing==='short'?'possession':'balanced';}
function record(w,c,create=false){
 const s=head(w,c);if(!s||s.retired)return null;
 const all=create?state(w).coaches:w.dynasty?.coaches;
 if(!all)return null;
 return all[s.id]||(create?(all[s.id]={id:s.id,matches:0,wins:0,draws:0,losses:0,goals:0,against:0,styles:{},clubs:{},rivals:{},pupils:{},recent:[]}):null);
}
function philosophy(r,t){if(!r||r.matches<5)return style(t);const counts=r.identityCounts||{};return Object.keys(counts).sort((a,b)=>counts[b]-counts[a]||a.localeCompare(b))[0]||style(t);}
// Learn goal conversion relative to chance quality, not raw goals per
// technique. Shrink low counts and only try legal shot types in play.
const finishes=['normal','finesse','chip','knuckle','power','placed'];
function finishTable(r){
 const result={};
 for(const zone of ['near','far']){
  const rows=r?.finishes?.[zone];
  if(!rows || Object.values(rows).reduce((s,x)=>s+x.n,0)<6)continue;
  const table=result[zone]={};
  for(const k of finishes){
   const e=rows[k];
   // If the keeper has been saving repeated efforts, experiment with
   // different flight paths. Successful results replace this small prior.
   const saved=rows.normal?.saved||0;
   const variety=k==='finesse' || (zone==='far' && k==='knuckle');
   const prior=variety ? .035*saved/(saved+3) : 0;
   table[k]=clamp(((e?.residual||0)+24*prior)/((e?.n||0)+24),-.055,.055);
  }
 }
 return result;
}
function studyFinishing(r,T){
 for(const zone of ['near','far']){
  if(!T.finishes?.[zone])continue;
  const dest=(r.finishes ||= {})[zone] ||= {};
  for(const k of finishes){
   const sample=T.finishes[zone][k];
   if(!sample && !dest[k])continue;
   const e=dest[k] ||= {n:0,residual:0};
   e.saved=.98*(e.saved||0)+(sample?.saved||0);
   e.n=.98*e.n+(sample?.n||0);
   e.residual=.98*e.residual+(sample?.residual||0);
  }
 }
}
// Store only aggregates. One row per opponent profile plus a small shared
// sample lets a coach generalise without memorising individual fixtures.
function lessonFor(r,context){
 const all=r?.lessons?.all, local=r?.lessons?.[context];
 if(!all || context==='unknown')return null;
 const count=k=>(local?.[k]||0)+.28*Math.max(0,(all[k]||0)-(local?.[k]||0));
 const games=count('games');
 if(games<2)return null;
 const confidence=games/(games+5);
 const shots=count('shots'),inside=count('inside'),outside=shots-inside;
 const central=count('central'),other=count('threat')-central;
 // Estimate the opportunity cost of settling for a poor shot and the
 // exposure to central runs. Zero evidence must give zero advice.
 const finish=clamp((count('insideXg')/(inside+3)-
   (count('xg')-count('insideXg'))/(outside+3))*9,0,1)*confidence;
 const screen=clamp((central-.5*other)/(count('threat')+1)*1.55,0,1)*confidence;
 const penetration=clamp((count('possessions')-5*shots)/(count('possessions')+10)*2,0,1)*confidence;
 const turnovers=clamp(count('lost')/(count('passes')+10)*3.5,0,1)*confidence;
 return {finishing:finishTable(r),finish,screen,penetration,turnovers,confidence,
  counterRate:count('counter')/games,pressure:count('pressure')/games,advanced:count('advanced')/games,
  lateRisk:clamp((count('lateAgainst')-count('lateFor'))/(games+3),-1,1)};
}
function study(r,p,T,O){
 studyFinishing(r,T);
 const log=r.lessons ||= {};
 const start=O.openingPlan||O.tactics||{};
 const stats=T.stats||{},own=T.shotMap||{},against=O.shotMap||{};
 const half=T.halfTime;
 const data={games:1,counter:+!!start.counter,pressure:+(start.press>=4),advanced:+(start.line>=4),
  lateAgainst:half?Math.max(0,O.stats.xg-half.against):0,
  lateFor:half?Math.max(0,stats.xg-half.created):0,
  shots:own.shots||0,inside:own.inside||0,xg:own.xg||0,insideXg:own.insideXg||0,
  central:against.central||0,threat:against.xg||0,
  possessions:stats.possTurns||0,passes:stats.passes||0,lost:Math.max(0,(stats.passes||0)-(stats.passOk||0))};
 for(const key of ['all',p.context]){
  const row=log[key] ||= {};
  const decay=key==='all' ? .988 : .966;
  for(const stat in data)row[stat]=(row[stat]||0)*decay+data[stat];
 }
}
// Keep club identity separate from one-off plans and late score protection.
function prepare(w,c,opp,spec,tactics){
 const r=record(w,c),base=spec.tactics,seen=(opp.matchScouting||[]).filter(h=>h.opening).slice(-8);
 const ready=seen.length>=3;
 const mean=fn=>seen.reduce((n,h)=>n+fn(h),0)/Math.max(1,seen.length);
 const high=ready&&mean(h=>h.opening.press)>=3.8;
 const line=mean(h=>h.opening.line),narrow=mean(h=>h.opening.defWidth)<3;
 const context=!ready?'unknown':line>=3.65?'advanced':high?'pressure':line<2.65?'block':'middle';
 const lesson=lessonFor(r,context);
 const identity=style(base),fit=spec.players.reduce((n,p)=>n+(p.fitness??100),0)/spec.players.length;
 const scores={home:.54,break:0,squeeze:0,width:0,control:0};
 if(ready){
  if(high||line>=3.65)scores.break+=.69;
  if(narrow||line<2.65)scores.width+=.55;
  if(mean(h=>h.opening.passing==='short'?1:0)>.4 || mean(h=>h.conceded)>=1.55)scores.squeeze+=.54;
  if(!high&&line>=2.65)scores.control+=.39;
  if(identity==='possession')scores.control+=.33;
  if(identity==='press')scores.squeeze+=.34;
  if(identity==='counter')scores.break+=.35;
  if(identity==='defensive')scores.home+=.22;
  if(fit<70)scores.squeeze-=.8;
  for(const k of Object.keys(scores)){
   const m=r?.plans?.[context]?.[k];
   if(m)scores[k]+=.95*m.sum/(4+m.weight);
   // Try a close alternative after repeated disappointing starts.
   if(m && m.weight>=3 && m.sum<0)scores[k]-=Math.min(.14,-m.sum*.035);
  }
 }
 const plan=Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0];
 // Retain team-specific choices instead of promoting a previous emergency tactic.
 const t={...tactics,counter:!!base.counter,press:base.press,tempo:base.tempo,passing:ready?base.passing:tactics.passing};
 if(ready){
  if(plan==='break')Object.assign(t,{counter:true,passing:'long',tempo:5,press:Math.min(3,base.press),style:'counter'});
  if(plan==='squeeze')Object.assign(t,{counter:false,press:5,tempo:5,style:'fullpress'});
  if(plan==='control')Object.assign(t,{counter:false,passing:'short',press:4,tempo:3,style:'tiki'});
  if(plan==='width')Object.assign(t,{width:5,tempo:5,counter:false,style:'wings'});
  if(plan==='home' && high)t.passing='long';
  // Force short builders outside and pin a deep block after losing possession.
  if(fit>=68 && !t.counter && plan!=='control')t.press=context==='block'||mean(h=>h.opening.passing==='short'?1:0)>.35 ? 5 : Math.max(t.press,4);
  if(plan==='width' && identity==='counter' && fit>=68)t.passing='mixed';
  if(fit>=72 && t.passing!=='short' && plan==='home')t.tempo=5;
 }
 if(fit<60){t.press=Math.min(3,t.press);t.tempo=Math.min(4,t.tempo);}
 if(lesson){
  if(lesson.pressure>.62 && lesson.confidence>.42 && plan!=='control')t.passing='long';
  if(lesson.advanced>.58 && lesson.confidence>.42 && plan!=='width' && plan!=='control' && fit>=65){
   t.counter=true;t.press=Math.min(3,t.press);t.tempo=5;
  }
 }
 return {tactics:t,scout:{context,plan,identity,samples:seen.length,lesson}};
}
function remember(r,T,O,expected){
 const p=T.scout;
 if(!p || !['advanced','pressure','block','middle'].includes(p.context) ||
   !['home','break','squeeze','width','control'].includes(p.plan))return;
 study(r,p,T,O);
 const book=r.plans ||= {};
 const row=book[p.context] ||= {};
 // Age by encounters with this profile, not by unrelated fixtures.
 for(const entry of Object.values(row)){
  entry.sum*=.965;entry.weight*=.965;
 }
 const m=row[p.plan] ||= {sum:0,weight:0};
 const opening=T.openingReview;
 const gd=T.score-O.score,quality=(T.stats?.xg??T.score)-(O.stats?.xg??O.score);
 // Credit the first half hour, before score protection and late changes.
 // Older replays without an interval snapshot use a bounded fallback.
 const value=opening?2.4*(opening.created-opening.against)+.42*opening.margin-expected:
   .25*gd+.75*quality-expected;
 const weight=opening?.uneven ? .2 : 1;
 m.sum+=weight*clamp(value,-1.5,1.5);m.weight+=weight;
}

function report(w,c,opp){
 const coach=head(w,c),r=record(w,c),history=(opp?.matchScouting||[]).slice(-6),base={...c.tactics},notes=[];
 const mean=k=>history.reduce((n,m)=>n+(m.tendency?.[k]||0),0);
 const press=history.length?history.reduce((n,m)=>n+(m.press||3),0)/history.length:0;
 const own=philosophy(r,base);
 const t={...base};
 if(own==='possession'){t.passing='short';t.tempo=3;}
 if(own==='press'){t.press=Math.max(4,t.press||3);t.line=Math.max(3,t.line||3);}
 if(own==='counter'){t.counter=true;t.passing='long';}
 if(own==='defensive'){t.line=Math.min(3,t.line||3);t.defWidth=Math.max(4,t.defWidth||3);}
 if(history.length>=2){
  if(press>=3.7){t.passing='long';t.counter=true;t.press=Math.min(3,t.press||3);notes.push('对手频繁高位逼抢，建议长传反击。');}
  if(mean('through')>Math.max(8,mean('long')*1.25)){t.line=Math.min(3,t.line||3);notes.push('对手偏爱直塞，减少身后空间。');}
  const l=mean('left'),r=mean('right');if(l+r>=10&&Math.max(l,r)>(l+r)*.62){t.coverFlank=l>r?'right':'left';t.defWidth=Math.max(4,t.defWidth||3);notes.push('对手进攻集中在'+(l>r?'左':'右')+'翼，增加边路保护。');}
 }
 if(!notes.length)notes.push(history.length<2?'比赛样本不足，依据教练自身打法备战。':'未发现明显单一进攻倾向，维持自身体系。');
 return {coach:coach?.name||'代理教练',rating:coach?.rating||50,philosophy:own,label:styles[own],sample:history.length,notes,tactics:t,rival:opp&&r?.rivals[opp.id]||null};
}
function apply(w,c,opp){if(c?.id!==w.userClub||!opp)return false;c.tactics={...c.tactics,...report(w,c,opp).tactics};return true;}
function kickoffStrength(w,T){
 const rated=(T.startingPlayers||[]).map(id=>w.players[id]?.ovr).filter(Number.isFinite);
 return rated.length?NX.U.avg(rated):null;
}
function recordMatch(w,f,S){
 if(w.mode==='national')return;
 [f.home,f.away].forEach((id,i)=>{
  const c=w.clubs[id],opp=w.clubs[i?f.home:f.away],r=record(w,c,true);if(!r||!opp)return;
  const key=w.year+':'+f.key;if(r.recent.some(x=>x.key===key))return;
  const T=S.teams[i],O=S.teams[1-i],t=T.openingPlan||T.tactics||c.tactics,st=T.scout?.identity||style(t),win=T.score>O.score,draw=T.score===O.score;
  const identities=r.identityCounts ||= {}; identities[st]=(identities[st]||0)+1;
  const a=kickoffStrength(w,T),b=kickoffStrength(w,O);
  const expected=a==null||b==null?0:clamp((a-b)*.055+(f.final||f.neutral ? 0 : i ? -.12 : .12),-.85,.85);
  if(!S.forced && S.forfeit==null)remember(r,T,O,expected);
  r.matches++;r.wins+=+win;r.draws+=+draw;r.losses+=+(!win&&!draw);r.goals+=T.score;r.against+=O.score;r.styles[st]=(r.styles[st]||0)+1;
  const term=r.clubs[id]||={first:w.year,last:w.year,matches:0,wins:0};term.last=w.year;term.matches++;term.wins+=+win;
  const rival=r.rivals[opp.id]||={matches:0,wins:0,draws:0,losses:0};rival.matches++;rival.wins+=+win;rival.draws+=+draw;rival.losses+=+(!win&&!draw);
  // Only the background engine supplies six completed quarter-hours.
  // Keep two compact half-by-half profiles for repeat opponents.
  if(!S.forced && S.forfeit==null && S._quick && T.scout && O.phases){
   const history=rival.phases ||= [{},{}];
   for(const [h,sample] of O.phases.entries()){
    const row=history[h];
    for(const k of ['games','press','high','long','counter','short']){
     row[k]=.8*(row[k]||0)+sample[k];
    }
   }
  }
  r.recent.push({key,year:w.year,week:w.week,club:id,opp:opp.id,gf:T.score,ga:O.score,style:st});if(r.recent.length>24)r.recent.shift();
  for(const pid of T.startingPlayers||[]){const p=w.players[pid];if(!p||p.retired||p.club!==id||p.age>24&&!r.pupils[pid])continue;
   const pupil=r.pupils[pid]||={first:w.year,matches:0,trust:0};pupil.matches++;pupil.trust=clamp(pupil.trust+(win?2:1),0,100);}
  const ids=Object.keys(r.pupils);if(ids.length>64)ids.sort((a,b)=>r.pupils[b].matches-r.pupils[a].matches).slice(64).forEach(x=>delete r.pupils[x]);
 });
}
const needs={
 laundry:['家里的洗衣机坏了，训练服都没法洗。','最近衣服堆成山了，真想换台洗衣设备。'],
 kitchen:['家里洗碗机坏了，训练完还得洗一堆碗。','厨房电器该换了，做饭太不方便。'],
 furniture:['搬家以后客厅还空着，连个坐的地方都没有。','家里的家具太旧了，得添点新的。'],
 sleep:['最近睡得不踏实，想改善一下卧室。','床垫和枕头都不舒服，恢复质量太差了。'],
 cleaning:['家里灰尘太多了，真希望有个好用的清洁设备。','刚搬完家，到处都需要收拾。'],
 hygiene:['我觉得自己好臭，真服了，洗护用品都用完了。','训练完总觉得不清爽，得换点洗护用品。'],
 recovery:['训练完肌肉紧绷，想要点日常恢复用品。','我想添一些拉伸和放松设备。'],
 technology:['我的耳机坏了，回家都没法放松。','最近电子设备不太好用，想换新的。'],
 dining:['新家连一套像样的餐具都没有。','想自己做饭，厨房器具还不齐。'],
 storage:['这次搬家收纳太乱了，真需要整理一下。','出门比赛的行李箱坏了，最近得买新的。']
};
const needKinds={laundry:['滚筒洗衣机','波轮洗衣机','洗烘一体机'],kitchen:['洗碗机'],furniture:['沙发','休闲椅'],sleep:['床垫','枕头'],cleaning:['吸尘器','扫地机器人'],hygiene:['沐浴露','除臭护体喷雾','洗发水'],recovery:['泡沫轴','筋膜按摩仪','按摩球'],technology:['蓝牙耳机'],dining:['餐具套装','不粘锅'],storage:['行李箱','收纳箱']};
const specificNeeds=[["laundry",["便携迷你洗衣机"],"我出门参加客场比赛时总找不到地方洗训练服，想买便携洗衣机。"],["laundry",["去渍笔","衣领净"],"训练服领口有些怎么也洗不掉的污渍。"],["kitchen",["电磁炉","燃气灶"],"家里的炉子坏了，最近只能去外面吃饭。"],["kitchen",["制冰机"],"夏天太热，家里冰块总是不够。"],["furniture",["客厅地毯"],"客厅的地板空荡荡的，我想买块地毯。"],["furniture",["餐边柜","展示柜"],"搬家后我的收藏品没地方放，需要一个展示柜。"],["sleep",["眼罩","遮光窗帘"],"家里早晨太亮了，想找点遮光的东西。"],["sleep",["颈枕","记忆棉靠垫"],"长途出行后脖子总觉得不舒服，想换个靠枕。"],["cleaning",["地毯清洗机"],"客厅地毯太脏了，普通吸尘器完全不管用。"],["cleaning",["玻璃刮水器","窗户清洁机"],"窗户太久没擦了，清洁起来很费劲。"],["hygiene",["牙膏","电动牙刷"],"出门忘带牙刷和牙膏了。"],["hygiene",["护手霜"],"最近天冷，手干得厉害。"],["recovery",["平衡板","训练踏板"],"教练建议我多做平衡训练，我想在家也练一练。"],["recovery",["拉伸斜板","便携拉伸带"],"我需要一点能在家做拉伸的器材。"],["technology",["桌面麦克风"],"我想和队友语音聊天，旧麦克风坏了。"],["technology",["移动硬盘","固态硬盘"],"比赛录像太多，电脑储存空间完全不够用了。"],["dining",["饭盒","保鲜盒"],"我想自己准备训练午餐，需要可以带走的饭盒。"],["dining",["烤盘","电烤箱"],"最近想学做烤制料理，厨房还缺烤盘。"],["storage",["钥匙挂钩"],"刚搬到新家就老是找不到钥匙。"],["storage",["真空压缩袋","收纳袋"],"换季的衣服太多，我的衣柜塞不下了。"]];
function current(w,pid){const n=w.dynasty?.needs[pid];return n&&n.club===w.userClub&&w.players[pid]?.club===w.userClub&&!w.players[pid].retired&&!n.fulfilled&&clock(w)<=n.until?n:null;}
function productMatch(w,pid,p){const n=current(w,pid);if(!n)return null;
 const category=p.need||({'洗护':'hygiene','香水':'hygiene'}[p.cat])||({kerastase:'hygiene',massage:'recovery',airpods:'technology',kitchen:'dining'}[p.id]);
 // Exact need gets priority; a broad category match alone is not an exact gift.
 const exact=p.kind&&n.kinds.includes(p.kind)||n.type==='hygiene'&&p.id==='kerastase'||n.type==='technology'&&p.id==='airpods'||n.type==='recovery'&&p.id==='massage';
 return exact?{n,level:2}:category===n.type?{n,level:1}:null;
}
function consumeNeed(w,pid,p,match){if(!match||match.level!==2)return;const n=current(w,pid);if(!n||n!==match.n)return;n.fulfilled=true;n.fulfilledAt=clock(w);n.item=p.id;state(w).lastNeed[pid]=clock(w);}
function dialogue(w){const c=w.clubs[w.userClub];return active(w,c).map(p=>({p,n:current(w,p.id)})).filter(x=>x.n);}
function politics(w,c){
 const ps=active(w,c),r=record(w,c),captain=c.lineup?.captain;
 const trust=p=>NX.World2.edge(w,'ME',p.id)?.v||0;
 const support=p=>ps.filter(q=>q.id!==p.id&&(NX.World2.edge(w,p.id,q.id)?.v||0)>=40).length;
 const candidates=ps.filter(p=>c.lineup?.slots.includes(p.id)).map(p=>({id:p.id,name:p.name,trust:trust(p),support:support(p),score:Math.round(clamp((p.leadership||50)*.65+(p.loyalty||50)*.15+support(p)*4+trust(p)*.15,0,100))})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 const factions={coach:[],opposition:[],neutral:[]};
 for(const p of ps){const disciple=r?.pupils[p.id]?.trust||0,v=trust(p),pressure=w.social?.people?.['player:'+p.id]?.pressure||0;const group=v<=-12||pressure>=35?'opposition':v>=25||disciple>=30&&v>=0?'coach':'neutral';factions[group].push(p.id);}
 return {captain,candidates,factions,disciples:ps.filter(p=>(r?.pupils[p.id]?.trust||0)>=30).map(p=>({id:p.id,name:p.name,...r.pupils[p.id]})),contested:!!candidates[0]&&candidates[0].id!==captain&&candidates[0].score>(candidates.find(x=>x.id===captain)?.score||0)+12};
}
function appoint(w,pid){const c=w.clubs[w.userClub],S=state(w);if(!c||S.room.lastVote===clock(w)||!politics(w,c).candidates.some(p=>p.id===pid))return {ok:false,why:'请选择本周尚未任命的首发球员'};const old=c.lineup.captain;if(old===pid)return {ok:false,why:'已经是队长'};c.lineup.captain=pid;S.room.lastVote=clock(w);NX.Dressing.trust(w,'player:'+pid,4,'队长任命');if(active(w,c).some(p=>p.id===old))NX.Dressing.trust(w,'player:'+old,-2,'队长调整');return {ok:true};}
function weekly(w){
 if(w.mode==='national'||!w.clubs[w.userClub])return;
 const S=state(w),now=clock(w);if(S.lastWeek===now)return;S.lastWeek=now;
 const c=w.clubs[w.userClub],ps=active(w,c);
 for(const [id,n] of Object.entries(S.needs))if(!ps.some(p=>p.id===id)||now>n.until){delete S.needs[id];}
 for(const [id,at] of Object.entries(S.lastNeed))if(now-at>12&&!S.needs[id])delete S.lastNeed[id];
 const open=ps.filter(p=>current(w,p.id)).length;
 const pool=ps.filter(p=>!current(w,p.id)&&!(S.needs[p.id]?.fulfilled&&now<=S.needs[p.id].until)&&now-(S.lastNeed[p.id]??-999)>8).sort((a,b)=>NX.hashStr(w.seed+now+a.id)-NX.hashStr(w.seed+now+b.id));
 for(const p of pool.slice(0,Math.min(2,Math.max(0,5-open)))){const keys=Object.keys(needs),type=keys[NX.hashStr(p.id+now)%keys.length];const exact=NX.hashStr(p.id+':need:'+now)%3===0?specificNeeds[NX.hashStr(p.id+':specific:'+now)%specificNeeds.length]:null;S.needs[p.id]={club:c.id,type:exact?exact[0]:type,kinds:exact?exact[1].slice():needKinds[type].slice(),text:exact?exact[2]:needs[type][NX.hashStr(p.id+type)%2],at:now,until:now+4,fulfilled:false};S.lastNeed[p.id]=now;}
 const P=politics(w,c);if(P.contested&&!S.room.lastSnapshot?.contested&&w.inbox){const contender=P.candidates[0];w.inbox.unshift({id:'dynasty-captain:'+now,type:'info',title:'队长权威受到挑战',body:contender.name+' 获得更高队内支持。可在更衣室处理队长任命。',y:w.year,wk:w.week});}for(const id of P.factions.opposition){const p=w.players[id];if(P.contested)p.morale=clamp((p.morale??70)-.5,5,100);}
 S.room.lastSnapshot={year:w.year,week:w.week,contested:P.contested,captain:P.captain,groups:Object.fromEntries(Object.entries(P.factions).map(([k,v])=>[k,v.length]))};
}
function strength(w,c){const ps=active(w,c).filter(p=>!p.injury&&!p.ban).sort((a,b)=>b.ovr-a.ovr).slice(0,11);return ps.length?NX.U.avg(ps.map(p=>p.ovr+(p.fitness??80)*.04))+(head(w,c)?.rating||50)*.04+(c.formIdx||0)*2:45;}
function probabilities(w,f){const h=w.clubs[f.home],a=w.clubs[f.away];if(!h||!a)return null;const d=strength(w,h)-strength(w,a)+(f.final?0:2);const draw=clamp(.29-Math.abs(d)*.005,.09,.29),home=(1-draw)/(1+Math.exp(-d/12));const H=Math.round(home*100),D=Math.round(draw*100);return {home:H,draw:D,away:100-H-D};}
NX.Dynasty={prepare,state,record,report,apply,recordMatch,philosophy,styles,current,productMatch,consumeNeed,dialogue,politics,appoint,weekly,probabilities};
})(globalThis.NX=globalThis.NX||{});


