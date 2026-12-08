// NEXUS 手机：俱乐部操作系统（邮件 / 新闻 / 市场通知 / 日程 / 出行 / 财务 / 员工 / 赞助）与“灵动岛”通知。
// 所有 App 读取的都是真实的游戏数据；出行与酒店为游戏内虚构服务，不连接任何真实订票或支付系统。
(function (NX) {
  'use strict';
  const { h, modal, toast, App } = NX.UI;
  const U = NX.U, M = NX.M;
  let islandTimer = null;
  function island(text, onclick, ms = 5000) {
    let el = document.getElementById('dyn-island');
    if (!el) { el = h('div', { id: 'dyn-island', class: 'dyn-island hide' }); document.body.appendChild(el); }
    el.innerHTML = ''; el.append(h('span', { class: 'cyan' }, '●'), h('span', null, String(text)));
    el.onclick = () => { el.classList.add('hide'); if (onclick) onclick(); };
    el.classList.remove('hide');
    clearTimeout(islandTimer); islandTimer = setTimeout(() => el.classList.add('hide'), ms);
  }
  const MARKET_RE = /球探周报|经纪人|挂牌|清仓|租借|传奇|联系你|窗口/;
  // 周推进后：把新出现的市场机会推到灵动岛
  function afterWeek(w, inboxBefore, chatBefore = 0) {
    const incoming = NX.Theychat.threads(w).flatMap(t => t.messages.filter(m => m.id > chatBefore && !m.mine && !m.read).map(message => ({ contact: t.contact, message }))).sort((a, b) => b.message.id - a.message.id);
    if (incoming.length) {
      const first = incoming[0];
      const label = incoming.length === 1 ? `Theychat · ${first.contact.name}` : `Theychat · ${incoming.length} 条新消息`;
      island(label, () => open(w, 'theychat', incoming.length === 1 ? first.contact.id : null));
      return;
    }
    const fresh = w.inbox.filter(m => !inboxBefore.has(m.id) && !NX.Theychat.mailRead(m));
    const mk = fresh.filter(m => m.type === 'offer' || MARKET_RE.test(m.title || ''));
    if (mk.length) island(mk.length === 1 ? `📨 ${mk[0].title}` : `📨 ${mk.length} 条新的转会机会 · 点击查看`, () => open(w, 'mail'));
    else if (fresh.length) island(`📨 ${fresh.length} 条新消息`, () => open(w, 'mail'));
  }
  function open(w, app, threadId) {
    const c = w.clubs[w.userClub];
    const scr = h('div', { class: 'screen-in' });
    const mk = w.inbox.filter(m => !m.done && (m.type === 'offer' || MARKET_RE.test(m.title || ''))).length;
    const APPS = () => [
      ['air','✈','NEXUS AIR',0], ['stay','▣','NEXUS STAY',0], ['supply','▦','NEXUS SUPPLY',0], ['estate','⌂','NEXUS ESTATE',0], ['tasks','☑','员工任务',0], ['contacts','☏','通讯录',0], ['assets','ⓘ','资源诊断',0],
      ['theychat', '◫', 'Theychat', NX.Theychat.unread(w)],
      ['obey','O','Obey',0], ['taobao', '购', 'TaoBao', c.taobao?.orders.filter(o => o.status === 'shipping').length || 0],
      ['mail', '✉️', '邮件', NX.Theychat.mailUnread(w)], ['news', '📰', '新闻', 0], ['assistant', '◈', '智能助理', 0], ['market', '🔁', '转会', mk], ['cal', '📅', '日程', 0],
      ['bank', 'Y', 'York Bank', NX.Ownership.repayment(c)?.arrears ? 1 : 0], ['business', '◇', '商务拓展', 0],
      ['boss', 'B', 'BOSS直聘', NX.Boss.unread(w)],
      ['footloop', 'f.', 'FOOTLOOP', 0], ['web', '🌐', '浏览器', 0], ['me', '👤', '老板档案', 0], ['auction', '🏺', '特殊拍卖', 0], ['rel', '🕸️', '关系网', 0], ['games', '🎮', '游戏', 0], ['awards', '🏆', '颁奖典礼', 0], ['travel', '✈️', '出行', NX.Life ? NX.Life.upcomingAway(w).filter(f => !(w.travel || {})[f.key]).length : 0], ['fin', '💶', '财务', 0], ['staff', '👥', '员工', 0], ['spon', '🤝', '赞助', 0],
    ];
    const show = id => {
      scr.innerHTML = '';
      const back = h('button', { class: 'btn ghost sm', onclick: () => show(null) }, '‹ 主屏幕');
      if(!id){NX.PhoneShell.home(w,scr,APPS(),show);return;}
      NX.PhoneShell.remember(w,id);
      if (NX.OperationsUI.names[id]) {scr.append(back);NX.OperationsUI.open(w,scr,id,(next,tid)=>{threadId=tid;show(next||null)},threadId);return;}
      if (id === 'theychat') {
        NX.TheychatUI.open(w, scr, { id: threadId, home: () => { threadId = null; show(null); }, openMail: mailId => {
          close(); NX.UI.go('career', { tab: 'inbox', mailId });
        } });
        return;
      }
      if (id === 'footloop') { close(); NX.Footloop.open(w); return; }
      if (id === 'boss') { NX.BossUI.open(w,scr,()=>{threadId=null;show(null);},threadId); return; }
      const U2 = NX.Universe;
      if (id === 'web' || id === 'news' || id === 'assistant') { close(); U2.browser(w, id === 'web' ? undefined : id); return; }
      if (id === 'me') { close(); U2.career(w); return; }
      if (id === 'auction') { close(); U2.auction(w); return; }
      if (id === 'rel') { close(); U2.relations(w); return; }
      if (id === 'games') { close(); NX.Games.open(w); return; }
      if (id === 'awards') { const ys = Object.keys(w.awards || {}).sort().reverse(); scr.innerHTML = ''; scr.append(h('button', { class: 'btn ghost sm', onclick: () => show(null) }, '‹ 主屏幕'), ys.length ? ys.map(y => h('button', { class: 'btn', style: { display: 'block', margin: '6px 0' }, onclick: () => { close(); U2.ceremony(w, +y); } }, `${y} 年度颁奖典礼`)) : h('div', { class: 'hint' }, '每个赛季结束时举行颁奖典礼')); return; }
      scr.append(back);
      if (id === 'bank') { NX.OwnershipUI.bank(w, c, scr, () => show(id)); return; }
      if (id === 'business') { NX.OwnershipUI.business(w, c, scr, () => show(id)); return; }
      if (id === 'obey') { NX.DressingUI.shop(w,scr); return; }
      if (id === 'taobao') { NX.TaoBaoUI.open(w, scr); return; }
      if (id === 'mail') {
        scr.append(h('button', { class: 'btn sm', disabled: !NX.Theychat.mailUnread(w), onclick: () => {
          if (NX.Theychat.markAllMail(w)) {
            NX.TheychatUI.updateMailBadges(w);
            if (App.w === w && NX.UI.Settings.autosave) NX.UI.saveNow?.(true);
          }
          show('mail');
        } }, '全部标为已读'));
        for (const m of w.inbox.slice(0, 30)) scr.append(h('div', { class: 'panel', style: { padding: '6px', opacity: NX.Theychat.mailRead(m) ? .65 : 1, cursor: 'pointer' }, onclick: () => { close(); NX.UI.go('career', { tab: 'inbox', mailId: m.id }); } }, h('b', null, m.title), h('div', { class: 'hint' }, (m.body || '').slice(0, 80)))); }
      if (id === 'market') {
        const ms = w.inbox.filter(m => m.type === 'offer' || MARKET_RE.test(m.title || '')).slice(0, 20);
        if (!ms.length) scr.append(h('div', { class: 'hint' }, '暂时没有新的转会机会。球探周报每 4 周一次。'));
        for (const m of ms) scr.append(h('div', { class: 'panel', style: { padding: '6px', opacity: m.done ? .5 : 1 } }, h('b', null, m.title), h('div', { class: 'hint' }, (m.body || '').slice(0, 100)), h('div', { class: 'row' }, (m.pids || (m.pid ? [m.pid] : [])).slice(0, 3).map(id => w.players[id] ? h('button', { class: 'btn sm', onclick: () => NX.UI.showPlayer(w.players[id], w) }, w.players[id].short || w.players[id].name) : null))));
        scr.append(h('button', { class: 'btn sm primary', onclick: () => { close(); NX.UI.go('career', { tab: 'market' }); } }, '打开转会市场'));
      }
      if (id === 'cal') { const fx = NX.Life.upcoming(w, 10).slice(0, 10); for (const f of fx) scr.append(h('div', { class: 'panel', style: { padding: '6px' } }, `第 ${f.week} 周 · ${f.home === c.id ? '主场' : '客场'} vs ${(w.clubs[f.home === c.id ? f.away : f.home] || {}).name || '?'}`)); if (!fx.length) scr.append(h('div', { class: 'hint' }, '没有待进行的比赛')); }
      if (id === 'travel') {
        const L = NX.Life; const away = L.upcomingAway(w).slice(0, 4);
        scr.append(h('div', { class: 'hint' }, '为客场比赛安排交通和酒店（游戏内服务）。更好的安排花费更多，但球员赛前体能和士气更好；不预订时球队行政会自动安排经济舱 + 普通酒店。'));
        for (const f of away) {
          const b = (w.travel || {})[f.key]; const opp = w.clubs[f.home]||{};
          const label=b?(b.label||((L.TRANSPORT[b.t]?.name||'自行前往')+' + '+(L.HOTEL[b.h]?.name||'未订酒店'))):'';
          const box=h('div',{class:'panel col',style:{padding:'6px'}},h('b',null,'第 '+f.week+' 周 @ '+(opp.name||'对手')+'（'+(opp.city||'')+' · '+L.DIST[L.distance(w,f)]+'）'),
            b?h('div',{class:'good'},'已预订：'+label+'（体能 '+(b.fit>=0?'+':'')+b.fit+'，士气 '+(b.morale>=0?'+':'')+b.morale+'）'):null,
            h('div',{class:'row wrap'},h('button',{class:'btn sm',onclick:()=>{threadId=f.key;show('air')}},'管理航班'),h('button',{class:'btn sm',onclick:()=>{threadId=f.key;show('stay')}},'管理酒店')));
          if(b?.src==='apps'){box.append(h('div',{class:'hint'},'该行程由航空/酒店应用管理，可分别退订或改订。'));scr.append(box);continue;}
          const routes = Object.entries(L.TRANSPORT).filter(([key]) => L.quote(w, f, key, 'basic'));
          let transport = (routes.some(([key])=>key===b?.t)?b.t:null) || (routes.some(([key]) => key === 'economy') ? 'economy' : routes[0][0]);
          let hotel = L.HOTEL[b?.h]?b.h:'basic';
          const total = h('div', { class: 'hint' });
          const estimate = () => {
            const q = L.quote(w, f, transport, hotel);
            if(!q){total.textContent='该交通方式不适用，请重新选择';return;}
            total.textContent = `${U.money(q.cost)} · 体能 ${q.fit >= 0 ? '+' : ''}${q.fit} · 士气 ${q.morale >= 0 ? '+' : ''}${q.morale}`;
          };
          box.append(NX.UI.field('交通', NX.UI.sel(...routes.map(([key, option]) => [key, option.name]))(transport, v => { transport = v; estimate(); })),
            NX.UI.field('住宿', NX.UI.sel(...Object.entries(L.HOTEL).map(([key, option]) => [key, option.name]))(hotel, v => { hotel = v; estimate(); })),
            total, h('button', { class: 'btn sm primary', onclick: () => {
              const result = L.book(w, f.key, transport, hotel);
              toast(result.ok ? '行程已预订' : result.why, result.ok ? 'good' : 'bad');
              if(result.ok&&App.w===w&&NX.UI.Settings.autosave)NX.UI.saveNow?.(true);
              show('travel');
            } }, b ? '改订行程' : '预订行程'));
          estimate();
          scr.append(box);
        }
        if (!away.length) scr.append(h('div', { class: 'hint' }, '近期没有客场比赛'));
      }
      if (id === 'fin') { const inc = Object.values(c.fin.cur.income).reduce((a, b) => a + b, 0), exp = Object.values(c.fin.cur.expense).reduce((a, b) => a + b, 0); scr.append(h('div', { class: 'panel col' }, h('div', null, '资金 ', h('b', null, U.money(c.money))), NX.Ownership.debt(c) ? h('div', { class: 'warn' }, '债务 ' + U.money(NX.Ownership.debt(c))) : null, h('div', null, `本赛季收入 ${U.money(inc)} · 支出 ${U.money(exp)}`), h('div', null, `可签约周薪上限约 ${U.money(NX.Market.wageRoom(w, c))}`))); }
      if (id === 'staff') { for (const r of NX.Club.STAFF_ROLES) { const s = NX.Club.staffOf(w, c, r.id); scr.append(h('div', { class: 'panel', style: { padding: '6px' } }, h('b', null, r.cn), ' ', s ? `${s.name} · 评分 ${s.rating}` : h('span', { class: 'bad' }, '空缺'))); } }
      if (id === 'spon') {
        scr.append(h('button', { class: 'btn sm', onclick: () => show('boss') }, '打开 BOSS直聘'));
        scr.append(h('button', { class: 'btn sm', onclick: () => show('business') }, '主动联系赞助商'));
        const sp = c.sponsor;
        scr.append(h('div', { class: 'panel' }, sp ? `${sp.name || '赞助商'} · 至 ${sp.until} 年 · 每周 ${U.money(sp.weekly || 0)}` : '暂无赞助商'));
        for (const goal of NX.Club.sponsorGoals(w, c)) {
          scr.append(h('div', { class: 'panel col' }, h('b', null, `联赛胜场 ${Math.min(goal.wins, goal.target)}/${goal.target}`),
            h('div', { class: 'hint' }, `奖励 ${U.money(goal.reward)}`), h('button', { class: 'btn sm', disabled: goal.claimed || goal.wins < goal.target, onclick: () => {
              if (NX.Club.claimSponsorGoal(w, c, goal.target)) toast('赞助奖励已入账', 'good');
              show('spon');
            } }, goal.claimed ? '已领取' : '领取奖励')));
        }
      }
    };
    const close = modal(h('div', { class: 'phone' }, h('div', { class: 'row between' }, h('b', null, 'NEXUS OS'), h('span', { class: 'dim' }, c.short || c.name)), scr), { title: '📱 俱乐部手机' });
    show(app || null);
  }
  NX.Phone = { open, island, afterWeek };
})(globalThis.NX = globalThis.NX || {});

