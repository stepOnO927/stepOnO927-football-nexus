(function(NX){'use strict';
const {h,toast}=NX.UI,U=NX.U;
function render(w,site,body,draw){
 const c=w.clubs[w.userClub],C=NX.WebCommunity,S=C.state(w);
 const names={reddit:'FootReddit',bay:'FootBay',maps:'Nexus Maps',career:'CareerLink',rmc:'RateMyCoach'};
 body.append(h('h2',null,names[site]),h('p',{class:'hint'},'游戏内虚拟服务，仅影响当前存档。'));
 const panel=(title,desc,...kids)=>h('article',{class:'panel col'},h('b',null,title),h('div',{class:'hint'},desc),...kids);
 const btn=(label,fn)=>h('button',{class:'btn sm',type:'button',onclick:fn},label);
 const save=()=>NX.TheychatUI?.persist(w);
 const act=fn=>{let r=fn();toast(r?.ok?'操作成功':r?.why||'操作未完成',r?.ok?'good':'bad');if(r?.ok)save();draw();};
 function list(rows,label,row){const box=h('div',{class:'col'}),q=h('input',{type:'search','aria-label':label,placeholder:label});let limit=20;const paint=()=>{const a=rows.filter(x=>x.search.toLowerCase().includes(q.value.trim().toLowerCase()));box.replaceChildren(...a.slice(0,limit).map(row));if(a.length>limit)box.append(btn('加载更多',()=>{limit+=20;paint()}));};q.addEventListener('input',()=>{limit=20;paint()});body.append(q,box);paint();}
 if(site==='reddit'){
  const topics=[{key:'club:'+w.year+':'+c.id,title:c.name+'：本赛季应该优先完成什么目标？',votes:88}];
  for(const L of w.leagues){const leader=NX.Season.table(w,L.id)[0];if(leader)topics.push({key:'league:'+w.year+':'+L.id,title:L.name+' · '+w.clubs[leader.id].name+' 领跑',votes:50+leader.pts});}
  for(const t of topics){const r=S.threads[t.key]||{vote:0,comments:[]},inp=h('textarea',{rows:2,maxlength:280,placeholder:'写下你的观点'});body.append(panel(t.title,(t.votes+r.vote)+' 票',h('div',{class:'row'},btn(r.vote===1?'取消赞同':'▲ 赞同',()=>act(()=>({ok:C.vote(w,t.key,1)}))),btn(r.vote===-1?'取消反对':'▼ 反对',()=>act(()=>({ok:C.vote(w,t.key,-1)})))),...r.comments.map(x=>h('div',{class:'panel'},x.year+' 第'+x.week+'周 · '+x.text)),inp,btn('发表评论',()=>{if(C.comment(w,t.key,inp.value)){save();draw()}else toast('请输入1–280字评论','bad')})));}
 }else if(site==='bay'){
  const g=NX.Gear.init(w);if(!g.used.length)body.append(h('p',{class:'hint'},'目前没有二手商品'));
  g.used.slice(0,40).forEach((u,i)=>{const P=NX.Gear.prod(w,u.sku);if(P)body.append(panel(P.model,'耐久 '+u.dur+'% · '+U.money(u.price)+' · '+u.seller,btn('购买并入库',async()=>{if(await NX.UI.confirm('使用俱乐部资金 '+U.money(u.price)+' 购买？','二手球鞋'))act(()=>g.used[i]===u?NX.Gear.buyUsed(w,i,null):{ok:false,why:'商品已更新'});})));});
  body.append(btn('特殊收藏拍卖',()=>NX.Universe.auction(w)));
 }else if(site==='maps'){
  list(Object.values(w.clubs).map(x=>({...x,search:[x.name,x.city,x.country,x.stadium].join(' ')})),'搜索球场或城市',x=>panel(x.name,x.city+' · '+x.stadium+' · '+x.capacity+'座',h('div',{class:'hint'},'相距约 '+NX.Travel.km(c.city,x.city)+' km（游戏内估算）'),btn('查看客场出行',()=>NX.Phone.open(w,'air'))));
 }else if(site==='career'){
  list(Object.values(w.staff).filter(x=>!x.club&&!x.retired).sort((a,b)=>b.rating-a.rating).map(x=>({...x,search:x.name+' '+(NX.Club.ROLE[x.role]?.cn||x.role)})),'搜索自由员工或职位',x=>{const p=w.staff[x.id],ask=NX.Market.staffAsk(w,p,c);return panel(p.name,(NX.Club.ROLE[p.role]?.cn||p.role)+' · 评分 '+p.rating+' · 周薪 '+U.money(ask),btn('查看履历',()=>{const cv=NX.StaffWork.resume(w,p);NX.UI.modal(h('div',{class:'col'},h('h2',null,p.name),h('p',null,cv.edu),...cv.hist.map(t=>h('div',null,t.from+'–'+t.to+' '+t.org+' '+t.title))),{title:'员工履历'});}),btn('签约两年',async()=>{if(await NX.UI.confirm('聘用 '+p.name+' 并替换当前同岗位员工？周薪 '+U.money(ask),'确认聘用'))act(()=>!p.club?NX.Market.hireStaff(w,c,p,ask,2):{ok:false,why:'员工已签约'});}));});
 }else if(site==='rmc'){
  list(Object.values(w.clubs).map(club=>({club,p:NX.Club.staffOf(w,club,'head')})).filter(x=>x.p).map(x=>({...x,search:x.p.name+' '+x.club.name})),'搜索主教练',({club,p})=>{const r=S.reviews[p.id],stars=h('select',null,[5,4,3,2,1].map(n=>h('option',{value:n},'★'.repeat(n)))),inp=h('textarea',{maxlength:280,rows:2,placeholder:'评价执教表现'},r?.text||'');stars.value=String(r?.stars||5);return panel(p.name,club.name+' · 游戏评分 '+p.rating,r?h('p',null,'你的评价：'+'★'.repeat(r.stars)+' '+r.text):null,stars,inp,btn('保存匿名评价',()=>{if(C.review(w,p.id,+stars.value,inp.value)){save();draw()}else toast('请输入有效评价','bad')}));});
 }
}
NX.WebApps={render};
})(globalThis.NX=globalThis.NX||{});
