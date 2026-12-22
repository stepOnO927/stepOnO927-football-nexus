(function(NX){'use strict';
const {h,go,toast,face}=NX.UI,D=NX.Dressing,O=NX.Obey,U=NX.U;
const btn=(label,fn,primary=false)=>h('button',{class:'btn sm'+(primary?' primary':''),onclick:fn},label);
const persist=w=>NX.TheychatUI?.persist(w);
const panel=(title,...kids)=>h('section',{class:'panel col'},h('h3',null,title),...kids);
const agenda={talent:'引援和青训',cost:'成本与财务',brand:'品牌与商业',performance:'竞技表现'};
function room(w){
 const r=D.room(w),root=h('div',{class:'col'},h('h2',null,'更衣室与管理层'),h('div',{class:'competition-home'},panel('凝聚力',h('div',{class:'kpi'},r.cohesion+'/100')),panel('活跃群体',h('div',{class:'kpi'},r.groups.length)),panel('内部冲突',h('div',{class:'kpi'},r.factions.length)),panel('管理分歧',h('div',{class:'kpi'},r.disputes.length+r.conflicts.length))));
 const c=w.clubs[w.userClub],Y=NX.Dynasty,P=Y.politics(w,c),record=Y.record(w,c),f=NX.Season.userFixtures(w)[0],opp=f&&w.clubs[f.home===c.id?f.away:f.home],plan=Y.report(w,c,opp);
 const rift=c.rift;
 if(rift&&w.players[rift.senior]&&w.players[rift.junior]){
   const {senior,junior,decision,remaining}=rift;
   const pick=choice=>{if(NX.Crossroads.resolve(w,choice)){persist(w);NX.UI.refresh();}else toast('本次谈话无法进行，请检查体能与名单。','bad');};
   const duo=[w.players[senior],w.players[junior]];
   root.append(panel('位置之争 · 还剩 '+remaining+' 周'+(rift.paused?' · 伤停暂停计时':''),h('div',{class:'grid g2'},duo.map((p,i)=>h('div',{class:'panel col'},h('b',null,p.name),p.age+' 岁 · 士气 '+p.morale+' · 体能 '+Math.round(p.fitness),
     !decision?btn('承诺给他 45 分钟',()=>pick(i?'junior':'senior')):null))),
     decision?decision==='joint'?'两人已共同加练，等待更衣室反馈。':w.players[rift[decision]].name+' · 已上场 '+rift.minutes+' / 45 分钟':
     [h('small',null,'只计算承诺之后的一线队比赛。失信会影响训练搭档，搁置争执也会损伤士气。'),
     btn('一起加练和解 · 各消耗 5 体能，需双方体能 ≥65',()=>pick('joint'),true)]));
 }
 root.append(panel('王朝 · 智能教练',h('b',null,plan.coach+' · '+plan.rating+'级 · '+plan.label),h('div',{class:'hint'},record?('执教 '+record.matches+'场 · '+record.wins+'胜 '+record.draws+'平 '+record.losses+'负 · '+record.goals+'进球 / '+record.against+'失球'):'尚无本版本执教记录'),
 h('div',{class:'hint'},'历任俱乐部：'+Object.entries(record?.clubs||{}).map(([id,x])=>(w.clubs[id]?.name||id)+' '+x.first+'–'+x.last+' · '+x.matches+'场').join('；')),
 opp?h('div',{class:'col'},h('b',null,'对手研究：'+opp.name+' · 样本 '+plan.sample+' 场'),plan.notes.map(x=>h('div',{class:'hint'},x)),plan.rival?h('div',{class:'hint'},'历史交锋 '+plan.rival.matches+' 场 / '+plan.rival.wins+' 胜'):null,btn('采用教练建议',()=>{if(Y.apply(w,c,opp)){persist(w);toast('已更新战术建议');go('career',{tab:'dressing'});}})):null));
 root.append(panel('队长与派系',h('b',null,P.contested?'队长权威受到挑战':'队长权威稳定'),Object.entries(P.factions).map(([k,ids])=>h('div',{class:'hint'},({coach:'教练支持派',opposition:'反对派',neutral:'中立派'})[k]+'：'+(ids.map(id=>w.players[id]?.name).join('、')||'无'))),
 P.candidates.slice(0,5).map(x=>h('div',{class:'row between wrap'},h('span',null,x.name+' · 影响力 '+x.score+' · 支持者 '+x.support+(x.id===P.captain?' · 现任队长':'')),x.id!==P.captain?btn('任命队长',()=>{const a=Y.appoint(w,x.id);toast(a.ok?'队长已任命':a.why,a.ok?'good':'bad');persist(w);go('career',{tab:'dressing'});}):null)),h('div',{class:'hint'},'长期嫡系：'+(P.disciples.map(x=>x.name+' ('+x.matches+'场)').join('、')||'尚在培养'))));
 const chat=Y.dialogue(w);root.append(panel('更衣室闲聊',h('p',{class:'hint'},'以下为存档内虚构的日常需求。送对礼物可以解决需求；不是现实球员的生活资料。'),chat.length?chat.map(({p,n})=>h('div',{class:'row wrap dynasty-need'},face(p,36,w),h('div',{class:'grow'},h('b',null,p.name),h('div',null,n.text),h('span',{class:'hint'},'需要：'+n.kinds.join(' / '))),btn('打开 Obey',()=>NX.Phone.open(w,'obey')))):h('div',{class:'hint'},'暂时没有新的闲聊；推进一周会出现新的需求。')));
 for(const g of r.groups)root.append(panel(g.label,h('div',{class:'row wrap'},h('b',null,'代表球员 '+(w.players[g.leader]?.name||'—')),h('span',{class:'tag'},'影响力 '+g.influence),h('span',{class:'tag'},'信任 '+g.trust),h('span',{class:'tag'},'士气 '+g.morale)),
 h('div',{class:'row wrap'},g.members.map(id=>h('button',{class:'btn sm ghost',onclick:()=>NX.UI.showPlayer(w.players[id],w)},face(w.players[id],25,w),w.players[id].short))),btn('召开小组会议',()=>{const x=D.mediate(w,g.key);toast(x.ok?'已协调关系':x.why,x.ok?'good':'bad');persist(w);go('career',{tab:'dressing'});})));
 for(const f of r.factions)root.append(panel('已形成的反对派系',h('b',null,w.players[f.leader]?.name),h('div',{class:'hint'},f.members.map(id=>w.players[id]?.name).filter(Boolean).join('、')+' · 影响力 '+f.influence)));
 for(const x of r.conflicts)root.append(panel('管理层意见冲突',h('b',null,x.issue),h('div',{class:'hint'},(w.staff[x.a]?.name||'员工')+' ↔ '+(w.staff[x.b]?.name||'员工'))));
 root.append(panel('管理层利益与工作状态',r.board.map(x=>h('div',{class:'row between wrap'},h('div',null,h('b',null,w.staff[x.id]?.name||'员工'),' · '+(NX.Club.ROLE[x.role]?.cn||x.role),h('div',{class:'hint'},agenda[x.agenda]+' · 满意度 '+Math.round(x.contentment)+' · 信任 '+x.trust+' · 野心 '+x.ambition)),btn('协调',()=>{const r=D.boardMeeting(w,x.id);toast(r.ok?'协调完成':r.why,r.ok?'good':'bad');persist(w);go('career',{tab:'dressing'});})))));
 return root;
}
const aiEnabled=()=>NX.UI.Settings?.theychatAI||!!globalThis.LanguageModel;
async function model(data,instruction,schema){
 if(!aiEnabled())return null;let timer;
 try{const r=await Promise.race([NX.TheychatUI.generate(data,instruction,undefined,false,{schema,mail:true}),new Promise(resolve=>timer=setTimeout(()=>resolve(null),12000))]);if(!r?.response)return null;return JSON.parse(r.response);}catch{return null;}finally{clearTimeout(timer);}
}
async function question(w,s,f){
 if(f.prepared)return;f.prepared=true;
 const schema={type:'object',properties:{action:{enum:['question']},message:{type:'string',minLength:8,maxLength:200},terms:{type:'object',properties:{choices:{type:'array',minItems:3,maxItems:3,items:{type:'string',maxLength:180}}},required:['choices']}},required:['action','message','terms']};
 const r=await model({text:'向俱乐部老板发问并给三个不同回答角度。',游戏内事实:f.text,原问题:f.question,难度:f.difficulty,已回答:s.rounds.slice(-2)},'你是虚构足球存档的记者，依据提供的游戏内事实提出一条问题，不得编造现实人物事件。难度高时针对矛盾追问。choices依次为支持、承担责任、保守回避，各自写完整中文回答。',schema);
 const target=f.target?(f.target.startsWith('player:')?w.players[f.target.slice(7)]:w.staff[f.target.slice(6)]):null;
 if(r?.action==='question'&&typeof r.message==='string'&&r.message.length<=200&&(!target||r.message.includes(target.name))){f.question=r.message;f.model=true;const choices=r.terms?.choices;if(Array.isArray(choices)&&choices.length===3&&choices.every(x=>typeof x==='string'&&x.length>=4&&!!NX.Theychat.cleanDialogue(x,180))&&new Set(choices).size===3)f.choices=f.choices.map((x,i)=>({...x,text:NX.Theychat.cleanDialogue(choices[i],180)}));}
}
async function evaluate(w,s,f,text){
 const schema={type:'object',properties:{action:{enum:['support','accountability','deflect','attack']},message:{type:'string'}},required:['action','message']};
 const r=await model({text,记者问题:f.question,实际情况:f.text},'作为游戏内记者评估老板回答的立场，只选择支持、承担责任、回避、攻击，不改变比赛事实，也不捏造回答。',schema);return r?.action;
}
function press(w){
 const S=D.state(w).press,root=h('div',{class:'col'});let busy=false;
 function draw(){root.replaceChildren(h('h2',null,'新闻发布会 · 媒体交锋'));
 const s=S.active;
 if(!s||s.done){root.append(panel('采访模式',h('div',{class:'hint'},'记者依据游戏存档中的赛果、情绪、伤病和内部矛盾提问。回答影响关系和媒体评分。'),h('div',{class:'row wrap'},[['manual','全人工'],['assist','半人工 · 三个观点+自由回答'],['auto','全自动']].map(([k,l])=>btn(l,()=>{const r=D.beginPress(w,k);if(!r.ok)return toast(r.why,'bad');persist(w);draw();},k==='manual')))));
 if(s?.done)root.append(panel('采访结果',h('div',{class:'kpi'},s.average+'/100'),s.rounds.map(x=>h('div',{class:'panel col'},h('b',null,x.question),h('div',null,x.answer),h('span',{class:'tag'},'媒体 '+x.score)))));
 return;}
 const index=s.index,f=s.items[index];root.append(panel('记者 '+(s.index+1)+' / '+s.items.length,h('div',{class:'hint'},'游戏事实：'+f.text+' · 采访难度 '+f.difficulty),h('h2',null,f.question),h('div',{class:'hint'},f.model?'本机 AI 记者':'游戏内事实记者')));
 if(busy){root.append(h('div',{class:'hint',role:'status'},'记者正在分析…'));return;}
 if(!f.prepared){busy=true;draw();question(w,s,f).finally(()=>{busy=false;persist(w);draw();});return;}
 const respond=async(text,stance)=>{if(busy||!String(text).trim())return;busy=true;draw();try{const assessed=stance||await evaluate(w,s,f,text);const r=D.answer(w,s.id,text,assessed,index);if(!r.ok)toast(r.why,'bad');persist(w);}finally{busy=false;draw();}};
 if(s.mode==='auto'){const chosen=f.choices[(NX.Club.sr(w,w.clubs[w.userClub],'pr')>=65?0:1)];root.append(h('div',{class:'hint'},'由教练组自动作答：'+chosen.text));queueMicrotask(()=>respond(chosen.text,chosen.stance));return;}
 if(s.mode==='assist')root.append(f.choices.map((x,i)=>h('button',{class:'panel',style:{textAlign:'left',cursor:'pointer'},onclick:()=>respond(x.text,x.stance)},h('b',null,['支持球员','承担责任','保守回应'][i]),h('div',null,x.text))));
 const input=h('textarea',{rows:4,maxlength:800,placeholder:'输入自己的回答','aria-label':'采访回答'});root.append(panel(s.mode==='assist'?'第四选项 · 自己回答':'自由回答',input,btn('提交回答',()=>respond(input.value),true)));
 for(const x of s.rounds.slice(-3))root.append(panel('已回答',h('b',null,x.question),h('div',null,x.answer),h('span',{class:'tag'},'媒体 '+x.score)));
 }draw();return root;
}
function shop(w,mount){
 const root=h('div',{class:'col obey-shop'}),o=O.state(w);let tab='shop',query='',cat='all',sort='default';
 const cash=()=>NX.Empire.initProfile(w).wealth;
 const redraw=()=>{
   const sale=O.festival(w),date=O.date(w);
   root.replaceChildren(h('div',{class:'panel col'},h('h2',null,'Obey'),h('div',{class:'hint'},'个人消费市场 · '+O.catalog.length+'件商品 · 纯游戏虚拟商品'),h('div',{class:'kpi'},U.money(cash())),h('div',{class:'hint'},'游戏日期：'+date.toISOString().slice(0,10)),sale?h('div',{class:'obey-festival',role:'status'},h('b',null,sale.names.join(' / ')+' · 节日特惠'),h('span',null,'本周有效 · 精选商品折扣，豪车豪宅折扣上限8%')):null,h('div',{class:'row wrap'},[['shop','商城'],['owned','我的物品'],['orders','订单']].map(([k,l])=>btn(l,()=>{tab=k;redraw()},tab===k)))));
   if(tab==='orders'){root.append(o.orders.map(x=>panel(O.product(x.id)?.name||'商品',h('strong',null,'实付 '+U.money(x.price)),h('div',{class:'hint'},x.year+' 第'+x.week+'周'+(x.event?' · '+x.event+' · 优惠 '+U.money(x.original-x.price):'')))));if(!o.orders.length)root.append(h('p',{class:'hint'},'暂无订单'));return;}
   if(tab==='owned'){
     const people=[...w.clubs[w.userClub].squad.map(id=>['player:'+id,w.players[id]?.name]),...Object.values(w.clubs[w.userClub].staff).map(id=>['staff:'+id,w.staff[id]?.name])].filter(x=>x[1]);
     for(const it of o.owned){const p=O.product(it.id);if(!p)continue;const select=h('select',{'aria-label':'收礼人'},people.map(([id,n])=>h('option',{value:id},n)));const paid=it.price??o.orders.find(x=>x.iid===it.iid)?.price??p.price;const hint=h('div',{class:'hint',role:'status'});const hintUpdate=()=>{const m=select.value.startsWith('player:')?NX.Dynasty.productMatch(w,select.value.slice(7),p):null;hint.textContent=m?.level===2?'正好满足当前需求 · 额外好感、忠诚和士气':m?.level===1?'符合需求类别，但不是精确礼物':'普通礼物';};select.addEventListener('change',hintUpdate);hintUpdate();root.append(panel(p.name,h('div',{class:'hint'},p.cat+' · 实付 '+U.money(paid)),btn('使用 / 佩戴',()=>{const x=O.use(w,it.iid);if(x.ok)O.comment(w);persist(w);toast(x.ok?'已使用':x.why,x.ok?'good':'bad');redraw();}),select,hint,btn('赠送礼物',()=>{const x=O.gift(w,it.iid,select.value);toast(x.ok?'关系提升 '+x.delta+(x.matched?' · 需求已解决 · 忠诚 +'+x.loyalty:''):x.why,x.ok?'good':'bad');persist(w);redraw();})));}if(!o.owned.length)root.append(h('p',{class:'hint'},'库存为空'));return;
   }
   const search=h('input',{type:'search',value:query,placeholder:'搜索商品','aria-label':'搜索 Obey 商品'}),listing=h('div',{class:'obey-grid'}),count=h('p',{class:'hint','aria-live':'polite'}),categories=['all',...new Set(O.catalog.map(p=>p.cat))];
   const fill=()=>{
     const products=O.catalog.filter(p=>(cat==='all'||p.cat===cat)&&p.name.toLowerCase().includes(query.trim().toLowerCase()));
     if(sort==='asc')products.sort((a,b)=>O.quote(w,a).price-O.quote(w,b).price);if(sort==='desc')products.sort((a,b)=>O.quote(w,b).price-O.quote(w,a).price);
     count.textContent=products.length+' 件商品';
     listing.replaceChildren(...products.map(p=>{
       const source=p.image||(p.photo?NX.LegacyPics.pick(p.photo,0):null),q=O.quote(w,p);
       const noPhoto=h('div',{class:'obey-no-photo',hidden:!!source},p.illustration?p.kind+' · 虚构商品 / '+p.variant:p.cat+' · 暂无实拍');
       const image=source?h('img',{src:source,alt:p.name,loading:'lazy',referrerpolicy:'no-referrer',onerror:e=>{e.target.hidden=true;noPhoto.hidden=false;}}):null;
       return h('article',{class:'panel col obey-card'},image,noPhoto,h('b',null,p.name),h('div',{class:'hint'},p.cat+(p.photo||p.illustrative?' · 类别 / 场景实拍':p.image?' · 商品实拍':'')),h('strong',null,U.money(q.price)),q.discount?h('div',{class:'row wrap'},h('del',{class:'hint'},U.money(q.original)),h('span',{class:'tag obey-discount'},'-'+q.discount+'%')):null,p.source?h('a',{href:p.source,target:'_blank',rel:'noopener noreferrer'},'图片来源'):null,btn('购买',()=>{const x=O.buy(w,p.id);toast(x.ok?'购买成功 · 实付 '+U.money(x.quote.price):x.why,x.ok?'good':'bad');persist(w);redraw()},true));
     }));if(!products.length)listing.append(h('p',{class:'hint'},'没有符合条件的商品'));
   };
   search.addEventListener('input',()=>{query=search.value;fill()});const sorting=h('select',{'aria-label':'商品排序',onchange:e=>{sort=e.target.value;fill()}},[['default','默认排序'],['asc','价格从低到高'],['desc','价格从高到低']].map(([v,l])=>h('option',{value:v,selected:v===sort},l)));
   root.append(search,sorting,h('div',{class:'row wrap'},categories.map(k=>btn(k==='all'?'全部':k,()=>{cat=k;redraw()},cat===k))),count,listing);fill();
 };
 redraw();mount.append(root);
}
NX.DressingUI={room,press,shop,question,evaluate};
})(globalThis.NX=globalThis.NX||{});
