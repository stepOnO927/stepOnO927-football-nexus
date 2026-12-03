// NEXUS NEWS（报纸风格）、NEXUS SOCIAL（社交媒体）、NEXUS BANK（手机银行）、日历、地图。
(function (NX) {
  'use strict';
  const { h } = NX.UI; const K = NX.Kit; const U = NX.U;
  const SVG = { home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9H3z"/></svg>', search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>', save: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg>', hot: '<svg viewBox="0 0 24 24"><path d="M12 3c2 4 6 5 6 10a6 6 0 01-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 1-5 1-7z"/></svg>', me: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></svg>', list: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>', card: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg>', chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>', loan: '<svg viewBox="0 0 24 24"><path d="M12 2v20M17 6H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>' };
  // ================= NEXUS NEWS =================
  function news(ctx) {
    const w = ctx.w; const S = { tab: 'home', cat: '', q: '' }; const saved = () => (w.newsSaved = w.newsSaved || []);
    const TY = NX.News.TYPE_CN;
    const thumb = n => K.img(NX.Pics ? NX.Pics.pick({ transfer: 'news_press', match: 'news_fans', title: 'news_trophy', youth: 'news_training', injury: 'news_training' }[n.type] || 'news_fans', NX.hashStr(n.id)) : null, '', 'nw-thumb');
    function home() {
      let L = (w.news || []).filter(n => !S.cat || n.type === S.cat); const top = L[0];
      const hot = (w.news || []).slice(0, 30).sort((a, b) => NX.hashStr(b.id) % 100 - NX.hashStr(a.id) % 100).slice(0, 5);
      return h('div', { class: 'nw' }, h('div', { class: 'nw-mast' }, h('div', { class: 'nw-date' }, `${w.year} 赛季 · 第 ${w.week} 周 · ${K.fmtDate(K.gameDate(w, w.week, 2), true)}`), h('div', { class: 'nw-logo' }, 'NEXUS NEWS'), h('div', { class: 'nw-motto' }, '足球世界的每一个瞬间')),
        h('div', { class: 'nw-cats hscroll' }, [['', '头条']].concat(Object.entries(TY).filter(([k]) => (w.news || []).some(n => n.type === k))).map(([k, l]) => h('button', { class: S.cat === k ? 'on' : '', onclick: () => { S.cat = k; ctx.refresh(); } }, l))),
        top ? h('div', { class: 'nw-lead', onclick: () => ctx.push(() => article(top.id)) }, thumb(top), h('div', { class: 'nw-kicker' }, (TY[top.type] || '新闻') + ' · ' + (top.outlet || 'NEXUS NEWS')), h('h1', null, top.title), h('p', null, (top.body || '').slice(0, 120))) : K.empty('暂无新闻'),
        !S.cat ? h('div', { class: 'nw-hot' }, h('div', { class: 'nw-sec' }, '热门'), hot.map((n, i) => h('div', { class: 'nw-hotrow', onclick: () => ctx.push(() => article(n.id)) }, h('b', null, i + 1), h('span', null, n.title)))) : null,
        h('div', { class: 'nw-sec' }, S.cat ? TY[S.cat] : '最新'), L.slice(1, 40).map(n => h('div', { class: 'nw-row', onclick: () => ctx.push(() => article(n.id)) }, h('div', { class: 'grow' }, h('div', { class: 'nw-kicker' }, (TY[n.type] || '新闻') + ' · ' + K.ago(w, n.y, n.wk)), h('div', { class: 'nw-t' }, n.title), h('div', { class: 'nw-src' }, n.outlet || 'NEXUS NEWS')), thumb(n))));
    }
    function article(id) {
      const n = (w.news || []).find(x => x.id === id); if (!n) return K.empty('文章不存在');
      const A = NX.Media.article(w, n); const sv = saved().includes(id); const inp = h('input', { placeholder: '发表你的评论…' });
      return h('div', { class: 'nw nw-art' }, h('div', { class: 'nw-artbar' }, h('button', { onclick: () => ctx.pop() }, '‹ 返回'), h('span', { class: 'grow' }), h('button', { onclick: () => { const s = saved(); const i = s.indexOf(id); if (i >= 0) s.splice(i, 1); else s.push(id); ctx.refresh(); } }, sv ? '★ 已收藏' : '☆ 收藏')),
        h('div', { class: 'nw-kicker big' }, (TY[n.type] || '新闻')), h('h1', { class: 'nw-h1' }, A.title), h('div', { class: 'nw-sub' }, A.sub), h('div', { class: 'nw-by' }, `文 / ${A.author} · ${A.outlet} · ${n.y} 赛季第 ${n.wk} 周`),
        h('figure', { class: 'nw-fig' }, K.img(A.img, '', 'nw-figimg'), h('figcaption', null, A.imgCap)), A.paras.map(p => h('p', { class: 'nw-p' }, p)),
        A.related.length ? h('div', { class: 'nw-rel' }, h('div', { class: 'nw-sec' }, '相关文章'), A.related.map(r => h('div', { class: 'nw-relrow', onclick: () => ctx.push(() => article(r.id)) }, r.title))) : null,
        h('div', { class: 'nw-sec' }, `评论（${A.comments.length}）`), A.comments.map(c => h('div', { class: 'nw-cm' + (c.official ? ' off' : '') }, h('b', null, c.user), c.official ? h('span', { class: 'nw-offi' }, '商家官方账号') : null, h('div', null, c.text), h('span', { class: 'nw-like' }, `👍 ${c.likes}`))),
        h('div', { class: 'nw-cmbox' }, inp, h('button', { onclick: () => { if (!inp.value.trim()) return; NX.Media.comment(w, id, inp.value.trim().slice(0, 200)); ctx.refresh(); } }, '发布')));
    }
    function search() { const inp = h('input', { type: 'search', placeholder: '搜索新闻标题与正文', value: S.q, oninput: e => { S.q = e.target.value; clearTimeout(ctx.tq); ctx.tq = setTimeout(() => ctx.refresh(), 250); } }); const L = S.q ? (w.news || []).filter(n => (n.title + n.body).includes(S.q)).slice(0, 40) : []; setTimeout(() => inp.focus(), 30); return h('div', { class: 'nw' }, h('div', { class: 'nw-searchbar' }, inp), L.map(n => h('div', { class: 'nw-row', onclick: () => ctx.push(() => article(n.id)) }, h('div', { class: 'grow' }, h('div', { class: 'nw-t' }, n.title), h('div', { class: 'nw-src' }, `${n.outlet || ''} · ${K.ago(w, n.y, n.wk)}`)))), S.q && !L.length ? K.empty('没有找到相关新闻') : null); }
    function savedPage() { const L = saved().map(id => (w.news || []).find(n => n.id === id)).filter(Boolean); return h('div', { class: 'nw' }, h('div', { class: 'nw-sec', style: { marginTop: '6px' } }, '我的收藏'), L.length ? L.map(n => h('div', { class: 'nw-row', onclick: () => ctx.push(() => article(n.id)) }, h('div', { class: 'grow' }, h('div', { class: 'nw-t' }, n.title)))) : K.empty('还没有收藏文章')); }
    const tabs = () => K.tabbar([['home', SVG.home, '头条'], ['search', SVG.search, '搜索'], ['saved', SVG.save, '收藏', saved().length]], S.tab, k => { S.tab = k; ctx.render(root); }, 'nw-tabs');
    const root = () => [S.tab === 'home' ? home() : S.tab === 'search' ? search() : savedPage(), tabs()];
    NX.OS.newsArticle = id => ctx.push(() => article(id));
    ctx.render(root);
  }
  // ================= NEXUS SOCIAL =================
  function social(ctx) {
    const w = ctx.w; const M = NX.Media; const S = M.socialState(w); const T = { tab: 'feed' };
    const nf = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(0) + 'K' : String(n);
    const av = (a, s) => a && a.p ? K.avatar(a.p, s) : h('div', { class: 'so-av0', style: { width: s + 'px', height: s + 'px', background: a && a.club ? a.club.colors[0] : `hsl(${NX.hashStr(a ? a.id : 'x') % 360},60%,55%)` } }, a ? (a.name || '?').slice(0, 1) : '?');
    function postEl(p) {
      const a = M.account(w, p.from); if (!a) return null; const liked = !!S.likes[p.id], rp = !!S.reposts[p.id], sv = !!S.saved[p.id];
      return h('div', { class: 'so-post' }, h('div', { class: 'so-ph', onclick: () => ctx.push(() => profile(p.from)) }, av(a, 42), h('div', { class: 'grow' }, h('div', null, h('b', null, a.name), a.verified ? h('span', { class: 'so-ver' }, '✓') : null, h('span', { class: 'so-handle' }, ` @${a.handle} · ${K.ago(w, p.y, p.wk)}`)), h('div', { class: 'so-kind' }, a.kind))),
        h('div', { class: 'so-text' }, p.text.split(/(#[^\s#，。！？]+)/).map(s => s.startsWith('#') ? h('span', { class: 'so-tag', onclick: () => { T.tag = s; T.tab = 'trend'; ctx.render(root); } }, s) : s)), p.img ? K.img(p.img, '', 'so-img') : null,
        p.news ? h('button', { class: 'so-link', onclick: () => { ctx.open('news'); setTimeout(() => NX.OS.newsArticle && NX.OS.newsArticle(p.news), 50); } }, '📰 阅读全文') : null,
        p.replies.length ? h('div', { class: 'so-reps' }, p.replies.slice(-3).map(r => { const ra = M.account(w, r.from); return h('div', null, h('b', null, ra ? ra.name : r.from), ' ', r.text); })) : null,
        h('div', { class: 'so-acts' }, h('button', { onclick: () => replyTo(p) }, '💬 ' + nf(p.replies.length + (NX.hashStr(p.id) % 40))), h('button', { class: rp ? 'on rp' : '', onclick: () => { S.reposts[p.id] = !rp; p.reposts += rp ? -1 : 1; ctx.refresh(); } }, '🔁 ' + nf(p.reposts)), h('button', { class: liked ? 'on lk' : '', onclick: () => { S.likes[p.id] = !liked; p.likes += liked ? -1 : 1; ctx.refresh(); } }, (liked ? '♥ ' : '♡ ') + nf(p.likes)), h('button', { class: sv ? 'on' : '', onclick: () => { S.saved[p.id] = !sv; ctx.refresh(); } }, sv ? '🔖' : '🏷')));
    }
    function replyTo(p) { const ta = h('textarea', { rows: 3, placeholder: '发表回复（会出现在这条动态下面）' }); const close = ctx.sheet(h('div', { class: 'so-compose' }, ta, h('button', { class: 'so-btn', onclick: () => { if (!ta.value.trim()) return; p.replies.push({ from: 'me', text: ta.value.trim().slice(0, 200) }); close(); ctx.refresh(); } }, '回复')), { title: '回复' }); }
    function compose() { const ta = h('textarea', { rows: 5, placeholder: '分享新鲜事……（可以 #话题）' }); const close = ctx.sheet(h('div', { class: 'so-compose' }, ta, h('button', { class: 'so-btn', onclick: () => { const v = ta.value.trim(); if (!v) return; const p = M.post(w, 'me', v.slice(0, 280), { likes: 0 }); const r = K.rnd(p.id); p.likes = Math.floor(r() * 400 * ((w.clubs[w.userClub] || {}).reputation || 40) / 40); setTimeout(() => { p.replies.push({ from: 'u:' + K.pick(r, M.HANDLES), text: K.pick(r, ['老板亲自下场发帖了！', '说得好！', '先把后防线补强了再说', '这条我先赞了']) }); }, 10); close(); T.tab = 'feed'; ctx.render(root); } }, '发布')), { title: '发布动态' }); }
    function feed(filter) { const L = S.posts.filter(filter || (() => true)).slice(0, 60); return h('div', { class: 'so' }, L.length ? L.map(postEl) : K.empty('还没有动态', '推进一周后，球员、俱乐部、媒体和球迷会根据真实事件发帖')); }
    function trend() { const tr = M.trending(w); const tag = T.tag; return h('div', { class: 'so' }, h('div', { class: 'so-trends' }, h('div', { class: 'so-sec' }, '热门话题'), tr.map(([t, v], i) => h('div', { class: 'so-trow' + (t === tag ? ' on' : ''), onclick: () => { T.tag = t; ctx.refresh(); } }, h('span', null, `${i + 1}`), h('div', { class: 'grow' }, h('b', null, t), h('div', { class: 'dim' }, `${Math.round(v * 1.3)}K 讨论`))))), tag ? h('div', null, h('div', { class: 'so-sec' }, tag), S.posts.filter(p => p.tags.includes(tag)).slice(0, 30).map(postEl)) : null); }
    function profile(k) {
      const a = M.account(w, k); if (!a) return K.empty('用户不存在'); const fol = !!S.follow[k]; const L = S.posts.filter(p => p.from === k).slice(0, 30);
      return h('div', { class: 'so so-prof' }, h('div', { class: 'so-cover', style: { background: a.club ? `linear-gradient(120deg,${a.club.colors[0]},${a.club.colors[1]})` : a.p && w.clubs[a.p.club] ? `linear-gradient(120deg,${w.clubs[a.p.club].colors[0]},#111)` : 'linear-gradient(120deg,#7c3aed,#ff5fa2)' }, h('button', { class: 'so-back', onclick: () => ctx.pop() }, '‹')),
        h('div', { class: 'so-pinfo' }, av(a, 72), h('div', { class: 'row between' }, h('div', null, h('h2', null, a.name, a.verified ? h('span', { class: 'so-ver' }, '✓') : null), h('div', { class: 'dim' }, `@${a.handle} · ${a.kind}`)), k !== 'me' ? h('button', { class: 'so-btn' + (fol ? ' ghost' : ''), onclick: () => { S.follow[k] = !fol; ctx.refresh(); } }, fol ? '已关注' : '关注') : null), h('div', { class: 'so-stats' }, h('span', null, h('b', null, nf(a.followers + (fol ? 1 : 0))), ' 粉丝'), h('span', null, h('b', null, nf(30 + NX.hashStr(k) % 900)), ' 关注'), h('span', null, h('b', null, L.length), ' 动态')), a.p ? h('button', { class: 'so-link', onclick: () => NX.UI.showPlayer(a.p, w) }, '查看球员档案') : null), L.map(postEl), L.length ? null : K.empty('还没有发过动态'));
    }
    function search() { const inp = h('input', { type: 'search', placeholder: '搜索用户或内容', oninput: e => { T.q = e.target.value; clearTimeout(ctx.tq); ctx.tq = setTimeout(() => ctx.refresh(), 250); }, value: T.q || '' }); const q = (T.q || '').trim(); const users = q ? [...new Set(S.posts.map(p => p.from))].map(k => M.account(w, k)).filter(a => a && (a.name + a.handle).toLowerCase().includes(q.toLowerCase())).slice(0, 10) : []; setTimeout(() => inp.focus(), 30); return h('div', { class: 'so' }, h('div', { class: 'so-search' }, inp), users.map(a => h('div', { class: 'so-urow', onclick: () => ctx.push(() => profile(a.id)) }, av(a, 38), h('div', null, h('b', null, a.name), h('div', { class: 'dim' }, `@${a.handle} · ${nf(a.followers)} 粉丝`)))), q ? S.posts.filter(p => p.text.includes(q)).slice(0, 20).map(postEl) : null); }
    const tabs = () => K.tabbar([['feed', SVG.home, '推荐'], ['follow', SVG.list, '关注'], ['trend', SVG.hot, '热门'], ['search', SVG.search, '搜索'], ['me', SVG.me, '我']], T.tab, k => { T.tab = k; ctx.render(root); }, 'so-tabs');
    const head = () => h('div', { class: 'so-head' }, h('div', { class: 'so-logo' }, 'nexus', h('b', null, 'social')), h('button', { class: 'so-new', onclick: compose }, '+'));
    const root = () => [head(), T.tab === 'feed' ? feed() : T.tab === 'follow' ? feed(p => S.follow[p.from] || p.from === 'me') : T.tab === 'trend' ? trend() : T.tab === 'search' ? search() : profile('me'), tabs()];
    ctx.render(root);
  }
  // ================= NEXUS BANK =================
  const CATCN = { wages: '工资支出', staff: '员工工资', transfer: '转会', transfers: '转会', sponsor: '赞助收入', tickets: '门票收入', matchday: '比赛日收入', tv: '转播收入', prize: '奖金', merch: '周边商品', travel: '出行（机票 / 酒店）', equipment: '装备与器材', facilities: '设施建设', property: '房地产', refund: '退款', sales: '二手出售', loan: '贷款', interest: '利息', insurance: '保险', youth: '青训', other: '其他', bonus: '奖金' };
  function bank(ctx) {
    const w = ctx.w; const c = w.clubs[w.userClub]; const B = () => (w.bank = w.bank || { loans: [], insurance: false });
    const T = { tab: 'home', cat: '' };
    const L = () => w.ledger || [];
    const sparkline = () => { const pts = L().slice(0, 40).reverse(); if (pts.length < 2) return h('div', { class: 'bk-nochart' }, '交易流水会从这次更新之后开始记录'); const vs = pts.map(p => p.bal), mn = Math.min(...vs), mx = Math.max(...vs) || 1; const W = 330, Hh = 90; const d = vs.map((v, i) => `${i ? 'L' : 'M'}${(i / (vs.length - 1) * W).toFixed(1)},${(Hh - (v - mn) / ((mx - mn) || 1) * (Hh - 10) - 5).toFixed(1)}`).join(''); return h('div', { class: 'bk-chart', html: `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><defs><linearGradient id="bkg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38e8a0" stop-opacity=".45"/><stop offset="1" stop-color="#38e8a0" stop-opacity="0"/></linearGradient></defs><path d="${d}L${W},${Hh}L0,${Hh}Z" fill="url(#bkg)"/><path d="${d}" fill="none" stroke="#38e8a0" stroke-width="2.2"/></svg>` }); };
    const txRow = x => h('div', { class: 'bk-tx' }, h('div', { class: 'bk-txic ' + (x.amt > 0 ? 'in' : 'out') }, x.amt > 0 ? '↓' : '↑'), h('div', { class: 'grow' }, h('b', null, x.memo || CATCN[x.cat] || x.cat), h('div', { class: 'bk-txs' }, `${CATCN[x.cat] || x.cat} · ${x.y} 赛季第 ${x.wk} 周 · 流水号 ${x.id}`)), h('div', { class: 'bk-amt ' + (x.amt > 0 ? 'in' : 'out') }, (x.amt > 0 ? '+' : '−') + U.money(Math.abs(x.amt))));
    function home() {
      const mo = L().filter(x => x.y === w.year && x.wk > w.week - 4); const inc = mo.filter(x => x.amt > 0).reduce((a, x) => a + x.amt, 0), out = -mo.filter(x => x.amt < 0).reduce((a, x) => a + x.amt, 0);
      const sum = cat => -L().filter(x => x.y === w.year && x.cat === cat && x.amt < 0).reduce((a, x) => a + x.amt, 0);
      const wageBill = c.squad.reduce((a, id) => a + ((w.players[id] && w.players[id].contract && w.players[id].contract.wage) || (w.players[id] && w.players[id].wage) || 0), 0);
      const bills = [{ t: '球员工资（每周）', v: wageBill, wk: w.week + 1 }].concat(B().loans.filter(l => l.left > 0).map(l => ({ t: `贷款还款 ${l.id}`, v: l.pay, wk: w.week + 1 })), ((w.estate && w.estate.leases) || []).map(l => ({ t: `租金：${l.name}`, v: l.rent, wk: w.week + 1 })), B().insurance ? [{ t: '球员伤病保险保费', v: insPremium(), wk: w.week + 1 }] : []);
      return h('div', { class: 'bk' }, h('div', { class: 'bk-top' }, h('div', { class: 'bk-hi' }, `${c.name} · 俱乐部账户`), h('div', { class: 'bk-bal' }, U.money(c.money)), h('div', { class: 'bk-av' }, `可用资金 ${U.money(Math.max(0, c.money - wageBill * 2))}（保留两周工资）`), sparkline()),
        h('div', { class: 'bk-kpis' }, h('div', null, h('span', null, '近 4 周收入'), h('b', { class: 'in' }, '+' + U.money(inc))), h('div', null, h('span', null, '近 4 周支出'), h('b', { class: 'out' }, '−' + U.money(out)))),
        h('div', { class: 'bk-kpis three' }, h('div', null, h('span', null, '本赛季赞助'), h('b', null, U.money(L().filter(x => x.y === w.year && x.cat === 'sponsor').reduce((a, x) => a + x.amt, 0)))), h('div', null, h('span', null, '本赛季工资'), h('b', null, U.money(sum('wages') + sum('staff')))), h('div', null, h('span', null, '本赛季转会'), h('b', null, U.money(sum('transfer') + sum('transfers'))))),
        h('div', { class: 'bk-sec' }, '待支付账单'), bills.map(b => h('div', { class: 'bk-bill' }, h('span', null, b.t), h('span', { class: 'dim' }, `第 ${b.wk} 周`), h('b', null, U.money(b.v)))),
        h('div', { class: 'bk-sec row between' }, h('span', null, '最近交易'), h('button', { class: 'bk-link', onclick: () => { T.tab = 'tx'; ctx.render(root); } }, '全部 ›')), L().slice(0, 8).map(txRow), L().length ? null : K.empty('暂无交易', '推进一周或在 App 内消费后，这里会显示每一笔流水'));
    }
    function tx() { const cats = [...new Set(L().map(x => x.cat))]; const list = L().filter(x => !T.cat || x.cat === T.cat).slice(0, 200); return h('div', { class: 'bk' }, h('div', { class: 'bk-h' }, '完整流水'), h('div', { class: 'bk-cats hscroll' }, [['', '全部']].concat(cats.map(k => [k, CATCN[k] || k])).map(([k, l]) => K.chip(l, T.cat === k, () => { T.cat = k; ctx.refresh(); }, 'bk-chip'))), list.map(txRow), list.length ? null : K.empty('没有记录')); }
    function report() {
      const S = c.fin.season || { income: {}, expense: {} }; const I = Object.entries(S.income || {}).sort((a, b) => b[1] - a[1]), E = Object.entries(S.expense || {}).sort((a, b) => b[1] - a[1]); const ti = I.reduce((a, x) => a + x[1], 0), te = E.reduce((a, x) => a + x[1], 0);
      const bar = (k, v, tot, cls) => h('div', { class: 'bk-bar' }, h('div', { class: 'row between' }, h('span', null, CATCN[k] || k), h('b', null, U.money(v))), h('div', { class: 'bk-barbg' }, h('i', { class: cls, style: { width: (v / (tot || 1) * 100).toFixed(1) + '%' } })));
      const own = (w.estate && w.estate.owned) || []; const assets = own.reduce((a, o) => a + (o.price || 0), 0); const sqv = c.squad.reduce((a, id) => a + ((w.players[id] || {}).value || 0), 0); const debt = B().loans.reduce((a, l) => a + l.pay * l.left, 0) + (c.debt || 0);
      return h('div', { class: 'bk' }, h('div', { class: 'bk-h' }, `${w.year} 赛季财务报告`), h('div', { class: 'bk-kpis' }, h('div', null, h('span', null, '总收入'), h('b', { class: 'in' }, U.money(ti))), h('div', null, h('span', null, '总支出'), h('b', { class: 'out' }, U.money(te)))), h('div', { class: 'bk-sec' }, '收入构成'), I.map(([k, v]) => bar(k, v, ti, 'in')), h('div', { class: 'bk-sec' }, '支出构成（预算执行）'), E.map(([k, v]) => bar(k, v, te, 'out')),
        h('div', { class: 'bk-sec' }, '资产负债'), h('div', { class: 'bk-bill' }, h('span', null, '现金'), h('b', null, U.money(c.money))), h('div', { class: 'bk-bill' }, h('span', null, '房地产（NEXUS ESTATE）'), h('b', null, U.money(assets))), h('div', { class: 'bk-bill' }, h('span', null, '球员市场估值'), h('b', null, U.money(sqv))), h('div', { class: 'bk-bill' }, h('span', null, '负债（贷款 + 历史债务）'), h('b', { class: 'out' }, U.money(debt))), h('div', { class: 'bk-bill tot' }, h('span', null, '净资产'), h('b', null, U.money(c.money + assets + sqv - debt))));
    }
    function insPremium() { return Math.round(c.squad.reduce((a, id) => a + ((w.players[id] || {}).wage || 0), 0) * 0.04 / 100) * 100; }
    function loans() {
      const b = B(); const cap = Math.round(c.reputation * c.reputation * 6000 / 1e5) * 1e5; const used = b.loans.filter(l => l.left > 0).reduce((a, l) => a + l.pay * l.left, 0);
      const opts = [[0.25, 26, 0.045], [0.5, 52, 0.06], [1, 104, 0.075]];
      return h('div', { class: 'bk' }, h('div', { class: 'bk-h' }, '贷款与保险'), h('div', { class: 'bk-card2' }, h('div', { class: 'dim' }, '授信额度（按俱乐部声望评估）'), h('div', { class: 'bk-big' }, U.money(cap)), h('div', { class: 'dim' }, `已用 ${U.money(used)}`)),
        h('div', { class: 'bk-sec' }, '申请贷款'), opts.map(([k, wk, rate]) => { const amt = Math.round(cap * k / 1e5) * 1e5; const pay = Math.round(amt * (1 + rate * wk / 52) / wk / 100) * 100; return h('div', { class: 'bk-loan' }, h('div', { class: 'grow' }, h('b', null, U.money(amt)), h('div', { class: 'dim' }, `${wk} 周 · 年利率 ${(rate * 100).toFixed(1)}% · 每周还 ${U.money(pay)}`)), h('button', { class: 'bk-btn', disabled: used + pay * wk > cap * 1.2, onclick: () => { b.loans.push({ id: 'LN' + (b.loans.length + 1), amt, pay, left: wk, y: w.year }); c.money += amt; NX.Club.book(c, 'income', 'loan', amt, `NEXUS BANK 贷款 ${wk} 周`); ctx.toast('贷款已到账', 'good'); ctx.refresh(); } }, '申请')); }),
        h('div', { class: 'bk-sec' }, '我的贷款'), b.loans.length ? b.loans.map(l => h('div', { class: 'bk-bill' }, h('span', null, `${l.id} · ${U.money(l.amt)}`), h('span', { class: 'dim' }, l.left > 0 ? `剩 ${l.left} 周` : '已还清'), l.left > 0 ? h('button', { class: 'bk-link', onclick: () => { const due = l.pay * l.left * 0.97; if (c.money < due) return ctx.toast('资金不足', 'bad'); c.money -= due; NX.Club.book(c, 'expense', 'loan', due, `提前还清 ${l.id}（优惠 3%）`); l.left = 0; ctx.refresh(); } }, '提前还清') : null)) : h('div', { class: 'dim', style: { padding: '0 16px' } }, '没有贷款'),
        h('div', { class: 'bk-sec' }, '球员伤病保险'), h('div', { class: 'bk-loan' }, h('div', { class: 'grow' }, h('b', null, b.insurance ? '已投保' : '未投保'), h('div', { class: 'dim' }, `每周保费 ${U.money(insPremium())}；球员受伤期间，保险公司每周赔付其工资的 60%`)), h('button', { class: 'bk-btn', onclick: () => { b.insurance = !b.insurance; ctx.refresh(); } }, b.insurance ? '退保' : '投保')),
        h('div', { class: 'bk-sec' }, '合同付款记录'), L().filter(x => ['transfer', 'transfers', 'wages', 'staff'].includes(x.cat)).slice(0, 15).map(txRow));
    }
    const tabs = () => K.tabbar([['home', SVG.card, '账户'], ['tx', SVG.list, '流水'], ['report', SVG.chart, '报告'], ['loans', SVG.loan, '贷款保险']], T.tab, k => { T.tab = k; ctx.render(root); }, 'bk-tabs');
    const root = () => [T.tab === 'home' ? home() : T.tab === 'tx' ? tx() : T.tab === 'report' ? report() : loans(), tabs()];
    ctx.render(root);
  }
  // 每周：贷款还款与保险
  NX.BankSim = { weekly(w) { const b = w.bank; const c = w.clubs[w.userClub]; if (!b || !c) return; for (const l of b.loans) if (l.left > 0) { c.money -= l.pay; NX.Club.book(c, 'expense', 'loan', l.pay, `贷款还款 ${l.id}`); l.left--; } if (b.insurance) { const prem = Math.round(c.squad.reduce((a, id) => a + ((w.players[id] || {}).wage || 0), 0) * 0.04 / 100) * 100; c.money -= prem; NX.Club.book(c, 'expense', 'insurance', prem, '球员伤病保险保费'); const claim = c.squad.map(id => w.players[id]).filter(p => p && p.injury > 0).reduce((a, p) => a + (p.wage || 0) * 0.6, 0); if (claim) { c.money += Math.round(claim); NX.Club.book(c, 'income', 'insurance', Math.round(claim), '伤病保险赔付'); } } } };
  // ================= 日历 =================
  function calendar(ctx) {
    const w = ctx.w; const c = w.clubs[w.userClub]; const T = { view: 'month', wk: w.week, sel: null };
    function events(week) {
      const out = [];
      try { for (const f of NX.Season.weekFixtures(w, week)) if (f.home === c.id || f.away === c.id) { const opp = w.clubs[f.home === c.id ? f.away : f.home]; out.push({ day: 6, t: '比赛', title: `${f.home === c.id ? '主场' : '客场'} vs ${opp ? opp.name : '?'}`, kind: 'match', time: '20:00' }); } } catch (e) { }
      if (week >= w.week) { out.push({ day: 1, t: '训练', title: '全队训练', kind: 'train', time: '10:00' }); out.push({ day: 3, t: '训练', title: '战术训练 + 录像课', kind: 'train', time: '10:00' }); }
      for (const t of Object.values(w.trips || {})) if (t.week === week && t.status !== 'cancelled') out.push({ day: t.day || 4, t: '航班', title: `${t.flightNo} ${t.from}→${t.to}`, kind: 'flight', time: t.dep });
      for (const s of Object.values(w.stays || {})) if (s.week === week && s.status !== 'cancelled') out.push({ day: 5, t: '酒店', title: `入住 ${s.hotelName}`, kind: 'hotel', time: '15:00' });
      for (const e of (w.calendarEvents || [])) if (e.week === week) out.push({ day: 2, t: e.kind === 'match' ? '比赛' : '会议', title: e.title, kind: e.kind || 'meeting', time: '14:00' });
      for (const p of c.squad.map(id => w.players[id]).filter(Boolean)) if (p.contractEnd === w.year && week === NX.Season.LEAGUE_WEEKS - 2) out.push({ day: 0, t: '合同', title: `${p.name} 合同即将到期`, kind: 'deadline' });
      if (NX.Season.WINDOWS && NX.Season.WINDOWS.some(x => x[1] === week)) out.push({ day: 6, t: '截止', title: '转会窗口关闭', kind: 'deadline' });
      return out.sort((a, b) => a.day - b.day);
    }
    function month() {
      const base = T.wk - (T.wk % 4); const d0 = K.gameDate(w, base, 0); const days = [];
      for (let i = 0; i < 28; i++) days.push({ wk: base + Math.floor(i / 7), day: i % 7, d: K.gameDate(w, base, i) });
      return h('div', { class: 'ca' }, h('div', { class: 'ca-head' }, h('button', { onclick: () => { T.wk = Math.max(0, T.wk - 4); ctx.refresh(); } }, '‹'), h('div', { class: 'ca-mt' }, `${d0.getUTCFullYear()} 年 ${d0.getUTCMonth() + 1} 月`), h('button', { onclick: () => { T.wk += 4; ctx.refresh(); } }, '›')), K.seg([['month', '月'], ['week', '周'], ['day', '日程']], T.view, k => { T.view = k; ctx.refresh(); }, 'ca-seg'),
        h('div', { class: 'ca-wd' }, ['一', '二', '三', '四', '五', '六', '日'].map(x => h('span', null, x))), h('div', { class: 'ca-grid' }, days.map(x => { const E = events(x.wk).filter(e => e.day === x.day); const today = x.wk === w.week && x.day === 2; return h('div', { class: 'ca-cell' + (today ? ' today' : '') + (T.sel && T.sel.wk === x.wk && T.sel.day === x.day ? ' sel' : ''), onclick: () => { T.sel = x; ctx.refresh(); } }, h('b', null, x.d.getUTCDate()), h('div', { class: 'ca-dots' }, E.slice(0, 3).map(e => h('i', { class: 'k-' + e.kind })))); })),
        T.sel ? h('div', { class: 'ca-list' }, h('div', { class: 'ca-sec' }, `${K.fmtDate(T.sel.d, true)} · 第 ${T.sel.wk} 周`), events(T.sel.wk).filter(e => e.day === T.sel.day).map(evRow), events(T.sel.wk).filter(e => e.day === T.sel.day).length ? null : h('div', { class: 'dim' }, '没有安排')) : null);
    }
    const evRow = e => h('div', { class: 'ca-ev k-' + e.kind }, h('span', { class: 'ca-time' }, e.time || '全天'), h('div', null, h('b', null, e.title), h('div', { class: 'dim' }, e.t)));
    function week() { return h('div', { class: 'ca' }, h('div', { class: 'ca-head' }, h('button', { onclick: () => { T.wk = Math.max(0, T.wk - 1); ctx.refresh(); } }, '‹'), h('div', { class: 'ca-mt' }, `第 ${T.wk} 周`), h('button', { onclick: () => { T.wk++; ctx.refresh(); } }, '›')), K.seg([['month', '月'], ['week', '周'], ['day', '日程']], T.view, k => { T.view = k; ctx.refresh(); }, 'ca-seg'), [0, 1, 2, 3, 4, 5, 6].map(d => { const E = events(T.wk).filter(e => e.day === d); return h('div', { class: 'ca-wrow' }, h('div', { class: 'ca-wday' }, h('b', null, K.gameDate(w, T.wk, d).getUTCDate()), h('span', null, K.WD[K.gameDate(w, T.wk, d).getUTCDay()])), h('div', { class: 'grow' }, E.length ? E.map(evRow) : h('div', { class: 'ca-free' }, '空闲'))); })); }
    function agenda() { const out = []; for (let k = w.week; k < w.week + 8; k++) for (const e of events(k)) out.push(Object.assign({ wk: k }, e)); return h('div', { class: 'ca' }, h('div', { class: 'ca-head' }, h('div', { class: 'ca-mt' }, '日程')), K.seg([['month', '月'], ['week', '周'], ['day', '日程']], T.view, k => { T.view = k; ctx.refresh(); }, 'ca-seg'), out.map(e => h('div', null, h('div', { class: 'ca-sec' }, `第 ${e.wk} 周 · ${K.fmtDate(K.gameDate(w, e.wk, e.day), true)}`), evRow(e)))); }
    ctx.render(() => T.view === 'month' ? month() : T.view === 'week' ? week() : agenda());
  }
  // ================= 地图 =================
  function maps(ctx) {
    const w = ctx.w; const c = w.clubs[w.userClub]; const cities = NX.Travel.cities(w); const T = { sel: c.city, layer: 'all' };
    const pos = city => { const k = NX.hashStr(city); return { x: 30 + (k % 1000) / 1000 * 300, y: 70 + ((k >> 10) % 1000) / 1000 * 360 }; };
    function view() {
      const me = pos(c.city); const selP = pos(T.sel); const dist = NX.Travel.km(c.city, T.sel);
      const svg = `<svg viewBox="0 0 360 500"><defs><pattern id="mg" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#d4e6d4" stroke-width=".7"/></pattern></defs><rect width="360" height="500" fill="#e8f2e8"/><rect width="360" height="500" fill="url(#mg)"/><path d="M0 330 C80 300 140 380 230 340 S360 300 360 320 V500 H0Z" fill="#bcdcf5"/><path d="M40 0 C70 120 20 260 90 500" stroke="#f7d36b" stroke-width="5" fill="none" opacity=".8"/><path d="M0 180 C120 160 220 230 360 190" stroke="#fff" stroke-width="7" fill="none"/>` +
        `<path d="M${me.x},${me.y} Q${(me.x + selP.x) / 2},${Math.min(me.y, selP.y) - 40} ${selP.x},${selP.y}" stroke="#0a5bd8" stroke-width="2" stroke-dasharray="5 4" fill="none"/>` +
        cities.map(x => { const p = pos(x.city); const mine = x.city === c.city, sel = x.city === T.sel; return `<g class="mp-pin" data-c="${x.city.replace(/"/g, '')}"><circle cx="${p.x}" cy="${p.y}" r="${sel || mine ? 8 : 5}" fill="${mine ? '#ff3b30' : sel ? '#0a5bd8' : '#475569'}" stroke="#fff" stroke-width="2"/>${sel || mine ? `<text x="${p.x}" y="${p.y - 12}" text-anchor="middle" font-size="11" font-weight="700" fill="#111">${x.city.replace(/[<&]/g, '')}</text>` : ''}</g>`; }).join('') + '</svg>';
      const box = h('div', { class: 'mp-map', html: svg }); box.addEventListener('click', e => { const g = e.target.closest('.mp-pin'); if (g) { T.sel = g.getAttribute('data-c'); ctx.refresh(); } });
      const here = Object.values(w.clubs).filter(x => x.city === T.sel); const hs = NX.Travel.hotels(w, T.sel).slice(0, 4); const own = ((w.estate && w.estate.owned) || []).filter(o => o.city === T.sel);
      return h('div', { class: 'mp' }, box, h('div', { class: 'mp-card' }, h('div', { class: 'mp-t' }, T.sel), h('div', { class: 'dim' }, T.sel === c.city ? '主场所在城市' : `距离 ${c.city} 约 ${dist} km · 飞行约 ${Math.round(35 + dist / 13.5)} 分钟 · ${dist < 650 ? '可乘大巴' : '建议乘飞机'}`),
        h('div', { class: 'mp-sec' }, '🏟 球场'), here.map(x => h('div', { class: 'mp-row' }, h('i', { style: { background: x.colors[0] } }), `${x.stadium || x.name + ' 主场'} · ${x.name}`)),
        h('div', { class: 'mp-sec' }, '✈ 机场'), h('div', { class: 'mp-row' }, `${T.sel} 国际机场（${NX.Travel.iata(T.sel)}）`),
        h('div', { class: 'mp-sec' }, '🛏 酒店'), hs.map(x => h('div', { class: 'mp-row', onclick: () => ctx.open('stay') }, `${x.name} · ★${x.rating.toFixed(1)} · 距球场 ${x.dist} km`)),
        own.length ? h('div', null, h('div', { class: 'mp-sec' }, '🏢 我的资产'), own.map(o => h('div', { class: 'mp-row' }, `${o.name}（${NX.Estate.TYPES[o.type].cn}）`))) : null,
        T.sel !== c.city ? h('button', { class: 'mp-btn', onclick: () => ctx.open('air') }, `预订去 ${T.sel} 的航班`) : null));
    }
    ctx.render(view);
  }
  NX.OS.register('news', { name: '新闻', icon: NX.OSIcons.news, open: news, badge: w => (w.news || []).filter(n => n.y === w.year && n.wk === w.week).length });
  NX.OS.register('social', { name: 'Social', icon: NX.OSIcons.social, open: social });
  NX.OS.register('bank', { name: 'NEXUS BANK', icon: NX.OSIcons.bank, open: bank });
  NX.OS.register('calendar', { name: '日历', icon: NX.OSIcons.calendar, open: calendar });
  NX.OS.register('maps', { name: '地图', icon: NX.OSIcons.maps, open: maps });
})(globalThis.NX = globalThis.NX || {});
