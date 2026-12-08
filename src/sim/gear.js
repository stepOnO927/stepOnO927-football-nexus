// 装备系统：FOOTLOOP 购物（购物车/下单扣款/配送/物流）、俱乐部装备仓库、球员穿戴、耐久与维修、二手出售、退换货、
// 自动配置与补充、品牌偏好与球鞋赞助、限量发售、收藏与博物馆、自定义联名鞋款。
// 规则：每名球员同一时间只能穿一双比赛鞋；装备加成在比赛开始时临时叠加到“装备后属性”，不写入基础属性。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const M = NX.M;
  const D = () => NX.BootData;
  let CAT = null;
  const MAINS = ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];
  const MAIN_CN = { PAC: '速度', SHO: '射门', PAS: '传球', DRI: '盘带', DEF: '防守', PHY: '身体' };
  const wk = w => w.year * 100 + w.week;
  // 商品目录：基础目录 + 本存档的限量/自定义/成长后的原创商品
  function catalog(w) {
    if (!CAT) CAT = D().build();
    if (!w || !w.gear) return CAT;
    if (!w.gear._cat || w.gear._catV !== (w.gear.extra || []).length) { w.gear._cat = Object.assign({}, CAT); for (const p of w.gear.extra || []) w.gear._cat[p.id] = p; w.gear._catV = (w.gear.extra || []).length; }
    return w.gear._cat;
  }
  const prod = (w, sku) => catalog(w)[sku];
  const shoeSize = p => p.shoe || (p.shoe = 38 + NX.hashStr(p.id + 'shoe') % 10);
  function brandPref(w, p) {
    if (p.bootPref !== undefined) return p.bootPref;
    const brands = ['Nike', 'Adidas', 'PUMA', 'Mizuno', 'New Balance'];
    const h = NX.hashStr(p.id + 'brand');
    p.bootPref = h % 100 < 70 ? brands[h % brands.length] : null; // 30% 没有品牌偏好
    if (p.ovr >= 85 && h % 100 < 45 && p.bootPref) p.bootDeal = p.bootPref; // 部分球星有独家球鞋合同（游戏内虚构）
    return p.bootPref;
  }
  function init(w) {
    if (w.gear && w.gear.v) return w.gear;
    w.gear = { v: 1, seq: 0, inv: {}, orders: [], cart: [], favs: [], compare: [], auto: true, plans: {}, brands: {}, extra: [], museum: [], sponsor: null, returns: [], used: [], stock: {}, log: [] };
    for (const b of D().BRANDS) w.gear.brands[b.id] = { lv: b.lv, sales: 0 };
    return w.gear;
  }
  function newItem(w, sku, opts = {}) {
    const g = init(w); const P = prod(w, sku);
    const iid = 'g' + (++g.seq);
    g.inv[iid] = { iid, sku, sole: opts.sole || P.soles[0], color: opts.color || 0, size: opts.size || 42, dur: opts.dur != null ? opts.dur : 100, repairs: 0, by: null, used: !!opts.used, got: wk(w), price: opts.price != null ? opts.price : P.price, ed: opts.ed || null };
    return g.inv[iid];
  }
  // ---------- 购物 ----------
  const SHIP = { std: { n: '标准配送', weeks: 2, cost: 0 }, exp: { n: '加急配送', weeks: 1, cost: 25 }, sameday: { n: '同城闪送（本周送达）', weeks: 0, cost: 80 } };
  function stockOf(w, sku) { const g = init(w); const P = prod(w, sku); if (g.stock[sku] == null) g.stock[sku] = P.limited ? P.limited : P.odd ? 12 : 200; return g.stock[sku]; }
  function priceOf(w, sku) {
    const P = prod(w, sku); const g = init(w); let p = P.price;
    if (P.vault) return p;
    if (P.sale) p = Math.round(P.price * (1 - P.sale) * 100) / 100;
    if (g.sponsor && g.sponsor.brand === P.brand && g.sponsor.until >= w.year) p = Math.round(p * (1 - g.sponsor.discount) * 100) / 100;
    return Math.round(p * (1-NX.Boss.benefit(w.clubs[w.userClub],'gear')) * 100) / 100;
  }
  function addToCart(w, line) { const g = init(w); const P = prod(w, line.sku); if (!P) return { ok: false, why: '商品不存在' }; if (P.displayOnly && (line.pid || line.for === 'team')) return { ok: false, why: '收藏品只能买入装备仓库' }; g.cart.push(Object.assign({ qty: 1, sole: P.soles[0], color: 0 }, line)); return { ok: true }; }
  function cartTotal(w, ship = 'std') { const g = init(w); const items = g.cart.reduce((a, l) => a + priceOf(w, l.sku) * (l.for === 'team' ? teamCount(w) : l.qty || 1), 0); return { items: Math.round(items * 100) / 100, ship: SHIP[ship].cost, total: Math.round((items + SHIP[ship].cost) * 100) / 100 }; }
  const squadOf = w => w.clubs[w.userClub].squad.map(id => w.players[id]).filter(Boolean);
  const teamCount = w => squadOf(w).length;
  // 下单：扣款 → 生成订单与物流轨迹 → 到达后入库（为指定球员下单的商品按鞋码匹配并自动穿上）
  function checkout(w, ship = 'std') {
    const g = init(w); const c = w.clubs[w.userClub];
    if (!g.cart.length) return { ok: false, why: '购物车是空的' };
    if (!Object.hasOwn(SHIP, ship)) return { ok: false, why: '配送方式无效' };
    const quantities = new Map();
    for (const l of g.cart) {
      const P = prod(w, l.sku);
      const count = l.for === 'team' ? teamCount(w) : l.qty ?? 1;
      if (!P || !Number.isSafeInteger(count) || count < 1 || !P.soles.includes(l.sole) ||
          (l.pid && w.players[l.pid]?.club !== w.userClub) || (P.displayOnly && (l.pid || l.for === 'team'))) {
        return { ok: false, why: '购物车中有无效商品配置' };
      }
      quantities.set(l.sku, (quantities.get(l.sku) || 0) + count);
    }
    for (const [sku, count] of quantities) {
      const stock = stockOf(w, sku);
      if (stock < count) return { ok: false, why: `${prod(w, sku).model} 库存不足（剩 ${stock}）` };
    }
    const t = cartTotal(w, ship);
    if (c.money < t.total) return { ok: false, why: '资金不足' };
    c.money -= t.total; NX.Club.book(c, 'expense', 'equipment', t.total);
    const lines = [];
    for (const l of g.cart) {
      g.stock[l.sku] = stockOf(w, l.sku) - (l.for === 'team' ? teamCount(w) : l.qty || 1);
      if (l.for === 'team') for (const p of squadOf(w)) lines.push({ sku: l.sku, sole: l.sole, color: l.color, size: shoeSize(p), pid: p.id, price: priceOf(w, l.sku) });
      else for (let i = 0; i < (l.qty || 1); i++) lines.push({ sku: l.sku, sole: l.sole, color: l.color, size: l.pid ? shoeSize(w.players[l.pid]) : l.size || 42, pid: l.pid || null, price: priceOf(w, l.sku) });
      const P = prod(w, l.sku); if (!P.real && g.brands[P.brand]) g.brands[P.brand].sales += l.for === 'team' ? teamCount(w) : l.qty || 1;
    }
    const S = SHIP[ship];
    const o = { id: 'FL' + w.year + String(++g.seq).padStart(5, '0'), lines, total: t.total, ship, placed: wk(w), left: S.weeks, eta: wk(w) + S.weeks, status: S.weeks === 0 ? 'delivered' : 'paid', track: [{ at: wk(w), msg: '订单已支付，仓库正在拣货' }] };
    g.orders.unshift(o); g.cart = [];
    if (S.weeks === 0) deliver(w, o);
    return { ok: true, order: o };
  }
  function deliver(w, o) {
    o.status = 'delivered'; o.track.push({ at: wk(w), msg: '已送达俱乐部装备室，装备管理员已签收' });
    o.items = [];
    for (const l of o.lines) {
      const it = newItem(w, l.sku, { sole: l.sole, color: l.color, size: l.size, price: l.price });
      o.items.push(it.iid);
      if (l.pid && w.players[l.pid] && w.players[l.pid].club === w.userClub) equip(w, l.pid, it.iid);
    }
  }
  function tickOrders(w) {
    const g = init(w); const msgs = [];
    for (const o of g.orders) {
      if (o.status === 'delivered' || o.status === 'refunded') continue;
      o.left = (o.left != null ? o.left : 1) - 1; // 每周结算一次物流
      if (o.left <= 0) { if (o.status === 'paid') o.track.push({ at: wk(w), msg: '已发货：FOOTLOOP 物流中心 → 本地配送站 → 派送中' }); deliver(w, o); msgs.push(`订单 ${o.id} 已送达（${o.lines.length} 件）`); }
      else if (o.status === 'paid') { o.status = o.left === 1 ? 'out' : 'shipping'; o.track.push({ at: wk(w), msg: o.left === 1 ? '已发货，到达本地配送站，下周送达' : '已发货：FOOTLOOP 物流中心 → 干线运输' }); }
      else if (o.status === 'shipping' && o.left === 1) { o.status = 'out'; o.track.push({ at: wk(w), msg: '到达本地配送站，快递员正在派送' }); }
    }
    return msgs;
  }
  // ---------- 仓库与穿戴 ----------
  function equip(w, pid, iid) {
    const g = init(w); const p = w.players[pid]; const it = g.inv[iid];
    if (!p || !it) return { ok: false, why: '找不到球员或装备' };
    if (p.club !== w.userClub) return { ok: false, why: '只能为本队球员配置装备' };
    if (prod(w, it.sku)?.displayOnly || g.museum.includes(iid)) return { ok: false, why: '收藏品或展品不能穿着比赛' };
    if (it.dur <= 0) return { ok: false, why: '这双鞋已经损坏，需要维修' };
    if (it.size !== shoeSize(p)) return { ok: false, why: `鞋码不合适（${it.size} 码，球员穿 ${shoeSize(p)} 码）` };
    if (it.by && it.by !== pid) { const o = w.players[it.by]; if (o && o.boot === iid) o.boot = null; }
    if (p.boot && g.inv[p.boot]) g.inv[p.boot].by = null; // 同一时间只能穿一双：先脱下旧鞋
    p.boot = iid; it.by = pid;
    return { ok: true };
  }
  function unequip(w, pid) { const g = init(w); const p = w.players[pid]; if (p && p.boot && g.inv[p.boot]) g.inv[p.boot].by = null; if (p) p.boot = null; return { ok: true }; }
  function itemOf(w, p) { const g = w.gear; return g && p.boot ? g.inv[p.boot] : null; }
  // AI 球员（以及没有仓库的旧数据）：按偏好品牌与位置自动穿 Pro 级别的鞋（公平性：AI 也有装备，但不是顶级）
  function aiBoot(w, p) {
    const fam = M.FAMILY[p.pos];
    const arch = fam === 'D' ? 'defender' : fam === 'G' ? 'allround' : ['LW', 'RW', 'ST'].includes(p.pos) ? 'speed' : p.pos === 'CAM' ? 'creator' : 'control';
    const A = D().ARCH[arch]; return { stats: A.s.map(v => Math.round(v * 0.5)), sku: null, special: null, name: '默认 Pro 级战靴' };
  }
  function pitchOf(w, home) { if (!home) return 'FG'; if (home.pitch) return home.pitch; const tier = NX.Club.tierOf(w, home); return NX.hashStr(home.id + 'pitch') % 100 < (tier >= 2 ? 35 : 8) ? 'AG' : 'FG'; }
  // 装备加成（六维），含鞋底/场地/天气/耐久系数；返回可解释的明细
  function bonus(w, p, ctx = {}) {
    const it = w.gear && p.club === w.userClub ? itemOf(w, p) : null;
    let stats, special = null, name, eff = 1; const notes = [];
    if (it) {
      const P = prod(w, it.sku); if (!P) return { stats: [0, 0, 0, 0, 0, 0], eff: 0, notes: ['商品数据缺失'] };
      stats = P.stats.slice(); special = P.special; name = P.model;
      const surf = ctx.weather === 'rain' && (ctx.surface || 'FG') === 'FG' ? 'SG' : ctx.surface || 'FG';
      const sf = (D().SOLE_FIT[it.sole] || {})[surf] != null ? D().SOLE_FIT[it.sole][surf] : 0.8;
      if (sf < 1) notes.push(`${it.sole} 鞋底在${surf === 'SG' ? '湿滑天然草' : surf === 'AG' ? '人工草' : '天然草'}上效果 ${Math.round(sf * 100)}%`);
      const df = it.dur <= 0 ? 0 : it.dur < 30 ? 0.7 : 1;
      if (df < 1) notes.push(it.dur <= 0 ? '鞋已损坏' : `耐久度低（${Math.round(it.dur)}%）效果 70%`);
      eff = sf * df;
    } else if (p.club && p.club !== w.userClub) { const a = aiBoot(w, p); stats = a.stats; name = a.name; }
    else return { stats: [0, 0, 0, 0, 0, 0], eff: 0, notes: ['未穿比赛鞋'], name: null };
    const out = stats.map(v => (v > 0 ? Math.round(v * eff * 10) / 10 : v)); // 负面属性不会因为不合脚而变好
    return { stats: out, raw: stats, eff, notes, special: eff > 0 ? special : null, name, item: it };
  }
  // 比赛用“装备后球员”：原型继承基础球员，只覆盖 sub（基础属性不变；赛后统计写回通过球员 id）
  function geared(w, p, ctx) {
    if (!p) return p;
    const b = bonus(w, p, ctx);
    if (!b.stats.some(v => v) && !b.special) return p;
    const q = {...p, sub:{...p.sub}}; // Own identity fields survive positional projection and serialization.
    // 门将只有门将属性：速度 → 出击，传球 → 开球；其余维度对门将无效
    const GKMAP = { PAC: ['out'], PAS: ['kic'] };
    MAINS.forEach((mk, i) => { const v = b.stats[i]; if (!v) return; const keys = M.isGK(p) ? (GKMAP[mk] || []) : M.SUB[mk].map(x => x[0]); for (const k of keys) if (p.sub[k] != null) q.sub[k] = clamp(p.sub[k] + v, 1, 99); });
    if (b.special === 'longShot') q.sub.lsh = clamp(q.sub.lsh + 3, 1, 99);
    q.gear = { name: b.name, special: b.special, stats: b.stats };
    return q;
  }
  // 六维：基础值 / 装备加成 / 装备后（球员资料与雷达图使用）
  function mainsWithGear(w, p, ctx) {
    const base = M.mainStats ? M.mainStats(p) : null;
    const b = bonus(w, p, ctx || { surface: 'FG' });
    return { base, bonus: b.stats, notes: b.notes, name: b.name };
  }
  // ---------- 耐久、维修、二手、退货、赠送 ----------
  function wear(w, pid, amt) { const g = w.gear; if (!g) return; const p = w.players[pid]; const it = p && itemOf(w, p); if (!it) return; const P = prod(w, it.sku); it.dur = Math.max(0, it.dur - amt * (P.special === 'heavyDuty' ? 0.5 : 1) * (60 / Math.max(25, P.dur))); }
  function repair(w, iid) { const g = init(w); const it = g.inv[iid]; const c = w.clubs[w.userClub]; if (!it) return { ok: false, why: '找不到装备' }; if (it.repairs >= 3) return { ok: false, why: '已维修 3 次，无法再修' }; const cost = Math.max(2, Math.round(prod(w, it.sku).price * 0.2)); if (c.money < cost) return { ok: false, why: '资金不足' }; c.money -= cost; NX.Club.book(c, 'expense', 'equipment', cost); it.dur = Math.min(100, it.dur + 45); it.repairs++; return { ok: true, cost }; }
  function sellValue(w, it) { const P = prod(w, it.sku); let v = it.price * 0.5 * (it.dur / 100); if (P.vault) v = Math.min(it.price, P.price) * (0.55 + 0.3 * it.dur / 100); else if (P.limited || it.ed) v = it.price * (1.2 + (NX.hashStr(it.iid) % 60) / 100) * (0.5 + it.dur / 200); return Math.max(0.5, Math.round(v * 100) / 100); }
  function sell(w, iid) { const g = init(w); const it = g.inv[iid]; const c = w.clubs[w.userClub]; if (!it) return { ok: false, why: '找不到装备' }; if (g.museum.includes(iid)) return { ok: false, why: '请先从博物馆撤展' }; if (it.by) unequip(w, it.by); const v = sellValue(w, it); c.money += v; NX.Club.book(c, 'income', 'equipment', v); g.used.unshift(Object.assign({}, it, { sold: wk(w), price: Math.round(v * 1.3 * 100) / 100, seller: c.name })); delete g.inv[iid]; return { ok: true, value: v }; }
  function returnItem(w, iid) {
    const g = init(w); const it = g.inv[iid]; const c = w.clubs[w.userClub];
    if (!it) return { ok: false, why: '找不到装备' };
    if (g.museum.includes(iid)) return { ok: false, why: '请先从博物馆撤展' };
    if (it.used || it.dur < 100 || wk(w) - it.got > 2) return { ok: false, why: '只支持送达 2 周内、未穿着比赛的商品退货' };
    if (it.by) unequip(w, it.by);
    const v = Math.round(it.price * 0.9 * 100) / 100; c.money += v; NX.Club.book(c, 'income', 'equipment', v);
    if (prod(w, it.sku)?.vault) g.stock[it.sku] = Math.min(prod(w, it.sku).limited, stockOf(w, it.sku) + 1);
    g.returns.unshift({ at: wk(w), sku: it.sku, refund: v }); delete g.inv[iid];
    return { ok: true, refund: v };
  }
  function gift(w, iid, pid) { const g = init(w); const it = g.inv[iid]; const p = w.players[pid]; if (!it || !p) return { ok: false, why: '参数错误' }; if (p.club === w.userClub) return equip(w, pid, iid); if (it.by) unequip(w, it.by); delete g.inv[iid]; p.morale = clamp((p.morale || 70) + 3, 0, 100); return { ok: true, note: `${p.name} 收到了礼物` }; }
  // ---------- 自动：一键最佳装备 / 员工自动补充 ----------
  function score(P, p, ctx = {}) {
    const roles = { GK: [0.9, 0, 1.1, 0, 0, 0], ST: [0.8, 2, 0.35, 0.45, 0, 0.7], CB: [0.4, 0, 0.5, 0.1, 2, 1.25], CDM: [0.4, 0.15, 1.4, 0.4, 1.4, 0.75], CM: [0.45, 0.5, 1.75, 0.65, 0.6, 0.35], CAM: [0.5, 0.9, 1.35, 1.6, 0, 0.2], LW: [1.8, 0.55, 0.8, 1.3, 0.1, 0.3], RW: [1.8, 0.55, 0.8, 1.3, 0.1, 0.3] };
    const weights = roles[p.pos] || M.W[p.pos] || [1, 1, 1, 1, 1, 1];
    const surface = ctx.weather === 'rain' && (!ctx.surface || ctx.surface === 'FG') ? 'SG' : ctx.surface || 'FG';
    const fit = D().SOLE_FIT[ctx.sole]?.[surface] ?? 0.8;
    const durability = ctx.dur == null || ctx.dur >= 30 ? 1 : ctx.dur > 0 ? 0.7 : 0;
    return P.stats.reduce((sum, value, i) => sum + weights[i] * (value > 0 ? value * fit * durability : value), 0) + P.comfort / 90;
  }
  function bestSole(P, p, ctx) {
    return P.soles.slice().sort((a, b) => score(P, p, { ...ctx, sole: b }) - score(P, p, { ...ctx, sole: a }))[0];
  }
  function recommend(w, p, ctx = {}, limit = 5) {
    return Object.values(catalog(w)).filter(P => !P.odd && !P.displayOnly && priceOf(w, P.id) <= (ctx.budget ?? w.clubs[w.userClub].money) && stockOf(w, P.id) > 0)
      .map(P => { const sole = bestSole(P, p, ctx); return { P, sole, value: score(P, p, { ...ctx, sole }) }; })
      .sort((a, b) => b.value - a.value || a.P.price - b.P.price).slice(0, limit);
  }
  function autoBest(w, ctx = {}) {
    const g = init(w); const surf = ctx.surface || 'FG'; let n = 0;
    const free = Object.values(g.inv).filter(it => it.dur > 0 && !g.museum.includes(it.iid) && !prod(w, it.sku)?.displayOnly);
    for (const p of squadOf(w)) {
      const cands = free.filter(it => it.size === shoeSize(p) && (!it.by || it.by === p.id));
      let best = null, bv = -1e9;
      for (const it of cands) { const P = prod(w, it.sku); if (!P) continue; const v = score(P, p, { ...ctx, sole: it.sole, surface: surf, dur: it.dur }) + (P.brand === brandPref(w, p) ? 1.5 : 0) + (p.bootDeal && P.brand !== p.bootDeal ? -50 : 0); if (v > bv) { bv = v; best = it; } }
      if (best && p.boot !== best.iid) { equip(w, p.id, best.iid); n++; }
    }
    return { ok: true, changed: n };
  }
  // 员工自动补充：没有鞋或鞋即将损坏的球员，按偏好品牌买一双学院级（Academy）新鞋；每周预算上限 €2,000
  function autoReplenish(w) {
    const g = init(w); if (!g.auto) return [];
    const c = w.clubs[w.userClub]; let spent = 0; const out = [];
    for (const p of squadOf(w)) {
      const it = itemOf(w, p);
      if (it && it.dur > 15) continue;
      const spare = Object.values(g.inv).find(x => !x.by && x.dur > 40 && x.size === shoeSize(p) && !g.museum.includes(x.iid) && !prod(w, x.sku)?.displayOnly);
      if (spare) { equip(w, p.id, spare.iid); out.push(`${p.name} 换上仓库备用鞋`); continue; }
      const brand = p.bootDeal || brandPref(w, p) || 'Nike';
      const cands = Object.values(catalog(w)).filter(P => P.real && P.brand === brand && P.tier === 'Academy' && !P.limited).sort((a, b) => score(b, p, { sole: b.soles[0] }) - score(a, p, { sole: a.soles[0] }));
      const P = cands[0] || Object.values(catalog(w)).find(P => P.tier === 'Academy');
      if (!P || spent + priceOf(w, P.id) > 2000 || c.money < priceOf(w, P.id)) continue;
      const pr = priceOf(w, P.id); c.money -= pr; spent += pr; NX.Club.book(c, 'expense', 'equipment', pr);
      const nit = newItem(w, P.id, { size: shoeSize(p), price: pr }); equip(w, p.id, nit.iid);
      out.push(`${p.name}：${P.brand} ${P.model}`);
    }
    if (out.length) NX.Talent && w.inbox.unshift({ id: 'gear' + wk(w) + '_' + (++g.seq), type: 'info', y: w.year, wk: w.week, title: `装备管理员：已自动补充 ${out.length} 双球鞋（€${spent.toFixed(0)}）`, body: out.join('；') + '。可在设置中关闭自动补充。' });
    return out;
  }
  // 新开局/旧存档：每名本队球员一双偏好品牌的学院级鞋（免费的开局装备）
  function seedStarter(w) {
    const g = init(w); if (g.seeded) return 0; g.seeded = wk(w); let n = 0;
    for (const p of squadOf(w)) {
      if (p.boot && g.inv[p.boot]) continue;
      const brand = brandPref(w, p) || 'Nike';
      const P = Object.values(catalog(w)).filter(x => x.real && x.brand === brand && x.tier === 'Academy').sort((a, b) => score(b, p, { sole: b.soles[0] }) - score(a, p, { sole: a.soles[0] }))[0] || Object.values(catalog(w)).find(x => x.tier === 'Academy');
      const it = newItem(w, P.id, { size: shoeSize(p), price: 0, sole: bestSole(P, p, {}) }); equip(w, p.id, it.iid); n++;
    }
    for (const p of Object.values(w.players)) if (p.club && p.club !== w.userClub && p.ovr >= 80) brandPref(w, p);
    return n;
  }
  // 装备方案：保存/应用（首发方案、替补方案等）
  function savePlan(w, name) { const g = init(w); g.plans[name] = Object.fromEntries(squadOf(w).filter(p => p.boot).map(p => [p.id, p.boot])); return { ok: true }; }
  function applyPlan(w, name) { const g = init(w); const pl = g.plans[name]; if (!pl) return { ok: false, why: '方案不存在' }; let n = 0; for (const [pid, iid] of Object.entries(pl)) if (g.inv[iid] && equip(w, pid, iid).ok) n++; return { ok: true, n }; }
  // ---------- 限量发售 / 赞助 / 联名 / 博物馆 ----------
  const ED = [['球星签名版', 1.8], ['冠军纪念版', 2.2], ['世界杯纪念版', 2.5], ['复古经典版', 1.4], ['俱乐部联名版', 1.6], ['未来科技版', 2], ['特殊颜色版', 1.3]];
  function release(w, rng) {
    const g = init(w); const base = rng.pick(Object.values(CAT || catalog()).filter(P => P.tier === 'Elite' || P.retro));
    const [en, k] = rng.pick(ED);
    const id = 'lim_' + w.year + '_' + w.week + '_' + (++g.seq);
    const P = Object.assign({}, base, { id, model: `${base.model} ${en}`, price: Math.round(base.price * k), limited: rng.int(30, 200), rarity: 'limited', released: w.year, edition: en, colors: [[en + '配色', rng.pick(['#d4af37', '#e91e63', '#00e5ff', '#7c4dff', '#ff1744']), '#111']], stats: base.stats.map((v, i) => (i === rng.int(0, 5) ? v + 1 : v)) });
    P.rating = Math.min(99, base.rating + 1);
    g.extra.push(P); w.gear._cat = null;
    return P;
  }
  function sponsorOffers(w) {
    const c = w.clubs[w.userClub]; const rep = c.reputation;
    return ['Nike', 'Adidas', 'PUMA', 'Mizuno', 'New Balance', 'NEXUS'].map((b, i) => ({ brand: b, weekly: Math.round((rep * rep * 6 + 3000) * .5 * (1 - i * 0.08)), discount: [0.25, 0.25, 0.3, 0.35, 0.35, 0.4][i], years: 2 + (i % 2), free: Math.round(rep / 10) })).filter((o, i) => rep >= 30 || i >= 3);
  }
  function signSponsor(w, offer) { const g = init(w); g.sponsor = { economyVersion:2,brand: offer.brand, weekly: offer.weekly, discount: offer.discount, until: w.year + offer.years, since: wk(w) }; return { ok: true }; }
  // 首发中穿赞助品牌的比例达到 60% 才拿全额周收入
  function sponsorWeek(w) {
    const g = w.gear; if (!g || !g.sponsor || g.sponsor.until < w.year) return null;
    const c = w.clubs[w.userClub]; const L = c.lineup ? c.lineup.slots.map(id => w.players[id]).filter(Boolean) : [];
    const share = L.length ? L.filter(p => { const it = itemOf(w, p); const P = it && prod(w, it.sku); return P && (P.brand === g.sponsor.brand || (g.sponsor.brand === 'NEXUS' && P.brand === 'nexus')); }).length / L.length : 0;
    const pay = Math.round(g.sponsor.weekly * (share >= 0.6 ? 1 : share>=.35?.35:0));
    c.money += pay; NX.Club.book(c, 'income', 'sponsor', pay);
    return { pay, share };
  }
  function designCustom(w, o) {
    const g = init(w); const c = w.clubs[w.userClub];
    const A = D().ARCH[o.arch] || D().ARCH.allround;
    const fee = 250000; if (c.money < fee) return { ok: false, why: '开发费用 €250k，资金不足' };
    c.money -= fee; NX.Club.book(c, 'expense', 'equipment', fee);
    const id = 'cus_' + (++g.seq);
    const P = { id, real: false, brand: 'club', series: `${c.name} × ${o.partner || 'FOOTLOOP'}`, model: o.name || `${c.short || c.name} Signature`, year: w.year, arch: o.arch, tier: '联名', stats: A.s.map(v => Math.round(v * 0.75)), rating: 78, price: clamp(+o.price || 199, 20, 2000), comfort: A.comfort, weight: A.weight, grip: A.grip, dur: A.dur, soles: ['FG', 'AG', 'MG'], colors: [[o.colorName || '俱乐部配色', o.c1 || c.colors[0], o.c2 || c.colors[1]]], rarity: 'custom', special: null, desc: o.desc || `${c.name} 官方联名鞋款`, custom: true, logo: o.logo || (c.short || 'FC').slice(0, 3), sales: 0, unitCost: 0 };
    P.rating = Math.round(70 + (P.price > 300 ? 6 : 2)); P.unitCost = Math.round(P.price * 0.35);
    g.extra.push(P); w.gear._cat = null;
    return { ok: true, product: P };
  }
  // 联名鞋款每周销售：球迷数量 × 声望 × 价格弹性（收入与成本计入俱乐部商业）
  function customSales(w) {
    const g = w.gear; if (!g) return 0; const c = w.clubs[w.userClub]; let rev = 0;
    const products=g.extra.filter(x=>x.custom&&Number.isFinite(x.price)&&x.price>0),market=Math.min(12000,Math.max(0,Math.round((c.fans||20000)/6500*(c.reputation/60)))),weights=products.map(P=>Math.pow(150/P.price,.9)),sum=weights.reduce((a,b)=>a+b,0)||1;
    for (const [i,P] of products.entries()) {
      const demand=Math.floor(market*weights[i]/sum);
      const units = Math.max(0, demand); P.sales += units;
      const r = units * (P.price - P.unitCost); rev += r;
    }
    if (rev) { c.money += rev; NX.Club.book(c, 'income', 'merch', rev); }
    return rev;
  }
  function brandGrowth(w, rng) {
    const g = w.gear; if (!g) return [];
    const ups = [];
    for (const [id, b] of Object.entries(g.brands)) {
      const chance = 0.08 + Math.min(0.3, b.sales / 400);
      if (b.lv < 5 && rng.chance(chance)) { b.lv++; ups.push(id); b.sales = 0;
        const B = D().BRANDS.find(x => x.id === id); const pid = 'grow_' + id + '_' + b.lv;
        const arch = rng.pick(['speed', 'striker', 'control', 'creator', 'defender']); const A = D().ARCH[arch];
        g.extra.push({ id: pid, real: false, brand: id, series: B.name, model: `${B.name} Lv${b.lv} ${['新秀', '进阶', '专业', '旗舰', '传奇'][b.lv - 1]}`, year: w.year, arch, tier: b.lv >= 4 ? 'Elite' : 'Pro', stats: A.s.map(v => Math.round(v * (0.3 + b.lv * 0.15))), rating: 40 + b.lv * 11, price: [10, 40, 90, 180, 320][b.lv - 1], comfort: A.comfort, weight: A.weight, grip: A.grip, dur: A.dur, soles: ['FG', 'AG', 'MG'], colors: [[B.name + '新配色', ...B.colors]], rarity: b.lv >= 4 ? 'epic' : 'rare', special: null, desc: `${B.name} 成长到第 ${b.lv} 级后推出的新系列。` });
        w.gear._cat = null;
      }
    }
    return ups;
  }
  // 每周：配送 → 训练磨损 → 自动补充 → 赞助结算 → 联名销售 → 随机限量发售
  function weekly(w, rng) {
    if (!w.gear) return;
    const g = w.gear; const msgs = tickOrders(w);
    for (const p of squadOf(w)) wear(w, p.id, 1); // 训练磨损
    const low = squadOf(w).filter(p => { const it = itemOf(w, p); return it && it.dur > 0 && it.dur < 20 && !it.warned; });
    if (low.length) { low.forEach(p => { itemOf(w, p).warned = true; }); w.inbox.unshift({ id: 'gearlow' + wk(w) + '_' + (++g.seq), type: 'info', y: w.year, wk: w.week, title: `装备管理员：${low.length} 双球鞋耐久度不足 20%`, body: low.map(p => p.name).join('、') + (g.auto ? '。已开启自动补充，损坏前会自动更换。' : '。请维修或更换。') }); }
    autoReplenish(w); sponsorWeek(w); customSales(w);
    if (rng.chance(0.18)) { const P = release(w, rng); NX.News.add(w, 'transfer', `FOOTLOOP 限量发售：${P.model}`, `限量 ${P.limited} 双，售价 €${P.price}。`, {}); g.lastRelease = P.id; }
    // 二手市场：每周补充几件其他用户挂出的二手鞋
    if (g.used.length < 12) for (let i = 0; i < 3; i++) { const P = rng.pick(Object.values(CAT).filter(P => !P.vault)); g.used.push({ iid: 'u' + (++g.seq), sku: P.id, sole: P.soles[0], color: 0, size: rng.int(38, 47), dur: rng.int(35, 90), price: Math.round(P.price * rng.int(30, 60)) / 100, seller: rng.pick(['周日联赛之王', '学生党', '球鞋收藏家', '穿错鞋的人']), repairs: rng.int(0, 2) }); }
    return msgs;
  }
  function buyUsed(w, idx, pid) {
    const g = init(w); const u = g.used[idx]; const c = w.clubs[w.userClub];
    if (!u) return { ok: false, why: '商品已售出' }; if (pid && (prod(w, u.sku)?.displayOnly || w.players[pid]?.club !== w.userClub)) return { ok: false, why: '不能为该球员购买此商品' }; if (c.money < u.price) return { ok: false, why: '资金不足' };
    c.money -= u.price; NX.Club.book(c, 'expense', 'equipment', u.price); g.used.splice(idx, 1);
    const it = newItem(w, u.sku, { sole: u.sole, size: pid ? shoeSize(w.players[pid]) : u.size, dur: u.dur, used: true, price: u.price }); it.repairs = u.repairs || 0;
    if (pid) equip(w, pid, it.iid);
    return { ok: true, item: it };
  }
  NX.Gear = { recommend, MAINS, MAIN_CN, SHIP, catalog, prod, init, newItem, stockOf, priceOf, addToCart, cartTotal, checkout, deliver, tickOrders, equip, unequip, itemOf, bonus, geared, mainsWithGear, wear, repair, sell, sellValue, returnItem, gift, autoBest, autoReplenish, seedStarter, savePlan, applyPlan, release, sponsorOffers, signSponsor, sponsorWeek, designCustom, customSales, brandGrowth, weekly, buyUsed, shoeSize, brandPref, pitchOf, aiBoot };
})(globalThis.NX = globalThis.NX || {});
