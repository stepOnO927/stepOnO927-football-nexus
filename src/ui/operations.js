// Compatible new phone applications. All transactions run through the hybrid world model.
(function(NX){'use strict';
 const {h,toast}=NX.UI,U=NX.U;
 const names={air:'NEXUS AIR',stay:'NEXUS STAY',supply:'NEXUS SUPPLY',estate:'NEXUS ESTATE',tasks:'员工任务',contacts:'通讯录',assets:'资源诊断'};
 function open(w,root,id,back,initialFixture){
  const c=w.clubs[w.userClub],S=NX.Supply,E=NX.Estate,T=NX.Travel,W=NX.StaffWork;
  const state={query:'',fixture:initialFixture||null,limit:30,category:'',sub:'market',country:'BRA'};
  const el=h('div',{class:'col',style:{gap:'9px'}});
  const btn=(label,fn,disabled=false)=>h('button',{class:'btn sm',onclick:fn,disabled},label);
  const money=U.money;
  const photo=(key,seed=0)=>{const url=NX.LegacyPics.pick(key,seed);if(!url)return null;return h('img',{src:url,alt:'类别示意实拍',loading:'lazy',style:{width:'100%',height:'96px',objectFit:'cover',borderRadius:'9px'},onerror:e=>e.target.hidden=true});};
  const act=(f)=>{try{const r=f();if(r?.ok&&['air','stay'].includes(id)&&NX.UI.App.w===w&&NX.UI.Settings.autosave)NX.UI.saveNow?.(true);toast(r?.ok?'操作成功':r?.why||'无法操作',r?.ok?'good':'bad');}catch(e){toast('操作未完成：'+e.message,'bad');}draw();};
  const panel=(title,desc,...kids)=>h('div',{class:'panel col'},h('b',null,title),h('div',{class:'hint'},desc),...kids);
  const search=drawFn=>h('input',{type:'search',placeholder:'搜索名称或类别',value:state.query,onchange:e=>{state.query=e.target.value.toLowerCase();state.limit=30;drawFn();}});
  function draw(){
   el.innerHTML='';el.append(h('h3',null,names[id]),h('div',{class:'dim'},'俱乐部资金 '+money(c.money)));
   if(id==='supply'){
    const cat=S.catalog(),st=S.st(w);el.append(h('div',{class:'row'},btn('采购市场',()=>{state.sub='market';draw()}),btn('购物车 '+st.cart.length,()=>{state.sub='cart';draw()}),btn('我的设备',()=>{state.sub='owned';draw()})));
    if(state.sub==='cart'){for(const l of st.cart)el.append(panel(cat[l.id]?.name||l.id,l.qty+' 件 · '+money(cat[l.id]?.price*l.qty),btn('移除',()=>{st.cart=st.cart.filter(x=>x.id!==l.id);draw()})));el.append(btn('结算 '+money(S.cartTotal(w)),()=>act(()=>S.checkout(w)),!st.cart.length));for(const o of st.orders.slice(0,12))el.append(panel(o.id,o.status+' · '+money(o.total)));return;}
    if(state.sub==='owned'){for(const o of st.owned)el.append(panel(cat[o.id]?.name||o.id,'耐久 '+Math.round(o.dur)+'%',btn('维修',()=>act(()=>S.repair(w,o.iid))),btn('出售',()=>act(()=>S.sell(w,o.iid)))));return;}
    el.append(search(draw));const list=Object.values(cat).filter(p=>(p.name+' '+p.catName).toLowerCase().includes(state.query));el.append(h('span',{class:'hint'},list.length+' 种可采购商品'));
    for(const p of list.slice(0,state.limit))el.append(panel(p.name,p.catName+' · '+money(p.price)+' · '+p.desc,photo(p.photo,NX.hashStr(p.id)),btn('加入购物车',()=>act(()=>S.add(w,p.id)))));
    if(list.length>state.limit)el.append(btn('加载更多',()=>{state.limit+=30;draw()}));
   }else if(id==='estate'){
    E.ensureHome(w);const st=E.st(w);el.append(h('div',{class:'row'},btn('挂牌',()=>{state.sub='market';draw()}),btn('我的资产',()=>{state.sub='owned';draw()})));
    if(state.sub==='owned'){for(const o of st.owned)el.append(panel(o.name,(o.home?'当前主场 · ':'')+money(o.paid||o.price),btn('出售',()=>{if(confirm('出售 '+o.name+'？'))act(()=>E.sell(w,o.id))}),!o.home?btn(o.leasedOut?'停止出租':'出租',()=>act(()=>E.setLeaseOut(w,o.id,!o.leasedOut))):null));for(const l of st.leases)el.append(panel(l.name,'租金 '+money(l.rent)+'/周',btn('退租',()=>act(()=>E.endLease(w,l.id)))));return;}
    el.append(search(draw));const list=E.listings(w).filter(x=>(x.name+' '+E.TYPES[x.type].cn).toLowerCase().includes(state.query));for(const p of list.slice(0,state.limit))el.append(panel(p.name,E.TYPES[p.type].cn+' · '+money(p.price)+' · '+p.area+' m²',photo(E.TYPES[p.type].photo,NX.hashStr(p.id)),btn('购买',()=>{if(confirm('购买 '+p.name+'？'))act(()=>E.buy(w,p))}),btn('租用 '+money(p.lease)+'/周',()=>act(()=>E.lease(w,p,p.type==='stadium')))));if(list.length>state.limit)el.append(btn('加载更多',()=>{state.limit+=30;draw()}));
   }else if(id==='air'||id==='stay'){
    el.append(btn('返回出行',()=>back('travel')));const fixtures=NX.Life.upcomingAway(w);if(!fixtures.length){el.append(h('p',{class:'hint'},'近期没有尚未出发的客场。'));return;}const f=fixtures.find(x=>x.key===state.fixture)||fixtures[0];state.fixture=f.key;
    const select=h('select',{onchange:e=>{state.fixture=e.target.value;draw()}},fixtures.map(x=>h('option',{value:x.key},'第 '+x.week+' 周 · '+(w.clubs[x.home]?.name||'对手'))));select.value=f.key;el.append(select);
    const opp=w.clubs[f.home];if(!opp){el.append(h('p',{class:'hint'},'该比赛对手暂未确定。'));return;}const pax=Math.min(30,c.squad.length+5);
    if(id==='air'){
     for(const x of Object.values(T.trips(w)).filter(t=>t.fixture===f.key&&t.status==='booked'))el.append(panel(x.flightNo+' · '+x.cabinName,money(x.cost),btn('退票',()=>act(()=>T.cancelTrip(w,x.id)))));
     const flights=T.flights(w,c.city||c.name,opp.city||opp.name,f.week,pax).filter(x=>x.cabins.some(b=>b.perSeat?b.seats>=pax:x.ac.seats>=pax));if(!flights.length)el.append(h('p',{class:'hint'},c.city===opp.city?'同城客场无需航班，请返回出行选择球队大巴。':'当前没有足够全队座位的航班，请返回出行安排交通。'));
     for(const x of flights.slice(0,20)){const cabins=x.cabins.filter(b=>b.perSeat?b.seats>=pax:x.ac.seats>=pax);if(!cabins.length)continue;el.append(panel(x.no+' · '+x.ac.name,x.from+' → '+x.to+' · '+T.hm(x.dep),photo('cab_econ',NX.hashStr(x.no)),...cabins.map(b=>btn(b.name+' '+money(b.perSeat?b.price*pax:b.price),()=>act(()=>T.bookFlight(w,x,b.cabin,pax,{fixture:f.key}))))));}
    }else{for(const x of Object.values(T.stays(w)).filter(t=>t.fixture===f.key&&t.status==='booked'))el.append(panel(x.hotelName,money(x.cost),btn('取消',()=>act(()=>T.cancelStay(w,x.id)))));for(const p of T.hotels(w,opp.city||opp.name)){const rooms=Math.ceil(pax/2);el.append(panel(p.name,'★'.repeat(p.stars)+' · 质量 '+p.quality,photo(p.stars>=5?'ht_lux':'ht_biz',NX.hashStr(p.id)),...p.rooms.filter(r=>r.cap>=2&&r.left>=rooms).map(r=>btn(r.name+' '+money(r.price*rooms)+' / 全队一晚',()=>act(()=>T.bookHotel(w,p,r.id,rooms,1,f.week,{fixture:f.key}))))));}}
   }else if(id==='tasks'){
    const st=W.st(w);for(const sid of Object.values(c.staff)){const s=w.staff[sid];if(!s)continue;const ts=W.tasksFor(s.role);if(!ts.length)continue;const busy=st.tasks.find(t=>t.sid===sid&&!t.done);el.append(panel(s.name,(NX.Club.ROLE[s.role]?.cn||s.role)+' · '+s.rating+' · '+NX.Club.staffEffectText(w,c,s.role),busy?h('span',{class:'warn'},busy.title+' · 预计第 '+busy.due+' 周'):ts.map(t=>btn(t.t+' ('+t.weeks+'周)',()=>act(()=>W.assign(w,sid,t.k))))));}for(const t of st.history.slice(0,10))el.append(panel(t.who+' · '+t.title,t.result));
   }else if(id==='contacts'){
    for(const t of NX.Theychat.contacts(w))el.append(panel(t.name,t.role||'联系人',btn('打开 TheyChat',()=>{back('theychat',t.id)})));
   }else if(id==='assets'){el.append(panel('历史球员',Object.values(w.players).filter(p=>p.real).length+' 位 · 新自由市场 '+(w.archiveMarketAdded||0)+' 位'),panel('本地图片资源','自由许可照片按照类别展示；图片加载失败则不显示。',h('a',{href:'assets/img/credits.json',target:'_blank',rel:'noopener'},'查看作者及许可证')),panel('版本',NX.VERSION+' · 存档格式 '+NX.SAVE_VERSION));const legacy=NX.LegacyData?.versions||[];el.append(h('h4',null,'国家队历史名单 · '+legacy.length+' 份来源记录'),h('p',{class:'hint'},'历史名单仅供查阅，不改变主线国家队资格或实力。'));const opts=[...new Map(legacy.map(x=>[x.code,x.name])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));if(opts.length){const sel=h('select',{onchange:e=>{state.country=e.target.value;draw()}},opts.map(([code,n])=>h('option',{value:code},n)));sel.value=state.country;el.append(sel);for(const v of legacy.filter(x=>x.code===state.country).sort((a,b)=>b.year-a.year)){el.append(h('details',{class:'panel'},h('summary',null,v.year+' · '+v.competition+' · '+v.rows.length+' 人'),h('div',{class:'hint'},v.coach),h('a',{href:v.source,target:'_blank',rel:'noopener'},'查看来源名单'),...v.rows.map(r=>h('div',{class:'hint'},(r[1]||r[0])+' · '+r[3]+' · '+(v.year-r[2])+'岁 · '+r[4]))));}}}
  }
  root.append(el);draw();
 }
 NX.OperationsUI={open,names};
})(globalThis.NX=globalThis.NX||{});
