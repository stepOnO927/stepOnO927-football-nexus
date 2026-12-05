// NEXUS OS：游戏内手机系统（原创系统品牌与图标，交互接近现代手机）。
// 外壳、状态栏、灵动岛、手势条固定；只有当前 App 的内容区可以纵向滚动（.os-body）。
// 锁屏 → 主屏幕（多页 + 文件夹 + 小组件 + Dock）→ App；通知中心、App 切换器、系统搜索、深浅色模式。
(function (NX) {
  'use strict';
  const { h, toast } = NX.UI;
  const K = NX.Kit;
  const APPS = {}; const ORDER = [];
  function register(id, def) { if (!APPS[id]) ORDER.push(id); APPS[id] = Object.assign({ id }, def); }
  const st = { w: null, root: null, screen: null, stack: [], app: null, locked: true, page: 0, overlay: null };
  function osState(w) {
    w.os = w.os || {};
    const o = w.os; o.notifs = o.notifs || []; o.recent = o.recent || []; o.theme = o.theme || 'dark'; o.wall = o.wall || 'wall_city'; o.seen = o.seen || {};
    return o;
  }
  // ---------- 通知 ----------
  function notify(w, n) { const o = osState(w); n = Object.assign({ id: 'nt' + (o.nid = (o.nid || 0) + 1), y: w.year, wk: w.week, read: false }, n); o.notifs.unshift(n); if (o.notifs.length > 120) o.notifs.length = 120; return n; }
  function unreadBadge(w, id) { const a = APPS[id]; try { return a && a.badge ? a.badge(w) || 0 : 0; } catch (e) { return 0; } }
  // ---------- 灵动岛：实时活动 ----------
  function activities(w) {
    const out = []; const L = NX.OS.live || {};
    if (L.match) out.push({ kind: 'match', ic: '⚽', short: L.match.short, title: L.match.title, sub: L.match.sub, app: null });
    try {
      const nx = NX.Life.upcoming(w, 3)[0];
      if (nx) { const opp = w.clubs[nx.home === w.userClub ? nx.away : nx.home]; out.push({ kind: 'next', ic: '🏟', short: nx.week === w.week ? '本周比赛' : `${nx.week - w.week} 周后`, title: `下一场：${nx.home === w.userClub ? '主场' : '客场'} vs ${opp ? opp.name : '?'}`, sub: `第 ${nx.week} 周`, app: 'calendar' }); }
    } catch (e) { }
    const T = w.trips || {}; for (const t of Object.values(T).filter(t => t.status === 'booked').slice(0, 2)) out.push({ kind: 'flight', ic: '✈', short: t.flightNo, title: `${t.flightNo} · ${t.fromCity} → ${t.toCity}`, sub: `第 ${t.week} 周出发 · ${t.cabinName}`, app: 'air' });
    for (const s of Object.values(w.stays || {}).filter(s => s.status === 'booked').slice(0, 1)) out.push({ kind: 'hotel', ic: '🛏', short: '入住', title: `${s.hotelName} 入住提醒`, sub: `第 ${s.week} 周 · ${s.roomName} × ${s.rooms}`, app: 'stay' });
    const ord = ((w.gear && w.gear.orders) || []).concat((w.supply && w.supply.orders) || []).filter(o => o.status !== 'delivered');
    if (ord.length) out.push({ kind: 'parcel', ic: '📦', short: `${ord.length} 件配送中`, title: `${ord.length} 个订单正在配送`, sub: ord.slice(0, 2).map(o => o.id).join(' · '), app: ord[0].id && String(ord[0].id).startsWith('SP') ? 'supply' : 'footloop' });
    const th = (w.mail && w.mail.threads) ? Object.values(w.mail.threads).filter(t => t.awaiting) : [];
    if (th.length) out.push({ kind: 'mail', ic: '✉', short: `${th.length} 封待回复`, title: `${th.length} 封邮件等待对方回复`, sub: th[0].subject, app: 'mail' });
    const br = (w.news || [])[0]; if (br && br.y === w.year && br.wk === w.week) out.push({ kind: 'news', ic: '⚡', short: '突发', title: br.title, sub: br.outlet || 'NEXUS NEWS', app: 'news' });
    const led = ((w.ledger || [])[0]); if (led && led.amt > 0 && led.cat === 'sponsor' && led.y === w.year && led.wk === w.week) out.push({ kind: 'money', ic: '€', short: '+' + K.money(led.amt), title: '赞助奖金到账', sub: led.memo || '', app: 'bank' });
    const ch = w.chat ? Object.values(w.chat.threads || {}).reduce((a, t) => a + (t.unread || 0), 0) : 0;
    if (ch) out.push({ kind: 'chat', ic: '💬', short: `${ch} 条消息`, title: `${ch} 条未读聊天消息`, sub: '球员与员工', app: 'chat' });
    const task = w.staffTasks ? w.staffTasks.find(t => !t.done) : null; if (task) out.push({ kind: 'task', ic: '✓', short: '员工任务', title: task.title, sub: `${task.who} · 预计第 ${task.due} 周完成`, app: 'staff' });
    return out;
  }
  let islandIdx = 0, islandTimer = null;
  function islandEl(inPhone) {
    const el = h('div', { class: 'os-island' + (inPhone ? ' in-phone' : '') });
    const draw = () => {
      const w = st.w || NX.UI.App.w; if (!w) { el.innerHTML = ''; return; }
      const A = activities(w); el.innerHTML = '';
      if (!A.length) { el.classList.remove('has'); return; }
      el.classList.add('has'); const a = A[islandIdx % A.length];
      el.append(h('span', { class: 'isl-ic k-' + a.kind }, a.ic), h('span', { class: 'isl-s' }, a.short));
      el.onclick = e => { e.stopPropagation(); expandIsland(el, A, inPhone); };
    };
    draw(); el._draw = draw; return el;
  }
  function expandIsland(el, A, inPhone) {
    const host = inPhone && st.screen ? st.screen : document.body;
    const card = h('div', { class: 'os-island-x' + (inPhone ? ' in-phone' : '') }, A.slice(0, 6).map(a => h('div', { class: 'isl-row', onclick: () => { card.remove(); if (a.app) openApp(a.app); else if (a.kind === 'match') { } } }, h('span', { class: 'isl-ic big k-' + a.kind }, a.ic), h('div', { class: 'grow' }, h('b', null, a.title), h('div', { class: 'isl-sub' }, a.sub || '')), a.app ? h('span', { class: 'isl-go' }, '打开 ›') : null)));
    const off = e => { if (!card.contains(e.target)) { card.remove(); document.removeEventListener('mousedown', off, true); } };
    document.addEventListener('mousedown', off, true);
    host.append(card);
  }
  function tickIsland() { islandIdx++; document.querySelectorAll('.os-island').forEach(e => e._draw && e._draw()); }
  if (typeof window !== 'undefined' && !islandTimer) islandTimer = setInterval(tickIsland, 4000);
  // 兼容旧接口：比赛页面推送实时比分
  NX.OS_live = NX.OS_live || {};

  // ---------- 外壳 ----------
  function clock() { const d = new Date(); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; }
  function statusBar() {
    const w = st.w; const batt = 100 - ((NX.hashStr(String(w.year * 100 + w.week)) % 38));
    return h('div', { class: 'os-status' }, h('span', { class: 'os-time' }, clock()), h('span', { class: 'grow' }),
      h('span', { class: 'os-sig', html: '<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5" width="3" height="7" rx="1"/><rect x="10" y="2.5" width="3" height="9.5" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>' }),
      h('span', { class: 'os-wifi', html: '<svg viewBox="0 0 16 12"><path d="M8 11.5l2.2-2.6a3.4 3.4 0 00-4.4 0z"/><path d="M8 3.2c2.4 0 4.6.9 6.3 2.4l1.2-1.4A11 11 0 008 1.2 11 11 0 00.5 4.2l1.2 1.4A9 9 0 018 3.2z" opacity=".95"/><path d="M8 6.4c1.5 0 2.9.5 4 1.4l1.2-1.4A8 8 0 008 4.4a8 8 0 00-5.2 2l1.2 1.4c1.1-.9 2.5-1.4 4-1.4z"/></svg>' }),
      h('span', { class: 'os-batt' }, h('i', { style: { width: batt + '%' } }), h('em', null, batt)));
  }
  function wallpaper(w) { const o = osState(w); return `assets/img/wall/${o.wall}.jpg`; }
  function open(w, appId) {
    close(true);
    st.w = w; osState(w);
    const o = w.os;
    const phone = h('div', { class: 'os-phone' });
    const screen = h('div', { class: 'os-screen theme-' + o.theme });
    screen.style.setProperty('--wall', `url("${wallpaper(w)}")`);
    phone.append(screen, h('div', { class: 'os-btn-side' }));
    const bg = h('div', { class: 'os-backdrop', onmousedown: e => { if (e.target === bg) close(); } }, phone, h('div', { class: 'os-desk-hint' }, h('button', { class: 'os-desk-close', onclick: () => close() }, '✕ 收起手机'), h('span', null, 'Esc 收起 · 灵动岛可点击展开')));
    document.body.append(bg); document.documentElement.classList.add('os-open');
    st.root = bg; st.screen = screen; st.stack = []; st.app = null;
    window.addEventListener('keydown', onKey);
    if (appId) { st.locked = false; home(); openApp(appId); } else if (st.locked && !o.skipLock) lock(); else home();
  }
  function onKey(e) { if (e.key === 'Escape') { if (st.overlay) { st.overlay.remove(); st.overlay = null; } else if (st.app) closeApp(); else close(); } }
  function close(silent) { if (!st.root) return; st.root.remove(); st.root = null; document.documentElement.classList.remove('os-open'); window.removeEventListener('keydown', onKey); if (!silent && NX.UI.App.screen && NX.UI.refresh) try { NX.UI.refresh(); } catch (e) { } }
  function frame(content, opts = {}) {
    const s = st.screen; s.innerHTML = '';
    s.append(statusBar(), islandEl(true), content, h('div', { class: 'os-gesture', title: '回到主屏幕（长按：App 切换器）', onclick: () => { if (st.app) closeApp(); else home(); }, oncontextmenu: e => { e.preventDefault(); switcher(); } }, h('i')));
    const sb = s.querySelector('.os-status'); sb.onclick = () => notifCenter();
    if (opts.dark != null) s.classList.toggle('status-light', !!opts.dark);
  }
  // ---------- 锁屏 ----------
  function lock() {
    const w = st.w; const d = K.gameDate(w, w.week, 2);
    const ns = osState(w).notifs.filter(n => !n.read).slice(0, 4);
    const el = h('div', { class: 'os-lock' },
      h('div', { class: 'lk-date' }, K.fmtDate(d, true)), h('div', { class: 'lk-time' }, clock()),
      h('div', { class: 'lk-widgets' }, widgetNextMatch(w, true), widgetBank(w, true)),
      h('div', { class: 'lk-notifs' }, ns.map(n => notifCard(n))),
      h('div', { class: 'lk-unlock' }, h('div', { class: 'lk-bar' }), '轻点或上滑解锁'));
    el.onclick = () => { el.classList.add('up'); setTimeout(() => { st.locked = false; home(); }, 260); };
    frame(el, { dark: true });
  }
  // ---------- 主屏幕 ----------
  const LAYOUT = {
    pages: [
      ['@widgets', 'air', 'stay', 'footloop', 'supply', 'estate', 'market', 'staff', 'sponsor', 'bank', 'calendar', 'maps', 'social'],
      ['taobao', 'yorkbank', 'business', 'assistant', 'nexusweb', 'phonebook', 'browser', 'tube', 'reddit', 'wiki', 'careerlink', 'games', 'auction', 'relations', 'awards', 'career', '#生活', '#系统'],
    ],
    folders: { '生活': ['air', 'stay', 'maps', 'calendar'], '系统': ['settings', 'assets'] },
    dock: ['mail', 'theychat', 'chat', 'news'],
  };
  function iconEl(id, small) {
    const a = APPS[id]; if (!a) return null;
    const b = unreadBadge(st.w, id);
    return h('button', { class: 'os-app' + (small ? ' sm' : ''), 'data-app': id, onclick: e => openApp(id, e.currentTarget) }, h('div', { class: 'os-ico', html: typeof a.icon === 'function' ? a.icon(st.w) : a.icon }), b ? h('b', { class: 'os-badge' }, b > 99 ? '99+' : b) : null, small ? null : h('span', { class: 'os-lbl' }, a.name));
  }
  function folderEl(name) {
    const ids = LAYOUT.folders[name].filter(id => APPS[id]); const b = ids.reduce((s, id) => s + unreadBadge(st.w, id), 0);
    return h('button', { class: 'os-app', onclick: () => openFolder(name) }, h('div', { class: 'os-folder' }, ids.slice(0, 4).map(id => h('i', { html: APPS[id].icon && (typeof APPS[id].icon === 'function' ? APPS[id].icon(st.w) : APPS[id].icon) }))), b ? h('b', { class: 'os-badge' }, b) : null, h('span', { class: 'os-lbl' }, name));
  }
  function openFolder(name) {
    const ov = h('div', { class: 'os-folder-ov', onclick: e => { if (e.target === ov) { ov.remove(); st.overlay = null; } } }, h('div', { class: 'os-folder-t' }, name), h('div', { class: 'os-folder-box' }, LAYOUT.folders[name].map(id => iconEl(id))));
    st.screen.append(ov); st.overlay = ov;
  }
  function home() {
    const w = st.w; st.app = null;
    const pages = h('div', { class: 'os-pages' });
    const dots = h('div', { class: 'os-dots' });
    LAYOUT.pages.forEach((P, i) => {
      const g = h('div', { class: 'os-page' });
      if (i === 0) g.append(h('button', { class: 'os-search', onclick: () => search() }, '⌕ 搜索'));
      const grid = h('div', { class: 'os-grid' });
      for (const id of P) {
        if (id === '@widgets') { grid.append(widgetNextMatch(w), widgetBank(w)); continue; }
        if (id.startsWith('#')) { grid.append(folderEl(id.slice(1))); continue; }
        const e = iconEl(id); if (e) grid.append(e);
      }
      if (i === 1) grid.append(widgetNews(w));
      g.append(grid); pages.append(g); dots.append(h('i', { class: i === st.page ? 'on' : '' }));
    });
    pages.addEventListener('scroll', () => { const i = Math.round(pages.scrollLeft / pages.clientWidth); if (i !== st.page) { st.page = i; [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i)); } });
    const dock = h('div', { class: 'os-dock' }, LAYOUT.dock.map(id => iconEl(id, false)));
    frame(h('div', { class: 'os-home' }, pages, dots, dock));
    requestAnimationFrame(() => { pages.scrollLeft = st.page * pages.clientWidth; });
  }
  // ---------- 小组件（读取真实存档数据） ----------
  function widgetNextMatch(w, glass) {
    let nx = null; try { nx = NX.Life.upcoming(w, 6)[0]; } catch (e) { }
    const c = w.clubs[w.userClub];
    if (!nx || !c) return h('div', { class: 'os-widget wd-match' + (glass ? ' glass' : '') }, h('div', { class: 'wd-k' }, '下一场比赛'), h('div', { class: 'wd-v' }, '暂无赛程'));
    const opp = w.clubs[nx.home === c.id ? nx.away : nx.home] || {};
    const crest = cl => h('div', { class: 'wd-crest', style: { background: `linear-gradient(135deg,${(cl.colors || ['#888'])[0]},${(cl.colors || ['#888', '#444'])[1]})` } }, (cl.short || cl.name || '?').slice(0, 3));
    return h('div', { class: 'os-widget wd-match' + (glass ? ' glass' : ''), onclick: e => { e.stopPropagation(); if (!st.locked) openApp('calendar'); } },
      h('div', { class: 'wd-k' }, nx.week === w.week ? '本周 · 比赛日' : `第 ${nx.week} 周 · ${nx.week - w.week} 周后`),
      h('div', { class: 'wd-vs' }, crest(nx.home === c.id ? c : opp), h('span', null, 'VS'), crest(nx.home === c.id ? opp : c)),
      h('div', { class: 'wd-s' }, `${nx.home === c.id ? '主场' : '客场'} · ${opp.name || '?'}`));
  }
  function widgetBank(w, glass) {
    const c = w.clubs[w.userClub]; if (!c) return h('div');
    const L = (w.ledger || []).filter(x => x.y === w.year && x.wk >= w.week - 4);
    const inc = L.filter(x => x.amt > 0).reduce((a, x) => a + x.amt, 0), out = -L.filter(x => x.amt < 0).reduce((a, x) => a + x.amt, 0);
    return h('div', { class: 'os-widget wd-bank' + (glass ? ' glass' : ''), onclick: e => { e.stopPropagation(); if (!st.locked) openApp('bank'); } }, h('div', { class: 'wd-k' }, 'NEXUS BANK'), h('div', { class: 'wd-v' }, K.money(c.money)), h('div', { class: 'wd-s' }, h('span', { class: 'up' }, '▲ ' + K.money(inc)), ' ', h('span', { class: 'dn' }, '▼ ' + K.money(out)), ' · 近 4 周'));
  }
  function widgetNews(w) {
    const n = (w.news || [])[0];
    return h('div', { class: 'os-widget wd-news wide', onclick: () => openApp('news') }, h('div', { class: 'wd-k' }, 'NEXUS NEWS · 头条'), h('div', { class: 'wd-t' }, n ? n.title : '暂无新闻'), h('div', { class: 'wd-s' }, n ? `${n.outlet || ''} · ${K.ago(w, n.y, n.wk)}` : ''));
  }
  // ---------- App 打开 / 关闭 ----------
  function openApp(id, fromEl) {
    const a = APPS[id]; if (!a) return toast('这个 App 还没有安装', 'bad');
    const w = st.w; const o = osState(w);
    o.recent = [id].concat(o.recent.filter(x => x !== id)).slice(0, 8);
    if (a.external) { close(true); a.external(w); return; } // 打开桌面窗口的 App：先收起手机，避免两层界面叠在一起
    const body = h('div', { class: 'os-body' });
    const appEl = h('div', { class: 'os-appwin app-' + id + ' opening' }, body);
    if (fromEl && fromEl.getBoundingClientRect) { const r = fromEl.getBoundingClientRect(), s = st.screen.getBoundingClientRect(); appEl.style.transformOrigin = `${r.left - s.left + r.width / 2}px ${r.top - s.top + r.height / 2}px`; }
    st.app = { id, el: appEl, body };
    frame(appEl, { dark: !!a.darkStatus });
    const ctx = makeCtx(id, appEl, body); st.app.ctx = ctx;
    try { a.open(ctx); } catch (e) { console.error(e); body.innerHTML = ''; body.append(K.empty('App 出错了', String(e.message || e))); }
    requestAnimationFrame(() => appEl.classList.remove('opening'));
  }
  function closeApp() { const a = st.app; if (!a) return home(); a.el.classList.add('closing'); setTimeout(() => home(), 180); }
  function makeCtx(id, appEl, body) {
    const ctx = {
      w: st.w, id, el: appEl, body,
      // 页面栈：每个 App 自己画导航栏，push 新页面、pop 返回
      stack: [],
      render(fn) { ctx.stack = [fn]; draw(); },
      push(fn) { ctx.stack.push(fn); draw(true); },
      pop() { if (ctx.stack.length > 1) { ctx.stack.pop(); draw(false, true); } else closeApp(); },
      refresh() { const y = body.scrollTop; draw(); body.scrollTop = y; },
      close: closeApp, open: openApp, toast, sheet: (c, o) => K.sheet(appEl, c, o), notify: n => notify(st.w, n),
      fixed: null,
    };
    function draw(fwd, back) {
      const fn = ctx.stack[ctx.stack.length - 1];
      appEl.querySelectorAll('.os-fixed').forEach(x => x.remove());
      body.innerHTML = ''; body.scrollTop = 0;
      const out = fn(ctx); if (!out) return;
      const parts = Array.isArray(out) ? out : [out];
      for (const p of parts) { if (!p) continue; if (p.classList && (p.classList.contains('k-tabbar') || p.classList.contains('os-fixed-b'))) { p.classList.add('os-fixed'); appEl.append(p); } else if (p.classList && p.classList.contains('os-fixed-t')) { p.classList.add('os-fixed'); appEl.insertBefore(p, body); } else body.append(p); }
      appEl.classList.toggle('has-tabbar', !!appEl.querySelector('.k-tabbar.os-fixed, .os-fixed-b.os-fixed'));
      if (fwd || back) { body.classList.remove('slide-in', 'slide-back'); void body.offsetWidth; body.classList.add(fwd ? 'slide-in' : 'slide-back'); }
    }
    return ctx;
  }
  // ---------- 通知中心 / 切换器 / 搜索 ----------
  function notifCard(n) { const a = APPS[n.app]; return h('div', { class: 'os-notif' + (n.read ? ' read' : ''), onclick: e => { e.stopPropagation(); n.read = true; if (!st.locked && n.app) { st.overlay && st.overlay.remove(); st.overlay = null; openApp(n.app); } } }, h('div', { class: 'os-notif-ic', html: a ? (typeof a.icon === 'function' ? a.icon(st.w) : a.icon) : '' }), h('div', { class: 'grow' }, h('div', { class: 'os-notif-h' }, h('b', null, a ? a.name : 'NEXUS'), h('span', null, K.ago(st.w, n.y, n.wk))), h('div', { class: 'os-notif-t' }, n.title), n.body ? h('div', { class: 'os-notif-b' }, n.body) : null)); }
  function notifCenter() {
    if (st.locked) return; const w = st.w; const o = osState(w);
    const ov = h('div', { class: 'os-nc' }, h('div', { class: 'os-nc-top' }, h('div', { class: 'os-cc' },
      h('button', { class: 'cc-tile' + (o.theme === 'dark' ? ' on' : ''), onclick: () => { o.theme = o.theme === 'dark' ? 'light' : 'dark'; st.screen.className = 'os-screen theme-' + o.theme; ov.remove(); st.overlay = null; } }, o.theme === 'dark' ? '☾ 深色' : '☀ 浅色'),
      h('button', { class: 'cc-tile', onclick: () => { ov.remove(); st.overlay = null; switcher(); } }, '▭ 切换器'),
      h('button', { class: 'cc-tile', onclick: () => { ov.remove(); st.overlay = null; search(); } }, '⌕ 搜索'),
      h('button', { class: 'cc-tile', onclick: () => { st.locked = true; ov.remove(); st.overlay = null; lock(); } }, '🔒 锁屏')), h('div', { class: 'os-nc-t' }, '通知', h('button', { class: 'nc-clear', onclick: () => { o.notifs.forEach(n => n.read = true); ov.remove(); st.overlay = null; notifCenter(); } }, '全部已读'))),
      h('div', { class: 'os-nc-list' }, o.notifs.length ? o.notifs.slice(0, 40).map(notifCard) : K.empty('没有通知')), h('div', { class: 'os-nc-close', onclick: () => { ov.remove(); st.overlay = null; } }, h('i')));
    st.screen.append(ov); st.overlay = ov;
  }
  function switcher() {
    const w = st.w; const o = osState(w);
    const ov = h('div', { class: 'os-switch', onclick: e => { if (e.target === ov) { ov.remove(); st.overlay = null; } } }, h('div', { class: 'os-switch-row' }, o.recent.filter(id => APPS[id] && !APPS[id].external).map(id => h('div', { class: 'os-card' }, h('div', { class: 'os-card-h' }, h('i', { html: typeof APPS[id].icon === 'function' ? APPS[id].icon(w) : APPS[id].icon }), APPS[id].name, h('button', { class: 'os-card-x', onclick: e => { e.stopPropagation(); o.recent = o.recent.filter(x => x !== id); ov.remove(); st.overlay = null; switcher(); } }, '✕')), h('div', { class: 'os-card-b app-' + id + '-thumb', onclick: () => { ov.remove(); st.overlay = null; openApp(id); } }, h('div', { class: 'os-card-ico', html: typeof APPS[id].icon === 'function' ? APPS[id].icon(w) : APPS[id].icon }))))), o.recent.length ? null : h('div', { class: 'os-switch-empty' }, '最近没有打开的 App'));
    st.screen.append(ov); st.overlay = ov;
  }
  function search() {
    const w = st.w; const inp = h('input', { type: 'search', placeholder: '搜索 App、球员、俱乐部、新闻、邮件', autofocus: true });
    const res = h('div', { class: 'os-sr' });
    const run = () => {
      const q = inp.value.trim().toLowerCase(); res.innerHTML = ''; if (!q) { res.append(h('div', { class: 'os-sr-h' }, '建议'), h('div', { class: 'os-sr-apps' }, osState(w).recent.slice(0, 4).map(id => iconEl(id)))); return; }
      const apps = ORDER.filter(id => (APPS[id].name + id).toLowerCase().includes(q)).slice(0, 8);
      if (apps.length) res.append(h('div', { class: 'os-sr-h' }, 'App'), h('div', { class: 'os-sr-apps' }, apps.map(id => iconEl(id))));
      const pl = []; for (const p of Object.values(w.players)) { if (p.retired) continue; if ((p.name + ' ' + (p.latin || '')).toLowerCase().includes(q)) { pl.push(p); if (pl.length >= 8) break; } }
      if (pl.length) res.append(h('div', { class: 'os-sr-h' }, '球员'), pl.map(p => h('div', { class: 'os-sr-row', onclick: () => { ov.remove(); st.overlay = null; openApp('market'); setTimeout(() => NX.OS.marketProfile && NX.OS.marketProfile(p.id), 30); } }, K.avatar(p, 30), h('span', null, `${p.flag || ''} ${p.name}`), h('em', null, `${p.pos} · ${p.ovr}`))));
      const cl = Object.values(w.clubs).filter(c => c.name.toLowerCase().includes(q)).slice(0, 5);
      if (cl.length) res.append(h('div', { class: 'os-sr-h' }, '俱乐部'), cl.map(c => h('div', { class: 'os-sr-row' }, h('span', { class: 'os-sr-crest', style: { background: c.colors[0] } }), h('span', null, c.name), h('em', null, c.city || ''))));
      const nw = (w.news || []).filter(n => n.title.toLowerCase().includes(q)).slice(0, 5);
      if (nw.length) res.append(h('div', { class: 'os-sr-h' }, '新闻'), nw.map(n => h('div', { class: 'os-sr-row', onclick: () => { ov.remove(); st.overlay = null; openApp('news'); setTimeout(() => NX.OS.newsArticle && NX.OS.newsArticle(n.id), 30); } }, h('span', null, n.title))));
      const ml = (w.inbox || []).filter(m => (m.title || '').toLowerCase().includes(q)).slice(0, 5);
      if (ml.length) res.append(h('div', { class: 'os-sr-h' }, '邮件'), ml.map(m => h('div', { class: 'os-sr-row', onclick: () => { ov.remove(); st.overlay = null; openApp('mail'); } }, h('span', null, m.title))));
      if (!res.children.length) res.append(K.empty('没有找到结果'));
    };
    inp.oninput = run;
    const ov = h('div', { class: 'os-searchov' }, h('div', { class: 'os-sbar' }, inp, h('button', { onclick: () => { ov.remove(); st.overlay = null; } }, '取消')), res);
    st.screen.append(ov); st.overlay = ov; run(); setTimeout(() => inp.focus(), 50);
  }
  // 桌面上的灵动岛（不打开手机时也能看到实时活动）
  function mountDesktopIsland() { if (document.querySelector('.os-island.desk')) return; const el = islandEl(false); el.classList.add('desk'); document.body.append(el); }
  function refreshCurrent() { if (st.root && st.app && st.app.ctx && st.app.ctx.stack.length) st.app.ctx.refresh(); }
  NX.OS = Object.assign(NX.OS || {}, { refreshCurrent, register, APPS, ORDER, open, close, openApp, closeApp, notify, activities, osState, mountDesktopIsland, live: NX.OS ? NX.OS.live || {} : {}, LAYOUT, get w() { return st.w; } });
})(globalThis.NX = globalThis.NX || {});
