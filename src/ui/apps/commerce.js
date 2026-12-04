// 手机里的商业类 App：FOOTLOOP（潮流球鞋电商）、NEXUS SUPPLY（综合采购）、NEXUS ESTATE（球场与房地产）、NEXUS SPONSOR（赞助平台）。
// 每个 App 有自己的品牌色、字体层级、导航方式和内容布局；数据全部来自游戏世界（NX.Gear / NX.Supply / NX.Estate / NX.SponsorHub）。
(function (NX) {
  'use strict';
  const { h } = NX.UI; const K = NX.Kit; const U = NX.U;
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const SV = {
    home: ic('<path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z"/>'), grid: ic('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    bag: ic('<path d="M6 8h12l-1 13H7z"/><path d="M9 8V6a3 3 0 016 0v2"/>'), box: ic('<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>'), user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'),
    heart: ic('<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z"/>'), search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'), map: ic('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
    key: ic('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>'), star: ic('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'), doc: ic('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>'), cart: ic('<path d="M3 4h2l2.5 11h11L21 7H6.5"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>'),
    shoe: ic('<path d="M3 16c0-3 1-7 3-9l4 3c2 1 5 2 8 2 2 0 3 1 3 3v2H3z"/><path d="M3 18h18"/>'),
  };
  const pics = (cat, k) => NX.Pics ? NX.Pics.pick(cat, NX.hashStr(String(k))) : null;
  const pics2 = (cat, k, n) => { const L = (NX.Pics && NX.Pics.IDX[cat]) || []; if (!L.length) return [null]; const s = NX.hashStr(String(k)); return Array.from({ length: Math.min(n, L.length) }, (_, i) => L[(s + i) % L.length]); };

  // ======================= FOOTLOOP =======================
  function footloop(ctx) {
    const w = ctx.w; const G = NX.Gear, BD = NX.BootData, FL = NX.Footloop; const g = G.init(w);
    const T = { tab: 'home', brand: '', q: '', filter: '', player: '', surface: 'FG', budget: 0 };
    const all = () => Object.values(G.catalog(w));
    const brandName = P => P.real ? P.brand : ((BD.BRANDS.find(b => b.id === P.brand) || { name: P.series }).name);
    const card = P => h('div', { class: 'fl2-card', onclick: () => ctx.push(() => detail(P.id)) },
      h('div', { class: 'fl2-ph', html: FL.pic(P, 0, 'side', 180) }), g.favs.includes(P.id) ? h('i', { class: 'fl2-fav' }, '♥') : null,
      h('div', { class: 'fl2-b' }, brandName(P)), h('div', { class: 'fl2-n' }, P.model), h('div', { class: 'fl2-p' }, U.money(G.priceOf(w, P.id)), G.priceOf(w, P.id) < P.price ? h('s', null, U.money(P.price)) : null),
      h('div', { class: 'fl2-m' }, `★ ${BD.userScore(P)} · 装备 ${P.rating}`));
    function home() {
      const L = all(); const photo = L.filter(P => P.photo); const lim = L.filter(P => P.limited).slice(0, 6); const odd = L.filter(P => P.odd).slice(0, 6);
      const brands = [...new Set(L.filter(P => P.real).map(P => P.brand))];
      const hero = photo[NX.hashStr('flhero' + w.week) % photo.length] || L[0];
      return h('div', { class: 'fl2' }, h('div', { class: 'fl2-top' }, h('div', { class: 'fl2-logo' }, 'FOOTLOOP', h('b', null, '.')), h('button', { class: 'fl2-ib', onclick: () => { T.tab = 'search'; ctx.render(root); } }, h('i', { html: SV.search }))),
        h('div', { class: 'fl2-hero', onclick: () => ctx.push(() => detail(hero.id)) }, h('div', { class: 'fl2-heroimg', html: FL.pic(hero, 0, 'side', 360) }), h('div', { class: 'fl2-herot' }, h('span', null, '本周主推'), h('b', null, hero.model), h('em', null, U.money(G.priceOf(w, hero.id)) + ' →'))),
        h('div', { class: 'fl2-brands hscroll' }, brands.map(b => h('button', { onclick: () => { T.brand = b; T.tab = 'shop'; ctx.render(root); } }, b))),
        h('div', { class: 'fl2-sec' }, h('b', null, '实物照片 · 经典与球员版'), h('span', null, `${photo.length} 款`)), h('div', { class: 'fl2-grid' }, photo.slice(0, 6).map(card)),
        lim.length ? [h('div', { class: 'fl2-sec' }, h('b', null, 'LIMITED DROP 限量发售'), h('span', null, '售完即止')), h('div', { class: 'fl2-row hscroll' }, lim.map(card))] : null,
        h('div', { class: 'fl2-sec' }, h('b', null, '奇葩专区'), h('span', null, '兄弟便利店 / 老杰克')), h('div', { class: 'fl2-grid' }, odd.map(card)));
    }
    function shop() {
      let L = all();
      if (T.brand) L = L.filter(P => brandName(P) === T.brand || P.brand === T.brand);
      if (T.filter === 'photo') L = L.filter(P => P.photo); if (T.filter === 'sale') L = L.filter(P => G.priceOf(w, P.id) < P.price); if (T.filter === 'orig') L = L.filter(P => !P.real);
      if (T.filter === 'vault') L = L.filter(P => P.vault);
      if (T.q) { const q = T.q.toLowerCase(); L = L.filter(P => (P.brand + P.series + P.model).toLowerCase().includes(q)); }
      return h('div', { class: 'fl2' }, h('div', { class: 'fl2-top' }, h('div', { class: 'fl2-h' }, T.brand || '全部商品'), T.brand ? h('button', { class: 'fl2-clr', onclick: () => { T.brand = ''; ctx.refresh(); } }, '清除品牌') : null),
        h('div', { class: 'fl2-chips hscroll' }, [['', '全部'], ['photo', '有实物照片'], ['sale', '折扣'], ['orig', '原创品牌'], ['vault', '天价鞋柜']].map(([k, l]) => h('button', { class: T.filter === k ? 'on' : '', onclick: () => { T.filter = k; ctx.refresh(); } }, l))),
        h('div', { class: 'fl2-count' }, `${L.length} 件商品`), h('div', { class: 'fl2-grid' }, L.slice(0, 60).map(card)));
    }
    function fit() {
      const squad = w.clubs[w.userClub].squad.map(id => w.players[id]).filter(Boolean);
      const player = squad.find(p => p.id === T.player) || squad[0];
      if (!player) return K.empty('当前阵容没有球员');
      const recommendations = G.recommend(w, player, { surface: T.surface, budget: T.budget || undefined });
      return h('div', { class: 'fl2' },
        h('div', { class: 'fl2-top' }, h('div', { class: 'fl2-h' }, '按位置和场地配鞋')),
        NX.UI.sel(...squad.map(p => [p.id, `${p.short || p.name} · ${p.pos}`]))(player.id, id => { T.player = id; ctx.refresh(); }),
        NX.UI.sel(...Object.entries(BD.SOLES).filter(([key]) => key !== 'MG'))(T.surface, surface => { T.surface = surface; ctx.refresh(); }),
        NX.UI.sel([0, '不限预算'], [250, '€250 以内'], [1000, '€1,000 以内'], [10000, '€10,000 以内'])(T.budget, budget => { T.budget = Number(budget); ctx.refresh(); }),
        recommendations.length ? recommendations.map(({ P, sole }) =>
          h('div', { class: 'fl2-line', onclick: () => ctx.push(() => detail(P.id, player, sole)) },
            h('div', { class: 'fl2-lph', html: FL.pic(P, 0, 'side', 96) }), h('div', null, h('b', null, P.model),
              h('div', { class: 'dim' }, `${sole} · ${U.money(G.priceOf(w, P.id))}`)))) : K.empty('没有符合预算的鞋款'));
    }
    function detail(sku, player, suggestedSole) {
      const P = G.prod(w, sku); if (!P) return K.empty('商品不存在');
      let sole = suggestedSole || P.soles[0], size = player ? G.shoeSize(player) : 42, forWho = player?.id || '';
      const sq = w.clubs[w.userClub].squad.map(id => w.players[id]).filter(Boolean);
      const rv = BD.reviewsOf(P, 5); const st = G.stockOf(w, sku); const fav = g.favs.includes(sku);
      const radar = h('div', { class: 'fl2-radar', html: FL.gearRadar([P.stats], 210) });
      const statRow = h('div', { class: 'fl2-stats' }, G.MAINS.map((m, i) => h('div', { class: P.stats[i] < 0 ? 'neg' : P.stats[i] > 0 ? 'pos' : '' }, h('span', null, G.MAIN_CN[m]), h('b', null, (P.stats[i] > 0 ? '+' : '') + P.stats[i]))));
      const sizes = h('div', { class: 'fl2-sizes' }, [38, 39, 40, 41, 42, 43, 44, 45, 46].map(s => h('button', { class: s === size ? 'on' : '', onclick: e => { size = s; sizes.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, s)));
      const soles = h('div', { class: 'fl2-sizes' }, P.soles.map(s => h('button', { class: s === sole ? 'on' : '', title: BD.SOLES[s], onclick: e => { sole = s; soles.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, s)));
      const who = h('select', { class: 'fl2-sel', onchange: e => { forWho = e.target.value; } }, [h('option', { value: '' }, '放入装备仓库（按所选鞋码）'), h('option', { value: 'team' }, `全队批量（${sq.length} 双，自动匹配鞋码）`)].concat(sq.map(p => h('option', { value: p.id, selected: p.id === forWho ? true : null }, `给 ${p.short || p.name}（${G.shoeSize(p)} 码）`))));
      return [h('div', { class: 'fl2 fl2-det' }, h('div', { class: 'fl2-dbar' }, h('button', { onclick: () => ctx.pop() }, '‹'), h('span', null, brandName(P)), h('button', { class: fav ? 'on' : '', onclick: () => { const i = g.favs.indexOf(sku); if (i >= 0) g.favs.splice(i, 1); else g.favs.push(sku); ctx.refresh(); } }, '♥')),
        h('div', { class: 'fl2-dimg', html: FL.pic(P, 0, 'side', 380) }), P.photo ? h('div', { class: 'fl2-credit', html: FL.credit(P.photo[0]) }) : P.real ? h('div', { class: 'fl2-credit' }, '该型号暂无自由许可实物照片，显示为程序化示意图（不含品牌标志）。') : null,
        h('div', { class: 'fl2-dinfo' }, h('div', { class: 'fl2-dn' }, P.model), h('div', { class: 'fl2-dp' }, U.money(G.priceOf(w, sku)), h('span', null, `库存 ${st} · ${P.tier || P.series}`)),
          h('div', { class: 'fl2-meta' }, h('span', null, `用户评分 ★ ${BD.userScore(P)}`), h('span', null, `装备评分 ${P.rating}`), h('span', null, `耐久 ${P.dur || 100}`), P.special ? h('span', { class: 'sp' }, '特殊效果：' + ((BD.SPECIAL[P.special] || {}).n || P.special)) : null),
          h('p', { class: 'fl2-desc' }, P.desc || `${brandName(P)} ${P.series} 系列。${P.year ? P.year + ' 年发布。' : ''}`),
          h('div', { class: 'fl2-lab' }, '六边形属性（穿上后在比赛中临时生效，不写入球员基础能力）'), h('div', { class: 'fl2-radwrap' }, radar, statRow),
          P.displayOnly ? h('div', { class: 'fl2-lab' }, '博物馆收藏品 · 入库后可在生涯的 Footloop 博物馆展出') :
            [h('div', { class: 'fl2-lab' }, '鞋底 / 场地适配'), soles, h('div', { class: 'fl2-lab' }, '鞋码'), sizes, h('div', { class: 'fl2-lab' }, '购买给'), who],
          h('div', { class: 'fl2-lab' }, `用户评论（${rv.length}）`), rv.map(r => h('div', { class: 'fl2-rv' + (r.official ? ' off' : '') }, h('div', null, h('b', null, r.user), h('span', null, '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars)), r.official ? h('em', null, '商家官方账号') : null), h('p', null, r.text))))),
        h('div', { class: 'os-fixed-b fl2-buy' }, h('div', null, h('small', null, '合计'), h('b', null, U.money(G.priceOf(w, sku)))), h('button', { onclick: () => {
          const line = { sku, sole, size, qty: 1 }; if (forWho === 'team') line.for = 'team'; else if (forWho) line.pid = forWho;
          const r = G.addToCart(w, line); ctx.toast(r.ok ? '已加入购物袋' : r.why, r.ok ? 'good' : 'bad');
        } }, '加入购物袋'))];
    }
    function bag() {
      const c = w.clubs[w.userClub]; let ship = 'std'; const box = h('div');
      const draw = () => { box.innerHTML = ''; const t = G.cartTotal(w, ship);
        box.append(h('div', { class: 'fl2-top' }, h('div', { class: 'fl2-h' }, `购物袋（${g.cart.length}）`)),
          g.cart.length ? g.cart.map((l, i) => { const P = G.prod(w, l.sku); return h('div', { class: 'fl2-line' }, h('div', { class: 'fl2-lph', html: FL.pic(P, 0, 'side', 96) }), h('div', { class: 'grow' }, h('b', null, P.model), h('div', { class: 'dim' }, `${l.sole} · ${l.for === 'team' ? '全队批量' : l.pid ? '给 ' + (w.players[l.pid] || {}).name : l.size + ' 码'}`), h('div', null, U.money(G.priceOf(w, l.sku)))), h('button', { class: 'fl2-x', onclick: () => { g.cart.splice(i, 1); draw(); } }, '×')); }) : K.empty('购物袋是空的', '去首页挑一双吧'),
          g.cart.length ? h('div', { class: 'fl2-ship' }, Object.entries(G.SHIP).map(([k, s]) => h('label', { class: ship === k ? 'on' : '' }, h('input', { type: 'radio', name: 'sh', checked: ship === k, onchange: () => { ship = k; draw(); } }), h('b', null, s.n), h('span', null, s.cost ? '+' + U.money(s.cost) : '免运费')))) : null,
          g.cart.length ? h('div', { class: 'fl2-sum' }, h('div', null, h('span', null, '商品'), h('b', null, U.money(t.items))), h('div', null, h('span', null, '运费'), h('b', null, U.money(t.ship))), h('div', { class: 'tot' }, h('span', null, '应付（俱乐部账户）'), h('b', null, U.money(t.total))), h('div', { class: 'dim' }, `账户余额 ${U.money(c.money)}`),
            h('button', { class: 'fl2-pay', onclick: () => { const r = G.checkout(w, ship); if (!r.ok) return ctx.toast(r.why, 'bad'); ctx.toast(`下单成功：${r.order.id}`, 'good'); T.tab = 'orders'; ctx.render(root); } }, '确认订单并支付')) : null); };
      draw(); return box;
    }
    function orders() {
      return h('div', { class: 'fl2' }, h('div', { class: 'fl2-top' }, h('div', { class: 'fl2-h' }, '订单与物流')), g.orders.length ? g.orders.slice(0, 20).map(o => h('div', { class: 'fl2-order' }, h('div', { class: 'row between' }, h('b', null, o.id), h('span', { class: 'fl2-st ' + o.status }, { paid: '已支付', shipping: '运输中', delivered: '已送达', refunded: '已退款' }[o.status] || o.status)), h('div', { class: 'dim' }, `${o.lines.length} 件 · ${U.money(o.total)} · ${G.SHIP[o.ship].n}`),
        h('div', { class: 'fl2-track' }, o.track.map(t => h('div', null, h('i'), h('span', null, t.msg)))))) : K.empty('还没有订单'));
    }
    function locker() {
      const c = w.clubs[w.userClub]; const sq = c.squad.map(id => w.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr);
      return h('div', { class: 'fl2' }, h('div', { class: 'fl2-top' }, h('div', { class: 'fl2-h' }, '装备仓库'), h('button', { class: 'fl2-clr', onclick: () => { const n = G.autoBest(w); ctx.toast(`已为 ${n || 0} 名球员换上最合适的球鞋`, 'good'); ctx.refresh(); } }, '一键最佳')),
        h('div', { class: 'fl2-count' }, `仓库 ${Object.keys(g.inv).length} 双 · 已穿 ${sq.filter(p => p.boot).length} 人`),
        sq.map(p => { const it = G.itemOf(w, p); const P = it ? G.prod(w, it.sku) : null; const opts = Object.values(g.inv).filter(x => x.size === G.shoeSize(p) && (!x.by || x.by === p.id));
          return h('div', { class: 'fl2-pl' }, K.avatar(p, 38), h('div', { class: 'grow' }, h('b', null, p.short || p.name), h('div', { class: 'dim' }, `${p.pos} · ${G.shoeSize(p)} 码 · ${P ? P.model + ' · 耐久 ' + Math.round(it.dur) : '未穿球鞋'}`)),
            h('select', { class: 'fl2-sel sm', onchange: e => { const v = e.target.value; const r = v ? G.equip(w, p.id, v) : (G.unequip(w, p.id), { ok: true }); if (!r.ok) ctx.toast(r.why, 'bad'); ctx.refresh(); } }, [h('option', { value: '' }, '不穿')].concat(opts.map(x => h('option', { value: x.iid, selected: x.by === p.id ? true : null }, G.prod(w, x.sku).model))))); }));
    }
    function search() { const inp = h('input', { type: 'search', placeholder: '搜索品牌、系列、型号', value: T.q, oninput: e => { T.q = e.target.value; clearTimeout(ctx.tq); ctx.tq = setTimeout(() => { T.tab = 'shop'; ctx.render(root); }, 400); } }); setTimeout(() => inp.focus(), 50); return h('div', { class: 'fl2' }, h('div', { class: 'fl2-top' }, h('div', { class: 'fl2-search' }, inp)), h('div', { class: 'fl2-sec' }, h('b', null, '热门搜索')), h('div', { class: 'fl2-chips' }, ['Predator', 'Mercurial', 'Copa', 'Tiempo', 'F50', '兄弟便利店', 'NEXUS'].map(q => h('button', { onclick: () => { T.q = q; T.tab = 'shop'; ctx.render(root); } }, q)))); }
    const tabs = () => K.tabbar([['home', SV.home, '首页'], ['shop', SV.grid, '全部'], ['fit', SV.user, '配鞋'], ['bag', SV.bag, '购物袋', g.cart.length], ['orders', SV.box, '订单'], ['locker', SV.shoe, '装备仓库']], T.tab, k => { T.tab = k; ctx.render(root); }, 'fl2-tabs');
    const root = () => [T.tab === 'home' ? home() : T.tab === 'shop' ? shop() : T.tab === 'fit' ? fit() : T.tab === 'bag' ? bag() : T.tab === 'orders' ? orders() : T.tab === 'search' ? search() : locker(), tabs()];
    ctx.render(root);
  }

  // ======================= NEXUS SUPPLY =======================
  function supply(ctx) {
    const w = ctx.w; const S = NX.Supply; const st = S.st(w); const C = S.catalog(); const T = { tab: 'home', cat: '', q: '', sort: 'pop' };
    const card = P => h('div', { class: 'sp2-card', onclick: () => ctx.push(() => detail(P.id)) }, K.img(pics(P.photo, P.id), P.catName, 'sp2-img'), h('div', { class: 'sp2-n' }, P.name), h('div', { class: 'sp2-r' }, K.stars(P.rating), h('span', null, P.reviews.toLocaleString())), h('div', { class: 'sp2-p' }, U.money(P.price)), h('div', { class: 'sp2-ship' }, P.ship <= 1 ? '下周送达' : `${P.ship} 周送达`), P.funny ? h('div', { class: 'sp2-badge' }, '奇葩好物') : null);
    function home() {
      const L = Object.values(C); const deals = L.filter((P, i) => NX.hashStr(P.id + w.week) % 7 === 0).slice(0, 8); const top = [...L].sort((a, b) => b.rating * Math.log(b.reviews) - a.rating * Math.log(a.reviews)).slice(0, 8);
      return h('div', { class: 'sp2' }, h('div', { class: 'sp2-top' }, h('div', { class: 'sp2-logo' }, 'nexus', h('b', null, 'supply')), h('div', { class: 'sp2-search', onclick: () => { T.tab = 'list'; ctx.render(root); } }, h('i', { html: SV.search }), '搜索发球器、冰浴池、球场照明…')),
        h('div', { class: 'sp2-addr' }, `配送至：${w.clubs[w.userClub].name} 训练基地`),
        h('div', { class: 'sp2-cats' }, Object.entries(S.CATS).map(([k, v]) => h('button', { onclick: () => { T.cat = k; T.tab = 'list'; ctx.render(root); } }, K.img(pics(v[1], k), v[0], 'sp2-catimg'), h('span', null, v[0])))),
        h('div', { class: 'sp2-band' }, h('b', null, '本周限时特惠'), h('span', null, '每周一更新')), h('div', { class: 'sp2-row hscroll' }, deals.map(card)),
        h('div', { class: 'sp2-band' }, h('b', null, '采购部最常买'), h('span', null, '按评分与销量')), h('div', { class: 'sp2-grid' }, top.map(card)));
    }
    function list() {
      let L = Object.values(C).filter(P => !T.cat || P.cat === T.cat);
      if (T.q) L = L.filter(P => (P.name + P.desc + P.catName).toLowerCase().includes(T.q.toLowerCase()));
      L.sort(T.sort === 'price' ? (a, b) => a.price - b.price : T.sort === 'priceD' ? (a, b) => b.price - a.price : T.sort === 'rating' ? (a, b) => b.rating - a.rating : (a, b) => b.reviews - a.reviews);
      const inp = h('input', { type: 'search', placeholder: '搜索商品', value: T.q, oninput: e => { T.q = e.target.value; clearTimeout(ctx.tq); ctx.tq = setTimeout(() => ctx.refresh(), 300); } });
      return h('div', { class: 'sp2' }, h('div', { class: 'sp2-top' }, h('div', { class: 'sp2-search in' }, h('i', { html: SV.search }), inp)),
        h('div', { class: 'sp2-chips hscroll' }, [['', '全部']].concat(Object.entries(S.CATS).map(([k, v]) => [k, v[0]])).map(([k, l]) => h('button', { class: T.cat === k ? 'on' : '', onclick: () => { T.cat = k; ctx.refresh(); } }, l))),
        h('div', { class: 'sp2-sort' }, h('span', null, `${L.length} 件商品`), h('select', { onchange: e => { T.sort = e.target.value; ctx.refresh(); } }, [['pop', '销量'], ['rating', '评分'], ['price', '价格从低到高'], ['priceD', '价格从高到低']].map(([k, l]) => h('option', { value: k, selected: T.sort === k ? true : null }, l)))),
        L.map(P => h('div', { class: 'sp2-li', onclick: () => ctx.push(() => detail(P.id)) }, K.img(pics(P.photo, P.id), P.catName, 'sp2-liimg'), h('div', { class: 'grow' }, h('div', { class: 'sp2-n' }, P.name), h('div', { class: 'sp2-r' }, K.stars(P.rating), h('span', null, P.reviews.toLocaleString())), h('div', { class: 'sp2-p' }, U.money(P.price)), h('div', { class: 'sp2-eff' }, `${S.EFF[P.eff]} +${P.v}`), h('div', { class: 'sp2-ship' }, `${P.supplier} · ${P.ship <= 1 ? '下周送达' : P.ship + ' 周送达'}`)))));
    }
    function detail(id) {
      const P = C[id]; const R = S.reviews(w, P); const own = st.owned.filter(o => o.id === id).length; let qty = 1; const q = h('b', null, '1');
      const imgs = pics2(P.photo, P.id, 3);
      return [h('div', { class: 'sp2 sp2-det' }, K.navbar('', { back: () => ctx.pop(), cls: 'sp2-nav' }), h('div', { class: 'sp2-gal hscroll' }, imgs.map(p => K.img(p, P.catName, 'sp2-galimg'))), h('div', { class: 'sp2-photonote' }, '照片为同类商品实拍示意（来自 Wikimedia Commons 自由许可图片），品牌与型号为游戏原创。'),
        h('div', { class: 'sp2-dbox' }, h('div', { class: 'sp2-brand' }, `品牌：${P.brand}`), h('h2', null, P.name), h('div', { class: 'sp2-r' }, K.stars(P.rating), h('span', null, `${P.rating.toFixed(1)} · ${P.reviews.toLocaleString()} 条评价`)), h('div', { class: 'sp2-bigp' }, U.money(P.price)),
          h('div', { class: 'sp2-kv' }, [['游戏作用', `${S.EFF[P.eff]} +${P.v}（同类设备效果递减叠加）`], ['耐久', `约 ${P.dur} 周`], ['物流', P.ship <= 1 ? '下周送达' : `${P.ship} 周`], ['供应商', P.supplier], ['库存', `${P.stock}`], ['已拥有', `${own} 件`]].map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v)))),
          h('p', null, P.desc)),
        h('div', { class: 'sp2-dbox' }, h('h3', null, '买家评价'), R.map(r => h('div', { class: 'sp2-rv' + (r.official ? ' off' : '') }, h('div', null, h('b', null, r.user), ' ', h('span', { class: 'sp2-st' }, '★'.repeat(r.stars)), r.official ? h('em', null, '商家官方账号') : null), h('p', null, r.text))))),
        h('div', { class: 'os-fixed-b sp2-buy' }, h('div', { class: 'sp2-q' }, h('button', { onclick: () => { qty = Math.max(1, qty - 1); q.textContent = qty; } }, '−'), q, h('button', { onclick: () => { qty++; q.textContent = qty; } }, '+')), h('button', { class: 'sp2-add', onclick: () => { S.add(w, id, qty); ctx.toast('已加入购物车', 'good'); } }, '加入购物车'))];
    }
    function cart() {
      const c = w.clubs[w.userClub]; const tot = S.cartTotal(w);
      return h('div', { class: 'sp2' }, h('div', { class: 'sp2-top' }, h('div', { class: 'sp2-h' }, '购物车')), st.cart.length ? st.cart.map((l, i) => { const P = C[l.id]; return h('div', { class: 'sp2-li' }, K.img(pics(P.photo, P.id), '', 'sp2-liimg'), h('div', { class: 'grow' }, h('div', { class: 'sp2-n' }, P.name), h('div', { class: 'sp2-p' }, U.money(P.price * l.qty)), h('div', { class: 'sp2-q sm' }, h('button', { onclick: () => { l.qty = Math.max(1, l.qty - 1); ctx.refresh(); } }, '−'), h('b', null, l.qty), h('button', { onclick: () => { l.qty++; ctx.refresh(); } }, '+'), h('button', { class: 'del', onclick: () => { st.cart.splice(i, 1); ctx.refresh(); } }, '删除')))); }) : K.empty('购物车是空的'),
        st.cart.length ? h('div', { class: 'sp2-checkout' }, h('div', null, `小计（${st.cart.reduce((a, l) => a + l.qty, 0)} 件）：`, h('b', null, U.money(tot))), h('div', { class: 'dim' }, `俱乐部账户余额 ${U.money(c.money)}`), h('button', { class: 'sp2-add', onclick: () => { const r = S.checkout(w); if (!r.ok) return ctx.toast(r.why, 'bad'); ctx.toast(`下单成功：${r.order.id}`, 'good'); T.tab = 'orders'; ctx.render(root); } }, '去结算')) : null);
    }
    function orders() {
      return h('div', { class: 'sp2' }, h('div', { class: 'sp2-top' }, h('div', { class: 'sp2-h' }, '我的订单')), st.orders.length ? st.orders.map(o => h('div', { class: 'sp2-order' }, h('div', { class: 'row between' }, h('b', null, o.id), h('span', { class: 'sp2-ost ' + o.status }, { paid: '备货中', shipping: '运输中', delivered: '已送达' }[o.status])), h('div', { class: 'dim' }, `${o.items.length} 种商品 · ${U.money(o.total)} · 第 ${o.wk} 周下单`), h('div', { class: 'sp2-track' }, o.track.map(t => h('div', null, `第 ${t.wk} 周 · ${t.msg}`))))) : K.empty('还没有订单'),
        h('div', { class: 'sp2-top' }, h('div', { class: 'sp2-h' }, `我的设备（${st.owned.length}）`)), st.owned.slice(0, 60).map(it => { const P = C[it.id]; if (!P) return null; return h('div', { class: 'sp2-li' }, K.img(pics(P.photo, P.id), '', 'sp2-liimg'), h('div', { class: 'grow' }, h('div', { class: 'sp2-n' }, P.name), h('div', { class: 'sp2-dur' }, h('i', { style: { width: it.dur + '%', background: it.dur < 30 ? '#e11d48' : '#16a34a' } })), h('div', { class: 'dim' }, `耐久 ${Math.round(it.dur)}% · ${S.EFF[P.eff]}`), h('div', { class: 'row' }, h('button', { class: 'sp2-mini', onclick: () => { const r = S.repair(w, it.iid); ctx.toast(r.ok ? '已维修' : r.why || '无法维修', r.ok ? 'good' : 'bad'); ctx.refresh(); } }, '维修'), h('button', { class: 'sp2-mini', onclick: () => { const r = S.sell(w, it.iid); if (r.ok) ctx.toast('已出售', 'good'); ctx.refresh(); } }, '二手出售')))); }));
    }
    const tabs = () => K.tabbar([['home', SV.home, '首页'], ['list', SV.grid, '分类'], ['cart', SV.cart, '购物车', st.cart.reduce((a, l) => a + l.qty, 0)], ['orders', SV.box, '订单与设备']], T.tab, k => { T.tab = k; ctx.render(root); }, 'sp2-tabs');
    const root = () => [T.tab === 'home' ? home() : T.tab === 'list' ? list() : T.tab === 'cart' ? cart() : orders(), tabs()];
    ctx.render(root);
  }

  // ======================= NEXUS ESTATE =======================
  function estate(ctx) {
    const w = ctx.w; const E = NX.Estate; const st = E.st(w); const T = { tab: 'buy', type: '', city: '' };
    const c = w.clubs[w.userClub];
    const tcn = t => (E.TYPES[t] || {}).cn || t;
    const card = L => h('div', { class: 'es2-card', onclick: () => ctx.push(() => detail(L.id)) }, h('div', { class: 'es2-ph' }, K.img(pics(E.TYPES[L.type].photo, L.id), tcn(L.type), 'es2-img'), h('span', { class: 'es2-type' }, tcn(L.type)), st.favs.includes(L.id) ? h('i', { class: 'es2-fav' }, '♥') : null, L.status === '当前已出租' ? h('span', { class: 'es2-st' }, '已出租') : null),
      h('div', { class: 'es2-ci' }, h('div', { class: 'es2-price' }, U.money(L.price)), h('div', { class: 'es2-n' }, L.name), h('div', { class: 'es2-meta' }, `${L.city} · ${L.area.toLocaleString()} ㎡${L.cap ? ' · ' + L.cap.toLocaleString() + ' 座' : ''} · 品质 ${L.q}`)));
    function buy() {
      let L = E.listings(w); const cities = [...new Set(L.map(x => x.city))];
      if (T.type) L = L.filter(x => x.type === T.type); if (T.city) L = L.filter(x => x.city === T.city);
      return h('div', { class: 'es2' }, h('div', { class: 'es2-top' }, h('div', { class: 'es2-logo' }, 'NEXUS', h('b', null, 'ESTATE')), h('div', { class: 'es2-sub' }, `${L.length} 项在售资产 · 每 8 周更新挂牌`)),
        h('div', { class: 'es2-filter' }, h('select', { onchange: e => { T.city = e.target.value; ctx.refresh(); } }, [h('option', { value: '' }, '全部城市')].concat(cities.map(x => h('option', { value: x, selected: T.city === x ? true : null }, x)))), h('div', { class: 'es2-types hscroll' }, [['', '全部']].concat(Object.entries(E.TYPES).map(([k, v]) => [k, v.cn])).map(([k, l]) => h('button', { class: T.type === k ? 'on' : '', onclick: () => { T.type = k; ctx.refresh(); } }, l)))),
        L.length ? L.map(card) : K.empty('没有符合条件的资产'));
    }
    function detail(id) {
      const L = E.findListing(w, id); if (!L) return K.empty('资产已下架'); const T0 = E.TYPES[L.type]; const mine = st.owned.find(o => o.id === id); const fav = st.favs.includes(id);
      const imgs = [pics(T0.photo, L.id), pics(T0.inner, L.id + 'in'), pics(T0.photo, L.id + 'b')];
      const offerInp = h('input', { type: 'number', placeholder: '报价金额（€）', value: Math.round(L.price * 0.92 / 1e4) * 1e4 });
      const lastOffer = st.offers.find(o => o.id === id);
      const attrs = L.attrs ? h('div', { class: 'es2-attrs' }, [['turf', '草坪'], ['stands', '看台'], ['dressing', '更衣室'], ['lights', '照明'], ['medical', '医疗设施'], ['transport', '交通']].map(([k, l]) => h('div', null, h('span', null, l), h('div', { class: 'es2-bar' }, h('i', { style: { width: L.attrs[k] + '%' } })), h('b', null, L.attrs[k])))) : null;
      return h('div', { class: 'es2 es2-det' }, h('div', { class: 'es2-gal hscroll' }, imgs.map(p => K.img(p, tcn(L.type), 'es2-galimg'))), h('button', { class: 'es2-back', onclick: () => ctx.pop() }, '‹'),
        h('div', { class: 'es2-dbody' }, h('div', { class: 'es2-type2' }, tcn(L.type) + (L.home ? ' · 当前主场' : '')), h('h2', null, L.name), h('div', { class: 'es2-loc' }, `📍 ${L.city}${L.city !== c.city ? ` · 距主场 ${NX.Travel.km(c.city, L.city)} km` : ' · 同城'}`),
          h('div', { class: 'es2-pricebox' }, h('div', null, h('span', null, '出售价格'), h('b', null, U.money(L.price))), h('div', null, h('span', null, '租金 / 周'), h('b', null, U.money(L.lease || Math.round(L.price * 0.003)))), h('div', null, h('span', null, '维护 / 周'), h('b', null, U.money(L.maint)))),
          h('div', { class: 'es2-facts' }, [['建筑面积', `${L.area.toLocaleString()} ㎡`], ['建成年份', L.built || '—'], ['建筑质量', L.q], ['设施容量', L.cap ? L.cap.toLocaleString() + ' 座' : '—'], ['所有者', mine ? '你的俱乐部' : (L.owner ? L.owner.name : '—')], ['租赁状态', mine ? (mine.leasedOut ? '已出租给第三方' : '自用') : L.status || '空置']].map(([k, v]) => h('div', null, h('span', null, k), h('b', null, String(v))))),
          attrs ? [h('h3', null, '球场设施评估'), attrs] : null, h('h3', null, '使用历史'), h('ul', { class: 'es2-hist' }, (L.hist || []).map(x => h('li', null, x))),
          lastOffer ? h('div', { class: 'es2-offer ' + lastOffer.result }, `上次报价 ${U.money(lastOffer.amount)}：${{ accepted: '卖方接受了报价', counter: `卖方还价 ${U.money(lastOffer.counter)}`, rejected: `被拒绝（卖方心理价位约 ${U.money(lastOffer.counter)}）` }[lastOffer.result]}`) : null,
          mine ? h('div', { class: 'es2-acts' }, !mine.home ? h('button', { class: 'ghost', onclick: () => { E.setLeaseOut(w, id, !mine.leasedOut); ctx.refresh(); } }, mine.leasedOut ? '收回自用' : '出租给第三方') : null, h('button', { class: 'warn', onclick: () => { if (!confirmSell(mine)) return; const r = E.sell(w, id); if (r.ok) { ctx.toast(`已出售，到账 ${U.money(r.v)}`, 'good'); ctx.pop(); } } }, mine.home ? '出售主场' : '出售资产'))
            : h('div', null, h('div', { class: 'es2-acts' }, h('button', { class: 'ghost', onclick: () => { const i = st.favs.indexOf(id); if (i >= 0) st.favs.splice(i, 1); else st.favs.push(id); ctx.refresh(); } }, fav ? '♥ 已收藏' : '♡ 收藏'), h('button', { class: 'ghost', onclick: () => { const r = E.visit(w, L); ctx.toast(`已安排第 ${r.week} 周实地考察（已写入日历）`, 'good'); } }, '安排考察'), h('button', { class: 'ghost', onclick: () => { ctx.open('mail'); } }, '联系所有者')),
              h('div', { class: 'es2-offerrow' }, offerInp, h('button', { onclick: () => { const v = +offerInp.value; if (!v) return; const o = E.offer(w, L, v); if (o.result === 'accepted') { const r = E.buy(w, L, v); ctx.toast(r.ok ? '报价被接受，交易完成！' : r.why, r.ok ? 'good' : 'bad'); } ctx.refresh(); } }, '发出正式报价')),
              h('div', { class: 'es2-acts' }, h('button', { class: 'pri', onclick: () => { const r = E.buy(w, L); ctx.toast(r.ok ? '购买成功' : r.why, r.ok ? 'good' : 'bad'); if (r.ok) ctx.refresh(); } }, `按挂牌价购买 ${U.money(L.price)}`), L.type === 'stadium' ? h('button', { class: 'ghost', onclick: () => { const r = E.lease(w, L, true); ctx.toast(r.ok ? '已租下作为主场' : r.why, r.ok ? 'good' : 'bad'); ctx.refresh(); } }, '租作主场') : h('button', { class: 'ghost', onclick: () => { const r = E.lease(w, L, false); ctx.toast(r.ok ? '已租下' : r.why, r.ok ? 'good' : 'bad'); ctx.refresh(); } }, '租赁')))));
    }
    function confirmSell(o) { return true; }
    function mine() {
      E.ensureHome(w); const own = st.owned; const val = own.reduce((a, o) => a + (o.price || 0), 0); const inc = own.filter(o => o.leasedOut).reduce((a, o) => a + (o.lease || 0), 0);
      return h('div', { class: 'es2' }, h('div', { class: 'es2-top' }, h('div', { class: 'es2-h' }, '我的资产'), h('div', { class: 'es2-sub' }, `${own.length} 项 · 估值 ${U.money(val)} · 每周租金收入 ${U.money(inc)}`)), own.map(card),
        st.leases.length ? [h('div', { class: 'es2-h2' }, '我租用的资产'), st.leases.map(l => h('div', { class: 'es2-lease' }, h('b', null, l.name), h('span', null, `${U.money(l.rent)} / 周${l.home ? ' · 主场' : ''}`), h('button', { onclick: () => { E.endLease(w, l.id); ctx.refresh(); } }, '退租')))] : null);
    }
    function favs() { const L = st.favs.map(id => E.findListing(w, id)).filter(Boolean); return h('div', { class: 'es2' }, h('div', { class: 'es2-top' }, h('div', { class: 'es2-h' }, '收藏与报价')), L.length ? L.map(card) : K.empty('还没有收藏'), st.offers.length ? [h('div', { class: 'es2-h2' }, '报价记录'), st.offers.slice(0, 12).map(o => h('div', { class: 'es2-lease' }, h('b', null, o.name), h('span', null, `${U.money(o.amount)} · ${{ accepted: '已接受', counter: '对方还价', rejected: '被拒绝' }[o.result]}`)))] : null); }
    const tabs = () => K.tabbar([['buy', SV.search, '找资产'], ['favs', SV.heart, '收藏', st.favs.length], ['mine', SV.key, '我的资产']], T.tab, k => { T.tab = k; ctx.render(root); }, 'es2-tabs');
    const root = () => [T.tab === 'buy' ? buy() : T.tab === 'favs' ? favs() : mine(), tabs()];
    ctx.render(root);
  }

  // ======================= NEXUS SPONSOR =======================
  function sponsor(ctx) {
    const w = ctx.w; const SH = NX.SponsorHub; const st = SH.st(w); const T = { tab: 'find', kind: '' };
    const logo = b => h('div', { class: 'sh-logo', style: { background: b.color } }, b.name.replace(/[^A-Za-z一-龥0-9]/g, '').slice(0, b.real ? 1 : 2));
    const starsOf = n => h('span', { class: 'sh-stars' }, '★'.repeat(n) + '☆'.repeat(5 - n));
    function find() {
      const O = SH.offersFor(w).filter(o => !T.kind || o.brand.kind === T.kind); const kinds = [...new Set(SH.BRANDS.map(b => b.kind))];
      return h('div', { class: 'sh' }, h('div', { class: 'sh-top' }, h('div', { class: 'sh-brand' }, 'NEXUS', h('b', null, 'SPONSOR')), h('div', { class: 'sh-sub' }, '全球赞助平台 · 现实品牌合作均为游戏内架空模拟，不代表任何真实赞助关系')),
        h('div', { class: 'sh-kinds hscroll' }, [''].concat(kinds).map(k => h('button', { class: T.kind === k ? 'on' : '', onclick: () => { T.kind = k; ctx.refresh(); } }, k || '全部'))),
        O.map(o => h('div', { class: 'sh-card' + (o.avail ? '' : ' lock'), onclick: () => ctx.push(() => offer(o.brand.id)) }, logo(o.brand), h('div', { class: 'grow' }, h('div', { class: 'row between' }, h('b', null, o.brand.name), starsOf(o.brand.tier)), h('div', { class: 'sh-kind' }, o.brand.kind + (o.brand.real ? ' · 架空模拟' : ' · 原创品牌')), h('div', { class: 'sh-money' }, `${U.money(o.weekly)} / 周 · ${o.years} 年`), h('div', { class: 'sh-tk' }, o.signed ? '✓ 已签约' : o.avail ? `${o.tasks.length} 项合作任务` : `需要声望约 ${o.need}`)))));
    }
    function offer(bid) {
      const o = SH.offersFor(w).find(x => x.brand.id === bid); let bump = 0; const log = h('div', { class: 'sh-log' }); const inp = h('textarea', { rows: 2, placeholder: '自由输入谈判内容，例如：“我们希望每周 12 万” 或 “任务太难了”' });
      return h('div', { class: 'sh sh-det' }, h('div', { class: 'sh-hero', style: { background: `linear-gradient(135deg, ${o.brand.color}, #0b1220)` } }, h('button', { class: 'sh-back', onclick: () => ctx.pop() }, '‹'), logo(o.brand), h('h2', null, o.brand.name), h('div', null, starsOf(o.brand.tier), ' ', o.brand.kind)),
        h('div', { class: 'sh-box' }, h('div', { class: 'sh-kv' }, h('div', null, h('span', null, '基础赞助'), h('b', null, U.money(o.weekly) + ' / 周')), h('div', null, h('span', null, '合同期'), h('b', null, `${o.years} 年`)), h('div', null, h('span', null, '星级要求'), h('b', null, `声望 ${o.need}`)))),
        h('div', { class: 'sh-h' }, '合作任务（完成后才支付奖金）'), o.tasks.map(t => h('div', { class: 'sh-task' }, h('div', { class: 'sh-tico' }, '◎'), h('div', { class: 'grow' }, h('b', null, t.text), h('div', { class: 'dim' }, `奖金 ${U.money(t.bonus)}`)))),
        o.signed ? h('div', { class: 'sh-ok' }, '已签约，进度在“我的合同”中查看') : o.avail ? h('div', { class: 'sh-box' }, h('div', { class: 'sh-h2' }, '谈判'), log, inp, h('div', { class: 'row' }, h('button', { class: 'sh-btn ghost', onclick: () => { const v = inp.value.trim(); if (!v) return; const r = SH.negotiate(w, o, v); bump = r.bump || 0; log.append(h('div', { class: 'me' }, v), h('div', { class: 'them' }, `${o.brand.name}：${r.reply}`)); inp.value = ''; } }, '发送'), h('button', { class: 'sh-btn ghost', onclick: () => { const r = SH.sign(w, o, { agent: true }); ctx.toast(r.ok ? '商务经理代为签约（+6%）' : r.why, r.ok ? 'good' : 'bad'); if (r.ok) { T.tab = 'mine'; ctx.render(root); } } }, '员工代理签约'), h('button', { class: 'sh-btn', onclick: () => { const r = SH.sign(w, o, { bump }); ctx.toast(r.ok ? '签约成功' : r.why, r.ok ? 'good' : 'bad'); if (r.ok) { T.tab = 'mine'; ctx.render(root); } } }, '签约'))) : h('div', { class: 'sh-ok lock' }, `俱乐部声望不足（需要约 ${o.need}）`));
    }
    function mine() {
      const L = st.contracts; const act = L.filter(x => x.active);
      const club = w.clubs[w.userClub];
      const goals = NX.Club.sponsorGoals(w, club);
      return h('div', { class: 'sh' }, h('div', { class: 'sh-top' }, h('div', { class: 'sh-h1' }, '我的合同'), h('div', { class: 'sh-sub' }, `${act.length} 份生效中 · 每周合计 ${U.money(act.reduce((a, x) => a + x.weekly, 0))}`)),
        goals.length ? h('div', { class: 'sh-box' }, h('div', { class: 'sh-h2' }, '联赛胜场奖励'), goals.map(goal =>
          h('div', { class: 'sh-kv' }, h('span', null, `${goal.wins}/${goal.target} 场 · ${U.money(goal.reward)}`),
            h('button', { class: 'sh-btn sm', disabled: goal.claimed || goal.wins < goal.target, onclick: () => {
              if (NX.Club.claimSponsorGoal(w, club, goal.target)) ctx.toast('赞助奖励已入账', 'good');
              ctx.refresh();
            } }, goal.claimed ? '已领取' : '领取')))) : null,
        L.length ? L.map(ct => { const b = SH.BRANDS.find(x => x.id === ct.brand) || { name: ct.name, color: '#334' }; return h('div', { class: 'sh-contract' + (ct.active ? '' : ' ended') }, h('div', { class: 'row' }, logo(b), h('div', { class: 'grow' }, h('b', null, ct.name), h('div', { class: 'dim' }, `${U.money(ct.weekly)} / 周 · 到 ${ct.until} 年 · ${ct.active ? '生效中' : '已结束'}`)), ct.active ? h('button', { class: 'sh-btn ghost sm', onclick: () => { const wk = SH.scheduleEvent(w, ct); ctx.toast(`已在日历第 ${wk} 周安排品牌活动`, 'good'); } }, '安排活动') : null),
          ct.tasks.map(t => { const pct = t.k === 'rank' ? (t.prog && t.prog <= t.n ? 100 : 30) : Math.min(100, Math.round(t.prog / t.n * 100)); return h('div', { class: 'sh-tp ' + (t.done ? 'done' : t.failed ? 'fail' : '') }, h('div', { class: 'row between' }, h('span', null, t.text), h('b', null, t.done ? '已完成' : t.failed ? '未达成' : t.k === 'rank' ? `当前第 ${t.prog || '—'}` : `${t.prog}/${t.n}`)), h('div', { class: 'sh-pbar' }, h('i', { style: { width: pct + '%' } })), h('div', { class: 'dim' }, `奖金 ${U.money(t.bonus)}${t.deadline < 99 ? ` · 截止第 ${t.deadline} 周` : ''}`)); })); }) : K.empty('还没有赞助合同', '在“寻找合作”中挑选品牌'));
    }
    const tabs = () => K.tabbar([['find', SV.search, '寻找合作'], ['mine', SV.doc, '我的合同', st.contracts.filter(c => c.active).length]], T.tab, k => { T.tab = k; ctx.render(root); }, 'sh-tabs');
    const root = () => [T.tab === 'find' ? find() : mine(), tabs()];
    ctx.render(root);
  }

  NX.OS.register('footloop', { name: 'FOOTLOOP', icon: NX.OSIcons.footloop, open: footloop, darkStatus: true, badge: w => (w.gear && w.gear.cart || []).length });
  NX.OS.register('supply', { name: 'NEXUS SUPPLY', icon: NX.OSIcons.supply, open: supply, badge: w => (w.supply && w.supply.cart || []).length });
  NX.OS.register('estate', { name: 'NEXUS ESTATE', icon: NX.OSIcons.estate, open: estate });
  NX.OS.register('sponsor', { name: 'SPONSOR', icon: NX.OSIcons.sponsor, open: sponsor, darkStatus: true });
})(globalThis.NX = globalThis.NX || {});
