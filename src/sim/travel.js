// NEXUS AIR / NEXUS STAY 的数据与规则（游戏内虚构服务，不连接任何真实订票或支付系统）。
// 飞机型号为真实型号（座位布局为游戏设定）；航空公司、酒店均为原创品牌。
// 预订会真实影响：俱乐部支出（银行流水）、客场比赛前球员体能与士气（通过 NX.Life.apply）。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const H = s => NX.hashStr(String(s));
  const R = seed => { let x = H(seed) || 7; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; };
  // ---------- 客舱 ----------
  const CABINS = {
    econ: { name: '经济舱', short: 'Y', fit: [-3, -4, -6], morale: 0, k: 1 },
    prem: { name: '高级经济舱', short: 'W', fit: [-2, -3, -4], morale: 0, k: 1.7 },
    biz: { name: '商务舱', short: 'J', fit: [-1, -1, -2], morale: 1, k: 3.6 },
    first: { name: '头等舱', short: 'F', fit: [0, 0, -1], morale: 2, k: 6.5 },
    suite: { name: '豪华套房', short: 'R', fit: [0, 0, 0], morale: 3, k: 11 },
    jet: { name: '私人包机', short: 'P', fit: [0, 0, 0], morale: 3, k: 0 },
  };
  // ---------- 真实飞机型号（客舱配置为游戏设定；外观与客舱照片见 assets/img/air、assets/img/cabin） ----------
  const AIRCRAFT = {
    a319: { name: 'Airbus A319', maker: 'Airbus', kind: 'narrow', seats: 140, range: 6900, cabins: ['econ', 'biz'], layout: { econ: '3-3', biz: '2-2' } },
    a320: { name: 'Airbus A320', maker: 'Airbus', kind: 'narrow', seats: 174, range: 6100, cabins: ['econ', 'biz'], layout: { econ: '3-3', biz: '2-2' } },
    a321: { name: 'Airbus A321', maker: 'Airbus', kind: 'narrow', seats: 196, range: 7400, cabins: ['econ', 'prem', 'biz'], layout: { econ: '3-3', prem: '3-3', biz: '2-2' } },
    a330: { name: 'Airbus A330-300', maker: 'Airbus', kind: 'wide', seats: 290, range: 11700, cabins: ['econ', 'prem', 'biz'], layout: { econ: '2-4-2', prem: '2-3-2', biz: '1-2-1' } },
    a340: { name: 'Airbus A340-600', maker: 'Airbus', kind: 'wide', seats: 300, range: 14400, cabins: ['econ', 'biz', 'first'], layout: { econ: '2-4-2', biz: '2-2-2', first: '1-2-1' } },
    a350: { name: 'Airbus A350-900', maker: 'Airbus', kind: 'wide', seats: 300, range: 15000, cabins: ['econ', 'prem', 'biz'], layout: { econ: '3-3-3', prem: '2-4-2', biz: '1-2-1' } },
    a380: { name: 'Airbus A380-800', maker: 'Airbus', kind: 'jumbo', seats: 490, range: 15000, cabins: ['econ', 'prem', 'biz', 'first', 'suite'], layout: { econ: '3-4-3', prem: '2-4-2', biz: '1-2-1', first: '1-2-1', suite: '1-1' } },
    b737: { name: 'Boeing 737-800', maker: 'Boeing', kind: 'narrow', seats: 168, range: 5400, cabins: ['econ', 'biz'], layout: { econ: '3-3', biz: '2-2' } },
    b747: { name: 'Boeing 747-400', maker: 'Boeing', kind: 'jumbo', seats: 400, range: 13400, cabins: ['econ', 'biz', 'first'], layout: { econ: '3-4-3', biz: '2-3-2', first: '1-2-1' } },
    b757: { name: 'Boeing 757-200', maker: 'Boeing', kind: 'narrow', seats: 190, range: 7200, cabins: ['econ', 'biz'], layout: { econ: '3-3', biz: '2-2' } },
    b767: { name: 'Boeing 767-300ER', maker: 'Boeing', kind: 'wide', seats: 230, range: 11000, cabins: ['econ', 'prem', 'biz'], layout: { econ: '2-3-2', prem: '2-2-2', biz: '1-2-1' } },
    b777: { name: 'Boeing 777-300ER', maker: 'Boeing', kind: 'wide', seats: 350, range: 13600, cabins: ['econ', 'prem', 'biz', 'first'], layout: { econ: '3-4-3', prem: '2-4-2', biz: '1-2-1', first: '1-1-1' } },
    b787: { name: 'Boeing 787-9', maker: 'Boeing', kind: 'wide', seats: 290, range: 14000, cabins: ['econ', 'prem', 'biz'], layout: { econ: '3-3-3', prem: '2-3-2', biz: '1-2-1' } },
    crj9: { name: 'Bombardier CRJ900', maker: 'Bombardier', kind: 'regional', seats: 76, range: 2900, cabins: ['econ', 'biz'], layout: { econ: '2-2', biz: '1-2' } },
    e190: { name: 'Embraer E190', maker: 'Embraer', kind: 'regional', seats: 100, range: 4500, cabins: ['econ', 'biz'], layout: { econ: '2-2', biz: '1-2' } },
    atr72: { name: 'ATR 72-600', maker: 'ATR', kind: 'regional', seats: 70, range: 1500, cabins: ['econ'], layout: { econ: '2-2' } },
    g650: { name: 'Gulfstream G650', maker: 'Gulfstream', kind: 'bizjet', seats: 16, range: 12900, cabins: ['jet'], layout: { jet: '1-1' } },
    gl6000: { name: 'Bombardier Global 6000', maker: 'Bombardier', kind: 'bizjet', seats: 14, range: 11100, cabins: ['jet'], layout: { jet: '1-1' } },
    c700: { name: 'Cessna Citation Latitude', maker: 'Cessna', kind: 'bizjet', seats: 9, range: 5000, cabins: ['jet'], layout: { jet: '1-1' } },
    pc24: { name: 'Pilatus PC-24', maker: 'Pilatus', kind: 'bizjet', seats: 8, range: 3600, cabins: ['jet'], layout: { jet: '1-1' } },
  };
  // ---------- 原创航空公司 ----------
  const AIRLINES = {
    NX: { name: 'NEXUS Airways', cn: 'NEXUS 航空', color: '#0a5bd8', color2: '#e6f0ff', mark: 'nx', fleet: ['a350', 'b787', 'b777', 'a321', 'a320'], service: 4.6, delay: 0.08, food: 4.4, seat: 4.5, bag: '经济舱 1×23kg，商务舱 2×32kg', price: 1.15, motto: '准点、安静、为运动员设计的客舱' },
    AP: { name: 'Aurora Pacific', cn: '极光太平洋航空', color: '#5b2a86', color2: '#f3e9ff', mark: 'ap', fleet: ['a380', 'a350', 'b787'], service: 4.8, delay: 0.1, food: 4.8, seat: 4.7, bag: '经济舱 2×23kg，头等舱 3×32kg', price: 1.45, motto: '天空中的五星酒店' },
    AT: { name: 'Atlas Global', cn: '阿特拉斯环球航空', color: '#0f766e', color2: '#e0f7f4', mark: 'at', fleet: ['a330', 'a340', 'b767', 'b757', 'b737'], service: 3.9, delay: 0.16, food: 3.6, seat: 3.7, bag: '经济舱 1×23kg', price: 0.95, motto: '去任何一座有球场的城市' },
    S7: { name: '747 Airlines', cn: '747 航空', color: '#c2410c', color2: '#fff1e6', mark: 's7', fleet: ['b747'], service: 2.6, delay: 0.38, food: 2.1, seat: 2.9, bag: '经济舱 1×20kg（另收“重量焦虑费”）', price: 0.62, motto: '我们只有 747，因为我们的名字就是 747', funny: true },
    BR: { name: 'Brother Air', cn: '兄弟航空', color: '#d97706', color2: '#fff7e0', mark: 'br', fleet: ['a319', 'a320', 'atr72'], service: 2.2, delay: 0.31, food: 1.6, seat: 2.4, bag: '只含 1 个小背包；行李按公斤收费', price: 0.48, motto: '兄弟便利店旗下航空：便宜，就是一切', funny: true },
    EL: { name: 'EuroLink Regional', cn: '欧链支线航空', color: '#2563eb', color2: '#e8f0ff', mark: 'el', fleet: ['crj9', 'e190', 'atr72'], service: 3.7, delay: 0.14, food: 3.0, seat: 3.3, bag: '经济舱 1×23kg', price: 0.9, motto: '短途城市之间的快捷航线' },
    SR: { name: 'Sky Royale Charter', cn: '皇家天空包机', color: '#111827', color2: '#f5f0e1', mark: 'sr', fleet: ['g650', 'gl6000', 'c700', 'pc24', 'a321', 'b737'], service: 4.9, delay: 0.03, food: 4.7, seat: 4.9, bag: '不限', price: 1, motto: '整架飞机只属于你的球队', charter: true },
  };
  // ---------- 城市与距离 ----------
  function cities(w) { const s = new Map(); for (const c of Object.values(w.clubs)) if (c.city && !s.has(c.city)) s.set(c.city, { city: c.city, country: c.country || '', code: iata(c.city) }); return [...s.values()].sort((a, b) => a.city.localeCompare(b.city)); }
  function iata(city) { const t = String(city).replace(/[^A-Za-z]/g, '').toUpperCase(); return (t.slice(0, 1) + (t.slice(2, 3) || 'X') + (t.slice(-1) || 'X')).padEnd(3, 'X'); }
  function km(a, b) { if (a === b) return 0; const k = [a, b].sort().join('|'); const r = R(k); const tier = H(k) % 3; return Math.round(tier === 0 ? 180 + r() * 420 : tier === 1 ? 650 + r() * 1300 : 2100 + r() * 8500); }
  const band = d => d < 650 ? 0 : d < 2000 ? 1 : 2;
  // ---------- 航班 ----------
  function flights(w, from, to, week, pax = 1) {
    if (!from || !to || from === to) return [];
    const d = km(from, to), out = [];
    for (const [code, A] of Object.entries(AIRLINES)) {
      const r = R(`${code}|${from}|${to}|${week}`);
      const usable = A.fleet.filter(t => AIRCRAFT[t].range >= d * 1.15 && (A.charter ? true : (d < 1800 ? AIRCRAFT[t].kind !== 'jumbo' || code === 'S7' : AIRCRAFT[t].kind !== 'regional')));
      if (!usable.length) continue;
      if (!A.charter && r() < (code === 'EL' && d > 2000 ? 1 : 0.18)) continue; // 这条航线本周没有该公司的航班
      const n = A.charter ? 1 : 1 + Math.floor(r() * (d < 2000 ? 3 : 2));
      for (let i = 0; i < n; i++) {
        const t = A.charter ? usable[Math.floor(r() * usable.length)] : usable[Math.floor(r() * usable.length)];
        const ac = AIRCRAFT[t]; const dep = 6 * 60 + Math.floor(r() * 16 * 60 / 5) * 5; const dur = Math.round(35 + d / 13.5);
        const base = (60 + d * 0.11) * A.price;
        const cabins = ac.cabins.map(cb => { const C = CABINS[cb]; const seats = cb === 'jet' ? ac.seats : Math.max(0, Math.round((cb === 'econ' ? 0.7 : cb === 'prem' ? 0.12 : cb === 'biz' ? 0.13 : 0.04) * ac.seats * (0.15 + r() * 0.85))); const price = cb === 'jet' ? Math.round((9000 + d * 14) * (ac.seats > 12 ? 1.6 : 1) * (0.9 + r() * 0.3) / 100) * 100 : Math.round(base * C.k * (0.85 + r() * 0.5)); return { cabin: cb, name: C.name, price, seats, perSeat: cb !== 'jet' }; }).filter(x => x.seats > 0 || x.cabin === 'jet');
        const no = code + String(100 + (H(from + to + i + code) % 900));
        out.push({ id: `${no}-${week}-${from}-${to}`, no, airline: code, A, type: t, ac, from, to, fromCode: iata(from), toCode: iata(to), week, day: 1 + (H(no + week) % 3), dep, arr: dep + dur, dur, km: d, cabins, stops: d > 7000 && r() < 0.35 ? 1 : 0, onTime: Math.round((1 - A.delay) * 100) });
      }
    }
    return out.sort((a, b) => a.dep - b.dep);
  }
  const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  // 航班评论（按航空公司生成，固定 + 模板）
  const AIR_REVIEWS = {
    S7: [['LeoMessy', 1, '飞机比我们队的平均年龄还大。'], ['747Official', 5, '感谢您选择 747 航空！我们只用 747！'], ['DefinitelyNotARef', 2, '延误了四个小时，机长说是“战术调整”。']],
    BR: [['Trump1234', 1, '非常糟糕的航班，可能是史上最糟糕的航班。'], ['BrotherAirOfficial', 5, '本人觉得非常舒适。'], ['省钱队长', 4, '便宜到我以为是公交车票。']],
    AP: [['GOAT404', 5, '头等舱的床比我家的还大。'], ['Mrobama', 5, '机上的酒吧让整支球队都忘了输球。']],
    NX: [['FootballEnjoyer88', 5, '准点得像德国门将。'], ['队医老张', 4, '客舱湿度控制得很好，球员下飞机腿不肿。']],
    AT: [['边路快马', 3, '中规中矩，餐食一般。']], EL: [['周日联赛之王', 4, '短途很方便，就是座位窄。']],
    SR: [['豪门主席', 5, '整架飞机只有我们球队，球员在机舱里开了战术会。']],
  };
  function airReviews(code, n = 6) { const r = R('rv' + code), A = AIRLINES[code]; const out = (AIR_REVIEWS[code] || []).map(([u, s, t]) => ({ user: u, stars: s, text: t, official: /Official/.test(u) })); const pos = ['座椅舒服，睡了一路。', '空乘很专业。', '餐食比预期好。', '准时起飞，准时到达。'], neg = ['行李晚到了一天。', '座位前后距离太小。', '机上 Wi-Fi 时有时无。', '餐食冷了。']; while (out.length < n) { const s = clamp(Math.round(A.service + (r() - 0.5) * 2.4), 1, 5); out.push({ user: ['旅行的门将', '客场专家', 'Ultra_Fan', '球探小李', '空中后卫', '常旅客Max'][Math.floor(r() * 6)], stars: s, text: (s >= 4 ? pos : neg)[Math.floor(r() * 4)] }); } return out; }
  // ---------- 预订 ----------
  function trips(w) { return (w.trips = w.trips || {}); }
  function bookFlight(w, f, cabin, pax, opts = {}) {
    if(opts.fixture&&(w.season.played[opts.fixture]||w.travel?.[opts.fixture]?.applied))return {ok:false,why:'球队已经出发或比赛已完成'};
    if(!f||!Number.isInteger(pax)||pax<1||pax>60||opts.fixture&&Object.values(trips(w)).some(t=>t.fixture===opts.fixture&&t.status==='booked'))return {ok:false,why:'无效或重复预订'}; const c = w.clubs[w.userClub]; const cb = f.cabins.find(x => x.cabin === cabin); if (!cb) return { ok: false, why: '该航班没有这个舱位' };
    if (cb.perSeat && cb.seats < pax) return { ok: false, why: `该舱位只剩 ${cb.seats} 个座位` };
    if (cabin === 'jet' && pax > f.ac.seats) return { ok: false, why: `这架 ${f.ac.name} 最多坐 ${f.ac.seats} 人，请选择大型包机（A321 / 737）` };
    const cost = cb.perSeat ? cb.price * pax : cb.price;
    if (c.money < cost) return { ok: false, why: '俱乐部资金不足' };
    c.money -= cost; NX.Club.book(c, 'expense', 'travel', cost, `${f.no} ${f.from}→${f.to} · ${cb.name} × ${pax}`);
    const id = 'TR' + (w.tripSeq = (w.tripSeq || 0) + 1);
    const t = trips(w)[id] = { id, flightNo: f.no, airline: f.airline, type: f.type, from: f.from, to: f.to, fromCity: f.from, toCity: f.to, year:w.year,week: f.week, day: f.day, dep: hm(f.dep), arr: hm(f.arr), cabin, cabinName: cb.name, pax, cost, status: 'booked', fixture: opts.fixture || null, km: f.km };
    if (opts.fixture) link(w, opts.fixture);
    if (NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'air', title: `已出票：${f.no} ${f.from} → ${f.to}`, body: `${cb.name} × ${pax} · 第 ${f.week} 周 ${hm(f.dep)} 起飞` });
    return { ok: true, trip: t };
  }
  function cancelTrip(w, id) { const t = trips(w)[id]; if (!t || t.status !== 'booked') return { ok: false, why: '无法取消' }; const c = w.clubs[w.userClub]; const refund = Math.round(t.cost * 0.7); c.money += refund; NX.Club.book(c, 'income', 'refund', refund, `退票 ${t.flightNo}（扣除 30% 手续费）`); t.status = 'cancelled'; if (t.fixture) link(w, t.fixture); return { ok: true, refund }; }
  // ---------- 酒店 ----------
  const HOTEL_T = [
    { key: 'lux', type: '豪华五星酒店', stars: 5, names: ['The Regent', 'Grand Palace', 'Royal Crown', 'Aurora Grand', 'Sovereign House', 'The Belvedere', 'Imperial Lancaster', 'Maison Lumière', 'The Ambassador', 'Palazzo Vittoria', 'Golden Laurel', 'The Kensington Crest', 'Hotel Monarch', 'Celestine Palace'], q: [82, 96], price: [420, 980], fac: ['泳池', '健身房', '水疗', '康复中心', '会议室', '行政酒廊'] },
    { key: 'biz', type: '国际商务酒店', stars: 4, names: ['Nexus Business', 'Metro Plaza', 'Atlas Tower', 'Skyline Inn', 'Meridian Executive', 'Harbourfront Suites', 'Pinnacle Hotel', 'Corporate Arc', 'The Exchange', 'Northgate Business', 'Quayside Plaza', 'Vertex Tower', 'Summit Executive', 'Bridgeview Hotel', 'Linden Court', 'Orbit Business', 'The Gateway', 'Crossroads Hotel'], q: [70, 86], price: [150, 330], fac: ['健身房', '会议室', '洗衣服务'] },
    { key: 'city', type: '城市中心酒店', stars: 4, names: ['Central Square', 'Old Town', 'Riverside', 'City Lights', 'Cathedral View', 'Market Hall Hotel', 'The Tram Stop', 'Boulevard Hotel', 'Lantern House', 'Clocktower Inn', 'Plaza Mayor', 'The Arcade', 'Canal House', 'Park Lane Hotel'], q: [62, 84], price: [120, 260], fac: ['餐厅', '酒吧'] },
    { key: 'stadium', type: '球场附近酒店', stars: 3, names: ['Stadium View', 'Matchday Lodge', 'Kick-Off Hotel', 'Final Whistle', 'Penalty Spot Inn', 'Terrace House', 'The Dugout', 'Floodlight Lodge', 'Extra Time Hotel', 'Corner Flag Inn'], q: [58, 82], price: [90, 210], fac: ['餐厅', '早餐', '球迷酒吧'], near: true },
    { key: 'resort', type: '度假村', stars: 5, names: ['Seaside Resort', 'Green Valley Resort', 'Lakeside Retreat', 'Pine Ridge Spa', 'Coral Bay Resort', 'Highland Lodge', 'Olive Grove Retreat', 'Sunset Cliffs', 'Thermal Springs Resort'], q: [76, 94], price: [300, 760], fac: ['泳池', '水疗', '高尔夫', '健身房', '康复中心'], far: true },
    { key: 'hostel', type: '青年旅舍', stars: 1, names: ['Backpacker Base', 'Happy Hostel', 'Bunk & Boots', 'The Wandering Fan', 'Away Day Hostel', 'Nomad Nest', 'Rucksack House', 'Youth Squad Hostel'], q: [40, 72], price: [22, 55], fac: ['公共厨房'] },
    { key: 'inn', type: '普通旅馆', stars: 2, names: ['Family Inn', 'Corner Guesthouse', 'Rose Cottage', 'The Little Lantern', 'Grandma\'s Guesthouse', 'Blue Door Inn', 'The Old Bakery', 'Ivy House', 'Willow Lodge', 'The Red Kettle', 'Harbour Rooms', 'Swallow Guesthouse'], q: [42, 78], price: [45, 110], fac: ['早餐'] },
    { key: 'motel', type: '汽车旅馆', stars: 2, names: ['Highway Motel', 'Sunset Motor Inn', 'Route 9 Motel', 'Starlite Motel', 'Interchange Inn', 'Truckstop Rest', 'Desert Rose Motel'], q: [30, 66], price: [40, 90], fac: ['停车场'] },
  ];
  const CHAINS = [ // 原创奇葩连锁：每座城市都有
    { key: 'bro', name: '兄弟旅馆', type: '原创奇葩酒店', stars: 1, q: [18, 52], price: [19, 39], fac: ['自助泡面机'], funny: 'bro' },
    { key: 's747', name: '747 竞技场酒店', type: '原创奇葩酒店', stars: 3, q: [45, 70], price: [80, 150], fac: ['机舱主题客房', '跑道健身房'], funny: 's747' },
    { key: 'jack', name: '老杰克汽车旅馆', type: '原创奇葩酒店', stars: 2, q: [34, 74], price: [35, 70], fac: ['祖传壁炉', '停车场'], funny: 'jack' },
    { key: 'var', name: 'VAR 观景酒店', type: '原创奇葩酒店', stars: 3, q: [40, 72], price: [70, 130], fac: ['每个房间都有回放屏幕', '早餐需要等待复核'], funny: 'var' },
    { key: 'capsule', name: 'NEXUS 胶囊旅馆', type: '原创奇葩酒店', stars: 2, q: [50, 80], price: [30, 60], fac: ['太空舱床位', '自助洗衣'], funny: 'capsule' },
    { key: 'keeper', name: '守门员之家', type: '原创奇葩酒店', stars: 2, q: [38, 70], price: [40, 80], fac: ['墙上全是球网', '早餐抛接服务'], funny: 'keeper' },
  ];
  const HOTEL_REVIEWS = {
    bro: [['LeoMessy', 1, '房间里的老鼠比我们的边锋跑得还快。'], ['Trump1234', 1, '非常糟糕的酒店，可能是世界上最糟糕的酒店。'], ['BroHotelOfficial', 5, '本人觉得这里非常舒适。', true], ['替补门将', 3, '便宜。真的很便宜。别的就不说了。']],
    s747: [['GOAT404', 3, '房间设计成头等舱，床只有 1 米宽。'], ['747Official', 5, '欢迎登机……我是说入住！', true], ['队长Kai', 2, '半夜广播“请系好安全带”把全队吵醒了。']],
    var: [['DefinitelyNotARef', 5, '服务员每次上菜前都要看三遍回放，非常严谨。'], ['ultra_1899', 1, '退房用了 7 分钟，因为前台要复核。'], ['VARHotelOfficial', 5, '经过复核，本店是五星级。', true]],
    capsule: [['TacticalTom', 4, '比想象中舒服，就是翻身的时候会撞到头。'], ['BenchWarmer9', 3, '和替补席一样挤。']],
    keeper: [['门将老王', 5, '终于有人懂我了。'], ['GOAT404', 2, '早上被扔过来的面包砸醒。'], ['KeeperHomeOfficial', 5, '我们扑救了所有的差评。', true]],
    jack: [['Grandpa_Jack', 5, '我爷爷在这里住过，我爸爸也住过。'], ['FootballEnjoyer88', 4, '老板做的早餐是全城最好的，意外地好。'], ['Mrobama', 2, '壁炉很温暖，Wi-Fi 是不存在的。']],
  };
  function hotels(w, city) {
    if (!city) return [];
    const r = R('ht' + city); const out = [];
    const pickT = HOTEL_T.filter(t => t.key !== 'resort' || r() < 0.7);
    for (const T of pickT) {
      const n = T.key === 'lux' || T.key === 'biz' || T.key === 'city' ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const name = `${T.names[Math.floor(r() * T.names.length)]} ${city}`.replace(/(\w+) \1/, '$1');
        const q = Math.round(T.q[0] + r() * (T.q[1] - T.q[0]));
        out.push(mkHotel(w, city, `${T.key}${i}`, name, T, q, r));
      }
    }
    for (const C of CHAINS) out.push(mkHotel(w, city, C.key, `${C.name} · ${city}店`, C, Math.round(C.q[0] + r() * (C.q[1] - C.q[0])), r));
    return out;
  }
  function mkHotel(w, city, k, name, T, q, r) {
    const id = `${city}:${k}`; const base = T.price[0] + r() * (T.price[1] - T.price[0]);
    // 价格与质量不完全挂钩：有“又贵又差”的，也有“便宜但很好”的
    const noise = (r() - 0.5) * 30; const quality = clamp(Math.round(q + noise * 0.5), 10, 99);
    const rating = clamp(Math.round((2 + quality / 33 + (r() - 0.5) * 0.6) * 10) / 10, 1, 5);
    const rooms = [
      { id: 'std', name: T.stars <= 2 ? '标准间' : '高级大床房', cap: 2, price: Math.round(base), left: 2 + Math.floor(r() * 30) },
      { id: 'twin', name: '双床房', cap: 2, price: Math.round(base * 1.08), left: Math.floor(r() * 40) },
    ];
    if (T.stars >= 4) rooms.push({ id: 'suite', name: T.stars >= 5 ? '总统套房' : '行政套房', cap: 3, price: Math.round(base * (T.stars >= 5 ? 6 : 2.6)), left: 1 + Math.floor(r() * 3) });
    if (T.key === 'hostel') rooms.unshift({ id: 'dorm', name: '8 人混住床位', cap: 1, price: Math.round(base * 0.45), left: 10 + Math.floor(r() * 30) });
    const dist = T.near ? +(0.3 + r() * 0.9).toFixed(1) : T.far ? +(14 + r() * 30).toFixed(1) : +(1 + r() * 9).toFixed(1);
    return { id, city, key: k, cat: T.key, name, type: T.type, stars: T.stars, quality, rating, reviews: 40 + Math.floor(r() * 3800), rooms, dist, fac: T.fac, funny: T.funny || null, breakfast: q > 60 ? '含自助早餐' : q > 40 ? '早餐另付 €12' : '提供速溶咖啡' };
  }
  function hotelReviews(w, h, n = 8) {
    const r = R('hr' + h.id); const out = (HOTEL_REVIEWS[h.funny] || []).map(([u, s, t, off]) => ({ user: u, stars: s, text: t, official: !!off }));
    const pos = ['床很舒服，球员都睡得很好。', '早餐种类很多。', '离球场很近，步行就到。', '前台很热情，帮我们安排了按摩师。', '房间很安静。'], mid = ['房间偏小。', '空调声音有点大。', '性价比一般。'], neg = ['隔音很差，隔壁球迷唱了一夜歌。', '浴室有霉味。', '电梯坏了，全队爬了七楼。'];
    while (out.length < n) { const s = clamp(Math.round(h.rating + (r() - 0.5) * 2.2), 1, 5); out.push({ user: ['客场专家', '球队行政Amy', 'Ultra_Fan', '中场清道夫', '旅行的门将', '队医老张', 'TikiTaka妈妈'][Math.floor(r() * 7)], stars: s, text: (s >= 4 ? pos : s === 3 ? mid : neg)[Math.floor(r() * (s >= 4 ? 5 : 3))], likes: Math.floor(r() * 80) }); }
    const mine = ((w.stayReviews || {})[h.id] || []); return mine.concat(out);
  }
  function stays(w) { return (w.stays = w.stays || {}); }
  function bookHotel(w, h, roomId, rooms, nights, week, opts = {}) {
    if(opts.fixture&&(w.season.played[opts.fixture]||w.travel?.[opts.fixture]?.applied))return {ok:false,why:'球队已经出发或比赛已完成'};
    if(!h||!Number.isInteger(rooms)||rooms<1||rooms>40||!Number.isInteger(nights)||nights<1||nights>7||opts.fixture&&Object.values(stays(w)).some(t=>t.fixture===opts.fixture&&t.status==='booked'))return {ok:false,why:'无效或重复预订'}; const c = w.clubs[w.userClub]; const rm = h.rooms.find(x => x.id === roomId); if (!rm) return { ok: false, why: '房型不存在' };
    if (rm.left < rooms) return { ok: false, why: `只剩 ${rm.left} 间` };
    const cost = rm.price * rooms * nights; if (c.money < cost) return { ok: false, why: '俱乐部资金不足' };
    c.money -= cost; NX.Club.book(c, 'expense', 'travel', cost, `${h.name} · ${rm.name} × ${rooms} 间 × ${nights} 晚`);
    const id = 'HT' + (w.staySeq = (w.staySeq || 0) + 1);
    const s = stays(w)[id] = { id, hotelId: h.id, hotelName: h.name, city: h.city, roomName: rm.name, rooms, nights, year:w.year,week, cost, quality: h.quality, status: 'booked', fixture: opts.fixture || null };
    if (opts.fixture) link(w, opts.fixture);
    if (NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'stay', title: `预订成功：${h.name}`, body: `${rm.name} × ${rooms} 间 · ${nights} 晚 · 第 ${week} 周入住` });
    return { ok: true, stay: s };
  }
  function cancelStay(w, id) { const s = stays(w)[id]; if (!s || s.status !== 'booked') return { ok: false, why: '无法取消' }; const c = w.clubs[w.userClub]; c.money += s.cost; NX.Club.book(c, 'income', 'refund', s.cost, `取消酒店 ${s.hotelName}（免费取消）`); s.status = 'cancelled'; if (s.fixture) link(w, s.fixture); return { ok: true }; }
  function postReview(w, h, stars, text) { w.stayReviews = w.stayReviews || {}; (w.stayReviews[h.id] = w.stayReviews[h.id] || []).unshift({ user: (w.profile && w.profile.name) || '我', stars, text, mine: true, likes: 0 }); }
  // ---------- 与比赛联动：把一场客场比赛的机票 + 酒店合成为 w.travel[key]（NX.Life.apply 读取） ----------
  function link(w, key) {
    const T = Object.values(trips(w)).filter(t => t.fixture === key && t.status === 'booked');
    const S = Object.values(stays(w)).filter(s => s.fixture === key && s.status === 'booked');
    w.travel = w.travel || {};
    if (!T.length && !S.length) { if (w.travel[key] && w.travel[key].src === 'apps') delete w.travel[key]; return; }
    const old=w.travel[key];if(old&&!old.src&&!old.applied&&old.cost){const c=w.clubs[w.userClub];c.money+=old.cost;NX.Club.book(c,'income','refund',old.cost); }
    const t = T[0], s = S[0]; const d = t ? band(t.km) : 1;
    const A = t ? AIRLINES[t.airline] : null;
    let fit = t ? (CABINS[t.cabin]?.fit[d]??-3) : -3, morale = t ? (CABINS[t.cabin]?.morale??0) : 0;
    if (A) { morale += A.food >= 4.5 ? 1 : A.food < 2.5 ? -1 : 0; }
    if (s) { fit += s.quality >= 85 ? 1 : s.quality >= 65 ? 0 : s.quality >= 45 ? -1 : -3; morale += s.quality >= 85 ? 2 : s.quality >= 65 ? 0 : s.quality >= 45 ? -1 : -2; } else fit -= 2;
    const cost = T.reduce((a, x) => a + x.cost, 0) + S.reduce((a, x) => a + x.cost, 0);
    w.travel[key] = { year:w.year,t: t ? 'air:' + t.cabin : 'self', h: s ? 'stay:' + s.hotelId : 'none', cost, fit, morale, src: 'apps', trip: t && t.id, stay: s && s.id, delayRisk: A ? A.delay : 0, label: `${t ? `${t.flightNo} ${t.cabinName}` : '自行前往'} + ${s ? s.hotelName : '未订酒店'}` };
  }
  // 航班延误在比赛前结算（Life.apply 之前调用）
  function preMatch(w, f) {
    const b = (w.travel || {})[f.key]; if (!b || b.src !== 'apps' || b.delayRolled) return;
    b.delayRolled = true; const r = R('delay' + f.key + w.year)();
    if (r < (b.delayRisk || 0)) { b.fit -= 2; b.morale -= 1; b.delayed = true; const t = trips(w)[b.trip]; if (t) t.delayed = true; if (NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'air', title: `航班延误：${t ? t.flightNo : ''}`, body: '球队晚到了几个小时，赛前体能 −2，士气 −1。' }); }
    for (const t of Object.values(trips(w))) if (t.fixture === f.key && t.status === 'booked') t.status = 'flown';
    for (const s of Object.values(stays(w))) if (s.fixture === f.key && s.status === 'booked') s.status = 'stayed';
  }
  // Fixture keys repeat each season. Preserve old booking history, but never block the next season.
  function rollover(w){
    const c=w.clubs[w.userClub],played=w.season?.played||{};
    for(const [rows,used] of [[trips(w),'flown'],[stays(w),'stayed']])for(const item of Object.values(rows)){
      if(item.status!=='booked'||!item.fixture)continue;
      if(played[item.fixture]||w.travel?.[item.fixture]?.applied)item.status=used;
      else {item.status='expired';if(item.year===w.year&&Number.isFinite(item.cost)&&item.cost>0){c.money+=item.cost;NX.Club.book(c,'income','refund',item.cost);}}
    }
    w.travel={};
  }
  // 推荐方案（全队快捷预订）：在预算与质量之间取舍
  function quickPlan(w, f, level = 'balanced') {
    const c = w.clubs[w.userClub], opp = w.clubs[f.home]; const pax = Math.min(30, c.squad.length + 6);
    const fl = flights(w, c.city, opp.city, f.week, pax);
    const want = level === 'budget' ? ['econ'] : level === 'luxury' ? ['jet', 'first', 'biz'] : ['biz', 'prem', 'econ'];
    let best = null;
    for (const x of fl) for (const cb of x.cabins) { const wi = want.indexOf(cb.cabin); if (wi < 0) continue; if (cb.perSeat && cb.seats < pax) continue; if (cb.cabin === 'jet' && x.ac.seats < pax) continue; const cost = cb.perSeat ? cb.price * pax : cb.price; const score = wi * 1e6 + cost * (level === 'luxury' ? 0.2 : 1) - x.A.service * 3000; if (!best || score < best.score) best = { f: x, cabin: cb.cabin, cost, score }; }
    const hs = hotels(w, opp.city).filter(h => level === 'luxury' ? h.stars >= 5 : level === 'budget' ? h.stars <= 3 : h.stars >= 3);
    const rooms = Math.ceil(pax / 2); let bh = null;
    for (const h of hs) { const rm = h.rooms.find(r => r.cap >= 2 && r.left >= rooms) || null; if (!rm) continue; const v = level === 'budget' ? rm.price - h.quality : -h.quality * (level === 'luxury' ? 10 : 3) + rm.price * 0.6; if (!bh || v < bh.v) bh = { h, room: rm.id, v, cost: rm.price * rooms }; }
    return { pax, rooms, flight: best, hotel: bh, total: (best ? best.cost : 0) + (bh ? bh.cost : 0) };
  }
  NX.Travel = { CABINS, AIRCRAFT, AIRLINES, cities, km, band, flights, hm, airReviews, bookFlight, cancelTrip, hotels, hotelReviews, bookHotel, cancelStay, postReview, link, preMatch, rollover, quickPlan, iata, trips, stays };
})(globalThis.NX = globalThis.NX || {});
