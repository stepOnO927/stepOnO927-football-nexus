// 生涯模式：俱乐部经营中枢
(function (NX) {
  'use strict';
  const { h, App, Screens, go, refresh, toast, modal, confirm, prompt, busy, nextFrame, Settings, ovrBadge, face, badge, dataTable, stat, skillChip, sel } = NX.UI;
  const U = NX.U, M = NX.M;
  const TABS = [['home', '俱乐部管理', '◉'], ['glory','荣耀的代价','◆'], ['national', '国家队管理', '⚑'], ['europe', '欧洲冠军联赛', '★'], ['calendar', '赛季日历', '▦'], ['squad', '一线队', '☰'], ['lineup', '阵容与战术', '⚑'], ['market', '球员市场', '⇄'], ['staff', '管理层', '♟'], ['dressing','更衣室','◈'], ['press','新闻发布会','🎙'], ['youth', '青训学院', '✦'], ['training', '训练中心', '⚡'], ['facilities', '设施建设', '▣'], ['finance', '财政', '€'], ['league', '联赛与杯赛', '♛'], ['news', 'NEXUS NEWS', '✉'], ['inbox', '收件箱', '!'], ['history', '历史档案', '⌛'], ['backroom', '幕后交易', '☠'], ['system', '存档与系统', '⚙']];
  const uc = () => App.w.clubs[App.w.userClub];
  const pname = (w, id) => (w.players[id] || {}).name || '—';
  async function saveNow(silent) {
    const w = App.w;
    try { const rec = await NX.Save.save(w, App.saveId, w.name); App.saveId = rec.id; if (!silent || rec.syncPending) toast(rec.syncPending ? '已保存在当前浏览器，联网后同步' : (NX.Account.configured ? '已保存到云端' : '已保存到当前浏览器'), 'good'); return true; } catch (e) { toast('保存失败：' + e.message, 'bad'); return false; }
  }
  async function autosave() { if (!Settings.autosave) return; try { await NX.Save.autosave(App.w); } catch (e) { /* 自动存档失败不打断游戏 */ } }
  Screens.career = (params) => {
    const w = App.w; if (!w) { setTimeout(() => go('menu')); return h('div'); }
    const c = uc(); const tab = params.tab || 'home';
    const inboxN = NX.Theychat.mailUnread(w);
    const side = h('div', { class: 'side' },
      h('div', { class: 'club' }, badge(c, 40), h('div', null, h('div', { style: { fontWeight: 800 } }, c.name), h('div', { class: 'dim', style: { fontSize: '11px' } }, `${w.leagues.find(l => l.id === c.league).name}`))),
      h('input',{class:'fn-filter',type:'search',placeholder:'查找功能', 'aria-label':'查找功能',oninput:e=>{
        for(const el of side.querySelectorAll('button.navi'))el.hidden=!el.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase());
      }}),
      TABS.filter(([k]) => w.classic || w.classicPending || !['national','europe','calendar'].includes(k)).map(([k, l, ic]) => h('button', { class: 'navi' + (k === tab ? ' on' : ''), onclick: () => go('career', { tab: k }) }, h('span', { style: { width: '16px', textAlign: 'center' } }, ic), l, k === 'inbox' && inboxN ? h('span', { class: 'badge', 'data-mail-count': '' }, inboxN) : null)),
      h('div', { class: 'grow' }), h('div', { class: 'navi', onclick: () => go('hall') }, '🏆 荣誉殿堂'), h('div', { class: 'navi', onclick: async () => { if (await saveNow(true)) { App.w = null; go('menu'); } } }, '⏏ 保存并返回主菜单'));
    const winOpen = NX.Season.inWindow(w);
    const top = h('div', { class: 'topbar' }, h('div', { class: 'mono' }, `${w.year} 赛季 · 第 ${w.week} 周${w.weekDay ? ' · 周' + '一二三四五六日'[w.weekDay] : ''}`), winOpen ? h('span', { class: 'tag good' }, '转会窗口开启') : h('span', { class: 'tag' }, '转会窗口关闭'),
      h('div', { class: 'grow' }), h('span', null, '俱乐部资金 ', h('b', { class: c.money < 0 ? 'bad' : 'good' }, U.money(c.money))), NX.Ownership.debt(c) ? h('span', { class: 'warn' }, '债务 ' + U.money(NX.Ownership.debt(c))) : null,
      h('button', { class: 'btn', id: 'phone-btn', onclick: () => NX.Phone.open(w) }, '📱 手机', inboxN ? h('span', { class: 'tag bad', 'data-mail-count': '', style: { marginLeft: '4px' } }, inboxN) : null),
      w.week <= NX.Classic.lastWeek(w) ? h('button', { class: 'btn', onclick: advanceDay }, '推进一天') : null,
      h('button', { class: 'btn primary', onclick: e => advance(e.currentTarget) }, w.week > NX.Classic.lastWeek(w) ? '结算赛季 ▶' : '推进一周 ▶'));
    const content = h('div', { class: 'content' });
    try { content.appendChild((TABS_IMPL[tab] || TABS_IMPL.home)(w, c, params)); } catch (e) { console.error(e); content.appendChild(h('div', { class: 'bad' }, String(e.stack || e))); }
    return h('div', { class: 'screen career' }, side, h('div', { class: 'main' }, top, content));
  };
  // ---------- 周推进 ----------
  async function advanceDay() {
    const w = App.w;
    const mine = NX.Season.dayFixtures(w).some(f => f.home === w.userClub || f.away === w.userClub)
      || w.classic && w.weekDay === 6 && !!NX.Classic.nationalFixture(w);
    if (mine && !await confirm('今天还有你的比赛未进行。是否由系统快速模拟？', '快速模拟')) return;
    NX.Theychat.sync(w);
    const inbox = new Set(w.inbox.map(m => m.id));
    const chat = w.theychat.seq, matchesBefore=w.season.results.length;
    busy(true, '推进比赛日…', 0.5);
    await nextFrame();
    let result;
    try { result = await NX.SeasonWorker?.run(w,'day') || NX.Season.advanceDay(w); }
    catch (error) { toast(error.message, 'bad'); }
    finally { busy(false); }
    if (!result) return;
    await autosave();
    refresh();
    const scores=w.season.results.slice(matchesBefore).filter(r=>r.h===w.userClub||r.a===w.userClub)
      .map(r=>w.clubs[r.h].short+' '+r.hs+'–'+r.as+' '+w.clubs[r.a].short);
    const received=w.inbox.filter(m=>!inbox.has(m.id)).length;
    const next=NX.Season.dayFixtures(w).some(f=>[f.home,f.away].includes(w.userClub));
    toast([scores.join(' / ')||('今日结算 '+result.results+' 场'),received?'新邮件 '+received+' 封':'',next?'下一天有本队比赛':''].filter(Boolean).join(' · '));
    if (result.weekFinished) NX.Phone.afterWeek(w, inbox, chat);
  }
  async function simulateFixtures(w, fixtures) {
    for (let i = 0; i < fixtures.length; i++) {
      NX.Season.playFixture(w, fixtures[i]);
      if (i % 3 === 2) {
        busy(true, `第 ${w.week} 周比赛 ${i + 1}/${fixtures.length}`, (i + 1) / fixtures.length);
        await nextFrame();
      }
    }
  }
  async function advanceToSeasonEnd() {
    const w = App.w;
    if (w.week > NX.Classic.lastWeek(w)) return advance();
    const required = () => w.inbox.find(m => !m.done && (m.dealKind === 'confirmation' || m.dealKind === 'offer' || m.staffDeal) &&
      (m.staffDeal || NX.LivingWorld.liveFor(w, m.pid).some(o => o.id === m.deal && o.version === m.revision)));
    const pending = required();
    if (pending) { go('career', { tab: 'inbox', mailId: pending.id }); return; }
    if (!await confirm('系统将模拟剩余比赛并在需要处理的转会或员工邮件处暂停。', '快进至赛季末')) return;
    let stop;
    busy(true, '推进赛季…', 0);
    await nextFrame();
    try {
      while (w.week <= NX.Classic.lastWeek(w)) {
        if(!await NX.SeasonWorker?.run(w,'week')){await simulateFixtures(w,NX.Season.pendingFixtures(w));NX.Season.finishWeek(w);}
        stop = required();
        if (stop) break;
        await nextFrame();
      }
    } catch (error) {
      toast(error.message, 'bad');
    } finally { busy(false); }
    await autosave();
    if (stop) go('career', { tab: 'inbox', mailId: stop.id });
    else if (w.week > NX.Classic.lastWeek(w)) await advance();
    else refresh();
  }
  async function advanceToNational(){
    const w=App.w;
    if(!w?.nation||NX.Classic.nationalFixture(w))return;
    if(w.week>NX.Classic.lastWeek(w))return advance();
    if(!await confirm('将正常模拟期间的俱乐部比赛并推进日期，遇到需要处理的合同邮件或下一国家队比赛时停止。','下一国家队比赛日'))return;
    const required=()=>w.inbox.find(m=>!m.done&&(m.staffDeal||(['confirmation','offer'].includes(m.dealKind)&&NX.LivingWorld.liveFor(w,m.pid).some(o=>o.id===m.deal&&o.version===m.revision))));
    let stop=required();
    busy(true,'推进至国际比赛日…',0);
    await nextFrame();
    try{
      for(let i=0;i<=NX.Classic.lastWeek(w)&&w.nation&&w.week<=NX.Classic.lastWeek(w)&&!stop;i++){
        NX.Classic.prepareInternational(w);
        if(NX.Classic.nationalFixture(w))break;
        const before=w.week;
        await simulateFixtures(w,NX.Season.pendingFixtures(w));
        NX.Season.finishWeek(w);
        stop=required();
        if(w.week===before)break;
        await nextFrame();
      }
    }catch(e){console.error(e);toast('推进失败：'+e.message,'bad');}
    finally{busy(false);}
    await autosave();
    if(stop)go('career',{tab:'inbox',mailId:stop.id});
    else go('career',{tab:'national',nt:'home'});
  }
  NX.UI.advanceToNational=advanceToNational;
  async function advance(btn) {
    const w = App.w;
    if (w.week > NX.Classic.lastWeek(w)) {
      busy(true, '赛季结算中：颁奖、升降级、老化、退役、青训招募…', 0.5); await nextFrame();
      try { if(!await NX.SeasonWorker?.run(w,'week'))NX.Season.advanceWeek(w); } catch (e) { console.error(e); toast('结算失败：' + e.message, 'bad'); }
      busy(false); await autosave(); await saveNow(true);
      seasonSummary(w.history.seasons[w.history.seasons.length - 1]);
      return go('career', { tab: 'home' });
    }
    const mine = NX.Season.userFixtures(w);
    const unplayed=mine.length+(NX.Classic.nationalFixture(w)?1:0);
    if (unplayed) { if (!await confirm(`本周还有 ${unplayed} 项你负责的俱乐部或国家队比赛未完成。是否由助理模拟？`, '快速模拟')) return; }
    NX.Theychat.sync(w);
    const chatBefore = w.theychat.seq;
    const ev = w.inbox.filter(m => m.type === 'event' && !m.done); const inbox0 = new Set(w.inbox.map(m => m.id));
    const fx = NX.Season.pendingFixtures(w);
    busy(true, '模拟本周比赛…', 0);
    const t0 = performance.now();
    try { if(!await NX.SeasonWorker?.run(w,'week')){await simulateFixtures(w,fx);NX.Season.finishWeek(w);} }
    catch (error) { busy(false); toast(error.message, 'bad'); return; }
    App.lastWeekMs = Math.round(performance.now() - t0);
    busy(false);
    await autosave();
    go('career', { tab: App.params.tab || 'home' });
    const recap=w.crossroads?.history?.[0];
    if(recap)toast([recap.scores.join(' / ')||'休赛周','第 '+recap.pos+' 名','净收支 '+U.money(recap.cash),recap.events[0]].filter(Boolean).join(' · '));
    if (NX.Phone) NX.Phone.afterWeek(w, inbox0, chatBefore);
    if (w.awards && w.awards[w.year - 1] && !w.awards[w.year - 1]._shown && w.week <= 1 && NX.Universe) { w.awards[w.year - 1]._shown = true; NX.Universe.ceremony(w, w.year - 1); } // 赛季颁奖典礼（可跳过）
  }
  function seasonSummary(s) {
    if (!s) return;
    const w = App.w; const nm = id => (w.clubs[id] || {}).name;
    const myRow = Object.entries(s.tables).map(([lid, t]) => ({ lid, i: t.findIndex(r => r.id === w.userClub) })).find(x => x.i >= 0);
    modal(h('div', { class: 'col', style: { width: '620px' } },
      h('div', { class: 'grid g2' }, h('div', { class: 'panel' }, stat('超级联赛冠军', nm(s.champions.L0))), h('div', { class: 'panel' }, stat('NEXUS 杯', nm(s.cup) || '—'))),
      myRow ? h('div', { class: 'panel' }, stat('你的排名', `${w.leagues.find(l => l.id === myRow.lid).name} 第 ${myRow.i + 1} 名`, myRow.i < 3 ? 'good' : '')) : null,
      ceremony(w,s.year),
      h('div', { class: 'panel' }, h('h3', null, '年度奖项'), Object.entries({ best: '最佳球员', boot: '金靴', young: '最佳年轻球员', gk: '金手套', assist: '助攻王', coach: '最佳教练' }).map(([k, l]) => h('div', { class: 'row between hint' }, h('span', null, l), h('b', null, s.awards[k] ? `${s.awards[k].name}${s.awards[k].v != null ? '（' + s.awards[k].v + '）' : ''}` : '—')))),
      h('div', { class: 'hint' }, `升级：${s.promoted.map(nm).join('、')}　降级：${s.relegated.map(nm).join('、')}`)), { title: `${s.year} 赛季总结` });
  }
  // ---------- 各页面 ----------
  const TABS_IMPL = {glory:(w,c)=>NX.Glory.screen(w,c)};
  TABS_IMPL.dressing=w=>NX.DressingUI.room(w);
  TABS_IMPL.press=w=>NX.DressingUI.press(w);
  const X=NX.Crossroads;
  function meter(value,max){
    return h('progress',{max,value:Math.min(max,value),style:{width:'100%',height:'9px',accentColor:'#27c9a2'}});
  }
  NX.UI.syncPanel=(w,c,owner)=>{
    const a=X.report(w,c);
    const weak=a.rows.filter(r=>r.skill<70).sort((a,b)=>a.skill-b.skill);
    const langs=new Set([a.lang,'英语',...c.squad.map(id=>w.players[id]).filter(Boolean).map(X.native)]);
    return h('details',{class:'panel'},
      h('summary',{style:{cursor:'pointer'}},'场上沟通 · '+a.lang+'  '+a.score+'/100 · '+weak.length+' 人需适应'),
      h('div',{class:'col',style:{marginTop:'12px'}},
        h('label',null,'战术口令 ',h('select',{'aria-label':'战术口令',onchange:e=>{owner.teamLanguage=e.target.value;refresh();}},
          [...langs].map(l=>h('option',{value:l,selected:a.lang===l},l)))),
        h('small',{class:'dim'},'熟练度影响传球和拦截。同语队友可协助翻译，出场和训练能提升熟练度。语言档案为模拟。'),
        a.rows.map(({p,skill,help})=>h('div',{style:{display:'grid',gridTemplateColumns:'minmax(100px,1fr) 1fr auto',gap:'12px',alignItems:'center'}},
          h('span',null,p.name),meter(skill,100),h('small',null,X.native(p)+' · '+skill+(help?' 有翻译':'')))),
        owner===c?h('button',{class:'btn',onclick:()=>{c.languageCoach=!c.languageCoach;refresh();}},c.languageCoach?'停开语言课':'开语言课 · €4,500 / 周'):h('small',null,'选择战术口令合练，每周熟练度 +3。')));
  };
  function sponsorship(w,c){
    const d=X.partner(w,c);
    return h('section',{class:'panel col'},h('h3',null,'董事会议 · '+(d?d.title:'已完成本期议程')),
      c.dividend?h('small',null,'股东分红余额 '+U.money(c.dividend.left)+' · 余 '+c.dividend.weeks+' 周'):null,
      d?h('div',{class:'grid g2'},d.choices.map((o,i)=>h('div',{class:'panel col'},
        h('b',null,o.label),h('small',null,o.info),
        h('button',{class:'btn',disabled:o.blocked,onclick:async()=>{
          if(await confirm(o.label+' · '+o.info+'。确认后本期不能另选。','签署方案')){
            if(App.w===w&&X.decide(w,d.key,i)){refresh();await autosave();}
            else toast('当前条件已改变，请重新查看','bad');
          }
        }},o.blocked?'预算或合同限制':'签署方案')))):null,
      h('small',{class:'dim'},'每四周更新一次，可放弃本期机会。'));
  }
  function campaigns(w,c){
    const a=c.project;
    return h('section',{class:'panel col'},h('h3',null,'商业合作 · 四周挑战'),
      h('div',{class:'fn-ledger'},h('b',null,'品牌信任 '+(c.partnerTrust||0)+' / 5'),h('span',null,'新合同回款 × '+(1+(c.partnerTrust||0)*.04).toFixed(2))),
      h('small',null,'每次达标让后续报价提高 4%，失败则降低 4%。最多上下浮动 20%。'),
      c.partnerHistory?.length?h('details',null,h('summary',null,'履约记录 · '+c.partnerHistory.length+' 份'),c.partnerHistory.map(x=>h('div',{class:'fn-ledger'},x.year+' W'+x.week+' · '+x.name,h('b',null,(x.ok?'达标 ':'未达标 ')+U.money(x.net))))):null,
      c.brandLock?h('b',null,'独家合同生效 · '+c.brandLock+' 周后可签新挑战'):a?[h('b',null,a.name+' · 第 '+a.end+' 周末结算'),meter(a.progress,a.goal),
        h('small',null,a.unit+' '+a.progress+'/'+a.goal+' · 达标回款 '+U.money(a.reward)+' · 球迷 +'+a.fans)]:
      w.week>NX.Classic.lastWeek(w)-3?'本季招募结束，下季重新开放。':
      h('div',{class:'grid g2'},X.choices(w,c).map(o=>h('div',{class:'panel col'},
        h('b',null,o.name),h('span',null,'本周起至第 '+(w.week+3)+' 周末 · '+(o.i===0?'U21（含21岁）出场分钟':o.unit)+' ≥ '+o.goal),
        h('small',null,'达标净赚 '+U.money(o.reward-o.cost)+' · 球迷 +'+o.fans+'，失败损失投入。'),
        h('button',{class:'btn',disabled:c.money<o.cost,onclick:()=>{if(X.sign(w,o.i))refresh();else toast('合作已失效或资金不足','bad');}},'投入 '+U.money(o.cost))))));
  }
  function matchday(w,c,mine){
    const f=mine[0],opp=f&&w.clubs[f.home===c.id?f.away:f.home];
    const team=c.squad.map(id=>w.players[id]).filter(Boolean);
    const missing=c.lineup.slots.filter(id=>!w.players[id]||w.players[id].injury||w.players[id].ban).length;
    const low=team.filter(p=>p.fitness<65&&c.lineup.slots.includes(p.id)).length;
    const promises=team.filter(p=>p.rolePromise&&p.rolePromise.minutes<p.rolePromise.target);
    const jump=tab=>go('career',{tab});
    const line=(name,n,tab)=>h('button',{onclick:()=>jump(tab)},name,h('small',null,n+'  ↗'));
    const end=w.week>NX.Classic.lastWeek(w);
    return h('section',{class:'fn-board'},
      h('div',{class:'fn-game'},h('div',{class:'fn-label'},'MATCHDAY   /   W'+String(w.week).padStart(2,'0')),
        h('h2',null,opp?(f.home===c.id?'主场迎战':'客场挑战')+opp.name:end?'赛季结算':w.week===0?'季前准备':'调整训练与轮换'),
        h('span',null,opp?NX.Season.fixtureName(f,w.week)+' · '+opp.formation:c.name),
        h('div',{class:'row wrap'},f&&!['europe','continental'].includes(f.comp)?
          h('button',{class:'btn primary',onclick:()=>playUser(f,'human')},'进入比赛  →'):
          h('button',{class:'btn primary',onclick:()=>end?advance():jump(f?'lineup':'training')},end?'结算赛季':f?'调整首发':'安排训练'),
          h('button',{class:'btn',onclick:()=>jump(w.classic?'calendar':'league')},'查看赛程'))),
      h('div',{class:'fn-queue'},h('b',null,'本周决策'),
        line('首发检查',missing?missing+' 个位置不可用':low?low+' 人疲劳':'首发齐整','lineup'),
        line('重要邮件',NX.Theychat.mailUnread(w)+' 封未读','inbox'),
        line('出场承诺',promises.length?promises.length+' 人待兑现':'暂无欠缺','squad'),
        line('商务',X.partner(w,c)?'两份方案待选':c.project?c.project.name:'查看财务','finance')));
  }
  function ceremony(w,year){
    const award=w.awards?.[year]?.find(a=>a.id==='ballon');
    if(!award)return null;
    const reveal=h('div',{class:'fn-award'},h('b',null,year+'   /   金球奖候选人'),
      h('div',{class:'row wrap'},[...award.noms].sort((a,b)=>pname(w,a.pid).localeCompare(pname(w,b.pid))).map(n=>h('span',{class:'badge'},pname(w,n.pid)))));
    reveal.append(h('button',{class:'btn',onclick:()=>reveal.replaceChildren(h('small',null,'BALLON D’OR    /    '+year),h('strong',null,pname(w,award.winner.pid)),h('b',null,award.winner.label),h('small',null,award.criteria))},'揭晓得主'));
    return reveal;
  }
  function spotlight(w,c){
    const cards=[],e=w.season.europe;
    const add=(k,v,fn)=>cards.push(h('button',{class:'fn-event',onclick:fn},h('small',null,k),h('b',null,v)));
    if(c.rift)add('更衣室  /  剩余 '+c.rift.remaining+' 周',c.rift.decision?'查看和解进展':'处理位置之争',()=>go('career',{tab:'dressing'}));
    const win=NX.Classic.windows(w).find(([a,b])=>w.week>=a&&w.week<=b);
    if(win)add('转会窗口  /  第 '+win[1]+' 周关闭',win[1]===w.week?'截止周 · 前往市场':'剩余 '+((win[1]-w.week+1)*7-(w.weekDay||0))+' 天',()=>go('career',{tab:'market'}));
    if(e?.groups?.length){
      const g=e.groups.findIndex(ids=>ids.includes(c.id));
      const groups=g<0?e.groups:[e.groups[g],...e.groups.filter((_,i)=>i!==g)];
      add('欧洲冠军联赛  /  小组抽签',g<0?'查看八组签表':'揭晓 '+String.fromCharCode(65+g)+' 组对手',()=>{
        const rows=h('div',{class:'fn-groups'});
        const show=ids=>rows.append(h('section',{class:'fn-draw'},h('b',null,String.fromCharCode(65+e.groups.indexOf(ids))+' 组'),
          ids.map(id=>h('div',{class:id===c.id?'fn-me':''},badge(w.clubs[id],20),w.clubs[id].name))));
        let i=0;
        const next=h('button',{class:'btn primary',onclick:()=>{if(i<groups.length)show(groups[i++]);next.disabled=i>=groups.length;}},'抽出下一组');
        const all=h('button',{class:'btn',onclick:()=>{while(i<groups.length)show(groups[i++]);next.disabled=true;}},'全部揭晓');
        show(groups[i++]);
        modal(h('div',{class:'col',style:{width:'min(740px,82vw)'}},h('div',{class:'row wrap'},next,all),rows),{title:w.year+' 赛季 · 欧冠分组'});
      });
    }
    const year=w.year-1;
    if(w.awards?.[year]?.some(a=>a.id==='ballon'))add('年度荣誉  /  '+year,'重温金球奖',()=>modal(ceremony(w,year),{title:'年度颁奖'}));
    return cards.length?h('div',{class:'fn-events'},cards):null;
  }
  function bulletin(w,c){
    const history=w.crossroads?.history||[],last=history[0],a=c.project;
    const next=[];
    for(let k=w.week;k<=Math.min(w.week+5,NX.Classic.lastWeek(w))&&!next.length;k++)
      for(const f of NX.Season.weekFixtures(w,k))if(!w.season.played[f.key]&&[f.home,f.away].includes(c.id))
        next.push('第 '+k+' 周 '+(f.home===c.id?'主场迎战 ':'客场挑战 ')+w.clubs[f.home===c.id?f.away:f.home].name);
    const line=r=>h('div',{class:'hint'},r.year+' · W'+r.week+'  '+(r.scores.join(' / ')||'休赛')+'  · 第 '+r.pos+' 名 · 净收支 '+U.money(r.cash)+' · 沟通 '+r.score);
    return h('section',{class:'panel col',style:{borderLeft:'3px solid #27c9a2'}},
      h('div',{class:'row between wrap'},h('b',null,next[0]||'查看赛季日历'),
        h('button',{class:'btn',onclick:()=>go('career',{tab:'finance'})},a?a.name+'  '+a.progress+'/'+a.goal+' · W'+a.end+' 截止':'选择商业合作 ↗')),
      a?meter(a.progress,a.goal):null,
      w.matchReplays?.[0]?.trace?.analysis?h('button',{class:'btn',onclick:()=>{
        const r=w.matchReplays[0];modal(h('div',{style:{width:'min(700px,86vw)'}},NX.ReplayUI.board(r.trace,r.trace.analysis,[w.clubs[r.home]?.name,w.clubs[r.away]?.name])),{title:'最近比赛 · 战术复盘'});
      }},'查看最近比赛战术图'):null,
      last?line(last):h('small',null,'先检查首发和替补，前往战术页调整。推进时可委托助理完成比赛。'),
      last?.events.slice(0,2).map(msg=>h('small',null,msg)),
      history.length?h('details',null,h('summary',{style:{cursor:'pointer'}},'近 '+history.length+' 周回顾'),
        history.map(r=>h('div',{style:{padding:'8px 0'}},line(r),r.events.map(msg=>h('div',null,msg))))):null);
  }
  TABS_IMPL.home = (w, c) => {
    const mine = NX.Season.userFixtures(w);
    const L = w.leagues.find(l => l.id === c.league);
    const tb = NX.Season.table(w, L.id); const pos = tb.findIndex(r => r.id === c.id) + 1;
    const nextBox = h('div', { class: 'panel' }, h('h3', null, '本周赛事'));
    if (!mine.length) nextBox.appendChild(h('div', { class: 'dim' }, w.week === 0 ? '季前准备周：转会窗口开启，适合补强阵容与训练。' : w.week > NX.Classic.lastWeek(w) ? '联赛已结束，点击右上角“结算赛季”。' : '本周没有你的比赛（或已完成）。'));
    for (const f of mine) {
      const hc = w.clubs[f.home], ac = w.clubs[f.away];
      const opp = f.home === c.id ? ac : hc;
      nextBox.appendChild(h('div', { class: 'col' },
        h('div', { class: 'row', style: { justifyContent: 'center', gap: '24px', padding: '10px' } }, h('div', { class: 'col', style: { alignItems: 'center' } }, badge(hc, 56), h('b', null, hc.name), h('span', { class: 'dim' }, `实力 ${NX.Club.strength(w, hc)}`)), h('div', { class: 'col', style: { alignItems: 'center' } }, h('div', { class: 'mono cyan' }, NX.Season.fixtureName(f, w.week)), h('div', { style: { fontSize: '28px', fontWeight: 900 } }, 'VS')), h('div', { class: 'col', style: { alignItems: 'center' } }, badge(ac, 56), h('b', null, ac.name), h('span', { class: 'dim' }, `实力 ${NX.Club.strength(w, ac)}`))),
        NX.Club.sr(w, c, 'analyst') >= 55 || NX.Club.sr(w, c, 'assistant') >= 60 ? h('div', { class: 'hint', style: { textAlign: 'center' } }, `助理/分析报告：${opp.name} 惯用 ${opp.formation} · ${NX.Tactics.TEMPLATES[opp.tactics.template] ? NX.Tactics.TEMPLATES[opp.tactics.template].name : '自定义'}，逼抢 ${opp.tactics.press}/5，防线 ${opp.tactics.line}/5。核心：${(opp.lineup && opp.lineup.slots || []).map(id => w.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr).slice(0, 2).map(p => p.name).join('、')}`) : h('div', { class: 'hint', style: { textAlign: 'center' } }, '聘请评分≥55的数据分析师或≥60的助理教练可获得对手分析。'),
        h('div', { class: 'row', style: { justifyContent: 'center' } },
          !['europe','continental'].includes(f.comp)?[h('button', { class: 'btn primary', onclick: () => playUser(f, 'human') }, '⚽ 完整回合制比赛'), h('button', { class: 'btn', onclick: () => playUser(f, 'key') }, '⚡ 关键回合接管'), h('button', { class: 'btn', onclick: () => playUser(f, 'watch') }, '👁 全程观战')]:null, h('button', { class: 'btn', onclick: () => { const S = NX.Season.playFixture(w, f); toast(`快速模拟：${hc.short} ${S.teams[0].score}-${S.teams[1].score} ${ac.short}`); refresh(); } }, '⏩ 快速模拟'))));
    }
    const recent = w.season.results.filter(r => r.h === c.id || r.a === c.id).slice(-5).reverse();
    return h('div', { class: 'col' },
      matchday(w,c,mine),spotlight(w,c),bulletin(w,c),
      h('div', { class: 'grid g4' }, h('div', { class: 'panel' }, stat('联赛排名', pos ? `第 ${pos} 名` : '—')), h('div', { class: 'panel' }, stat('一线队实力', NX.Club.strength(w, c))), h('div', { class: 'panel' }, stat('声望 / 球迷', `${c.reputation} / ${(c.fans / 1000).toFixed(0)}K`)), h('div', { class: 'panel' }, stat('上周净收支', c.fin.week.length ? U.money(c.fin.week[c.fin.week.length - 1].inc - c.fin.week[c.fin.week.length - 1].exp) : '—'))),
      NX.UI.syncPanel(w,c,c), h('div', { class: 'grid g2' }, nextBox,
        h('div', { class: 'col' }, h('div', { class: 'panel' }, h('h3', null, L.name + ' 积分榜（前8）'), miniTable(w, tb.slice(0, 8), c.id)),
          h('div', { class: 'panel' }, h('h3', null, '近期赛果'), recent.length ? recent.map(r => h('div', { class: 'row between hint' }, h('span', null, `${w.clubs[r.h].name} ${r.hs}-${r.as} ${w.clubs[r.a].name}${r.pens ? `（点球 ${r.pens[0]}-${r.pens[1]}）` : ''}`), h('span', { class: 'tag' }, r.comp === 'cup' ? '杯赛' : '联赛'))) : h('div', { class: 'dim' }, '暂无')))),
      h('div', { class: 'panel' }, NX.BossUI.kit(w,c), NX.BossUI.provisions(w,c.id,['academy','training']), h('h3', null, 'NEXUS NEWS 最新'), w.news.slice(0, 6).map(n => h('div', { class: 'hint', style: { padding: '4px 0' } }, h('span', { class: 'tag' }, NX.News.TYPE_CN[n.type] || n.type), ' ', h('b', null, n.title), ' — ', n.body))),
      h('button', { class: 'btn sm', onclick: advanceToSeasonEnd }, '快进至赛季末'),
      App.lastWeekMs ? h('div', { class: 'hint' }, `上次推进一周耗时 ${App.lastWeekMs}ms（含全世界 ${NX.Season.weekFixtures(w, Math.max(1, w.week - 1)).length} 场比赛模拟）`) : null);
  };
  function miniTable(w, rows, me) {
    return h('table', { class: 't' }, h('thead', null, h('tr', null, ['#', '球队', '赛', '胜', '平', '负', '进', '失', '净', '分', '近况'].map(x => h('th', { class: 'nosort' }, x)))),
      h('tbody', null, rows.map((r, i) => h('tr', { class: r.id === me ? 'me' : '' }, h('td', null, r.rank || i + 1), h('td', null, h('span', { class: 'row', style: { gap: '6px' } }, badge(w.clubs[r.id], 18), w.clubs[r.id].name,w.clubs[r.id].eliteAI?h('span',{class:'tag'},'精英AI'):null)), h('td', null, r.p), h('td', null, r.w), h('td', null, r.d), h('td', null, r.l), h('td', null, r.gf), h('td', null, r.ga), h('td', null, r.gd), h('td', null, h('b', null, r.pts)), h('td', { class: 'mono' }, r.form.join(''))))));
  }
  function playUser(f, mode) {
    const w = App.w; const c = uc();
    if(!f||w.season.played[f.key]||!NX.Season.pendingFixtures(w).some(x=>x.key===f.key)){toast('该比赛尚未开始或已完成');return;}
    try{
    if(['europe','continental'].includes(f.comp)){if((f.week!=null&&f.week!==w.week)||w.season.played[f.key]){toast('该比赛尚未开始或已完成');return;}const S=NX.Season.playFixture(w,f);if(S)toast('模拟赛果：'+S.teams[0].score+'–'+S.teams[1].score);NX.TheychatUI.persist(w);go('career',f.comp==='europe'?{tab:'europe',euro:'fixtures'}:{tab:'home'});return;}
    const homeIsMe = f.home === c.id;
    const ctrl = mode === 'watch' ? 'ai' : mode;
    const spec = NX.Season.matchSpec(w, f, homeIsMe ? ctrl : 'ai', homeIsMe ? 'ai' : ctrl);
    const simultaneous=NX.Europe.preview(w,f);
    go('match', { spec, world: w, fixture: f, otherMatches:simultaneous, title: NX.Season.fixtureName(f,w.week), onEnd: S => {
      NX.Season.playFixture(w,f,S,simultaneous);
      NX.TheychatUI.persist(w);
    }, back: () => go('career', f.comp==='europe'?{tab:'europe',euro:'fixtures'}:{tab:'home'}) });
    }catch(e){console.error(e);toast('无法开始比赛：'+e.message,'bad');}
  }
  NX.UI.playCareerFixture=playUser;
  TABS_IMPL.europe=(w,c,params)=>NX.ClassicUI.euro(w,params.euro);
  TABS_IMPL.calendar=w=>NX.ClassicUI.calendar(w);
  TABS_IMPL.national=(w,c,params)=>NX.ClassicUI.national(w,params.nt);
  TABS_IMPL.squad = (w, c) => {
    const rows = c.squad.map(id => w.players[id]).filter(Boolean);
    return h('div', { class: 'col' }, h('div', { class: 'row' }, h('h2', { class: 'grow' }, `一线队（${rows.length}人）`), h('button', { class: 'btn', onclick: () => go('career', { tab: 'lineup' }) }, '编辑阵容与战术')),
      w.social?.room?.factions.length ? h('section', { class: 'panel col' },
        h('h3', null, w.social.room.contested ? '更衣室权力争夺' : '更衣室派系'),
        w.social.room.factions.map(g => h('div', null, h('b', null, pname(w, g.leader)), ' · 影响力 ' + g.influence + ' · 支持者 ' + g.members.map(id => pname(w, id)).join('、')))) : null,
      dataTable({ rows, per: 35, sort: 'ovr', text: p => p.name + p.pos, onRow: p => NX.UI.showPlayer(p, w), rowClass: p => (p.injury > 0 || p.ban > 0 ? 'dim' : ''),
        columns: [{ key: 'face', label: '', nosort: true, render: p => face(p, 30, w) }, { key: 'name', label: '球员', render: p => h('span', null, p.flag + ' ', h('b', null, p.name), c.recruits?.includes(p.id) ? h('span', { class: 'tag' }, '新援') : null, p.real ? h('span', { class: 'tag warn', style: { marginLeft: '4px' } }, p.era) : null, p.listed ? h('span', { class: 'tag bad', style: { marginLeft: '4px' } }, '挂牌') : null, p.loan ? h('span', { class: 'tag', style: { marginLeft: '4px' } }, '租借') : null) },
          { key: 'pos', label: '位置', render: p => p.pos + (p.alt ? '/' + p.alt : '') }, { key: 'ovr', label: '评分', render: p => ovrBadge(p.ovr) }, { key: 'age', label: '年龄' }, { key: 'fitness', label: '体能', render: p => h('span', { class: p.fitness < 60 ? 'warn' : '' }, Math.round(p.fitness)) }, { key: 'morale', label: '士气', render: p => Math.round(p.morale) },
          { key: 'st', label: '状态', val: p => (p.injury || 0) * 10 + (p.ban || 0), render: p => p.injury > 0 ? h('span', { class: 'bad' }, `伤 ${p.injury}周`) : p.ban > 0 ? h('span', { class: 'warn' }, `停赛 ${p.ban}`) : h('span', { class: 'good' }, '可出场') },
          { key: 'apps', label: '出场', val: p => p.stats.apps, render: p => p.stats.apps }, { key: 'goals', label: '进球', val: p => p.stats.goals, render: p => p.stats.goals }, { key: 'avg', label: '均分', val: p => (p.stats.apps ? p.stats.rsum / p.stats.apps : 0), render: p => (p.stats.apps ? (p.stats.rsum / p.stats.apps).toFixed(2) : '—') },
          { key: 'wage', label: '周薪', render: p => U.money(p.wage) }, { key: 'contractEnd', label: '合同', render: p => h('span', { class: p.contractEnd <= w.year ? 'bad' : '' }, p.contractEnd) }, { key: 'value', label: '身价', render: p => U.money(p.value) }, { key: 'sk', label: '技能', nosort: true, render: p => h('span', { class: 'row', style: { gap: '3px' } }, p.skills.slice(0, 2).map(skillChip)) }] }));
  };
  TABS_IMPL.lineup = (w, c, params) => NX.UI.lineupEditor(w, c, params.recruit);
  // ---------- 球员市场（分页查询） ----------
  TABS_IMPL.market = (w, c, params) => {
    const T = NX.Talent;
    const gaps0 = T.gaps(w, c).filter(g => g.urgent);
    const f = Object.assign({ scope: 'picks', sort: 'ovr', page: 0, per: 20, excludeMine: true }, App.marketFilter || {});
    const out = h('div', { class: 'col' });
    const scopes = [['picks', '补强首发'], ['emergency', '紧急引援'], ['stars', '全球球星'], ['legends', '传奇殿堂'], ['free', '自由球员'], ['castoff', '豪门弃将'], ['gems', '隐藏宝藏'], ['young', '青年天才'], ['loan', '租借专区'], ['bargain', '低价清仓'], ['veteran', '退休边缘'], ['skills', '技能专家'], ['all', '全部球员'], ['expiring', '合同到期']];
    const statusTag = p => { if (p.untouchable) return h('span', { class: 'tag bad' }, '非卖品'); if (!p.club) return h('span', { class: 'tag good' }, p.mkt && p.mkt.kind === 'legend' ? '传奇谢幕·自由身' : '自由身'); const k = p.mkt && T.active(w, p) ? T.KIND[p.mkt.kind] : p.listed ? '挂牌' : null; return k ? h('span', { class: 'tag warn' }, k) : null; };
    const priceCell = p => { if (!p.club) { const so = NX.Market.signOnNeed(w, p); return so ? h('span', { title: '自由球员：无转会费，但需要签约奖金' }, '奖金 ' + U.money(so)) : '—'; } if (p.mkt && p.mkt.kind === 'loan' && T.active(w, p)) return h('span', { title: `租借：原俱乐部承担 ${Math.round((p.mkt.share || 0) * 100)}% 工资` }, '租 ' + U.money(NX.Market.loanFee(w, p))); const pi = NX.Market.priceInfo(w, p, c); return h('span', { title: `身价 ${U.money(pi.base)}\n` + pi.factors.map(([l, k]) => `${l} ×${k.toFixed(2)}`).join('\n') }, U.money(pi.fee), pi.fee < pi.base * 0.75 ? h('span', { class: 'good' }, ' ↓') : null); };
    const willCell = v => v.ok ? h('span', { class: 'good', title: (v.pulls || []).join('、') || '条件可以接受' }, '✓ 愿意', v.pulls && v.pulls.length ? h('small', { class: 'dim' }, ' ' + v.pulls[0]) : null) : h('span', { class: 'bad', title: v.why }, '✗ ', h('small', null, (v.why || '').slice(0, 14)));
    const row = p => { const v = T.viable(w, p, c); return h('tr', { class: 'click', onclick: () => NX.UI.showPlayer(p, w) }, h('td', null, face(p, 28, w)), h('td', null, p.flag + ' ', h('b', null, p.name), p.real ? h('span', { class: 'tag warn', style: { marginLeft: '4px' } }, p.era) : null, ' ', statusTag(p)), h('td', null, p.pos), h('td', null, ovrBadge(p.ovr)),
      h('td', null, p.age >= 24 || p.real ? p.pot : `${Math.max(p.ovr, p.pot - 4)}-${Math.min(99, p.pot + 4)}`), h('td', null, p.age), h('td', null, p.club ? w.clubs[p.club].name : '—'), h('td', null, priceCell(p)), h('td', null, U.money(NX.Market.demandWage(w, p, c))), h('td', null, p.contractEnd || '—'), h('td', null, willCell(v)), h('td', null, (x => h('span', { class: x > 0 ? 'good' : 'dim' }, (x > 0 ? '+' : '') + x))(T.squadFit(w, c, p))), h('td', null, p.skills.slice(0, 1).map(skillChip))); };
    const table = items => h('table', { class: 't' }, h('thead', null, h('tr', null, ['', '球员', '位置', '评分', '潜力', '年龄', '俱乐部', '要价 / 签约奖金', '期望周薪', '合同', '加盟意愿', '阵容适配', '技能'].map(x => h('th', { class: 'nosort' }, x)))), h('tbody', null, items.map(row)));
    const recommendationCards = () => {
      const families = [['G', '门将'], ['D', '后卫'], ['M', '中场'], ['A', '前锋']];
      const pool = T.pool(w).filter(p => !p.retired && p.club !== c.id && (!p.youth || p.youthForSale));
      return h('div', { class: 'grid g2' }, families.map(([family, label]) => {
        const list = pool.filter(p => M.FAMILY[p.pos] === family).map(p => ({ p, v: T.viable(w, p, c), fit: T.squadFit(w, c, p) })).filter(x => x.v.ok);
        const upfront = x => x.v.fee + x.v.wage * 20;
        const starters = list.filter(x => x.fit > 0);
        const best = starters.slice().sort((x, y) => y.fit - x.fit || upfront(x) - upfront(y))[0];
        const loan = list.filter(x => x.v.loan).sort((x, y) => upfront(x) - upfront(y) || y.fit - x.fit)[0];
        const youth = list.filter(x => x.p.age <= 22 && x.p.pot >= x.p.ovr + 7).sort((x, y) => y.p.pot - x.p.pot || upfront(x) - upfront(y))[0];
        const categories = [['即战力', best], ['低成本租借', loan], ['高潜替补', youth]];
        return h('div', { class: 'panel col' }, h('h3', null, label), categories.map(([tag, item]) => {
          if (!item) return h('div', { class: 'hint' }, tag + ' · 当前没有符合预算和意愿的球员');
          const { p, v, fit } = item;
          const wage = v.loan ? Math.round(v.wage * (1 - (p.mkt?.share || 0))) : v.wage;
          return h('div', { class: 'row wrap' }, h('span', { class: 'tag' }, tag),
            h('button', { class: 'btn sm', onclick: () => NX.UI.showPlayer(p, w) }, p.name),
            h('span', { class: 'hint' }, `首付约 ${U.money(v.fee)} · ${U.money(wage)}/周 · 同组首发评分差 ${fit > 0 ? '+' : ''}${fit} · 愿意谈判`));
        }));
      }));
    };
    const render = () => {
      App.marketFilter = f;
      out.innerHTML = '';
      const ban = NX.Discipline.transferBanMessage(w);
      if (ban) out.append(h('div', { class: 'panel bad', role: 'status' }, ban));
      out.appendChild(h('div', { class: 'tabs wrap' }, scopes.map(([k, l]) => h('div', { class: 'tb' + (f.scope === k ? ' on' : ''), onclick: () => { f.scope = k; f.page = 0; render(); } }, l, k === 'emergency' && gaps0.length ? h('span', { class: 'bad' }, ' !') : null))));
      if (f.scope === 'emergency') {
        const em = T.emergency(w, c);
        if (!em.length) out.appendChild(h('div', { class: 'panel hint' }, '阵容没有明显缺口。紧急引援会在缺少门将或某个位置人数不足、水平过低时自动列出方案。'));
        for (const g of em) out.appendChild(h('div', { class: 'panel col' }, h('h3', null, `${g.gap.urgent ? '⚠ 急需' : '建议补强'}：${g.label}${g.gap.missing ? `（缺 ${g.gap.missing} 人）` : `（最弱主力 ${g.gap.weak}）`}`),
          g.options.length ? table(g.options.map(o => o.p)) : h('div', { class: 'warn' }, '在预算与意愿范围内没有找到合适人选：可尝试提高工资、降低要求，或在青训学院提拔。')));
        return;
      }
      if (f.scope === 'picks') {
        out.appendChild(h('div', { class: 'hint' }, `球探与体育总监根据阵容缺口、预算与球员意愿推荐（每周更新）。${gaps0.length ? '你的阵容有紧急缺口，见“紧急引援”。' : ''}`));
      }
      if (f.scope === 'picks' && !f.pos && !f.text && !f.minOvr && !f.minPot && !f.maxAge && !f.nat && !f.skill) out.append(recommendationCards());
      const r = NX.Market.query(w, f);
      const posSel = sel(['', '全部位置'], ...M.POS.map(p => [p, M.POS_CN[p]]))(f.pos || '', v => { f.pos = v || null; f.page = 0; render(); });
      const natSel = sel(['', '全部国籍'], ...Object.entries(NX.REGIONS).map(([k, x]) => [k, x.flag + x.name]))(f.nat || '', v => { f.nat = v || null; f.page = 0; render(); });
      const num = (k, ph) => h('input', { type: 'number', placeholder: ph, value: f[k] || '', style: { width: '90px' }, onchange: e => { f[k] = +e.target.value || null; f.page = 0; render(); } });
      out.appendChild(h('div', { class: 'row wrap' }, h('input', { type: 'text', placeholder: '搜索姓名', value: f.text || '', onchange: e => { f.text = e.target.value; f.page = 0; render(); } }), posSel, natSel, num('minOvr', '最低评分'), num('minPot', '最低潜力'), num('maxAge', '最大年龄'),
        h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: f.skill ? true : null, onchange: e => { f.skill = e.target.checked; f.page = 0; render(); } }), '有独家技能'),
        h('label', { class: 'row', title: '要价不超过现有资金、工资可负担、球员愿意加盟' }, h('input', { type: 'checkbox', checked: f.viable ? true : null, onchange: e => { f.viable = e.target.checked; f.page = 0; render(); } }), h('b', null, '只显示预算以内且有加盟意愿')),
        sel(['ovr', '按总评分'], ['price', '按价格'], ['ratio', '按性价比'], ['pot', '按潜力'], ['age', '按年龄'], ['pos', '按位置'], ['skills', '按独家技能'], ['willing', '按加盟意愿'], ['wage', '按工资要求'], ['contract', '按合同到期'], ['bondFit', '按羁绊适配'], ['squadFit', '按阵容适配'])(f.sort, v => { f.sort = v; f.dir = ['price', 'age', 'wage', 'contract', 'pos'].includes(v) ? 'asc' : 'desc'; render(); }),
        h('button', { class: 'btn sm', onclick: () => { f.dir = f.dir === 'asc' ? 'desc' : 'asc'; render(); } }, f.dir === 'asc' ? '升序' : '降序')));
      out.appendChild(table(r.items));
      out.appendChild(h('div', { class: 'pager' }, h('span', { class: 'dim' }, `共 ${r.total} 人 · 第 ${r.page + 1}/${r.pages} 页（每页仅渲染 ${f.per} 张）`), h('button', { class: 'btn sm', disabled: r.page <= 0, onclick: () => { f.page--; render(); } }, '上一页'), h('button', { class: 'btn sm', disabled: r.page >= r.pages - 1, onclick: () => { f.page++; render(); } }, '下一页')));
    };
    render();
    const d = T.distribution(w);
    return h('div', { class: 'col' }, h('h2', null, '全球球员市场'),
      h('div', { class: 'hint' }, (NX.Season.inWindow(w) ? '转会窗口开启中，可以确认转会与租借成交。' : '转会窗口关闭：仍可发邮件谈条款，已同意的转会与租借可等下个窗口确认。夏窗为第 0-4 周，冬窗为第 13-15 周。') + ` 可签约工资上限约 ${U.money(NX.Market.wageRoom(w, c))}/周。`),
      h('div', { class: 'hint' }, `可接触人才池 ${d.total} 人：` + Object.entries(d.bands).map(([k, v]) => `${k} ${v}`).join(' · ') + ` ｜ 80+ 按位置：门将 ${d.fam.G || 0} · 后卫 ${d.fam.D || 0} · 中场 ${d.fam.M || 0} · 前锋 ${d.fam.A || 0}`), out);
  };
  // ---------- 管理层 ----------
  function staffRadar(s, size = 160) { const keys = NX.Club.ATTR_KEYS; return h('div', { html: NX.UI.radar(keys.map(k => s.attrs[k]), keys.map(k => NX.Club.ATTR_CN[k].slice(0, 2)), { size, color: '#ffc845' }) }); }
  function staffFace(s, size = 40) { const sp = h('span', { style: { display: 'inline-block', width: size + 'px', height: size + 'px' } }); sp.innerHTML = NX.Avatar.face('staff' + s.id, { age: s.age, region: s.nat, c1: '#1c2433', c2: '#ffc845', size }); return sp; }
  TABS_IMPL.staff = (w, c) => {
    const tab = App.staffTab || 'current';
    const box = h('div', { class: 'col' });
    box.appendChild(h('div', { class: 'tabs' }, [['current', '当前团队'], ['free', '人才自由市场'], ['poach', '挖角其他俱乐部']].map(([k, l]) => h('div', { class: 'tb' + (tab === k ? ' on' : ''), onclick: () => { App.staffTab = k; refresh(); } }, l))));
    if (tab === 'current') {
      c.delegate = c.delegate || { renew: true };
      box.appendChild(h('div', { class: 'panel row wrap' }, h('b', null, '授权管理'), h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: c.delegate.renew !== false ? true : null, onchange: e => { c.delegate.renew = e.target.checked; toast(e.target.checked ? '已授权体育总监自动续约' : '已收回续约授权，需亲自处理'); } }), '授权体育总监在赛季末自动续约（需在任体育总监）'), h('span', { class: 'hint' }, '亲自管理：在一线队名单中点击球员进行续约谈判。')));
      box.appendChild(h('div', { class: 'grid g3' }, NX.Club.STAFF_ROLES.map(r => {
        const s = NX.Club.staffOf(w, c, r.id);
        return h('div', { class: 'facility' }, h('div', { class: 'row between' }, h('b', null, r.cn), s ? h('span', { class: 'ovr', style: { background: '#ffc845' } }, s.rating) : h('span', { class: 'tag bad' }, '空缺')), h('div', { class: 'hint' }, r.effect), s?h('div',{class:'good',style:{fontSize:'11px'}},'有效评分 '+Math.round(NX.Club.sr(w,c,r.id))+' · '+NX.Club.staffEffectText(w,c,r.id)):null,
          s ? h('div', { class: 'row' }, staffFace(s), h('div', { class: 'grow' }, h('div', null, s.flag + ' ' + s.name + (s.real ? '（真实教练）' : '') + (s.formerPlayer ? '（退役球员转型）' : '')), h('div', { class: 'dim', style: { fontSize: '11px' } }, `${s.age}岁 · 周薪 ${U.money(s.wage)} · 合同至 ${s.contractEnd}`), s.skill ? h('span', { class: 'skillchip real', title: NX.MGR_SKILLS[s.skill].desc }, '◆ ' + NX.MGR_SKILLS[s.skill].name) : null), staffRadar(s, 150)) : null,
          s ? h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { s.renewAgreed = true; s.contractEnd = Math.max(s.contractEnd, w.year + 2); s.wage = Math.round(s.wage * 1.08); toast(`${s.name} 续约至 ${s.contractEnd}`); refresh(); } }, '续约(+8%薪)'), h('button', { class: 'btn sm danger', onclick: async () => { if (!await confirm(`解雇 ${s.name}？需要支付补偿。`, '解雇', true)) return; const r2 = NX.Market.fireStaff(w, c, r.id); toast(r2.ok ? `已解雇，补偿 ${U.money(r2.comp)}` : r2.why, r2.ok ? '' : 'bad'); refresh(); } }, '解雇')) : h('button', { class: 'btn sm', onclick: () => { App.staffTab = 'free'; App.staffRole = r.id; refresh(); } }, '去招聘'));
      })));
    } else {
      const role = App.staffRole || '';
      const pool = tab === 'free' ? w.staffFree.map(id => w.staff[id]).filter(s => s && !s.retired) : Object.values(w.staff).filter(s => s.club && s.club !== c.id && !s.retired);
      const rows = pool.filter(s => !role || s.role === role);
      box.appendChild(h('div', { class: 'row' }, sel(['', '全部职位'], ...NX.Club.STAFF_ROLES.map(r => [r.id, r.cn]))(role, v => { App.staffRole = v; refresh(); })));
      box.appendChild(dataTable({ rows, per: 18, sort: 'rating', text: s => s.name, columns: [{ key: 'f', label: '', nosort: true, render: s => staffFace(s, 28) }, { key: 'name', label: '姓名', render: s => s.flag + ' ' + s.name + (s.formerPlayer ? ' ⚽' : '') }, { key: 'role', label: '职位', render: s => NX.Club.ROLE[s.role].cn }, { key: 'rating', label: '评分', render: s => h('span', { class: 'ovr', style: { background: '#ffc845' } }, s.rating) }, { key: 'age', label: '年龄' },
        ...NX.Club.ATTR_KEYS.map(k => ({ key: k, label: NX.Club.ATTR_CN[k].slice(0, 2), val: s => s.attrs[k], render: s => s.attrs[k] })), { key: 'skill', label: '技能', render: s => (s.skill ? NX.MGR_SKILLS[s.skill].name : '—') }, { key: 'club', label: '所属', render: s => (s.club ? w.clubs[s.club].name : '自由') },
        { key: 'ask', label: '期望周薪', val: s => NX.Market.staffAsk(w, s, c), render: s => U.money(NX.Market.staffAsk(w, s, c)) },
        { key: 'act', label: '', nosort: true, render: s => h('button', { class: 'btn sm primary', onclick: async e => { e.stopPropagation(); const ask = NX.Market.staffAsk(w, s, c); const cur = NX.Club.staffOf(w, c, s.role); if (!await confirm(`以周薪 ${U.money(ask)} 聘请 ${s.name} 为${NX.Club.ROLE[s.role].cn}？${cur ? `（现任 ${cur.name} 将离职）` : ''}${s.club ? ' 需支付违约金约 ' + U.money(s.wage * 20) : ''}`, '聘请')) return; const r = NX.Market.hireStaff(w, c, s, ask, 2); toast(r.ok ? `聘请成功` : r.why, r.ok ? 'good' : 'bad'); refresh(); } }, tab === 'free' ? '聘请' : '挖角') }] }));
    }
    return h('div', { class: 'col' }, h('h2', null, '管理层与官职市场'), box);
  };
  // ---------- 青训 ----------
  TABS_IMPL.youth = (w, c) => {
    const rows = c.youth.map(id => w.players[id]);
    const sc = NX.Club.sr(w, c, 'scout');
    return h('div', { class: 'col' }, h('h2', null, '青训学院'),
      h('div', { class: 'grid g4' }, h('div', { class: 'panel' }, stat('学院等级', c.facilities.youth + ' / 5')), h('div', { class: 'panel' }, stat('青训主管', NX.Club.sr(w, c, 'youthHead'))), h('div', { class: 'panel' }, stat('青训教练', NX.Club.sr(w, c, 'youthCoach'))), h('div', { class: 'panel' }, stat('首席球探', sc))),
      h('div', { class: 'hint' }, `真实潜力不会完全公开：显示的是球探评估区间，球探评分越高区间越窄。每个新赛季开始时进行青训招募；19 岁仍未升入一线队的球员需要提拔或放走。U13/U15/U17/U19 梯队按年龄自动划分。以下 U19 青年联赛采用实际青训球员的5人制模拟；不同年龄组仍用于培养与管理。`),
      youthDevelopment(w,c),
      dataTable({ rows, per: 30, sort: 'pot', text: p => p.name, onRow: p => NX.UI.showPlayer(p, w),
        columns: [{ key: 'f', label: '', nosort: true, render: p => face(p, 28, w) }, { key: 'name', label: '姓名', render: p => p.flag + ' ' + p.name }, { key: 'level', label: '梯队', render: p => p.age <= 13 ? 'U13' : p.level }, { key: 'pos', label: '位置' }, { key: 'age', label: '年龄' }, { key: 'ovr', label: '当前', render: p => ovrBadge(p.ovr) }, { key: 'pot', label: '潜力评估', val: p => (p.potScout || [0, 0])[1], render: p => h('span', { class: 'mono' }, `${(p.potScout || NX.Youth.scoutRange(p, sc))[0]}–${(p.potScout || NX.Youth.scoutRange(p, sc))[1]}`) },
          { key: 'pers', label: '性格', render: p => (NX.PERSONALITIES.find(x => x.id === p.personality) || {}).cn }, { key: 'growth', label: '成长型', render: p => ({ normal: '标准', early: '早熟', late: '晚熟', steady: '稳定' }[p.growth]) }, { key: 'inj', label: '伤病倾向', render: p => h('span', { class: p.injuryProne > 60 ? 'bad' : '' }, p.injuryProne > 60 ? '玻璃人' : p.injuryProne) },
          { key: 'hid', label: '隐藏天赋', nosort: true, render: p => (p.hiddenSkill && sc >= 70 ? h('span', { class: 'tag warn' }, '球探嗅到天赋') : '—') },
          { key: 'act', label: '', nosort: true, render: p => h('span', { class: 'row' }, h('button', { class: 'btn sm primary', onclick: e => { e.stopPropagation(); const r = NX.Youth.promote(w, c, p.id); toast(r.ok ? `${p.name} 升入一线队` : r.why, r.ok ? 'good' : 'bad'); refresh(); } }, '提拔'), h('button', { class: 'btn sm', onclick: async e => { e.stopPropagation(); if (await confirm(`放走 ${p.name}？`, '放走', true)) { NX.Youth.release(w, c, p.id); refresh(); } } }, '放走')) }] }));
  };
  function youthDevelopment(w,c){
    const D=NX.Development,Y=D.youth(w),s=D.state(w),options=Object.keys(NX.REGIONS).filter(code=>code!==c.country&&!s.branches.some(b=>b.code===code));
    const region=h('select',null,options.map(code=>h('option',{value:code},NX.Nation.BY[code]?.name||code)));
    return h('div',{class:'col'},h('div',{class:'panel col'},h('h3',null,'U19 青年发展联赛 · 5人制'),Y?h('div',{class:'col'},h('div',{class:'hint'},'每场50分钟，实际青训球员出战；不足5名合资格球员判弃权。青年出场经验独立统计。'),h('table',{class:'t'},h('thead',null,h('tr',null,['球队','场次','胜','平','负','净胜球','积分'].map(x=>h('th',null,x)))),h('tbody',null,D.sortTable(Y).map(r=>h('tr',{class:r.id===c.id?'cyan':''},[w.clubs[r.id]?.name||r.id,r.p,r.w,r.d,r.l,r.gf-r.ga,r.pts].map(x=>h('td',null,x)))))),h('h4',null,'赛程与赛果'),Y.schedule.flatMap(r=>r.games.filter(g=>g.includes(c.id)).map(([a,b])=>{const match=Y.results.find(x=>x.week===r.week&&x.h===a&&x.a===b);return h('div',{class:'row between hint'},'第 '+r.week+' 周 · '+w.clubs[a].name+' vs '+w.clubs[b].name,match?match.hs+'–'+match.as+(match.forfeit?'（弃权）':''):'待赛');})),h('h4',null,'本队青年球员赛季统计'),Object.entries(Y.stats).filter(([id,x])=>x.club===c.id).map(([id,x])=>h('div',{class:'row between hint'},x.name,x.apps+' 场 · '+x.minutes+'分钟 · '+x.goals+'球'))):h('div',{class:'hint'},'本季已无足够比赛日，下赛季自动开办。')),h('div',{class:'panel col'},h('h3',null,'海外青训学院'),h('div',{class:'hint'},'解锁球探网后可建设；每所 €1.2M，每季 €160k 招募最多2名虚构本地青年。上限3所，学员归俱乐部。'),s.branches.map(b=>h('div',{class:'row between'},NX.Nation.BY[b.code]?.name||b.code,'累计招募 '+b.recruited+' 人',h('button',{class:'btn sm',onclick:()=>{D.setBranchActive(w,b.code,!b.active);autosave();refresh();}},b.active?'暂停招募':'恢复招募'))),h('div',{class:'row wrap'},region,h('button',{class:'btn primary',disabled:!s.tech.network||s.branches.length>=3||!options.length,onclick:()=>{const r=D.openBranch(w,region.value);toast(r.ok?'学院已建立，下次招募按季初进行':r.why,r.ok?'good':'bad');autosave();refresh();}},'建设海外学院 €1.2M')),!s.tech.network?h('div',{class:'hint'},'前往设施建设 → 科技树解锁地区青训球探网。'):null));
  }
  TABS_IMPL.training = (w, c, params) => NX.UI.trainingCenter(w, c, params);
  // ---------- 设施 ----------
  TABS_IMPL.facilities = (w, c) => h('div', { class: 'col' }, h('h2', null, '俱乐部园区'),
    h('div', { class: 'hint' }, '建筑升级、科技研究和地产投资会影响经营与球员发展；科技有等级前置条件，研究效果永久保留。'),
    h('div', { class: 'grid g3' }, Object.entries(NX.Club.FAC).map(([k, F]) => { const lvl = c.facilities[k]; const cost = NX.Club.facilityCost(c, k), funds = c.money + NX.Boss.funds(w,c,k); return h('div', { class: 'facility' }, h('div', { class: 'row between' }, h('b', null, F.cn), h('div', { class: 'lvl' }, [1, 2, 3, 4, 5].map(i => h('i', { class: i <= lvl ? 'on' : '' })))), facilityArt(k, lvl), h('div', { class: 'hint' }, '当前：' + F.desc(lvl)), h('div', { class: 'hint' }, lvl < 5 ? '下一级：' + F.desc(lvl + 1) : '已满级'), h('button', { class: 'btn ' + (cost && funds >= cost ? 'primary' : ''), disabled: !cost || funds < cost, onclick: () => { const r = NX.Club.upgradeFacility(w, c, k); toast(r.ok ? '升级完成' : r.why, r.ok ? 'good' : 'bad'); refresh(); } }, cost ? `升级 ${U.money(cost)}` : '满级')); })),
    techCampus(w,c),
    h('div', { class: 'panel' }, h('h3', null, '主场'), h('div', { class: 'grid g4' }, stat('球场', c.stadium), stat('容量', c.capacity.toLocaleString()), stat('上场上座', c.lastAttendance ? c.lastAttendance.toLocaleString() : '—'), h('div', null, h('div', { class: 'kpi-l' }, '票价'), h('input', { type: 'number', value: c.ticketPrice, min: 5, max: 300, onchange: e => { c.ticketPrice = U.clamp(+e.target.value, 5, 300); toast('票价已调整'); } })))));
  function techCampus(w,c){
    const D=NX.Development,s=D.state(w);
    const color=k=>({stadium:'#365d68',training:'#226044',youth:'#316b4c',medical:'#365370',commercial:'#735b32'}[k]||'#365d68');
    return h('div',{class:'col'},h('section',{class:'panel col'},h('h3',null,'园区管理 · 示意平面图'),h('div',{class:'grid g3',style:{background:'#163c30',padding:'12px',border:'1px solid var(--line)',borderRadius:'12px'}},Object.entries(NX.Club.FAC).map(([id,F])=>h('div',{class:'panel',style:{background:color(id),minHeight:'85px',display:'flex',flexDirection:'column',justifyContent:'center',alignItems:'center'}},h('b',null,F.cn),h('span',null,'Lv '+c.facilities[id]),id==='stadium'?h('span',{class:'hint'},c.capacity.toLocaleString()+' 座'):null)),h('div',{class:'panel col'},h('b',null,'地产与商业设施'),h('span',{class:'hint'},(w.estate?.owned||[]).filter(x=>x.id!=='home').length+' 项资产'),h('button',{class:'btn sm',onclick:()=>NX.Phone.open(w,'estate')},'管理地产'))),h('div',{class:'hint'},'布局仅为管理示意，不表示真实建筑距离。')),
      h('section',{class:'panel col'},h('h3',null,'科研科技树'),h('div',{class:'grid g2'},Object.entries(D.TECH).map(([id,t])=>{const r=D.techStatus(w,id);return h('article',{class:'panel col'},h('div',{class:'row between'},h('b',null,t.name),s.tech[id]?h('span',{class:'tag good'},'已研究'):null),h('div',{class:'hint'},'前置：'+NX.Club.FAC[t.fac].cn+' Lv'+t.level+(t.requires.length?' · '+t.requires.map(k=>D.TECH[k].name).join('、'):'')),h('p',null,t.desc),h('button',{class:'btn primary',disabled:!r.ok,onclick:async()=>{if(!await confirm('投入 '+U.money(t.cost)+' 研究 '+t.name+'？','科研立项'))return;const x=D.purchase(w,id);toast(x.ok?'研究完成':x.why,x.ok?'good':'bad');autosave();refresh();}},r.ok?'研究 '+U.money(t.cost):r.why));}))));
  }
  function facilityArt(k, lvl) {
    const c = h('div', { style: { height: '70px', borderRadius: '8px', background: 'linear-gradient(180deg,#0a1830,#061020)', position: 'relative', overflow: 'hidden' } });
    for (let i = 0; i < lvl; i++) c.appendChild(h('div', { style: { position: 'absolute', bottom: '0', left: (8 + i * 18) + '%', width: '14%', height: (25 + i * 12) + '%', background: `linear-gradient(180deg, rgba(51,209,255,${0.25 + i * 0.12}), rgba(51,209,255,.05))`, borderTop: '2px solid var(--cyan)', borderRadius: '3px 3px 0 0' } }));
    c.appendChild(h('div', { class: 'mono', style: { position: 'absolute', right: '8px', top: '6px', fontSize: '10px', color: 'var(--cyan2)' } }, k.toUpperCase() + ' LV' + lvl));
    return c;
  }
  // ---------- 财政 ----------
  const FIN_CN = { retention:"卫冕奖金",language:"语言教练",campaign:"商业活动", tickets: '门票', tv: '转播权', sponsor: '赞助商', merch: '球衣与商店', prize: '奖金', transfers: '球员转会', sellOn: '二次转会分成', loans: '租借', investment: '董事会投资', partnerInvestment: '商业投资', partnerSponsor: '新增商务赞助', advertising: '场边广告', government: '政府青训补贴', investorShare: '投资人营收分成', yorkInterest: 'York Bank 利息', bossSponsor: 'BOSS 合同分期', bossMission: 'BOSS 任务奖金', bossEvents: '商业活动', bossMedia: '媒体分成', friendly: '友谊赛', wages: '球员工资', staff: '管理人员工资', maintenance: '设施维护', youth: '青训投入', scouting: '球探支出', interest: '债务利息', facility: '建筑升级', clubShop: 'TaoBao 采购', clubShopRefund: 'TaoBao 退款', stadiumUpkeep: '主场维护', release: '解约补偿' };
  TABS_IMPL.finance = (w, c) => {
    const S = c.fin.season; const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const list = (o, cls) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => h('div', { class: 'row between hint' }, h('span', null, FIN_CN[k] || k), h('b', { class: cls }, U.money(v))));
    const wk = c.fin.week.slice(-26);
    const max = Math.max(1, ...wk.map(x => Math.max(x.inc, x.exp)));
    const chart = h('div', { class: 'row', style: { alignItems: 'flex-end', gap: '3px', height: '140px', padding: '6px', borderBottom: '1px solid var(--line)' } }, wk.map(x => h('div', { title: `${x.y} 第${x.wk}周 收入 ${U.money(x.inc)} 支出 ${U.money(x.exp)}`, class: 'row', style: { alignItems: 'flex-end', gap: '1px', flex: 1, height: '100%' } }, h('div', { style: { flex: 1, height: (x.inc / max * 100) + '%', background: 'var(--good)', opacity: .8, borderRadius: '2px 2px 0 0' } }), h('div', { style: { flex: 1, height: (x.exp / max * 100) + '%', background: 'var(--bad)', opacity: .7, borderRadius: '2px 2px 0 0' } }))));
    const cur = c.fin.cur || { income: {}, expense: {} };
    return h('div', { class: 'col' }, h('h2', null, '财政报告'), sponsorship(w,c), campaigns(w,c),
      h('div', { class: 'grid g4' }, h('div', { class: 'panel' }, stat('现金', U.money(c.money), c.money < 0 ? 'bad' : 'good')), h('div', { class: 'panel' }, stat('总债务', U.money(NX.Ownership.debt(c)), NX.Ownership.debt(c) ? 'warn' : '')), h('div', { class: 'panel' }, stat('本季收入', U.money(sum(S.income)), 'good')), h('div', { class: 'panel' }, stat('本季支出', U.money(sum(S.expense)), 'bad'))),
      h('div', { class: 'panel' }, h('h3', null, '近 26 周收支（绿=收入 红=支出）'), chart),
      financeFair(w),
      h('div', { class: 'grid g4' }, h('div', { class: 'panel' }, h('h3', null, '本季收入'), list(S.income, 'good')), h('div', { class: 'panel' }, h('h3', null, '本季支出'), list(S.expense, 'bad')), h('div', { class: 'panel' }, h('h3', null, '上周收入'), list(cur.income, 'good')), h('div', { class: 'panel' }, h('h3', null, '上周支出'), list(cur.expense, 'bad'))),
      h('div', { class: 'panel' }, h('h3', null, '赞助与债务'), h('div', { class: 'row wrap' }, h('button', { class: 'btn sm', onclick: () => NX.Phone.open(w, 'bank') }, 'York Bank'), h('button', { class: 'btn sm', onclick: () => NX.Phone.open(w, 'business') }, '商务拓展')), h('div', { class: 'hint' }, c.sponsor ? `主赞助商 ${c.sponsor.name}：每周 ${U.money(c.sponsor.weekly)}，合约至 ${c.sponsor.until}` : '暂无赞助商'), c.debt > 0 ? h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn', disabled: c.money < 1e6, onclick: () => { const pay = Math.min(c.debt, Math.max(0, c.money - 5e5), 5e6); c.money -= pay; c.debt -= pay; toast(`偿还债务 ${U.money(pay)}`); refresh(); } }, '偿还原有债务（最多 €5M）')) : null));
  };
  function financeFair(w){const D=NX.Development,q=D.financeStatus(w),s=D.state(w).finance;return h('div',{class:'panel col'},h('h3',null,'财务公平审查（游戏简化规则）'),h('div',{class:'grid g3'},stat('经营收入',U.money(q.rev)),stat('经营亏损',U.money(q.loss)),stat('本季亏损容许额',q.strict?U.money(q.limit):'沙盒豁免')),h('div',{class:q.excess?'warn':'hint'},q.excess?'本季暂时超出容许额。':'目前财务状态符合规则。'),h('div',{class:'hint'},'外部融资不计收入，设施、青年培养及科研投资从经营成本中剔除；连续两季超过上限会限制下一赛季前8周注册。'),D.banned(w)?h('div',{class:'bad'},'财务注册限制生效中'):null,s.records.slice(0,5).map(r=>h('div',{class:'row between'},r.year+'赛季 · '+U.money(r.loss),r.action)));}
  // ---------- 联赛 ----------
  TABS_IMPL.league = (w, c) => {
    const lid = w.leagues.some(l=>l.id===App.leagueSel)?App.leagueSel:c.league;
    const view = App.leagueView || 'table';
    const L = w.leagues.find(l => l.id === lid);
    const top = h('div', { class: 'row wrap' }, w.leagues.map(l => h('button', { class: 'btn sm ' + (l.id === lid ? 'primary' : ''), onclick: () => { App.leagueSel = l.id; refresh(); } }, l.name)), h('div', { class: 'grow' }), [['table', '积分榜'], ['fixtures', '赛程赛果'], ['cup', w.classic?'国内杯赛':'NEXUS 杯'], ['continental', w.classic?'欧冠':'洲际冠军联赛'], ['stats', '数据榜'],['elite','精英AI球队']].map(([k, l]) => h('button', { class: 'btn sm ' + (view === k ? 'primary' : ''), onclick: () => { App.leagueView = k; refresh(); } }, l)));
    let body;
    if (view === 'table') { const tb = NX.Season.table(w, lid); body = h('div', { class: 'panel' }, miniTable(w, tb, c.id), h('div', { class: 'hint', style: { marginTop: '6px' } }, L.tier > 0 ? '前 2 名升级' : '冠军加冕', L.tier < 3 ? '，后 2 名降级。' : '。')); }
    else if(view==='elite'){
      const elite=Object.values(w.clubs).filter(x=>x.eliteAI);
      body=h('div',{class:'col'},h('h2',null,'精英 AI 俱乐部'),h('p',{class:'hint'},elite.length?'所有俱乐部均为原创身份，球员为虚构人物并使用 AI 生成仿真头像。球队按实际联赛结果竞争。':'旧存档将在下个赛季加入精英 AI 球队。'),h('div',{class:'grid g2'},elite.map(x=>{
        const Lx=w.leagues.find(l=>l.id===x.league),ds=NX.EliteData.by[x.eliteKey];
        return h('section',{class:'panel col elite-club-card'},h('div',{class:'row'},badge(x,64),h('div',{class:'grow'},h('h3',null,x.name),h('p',{class:'hint'},x.latin+' · '+(Lx?.name||'地区联赛'))),h('div',null,h('div',{class:'kpi'},NX.Club.strength(w,x)),h('div',{class:'hint'},'首发实力'))),h('div',{class:'row wrap'},h('span',{class:'tag'},'精英AI'),x.eliteKey==='hogwarts'?h('span',{class:'tag',title:'两完整赛季后兑现潜力'},x.hogwartsPhase==='awakened'?'已苏醒':'沉睡期 '+Math.min(2,w.year-x.hogwartsJoined+1)+'/2'):null,h('span',{class:'tag'},x.formation),h('span',{class:'tag'},NX.Tactics.TEMPLATES[x.tactics.template]?.name||'自定义'),h('span',{class:'hint'},'球员 '+x.squad.length+' · 青训 '+x.youth.length)),h('div',{class:'row wrap'},['head','scout'].map(role=>{const st=NX.Club.staffOf(w,x,role);return st?h('div',{class:'panel grow'},h('div',{class:'hint'},role==='head'?'主教练':'球探'),h('b',null,st.name),h('span',{class:'tag'},'评分 '+st.rating),st.elitePersonKey?h('div',{class:'hint'},'传奇人物 · 忠诚 '+st.loyalty):null):null;})),h('details',null,h('summary',null,'查看完整球员阵容'),h('div',{class:'grid g2'},[...x.squad,...x.youth].map(id=>w.players[id]).filter(p=>p&&!p.retired).map(p=>h('div',{class:'row',style:{minWidth:'0',padding:'5px',gap:'6px'}},face(p,42,w),h('div',{class:'grow',style:{minWidth:'0',overflowWrap:'anywhere'}},h('b',null,p.name),h('div',{class:'hint'},p.pos+' · '+p.age+'岁')),ovrBadge(p.ovr))))));
      })));
    }
    else if (view === 'fixtures') {
      const rounds = w.season.fixtures[lid];
      body = h('div', { class: 'grid g3' }, rounds.map((games, ri) => h('div', { class: 'panel' }, h('h3', null, `第 ${ri + 1} 轮`), games.map((g, gi) => { const key = `L:${lid}:${w.classic?(w.season.leagueCalendar?.[lid]||NX.Classic.leagueWeeks)[ri]:ri+1}:${gi}`; const r = w.season.played[key]; return h('div', { class: 'row between hint', style: { fontWeight: g.includes(c.id) ? 700 : 400, color: g.includes(c.id) ? 'var(--cyan2)' : '' } }, h('span', null, w.clubs[g[0]].short + ' vs ' + w.clubs[g[1]].short), h('span', { class: 'mono' }, r ? `${r.h}-${r.a}` : '—')); }))));
    } else if(view==='continental'&&w.classic){
      body=NX.ClassicUI.euro(w,'overview');
    } else if (view === 'continental') {
      const cup = w.season.continental;
      body = !cup ? h('div', { class: 'hint' }, '这份存档将在下个赛季加入洲际冠军联赛。') : h('div', { class: 'col' },
        h('div', { class: 'hint' }, '简化欧战赛制 · 8 队分两组 · 胜 3 分、平 1 分 · 各组前两名晋级'),
        cup.winner ? h('h3', { class: 'good' }, '冠军 · ' + w.clubs[cup.winner].name) : null,
        h('div', { class: 'grid g2' }, cup.groups.map((_, i) => h('div', { class: 'panel' }, h('h3', null, ['A 组', 'B 组'][i]),
          h('table', { class: 't' }, h('thead', null, h('tr', null, ['球队', '已赛', '胜', '平', '负', '净胜球', '积分'].map(t => h('th', null, t)))),
            h('tbody', null, NX.Season.continentalTable(cup, i).map(t => h('tr', { class: t.id === c.id ? 'cyan' : '' },
              [w.clubs[t.id].name, t.p, t.w, t.d, t.l, t.gf - t.ga, t.pts].map(v => h('td', null, v))))))))),
        h('div', { class: 'grid g2' }, cup.rounds.map((pairs, round) => h('div', { class: 'panel' },
          h('h3', null, NX.Season.CONTINENTAL_ROUNDS[round] + ` · 第 ${NX.Season.CONTINENTAL_WEEKS[round]} 周`),
          pairs.map(([a, b]) => {
            const result = cup.results.find(x => x.round === round && x.h === a && x.a === b);
            const score = result ? `${result.hs}–${result.as}${result.pens ? `（点球 ${result.pens.join('–')}）` : ''}` : 'vs';
            return h('div', { class: [a, b].includes(c.id) ? 'cyan' : 'hint' }, `${w.clubs[a].name} ${score} ${w.clubs[b].name}`);
          })))));
    } else if(view==='cup'&&w.classic){
      const cup=w.season.domestic[L.country];
      body=cup?h('div',{class:'grid g3'},cup.rounds.map((round,i)=>h('section',{class:'panel'},
        h('h3',null,'第 '+(i+1)+' 轮'),round.map(([a,b])=>{
          const score=cup.results.find(x=>x.h===a&&x.a===b&&x.round===i);
          return h('div',{class:'hint'},w.clubs[a].name+' '+(score?score.hs+'–'+score.as:'vs')+' '+w.clubs[b].name);
        }))),cup.winner?h('div',{class:'panel'},stat('冠军',w.clubs[cup.winner].name,'good')):null)
        :h('div',{class:'panel'},'该地区联赛暂无国内杯赛。');
    } else if (view === 'cup') {
      const cup = w.season.cup;
      body = h('div', { class: 'row', style: { alignItems: 'flex-start', overflowX: 'auto' } }, cup.rounds.map((rd, i) => h('div', { class: 'panel', style: { minWidth: '220px' } }, h('h3', null, NX.Season.CUP_NAMES[i] + `（第${NX.Season.CUP_WEEKS[i]}周）`), rd.map(([a, b]) => { const r = cup.results.find(x => x.round === i && x.h === a && x.a === b); return h('div', { class: 'hint', style: { padding: '3px 0', color: [a, b].includes(c.id) ? 'var(--cyan2)' : '' } }, `${w.clubs[a].short} ${r ? r.hs + '-' + r.as + (r.pens ? `(${r.pens[0]}-${r.pens[1]})` : '') : 'vs'} ${w.clubs[b].short}`); }))), cup.winner ? h('div', { class: 'panel' }, stat('冠军', w.clubs[cup.winner].name, 'good')) : null);
    } else {
      const ids = L.clubs.flatMap(id => w.clubs[id].squad).map(id => w.players[id]);
      const board = (title, f, fmt) => h('div', { class: 'panel' }, h('h3', null, title), ids.slice().sort((a, b) => f(b) - f(a)).slice(0, 10).map((p, i) => h('div', { class: 'row between hint', style: { cursor: 'pointer' }, onclick: () => NX.UI.showPlayer(p, w) }, h('span', null, `${i + 1}. ${p.name}`, h('span', { class: 'dim' }, ' ' + (w.clubs[p.club] || {}).short)), h('b', null, fmt(p)))));
      body = h('div', { class: 'grid g4' }, board('射手榜', p => p.stats.goals, p => p.stats.goals), board('助攻榜', p => p.stats.assists, p => p.stats.assists), board('零封榜', p => (p.pos === 'GK' ? p.stats.cs : -1), p => p.stats.cs), board('评分榜（≥5场）', p => (p.stats.apps >= 5 ? p.stats.rsum / p.stats.apps : 0), p => (p.stats.apps ? (p.stats.rsum / p.stats.apps).toFixed(2) : '—')));
    }
    return h('div', { class: 'col' }, h('h2', null, '联赛与杯赛'), top, body);
  };
  // ---------- 新闻 ----------
  TABS_IMPL.news = w => {
    const body = h('div', { class: 'web' });
    NX.NewsDesk.render(w, body);
    return body;
  };
  // ---------- 收件箱 ----------
  TABS_IMPL.inbox = (w, c, params = {}) => {
    const focused = params.mailId && w.inbox.find(m => m.id === params.mailId);
    const persistRead = () => { if (Settings.autosave && App.w === w) saveNow(true); };
    if (focused && NX.Theychat.markMail(w, focused.id)) queueMicrotask(() => {
      if (App.w === w && App.screen === 'career' && App.params?.mailId === focused.id) {
        NX.TheychatUI.updateMailBadges(w);
      }
      persistRead();
    });
    const markAll = () => {
      const count = NX.Theychat.markAllMail(w);
      if (count) { persistRead(); toast(`已读 ${count} 封邮件`); refresh(); }
    };
    const assistant = mail => {
      const body = h('p', { role: 'status' }, '模型正在阅读邮件…');
      NX.UI.modal(body, { title: 'AI 读信与回信草稿' });
      NX.TheychatUI.readLetter(w, mail).then(result => {
        body.textContent = result ? result.response : '当前未连接生成模型。可在 Theychat「AI 引擎」中启用。';
      });
    };
    const acknowledge = mail => {
      if (!NX.Theychat.acknowledgeMail(w, mail.id)) return;
      persistRead();
      refresh();
    };
    const infoActions = mail => h('div', { class: 'row wrap' },
      (mail.pids || []).slice(0, 5).map(id => w.players[id] ?
        h('button', { class: 'btn sm', onclick: () => NX.UI.showPlayer(w.players[id], w) }, w.players[id].short || w.players[id].name) : null),
      mail.done ? h('span', { class: 'tag' }, '已处理') : h('button', { class: 'btn sm', onclick: () => acknowledge(mail) }, '知道了'));
    const list = focused ? [focused] : w.inbox.slice(0, 60);
    return h('div', { class: 'col' }, h('div', { class: 'row between wrap' }, h('h2', null, focused ? '邮件详情' : '收件箱'), !focused ?
      h('button', { class: 'btn sm', disabled: !NX.Theychat.mailUnread(w), onclick: markAll }, '全部标为已读') : null), focused ? h('button', { class: 'btn sm ghost', onclick: () => go('career', { tab: 'inbox' }) }, '返回收件箱') : NX.DealsUI.outbox(w), !focused?NX.PersonMailUI.panel(w):null, list.length ? list.map(m => h('div', { class: 'panel', style: { opacity: m.done ? .5 : 1 } }, h('div', { class: 'row between' }, h('b', null, m.title), h('span', { class: 'dim' }, `${m.y}·W${m.wk}`, NX.Theychat.mailRead(m) ? ' · 已读' : ' · 未读')), h('div', { class: 'hint', style: { margin: '6px 0' } }, m.body),m.personMail?(()=>{const l=NX.PersonMail.st(w).letters.find(x=>x.id===m.personMail);return l?h('div',{class:'col'},NX.PersonMailUI.changesTable(l),NX.PersonMailUI.contractActions(w,l)):null;})():null, focused?(()=>{const el=h('p',{class:'hint',role:'status'});queueMicrotask(()=>NX.PersonMailUI.incoming(w,m,el));return el;})():null,
      h('div', { class: 'row wrap' }, !focused ? h('button', { class: 'btn sm ghost', onclick: () => go('career', { tab: 'inbox', mailId: m.id }) }, '打开邮件') : null,
        h('button', { class: 'btn sm ghost', onclick: () => assistant(m) }, 'AI 读信'),
        (()=>{const contact=NX.Theychat.sender(w,m),person=NX.PersonMail.contact(w,contact?.id);return person?h('button',{class:'btn sm primary',onclick:()=>NX.PersonMailUI.compose(w,person.id,NX.PersonMail.st(w).letters.find(l=>l.id===m.personMail),m)},'回复此人'):null;})(),
        m.bossDeal ? h('button', { class: 'btn sm primary', onclick: () => NX.Phone.open(w,'boss',m.bossDeal) }, '查看商务会话') : null),

      m.type === 'deal' || m.deal ? NX.DealsUI.reply(w, m) : m.type === 'info' ? infoActions(m) : m.done ? h('span', { class: 'tag' }, '已处理' + (m.choice != null ? `：${m.choices[m.choice]}` : '')) :
        m.type === 'event' ? h('div', { class: 'row wrap' }, m.choices.map((ch, i) => h('button', { class: 'btn sm', onclick: () => { if (NX.Season.Events.resolve(w, m.id, i)) toast('已决定：' + ch); else toast('该事件已经失效', 'bad'); refresh(); } }, ch))) :
          m.type === 'bid' ? h('div', { class: 'row' }, h('button', { class: 'btn sm primary', onclick: () => { const r = NX.Market.resolveInbox(w, m.id, true); toast(r.ok ? '已接受报价' : r.why, r.ok ? 'good' : 'bad'); refresh(); } }, '接受报价'), h('button', { class: 'btn sm', onclick: () => { NX.Market.resolveInbox(w, m.id, false); refresh(); } }, '拒绝'), h('button', { class: 'btn sm ghost', onclick: () => NX.UI.showPlayer(w.players[m.pid], w) }, '查看球员')) :
            m.type === 'offer' ? h('div', { class: 'row' }, h('button', { class: 'btn sm primary', onclick: () => { const r = NX.Market.resolveInbox(w, m.id, true); toast(r.ok ? (m.kind === 'loan' ? '租借完成' : '签约完成') : (r.why || '未能完成'), r.ok ? 'good' : 'bad'); refresh(); } }, m.kind === 'loan' ? '接受租借' : '发起签约'), h('button', { class: 'btn sm ghost', onclick: () => { NX.Market.resolveInbox(w, m.id, false); refresh(); } }, '拒绝'), m.pid ? h('button', { class: 'btn sm', onclick: () => NX.UI.showPlayer(w.players[m.pid], w) }, '查看球员并谈判') : null) :
            m.type === 'poach' ? h('div', { class: 'row' }, h('button', { class: 'btn sm primary', onclick: () => { NX.Market.resolveInbox(w, m.id, true); toast('已加薪挽留'); refresh(); } }, '加薪 30% 挽留'), h('button', { class: 'btn sm', onclick: () => { NX.Market.resolveInbox(w, m.id, false); refresh(); } }, '放行')) : null)) : h('div', { class: 'dim' }, '暂无消息'));
  };
  // ---------- 历史 ----------
  TABS_IMPL.history = (w, c) => {
    const legends = c.squad.map(id => w.players[id]).filter(p => p.career.apps >= 30).sort((a, b) => b.career.apps - a.career.apps);
    const topScorers = Object.values(w.players).filter(p => p.history.some(x => x.club === c.name)).map(p => ({ p, g: p.history.filter(x => x.club === c.name).reduce((a, x) => a + (x.goals || 0), 0), a: p.history.filter(x => x.club === c.name).reduce((a, x) => a + (x.assists || 0), 0) })).sort((a, b) => b.g - a.g).slice(0, 8);
    const myTransfers = w.history.transfers.filter(t => t.to === c.id || t.from === c.id).slice(-15).reverse();
    return h('div', { class: 'col' }, h('h2', null, `${c.name} 历史档案`),
      h('div', { class: 'grid g4' }, h('div', { class: 'panel' }, stat('联赛冠军', c.titles)), h('div', { class: 'panel' }, stat('杯赛冠军', c.cups)), h('div', { class: 'panel' }, stat('最长连胜 / 不败', `${(c.best || {}).win || 0} / ${(c.best || {}).unbeaten || 0}`)), h('div', { class: 'panel' }, stat('最大比分胜利', (c.best || {}).bigTxt || '—'))),
      h('div', { class: 'grid g2' }, h('div', { class: 'panel' }, h('h3', null, '历年排名'), c.seasons.length ? c.seasons.slice().reverse().map(s => h('div', { class: 'row between hint' }, h('span', null, `${s.y} · ${s.league}`), h('b', null, `第 ${s.pos} 名 · ${s.pts} 分`))) : h('div', { class: 'dim' }, '首个赛季进行中')),
        h('div', { class: 'panel' }, h('h3', null, '队史射手榜（本存档）'), topScorers.length ? topScorers.map(x => h('div', { class: 'row between hint' }, h('span', null, x.p.name), h('b', null, `${x.g} 球 / ${x.a} 助`))) : h('div', { class: 'dim' }, '暂无'))),
      h('div', { class: 'grid g2' }, h('div', { class: 'panel' }, h('h3', null, '转会记录'), c.recordSigning ? h('div', { class: 'hint' }, `最贵引援：${c.recordSigning.name} ${U.money(c.recordSigning.fee)}（${c.recordSigning.y}）`) : null, myTransfers.map(t => h('div', { class: 'hint' }, `${t.y}·W${t.wk} ${t.name}：${t.from ? (w.clubs[t.from] || {}).name : '自由身'} → ${(w.clubs[t.to] || {}).name} ${U.money(t.fee)}`))),
        h('div', { class: 'panel' }, h('h3', null, '功勋球员 · 雕像与退役球衣'), legends.length ? legends.slice(0, 10).map(p => h('div', { class: 'row between hint' }, h('span', null, `${p.name} · ${p.career.apps}场 ${p.career.goals}球`), h('span', { class: 'row' }, h('button', { class: 'btn sm', disabled: c.money < 2e6 || w.history.statues.some(s => s.pid === p.id), onclick: () => { c.money -= 2e6; w.history.statues.push({ pid: p.id, name: p.name, club: c.name, y: w.year }); NX.News.add(w, 'club', `${c.name} 为 ${p.name} 竖立雕像`, '致敬传奇贡献。', { club: c.id }); refresh(); } }, '雕像 €2M'), h('button', { class: 'btn sm', disabled: w.history.retiredShirts.some(s => s.pid === p.id), onclick: async () => { const no = await prompt('退役的球衣号码', String(1 + (NX.hashStr(p.id) % 30))); if (!no) return; w.history.retiredShirts.push({ pid: p.id, name: p.name, club: c.name, no, y: w.year }); refresh(); } }, '退役球衣')))) : h('div', { class: 'dim' }, '出场 30 次以上的球员会出现在这里'))),
      NX.UI.hallContent(w));
  };
  // ---------- 幕后交易与纪律 ----------
  TABS_IMPL.backroom = (w, c) => {
    const d = NX.Discipline.state(w);
    const ban = NX.Discipline.transferBanMessage(w);
    const box = h('div', { class: 'col' });
    const result = h('div', { class: 'preview' }, '所有灰色行为都只发生在这个虚构存档中，只能针对原创裁判、原创球员与原创管理人员，并且都有真实的被调查风险。');
    const run = (type, opts) => { const r = NX.Discipline.act(w, type, opts); if (r.why) return toast(r.why, 'bad'); result.innerHTML = ''; result.appendChild(h('div', { class: r.ok ? 'warn' : 'bad' }, r.msg)); setTimeout(refresh, 1400); };
    // 比赛选择（未来 4 周内本队比赛）
    const upcoming = [];
    for (let wk = w.week; wk <= Math.min(NX.Classic.lastWeek(w), w.week + 4); wk++) NX.Season.weekFixtures(w, wk).filter(f => (f.home === c.id || f.away === c.id) && !w.season.played[f.key]).forEach(f => upcoming.push(Object.assign({ wk }, f)));
    let fx = upcoming[0] ? upcoming[0].key : '';
    const amt = h('input', { type: 'number', value: 150000, step: 10000, style: { width: '130px' } });
    const pickPlayer = (label, type) => { const inp = h('input', { type: 'text', placeholder: '输入其他俱乐部球员姓名', style: { width: '200px' } }); const list = h('div', { class: 'col', style: { gap: '2px' } }); inp.addEventListener('input', () => { list.innerHTML = ''; const q = inp.value.trim().toLowerCase(); if (!q) return; Object.values(w.players).filter(p => p.club && p.club !== c.id && !p.retired && !p.real && (p.name + (p.latin || '')).toLowerCase().includes(q)).slice(0, 6).forEach(p => list.appendChild(h('div', { class: 'benchp', onclick: () => run(type, { pid: p.id }) }, ovrBadge(p.ovr), p.name, h('span', { class: 'dim' }, ' ' + w.clubs[p.club].name), h('span', { class: 'tag warn', style: { marginLeft: 'auto' } }, label)))); }); return h('div', { class: 'col' }, inp, list); };
    const card = (type, body) => { const A = NX.Discipline.ACTIONS[type]; return h('div', { class: 'facility' }, h('div', { class: 'row between' }, h('b', null, A.name), h('span', { class: 'tag bad' }, '风险 ' + '●'.repeat(Math.min(5, A.sev)))), h('div', { class: 'hint' }, A.desc), body); };
    const ps=NX.Discipline.predictionState(w), pf=NX.Discipline.predictionFixtures(w).filter(f=>!ps.entries.some(x=>x.id===w.year+':'+f.key)).sort((a,b)=>Number(!!w.clubs[b.home].real&&!!w.clubs[b.away].real)-Number(!!w.clubs[a.home].real&&!!w.clubs[a.away].real)).slice(0,12);
    const submit=(f,pick)=>{const r=NX.Discipline.predict(w,f.key,pick);toast(r.ok?'已记录赛果竞猜':r.why,r.ok?'good':'bad');if(r.ok){NX.TheychatUI.persist(w);refresh();}};
    box.append(h('section',{class:'panel col'},h('h3',null,'赌球 · 游戏赛果竞猜'),h('div',{class:'hint'},'完全虚拟的免费竞猜：概率根据阵容实力、体能、教练及近期状态估算。猜中 +3 竞猜积分，不涉及真钱或俱乐部资金。'),h('div',{class:'kpi'},ps.points+' 分'),pf.map(f=>h('div',{class:'panel col'},h('b',null,w.clubs[f.home].name+' VS '+w.clubs[f.away].name),h('div',{class:'hint dynasty-forecast'},['主胜','平局','客胜'].map((s,i)=>s+' '+Object.values(NX.Dynasty.probabilities(w,f))[i]+'%').join(' · ')),h('div',{class:'row wrap'},['home','draw','away'].map((pick,i)=>h('button',{class:'btn sm',onclick:()=>submit(f,pick)},['主胜','平局','客胜'][i]))))),ps.entries.slice(0,8).map(x=>h('div',{class:'row between wrap'},h('span',null,(w.clubs[x.home]?.name||'主队')+' vs '+(w.clubs[x.away]?.name||'客队')),h('b',null,x.status==='pending'?'等待赛果':x.status==='correct'?'猜中 +3':'未猜中')))));
    box.append(
      h('div', { class: 'grid g4' }, h('div', { class: 'panel' }, stat('调查风险', Math.round(d.heat) + ' / 100', d.heat > 40 ? 'bad' : d.heat > 15 ? 'warn' : 'good')), h('div', { class: 'panel' }, stat('未暴露的违规', d.records.filter(r => !r.detected).length)), h('div', { class: 'panel' }, stat('进行中的调查', d.cases.filter(x => !x.closed).length, d.cases.some(x => !x.closed) ? 'bad' : '')), h('div', { class: 'panel' }, stat('守规赛季', d.cleanSeasons, 'good'))),
      ban ? h('div', { class: 'panel bad', role: 'status' }, ban) : null, d.coachBanWeeks > 0 ? h('div', { class: 'tag bad' }, `主教练禁赛剩余 ${d.coachBanWeeks} 周`) : null,
      result,
      h('div', { class: 'grid g3' },
        card('bribe', upcoming.length ? h('div', { class: 'col' }, sel(...upcoming.map(f => [f.key, `第${f.wk}周 ${w.clubs[f.home].short} vs ${w.clubs[f.away].short} · 裁判 ${NX.Discipline.refFor(w, f).name}`]))(fx, v => fx = v), h('div', { class: 'row' }, amt, h('button', { class: 'btn danger sm', onclick: () => run('bribe', { fixture: upcoming.find(f => f.key === fx), amount: +amt.value }) }, '行贿'))) : h('div', { class: 'dim' }, '未来几周没有比赛')),
        card('tapup', pickPlayer('接触', 'tapup')), card('leak', pickPlayer('放传闻', 'leak')),
        card('contact', (() => { const inp = h('input', { type: 'text', placeholder: '管理人员姓名', style: { width: '200px' } }); const list = h('div'); inp.addEventListener('input', () => { list.innerHTML = ''; const q = inp.value.trim().toLowerCase(); if (!q) return; Object.values(w.staff).filter(s => !s.retired && !s.real && s.club !== c.id && s.name.toLowerCase().includes(q)).slice(0, 6).forEach(s => list.appendChild(h('div', { class: 'benchp', onclick: () => run('contact', { sid: s.id }) }, `${s.name} · ${NX.Club.ROLE[s.role].cn} · ${s.rating}`))); }); return h('div', { class: 'col' }, inp, list); })()),
        card('bonus', h('button', { class: 'btn danger sm', onclick: () => run('bonus') }, '发放账外奖金')),
        card('pressure', (() => { let role = Object.keys(c.staff)[0]; return h('div', { class: 'row' }, sel(...Object.keys(c.staff).map(r => [r, NX.Club.ROLE[r].cn]))(role, v => role = v), h('button', { class: 'btn danger sm', onclick: () => run('pressure', { role }) }, '施压降薪')); })())),
      h('div', { class: 'grid g2' }, h('div', { class: 'panel' }, h('h3', null, '纪律委员会处罚梯度'), NX.Discipline.PEN.map(([th, n]) => h('div', { class: 'row between hint' }, h('span', null, n), h('span', null, `累计严重度 ≥ ${th}`)))),
        h('div', { class: 'panel' }, h('h3', null, '调查与处罚记录'), d.cases.length ? d.cases.slice().reverse().map(cs => h('div', { class: 'hint', style: { padding: '4px 0' } }, `${cs.y}·W${cs.wk} ${cs.title} — ${cs.closed ? '已裁定：' + cs.result.join('；') : '调查中（预计 '+NX.Discipline.dueLabel(w,cs)+' 宣判）'}`)) : h('div', { class: 'dim' }, '暂无记录。整个赛季守规经营可获得声誉、赞助与人才吸引力奖励。'))));
    return h('div', { class: 'col' }, h('h2', null, '幕后交易'), box);
  };
  TABS_IMPL.system = (w) => h('div', { class: 'col', style: { maxWidth: '640px' } }, h('h2', null, '存档与系统'),
    w.classicPending ? h('button',{class:'btn sm',onclick:()=>NX.ClassicUI.migrate(w)},'备份并提前切换经典赛历') : null,
    h('div', { class: 'panel col' }, h('div', { class: 'hint' }, `世界：${w.name} · 种子 ${w.seed} · 游戏版本 ${NX.VERSION} · 存档格式 v${NX.SAVE_VERSION}`), h('div', { class: 'hint' }, `数据规模：${Object.keys(w.players).length} 名球员（含退役档案）· ${Object.keys(w.clubs).length} 家俱乐部 · ${Object.keys(w.staff).length} 名管理人员 · ${Object.keys(w.referees).length} 名裁判`),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', onclick: () => saveNow() }, '立即保存'), h('button', { class: 'btn', onclick: async () => { const n = await prompt('另存为名称', w.name + ' ' + w.year); if (!n) return; const rec = await NX.Save.save(w, 's_' + w.seed + '_' + Date.now(), n); App.saveId = rec.id; toast(rec.syncPending ? '已保存在当前浏览器，联网后同步' : (NX.Account.configured ? '已另存到云端' : '已另存到当前浏览器'), 'good'); } }, '另存为'), h('button', { class: 'btn', onclick: () => go('saves') }, '存档管理'), h('button', { class: 'btn', onclick: NX.UI.settingsModal }, '设置'))),
    diffPanel(w));
  function diffPanel(w) {
    const D = NX.Diff, d = D.get(w);
    const box = h('div', { class: 'panel col' }, h('h3', null, '难度（随时可改，立即生效）'),
      h('div', { class: 'row wrap', style: { gap: '4px' } }, Object.entries(D.PRESETS).map(([k, v]) => h('button', { class: 'btn sm' + (d.preset === k ? ' primary' : ''), onclick: () => { D.setPreset(w, k); toast('难度已切换：' + v.name); refresh(); } }, v.name))),
      h('div', { class: 'hint' }, '比赛 AI 难度只改变 AI 的决策质量，不给 AI 加隐藏属性，也不让 AI 读取随机结果；其余倍率只作用于你的俱乐部。'));
    const num = (k, min, max, step) => h('label', { class: 'row between' }, h('span', null, D.KEYS[k]), h('span', { class: 'row' }, h('input', { type: 'range', min, max, step, value: d[k], oninput: e => { D.setKey(w, k, +e.target.value); e.target.nextSibling.textContent = Math.round(e.target.value * 100) + '%'; } }), h('b', { style: { width: '48px', textAlign: 'right' } }, Math.round(d[k] * 100) + '%')));
    box.append(h('label', { class: 'row between' }, h('span', null, D.KEYS.matchAI), sel(['casual', '休闲'], ['normal', '普通'], ['hard', '困难'], ['expert', '专家'], ['legend', '传奇'])(d.matchAI, v => { D.setKey(w, 'matchAI', v); toast('比赛 AI 难度已调整'); })));
    for (const k of ['growth', 'train', 'income', 'costs', 'transfer', 'injury','sponsor','staffAuto','mailSpeed','relation','ffp']) box.append(num(k, 0, 2, 0.05));
    box.append(h('div',{class:'hint'},'赞助难度影响任务目标；员工自主影响任务和招聘节奏；邮件速度影响正式转会报价；人际关系难度影响沟通；财政监管影响允许亏损与注册限制。'));
    if (d.infinite) box.append(h('div', { class: 'warn' }, '无限资源沙盒：资金保持充足，不会破产。'));
    return box;
  }
  NX.UI.saveNow = saveNow;
})(globalThis.NX = globalThis.NX || {});

