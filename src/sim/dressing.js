(function(NX){'use strict';
const {clamp}=NX.U, clone=x=>JSON.parse(JSON.stringify(x)),stamp=w=>w.year*100+w.week,club=w=>w.clubs[w.userClub];
const state=w=>w.dressing||={room:{groups:[],cohesion:70,board:[]},scouting:{},press:{seq:0,history:[],active:null},obey:{seq:0,owned:[],orders:[],worn:{},gifts:[],lastComment:-1}};
const profile=(w,id)=>{const p=id.startsWith('player:')?w.players[id.slice(7)]:w.staff[id.slice(6)];return p?NX.Social.contactProfile(w,{id,name:p.name,club:p.club,group:id.startsWith('player:')?'player':'staff',role:p.pos||p.role}):null;};
function trust(w,id,delta,reason){
 const p=id.startsWith('player:')?w.players[id.slice(7)]:w.staff[id.slice(6)];if(!p||p.club!==w.userClub||p.retired)return false;
 const v=profile(w,id);const S=w.social||={people:{},diplomacy:{},room:null},e=S.people[id]||={trust:0,pressure:0,blockedUntil:0,last:-1,repeated:0,staff:[]};
 e.trust=clamp((v?.trust||0)+delta,-100,100);e.pressure=clamp((e.pressure||0)-delta,0,100);
 if(id.startsWith('player:')){NX.World2.setEdge(w,'ME',p.id,'coach',e.trust,reason);p.morale=clamp((p.morale??70)+delta*.4,0,100);}else p.satisfaction=clamp((p.satisfaction??75)+delta*.5,0,100);
 return true;
}
function room(w){
 const c=club(w),players=c.squad.map(id=>w.players[id]).filter(p=>p&&!p.retired),by=(p)=>p.age<=22?'young':p.age>=31||p.ovr>=88?'leaders':'core';
 const groups=['leaders','core','young'].map(key=>{const members=players.filter(p=>by(p)===key).sort((a,b)=>(b.leadership||0)-(a.leadership||0)||b.ovr-a.ovr);return {key,label:{leaders:'资深核心',core:'一线主力',young:'年轻球员'}[key],leader:members[0]?.id||null,members:members.map(p=>p.id),trust:Math.round(NX.U.avg(members.map(p=>NX.World2.edge(w,'ME',p.id)?.v||0))||0),morale:Math.round(NX.U.avg(members.map(p=>p.morale??70))||0),influence:Math.round(NX.U.avg(members.map(p=>p.leadership||40))||0)};}).filter(g=>g.members.length);
 const board=Object.entries(c.staff||{}).map(([role,id])=>{const s=w.staff[id];if(!s||s.retired)return null;const p=profile(w,'staff:'+id);const agenda=['director','scout','fieldScout','youthHead','youthCoach'].includes(role)?'talent':['finance','legal','chair','ceo'].includes(role)?'cost':['commercial','pr'].includes(role)?'brand':'performance';return {id,role,agenda,contentment:s.satisfaction??75,trust:p?.trust||0,ambition:p?.ambition||50};}).filter(Boolean);
 const factions=w.social?.room?.factions||[],cohesion=clamp(Math.round((NX.U.avg(players.map(p=>p.morale??70))||70)*.75+18+(NX.U.avg(groups.map(g=>g.trust))||0)*.12-factions.length*4-(w.social?.room?.contested?8:0)),20,100);
 const disputes=board.filter(s=>s.contentment<55||s.trust<-25),conflicts=[];
 const payroll=players.reduce((n,p)=>n+(p.wage||0),0),latest=w.season.results.findLast(x=>x.h===c.id||x.a===c.id);
 const loss=latest&&(latest.h===c.id?latest.hs<latest.as:latest.as<latest.hs);
 function conflict(a,b,issue){const left=board.find(x=>x.role===a),right=board.find(x=>x.role===b);if(left&&right)conflicts.push({a:left.id,b:right.id,issue});}
 if(c.money<payroll*8)conflict('finance','director','财务总监希望控制工资，体育总监希望保留引援预算');
 if(loss&&board.some(x=>x.contentment<65))conflict('head','pr','教练组希望增加备战时间，公关部门希望先处理媒体压力');
 return {groups,board,cohesion,disputes,factions,conflicts};
}
function mediate(w,key){const S=state(w),r=room(w),g=r.groups.find(x=>x.key===key);if(!g)return {ok:false,why:'派系不存在'};if(S.lastMeeting===stamp(w))return {ok:false,why:'本周已经举行过沟通会议'};S.lastMeeting=stamp(w);for(const id of g.members)trust(w,'player:'+id,3,'更衣室会议');S.room=room(w);return {ok:true};}
function boardMeeting(w,id){const S=state(w),s=room(w).board.find(x=>x.id===id);if(!s)return {ok:false,why:'员工不存在'};if(S.lastBoard===stamp(w))return {ok:false,why:'本周已举行管理层协调'};S.lastBoard=stamp(w);trust(w,'staff:'+id,5,'管理层协调');S.room=room(w);return {ok:true};}
const traitKeys=[['loyalty','忠诚'],['ambition','野心'],['professionalism','职业素养'],['pressure','抗压'],['leadership','领导力']];
function report(w,p){const s=state(w).scouting[p.id],level=Math.max(p.club===w.userClub?2:0,s?.level||0);return traitKeys.map(([key,label])=>{const val=p[key]??50,radius=level>=3?0:level===2?7:level===1?15:30,offset=radius?((NX.hashStr(p.id+key+level)%7)-3)*Math.floor(radius/7):0;return {key,label,level,low:Math.max(0,val-radius+offset),high:Math.min(100,val+radius+offset)};});}
function scout(w,pid){const p=w.players[pid],st=state(w).scouting;if(!p||p.retired)return {ok:false,why:'球员不存在'};const s=st[pid]||={level:0};if(s.due)return {ok:false,why:'观察正在进行'};if(s.level>=3)return {ok:false,why:'报告已经完整'};const quality=NX.Club.sr(w,club(w),'scout');if(Object.values(st).filter(x=>x.due).length>=2+Math.floor(quality/25))return {ok:false,why:'球探观察任务已满'};s.due=stamp(w)+(quality>=45?1:2);return {ok:true};}
function traits(w,p,a,b){const r=report(w,p),fmt=k=>{const x=r.find(q=>q.key===k);return !x?'—':x.level>=3?String(x.low):x.low+'–'+x.high;};return fmt(a)+' / '+fmt(b);}
function facts(w){const c=club(w),r=room(w),last=w.season.results.slice().reverse().find(x=>x.h===c.id||x.a===c.id),out=[];
 if(last){const home=last.h===c.id,our=home?last.hs:last.as,their=home?last.as:last.hs,opp=w.clubs[home?last.a:last.h];out.push({type:'result',target:null,weight:our<their?90:45,text:'上一场对阵'+(opp?.name||'对手')+'，比分 '+our+'–'+their,question:'您如何评价上一场 '+our+'–'+their+' 的赛果？'});}
 for(const id of c.squad){const p=w.players[id];if(!p)continue;const e=w.social?.people?.['player:'+id];if((e?.pressure||0)>=35||p.morale<50)out.push({type:'player',target:'player:'+id,weight:90,text:p.name+' 在本存档的压力 '+(e?.pressure||0)+'、士气 '+Math.round(p.morale),question:'您的球员'+p.name+'目前明显不满，俱乐部打算如何处理？'});else if(p.injury>0)out.push({type:'injury',target:'player:'+id,weight:65,text:p.name+' 预计伤停 '+p.injury+' 周',question:p.name+'目前预计伤停'+p.injury+'周，球队如何应对？'});}
 if(r.factions.length)out.push({type:'room',target:null,weight:95,text:'游戏内有 '+r.factions.length+' 个冲突派系；凝聚力 '+r.cohesion,question:'更衣室内部出现分歧，您如何恢复球队团结？'});
 for(const s of r.disputes.slice(0,2)){const p=w.staff[s.id];out.push({type:'staff',target:'staff:'+s.id,weight:80,text:p.name+' 满意度 '+s.contentment,question:p.name+'对目前的工作安排不满，管理层会如何回应？'});}
 out.push({type:'plan',target:null,weight:20,text:'俱乐部声望 '+c.reputation+'，资金 '+NX.U.money(c.money),question:'球队下一阶段最重要的目标是什么？'});
 out.push({type:'training',target:null,weight:35,text:'训练设施 '+c.facilities.training+' 级，凝聚力 '+r.cohesion,question:'您对球队的训练与更衣室氛围有何计划？'});
 return out;
}
const modes=['manual','assist','auto'];
const choicesFor=f=>{
 const map={
 result:['赛果不理想时我们会互相支持，球员的努力不能只由比分定义。','我承担结果责任，教练组将复盘并调整比赛计划。','我不评价个人发挥，赛果会留到内部会议讨论。'],
 player:['我会听取当事球员的想法，避免公开指责，并尽快解决更衣室问题。','球员情绪是管理团队的责任，我会与教练组调整安排。','个别球员的情绪属于内部事务，我暂时不披露细节。'],
 injury:['我们会尊重康复安排，不催促球员提前复出。','我会与医疗和教练团队协调阵容，确保训练安排安全。','具体康复细节请以队医公布的信息为准。'],
 room:['我会分别听取各群体意见，再建立共同目标。','管理者应承担协调责任，我会调整沟通机制。','内部讨论暂不公布，球队会以比赛表现回应。'],
 staff:['我尊重员工的意见，会安排双方直接沟通。','管理层会明确各部门职责，并调整资源分配。','工作人员的内部评价暂不对外公开。'],
 plan:['球队的发展离不开每名球员，我们会给年轻人机会。','我会制定可检验的竞技目标和预算计划。','我们暂时不公布具体预算和赛季目标。'],
 training:['训练要听取球员反馈，也要重视康复和士气。','我会与教练组明确训练重点，评估训练效果。','具体战术会在训练场内部讨论。']
 };return (map[f.type]||map.plan).map((text,i)=>({stance:['support','accountability','deflect'][i],text}));
};
function beginPress(w,mode){const S=state(w).press;if(!modes.includes(mode))return {ok:false,why:'模式无效'};if(S.active&&!S.active.done)return {ok:true,session:S.active};if(S.last===stamp(w))return {ok:false,why:'本周发布会已经结束'};
 const level={casual:1,normal:2,hard:3,expert:4,legend:5}[NX.Diff?.get(w).matchAI]||2;
 const list=facts(w).sort((a,b)=>level>=3?b.weight-a.weight:a.weight-b.weight).slice(0,Math.min(3+Math.floor(level/2),5));
 const items=list.sort((a,b)=>a.weight-b.weight).map((f,i)=>({...f,question:level>=3&&i>0?'请正面回答：'+f.question:f.question,choices:choicesFor(f),difficulty:level}));
 S.active={id:++S.seq,mode,year:w.year,week:w.week,index:0,items,rounds:[],score:0,done:false};return {ok:true,session:S.active};}
function answer(w,id,text,stance,expected){const S=state(w).press,s=S.active;if(!s||s.id!==id||s.done||(expected!=null&&s.index!==expected))return {ok:false,why:'发布会已结束'};const f=s.items[s.index],body=String(text||'').trim().slice(0,800);if(!body)return {ok:false,why:'请填写回答'};const intent=NX.Social.classify(body,[]);let style=['support','accountability','deflect','attack'].includes(stance)?stance:intent==='insult'||intent==='demand'?'attack':intent==='support'||intent==='apology'?'support':/负责|责任|改进|调整|计划/.test(body)?'accountability':'deflect';
 const delta={support:4,accountability:3,deflect:-1,attack:-6}[style],pts=clamp(60+delta*5-(f.difficulty-1)*2,0,100);if(f.target)trust(w,f.target,delta,'新闻发布会');else{const g=room(w).groups[0];if(g?.leader)trust(w,'player:'+g.leader,Math.round(delta/2),'发布会');
 if(style==='accountability')club(w).fans=Math.round(club(w).fans*1.0003);}
 s.rounds.push({question:f.question,answer:body,stance:style,score:pts});s.score+=pts;s.index++;if(s.index>=s.items.length){s.done=true;s.average=Math.round(s.score/s.rounds.length);S.last=stamp(w);S.history.unshift(clone(s));S.history=S.history.slice(0,30);NX.News.add(w,'club','赛后新闻发布会',club(w).name+' 召开发布会，媒体评价 '+s.average+'/100。',{club:w.userClub});}state(w).room=room(w);return {ok:true,session:s};}
const catalog=[
 ['libre','YSL 自由之水 Libre EDP','香水',125,'https://www.yslbeautyus.com/dw/image/v2/AANG_PRD/on/demandware.static/-/Sites-ysl-master-catalog/default/dw3cedbd53/Images2019/Libre%20Eau%20De%20Parfum/90mL/3614272648425.jpg','https://www.yslbeautyus.com/fragrance/womens-fragrances/libre/libre-eau-de-parfum/109YSL.html'],
 ['kerastase','卡诗 Nutritive Bain Satin 洗发水','洗护',42,'https://www.kerastase.ca/dw/image/v2/AAFM_PRD/on/demandware.static/-/Sites-kerastase-master-catalog/default/dwf2a90e50/2023/Nutritive/nutritive-bain-satin/KER_NUTRITIVE_2023_BAIN%20SATIN_PACKSHOT_3474637154912_USA.jpg','https://www.kerastase.ca/en/collections/nutritive/nutritive-bain-satin.html'],
 ['instax','Fujifilm Instax Mini 12','电子',95,'https://altitude.ph/cdn/shop/products/2022Thubnails70-44_480bceed-a540-46ca-9b7e-fab6392ba875_800x.jpg?v=1680074541','https://altitude.ph/products/instax-mini-12'],
 ['airpods','AirPods Max','电子',549,'https://cdn.cs.1worldsync.com/2a/26/2a26081a-4839-46c5-abcb-6cf1cb1b545b.jpg','https://www.shi.ca/product/41742827/Apple-AirPods-Max-Headphones-with-mic'],
 ['coffee','Nespresso Vertuo Pop','生活',119,'https://www.nespresso.com/ci/fr/media/catalog/product/b/l/blue_1.jpg?canvas=500%3A500&dpr=1&fit=bounds&height=500&optimize=high&width=500','https://www.nespresso.com/ci/fr/vertuo-system'],
 ['sauvage','Dior Sauvage EDP','香水',120,'https://www.sephora.com/productimages/sku/s2038123-main-zoom.jpg','https://www.sephora.com/ca/en/product/sauvage-eau-de-parfum-P428500'],
 ['gshock','Casio G-Shock GA-100','配饰',110,'https://www.mes-bijoux.fr/183557-thickbox_default/g-shock-classic-ga-100-1a1er.jpg','https://www.mes-bijoux.fr/montres-g-shock/21338-g-shock-classic-ga-100-1a1er.html'],
 ['lindor','Lindt LINDOR 巧克力礼盒','食品',18,'https://storage.googleapis.com/images-mus-prd-7e2fdbe.mus.prd.v8.commerce.mi9cloud.com/product-images/zoom/1018276000_9','https://shop.supervalu.ie/product/lindt-lindor-milk-chocolate-truffles-carton-200-g-1018276000'],
 ['airforce','Nike Air Force 1 07','服饰',115,'https://cdn.media.amplience.net/i/sportinglife/25457839_0/Mens-Air-Force-1-07-Shoe?%24default%24=&fmt=auto','https://www.sportinglife.ca/en-CA/shoes/men/casual-sneakers/mens-air-force-1-07-shoe/25457839.html'],
 ...[['camera','数码相机','电子',680,'sp_camera'],['laptop','轻薄笔记本','电子',1290,'sp_laptop'],['drone','航拍无人机','电子',490,'sp_drone'],['arcade','复古街机','娱乐',990,'sp_arcade'],['ball','纪念足球','收藏',65,'sp_ball'],['gloves','门将纪念手套','收藏',85,'sp_gkgloves'],['massage','按摩仪','生活',120,'sp_massage'],['coffee-set','精品咖啡套装','生活',35,'ht_breakfast'],['spa','香薰礼盒','生活',45,'ht_spa'],['photo','城市摄影画册','收藏',40,'wall_city'],['mountain','山景装饰画','收藏',70,'wall_mountain'],['ocean','海景画','收藏',70,'wall_ocean'],['stadium','球场摄影挂画','收藏',95,'wall_stadium'],['breakfast','精品早餐礼篮','食品',28,'ht_breakfast'],['spa-voucher','私人水疗礼券','生活',160,'ht_spa'],['lux-stay','私人度假礼券','生活',350,'ht_resort'],['kitchen','家用厨房器具','生活',220,'sp_kitchen'],['seat','收藏球场座椅','收藏',180,'sp_seats'],['trip-model','飞机收藏模型','收藏',75,'ac_a350']].map(([id,name,cat,price,key])=>[id,name,cat,price,null,null,key])].map(([id,name,cat,price,image,source,photo])=>({id,name,cat,price,image,source,photo})).concat(NX.ObeyExtra||[],NX.ObeyHome||[]);
const product=id=>catalog.find(p=>p.id===id);
// Calendar follows the career season (August 1); each simulated week containing a holiday is a sale window.
function date(w){return new Date(Date.UTC(w.year,7,1+7*w.week));}
function festival(w){
 const d=date(w),end=d.getTime()+6*86400000,events=[];
 for(const y of new Set([d.getUTCFullYear(),new Date(end).getUTCFullYear()])){
  const dt=(m,day)=>Date.UTC(y,m-1,day);
  const nov1=new Date(dt(11,1)).getUTCDay(),thank=1+(4-nov1+7)%7+21;
  events.push(['元旦',dt(1,1),.20],['情人节',dt(2,14),.15],['618',dt(6,18),.25],['双11',dt(11,11),.32],['黑色星期五',dt(11,thank+1),.35],['网络星期一',dt(11,thank+4),.30],['圣诞节',dt(12,25),.22]);
 }
 const matches=events.filter(x=>x[1]>=d.getTime()&&x[1]<=end).sort((a,b)=>b[2]-a[2]);
 return matches.length?{name:matches[0][0],rate:matches[0][2],names:[...new Set(matches.map(x=>x[0]))],date:new Date(matches[0][1]).toISOString().slice(0,10)}:null;
}
function quote(w,p){if(typeof p==='string')p=product(p);if(!p)return null;const f=festival(w),luxury=p.price>=100000,rate=f?Math.min(luxury ? .08 : .45,f.rate*(luxury ? .22 : .75+(NX.hashStr(p.id+f.date)%26)/100)):0,price=Math.max(1,Math.round(p.price*(1-rate)));return {price,original:p.price,discount:Math.round((1-price/p.price)*100),event:f?.name||null};}
function buy(w,id){const p=product(id),P=NX.Empire.initProfile(w),o=state(w).obey;if(!p)return {ok:false,why:'商品不存在'};const q=quote(w,p);if(!Number.isFinite(P.wealth)||P.wealth<q.price)return {ok:false,why:'个人资金不足'};P.wealth-=q.price;const item={iid:'OB'+(++o.seq),id,year:w.year,week:w.week,price:q.price};o.owned.push(item);o.orders.unshift({...item,original:q.original,discount:q.discount,event:q.event});return {ok:true,item,quote:q};}
function gift(w,iid,id){const o=state(w).obey,i=o.owned.findIndex(x=>x.iid===iid),p=i>=0?product(o.owned[i].id):null;if(!p)return {ok:false,why:'商品不在库存'};if(o.gifts.some(x=>x.to===id&&x.at===stamp(w)))return {ok:false,why:'同一人物每周只能赠送一次'};const player=id.startsWith('player:')?w.players[id.slice(7)]:null,match=player?NX.Dynasty.productMatch(w,player.id,p):null;const base=clamp(3+Math.round(Math.log10(p.price)*1.5)+(NX.hashStr(id+p.cat)%3)-1,3,8),delta=match?.level===2?base+5:match?.level===1?base+1:base;if(!trust(w,id,delta,'Obey 礼物：'+p.name))return {ok:false,why:'仅可赠送本队球员或员工'};o.owned.splice(i,1);for(const k in o.worn)if(o.worn[k]===iid)delete o.worn[k];o.gifts.unshift({to:id,name:p.name,at:stamp(w),delta});const loyalty=player?match?.level===2?4:match?.level===1?1:0:0;if(player&&loyalty)player.loyalty=clamp((player.loyalty??50)+loyalty,0,100);if(player&&match?.level===2){player.morale=clamp((player.morale??70)+3,0,100);NX.Dynasty.consumeNeed(w,player.id,p,match);}const msg=match?.level===2?'太感谢了！'+p.name+'正好解决了我的麻烦。':'谢谢老板送我的'+p.name+'，我很喜欢。';if(id.startsWith('staff:'))NX.Theychat.notifyStaff(w,id.slice(6),msg);else NX.Theychat.notifyPlayer?.(w,id.slice(7),msg);return {ok:true,delta,loyalty,matched:match?.level===2};}
function use(w,iid){const o=state(w).obey,it=o.owned.find(x=>x.iid===iid),p=it&&product(it.id);if(!p)return {ok:false,why:'商品不在库存'};o.worn[p.cat]=iid;return {ok:true};}
function comment(w){const o=state(w).obey;if(o.lastComment===stamp(w))return;const items=Object.values(o.worn).map(i=>o.owned.find(x=>x.iid===i)).filter(Boolean);if(!items.length)return;o.lastComment=stamp(w);const p=product(items[NX.hashStr(w.seed+stamp(w))%items.length].id),c=club(w),ids=c.squad.filter(id=>w.players[id]&&!w.players[id].retired);if(!p||!ids.length)return;const id=ids[NX.hashStr(p.id+stamp(w))%ids.length],msg=p.cat==='香水'?'老板，您今天用的是'+p.name+'吗？这味道挺特别。':p.cat==='洗护'?'老板，您用的是'+p.name+'吗？好香啊。':'老板，您新买的'+p.name+'看起来不错。';NX.Theychat.notifyPlayer?.(w,id,msg);}
function weekly(w){if(w.mode==='national')return;const S=state(w);NX.Dynasty.weekly(w);S.room=room(w);if(S.room.conflicts.length&&(S.lastConflict??-1)+3<=stamp(w)){S.lastConflict=stamp(w);const x=S.room.conflicts[0];NX.Theychat.notifyStaff(w,x.a,x.issue+'。希望老板安排一次协调。');for(const id of [x.a,x.b]){const member=w.staff[id];if(member)member.satisfaction=clamp((member.satisfaction??75)-1,0,100);}}for(const [id,s] of Object.entries(S.scouting))if(s.due&&s.due<=stamp(w)+1){s.level=Math.min(3,(s.level||0)+1);delete s.due;}comment(w);}
function boardFriction(w,c,s){if(c.id!==w.userClub||!w.dressing||!s)return 0;return (s.satisfaction??75)<60&&room(w).conflicts.some(x=>x.a===s.id||x.b===s.id)?2:0;}
function modifiers(w,c){if(c.id!==w.userClub||!w.dressing)return 0;const v=room(w).cohesion;return clamp((v-70)/20,-1.8,1.2);}
NX.Dressing={state,room,mediate,boardMeeting,report,scout,traits,beginPress,answer,choicesFor,weekly,modifiers,boardFriction,trust};
NX.Obey={catalog,product,buy,gift,use,date,festival,quote,state:w=>state(w).obey,comment};
})(globalThis.NX=globalThis.NX||{});
