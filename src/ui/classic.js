// Classic-mode navigation and original European competition presentation.
(function (NX) {
  'use strict';
  const {h,go,toast,sel,face,badge}=NX.UI,E=NX.Europe,C=NX.Classic;
  const finalBackground='radial-gradient(ellipse at 50% 0%,#3d598b,transparent 60%),radial-gradient(circle at 100% 0%,#7b6536,transparent 44%),#0d1934';
  const nav=(items,selected,cb)=>h('nav',{class:'row wrap classic-tabs'},items.map(([key,title])=>
    h('button',{class:'btn sm '+(key===selected?'primary':''),type:'button','aria-pressed':String(key===selected),onclick:()=>cb(key)},title)));
  const button=(label,fn,primary=true)=>h('button',{class:'btn sm '+(primary?'primary':''),type:'button',onclick:fn},label);
  const week=n=>`第 ${n} 周`;
  const flag=id=>NX.Nation.BY[id]?.flag||'';
  const nationName=id=>NX.Nation.BY[id]?.name||id;
  const clubName=(w,id)=>w.clubs[id]?.name||'待定';
  function club(w,id,size=20) {return h('span',{class:'euro-team'},id&&w.clubs[id]?badge(w.clubs[id],size):null,clubName(w,id));}
  function date(w,n,kind,slot=0) {
    const d=new Date(Date.UTC(w.year,7,1+7*n+(kind==='europe'?2:kind==='cup'?3:kind==='national'?1+slot*3:5)));
    return `${d.getUTCMonth()+1}月${d.getUTCDate()}日`;
  }
  function calendar(w) {
    const pane=h('div',{class:'col classic-calendar'},h('h2',null,'统一赛季日历'));
    const select=h('select',{'aria-label':'日历赛事筛选'},...Object.entries({all:'所有赛事',league:'国内联赛',europe:'欧冠',national:'国家队',cup:'国内杯赛',transfer:'转会窗口'}).map(([k,l])=>h('option',{value:k},l)));
    const body=h('div',{class:'classic-calendar-grid'});
    const fill=()=>{
      body.replaceChildren();
      for(let i=0;i<=C.lastWeek(w);i++){
        const entries=[];
        const add=(type,text)=>{
          if(select.value==='all'||select.value===type)entries.push(h('div',{class:'classic-event','data-kind':type},text));
        };
        for(const f of NX.Season.weekFixtures(w,i)){
          if(f.home===w.userClub||f.away===w.userClub)add(f.comp=== 'continental'?'europe':f.comp,date(w,i,f.comp)+' · '+NX.Season.fixtureName(f,i)+' · '+clubName(w,f.home)+' vs '+clubName(w,f.away));
        }
        for(const f of (w.nation?.fixtures||[]).filter(f=>f.week===i))add('national',date(w,i,'national',f.k)+' · '+nationName(f.home)+' vs '+nationName(f.away));
        if(w.classic&&C.intl.includes(i)&&!w.nation?.fixtures.some(f=>f.week===i))add('national','国际比赛窗口 · 主要联赛停赛');
        if(w.classic&&i>=45&&i<=51&&w.nation&&(NX.Nation.isWC(w.year)||NX.Nation.isCont(w.year)))add('national','夏季国家队正赛窗口');
        if(C.windows(w).some(([a,b])=>i===a||i===b))add('transfer','转会窗口 · '+(C.windows(w).some(([a])=>a===i)?'开启':'最后一周'));
        if(entries.length)body.append(h('section',{class:'panel col'},h('strong',null,week(i)+(i===w.week?' · 当前':'')),entries));
      }
    };
    select.addEventListener('change',fill);pane.append(select,body);fill();return pane;
  }
  function standings(w,e) {
    return h('div',{class:'euro-groups'},e.groups.map((_,i)=>h('section',{class:'euro-card'},h('h3',null,'GROUP '+String.fromCharCode(65+i)),
      h('table',{class:'euro-table'},h('thead',null,h('tr',null,['球队','场','净','积分','近况'].map(k=>h('th',null,k)))),
        h('tbody',null,E.table(e,i).map((r,j)=>h('tr',{class:(j<2?'qualified ':'')+(r.id===w.userClub?'mine':'')},
          h('td',null,club(w,r.id)),h('td',null,r.p),h('td',null,r.gf-r.ga),h('td',null,r.pts),h('td',null,r.form.join(' ')||'—'))))))));
  }
  function bracket(w,e) {
    return h('div',{class:'euro-bracket','aria-label':'欧冠淘汰赛对阵图'},E.labels.map((label,i)=>
      h('section',{class:'euro-column'},h('h3',null,label),(e.rounds[i]||[]).length?e.rounds[i].map(t=>
        h('article',{class:'euro-card euro-tie'},club(w,t.home),club(w,t.away),t.keys.map((key,n)=>{
          const r=e.results[key], f=e.schedule.find(x=>x.key===key);
          return h('small',null,date(w,f.week,'europe')+' · '+(i===3?'单场决胜':n===0?'首回合':'次回合')+' · '+
            (r?clubName(w,r.h)+' '+r.hs+'–'+r.as+' '+clubName(w,r.a)+(r.pens?'（点球 '+r.pens.join('–')+'）':''):'未开赛'));
        }),h('strong',null,t.winner?'总比分 '+t.aggregate.join('–')+' · '+clubName(w,t.winner)+(i===3?'夺冠':'晋级'):'等待对阵结果')))
        :h('p',{class:'dim'},'上一轮结束后抽签'))));
  }
  function euro(w,section='overview') {
    const e=w.season.europe;
    if(!e)return h('div',{class:'panel'},'本赛季继续使用原赛制，经典赛历会在赛季结算后启用。');
    const pane=h('section',{class:'euro-shell','aria-label':'欧洲冠军联赛'},
      h('header',{class:'euro-banner'},h('div',null,'FOOTBALL NEXUS'),h('h2',null,'UEFA Champions League'),h('p',null,`${w.year} / ${w.year+1} · 欧洲冠军联赛`)),
      nav([['overview','欧冠主页'],['groups','小组积分榜'],['fixtures','赛程与结果'],['knockout','淘汰赛'],['players','球员榜'],['news','欧冠新闻'],['history','历史冠军']],
        section,key=>go('career',{tab:'europe',euro:key})));
    const p=h('div',{class:'euro-content'});pane.append(p);
    if(section==='groups'){
      p.append(e.groups.length?standings(w,e):h('div',{class:'euro-card'},'七场资格赛结束后公布 A 至 H 组。'));
    }else if(section==='knockout')p.append(bracket(w,e));
    else if(section==='fixtures'){
      const dates=[...new Set(e.schedule.map(f=>f.week))];
      const matchday=h('select',{'aria-label':'选择欧冠比赛日'},dates.map(d=>h('option',{value:d},date(w,d,'europe'))));
      matchday.value=String(dates.includes(w.week)?w.week:dates.find(d=>d>=w.week)??dates.at(-1));
      const rows=h('div',{class:'euro-fixtures'});
      function fill(){
        rows.replaceChildren(...e.schedule.filter(f=>f.week===Number(matchday.value)).map(f=>{
          const r=e.results[f.key],owned=f.home===w.userClub||f.away===w.userClub;
          return h('article',{class:'euro-card euro-match '+(owned?'mine':'')},h('small',null,E.fixtureName(f)),
            h('div',{class:'row between wrap'},club(w,f.home),h('strong',null,r?r.hs+'–'+r.as:'VS'),club(w,f.away)),
            r?.pens?h('small',null,'点球 '+r.pens.join('–')):null,
            !r&&owned&&f.week===w.week?button('快速模拟',()=>NX.UI.playCareerFixture(f,'ai')):null);
        }));
      }
      matchday.addEventListener('change',fill);p.append(matchday,rows);fill();
    }else if(section==='players'){
      const data=Object.entries(e.stats).filter(([id,x])=>w.players[id]&&x.apps);
      for(const [label,value,filter] of [['射手榜',x=>x.goals,()=>true],['助攻榜',x=>x.assists,()=>true],['表现榜',x=>x.rating/x.apps,x=>x.apps>=2]]){
        p.append(h('section',{class:'euro-card'},h('h3',null,label),
          data.filter(([,x])=>filter(x)).sort((a,b)=>value(b[1])-value(a[1])).slice(0,11).map(([id,x])=>
            h('div',{class:'row between wrap'},button(w.players[id].name,()=>NX.UI.showPlayer(w.players[id],w),false),club(w,x.club),
              h('strong',null,Number.isInteger(value(x))?value(x):value(x).toFixed(2))))));
      }
    }else if(section==='news'){
      p.append(w.news.filter(n=>n.type==='europe').map(n=>h('article',{class:'euro-card'},h('h3',null,n.title),h('p',null,n.body))));
    }else if(section==='history'){
      const history=w.history.seasons.filter(s=>s.europe?.winner).slice().reverse();
      p.append(history.length?history.map(s=>{
        const star=Object.entries(s.europe.stats).sort((a,b)=>b[1].goals-a[1].goals)[0];
        const final=s.europe.finalResult, name=id=>s.europe.playerNames?.[id]||w.players[id]?.name||'历史球员';
        return h('section',{class:'euro-card'},h('h3',null,s.year+' · 欧冠冠军'),club(w,s.europe.winner,30),
          final?h('p',null,clubName(w,final.h)+' '+final.hs+'–'+final.as+' '+clubName(w,final.a)+(final.pens?' · 点球 '+final.pens.join('–'):'')):null,
          star?h('p',null,'金靴 '+name(star[0])+' · '+star[1].goals+' 球'):null,
          s.europe.xi?.length?h('p',null,'赛季最佳阵容 '+s.europe.xi.map(name).join('、')):null);
      }):h('div',{class:'euro-card'},'冠军将永久记录在赛季历史。'));
    }else {
      const final=e.rounds[3]?.[0];
      const next=e.schedule.find(f=>f.week>=w.week&&!e.results[f.key]&&(f.home===w.userClub||f.away===w.userClub))||e.schedule.find(f=>f.week>=w.week&&!e.results[f.key]);
      const played=Object.values(e.results).filter(r=>r.h===w.userClub||r.a===w.userClub),last=played.at(-1);
      p.append(h('div',{class:'competition-home'},kpi('本队欧冠场次',played.length),kpi('本队胜场',played.filter(r=>r.winner===w.userClub).length),kpi('真实正赛球队',(e.entrants.length?e.entrants:e.domestic).filter(id=>w.clubs[id]?.real).length+'/'+(e.entrants.length||e.domestic.length)),kpi('正赛进度',Object.keys(e.results).length+'/'+e.schedule.length)));
      if(next)p.append(h('section',{class:'panel col'},h('h3',null,'下一比赛日 · '+E.fixtureName(next)),h('div',{class:'competition-match'},h('div',{class:'team'},club(w,next.home,40)),h('div',{class:'score'},'VS'),h('div',{class:'team'},club(w,next.away,40))),next.week===w.week&&(next.home===w.userClub||next.away===w.userClub)?button('快速模拟',()=>NX.UI.playCareerFixture(next,'ai')):null));
      if(last)p.append(h('section',{class:'panel col'},h('h3',null,'上一场欧冠赛果'),h('div',{class:'competition-match'},h('div',{class:'team'},club(w,last.h,36)),h('div',{class:'score'},last.hs+' – '+last.as),h('div',{class:'team'},club(w,last.a,36)))));
      p.append(h('section',{class:'euro-card',style:final?{background:finalBackground}:null},h('h3',null,e.winner?'🏆 '+clubName(w,e.winner):final?'决赛 · 中立球场':'欧洲冠军联赛'),
        final?h('div',{class:'row between wrap'},club(w,final.home,36),h('b',null,final.aggregate?.join('–')||'VS'),club(w,final.away,36)):null,
        h('p',null,next?'下一比赛日 '+date(w,next.week,'europe')+' · '+E.fixtureName(next):'本阶段赛果已全部确认。'),
        h('p',null,`联赛直通 ${e.domestic.length} 队 · 正赛名单 ${e.entrants.length||'待资格赛'}`),
        h('p',{class:'hint'},'欧冠仅快速模拟 · 历史正赛俱乐部 '+NX.HeritageData.entries.length+' 家。'),!w.classic.heritage082?h('p',{class:'hint'},'旧存档将在下一赛季完整加入新增真实俱乐部，保留本赛季赛果。'):null,h('p',{class:'hint'},E.realCount(w,e.entrants.length?e.entrants:e.domestic)<20?'旧赛季保留已开始的赛事；下一新赛季启用真实球队20席保障。':'真实球队至少20席 · 成绩优先，必要时按排名补足；自建球队正常竞争。'),
        button('查看全部比赛日',()=>go('career',{tab:'europe',euro:'fixtures'}))));
      if(e.winner)p.append(h('section',{class:'euro-card',style:{background:finalBackground}},h('h3',null,'赛季欧冠最佳阵容'),
        h('ol',{style:{columns:'2',columnGap:'24px'}},E.bestXI(w,e).map(id=>h('li',null,w.players[id].name,' · ',w.players[id].pos)))));
      if(final)p.append(h('div',{class:'euro-groups'},[final.home,final.away].map(id=>{
        const results=Object.values(e.results).filter(r=>r.h===id||r.a===id);
        const star=Object.entries(e.stats).filter(([,x])=>x.club===id).sort((a,b)=>b[1].goals-a[1].goals||b[1].assists-a[1].assists)[0];
        const duels=w.history.seasons.flatMap(s=>s.results||[]).filter(r=>(r.h===id&&r.a===(id===final.home?final.away:final.home))||(r.a===id&&r.h===(id===final.home?final.away:final.home)));
        return h('section',{class:'euro-card'},h('h3',null,clubName(w,id)+' · 晋级历程'),
          h('p',null,'已赛 '+results.length+' 场 · '+results.filter(r=>r.winner===id).length+' 场获胜 · 历史交锋 '+duels.length+' 场'),
          star?h('p',null,'关键球员 '+(w.players[star[0]]?.name||'—')+' · '+star[1].goals+' 球'):null,
          h('p',null,'拟首发 '+w.clubs[id].lineup.slots.map(pid=>w.players[pid]?.short).filter(Boolean).join('、')));
      })));
      if(e.groups.length&&!e.rounds.length)p.append(standings(w,e));
      if(e.rounds.length)p.append(bracket(w,e));
    }
    return pane;
  }
  let nationalBusy=false;
  async function playNation(w,f) {
    if(nationalBusy)return;
    nationalBusy=true; NX.UI.busy(true,'正在模拟国家队比赛…');
    await new Promise(r=>setTimeout(r,20));
    try{
      const result=C.playNational(w,f==='tour-ai'?'ai':f);
      NX.TheychatUI?.persist(w);
      if(result)toast('比赛结束：'+result.myG+' – '+result.opG,result.myG>result.opG?'good':'');
      go('career',{tab:'national',nt:'home'});
    }catch(e){console.error(e);toast('国家队比赛失败：'+e.message,'bad');}
    finally{nationalBusy=false;NX.UI.busy(false);}
  }
  function tactics(w) {
    const N=w.nation,squad=N.squad.filter(id=>w.players[id]&&!w.players[id].retired);
    const view=NX.Nation.teamClub(w,N.code,squad);
    const save=c=>{N.formation=c.formation;N.tactics=JSON.parse(JSON.stringify(c.tactics));N.lineup=JSON.parse(JSON.stringify(c.lineup));N.captain=c.lineup.captain;N.reactPolicy=c.reactPolicy;N.customFormations=JSON.parse(JSON.stringify(c.customFormations||{}));N.tacticsSaved=JSON.parse(JSON.stringify(c.tacticsSaved||[]));NX.TheychatUI?.persist(w);};
    const refresh=()=>w.classic?go('career',{tab:'national',nt:'tactics'}):go('national',{tab:'tactics'});
    return h('div',{class:'col'},h('div',{class:'competition-header'},h('h2',null,'国家队阵容与战术'),NX.UI.field('集训计划',sel(['recovery','恢复与体能'],['tactical','战术合练'],['technical','技术训练'],['language','战术口令合练'])(N.training||'tactical',v=>{N.training=v;NX.TheychatUI?.persist(w);}))),
      NX.UI.syncPanel(w,view,N),
      NX.UI.lineupEditor(w,view,null,{onChange:save,onRefresh:refresh}));
  }
  const kpi=(label,value)=>h('div',{class:'panel'},h('div',{class:'kpi-l'},label),h('div',{class:'kpi'},String(value)));
  function nationHome(w,N,f){
    const S=N.stats||{},last=(N.results||[])[0];
    const recent=(N.fixtures||[]).filter(x=>x.done).slice(-3).reverse();
    return h('div',{class:'col'},h('div',{class:'competition-home'},kpi('FIFA 世界排名','#'+NX.Nation.rankOf(w,N.code)),kpi('首发实力',NX.Nation.strengthOf(w,N.squad).toFixed(1)),kpi('胜 / 平 / 负',(S.won||0)+' / '+(S.drawn||0)+' / '+(S.lost||0)),kpi('进球 / 失球',(S.gf||0)+' / '+(S.ga||0))),
      h('section',{class:'panel col'},h('h3',null,'本周国家队比赛'),f&&typeof f==='object'?h('div',{class:'competition-match'},h('div',{class:'team'},flag(f.home),' ',nationName(f.home)),h('div',{class:'score'},'VS'),h('div',{class:'team'},flag(f.away),' ',nationName(f.away))):h('div',{class:'hint'},f?'国际赛事正在推进':'本周没有待进行的国家队比赛'),
      f?button('快速模拟国家队比赛',()=>playNation(w,f)):button('推进至下一国家队比赛日',()=>NX.UI.advanceToNational())),
      last?h('section',{class:'panel col'},h('h3',null,'上一场国家队赛果'),h('div',{class:'competition-match'},h('div',{class:'team'},flag(N.code)+' '+nationName(N.code)),h('div',{class:'score'},last.gf+' – '+last.ga),h('div',{class:'team'},flag(last.opp)+' '+nationName(last.opp)))):null,
      h('div',{class:'panel col'},h('h3',null,'最新赛程与赛事'),(N.fixtures||[]).filter(x=>!x.done&&x.week>=w.week).slice(0,5).map(x=>h('div',{class:'row between'},h('span',null,week(x.week)),h('b',null,flag(x.home)+' '+nationName(x.home)+' VS '+flag(x.away)+' '+nationName(x.away)))),
      button('查看完整赛程',()=>go('career',{tab:'national',nt:'fixtures'}),false)),
      NX.UI.nationalContent(w,'home',{embedded:true}));
  }
  function historicSquad(w){
    const N=w.nation,rows=NX.Nation.historicVersions(N.code);
    if(!rows.length)return h('div',{class:'hint'},'尚未收录该国家队历史名单。');
    const select=h('select',{'aria-label':'历史国家队名单'},rows.map((r,i)=>h('option',{value:i},r.year+' · '+r.rows.length+' 位来源球员')));
    const status=h('p',{class:'hint'},'');
    const refresh=()=>{const r=rows[+select.value];status.textContent=r?.source||'';};select.addEventListener('change',refresh);refresh();
    return h('div',{class:'panel col'},h('h3',null,'历史国家队征召'),h('p',{class:'hint'},'使用真实历史名单；已在世界中的球员保留现有年龄与合同，新增身份只加入自由市场。无法征召者由现有名单补位。'),select,status,button('应用历史阵容',async()=>{const r=rows[+select.value];if(!r||!await NX.UI.confirm('替换国家队征召名单？不会修改俱乐部阵容。','应用历史名单'))return;const x=NX.Nation.selectHistoric(w,r.year,r.source);toast(x.ok?'历史名单匹配 '+x.matched+'/'+x.total+' 位':x.why,x.ok?'good':'bad');if(x.ok){NX.TheychatUI.persist(w);go('career',{tab:'national',nt:'tactics'});}}),N.historicSelection?h('div',{class:'hint'},'当前历史征召：'+N.historicSelection.year+' · '+N.historicSelection.matched+'/'+N.historicSelection.total+' 位来源球员'):null);
  }
  function national(w,tab='home') {
    if(!w.nation){
      const picker=NX.UI.countryPicker(NX.Nation.RAW.map(n=>[n.code,n.flag+' '+n.name,NX.Nation.CONF_CN[n.conf],n.code]),NX.Nation.RAW[0].code,'申请国家队');
      const selector=picker.select;
      const details=h('p',{class:'hint'});
      const refresh=()=>{const o=C.position(w,picker.value()),ids=NX.Nation.aiSquad(w,picker.value());details.textContent=`足协审核 ${o.score}／要求 ${o.threshold} · 周薪 ${NX.U.money(o.salary)} · 首发实力 ${NX.Nation.strengthOf(w,ids).toFixed(1)} · 真实球员 ${ids.filter(id=>w.players[id].real).length}/${ids.length} · 战术偏好 ${NX.Tactics.TEMPLATES[o.preference]?.name||o.preference}`;};
      selector.addEventListener('change',refresh);refresh();
      const result=r=>{if(r.why)toast(r.why,'bad');else {NX.TheychatUI.persist(w);go('career',{tab:'national'});}};
      return h('section',{class:'panel col'},h('h2',null,'国家队管理'),h('p',null,'可保留俱乐部职位并申请国家队主教练。'),
        w.nationalInvitation?button('接受 '+nationName(w.nationalInvitation.code)+' 邀请',()=>result(C.appoint(w,w.nationalInvitation.code))):null,
        picker.root,details,button('申请国家队职位',()=>result(C.apply(w,picker.value()))),
        ...Object.values(w.nationalHistory||{}).map(N=>h('div',{class:'panel'},flag(N.code)+' '+nationName(N.code)+' · '+N.stats.played+' 场 · '+N.trophies.length+' 座奖杯')));
    }
    const N=w.nation; C.prepareInternational(w); const f=C.nationalFixture(w);
    return h('section',{class:'col classical-national'},h('div',{class:'panel col'},h('div',{class:'competition-header'},h('h2',null,flag(N.code)+' '+nationName(N.code)+'国家队'),
      button('辞去职位',async()=>{if(await NX.UI.confirm('保留俱乐部职位并离开国家队？','辞去国家队职位')){C.leave(w,'你辞去国家队职位');NX.TheychatUI.persist(w);go('career',{tab:'national'});}},false)),
      h('p',{class:'hint'},'真实球员 '+N.squad.filter(id=>w.players[id]?.real).length+'/'+N.squad.length+' · '+(N.contract?'合同至 '+N.contract.until+' · 周薪 '+NX.U.money(N.contract.salary):'主教练'))),
      nav(NX.UI.nationalTabs,tab,nt=>go('career',{tab:'national',nt})),
      tab==='home'?nationHome(w,N,f):tab==='tactics'?tactics(w):h('div',{class:'col'},tab==='squad'?historicSquad(w):null,NX.UI.nationalContent(w,tab)));
  }
  function live(w,f,data,S,mount) {
    const now=Math.floor(S.minute), lines=[];
    for(const {f:other,S:match,events} of data){
      let hs=0,as=0;
      for(const event of (match?.events||events).filter(g=>(!match||g.type==='goal')&&(g.minute??g.min)<=now)){
        if((event.side??event.team)===0)hs++;else as++;
        lines.push([event.minute??event.min,clubName(w,other.home)+' '+hs+'–'+as+' '+clubName(w,other.away)]);
      }
    }
    const rows=E.liveTable(w,f,data,S,now);
    const place=rows.findIndex(r=>r.id===w.userClub);
    mount.replaceChildren(...(rows.length?[h('strong',{class:place>=2?'warn':'good'},'即时小组排名 '+(place+1)+' · '+(place>=2?'当前出线区外':'当前在出线区')),
      h('div',{class:'euro-live-rank'},rows.map(r=>h('div',null,club(w,r.id),' '+r.pts+' 分')))]:[]),
      ...lines.sort((a,b)=>b[0]-a[0]).slice(0,9).map(([min,text])=>h('div',null,min+"′ "+text)),
      ...(!lines.length?[h('p',{class:'dim'},'同一比赛日的进球将随比赛时间出现。')]:[]));
  }
  async function migrate(w) {
    const app=NX.UI.App;
    if(app.w!==w||!w.classicPending)return;
    if(!await NX.UI.confirm('提前切换会归档当前赛程和比分，并从同一年的经典赛季第 0 周开始。俱乐部资产与国家队履历将保留。','先备份并切换'))return;
    if(app.w!==w)return;
    const owner=NX.Account.current()?.user;
    NX.UI.busy(true,'正在备份并重建赛历…',.4);
    try {
      const backup=NX.Save.makeRecord(w,app.saveId||'classic-before-'+w.seed,w.name);
      await NX.Save.backup(backup,'classic-transition');
      if(app.w!==w||NX.Account.current()?.user!==owner)return;
      const candidate=C.migrateNow(w);
      const saved=await NX.Save.save(candidate,app.saveId,candidate.name);
      if(app.w!==w||NX.Account.current()?.user!==owner)return;
      app.saveId=saved.id;app.w=candidate;
      go('career',{tab:'home'});
      toast('旧赛程已归档，经典赛季已开始','good');
    }catch(e){toast('切换失败：'+e.message,'bad');}
    finally{NX.UI.busy(false);}
  }
  NX.ClassicUI={calendar,euro,national,tactics,playNation,live,date,migrate,finalBackground};
})(globalThis.NX = globalThis.NX || {});

