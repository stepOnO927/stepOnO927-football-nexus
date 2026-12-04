// FOOTLOOP：潮流运动电商风格的球鞋购物 App（首页/品牌/新品/限定/折扣/二手/奇葩/搜索筛选/详情/对比/评价/收藏/购物车/订单物流/装备仓库/售后/赞助与联名/博物馆）
// 商品图：程序化渲染示意图（不含任何品牌标志），真实品牌商品统一标注“示意图，非真实商品照片”。
(function (NX) {
  'use strict';
  const { h, modal, toast, App } = NX.UI;
  const U = NX.U, M = NX.M;
  const G = () => NX.Gear, BD = () => NX.BootData;
  const NEON = '#b6ff00';
  const RAR = { common: ['普通', '#9aa'], rare: ['稀有', '#4fc3f7'], epic: ['史诗', '#ba68c8'], legend: ['传说', '#ffd54f'], limited: ['限定', '#ff4081'], retro: ['复古', '#ffb74d'], odd: ['奇葩', '#a1887f'], custom: ['联名', NEON] };
  const money = v => '€' + (v >= 1000 ? Math.round(v).toLocaleString() : (Math.round(v * 100) / 100).toFixed(v % 1 ? 2 : 0));
  // ---------- 程序化球鞋示意图（原创渲染，不绘制任何真实品牌标志） ----------
  function bootSVG(P, ci = 0, view = 'side', size = 220) {
    const col = (P.colors[ci] || P.colors[0]); const c1 = col[1], c2 = col[2];
    const sock = ['speed', 'creator', 'control'].includes(P.arch) && !P.retro, fold = /Fold-Over|Copa Mundial|King Top|Morelia/.test(P.model), heavy = ['classic', 'touch', 'defender'].includes(P.arch) || P.odd;
    const H = Math.round(size * 0.62);
    let s = `<svg viewBox="0 0 220 136" width="${size}" height="${H}" xmlns="http://www.w3.org/2000/svg">`;
    s += `<defs><linearGradient id="g${P.id.length}${ci}" x1="0" x2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}" stop-opacity=".85"/></linearGradient></defs>`;
    s += `<rect width="220" height="136" fill="#f4f4f2"/>`;
    const grad = `url(#g${P.id.length}${ci})`;
    if (view === 'sole') {
      s += `<path d="M40 70 C40 40 80 30 120 32 C170 34 190 52 190 70 C190 90 170 104 120 106 C80 108 40 98 40 70Z" fill="${c2}" stroke="#222" stroke-width="2"/>`;
      const studs = P.soles[0] === 'IC' ? [] : P.soles[0] === 'TF' ? Array.from({ length: 40 }, (_, i) => [50 + (i % 10) * 14, 48 + Math.floor(i / 10) * 14, 3]) : [[60, 60, 6], [60, 82, 6], [90, 52, 6], [90, 90, 6], [125, 50, 6], [125, 92, 6], [160, 60, 7], [160, 82, 7], [178, 71, 5]];
      for (const [x, y, r] of studs) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c1}" stroke="#111"/>`;
      s += `<text x="110" y="128" font-size="10" text-anchor="middle" fill="#555">${P.soles.join(' / ')} 鞋底</text>`;
    } else if (view === 'top') {
      s += `<path d="M30 70 C30 45 70 38 120 40 C170 42 195 56 195 70 C195 84 170 98 120 100 C70 102 30 95 30 70Z" fill="${grad}" stroke="#222" stroke-width="2"/>`;
      for (let i = 0; i < 6; i++) s += `<line x1="${70 + i * 9}" y1="56" x2="${70 + i * 9}" y2="84" stroke="#fff" stroke-width="2"/>`;
      if (sock) s += `<ellipse cx="45" cy="70" rx="16" ry="20" fill="${c2}" stroke="#222"/>`;
    } else {
      // 侧面
      s += `<path d="M18 96 L200 96 L204 104 L16 104Z" fill="#1a1a1a"/>`;
      const studs = P.soles.includes('IC') && P.soles.length === 1 ? [] : P.soles[0] === 'TF' ? Array.from({ length: 16 }, (_, i) => 24 + i * 11) : [36, 62, 120, 150, 180];
      for (const x of studs) s += P.soles[0] === 'TF' ? `<rect x="${x}" y="104" width="5" height="4" fill="#333"/>` : `<path d="M${x} 104 L${x + 10} 104 L${x + 8} 114 L${x + 2} 114Z" fill="${c2}" stroke="#111"/>`;
      s += `<path d="M20 96 C20 70 34 ${sock ? 40 : 56} ${sock ? 56 : 62} ${sock ? 34 : 52} L${heavy ? 96 : 100} ${heavy ? 58 : 60} C130 62 168 70 200 86 L202 96Z" fill="${grad}" stroke="#222" stroke-width="2"/>`;
      if (sock) s += `<path d="M52 36 C60 26 82 26 92 34 L96 58 L62 52Z" fill="${c2}" stroke="#222" stroke-width="1.5"/>`;
      if (fold) s += `<path d="M96 58 C110 52 126 54 132 64 L104 76Z" fill="#111" stroke="#222"/>`;
      // 原创品牌才画品牌徽记；真实品牌只画中性的鞋面纹理条
      const B = !P.real ? BD().BRANDS.find(b => b.id === P.brand) : null;
      if (B) s += `<circle cx="130" cy="78" r="9" fill="${B.colors[1]}" stroke="${B.colors[0]}" stroke-width="3"/><text x="130" y="82" font-size="9" text-anchor="middle" fill="${B.colors[0]}" font-weight="700">${B.name.replace(/[^A-Z一-龥]/g, '').slice(0, 1)}</text>`;
      else if (P.custom) s += `<text x="132" y="82" font-size="11" text-anchor="middle" fill="#fff" font-weight="800">${P.logo}</text>`;
      else for (let i = 0; i < 3; i++) s += `<path d="M${112 + i * 14} 70 q 10 6 4 20" stroke="${c2}" stroke-width="3" fill="none" opacity=".7"/>`;
      for (let i = 0; i < 4; i++) s += `<line x1="${70 + i * 7}" y1="${60 + i}" x2="${82 + i * 7}" y2="${56 + i}" stroke="#fff" stroke-width="2"/>`;
      if (P.special === 'trickSave' || P.rarity === 'legend') s += `<path d="M22 92 L198 92" stroke="#00e5ff" stroke-width="2" opacity=".8"/>`;
    }
    if (P.real) s += `<text x="216" y="12" font-size="8" text-anchor="end" fill="#999">示意图 · 非真实商品照片</text>`;
    return s + '</svg>';
  }
  // 装备雷达：允许负数（中心 = −6，外圈 = +8）
  // 真实照片（Wikimedia Commons 自由许可，型号已逐张核对）；加载失败（离线等）自动换回示意图
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function photoHTML(P, k, size) {
    const ph0 = P.photo[k % P.photo.length], local = NX.Pics && NX.Pics.boots && NX.Pics.boots.has(ph0.lid);
    if (!local && typeof navigator !== 'undefined' && navigator.onLine === false) return bootSVG(P, 0, 'side', size);
    const ph = Object.assign({}, ph0, local ? { url: 'assets/img/boots/' + ph0.lid + '.jpg' } : {});
    return `<div class="fl-photo" style="width:${size}px;max-width:100%"><img src="${esc(ph.url)}" alt="${esc(P.fictional ? ph.note : P.model + ' 实物照片')}" loading="lazy" referrerpolicy="no-referrer" style="width:100%;aspect-ratio:${size > 300 ? '4/3' : '16/10'};object-fit:cover;border-radius:8px;background:#eee;display:block" onerror="this.style.display='none';this.nextElementSibling.style.display='block';this.parentNode.querySelector('.fl-photo-tag').textContent='示意图'"><div style="display:none">${bootSVG(P, 0, 'side', size)}</div><div class="fl-photo-tag">${P.fictional ? '参考实拍' : '实物照片'}</div></div>`;
  }
  // 卡片 / 列表：有照片显示照片（自定义配色等改变外观的情况除外），否则示意图
  function pic(P, ci = 0, view = 'side', size = 220) { return P.photo && !P.customColor && ci === 0 && view === 'side' ? photoHTML(P, 0, size) : bootSVG(P, ci, view, size); }
  function credit(ph) { return `照片：${esc(ph.artist)} · ${esc(ph.lic)} · <a href="${esc(ph.page)}" target="_blank" rel="noopener">Wikimedia Commons</a>${ph.note ? ' · ' + esc(ph.note) : ''}`; }
  function gearRadar(sets, size = 200) {
    const S = size, cx = S / 2, cy = S / 2, R = S * 0.36, lo = -6, hi = 8;
    const pt = (i, v) => { const a = -Math.PI / 2 + i * Math.PI / 3; const r = R * (v - lo) / (hi - lo); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    let s = `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">`;
    for (const v of [-6, 0, 4, 8]) s += `<polygon points="${[0, 1, 2, 3, 4, 5].map(i => pt(i, v).join(',')).join(' ')}" fill="none" stroke="${v === 0 ? '#888' : '#333'}" stroke-dasharray="${v === 0 ? '4 3' : ''}"/>`;
    const cols = [NEON, '#ff4081', '#40c4ff'];
    sets.forEach((st, k) => { s += `<polygon points="${st.map((v, i) => pt(i, v).join(',')).join(' ')}" fill="${cols[k]}" fill-opacity=".22" stroke="${cols[k]}" stroke-width="2"/>`; });
    G().MAINS.forEach((m, i) => { const [x, y] = pt(i, hi + 3.2); const v = sets[0][i]; s += `<text x="${x}" y="${y}" font-size="${S / 17}" fill="#eee" text-anchor="middle" dominant-baseline="middle">${G().MAIN_CN[m]} ${v > 0 ? '+' : ''}${v}</text>`; });
    return s + '</svg>';
  }
  const stars = v => '★'.repeat(Math.round(v)) + '☆'.repeat(5 - Math.round(v));
  function open(w, page, arg) {
    G().init(w);
    const root = h('div', { class: 'fl-app' });
    const st = { page: page || 'home', arg, player: null, surface: 'FG', q: '', brand: '', sole: '', rar: '', focus: '', sort: page === 'vault' ? 'priceD' : 'pop', max: 0, photo: '' };
    const nav = [['home', '首页'], ['fit', '球员配鞋'], ['brands', '品牌'], ['new', '新品'], ['fly3pro', 'Fly3Pro'], ['limited', '限定'], ['vault', '天价鞋柜'], ['sale', '折扣'], ['used', '二手'], ['odd', '奇葩'], ['search', '搜索'], ['favs', '收藏'], ['compare', '对比'], ['cart', '购物车'], ['orders', '订单'], ['wh', '装备仓库'], ['after', '售后'], ['collab', '赞助/联名'], ['museum', '博物馆']];
    const go = (p, a) => { if (p === 'vault' && st.page !== 'vault') st.sort = 'priceD'; st.page = p; st.arg = a; render(); };
    const card = P => { const pr = G().priceOf(w, P.id), r = RAR[P.rarity] || RAR.common; return h('div', { class: 'fl-card', onclick: () => go('detail', P.id) },
      h('div', { class: 'fl-img', html: pic(P, 0, 'side', 200) }), h('div', { class: 'fl-brand' }, P.real ? P.brand : (BD().BRANDS.find(b => b.id === P.brand) || { name: P.series }).name, h('span', { class: 'fl-rar', style: { color: r[1] } }, r[0])),
      h('div', { class: 'fl-name' }, P.model), P.fictional ? h('div', { class: 'hint' }, '游戏虚构型号 · 参考实拍') : null, h('div', { class: 'row between' }, h('b', null, money(pr), pr < P.price ? h('s', { class: 'dim', style: { marginLeft: '4px', fontSize: '11px' } }, money(P.price)) : null), h('span', { class: 'fl-score' }, P.displayOnly ? '纯收藏' : '评分 ' + P.rating)),
      P.vault ? h('div', { class: 'hint' }, `限量 ${P.limited} 双 · 剩 ${G().stockOf(w, P.id)} 双`) : null,
      P.displayOnly ? null : h('div', { class: 'fl-bars' }, P.stats.map((v, i) => h('i', { title: G().MAIN_CN[G().MAINS[i]] + ' ' + v, style: { height: Math.max(2, Math.abs(v) * 4) + 'px', background: v < 0 ? '#ff5252' : NEON } })))); };
    const grid = list => list.length ? h('div', { class: 'fl-grid' }, list.slice(0, 60).map(card)) : h('div', { class: 'hint' }, '没有符合条件的商品');
    const all = () => Object.values(G().catalog(w));
    function filtered(base) {
      let L = base || all();
      if (st.q) { const q = st.q.toLowerCase(); L = L.filter(P => (P.brand + P.series + P.model).toLowerCase().includes(q)); }
      if (st.brand) L = L.filter(P => P.brand === st.brand);
      if (st.sole) L = L.filter(P => P.soles.includes(st.sole));
      if (st.rar) L = L.filter(P => P.rarity === st.rar);
      if (st.photo) L = L.filter(P => P.photo);
      if (st.max) L = L.filter(P => G().priceOf(w, P.id) <= st.max);
      if (st.focus) { const i = G().MAINS.indexOf(st.focus); L = L.filter(P => P.stats[i] > 0 && P.stats[i] === Math.max(...P.stats)); }
      const sorts = { pop: (a, b) => BD().userScore(b) - BD().userScore(a), price: (a, b) => G().priceOf(w, a.id) - G().priceOf(w, b.id), priceD: (a, b) => G().priceOf(w, b.id) - G().priceOf(w, a.id), rating: (a, b) => b.rating - a.rating, new: (a, b) => b.year - a.year, value: (a, b) => b.rating / Math.log(G().priceOf(w, b.id) + 3) - a.rating / Math.log(G().priceOf(w, a.id) + 3) };
      return L.slice().sort(sorts[st.sort] || sorts.pop);
    }
    function filterBar() {
      const sel = (k, opts) => h('select', { onchange: e => { st[k] = e.target.value; if (k === 'photo' && st[k] && !['search', 'brands', 'new', 'limited', 'sale', 'odd'].includes(st.page)) st.page = 'search'; render(); } }, opts.map(([v, l]) => h('option', { value: v, selected: st[k] === v ? true : null }, l)));
      const brands = Array.from(new Set(all().map(P => P.brand)));
      return h('div', { class: 'row wrap fl-filter' }, h('input', { type: 'search', placeholder: '搜索品牌、系列、型号…', value: st.q, onchange: e => { st.q = e.target.value; if (st.page !== 'search') st.page = 'search'; render(); } }),
        sel('brand', [['', '全部品牌']].concat(brands.map(b => [b, (BD().BRANDS.find(x => x.id === b) || { name: b === 'club' ? '本俱乐部联名' : b }).name]))), sel('sole', [['', '全部鞋底']].concat(Object.entries(BD().SOLES).map(([k, v]) => [k, `${k} ${v}`]))),
        sel('rar', [['', '全部稀有度']].concat(Object.entries(RAR).map(([k, v]) => [k, v[0]]))), sel('focus', [['', '全部侧重']].concat(G().MAINS.map(m => [m, '侧重' + G().MAIN_CN[m]]))),
        h('input', { type: 'number', placeholder: '最高价格 €', value: st.max || '', style: { width: '110px' }, onchange: e => { st.max = +e.target.value || 0; render(); } }),
        sel('photo', [['', '全部图片'], ['1', '只看有实物照片']]),
        sel('sort', [['pop', '按用户评价'], ['value', '按性价比'], ['price', '价格从低到高'], ['priceD', '价格从高到低'], ['rating', '装备评分'], ['new', '最新发布']]));
    }
    const squad = () => w.clubs[w.userClub].squad.map(id => w.players[id]).filter(Boolean);
    function detail(sku) {
      const P = G().prod(w, sku); if (!P) return h('div', null, '商品不存在');
      const box = h('div', { class: 'fl-detail' }); let ci = 0, view = P.photo ? 'photo0' : 'side', sole = P.soles.includes(st.suggestedSole) ? st.suggestedSole : P.soles[0], pid = P.displayOnly ? '' : st.player || '';
      const img = h('div', { class: 'fl-hero' }); const cred = h('div', { class: 'hint fl-credit' });
      const drawImg = () => { if (view.startsWith('photo')) { const k = +view.slice(5); img.innerHTML = photoHTML(P, k, 420); cred.innerHTML = credit(P.photo[k]); } else { img.innerHTML = bootSVG(P, ci, view, 420); cred.innerHTML = P.real ? '示意图：程序化渲染，不含品牌标志，不是真实商品照片。' : '原创商品渲染图。'; } };
      drawImg();
      const pr = G().priceOf(w, sku);
      const rv = BD().reviewsOf(P, 6), us = BD().userScore(P);
      const spec = (l, v) => h('div', { class: 'row between fl-spec' }, h('span', { class: 'dim' }, l), h('span', null, v));
      const fitNote = h('div', { class: 'hint' });
      const updateFit = () => {
        const p = w.players[pid];
        const fit = BD().SOLE_FIT[sole]?.[st.surface] ?? 0.8;
        const labels = p?.pos === 'GK' ? ['出击', null, '开球'] : G().MAINS.map(k => G().MAIN_CN[k]);
        fitNote.textContent = `${BD().SOLES[st.surface]} · ${P.stats.map((v, i) => labels[i] && `${labels[i]} ${v >= 0 ? '+' : ''}${Math.round((v > 0 ? v * fit : v) * 10) / 10}`).filter(Boolean).join(' · ')}`;
      };
      const forSel = h('select', { onchange: e => { pid = e.target.value; updateFit(); } }, [h('option', { value: '' }, '放入装备仓库（42 码）'), h('option', { value: 'team' }, `为全队批量采购（${squad().length} 双，自动匹配鞋码）`)].concat(squad().map(p => h('option', { value: p.id }, `为 ${p.short || p.name} 购买（${G().shoeSize(p)} 码）`))));
      forSel.value = pid; updateFit();
      box.append(h('div', { class: 'row', style: { gap: '18px', alignItems: 'flex-start' } },
        h('div', { class: 'col' }, img, h('div', { class: 'row' }, (P.photo || []).map((x, k) => ['photo' + k, (P.fictional ? '参考实拍' : '实物照片') + (P.photo.length > 1 ? k + 1 : '')]).concat([['side', '侧面示意'], ['top', '俯视示意'], ['sole', '鞋底示意']]).map(([v, l]) => h('button', { class: 'fl-chip', onclick: () => { view = v; drawImg(); } }, l))),
          h('div', { class: 'row' }, P.colors.map((c, i) => h('button', { class: 'fl-swatch', title: c[0], style: { background: `linear-gradient(90deg,${c[1]} 50%,${c[2]} 50%)` }, onclick: () => { ci = i; if (view.startsWith('photo')) view = 'side'; drawImg(); } }))),
          cred, P.photo ? h('div', { class: 'hint' }, P.fictional ? '这是游戏虚构型号。图为带署名的真实 Nike 球鞋，仅作外观参考。' : '实物照片只对应这个型号；其他配色按钮显示的是示意图。') : P.real ? h('div', { class: 'hint' }, '这个型号暂时没有可用的自由许可实物照片。') : null),
        h('div', { class: 'col grow' }, h('div', { class: 'fl-brand' }, P.real ? P.brand : (BD().BRANDS.find(b => b.id === P.brand) || { name: P.series }).name, ' · ', P.series), h('h2', { style: { margin: '2px 0' } }, P.model),
          h('div', null, h('span', { class: 'fl-price' }, money(pr)), pr < P.price ? h('s', { class: 'dim' }, ' ' + money(P.price)) : null, h('span', { class: 'fl-rar', style: { color: (RAR[P.rarity] || RAR.common)[1], marginLeft: '8px' } }, (RAR[P.rarity] || RAR.common)[0])),
          P.displayOnly ? h('div', { class: 'fl-special' }, '纯收藏 · 可放进俱乐部博物馆') : h('div', null, h('span', { style: { color: '#ffd54f' } }, stars(us)), ` ${us} · 装备总评分 ${P.rating}`),
          h('div', { class: 'hint' }, P.desc), P.special ? h('div', { class: 'fl-special' }, '特殊效果：' + BD().SPECIAL[P.special].n + ' — ' + BD().SPECIAL[P.special].d) : null,
          h('div', { class: 'row', style: { gap: '14px' } }, P.displayOnly ? null : h('div', { html: gearRadar([P.stats], 220) }), h('div', { class: 'col', style: { minWidth: '220px' } },
            spec('商品 ID', P.id), spec('发布年份', P.year), spec('舒适度', P.comfort), spec('重量', P.weight + ' 克'), spec('耐久度', P.dur), spec('防滑性能', P.grip), spec('场地适应', P.soles.map(x => x + ' ' + BD().SOLES[x]).join('、')), spec('库存', P.vault ? `剩 ${G().stockOf(w, sku)} / ${P.limited} 双` : G().stockOf(w, sku)), spec('配送', '标准 2 周 / 加急 1 周 / 同城闪送当周'))),
          P.displayOnly ? null : h('div', { class: 'row wrap' }, h('span', null, '鞋底：'), P.soles.map(x => h('button', { class: 'fl-chip', onclick: e => { sole = x; updateFit(); e.currentTarget.parentNode.querySelectorAll('.fl-chip').forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); } }, x))),
          P.displayOnly ? null : forSel, P.displayOnly ? null : fitNote,
          h('div', { class: 'row' }, h('button', { class: 'fl-btn', disabled: G().stockOf(w, sku) <= 0, onclick: () => { const r = G().addToCart(w, { sku, sole, color: ci, pid: pid && pid !== 'team' ? pid : null, for: pid === 'team' ? 'team' : null }); toast(r.ok ? '已加入购物车' : r.why, r.ok ? 'good' : 'bad'); render(); } }, G().stockOf(w, sku) <= 0 ? '已售罄' : '加入购物车'),
            h('button', { class: 'fl-btn ghost', onclick: () => { const g = w.gear; if (!g.favs.includes(sku)) g.favs.push(sku); toast('已收藏'); } }, '♡ 收藏'),
            h('button', { class: 'fl-btn ghost', onclick: () => { const g = w.gear; if (!g.compare.includes(sku)) g.compare.push(sku); if (g.compare.length > 3) g.compare.shift(); toast('已加入对比（最多 3 款）'); } }, '⇄ 对比')),
          h('div', { class: 'hint' }, '游戏内的价格、评分与属性加成均为虚构数据，不代表真实商品的实际效果。'))));
      if (!P.displayOnly) box.append(h('h3', null, `用户评价（${us} / 5）`), h('div', { class: 'col' }, rv.map(r => h('div', { class: 'fl-review' }, h('b', null, r.user), h('span', { style: { color: '#ffd54f', marginLeft: '6px' } }, stars(r.stars)), h('div', null, r.text)))));
      return box;
    }
    function cart() {
      const g = w.gear; let ship = 'std';
      const tot = h('div', { class: 'fl-total' });
      const upd = () => { const t = G().cartTotal(w, ship); tot.innerHTML = ''; tot.append(h('div', null, `商品 ${money(t.items)} + 运费 ${money(t.ship)}`), h('div', { class: 'fl-price' }, '合计 ' + money(t.total)), h('div', { class: 'hint' }, '俱乐部资金 ' + U.money(w.clubs[w.userClub].money))); };
      const list = h('div', { class: 'col' }, g.cart.map((l, i) => { const P = G().prod(w, l.sku); return h('div', { class: 'fl-line' }, h('div', { html: pic(P, l.color || 0, 'side', 110) }), h('div', { class: 'grow' }, h('b', null, P.model), h('div', { class: 'hint' }, `${l.sole} 鞋底 · ${l.for === 'team' ? '全队批量（自动匹配鞋码）' : l.pid ? '为 ' + w.players[l.pid].name : '仓库 42 码'} · ×${l.for === 'team' ? squad().length : l.qty || 1}`)), h('b', null, money(G().priceOf(w, l.sku))), h('button', { class: 'fl-btn ghost', onclick: () => { g.cart.splice(i, 1); render(); } }, '删除')); }));
      upd();
      return h('div', { class: 'col' }, g.cart.length ? list : h('div', { class: 'hint' }, '购物车是空的，去逛逛吧。'),
        h('div', { class: 'row' }, Object.entries(G().SHIP).map(([k, v]) => h('label', { class: 'fl-chip' }, h('input', { type: 'radio', name: 'ship', checked: k === ship ? true : null, onchange: () => { ship = k; upd(); } }), `${v.n}${v.cost ? ' +' + money(v.cost) : ' 免运费'}`))),
        tot, h('button', { class: 'fl-btn', disabled: !g.cart.length, onclick: () => { const r = G().checkout(w, ship); if (!r.ok) return toast(r.why, 'bad'); toast(`下单成功：${r.order.id}（已扣款 ${money(r.order.total)}）`, 'good'); go('orders'); } }, '确认下单并支付'));
    }
    const ST = { paid: '已支付', shipping: '运输中', out: '派送中', delivered: '已送达', refunded: '已退款' };
    function orders() {
      const g = w.gear; if (!g.orders.length) return h('div', { class: 'hint' }, '还没有订单');
      return h('div', { class: 'col' }, g.orders.slice(0, 20).map(o => h('div', { class: 'fl-order' }, h('div', { class: 'row between' }, h('b', null, o.id), h('span', { class: 'fl-status ' + o.status }, ST[o.status] || o.status)),
        h('div', { class: 'hint' }, `${o.lines.length} 件 · ${money(o.total)} · ${G().SHIP[o.ship].n}`),
        h('div', { class: 'fl-track' }, o.track.map(t => h('div', null, h('i'), `第 ${t.at % 100} 周　${t.msg}`))))));
    }
    function warehouse() {
      const g = w.gear; const box = h('div', { class: 'col' });
      box.append(h('div', { class: 'row wrap' }, h('button', { class: 'fl-btn', onclick: () => { const r = G().autoBest(w, { surface: 'FG' }); toast(`一键最佳装备：调整了 ${r.changed} 名球员`, 'good'); render(); } }, '一键最佳装备'),
        h('button', { class: 'fl-btn ghost', onclick: () => { G().savePlan(w, '首发方案'); toast('已保存为“首发方案”'); } }, '保存为首发方案'), h('button', { class: 'fl-btn ghost', onclick: () => { G().savePlan(w, '替补方案'); toast('已保存为“替补方案”'); } }, '保存为替补方案'),
        Object.keys(g.plans).map(n => h('button', { class: 'fl-btn ghost', onclick: () => { const r = G().applyPlan(w, n); toast(r.ok ? `已应用 ${n}（${r.n} 人）` : r.why); render(); } }, '应用' + n)),
        h('label', { class: 'fl-chip' }, h('input', { type: 'checkbox', checked: g.auto ? true : null, onchange: e => { g.auto = e.target.checked; } }), '员工自动补充基础装备')));
      box.append(h('h3', null, '球员装备'));
      const items = Object.values(g.inv);
      box.append(h('table', { class: 't' }, h('thead', null, h('tr', null, ['球员', '鞋码', '当前球鞋', '装备加成（速/射/传/盘/防/体）', '耐久', '更换'].map(x => h('th', { class: 'nosort' }, x)))),
        h('tbody', null, squad().map(p => { const it = G().itemOf(w, p); const P = it && G().prod(w, it.sku); const b = G().bonus(w, p, { surface: 'FG' });
          const options = items.filter(x => x.size === G().shoeSize(p) && x.dur > 0 && !g.museum.includes(x.iid) && !G().prod(w, x.sku)?.displayOnly && (!x.by || x.by === p.id));
          return h('tr', null, h('td', null, p.name, p.bootDeal ? h('span', { class: 'tag warn', title: '游戏内虚构的个人球鞋合同' }, p.bootDeal + ' 合同') : p.bootPref ? h('span', { class: 'dim' }, ' 偏好 ' + p.bootPref) : null), h('td', null, G().shoeSize(p)), h('td', null, P ? `${P.model}（${it.sole}）` : h('span', { class: 'bad' }, '未穿比赛鞋')),
            h('td', null, b.stats.map(v => h('span', { style: { color: v < 0 ? '#ff5252' : v > 0 ? NEON : '#777', marginRight: '6px' } }, (v > 0 ? '+' : '') + v))), h('td', null, it ? h('span', { class: it.dur < 20 ? 'bad' : '' }, Math.round(it.dur) + '%') : '—'),
            h('td', null, h('select', { onchange: e => { const v = e.target.value; const r = v ? G().equip(w, p.id, v) : G().unequip(w, p.id); if (!r.ok) toast(r.why, 'bad'); render(); } }, [h('option', { value: '' }, '— 脱下 —')].concat(options.map(x => h('option', { value: x.iid, selected: p.boot === x.iid ? true : null }, `${G().prod(w, x.sku).model} · ${x.sole} · ${Math.round(x.dur)}%`))))));
        }))));
      box.append(h('h3', null, `仓库库存（${items.length} 双）`));
      box.append(h('div', { class: 'fl-grid' }, items.slice(0, 80).map(it => { const P = G().prod(w, it.sku); return h('div', { class: 'fl-card' }, h('div', { class: 'fl-img', html: pic(it.customColor ? Object.assign({}, P, { customColor: true, colors: [['我的配色', ...it.customColor]] }) : P, it.customColor ? 0 : it.color, 'side', 180) }), h('div', { class: 'fl-name' }, P.model), h('div', { class: 'hint' }, `${it.size} 码 · ${it.sole} · 耐久 ${Math.round(it.dur)}% · ${it.by ? w.players[it.by].short || w.players[it.by].name : '未分配'}${it.used ? ' · 二手' : ''}`),
        h('div', { class: 'row wrap' }, P.displayOnly ? null : h('button', { class: 'fl-btn ghost sm', onclick: () => { const r = G().repair(w, it.iid); toast(r.ok ? `维修完成（${money(r.cost)}）` : r.why, r.ok ? 'good' : 'bad'); render(); } }, '维修'), h('button', { class: 'fl-btn ghost sm', onclick: () => { const r = G().sell(w, it.iid); toast(r.ok ? `已作为二手出售 ${money(r.value)}` : r.why, r.ok ? 'good' : 'bad'); render(); } }, `出售 ${money(G().sellValue(w, it))}`),
          h('button', { class: 'fl-btn ghost sm', onclick: () => { const r = G().returnItem(w, it.iid); toast(r.ok ? `退货成功，退款 ${money(r.refund)}` : r.why, r.ok ? 'good' : 'bad'); render(); } }, '退货'),
          h('button', { class: 'fl-btn ghost sm', onclick: () => { if (!w.gear.museum.includes(it.iid)) { if (it.by) G().unequip(w, it.by); w.gear.museum.push(it.iid); toast('已放入俱乐部博物馆'); } render(); } }, '展示'))); })));
      return box;
    }
    function compare() {
      const L = w.gear.compare.map(id => G().prod(w, id)).filter(Boolean);
      if (!L.length) return h('div', { class: 'hint' }, '在商品详情页点“对比”，最多同时对比 3 款。');
      const rows = [['价格', P => money(G().priceOf(w, P.id))], ['装备评分', P => P.rating], ['舒适度', P => P.comfort], ['重量', P => P.weight + 'g'], ['耐久度', P => P.dur], ['防滑', P => P.grip], ['鞋底', P => P.soles.join('/')], ['特殊效果', P => (P.special ? BD().SPECIAL[P.special].n : '—')], ['用户评分', P => BD().userScore(P)]];
      return h('div', { class: 'col' }, h('div', { class: 'row' }, h('div', { html: gearRadar(L.map(P => P.stats), 300) }), h('div', { class: 'col' }, L.map((P, i) => h('div', { style: { color: [NEON, '#ff4081', '#40c4ff'][i] } }, '■ ' + P.model)), h('button', { class: 'fl-btn ghost', onclick: () => { w.gear.compare = []; render(); } }, '清空对比'))),
        h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, ''), L.map(P => h('th', { class: 'nosort' }, P.model)))), h('tbody', null, rows.map(([l, f]) => h('tr', null, h('td', null, l), L.map(P => h('td', null, f(P))))).concat([h('tr', null, h('td', null, '六维'), L.map(P => h('td', null, P.stats.map((v, i) => `${G().MAIN_CN[G().MAINS[i]]}${v > 0 ? '+' : ''}${v}`).join(' '))))]))));
    }
    function used() {
      const g = w.gear;
      return h('div', { class: 'col' }, h('div', { class: 'hint' }, '其他用户挂出的二手球鞋：价格低，但耐久度不满。购买后可直接为球员配置（鞋码自动匹配）。'), h('div', { class: 'fl-grid' }, g.used.map((u, i) => { const P = G().prod(w, u.sku); if (!P) return null; return h('div', { class: 'fl-card' }, h('div', { class: 'fl-img', html: pic(P, 0, 'side', 180) }), h('div', { class: 'fl-name' }, P.model), h('div', { class: 'hint' }, `卖家 ${u.seller} · 耐久 ${u.dur}% · 已修 ${u.repairs || 0} 次`), h('div', { class: 'row between' }, h('b', null, money(u.price)), h('s', { class: 'dim' }, money(P.price))),
        h('select', { onchange: e => { const r = G().buyUsed(w, i, e.target.value || null); toast(r.ok ? '购买成功，已入库' : r.why, r.ok ? 'good' : 'bad'); render(); } }, [h('option', { value: '' }, '购买…'), h('option', { value: '' }, '放入仓库')].concat(squad().map(p => h('option', { value: p.id }, '给 ' + (p.short || p.name)))))); })));
    }
    function collab() {
      const g = w.gear; const box = h('div', { class: 'col' });
      box.append(h('h3', null, '球鞋赞助'), g.sponsor ? h('div', { class: 'fl-special' }, `当前赞助：${g.sponsor.brand} · 每周 ${U.money(g.sponsor.weekly)} · 购买该品牌 ${Math.round(g.sponsor.discount * 100)}% 折扣 · 至 ${g.sponsor.until} 年（首发 60% 以上穿该品牌才拿全额）`) : null,
        h('div', { class: 'row wrap' }, G().sponsorOffers(w).map(o => h('div', { class: 'fl-card', style: { width: '200px' } }, h('b', null, o.brand), h('div', { class: 'hint' }, `每周 ${U.money(o.weekly)} · 折扣 ${Math.round(o.discount * 100)}% · ${o.years} 年`), h('button', { class: 'fl-btn sm', onclick: () => { G().signSponsor(w, o); toast('已签约 ' + o.brand, 'good'); render(); } }, '签约')))));
      box.append(h('h3', null, '设计联名鞋款（开发费 €250k，之后每周按球迷与声望产生销售收入）'));
      const f = { name: '', arch: 'speed', price: 199, c1: '#111111', c2: '#b6ff00', colorName: '', partner: 'FOOTLOOP' };
      const inp = (k, ph, type = 'text') => h('input', { type, placeholder: ph, value: f[k], onchange: e => { f[k] = type === 'number' ? +e.target.value : e.target.value; } });
      box.append(h('div', { class: 'row wrap' }, inp('name', '鞋款名称'), h('select', { onchange: e => { f.arch = e.target.value; } }, Object.entries(BD().ARCH).map(([k, v]) => h('option', { value: k }, v.n))), inp('price', '售价 €', 'number'), h('label', null, '主色 ', inp('c1', '', 'color')), h('label', null, '副色 ', inp('c2', '', 'color')), inp('colorName', '配色名称'), inp('partner', '合作品牌'),
        h('button', { class: 'fl-btn', onclick: () => { const r = G().designCustom(w, f); toast(r.ok ? `联名鞋款「${r.product.model}」已上架` : r.why, r.ok ? 'good' : 'bad'); render(); } }, '提交设计')));
      const mine = g.extra.filter(P => P.custom);
      if (mine.length) box.append(h('div', { class: 'fl-grid' }, mine.map(P => h('div', null, card(P), h('div', { class: 'hint' }, `累计售出 ${P.sales} 双 · 单件成本 ${money(P.unitCost)}`)))));
      return box;
    }
    function museum() {
      const g = w.gear; const ids = g.museum.filter(id => g.inv[id]);
      const owned = new Set(Object.values(g.inv).map(it => G().prod(w, it.sku)).filter(P => P && P.real).map(P => P.series));
      const allSeries = Array.from(new Set(all().filter(P => P.real).map(P => P.brand + ' ' + P.series)));
      return h('div', { class: 'col' }, h('h3', null, `俱乐部博物馆（${ids.length} 件展品）`), ids.length ? h('div', { class: 'fl-grid' }, ids.map(id => { const it = g.inv[id], P = G().prod(w, it.sku); return h('div', { class: 'fl-card' }, h('div', { class: 'fl-img', html: pic(P, it.color || 0, 'side', 180) }), h('div', { class: 'fl-name' }, P.model), h('div', { class: 'hint' }, `收藏估值 ${money(G().sellValue(w, it))}`), h('button', { class: 'fl-btn ghost sm', onclick: () => { g.museum = g.museum.filter(x => x !== id); render(); } }, '撤展')); })) : h('div', { class: 'hint' }, '在装备仓库点“展示”把球鞋放进博物馆。'),
        h('h3', null, `球鞋收藏图鉴：已收集 ${owned.size} / ${allSeries.length} 个真实系列`), h('div', { class: 'row wrap' }, allSeries.map(s => h('span', { class: 'fl-chip' + ([...owned].some(o => s.endsWith(o)) ? ' on' : '') }, s))),
        h('h3', null, '实物照片来源与许可'), h('div', { class: 'hint' }, '实物照片来自 Wikimedia Commons。虚构型号使用标注真实鞋款的参考照片。'), h('div', { class: 'col', html: all().filter(P => P.photo).map(P => `<div class="hint fl-credit"><b>${esc(P.model)}</b>：${P.photo.map(credit).join('；')}</div>`).join('') }));
    }
    function playerFit() {
      const players = squad();
      const player = players.find(p => p.id === st.player) || players[0];
      if (!player) return h('div', { class: 'hint' }, '一线队没有可选球员');
      st.player = player.id;
      const recommendations = G().recommend(w, player, { surface: st.surface });
      return h('div', { class: 'col' }, h('h3', null, '按球员和场地选鞋'),
        h('div', { class: 'row wrap' },
          NX.UI.sel(...players.map(p => [p.id, `${p.short || p.name} · ${M.POS_CN[p.pos]} · ${G().shoeSize(p)} 码`]))(player.id, id => { st.player = id; render(); }),
          NX.UI.sel(...Object.entries(BD().SOLES).filter(([key]) => key !== 'MG'))(st.surface, surface => { st.surface = surface; render(); })),
        h('div', { class: 'hint' }, player.pos === 'GK' ? '门将只获得出击和开球加成。' : '推荐按位置、鞋底和俱乐部预算排列。'),
        h('div', { class: 'fl-grid' }, recommendations.map(({ P, sole }) => h('div', { class: 'fl-card' },
          h('div', { html: pic(P, 0, 'side', 220) }),
          h('h3', null, P.model), h('div', { class: 'hint' }, `${sole} · ${money(G().priceOf(w, P.id))}`),
          h('button', { class: 'fl-btn', onclick: () => { st.suggestedSole = sole; go('detail', P.id); } }, '查看该球员加成')))));
    }
    function home() {
      const g = w.gear; const lim = g.extra.filter(P => P.limited).slice(-1)[0];
      const L = all();
      const box = h('div', { class: 'col' });
      if (lim) box.append(h('div', { class: 'fl-banner', onclick: () => go('detail', lim.id) }, h('div', { html: pic(lim, 0, 'side', 320) }), h('div', null, h('div', { class: 'fl-tag' }, 'LIMITED DROP'), h('h2', null, lim.model), h('div', null, `限量 ${lim.limited} 双 · 剩余 ${G().stockOf(w, lim.id)} · ${money(lim.price)}`))));
      const row = (t, list, p) => h('div', null, h('div', { class: 'row between' }, h('h3', null, t), p ? h('a', { href: '#', onclick: e => { e.preventDefault(); go(p); } }, '查看全部 →') : null), h('div', { class: 'fl-row' }, list.slice(0, 8).map(card)));
      box.append(h('button', { class: 'fl-btn', onclick: () => go('fit') }, '给球员选鞋'), row('天价鞋柜', L.filter(P => P.vault).sort((a, b) => b.price - a.price), 'vault'), row('Nike Fly3Pro', L.filter(P => P.fictional && P.series === 'Fly3Pro'), 'fly3pro'), row('实物照片款', L.filter(P => P.photo && !P.fictional)), row('新品发布', L.filter(P => P.year >= 2024 && ['Elite', 'Ultimate'].some(t => P.tier === t || P.model.includes(t))).sort((a, b) => b.year - a.year), 'new'), row('奇葩好物', L.filter(P => P.odd), 'odd'), row('高性价比', L.slice().sort((a, b) => b.rating / Math.log(G().priceOf(w, b.id) + 3) - a.rating / Math.log(G().priceOf(w, a.id) + 3)), 'search'), row('复古经典', L.filter(P => P.retro), 'search'));
      return box;
    }
    function brands() { return h('div', { class: 'col' }, h('h3', null, '真实品牌'), h('div', { class: 'row wrap' }, Array.from(new Set(all().filter(P => P.real).map(P => P.brand))).map(b => h('button', { class: 'fl-chip', onclick: () => { st.brand = b; go('search'); } }, b))), h('h3', null, '原创品牌（会随世界时间成长）'), h('div', { class: 'fl-grid' }, BD().BRANDS.map(B => { const lv = (w.gear.brands[B.id] || { lv: B.lv }).lv; return h('div', { class: 'fl-card', onclick: () => { st.brand = B.id; go('search'); } }, h('div', { style: { background: B.colors[0], color: B.colors[1], padding: '18px', fontWeight: 800, fontSize: '18px', borderRadius: '10px' } }, B.name), h('div', { class: 'hint' }, `${B.style} · 品牌等级 Lv${lv}${['便利店', '小作坊', '区域品牌', '全国品牌', '全球集团'][lv - 1] ? '（' + ['便利店', '小作坊', '区域品牌', '全国品牌', '全球集团'][lv - 1] + '）' : ''}`)); }))); }
    function render() {
      root.innerHTML = '';
      const g = w.gear;
      root.append(h('div', { class: 'fl-head' }, h('div', { class: 'fl-logo', onclick: () => go('home') }, 'footloop', h('span', { style: { color: NEON } }, '.')), filterBar(), h('button', { class: 'fl-cart', onclick: () => go('cart') }, '🛒 ', g.cart.length)));
      root.append(h('div', { class: 'fl-nav' }, nav.map(([k, l]) => h('span', { class: st.page === k ? 'on' : '', onclick: () => go(k) }, l))));
      const L = all(); let body;
      switch (st.page) {
        case 'home': body = home(); break;
        case 'fit': body = playerFit(); break;
        case 'brands': body = brands(); break;
        case 'fly3pro': body = grid(filtered(L.filter(P => P.fictional && P.series === 'Fly3Pro'))); break;
        case 'new': body = grid(filtered(L.filter(P => P.year >= 2024))); break;
        case 'limited': body = grid(filtered(L.filter(P => P.limited || P.rarity === 'legend'))); break;
        case 'vault': body = grid(filtered(L.filter(P => P.vault))); break;
        case 'sale': { L.filter(P => !P.vault).forEach(P => { if (P.sale == null) P.sale = NX.hashStr(P.id + w.year + Math.floor(w.week / 4)) % 5 === 0 ? [0.1, 0.2, 0.3, 0.4][NX.hashStr(P.id) % 4] : 0; }); body = grid(filtered(L.filter(P => P.sale && !P.vault))); break; }
        case 'used': body = used(); break;
        case 'odd': body = grid(filtered(L.filter(P => P.odd))); break;
        case 'search': body = grid(filtered()); break;
        case 'favs': body = grid(g.favs.map(id => G().prod(w, id)).filter(Boolean)); break;
        case 'compare': body = compare(); break;
        case 'cart': body = cart(); break;
        case 'orders': body = orders(); break;
        case 'wh': body = warehouse(); break;
        case 'after': body = h('div', { class: 'col' }, h('div', { class: 'hint' }, '退货：送达 2 周内、未穿着比赛的商品，退款 90%。维修：每双最多 3 次，每次恢复 45% 耐久，费用为原价 20%。二手出售：按耐久度折价，限定款有收藏溢价。'), h('h3', null, '退货记录'), g.returns.length ? g.returns.map(r => h('div', null, `${G().prod(w, r.sku).model} · 退款 ${money(r.refund)}`)) : h('div', { class: 'dim' }, '暂无'), h('button', { class: 'fl-btn', onclick: () => go('wh') }, '去装备仓库办理维修 / 退货 / 出售')); break;
        case 'collab': body = collab(); break;
        case 'museum': body = museum(); break;
        case 'detail': body = detail(st.arg); break;
        default: body = home();
      }
      root.append(h('div', { class: 'fl-body' }, body));
    }
    render();
    modal(root, { title: 'FOOTLOOP', wide: true });
  }
  NX.Footloop = { open, bootSVG, gearRadar, pic, credit };
})(globalThis.NX = globalThis.NX || {});
