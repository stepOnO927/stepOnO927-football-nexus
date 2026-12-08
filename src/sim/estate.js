// NEXUS ESTATE：球场与房地产交易（游戏内虚构资产；球场照片为示意实拍）。
// 资产与财政（银行流水）、所有权、主场（容量 / 比赛日收入）和日程（考察安排写入日历）联动。
// 玩家可以出售自己的主场，然后租用其他球场比赛。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const H = s => NX.hashStr(String(s));
  const R = seed => { let x = H(seed) || 9; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; };
  const TYPES = {
    stadium: { cn: '球场', photo: 'es_stadium_small', inner: 'es_dressing', area: [18000, 60000], price: [12e6, 160e6], yield: 0, eff: 'home' },
    training: { cn: '训练基地', photo: 'es_training', inner: 'sp_bench', area: [40000, 160000], price: [4e6, 45e6], eff: 'train' },
    academy: { cn: '青训学院', photo: 'es_academy', inner: 'news_training', area: [15000, 60000], price: [3e6, 28e6], eff: 'youth' },
    office: { cn: '办公楼', photo: 'es_office', inner: 'sp_laptop', area: [2000, 18000], price: [2e6, 30e6], yield: 0.004 },
    hotel: { cn: '酒店', photo: 'ht_biz', inner: 'ht_lobby', area: [4000, 30000], price: [6e6, 60e6], yield: 0.0055 },
    land: { cn: '土地', photo: 'es_land', inner: 'es_land', area: [20000, 200000], price: [1e6, 20e6], yield: 0 },
    shop: { cn: '商铺', photo: 'es_shop', inner: 'es_shop', area: [120, 900], price: [3e5, 4e6], yield: 0.006 },
    parking: { cn: '停车场', photo: 'es_parking', inner: 'es_parking', area: [3000, 20000], price: [8e5, 9e6], yield: 0.005 },
    restaurant: { cn: '餐厅', photo: 'es_restaurant', inner: 'es_restaurant', area: [200, 1500], price: [4e5, 5e6], yield: 0.0065 },
    complex: { cn: '体育综合体', photo: 'es_complex', inner: 'ht_gym', area: [30000, 120000], price: [20e6, 140e6], yield: 0.003, eff: 'train' },
  };
  const NAMES = { stadium: ['市立体育场', '河畔球场', '老工厂球场', '北岸竞技场', '新城体育中心'], training: ['松林训练中心', '湖畔训练基地', '山谷训练营'], academy: ['未来之星学院', '城市青训中心'], office: ['金融区大厦', '港口写字楼', '创新园 A 座'], hotel: ['中央酒店', '火车站酒店'], land: ['北郊地块', '旧机场地块', '河滩地块'], shop: ['步行街商铺', '球场旁商铺'], parking: ['球场停车楼', '地铁口停车场'], restaurant: ['老城区餐厅', '球迷酒吧'], complex: ['奥林匹克中心', '湾区体育公园'] };
  function st(w) { const E = w.estate = w.estate || {}; E.owned = E.owned || []; E.favs = E.favs || []; E.leases = E.leases || []; E.visits = E.visits || []; E.offers = E.offers || []; E.sold = E.sold || []; E.seq = E.seq || 0; return E; }
  // 用户主场作为一项已拥有资产（第一次打开时生成）
  function ensureHome(w) {
    const E = st(w); const c = w.clubs[w.userClub]; if (!c || E.homeInit) return; E.homeInit = true;
    E.owned.push({ id: 'home', type: 'stadium', name: c.stadium || `${c.name} 主场`, city: c.city, cap: c.capacity || 20000, area: 30000 + (c.capacity || 20000), q: 50 + (c.facilities ? c.facilities.stadium * 9 : 20), price: Math.round(((c.capacity || 20000) * 2200 + (c.facilities ? c.facilities.stadium : 2) * 6e6) / 1e5) * 1e5, maint: Math.round((c.capacity || 20000) * 1.4), home: true, since: w.year, hist: [`${c.name} 的主场`], attrs: stadiumAttrs(R('h' + c.id), 50 + (c.facilities ? c.facilities.stadium * 9 : 20)) });
  }
  function stadiumAttrs(r, q) { const v = d => clamp(Math.round(q + (r() - 0.5) * d), 20, 99); return { turf: v(30), stands: v(24), dressing: v(30), lights: v(26), medical: v(34), transport: v(40) }; }
  function listings(w) {
    ensureHome(w); const E = st(w); const out = []; const cities = [...new Set(Object.values(w.clubs).map(c => c.city).filter(Boolean))].slice(0, 40);
    const per = w.year * 100 + Math.floor(w.week / 8); // 每 8 周刷新一批挂牌
    for (const city of cities) { const r = R('es' + city + per); const n = 2 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) { const type = Object.keys(TYPES)[Math.floor(r() * Object.keys(TYPES).length)]; const T = TYPES[type]; const id = `L${per}-${H(city + i) % 99999}`; if (E.owned.find(o => o.id === id) || E.sold.includes(id)) continue;
        const q = Math.round(35 + r() * 60); const price = Math.round((T.price[0] + (T.price[1] - T.price[0]) * (0.3 * r() + 0.7 * q / 100)) / 1e4) * 1e4; const area = Math.round(T.area[0] + r() * (T.area[1] - T.area[0]));
        const owner = r() < 0.4 ? { kind: 'club', name: (Object.values(w.clubs).filter(c => c.city === city && c.id !== w.userClub)[0] || {}).name || `${city} 体育集团` } : { kind: 'co', name: pick(r, ['城市地产集团', '港湾投资', '老杰克家族信托', '兄弟便利店地产部', 'NEXUS 资本', `${city} 市政府`]) };
        const L = { economyVersion:2,id, type, name: `${city} ${pick(r, NAMES[type])}`, city, area, q, price, lease: Math.round(price * (0.0011 + r() * 0.0007) / 100) * 100, maint: Math.round(price * (0.0006 + r() * 0.0006) / 100) * 100, owner, status: r() < 0.25 ? '当前已出租' : '空置', built: 1950 + Math.floor(r() * 74), hist: [] };
        if (type === 'stadium') { L.cap = Math.round((6000 + q * 520 + r() * 12000) / 100) * 100; L.attrs = stadiumAttrs(r, q); L.hist = [`${L.built} 年建成`, r() < 0.5 ? '曾举办地区杯赛决赛' : '曾是一家破产俱乐部的主场']; }
        else L.hist = [`${L.built} 年建成`, pick(r, ['近期完成翻新', '需要小规模维修', '原业主因经营困难出售'])];
        out.push(L);
      }
    }
    return out;
  }
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
  function findListing(w, id) { return listings(w).find(x => x.id === id) || st(w).owned.find(x => x.id === id); }
  function buy(w, L, price) {
    const E = st(w), c = w.clubs[w.userClub]; if(!L||E.sold.includes(L.id)||E.owned.some(o=>o.id===L.id))return {ok:false,why:'资产已成交'}; price = price || L.price; if (!Number.isFinite(price)||price<L.price*.8||c.money < price) return { ok: false, why: '俱乐部资金不足' };
    c.money -= price; NX.Club.book(c, 'expense', 'property', price, `购买 ${L.name}（${TYPES[L.type].cn}）`);
    E.owned.push(Object.assign({}, L, { since: w.year, paid: price, leasedOut: false })); E.sold.push(L.id);
    if (NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'estate', title: `完成购买：${L.name}`, body: `成交价 ${NX.U.money(price)}` });
    return { ok: true };
  }
  function offer(w, L, amount) { const E = st(w); const r = R('of' + L.id + amount)(); const min = L.price * (L.owner.kind === 'club' ? 0.95 : 0.86 + (H(L.id) % 8) / 100); const ok = amount >= min; E.offers.unshift({ id: L.id, name: L.name, amount, y: w.year, wk: w.week, result: ok ? 'accepted' : amount >= min * 0.9 ? 'counter' : 'rejected', counter: ok ? null : Math.round(min / 1e4) * 1e4 }); return E.offers[0]; }
  function visit(w, L) { const E = st(w); const wk = w.week + 1; E.visits.push({ id: L.id, name: L.name, week: wk }); (w.calendarEvents = w.calendarEvents || []).push({ id: 'visit' + L.id, week: wk, title: `考察资产：${L.name}`, kind: 'meeting' }); return { week: wk }; }
  function sell(w, id) {
    const E = st(w), c = w.clubs[w.userClub]; const i = E.owned.findIndex(o => o.id === id); if (i < 0) return { ok: false };
    const o = E.owned[i]; const v = Math.round(Math.min(o.price,o.paid??o.price) * 0.85 / 1e4) * 1e4; E.owned.splice(i, 1); c.money += v; NX.Club.book(c, 'income', 'property', v, `出售 ${o.name}`);
    if (o.home) { E.homeSold = true; if (!E.leases.find(l => l.home)) { c.stadium = `${c.city} 市立运动场（临时）`; c.capacity = 8000; } }
    return { ok: true, v };
  }
  function lease(w, L, asHome) {
    const E = st(w), c = w.clubs[w.userClub]; if (!L||(asHome&&L.type!=='stadium')||!Number.isFinite(L.lease)||L.lease<=0||E.leases.find(l => l.id === L.id)) return { ok: false, why: '已经在租用' };
    E.leases.push({ id: L.id, name: L.name, type: L.type, city: L.city, rent: L.lease, cap: L.cap, home: !!asHome, since: w.year * 60 + w.week });
    if (asHome && L.type === 'stadium') { for (const l of E.leases) if (l.id !== L.id) l.home = false; c.stadium = L.name; c.capacity = L.cap; }
    return { ok: true };
  }
  function endLease(w, id) { const E = st(w), c = w.clubs[w.userClub]; const i = E.leases.findIndex(l => l.id === id); if (i < 0) return { ok: false }; const l = E.leases[i]; E.leases.splice(i, 1); if (l.home) { const own = E.owned.find(o => o.home); if (own) { c.stadium = own.name; c.capacity = own.cap; } else { c.stadium = `${c.city} 市立运动场（临时）`; c.capacity = 8000; } } return { ok: true }; }
  function setLeaseOut(w, id, on) { const o = st(w).owned.find(x => x.id === id); if (!o || o.home) return { ok: false, why: '主场不能出租' }; o.leasedOut = on; return { ok: true }; }
  function weekly(w) {
    const E = w.estate; if (!E) return; const c = w.clubs[w.userClub]; if (!c) return;
    let maint = 0, rent = 0, inc = 0;
    for (const o of E.owned) { maint += o.maint || 0; const T = TYPES[o.type]; if (o.leasedOut) inc += o.lease?Math.round(o.lease*(o.economyVersion===2?1:.45)):Math.round(o.price*.0014);else if(T?.yield)inc+=Math.round(o.price*T.yield/8); }
    for (const l of E.leases) rent += l.rent;
    if (maint) { c.money -= maint; NX.Club.book(c, 'expense', 'property', maint, '资产维护费用'); }
    if (rent) { c.money -= rent; NX.Club.book(c, 'expense', 'property', rent, `租金：${E.leases.map(l => l.name).join('、').slice(0, 60)}`); }
    if (inc) { c.money += inc; NX.Club.book(c, 'income', 'property', inc, '资产经营 / 出租收入'); }
    // 资产效果：额外训练基地 / 青训学院 / 综合体
    const tr = E.owned.filter(o => !o.leasedOut && (o.type === 'training' || o.type === 'complex')).length, ya = E.owned.filter(o => !o.leasedOut && o.type === 'academy').length;
    c.estateBoost = { train: Math.min(2, tr) * 0.03, youth: Math.min(2, ya) };
  }
  NX.Estate = { TYPES, st, listings, findListing, buy, offer, visit, sell, lease, endLease, setLeaseOut, weekly, ensureHome };
})(globalThis.NX = globalThis.NX || {});
