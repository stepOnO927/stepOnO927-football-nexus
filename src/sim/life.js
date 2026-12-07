// NEXUS LIFE（第一部分）：客场出行与酒店（游戏内虚构服务，不连接任何真实订票或支付系统）。
// 选择会真实影响：俱乐部支出、球员赛前体能、士气。未预订时由球队行政按“经济舱 + 普通酒店”自动安排。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const DIST = ['近途', '中途', '远途'];
  const TRANSPORT = {
    bus: { name: '球队大巴', cost: [18e3, 35e3, null], fit: [-4, -8, null], morale: 0 },
    economy: { name: '经济舱航班', cost: [45e3, 70e3, 110e3], fit: [-3, -4, -6], morale: 0 },
    business: { name: '商务舱航班', cost: [120e3, 180e3, 260e3], fit: [-1, -2, -3], morale: 1 },
    a380: { name: 'A380 头等舱', cost: [null, 250e3, 370e3], fit: [null, 1, 0], morale: 3 },
    charter: { name: '包机', cost: [260e3, 380e3, 520e3], fit: [0, 0, -1], morale: 3 },
  };
  const HOTEL = {
    brothers: { name: '兄弟旅馆', cost: 6e3, fit: -4, morale: -2 },
    basic: { name: '普通商务酒店', cost: 15e3, fit: -2, morale: -1 },
    good: { name: '高级酒店', cost: 55e3, fit: 0, morale: 0 },
    intercontinental: { name: '洲际酒店 · 球队套房', cost: 95e3, fit: 1, morale: 1 },
    luxury: { name: '顶级度假酒店（含康复中心）', cost: 140e3, fit: 1, morale: 2 },
  };
  function distance(w, f) { const a = w.clubs[f.home], b = w.clubs[f.away]; if (!a || !b) return 1; if (a.city && a.city === b.city) return 0; return NX.hashStr([a.id, b.id].sort().join('|')) % 3; }
  function quote(w, f, t, hId) {
    const d=distance(w,f),T=TRANSPORT[t],H=HOTEL[hId],club=w.clubs[f.away];
    if(!T||!H||T.cost[d]==null) return null;
    const travel=NX.Boss.benefit(club,t==='bus'?'ground':'air'),hotel=NX.Boss.benefit(club,'hotel');
    const cost=Math.round(T.cost[d]*(1-travel)+H.cost*(1-hotel));
    return {d,dist:DIST[d],cost,fit:T.fit[d]+H.fit,morale:T.morale+H.morale,t:T.name,h:H.name};
  }
  function upcoming(w, weeks = 8) { const out = []; for (let k = Math.max(1, w.week); k <= w.week + weeks; k++) for (const f of NX.Season.weekFixtures(w, k)) if ((f.home === w.userClub || f.away === w.userClub) && !w.season.played[f.key]) out.push(Object.assign({ week: k }, f)); return out; }
  function upcomingAway(w) { return upcoming(w).filter(f => f.away === w.userClub && !w.travel?.[f.key]?.applied); }
  function book(w, key, t, hId) {
    const f = upcoming(w, 12).find(x => x.key === key && x.away === w.userClub);
    if (!f) return { ok: false, why: '找不到这场客场比赛' };
    const q = quote(w, f, t, hId); if (!q) return { ok: false, why: '这个交通选项不适合该行程' };
    w.travel = w.travel || {};
    const old = w.travel[key]; const c = w.clubs[w.userClub];
    if(old?.src==='apps')return {ok:false,why:'请在航空/酒店App取消原预订后再更改'};
    if (old && old.applied) return { ok: false, why: '球队已经出发' };
    const refund = old ? old.cost : 0;
    if (c.money + refund < q.cost) return { ok: false, why: '资金不足' };
    c.money += refund - q.cost; NX.Club.book(c, 'expense', 'travel', q.cost - refund);
    w.travel[key] = { year:w.year,t, h: hId, cost: q.cost, fit: q.fit, morale: q.morale };
    return { ok: true, q };
  }
  // 比赛开始前调用（Season.matchSpec）：应用出行影响（只对玩家的客场比赛，且只应用一次）
  function apply(w, f) {
    if (f.away !== w.userClub || w.season.played[f.key]) return;
    w.travel = w.travel || {};
    let b = w.travel[f.key];
    const A = (w.collect && w.collect.assets) || {};
    if (!b && A.jet) { b = w.travel[f.key] = { t: 'charter', h: 'good', cost: 0, fit: 0, morale: 3, auto: true, asset: '专用飞机' }; } // 拍得的专用飞机：免费包机
    else if (!b && A.bus && distance(w, f) < 2) { b = w.travel[f.key] = { t: 'bus', h: 'good', cost: 0, fit: -2, morale: 1, auto: true, asset: '豪华球队大巴' }; }
    if (!b) { const r = book(w, f.key, distance(w, f) === 0 ? 'bus' : 'economy', 'basic'); b = r.ok ? w.travel[f.key] : null; if (b) b.auto = true; }
    if (!b || b.applied) return;
    NX.Travel?.preMatch(w,f);
    b.applied = true;
    const c = w.clubs[w.userClub];
    for (const id of c.squad) { const p = w.players[id]; if (!p) continue; p.fitness = clamp((p.fitness || 100) + b.fit, 20, 100); p.morale = clamp((p.morale || 70) + b.morale, 0, 100); }
    const keys = Object.keys(w.travel); if (keys.length > 60) for (const k of keys.slice(0, keys.length - 60)) delete w.travel[k];
  }
  NX.Life = { upcoming, TRANSPORT, HOTEL, DIST, distance, quote, book, apply, upcomingAway };
})(globalThis.NX = globalThis.NX || {});

