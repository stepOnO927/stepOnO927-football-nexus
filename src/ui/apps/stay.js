// NEXUS STAY：酒店预订 App（暖色住宿平台风格）。每家酒店有独立详情、照片、房型、评论；价格不等于质量。
(function (NX) {
  'use strict';
  const { h } = NX.UI; const K = NX.Kit; const T = () => NX.Travel;
  const P = (cat, seed) => NX.Pics ? NX.Pics.pick(cat, NX.hashStr(String(seed))) : null;
  // 每家酒店的照片组：外观 / 大堂 / 客房 / 早餐 / 健身房 / 泳池（按酒店类型挑选合适的照片类别）
  function photos(h0) {
    const s = h0.id; const ext = { lux: 'ht_lux', biz: 'ht_biz', city: 'ht_biz', stadium: 'ht_biz', resort: 'ht_resort', hostel: 'ht_hostel', inn: 'ht_inn', motel: 'ht_motel', bro: 'ht_motel', s747: 'ht_biz', jack: 'ht_motel' }[h0.cat] || 'ht_biz';
    const room = h0.stars >= 5 ? 'ht_room_lux' : h0.cat === 'hostel' ? 'ht_dorm' : h0.stars <= 2 ? 'ht_room_cheap' : 'ht_room_std';
    const list = [['外观', P(ext, s)], ['客房', P(room, s + 'r')], ['大堂', h0.stars >= 3 ? P('ht_lobby', s + 'l') : null], ['早餐', h0.quality > 45 ? P('ht_breakfast', s + 'b') : null], ['健身房', h0.fac.some(f => /健身/.test(f)) ? P('ht_gym', s + 'g') : null], ['泳池', h0.fac.includes('泳池') ? P('ht_pool', s + 'p') : null], ['水疗', h0.fac.includes('水疗') ? P('ht_spa', s + 's') : null]];
    return list.filter(x => x[1]);
  }
  const ICON = { find: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>', fav: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>', trips: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="12" rx="2"/><path d="M3 12h18M8 7V5h8v2"/></svg>', cmp: '<svg viewBox="0 0 24 24"><path d="M4 6h7v13H4zM13 10h7v9h-7z"/></svg>' };
  function open(ctx) {
    const w = ctx.w; const c = w.clubs[w.userClub];
    const S = { tab: 'find', city: null, week: w.week + 1, nights: 2, guests: 2, rooms: 1, cat: '', sort: 'rec' };
    const nx = NX.Life.upcomingAway(w)[0]; S.city = nx ? w.clubs[nx.home].city : c.city;
    const st = () => (w.stayUi = w.stayUi || { fav: [], cmp: [] });
    const tabs = () => K.tabbar([['find', ICON.find, '探索'], ['fav', ICON.fav, '收藏', st().fav.length], ['cmp', ICON.cmp, '对比', st().cmp.length], ['trips', ICON.trips, '我的订单', Object.values(T().stays(w)).filter(s => s.status === 'booked').length]], S.tab, k => { S.tab = k; ctx.render(root); }, 'stay-tabs');
    function root() { return [S.tab === 'find' ? find() : S.tab === 'fav' ? favs() : S.tab === 'cmp' ? compare() : trips(), tabs()]; }
    const card = (h0, big) => { const ph = photos(h0)[0]; const fav = st().fav.includes(h0.id); const lo = Math.min(...h0.rooms.map(r => r.price));
      return h('div', { class: 'stay-card' + (big ? ' big' : ''), onclick: () => ctx.push(() => detail(h0)) }, h('div', { class: 'stay-ph' }, K.img(ph && ph[1], h0.name, 'stay-img'), h('button', { class: 'stay-heart' + (fav ? ' on' : ''), onclick: e => { e.stopPropagation(); toggle('fav', h0.id); ctx.refresh(); } }, fav ? '♥' : '♡'), h0.funny ? h('span', { class: 'stay-tag fun' }, '原创奇葩') : h0.quality >= 80 && lo < 200 ? h('span', { class: 'stay-tag deal' }, '价廉物美') : null),
        h('div', { class: 'stay-cb' }, h('div', { class: 'row between' }, h('b', null, h0.name), h('span', { class: 'stay-rt' }, '★ ' + h0.rating.toFixed(1))), h('div', { class: 'stay-meta' }, `${'★'.repeat(h0.stars)} ${h0.type} · 距球场 ${h0.dist} km`), h('div', { class: 'stay-price' }, h('b', null, K.money(lo)), ' / 晚起', h('span', null, ` · ${h0.reviews.toLocaleString()} 条评价`)))); };
    function toggle(k, id) { const L = st()[k]; const i = L.indexOf(id); if (i >= 0) L.splice(i, 1); else { if (k === 'cmp' && L.length >= 3) L.shift(); L.push(id); } }
    function find() {
      const C = T().cities(w); const list = T().hotels(w, S.city);
      const cats = [['', '全部'], ['lux', '豪华'], ['biz', '商务'], ['stadium', '球场附近'], ['resort', '度假村'], ['hostel', '青旅'], ['motel', '汽车旅馆'], ['fun', '奇葩']];
      let L = list.filter(x => !S.cat || (S.cat === 'fun' ? x.funny : x.cat === S.cat || (S.cat === 'biz' && x.cat === 'city')));
      L = L.sort((a, b) => S.sort === 'price' ? Math.min(...a.rooms.map(r => r.price)) - Math.min(...b.rooms.map(r => r.price)) : S.sort === 'rating' ? b.rating - a.rating : S.sort === 'dist' ? a.dist - b.dist : (b.rating * 20 - Math.min(...b.rooms.map(r => r.price)) / 40) - (a.rating * 20 - Math.min(...a.rooms.map(r => r.price)) / 40));
      const gems = list.filter(x => x.rating >= 4.2 && Math.min(...x.rooms.map(r => r.price)) < 160);
      return h('div', { class: 'stay' },
        h('div', { class: 'stay-top' }, h('div', { class: 'stay-logo' }, 'nexus', h('b', null, 'stay')), h('div', { class: 'stay-q' },
          h('div', { class: 'stay-f' }, h('label', null, '目的地'), h('select', { onchange: e => { S.city = e.target.value; ctx.refresh(); } }, C.map(x => h('option', { value: x.city, selected: x.city === S.city ? true : null }, x.city)))),
          h('div', { class: 'stay-f2' }, h('div', { class: 'stay-f' }, h('label', null, '入住'), h('div', { class: 'stay-step' }, h('button', { onclick: () => { S.week = Math.max(w.week, S.week - 1); ctx.refresh(); } }, '‹'), h('b', null, `第 ${S.week} 周`), h('button', { onclick: () => { S.week++; ctx.refresh(); } }, '›'))), h('div', { class: 'stay-f' }, h('label', null, '晚数'), h('div', { class: 'stay-step' }, h('button', { onclick: () => { S.nights = Math.max(1, S.nights - 1); ctx.refresh(); } }, '−'), h('b', null, S.nights), h('button', { onclick: () => { S.nights = Math.min(14, S.nights + 1); ctx.refresh(); } }, '+'))), h('div', { class: 'stay-f' }, h('label', null, '房间'), h('div', { class: 'stay-step' }, h('button', { onclick: () => { S.rooms = Math.max(1, S.rooms - 1); ctx.refresh(); } }, '−'), h('b', null, S.rooms), h('button', { onclick: () => { S.rooms = Math.min(30, S.rooms + 1); ctx.refresh(); } }, '+')))),
          h('div', { class: 'stay-hint' }, `${K.fmtDate(K.gameDate(w, S.week, 1), true)} 入住 · ${S.nights} 晚 · ${S.rooms} 间`))),
        nx && w.clubs[nx.home].city === S.city ? h('div', { class: 'stay-banner' }, `第 ${nx.week} 周客场 @ ${w.clubs[nx.home].name}：预订时可关联这场比赛，酒店质量会影响赛前体能与士气。`) : null,
        h('div', { class: 'stay-cats hscroll' }, cats.map(([k, l]) => K.chip(l, S.cat === k, () => { S.cat = k; ctx.refresh(); }, 'stay-chip'))),
        gems.length && !S.cat ? h('div', { class: 'stay-sec' }, h('div', { class: 'stay-h' }, '低价高分 · 内行人才知道'), h('div', { class: 'hscroll' }, gems.map(x => card(x)))) : null,
        h('div', { class: 'stay-sec' }, h('div', { class: 'row between' }, h('div', { class: 'stay-h' }, `${S.city} · ${L.length} 家住宿`), h('select', { class: 'stay-sort', onchange: e => { S.sort = e.target.value; ctx.refresh(); } }, [['rec', '推荐'], ['price', '价格最低'], ['rating', '评分最高'], ['dist', '离球场最近']].map(([k, l]) => h('option', { value: k, selected: S.sort === k ? true : null }, l)))), L.map(x => card(x, true))));
    }
    function detail(h0) {
      const ph = photos(h0); let gi = 0; const gal = h('div', { class: 'stay-gal' });
      const drawG = () => { gal.innerHTML = ''; gal.append(K.img(ph[gi] && ph[gi][1], h0.name, 'stay-galimg'), h('div', { class: 'stay-galcap' }, `${ph[gi] ? ph[gi][0] : ''} · ${gi + 1}/${ph.length}`), h('button', { class: 'stay-floatback', onclick: () => ctx.pop() }, '‹'), h('button', { class: 'stay-gnav l', onclick: () => { gi = (gi + ph.length - 1) % ph.length; drawG(); } }, '‹'), h('button', { class: 'stay-gnav r', onclick: () => { gi = (gi + 1) % ph.length; drawG(); } }, '›')); };
      drawG();
      const rv = T().hotelReviews(w, h0, 8); const fav = st().fav.includes(h0.id), cmp = st().cmp.includes(h0.id);
      const nxs = NX.Life.upcomingAway(w).filter(f => w.clubs[f.home].city === h0.city);
      return h('div', { class: 'stay stay-d' }, gal, h('div', { class: 'stay-thumbs hscroll' }, ph.map(([l, p], i) => h('div', { class: 'stay-th', onclick: () => { gi = i; drawG(); } }, K.img(p, l, 'stay-thimg'), h('span', null, l)))),
        h('div', { class: 'stay-dh' }, h('div', { class: 'stay-stars' }, '★'.repeat(h0.stars) + ' · ' + h0.type), h('h2', null, h0.name), h('div', { class: 'stay-dmeta' }, h('span', { class: 'stay-score' }, h0.rating.toFixed(1)), h('span', null, h0.rating >= 4.5 ? '好评如潮' : h0.rating >= 4 ? '非常好' : h0.rating >= 3 ? '还不错' : h0.rating >= 2 ? '一般' : '差评较多'), h('span', { class: 'dim' }, `${h0.reviews.toLocaleString()} 条评价`)),
          h('div', { class: 'stay-acts' }, h('button', { onclick: () => { toggle('fav', h0.id); ctx.refresh(); } }, fav ? '♥ 已收藏' : '♡ 收藏'), h('button', { onclick: () => { toggle('cmp', h0.id); ctx.refresh(); } }, cmp ? '✓ 已加入对比' : '⇄ 加入对比'))),
        h('div', { class: 'stay-info' }, h('div', null, '📍 ', `距 ${h0.city} 主球场 ${h0.dist} km`), h('div', null, '🍳 ', h0.breakfast), h('div', { class: 'stay-fac' }, h0.fac.map(f => h('span', null, f)))),
        h('div', { class: 'stay-h' }, '选择房型'), h0.rooms.map(rm => h('div', { class: 'stay-room' }, h('div', { class: 'grow' }, h('b', null, rm.name), h('div', { class: 'dim' }, `可住 ${rm.cap} 人 · ${rm.left > 5 ? '房量充足' : rm.left > 0 ? `仅剩 ${rm.left} 间` : '已订满'}`)), h('div', { class: 'stay-rp' }, h('b', null, K.money(rm.price)), h('span', null, '/ 晚')), h('button', { class: 'stay-btn', disabled: rm.left <= 0, onclick: () => checkout(h0, rm, nxs) }, '预订'))),
        h('div', { class: 'row between', style: { margin: '14px 16px 6px' } }, h('div', { class: 'stay-h', style: { margin: 0 } }, '住客点评'), h('button', { class: 'stay-link', onclick: () => writeReview(h0) }, '写点评')),
        rv.map((r, i) => h('div', { class: 'stay-rv' + (r.official ? ' off' : '') }, h('div', { class: 'row between' }, h('b', null, r.user), K.stars(r.stars)), r.official ? h('div', { class: 'stay-offi' }, '系统提示：该用户为商家官方账号') : null, h('div', null, r.text), h('button', { class: 'stay-like', onclick: e => { e.currentTarget.classList.toggle('on'); const n = e.currentTarget.querySelector('i'); n.textContent = (+n.textContent) + (e.currentTarget.classList.contains('on') ? 1 : -1); } }, '👍 有用 ', h('i', null, String(r.likes || 0))))),
        h('div', { style: { height: '20px' } }));
    }
    function checkout(h0, rm, nxs) {
      let rooms = S.rooms, nights = S.nights, fx = nxs[0] ? nxs[0].key : ''; const body = h('div');
      const draw = () => { body.innerHTML = ''; const total = rm.price * rooms * nights; body.append(h('div', { class: 'stay-sum' }, h('b', null, h0.name), h('div', { class: 'dim' }, rm.name), h('div', { class: 'stay-sumrow' }, h('span', null, '房间'), h('div', { class: 'stay-step' }, h('button', { onclick: () => { rooms = Math.max(1, rooms - 1); draw(); } }, '−'), h('b', null, rooms), h('button', { onclick: () => { rooms = Math.min(rm.left, rooms + 1); draw(); } }, '+')), h('button', { class: 'stay-link', onclick: () => { rooms = Math.min(rm.left, Math.ceil((c.squad.length + 6) / rm.cap)); draw(); } }, '全队')), h('div', { class: 'stay-sumrow' }, h('span', null, '晚数'), h('div', { class: 'stay-step' }, h('button', { onclick: () => { nights = Math.max(1, nights - 1); draw(); } }, '−'), h('b', null, nights), h('button', { onclick: () => { nights++; draw(); } }, '+'))),
        h('div', { class: 'stay-sumrow' }, h('span', null, '入住 / 退房'), h('b', null, `${K.fmtDate(K.gameDate(w, S.week, 1))} → ${K.fmtDate(K.gameDate(w, S.week, 1 + nights))}`)), h('div', { class: 'stay-sumrow' }, h('span', null, '住客'), h('b', null, `${rooms * rm.cap} 人`)),
        nxs.length ? h('div', null, h('label', { class: 'dim' }, '关联客场比赛'), h('select', { onchange: e => { fx = e.target.value; } }, [h('option', { value: '' }, '不关联')].concat(nxs.map(f => h('option', { value: f.key, selected: f.key === fx ? true : null }, `第 ${f.week} 周 @ ${w.clubs[f.home].name}`))))) : null,
        h('div', { class: 'stay-total' }, h('span', null, '订单总额'), h('b', null, K.money(total))), h('button', { class: 'stay-cta', onclick: () => { const r = T().bookHotel(w, h0, rm.id, rooms, nights, fx ? NX.Life.upcomingAway(w).find(f => f.key === fx).week : S.week, { fixture: fx || null }); if (!r.ok) return ctx.toast(r.why, 'bad'); close(); ctx.toast('预订成功，可免费取消', 'good'); S.tab = 'trips'; ctx.render(root); } }, '确认预订'))); };
      draw(); const close = ctx.sheet(body, { title: '确认订单', cls: 'stay-sheet' });
    }
    function writeReview(h0) { let stars = 4; const ta = h('textarea', { placeholder: '说说这家酒店：床、早餐、隔音、离球场远不远…', rows: 4 }); const row = h('div', { class: 'stay-starpick' }); const drawS = () => { row.innerHTML = ''; for (let i = 1; i <= 5; i++) row.append(h('button', { class: i <= stars ? 'on' : '', onclick: () => { stars = i; drawS(); } }, '★')); }; drawS(); const close = ctx.sheet(h('div', { class: 'stay-sum' }, row, ta, h('button', { class: 'stay-cta', onclick: () => { if (!ta.value.trim()) return ctx.toast('写点内容吧', 'bad'); T().postReview(w, h0, stars, ta.value.trim().slice(0, 300)); close(); ctx.refresh(); ctx.toast('点评已发布', 'good'); } }, '发布点评')), { title: '写点评' }); }
    const all = () => { const out = {}; for (const x of T().cities(w)) for (const h0 of T().hotels(w, x.city)) out[h0.id] = h0; return out; };
    function favs() { const A = all(); const L = st().fav.map(id => A[id]).filter(Boolean); return h('div', { class: 'stay' }, K.navbar('收藏', { cls: 'stay-nav' }), L.length ? h('div', { class: 'stay-sec' }, L.map(x => card(x, true))) : K.empty('还没有收藏', '在酒店卡片上点 ♡')); }
    function compare() {
      const A = all(); const L = st().cmp.map(id => A[id]).filter(Boolean);
      if (!L.length) return h('div', { class: 'stay' }, K.navbar('对比', { cls: 'stay-nav' }), K.empty('最多可以对比 3 家酒店', '在酒店详情里点“加入对比”'));
      const rows = [['照片', x => K.img((photos(x)[0] || [])[1], x.name, 'stay-cmpimg')], ['名称', x => h('b', null, x.name)], ['星级', x => '★'.repeat(x.stars)], ['评分', x => x.rating.toFixed(1)], ['最低价', x => K.money(Math.min(...x.rooms.map(r => r.price)))], ['距球场', x => x.dist + ' km'], ['早餐', x => x.breakfast], ['设施', x => x.fac.join('、')], ['', x => h('button', { class: 'stay-link', onclick: () => { toggle('cmp', x.id); ctx.refresh(); } }, '移除')]];
      return h('div', { class: 'stay' }, K.navbar('对比', { cls: 'stay-nav' }), h('div', { class: 'stay-cmp', style: { gridTemplateColumns: `60px repeat(${L.length}, 1fr)` } }, rows.flatMap(([l, f]) => [h('div', { class: 'stay-cmpk' }, l)].concat(L.map(x => h('div', { class: 'stay-cmpv' }, f(x)))))), h('div', { class: 'stay-hint', style: { margin: '10px 16px' } }, '提示：星级和价格不代表一切，多看看评分和点评。'));
    }
    function trips() { const L = Object.values(T().stays(w)).sort((a, b) => b.week - a.week); return h('div', { class: 'stay' }, K.navbar('我的订单', { cls: 'stay-nav' }), L.length ? L.map(s => h('div', { class: 'stay-order ' + s.status }, h('div', { class: 'row between' }, h('b', null, s.hotelName), h('span', { class: 'stay-st' }, { booked: '待入住', stayed: '已完成', cancelled: '已取消' }[s.status])), h('div', { class: 'dim' }, `${s.roomName} × ${s.rooms} 间 · ${s.nights} 晚 · 第 ${s.week} 周`), h('div', { class: 'row between' }, h('b', null, K.money(s.cost)), s.status === 'booked' ? h('button', { class: 'stay-link', onclick: () => { const r = T().cancelStay(w, s.id); ctx.toast(r.ok ? '已免费取消' : r.why, r.ok ? 'good' : 'bad'); ctx.refresh(); } }, '取消预订') : null))) : K.empty('还没有订单')); }
    ctx.render(root);
  }
  NX.OS.register('stay', { name: 'NEXUS STAY', icon: NX.OSIcons.stay, open, badge: w => Object.values(w.stays || {}).filter(s => s.status === 'booked' && s.week <= w.week + 1).length });
})(globalThis.NX = globalThis.NX || {});
