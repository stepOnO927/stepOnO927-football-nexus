
// Render inside the existing career shell. No DOM work in workers.
(function(NX){
const G=NX.Glory;
G.screen=function(w,c){
 const {h,toast,sel}=NX.UI,g=G.state(w),money=NX.U.money;
 const root=h('div',{class:'col'}),body=h('div',{class:'col'});
 const terms={};
 let timer=null;
 let page=0,term='',years=3,bonus=0,sell=0,locked=false;
 const panel=(title,...kids)=>h('section',{class:'panel col'},h('h3',null,title),...kids);
 const row=(...kids)=>h('div',{class:'row',style:{flexWrap:'wrap',gap:'8px'}},...kids);
 const txt=t=>h('div',{class:'dim'},t);
 const btn=(label,fn,off=false)=>h('button',{class:'btn',disabled:off,onclick:async()=>{
   if(locked)return;locked=true;
   try{const msg=await fn();if(typeof msg==='string')toast(msg);if(NX.UI.Settings.autosave)await NX.Save.autosave(w)}
   catch(e){toast(String(e.message||e),'bad')}finally{locked=false;draw()}
 }},label);
 const choose=(items,v,fn)=>sel(...items.map(x=>[String(x),String(x)]))(String(v),x=>fn(+x));
 const idSelect=(arr,v,fn)=>sel(['','请选择'],...arr.map(p=>[p.id,p.name+' · '+p.age]))(v||'',fn);
 const tabs=['管理团队','球探与签约','青训与名宿','看台与议会','比赛情报','历史与分支'];
 function pause(){if(timer!==null)clearInterval(timer);timer=null}
 function toggleClock(){
   if(timer!==null){pause();return '已暂停'}
   if(!NX.Classic.windows(w).some(x=>x[1]===w.week))return '仅限转会窗最后一周';
   const week=w.week,year=w.year;
   if(g.clock?.key===year+'-'+week&&!g.clock.hours)return '截止日已结束';
   timer=setInterval(()=>{
     if(!root.isConnected||page!==1||w.week!==week||w.year!==year||NX.UI.App.w!==w){pause();return}
     if(locked||document.hidden)return;
     G.tick(w,1);if(!g.clock?.hours)pause();
     draw();
   },10000);
   return '每 10 秒推进一小时，离开本页自动暂停';
 }
 function draw(){
   body.replaceChildren();
   const add=(...kids)=>body.append(...kids);
   add(row(...tabs.map((t,i)=>h('button',{class:'btn'+(i===page?' primary':''),onclick:()=>{pause();page=i;draw()}},t))));
   if(!page){
     add(panel('本周身份 · '+G.roles[g.role],row(...G.roles.map((x,i)=>btn(x,()=>{g.role=i},i===g.role))),
       txt('老板保留经营权。球探总监考察费用降低 25%，经纪人代表佣金率降低两个百分点。主教练可申请晋升。'),
       row('教练履历 · '+G.jobs[g.career],'信任 '+g.trust,'经验 '+g.xp,btn('申请晋升',()=>{g.career++;g.xp-=15},g.role!==1||g.trust<55||g.xp<15||g.career>=4)),
       txt('晋升需要 55 信任和 15 经验。信任跌至 20 以下将被撤职。')));
     add(panel('赛季挑战',g.challenge?txt(G.challenges[g.challenge.id]+' · '+g.challenge.played+' 场 · '+(g.challenge.failed?'已失利':'进行中')):
       row(...G.challenges.map((t,i)=>btn(t,()=>{g.challenge={year:w.year,id:i,cash:c.money,played:0,sample:0,pos:0,failed:false}}))),
       txt('从接受起至季末，至少参赛一次。依次为免转会费、首发不超过 21 岁、首发至少 32 岁、现金增加、平均控球低于 40% 并夺联赛冠军、首发全本国籍。其余为联赛不败、德比全胜、不签 80+ 球员、场均失球不超过 0.75、U21 首发首秀、联赛与杯赛双冠。')));
   }else if(page===1){
     const list=h('div',{class:'col'});
     function search(){
       list.replaceChildren();
       const pool=Object.values(w.players).filter(p=>!p.retired&&!p.loan&&!p.youth&&p.club!==c.id&&(term?(p.name+' '+p.pos+' '+p.natCn+' '+(w.clubs[p.club]?.name||'自由身')).toLowerCase().includes(term.toLowerCase()):p.discovery||g.scouts[p.id]));
       pool.sort((a,b)=>(g.scouts[b.id]||0)-(g.scouts[a.id]||0));
       list.append(txt(pool.length+' 名候选人 · 显示前 12 名'));
       for(const p of pool.slice(0,12)){
         const q=G.quote(w,p),k=g.scouts[p.id]||0;
         list.append(panel(p.name+' · '+p.age+' · '+p.pos+' · '+(w.clubs[p.club]?.name||'自由身'),
         txt(p.natCn+' / '+G.report(w,p)+' / 经纪人 '+p.agent+' · 关系 '+(g.agents[p.agent]??50)),
         txt('媒体估值 '+money(q.estimate)+' · 转会费 '+money(q.fee)+' · 周薪 '+money(q.wage)+' · 签字费 '+money(q.signOn)+' · 佣金 '+money(q.commission)),
         row(btn(k===3?'已完成考察':'考察 '+money((k+1)*(g.role===2?7500:10000)),()=>G.scout(w,p),k===3),
           btn('按所选条款签约',()=>G.bid(w,p,years,bonus,sell,terms)))));
       }
     }
     add(panel('谈判桌 · 预算 '+money(c.money),g.pool?txt('新增球员库 · '+g.pool+' 人'):btn('为旧存档补充 240 人',()=>G.seed(w)),
       row('年限',choose([1,2,3,4,5],years,v=>years=v),'进球奖',choose([0,5000,20000],bonus,v=>bonus=v),'二转 %',choose([0,10,20],sell*100,v=>sell=v/100)),
       row(...Object.entries({release:'解约金为身价 1.4 倍',buyback:'原队可按 1.5 倍回购',title:'冠军奖 5 万',relegation:'降级解约'}).map(([key,name])=>h('label',null,h('input',{type:'checkbox',checked:terms[key],onchange:e=>terms[key]=e.target.checked}),name))),
       txt('默认展示新增球员和关注对象。报价获双方接受后立即签约，球员角色为轮换。'),
       row(btn(timer===null?'启动倒计时':'暂停倒计时',toggleClock),btn('截止日推进 3 小时',()=>G.tick(w),timer!==null),txt(g.clock?.key===w.year+'-'+w.week?'余 '+g.clock.hours+' 小时':'转会窗最后一周可用')),
       h('input',{value:term,placeholder:'搜索姓名、位置、俱乐部或国家',oninput:e=>{term=e.target.value.trim();search()}})),list);search();
   }else if(page===2){
     const pool=c.youth.concat(c.squad).map(id=>w.players[id]).filter(Boolean);
     const school=G.academy(w);
     add(panel('地区青训 · U15',txt('每四周参加交流赛。技术训练加快成长，比赛训练提升当场表现。14 至 16 岁可以注册进梯队。'),
       ...school.kids.map(k=>row(k.name+' · '+(w.year-k.birth)+' 岁 '+k.pos+' / '+k.height+' cm / 进度 '+k.form,
       btn('侧重'+k.focus,()=>{k.focus=k.focus==='技术'?'比赛':'技术'}),btn('注册 · 2.5万',()=>G.register(w,k),w.year-k.birth<14))),
       ...school.games.map(txt)));
     add(panel('师徒计划 · 每四周训练一次',row('导师',idSelect(pool.filter(p=>p.age>=28),g.mentor,v=>g.mentor=v),'学员',idSelect(pool.filter(p=>p.age<=21),g.pupil,v=>g.pupil=v)),btn('确认带教',()=> '已保存师徒安排')),
       panel('退役纪念册',txt(g.hired?'青训顾问 · '+g.hired:'可聘任一名退役旧将，每四周提升首位青训球员士气。'),
       ...g.alumni.map(p=>h('details',null,h('summary',null,p.name+' · '+(p.honors||0)+' 项荣誉 · 查看生涯'),...(p.clubs||[]).map(txt),row(p.year+' · '+p.name+' / '+p.apps+' 场 '+p.goals+' 球 '+p.assists+' 助攻 · '+p.job,btn('聘任为顾问 · 5万',()=>{if(!G.spend(w,50000))return '资金不足';g.hired=p.name},g.hired===p.name))))));
   }else if(page===3){
     add(panel('球迷满意度',row(...['传统','战绩','青年','进攻'].map((n,i)=>n+' '+g.fans[i]+'/100')),txt('德比、赛果、年轻首发与进球影响球迷规模。')),
     panel('联赛提案 · 季末表决',row(...['弃权','青训设施升级','小俱乐部补助'].map((n,i)=>btn(n,()=>{g.policy=i},g.policy===i)))));
     if(g.case)add(panel(['匿名泄密','更衣室抗议','票价争议'][g.case.type],txt('两周内未回应视为搁置。'),row(btn('独立调查 · 3万',()=>G.resolve(w,true)),btn('搁置',()=>G.resolve(w,false)))));
   }else if(page===4){
     add(panel('对手档案 · 最近战术倾向',txt('根据已结束比赛更新。高压时寻找长传出口，高位时增加直塞，重点限制近期射手。'),...Object.entries(g.reports).filter(([id])=>id!==c.id&&w.clubs[id]?.league===c.league).map(([id,r])=>txt(w.clubs[id].name+' · '+r.games+' 场 / 压迫 '+r.press+' / 防线 '+r.line+' / 左路 '+Math.round((r.left??.5)*100)+'% / 纵向 '+Math.round((r.direct??.3)*100)+'% / '+(w.players[r.star]?.name||'暂无射手记录')))),
       panel('鹰眼 · 门线复核',txt('正值表示整球越线，进球仍须通过 VAR。快速结算没有射门轨迹。'),...g.line.map(txt)));
   }else{
     add(panel('平行世界',txt('创建独立手动存档，从读档菜单进入。当前生涯保留。'),btn('保存新分支',async()=>{const b=G.branch(w,Date.now().toString(36));await NX.Save.save(b,null,b.name,'manual');return '已保存 '+b.name})),
     panel('联赛声望',...w.leagues.map(l=>txt(l.name+' · '+(g.leagues[l.id]??50)))),
     panel('历届冠军',...g.record.map(x=>txt(x.year+' · '+x.champions.join(' / ')+' · 本队现金 '+money(x.money)+' / 球迷 '+x.fans))));
   }
   add(panel('生涯纪事',...(g.book.length?g.book.slice(0,page===5?60:5).map(txt):[txt('转会、退役与联赛决议将在这里记录。')])));
 }
 root.append(body);draw();return root;
};
})(globalThis.NX);
