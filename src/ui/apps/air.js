// NEXUS AIR：航班预订 App（蓝白航空风格）。真实飞机型号 + 原创航空公司；所有预订写入存档并影响客场比赛。
(function (NX) {
  'use strict';
  const { h } = NX.UI; const K = NX.Kit; const T = () => NX.Travel;
  const tailLogo = (code, size = 34) => { const A = T().AIRLINES[code]; const ini = A.name.split(' ').map(s => s[0]).join('').slice(0, 2); return h('div', { class: 'air-logo', style: { width: size + 'px', height: size + 'px' }, html: `<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="${A.color2}"/><path d="M9 33 L22 7 L31 7 L24 33 Z" fill="${A.color}"/><path d="M24 33 L31 7 L33 7 L28 33Z" fill="${A.color}" opacity=".55"/><text x="20" y="25" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="11" fill="#fff" stroke="${A.color}" stroke-width=".6">${ini}</text></svg>` }); };
  const AC_PIC = { gl6000: 'global', c700: 'citation', crj9: 'crj' };
  // 机型照片：assets/img/air/ac_<机型>_<n>.jpg（Wikimedia Commons，标题/描述核对过机型）
  const acImg = (t, cls, k = 0) => K.img(NX.Pics ? NX.Pics.pick('ac_' + (AC_PIC[t] || t), k) : null, T().AIRCRAFT[t].name, 'air-acimg ' + (cls || ''));
  const CAB_PIC = { suite: 'first' };
  const cabImg = (cb, k = 0, cls) => K.img(NX.Pics ? NX.Pics.pick('cab_' + (CAB_PIC[cb] || cb), k) : null, T().CABINS[cb].name + ' 客舱', cls);
  const ICON = { home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/></svg>', trips: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M8 6V4h8v2M3 11h18"/></svg>', fleet: '<svg viewBox="0 0 24 24"><path d="M2 14l20-6-3 6-9 2-4 4-1-4z"/></svg>', me: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></svg>' };
  function open(ctx) {
    const w = ctx.w; const c = w.clubs[w.userClub];
    const S = ctx.state = ctx.state || { tab: 'home', from: c.city, to: null, week: w.week + 1, pax: 1, trip: 'one' };
    const tabs = () => K.tabbar([['home', ICON.home, '预订'], ['trips', ICON.trips, '行程', Object.values(T().trips(w)).filter(t => t.status === 'booked').length], ['fleet', ICON.fleet, '机队与航司'], ['me', ICON.me, '常旅客']], S.tab, k => { S.tab = k; ctx.render(root); }, 'air-tabs');
    function root() { return [S.tab === 'home' ? home() : S.tab === 'trips' ? trips() : S.tab === 'fleet' ? fleet() : me(), tabs()]; }
    // ---------- 首页 ----------
    function home() {
      const C = T().cities(w); if (!S.to) S.to = (C.find(x => x.city !== S.from) || {}).city;
      const sel = (val, on) => h('select', { class: 'air-sel', onchange: e => on(e.target.value) }, C.map(x => h('option', { value: x.city, selected: x.city === val ? true : null }, `${x.city}（${x.code}）`)));
      const away = NX.Life.upcomingAway(w).slice(0, 4);
      const featured = T().flights(w, S.from, S.to, S.week).slice(0, 8);
      return h('div', { class: 'air' },
        h('div', { class: 'air-hero' }, acImg('a350', 'hero'), h('div', { class: 'air-hero-t' }, h('div', { class: 'air-brand' }, 'NEXUS', h('b', null, 'AIR')), h('div', null, '为球队与球迷设计的航班预订'))),
        h('div', { class: 'air-search' },
          K.seg([['one', '单程'], ['round', '往返']], S.trip, k => { S.trip = k; ctx.refresh(); }, 'air-seg'),
          h('div', { class: 'air-od' }, h('div', { class: 'air-field' }, h('label', null, '出发'), sel(S.from, v => { S.from = v; ctx.refresh(); })), h('button', { class: 'air-swap', onclick: () => { [S.from, S.to] = [S.to, S.from]; ctx.refresh(); } }, '⇅'), h('div', { class: 'air-field' }, h('label', null, '到达'), sel(S.to, v => { S.to = v; ctx.refresh(); }))),
          h('div', { class: 'air-row2' }, h('div', { class: 'air-field' }, h('label', null, '出行日期'), h('div', { class: 'air-stepper' }, h('button', { onclick: () => { S.week = Math.max(w.week, S.week - 1); ctx.refresh(); } }, '−'), h('b', null, `第 ${S.week} 周 · ${K.fmtDate(K.gameDate(w, S.week, 1))}`), h('button', { onclick: () => { S.week++; ctx.refresh(); } }, '+'))),
            h('div', { class: 'air-field' }, h('label', null, '乘客'), h('div', { class: 'air-stepper' }, h('button', { onclick: () => { S.pax = Math.max(1, S.pax - 1); ctx.refresh(); } }, '−'), h('b', null, S.pax + ' 人'), h('button', { onclick: () => { S.pax = Math.min(40, S.pax + 1); ctx.refresh(); } }, '+')))),
          h('button', { class: 'air-cta', onclick: () => ctx.push(() => results(S.from, S.to, S.week, S.pax)) }, '搜索航班')),
        away.length ? h('div', { class: 'air-sec' }, h('div', { class: 'air-h' }, '客场比赛 · 全队快捷预订'), away.map(f => teamCard(f))) : null,
        h('div', { class: 'air-sec' }, h('div', { class: 'air-h' }, `推荐航班 · ${S.from} → ${S.to}`), featured.length ? h('div', { class: 'hscroll' }, featured.slice(0, 6).map(f => miniCard(f))) : K.empty('这条航线本周没有航班')),
        h('div', { class: 'air-sec' }, h('div', { class: 'air-h' }, '高级舱位'), h('div', { class: 'hscroll' }, ['first', 'suite', 'biz'].map(cb => h('div', { class: 'air-cabcard', onclick: () => ctx.push(() => cabinShowcase(cb)) }, cabImg(cb, 0, 'air-cabcard-i'), h('b', null, T().CABINS[cb].name), h('span', null, cb === 'suite' ? '仅 A380 · 极光太平洋航空' : cb === 'first' ? 'A340 · 747 · 777 · A380' : '宽体机平躺座椅'))))),
        h('div', { class: 'air-sec' }, h('div', { class: 'air-h' }, '私人飞机 & 球队包机'), h('div', { class: 'hscroll' }, ['g650', 'gl6000', 'c700', 'pc24', 'a321', 'b737'].map(t => h('div', { class: 'air-jet', onclick: () => ctx.push(() => aircraft(t)) }, acImg(t), h('b', null, T().AIRCRAFT[t].name), h('span', null, T().AIRCRAFT[t].kind === 'bizjet' ? `${T().AIRCRAFT[t].seats} 座私人飞机` : '整机包机 · 全队出行'))))),
        h('div', { class: 'air-sec' }, h('div', { class: 'air-h' }, '特价'), h('div', { class: 'air-deals' }, ['BR', 'S7'].map(code => { const A = T().AIRLINES[code]; return h('div', { class: 'air-deal', style: { borderColor: A.color } }, tailLogo(code, 30), h('div', null, h('b', null, A.cn), h('div', { class: 'dim' }, A.motto)), h('em', null, '低至 ' + K.money(Math.round(40 * A.price)))); }))));
    }
    function teamCard(f) {
      const opp = w.clubs[f.home]; const booked = (w.travel || {})[f.key];
      const plans = ['budget', 'balanced', 'luxury'].map(l => ({ l, p: T().quickPlan(w, f, l) }));
      return h('div', { class: 'air-team' }, h('div', { class: 'air-team-h' }, h('b', null, `第 ${f.week} 周 · 客场 @ ${opp.name}`), h('span', null, `${c.city} → ${opp.city} · ${T().km(c.city, opp.city)} km`)),
        booked && booked.src === 'apps' ? h('div', { class: 'air-booked' }, '✓ 已安排：' + booked.label) : booked ? h('div', { class: 'air-booked' }, '已安排（旧版出行）') : null,
        h('div', { class: 'air-plans' }, plans.map(({ l, p }) => h('button', { class: 'air-plan', disabled: !!booked || !p.flight, onclick: () => quickBook(f, l, p) }, h('b', null, { budget: '经济', balanced: '均衡', luxury: '豪华' }[l]), h('span', null, p.flight ? `${p.flight.f.A.cn} · ${T().CABINS[p.flight.cabin].name}` : '无可用航班'), h('span', null, p.hotel ? p.hotel.h.name : '无合适酒店'), h('em', null, K.money(p.total))))));
    }
    function quickBook(f, l, p) {
      const body = h('div', { class: 'air-sum' }, h('div', null, `${p.pax} 人（球员 + 教练组）`), p.flight ? h('div', null, `✈ ${p.flight.f.no} ${p.flight.f.A.cn} · ${p.flight.f.ac.name} · ${T().CABINS[p.flight.cabin].name} · ${K.money(p.flight.cost)}`) : null, p.hotel ? h('div', null, `🛏 ${p.hotel.h.name} · ${p.rooms} 间 × 2 晚 · ${K.money(p.hotel.cost * 2)}`) : null, h('div', { class: 'air-total' }, '合计 ' + K.money((p.flight ? p.flight.cost : 0) + (p.hotel ? p.hotel.cost * 2 : 0))),
        h('button', { class: 'air-cta', onclick: () => {
          const cost = (p.flight?.cost || 0) + 2 * (p.hotel?.cost || 0);
          if (w.clubs[w.userClub].money < cost) return ctx.toast('俱乐部资金不足', 'bad');
          const flight = T().bookFlight(w, p.flight.f, p.flight.cabin, p.pax, { fixture: f.key });
          if (!flight.ok) return ctx.toast(flight.why, 'bad');
          const stay = p.hotel && T().bookHotel(w, p.hotel.h, p.hotel.room, p.rooms, 2, f.week, { fixture: f.key });
          ctx.toast(stay && !stay.ok ? '机票已预订。酒店：' + stay.why : '全队行程已安排', stay && !stay.ok ? 'bad' : 'good');
          close(); ctx.refresh();
        } }, '确认预订'));
      const close = ctx.sheet(body, { title: '全队快捷预订', cls: 'air-sheet' });
    }
    function miniCard(f) { const lo = Math.min(...f.cabins.map(x => x.price)); return h('div', { class: 'air-mini', onclick: () => ctx.push(() => detail(f, S.pax)) }, acImg(f.type, 'air-mini-i'), h('div', { class: 'air-mini-b' }, h('div', { class: 'row between' }, tailLogo(f.airline, 24), h('em', null, K.money(lo))), h('b', null, `${T().hm(f.dep)} → ${T().hm(f.arr)}`), h('span', null, `${f.A.cn} · ${f.ac.name.replace(/^(Airbus|Boeing) /, '')}`))); }
    // ---------- 搜索结果 ----------
    function results(from, to, week, pax) {
      const L = T().flights(w, from, to, week, pax); let sort = ctx.sort || 'time';
      const arr = L.slice().sort((a, b) => sort === 'price' ? Math.min(...a.cabins.map(x => x.price)) - Math.min(...b.cabins.map(x => x.price)) : sort === 'rating' ? b.A.service - a.A.service : a.dep - b.dep);
      return [h('div', { class: 'air-bar os-fixed-t' }, K.navbar(`${T().iata(from)} → ${T().iata(to)}`, { back: () => ctx.pop(), cls: 'air-nav' }), h('div', { class: 'air-sub' }, `第 ${week} 周 · ${pax} 位乘客 · ${L.length} 个航班 · ${T().km(from, to)} km`), K.seg([['time', '出发时间'], ['price', '最低价格'], ['rating', '服务评分']], sort, k => { ctx.sort = k; ctx.refresh(); }, 'air-seg2')),
        h('div', { class: 'air air-results' }, arr.length ? arr.map(f => flightCard(f, pax)) : K.empty('没有符合条件的航班', '换一个日期试试'))];
    }
    function flightCard(f, pax) {
      const lo = Math.min(...f.cabins.map(x => x.perSeat ? x.price : x.price));
      return h('div', { class: 'air-fc', onclick: () => ctx.push(() => detail(f, pax)) },
        h('div', { class: 'air-fc-top' }, tailLogo(f.airline, 30), h('div', { class: 'grow' }, h('b', null, f.A.cn), h('div', { class: 'dim' }, `${f.no} · ${f.ac.name}`)), h('div', { class: 'air-ontime ' + (f.onTime >= 85 ? 'g' : f.onTime >= 70 ? 'y' : 'r') }, `准点 ${f.onTime}%`)),
        h('div', { class: 'air-fc-mid' }, h('div', null, h('div', { class: 'air-t' }, T().hm(f.dep)), h('div', { class: 'dim' }, f.fromCode)), h('div', { class: 'air-line' }, h('span', null, `${Math.floor(f.dur / 60)}h${String(f.dur % 60).padStart(2, '0')}m`), h('i'), h('span', null, f.stops ? '经停 1 次' : '直飞')), h('div', { style: { textAlign: 'right' } }, h('div', { class: 'air-t' }, T().hm(f.arr) + (f.arr >= 1440 ? '⁺¹' : '')), h('div', { class: 'dim' }, f.toCode))),
        h('div', { class: 'air-fc-bot' }, f.cabins.map(x => h('span', { class: 'air-cab-chip c-' + x.cabin }, x.name)), h('em', null, (f.cabins.some(x => !x.perSeat) ? '整机 ' : '') + K.money(lo) + (f.cabins.some(x => x.perSeat) ? ' 起' : ''))));
    }
    // ---------- 航班详情 ----------
    function detail(f, pax) {
      const st = ctx.dsel = ctx.dsel && ctx.dsel.id === f.id ? ctx.dsel : { id: f.id, cabin: f.cabins[0].cabin };
      const cb = f.cabins.find(x => x.cabin === st.cabin) || f.cabins[0]; const A = f.A;
      const rv = T().airReviews(f.airline, 6);
      const total = cb.perSeat ? cb.price * pax : cb.price;
      return [h('div', { class: 'air air-detail' },
        h('div', { class: 'air-dhero' }, acImg(f.type, 'hero'), h('button', { class: 'air-floatback', onclick: () => ctx.pop() }, '‹'), h('div', { class: 'air-dhero-t' }, h('b', null, f.ac.name), h('span', null, `${A.cn} · ${f.no}`))),
        h('div', { class: 'air-card' }, h('div', { class: 'air-fc-mid' }, h('div', null, h('div', { class: 'air-t' }, T().hm(f.dep)), h('div', { class: 'dim' }, `${f.from}`)), h('div', { class: 'air-line' }, h('span', null, `${Math.floor(f.dur / 60)} 小时 ${f.dur % 60} 分`), h('i'), h('span', null, `${f.km} km`)), h('div', { style: { textAlign: 'right' } }, h('div', { class: 'air-t' }, T().hm(f.arr)), h('div', { class: 'dim' }, `${f.to}`)))),
        h('div', { class: 'air-card air-al' }, tailLogo(f.airline, 44), h('div', { class: 'grow' }, h('b', null, A.name), h('div', { class: 'dim' }, A.motto)), h('div', { class: 'air-score' }, A.service.toFixed(1))),
        h('div', { class: 'air-metrics' }, [['服务', A.service], ['餐饮', A.food], ['座椅', A.seat]].map(([l, v]) => h('div', null, h('span', null, l), h('div', { class: 'air-meter' }, h('i', { style: { width: v / 5 * 100 + '%' } })), h('b', null, v.toFixed(1)))), h('div', null, h('span', null, '延误概率'), h('div', { class: 'air-meter warn' }, h('i', { style: { width: A.delay * 100 * 2 + '%' } })), h('b', null, Math.round(A.delay * 100) + '%'))),
        h('div', { class: 'air-bag' }, '🧳 行李政策：' + A.bag),
        h('div', { class: 'air-h' }, '选择舱位'), h('div', { class: 'air-cabtabs' }, f.cabins.map(x => h('button', { class: x.cabin === st.cabin ? 'on' : '', onclick: () => { st.cabin = x.cabin; ctx.refresh(); } }, h('b', null, x.name), h('span', null, x.perSeat ? `${K.money(x.price)} / 人` : `${K.money(x.price)} 整机`), h('em', null, x.perSeat ? `剩 ${x.seats} 座` : `${f.ac.seats} 座`)))),
        h('div', { class: 'air-cabview' }, cabImg(cb.cabin, NX.hashStr(f.type), 'air-cabimg'), h('div', { class: 'air-cabcap' }, `${f.ac.name} · ${cb.name} 客舱（示意实拍）`)),
        h('div', { class: 'air-h' }, '座位图'), seatMap(f, cb.cabin),
        h('div', { class: 'air-h' }, '机上餐饮'), h('div', { class: 'air-meal' }, K.img(NX.Pics ? NX.Pics.pick(['biz', 'first', 'suite', 'jet'].includes(cb.cabin) ? 'meal_biz' : 'meal_econ', NX.hashStr(f.airline)) : null, '机上餐食', 'air-mealimg'), h('div', null, h('b', null, A.food >= 4.5 ? '主厨定制餐单' : A.food >= 3.5 ? '标准热食' : A.food >= 2.5 ? '简餐' : '付费零食'), h('div', { class: 'dim' }, A.funny ? (f.airline === 'BR' ? '兄弟便利店同款泡面，热水另收 €2。' : '餐盘和飞机一样有年代感。') : '可提前预订低脂运动员餐、清真餐、素食'))),
        h('div', { class: 'air-h' }, `乘客评价 · ${A.cn}`), rv.map(r => h('div', { class: 'air-rv' }, h('div', { class: 'row between' }, h('b', null, r.user + (r.official ? ' ' : '')), K.stars(r.stars)), r.official ? h('div', { class: 'air-offi' }, '系统提示：该用户为航空公司官方账号') : null, h('div', null, r.text))),
        h('div', { style: { height: '80px' } })),
      h('div', { class: 'air-buy os-fixed-b' }, h('div', null, h('div', { class: 'dim' }, `${pax} 位乘客 · ${cb.name}`), h('b', null, K.money(total))), h('button', { class: 'air-cta', onclick: () => checkout(f, cb, pax) }, '预订'))];
    }
    function seatMap(f, cabin) {
      const lay = (f.ac.layout[cabin] || '3-3').split('-').map(Number); const rows = cabin === 'econ' ? 8 : cabin === 'prem' ? 4 : cabin === 'jet' ? Math.ceil(f.ac.seats / 2) : 3;
      const r = K.rnd(f.id + cabin); const cols = lay.reduce((a, b) => a + b, 0) + lay.length - 1; const L = 'ABCDEFGHJK';
      const grid = h('div', { class: 'air-seats c-' + cabin, style: { gridTemplateColumns: `24px repeat(${cols}, 1fr)` } });
      for (let i = 0; i < rows; i++) { grid.append(h('span', { class: 'air-rowno' }, (cabin === 'econ' ? 20 : 2) + i)); let ci = 0; lay.forEach((n, gi) => { for (let k = 0; k < n; k++) grid.append(h('span', { class: 'air-seat ' + (r() < 0.45 ? 'taken' : 'free'), title: `${(cabin === 'econ' ? 20 : 2) + i}${L[ci++]}` })); if (gi < lay.length - 1) grid.append(h('span', { class: 'air-aisle' })); }); }
      return h('div', { class: 'air-seatwrap' }, h('div', { class: 'air-legend' }, h('span', null, h('i', { class: 'free' }), '可选'), h('span', null, h('i', { class: 'taken' }), '已售'), h('span', null, '布局 ' + f.ac.layout[cabin])), grid);
    }
    function checkout(f, cb, pax0) {
      let pax = pax0; let fx = ''; const away = NX.Life.upcomingAway(w).filter(x => w.clubs[x.home].city === f.to);
      const sum = h('div'); const draw = () => { sum.innerHTML = ''; const total = cb.perSeat ? cb.price * pax : cb.price; sum.append(h('div', { class: 'air-sum' }, h('div', null, `${f.no} · ${f.from} → ${f.to} · 第 ${f.week} 周 ${T().hm(f.dep)}`), h('div', null, `${cb.name} · ${f.ac.name}`), h('div', { class: 'air-stepper big' }, h('button', { onclick: () => { pax = Math.max(1, pax - 1); draw(); } }, '−'), h('b', null, `${pax} 位乘客`), h('button', { onclick: () => { pax = Math.min(40, pax + 1); draw(); } }, '+'), h('button', { class: 'air-chip', onclick: () => { pax = Math.min(30, c.squad.length + 6); draw(); } }, '全队')),
        away.length ? h('div', null, h('label', { class: 'dim' }, '关联客场比赛（影响赛前体能与士气）'), h('select', { class: 'air-sel', onchange: e => { fx = e.target.value; } }, [h('option', { value: '' }, '不关联（个人出行）')].concat(away.map(x => h('option', { value: x.key }, `第 ${x.week} 周 @ ${w.clubs[x.home].name}`))))) : null,
        h('div', { class: 'air-total' }, '合计 ' + K.money(total)), h('div', { class: 'dim' }, `支付账户：${c.name} 俱乐部账户（余额 ${K.money(c.money)}）`),
        h('button', { class: 'air-cta', onclick: () => { const r = T().bookFlight(w, f, cb.cabin, pax, { fixture: fx || null }); if (!r.ok) return ctx.toast(r.why, 'bad'); close(); ctx.toast(`出票成功：${r.trip.flightNo}`, 'good'); S.tab = 'trips'; ctx.render(root); } }, '确认并支付'))); };
      draw(); const close = ctx.sheet(sum, { title: '确认订单', cls: 'air-sheet' });
    }
    // ---------- 舱位 / 机型展示 ----------
    function cabinShowcase(cb) { const types = Object.entries(T().AIRCRAFT).filter(([, a]) => a.cabins.includes(cb)); return [h('div', { class: 'air' }, h('div', { class: 'air-dhero' }, cabImg(cb, 0, 'hero'), h('button', { class: 'air-floatback', onclick: () => ctx.pop() }, '‹'), h('div', { class: 'air-dhero-t' }, h('b', null, T().CABINS[cb].name), h('span', null, `提供该舱位的机型：${types.length} 种`))), h('div', { class: 'air-sec' }, h('div', { class: 'hscroll' }, [1, 2, 3].map(k => cabImg(cb, k, 'air-cabthumb')))), h('div', { class: 'air-sec' }, types.map(([t, a]) => h('div', { class: 'air-acrow', onclick: () => ctx.push(() => aircraft(t)) }, acImg(t, 'air-acrow-i'), h('div', null, h('b', null, a.name), h('div', { class: 'dim' }, `布局 ${a.layout[cb]} · 航程 ${a.range} km`))))))]; }
    function aircraft(t) {
      const a = T().AIRCRAFT[t]; const ops = Object.entries(T().AIRLINES).filter(([, A]) => A.fleet.includes(t));
      return [h('div', { class: 'air' }, h('div', { class: 'air-dhero' }, acImg(t, 'hero'), h('button', { class: 'air-floatback', onclick: () => ctx.pop() }, '‹'), h('div', { class: 'air-dhero-t' }, h('b', null, a.name), h('span', null, `${a.maker} · ${{ narrow: '单通道窄体机', wide: '双通道宽体机', jumbo: '大型宽体机', regional: '支线飞机', bizjet: '公务机' }[a.kind]}`))),
        h('div', { class: 'air-specs' }, [['典型座位', a.seats], ['航程', a.range + ' km'], ['客舱', a.cabins.map(x => T().CABINS[x].name).join(' / ')]].map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v)))),
        h('div', { class: 'air-h' }, '客舱'), a.cabins.map(cb => h('div', { class: 'air-cabrow' }, cabImg(cb, NX.hashStr(t), 'air-cabrow-i'), h('div', null, h('b', null, T().CABINS[cb].name), h('div', { class: 'dim' }, `布局 ${a.layout[cb]}`)))),
        h('div', { class: 'air-h' }, '执飞航空公司'), ops.length ? ops.map(([code, A]) => h('div', { class: 'air-acrow' }, tailLogo(code, 36), h('div', null, h('b', null, A.cn), h('div', { class: 'dim' }, A.motto)))) : K.empty('暂无'),
        h('div', { class: 'air-credit' }, '飞机照片来自 Wikimedia Commons 自由许可图片（作者与许可证见“系统 › 图片资源”）。航空公司均为游戏原创。'))];
    }
    // ---------- 行程 ----------
    function trips() {
      const L = Object.values(T().trips(w)).sort((a, b) => (a.status === 'booked' ? 0 : 1) - (b.status === 'booked' ? 0 : 1) || b.week - a.week);
      return h('div', { class: 'air' }, K.navbar('我的行程', { cls: 'air-nav' }), L.length ? L.map(t => { const A = T().AIRLINES[t.airline]; return h('div', { class: 'air-pass ' + t.status }, h('div', { class: 'air-pass-h', style: { background: A.color } }, h('b', null, A.cn), h('span', null, t.flightNo)), h('div', { class: 'air-pass-b' }, h('div', null, h('div', { class: 'air-t' }, T().iata(t.from)), h('div', { class: 'dim' }, t.from)), h('div', { class: 'air-line' }, h('span', null, t.dep), h('i'), h('span', null, t.arr)), h('div', { style: { textAlign: 'right' } }, h('div', { class: 'air-t' }, T().iata(t.to)), h('div', { class: 'dim' }, t.to))), h('div', { class: 'air-pass-f' }, h('span', null, `第 ${t.week} 周 · ${t.cabinName} × ${t.pax}`), h('span', null, { booked: '已出票', flown: '已完成', cancelled: '已取消' }[t.status] + (t.delayed ? ' · 曾延误' : '')), t.status === 'booked' ? h('button', { class: 'air-link', onclick: () => { const r = T().cancelTrip(w, t.id); ctx.toast(r.ok ? `已退票，退款 ${K.money(r.refund)}` : r.why, r.ok ? 'good' : 'bad'); ctx.refresh(); } }, '退票') : null)); }) : K.empty('还没有行程', '在“预订”页搜索航班，或为客场比赛一键安排'));
    }
    function fleet() { return h('div', { class: 'air' }, K.navbar('机队与航空公司', { cls: 'air-nav' }), Object.entries(T().AIRLINES).map(([code, A]) => h('div', { class: 'air-alcard' }, h('div', { class: 'row' }, tailLogo(code, 42), h('div', { class: 'grow' }, h('b', null, A.name), h('div', { class: 'dim' }, A.cn + (A.funny ? ' · 原创搞笑航司' : ''))), K.stars(A.service)), h('div', { class: 'dim' }, A.motto), h('div', { class: 'hscroll' }, A.fleet.map(t => h('div', { class: 'air-fleet', onclick: () => ctx.push(() => aircraft(t)) }, acImg(t, 'air-fleet-i'), h('span', null, T().AIRCRAFT[t].name.replace(/^(Airbus|Boeing|Bombardier|Embraer|Gulfstream|Cessna|Pilatus) /, '')))))))); }
    function me() { const L = Object.values(T().trips(w)); const kmT = L.filter(t => t.status !== 'cancelled').reduce((a, t) => a + t.km * (t.pax > 1 ? 1 : 1), 0); return h('div', { class: 'air' }, K.navbar('常旅客', { cls: 'air-nav' }), h('div', { class: 'air-ff' }, h('div', { class: 'dim' }, 'NEXUS SKYMILES'), h('div', { class: 'air-ffno' }, c.name), h('div', { class: 'air-ffkm' }, kmT.toLocaleString() + ' km'), h('div', null, kmT > 50000 ? '白金会员' : kmT > 15000 ? '金卡会员' : '银卡会员')), h('div', { class: 'air-sec dim' }, `已完成 ${L.filter(t => t.status === 'flown').length} 次航程，取消 ${L.filter(t => t.status === 'cancelled').length} 次。`)); }
    ctx.render(root);
  }
  NX.OS.register('air', { name: 'NEXUS AIR', icon: NX.OSIcons.air, open, badge: w => Object.values(w.trips || {}).filter(t => t.status === 'booked' && t.week <= w.week + 1).length });
})(globalThis.NX = globalThis.NX || {});
