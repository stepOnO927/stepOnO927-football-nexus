// 传奇拍卖模式：公开竞拍 / 密封报价 / 盲拍，支持本地多人与 AI 竞拍者
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const M = NX.M;
  const NEED = { G: 1, D: 4, M: 4, A: 2 };
  function create(opts) {
    const s = Object.assign({ seed: 'auction', participants: [{ name: '玩家', human: true }, { name: 'AI·NOVA', human: false }, { name: 'AI·TITAN', human: false }, { name: 'AI·ECLIPSE', human: false }], budget: 200e6, squadSize: 14, startPrice: 1e6, increment: 1e6, mode: 'open', difficulty: 'easy', pool: 'mixed' }, opts);
    s.squadSize = clamp(s.squadSize | 0, 11, 23);
    const rng = new NX.RNG('auc:' + s.seed);
    const w = { players: {}, nextId: 1, year: 2026, _names: new Set(), _clubNames: new Set(), settings: {} };
    const pool = [];
    const n = Math.ceil(s.participants.length * s.squadSize * 1.45) + 4;
    const used = new Set();
    const reals = rng.shuffle(NX.REAL.players.slice());
    const pickReal = () => { while (reals.length) { const e = reals.pop(); if (used.has(e.person)) continue; used.add(e.person); return NX.World.makeReal(w, rng, e); } return null; };
    const orig = (minO, maxO, young) => { const pos = rng.pick(NX.World.SQUAD_TEMPLATE); return NX.World.genPlayer(w, rng, { pos, ovr: rng.int(minO, maxO), age: young ? rng.int(16, 20) : rng.int(20, 33), wonderChance: young ? 0.25 : 0.02 }); };
    for (let i = 0; i < n; i++) {
      let p;
      if (s.pool === 'legend') p = rng.chance(0.65) ? pickReal() : orig(84, 95);
      else if (s.pool === 'original') p = orig(62, 93);
      else if (s.pool === 'youth') p = orig(50, 72, true);
      else p = rng.chance(0.35) ? pickReal() : orig(60, 92);
      if (!p) p = orig(65, 90);
      pool.push(p);
    }
    // 保证每队至少能凑齐门将
    const gks = pool.filter(p => p.pos === 'GK').length;
    for (let i = gks; i < s.participants.length + 1; i++) { const p = NX.World.genPlayer(w, rng, { pos: 'GK', ovr: rng.int(70, 88), age: rng.int(22, 32) }); pool.push(p); }
    rng.shuffle(pool);
    if (s.pool === 'position') { const pos = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']; pool.sort((a, b) => pos.indexOf(a.pos) - pos.indexOf(b.pos)); }
    const A = { id: 'A' + NX.hashStr(s.seed), s, w, rngState: rng.s, teams: s.participants.map((p, i) => ({ name: p.name, human: !!p.human, budget: s.budget, squad: [], style: rng.pick(['attack', 'balanced', 'defense']), color: ['#33d1ff', '#ff4d5e', '#ffc845', '#a66bff', '#4cd964', '#ff8a3d'][i % 6] })),
      lots: pool.map(p => p.id), lotIdx: -1, cur: null, log: [], done: false, unsold: [] };
    nextLot(A);
    return A;
  }
  function rngOf(A) { const r = new NX.RNG(1); r.s = A.rngState >>> 0; return r; }
  const P = (A, id) => A.w.players[id];
  function need(A, ti) { return A.s.squadSize - A.teams[ti].squad.length; }
  function maxBid(A, ti) { const t = A.teams[ti]; const n = need(A, ti); if (n <= 0) return 0; return Math.max(0, t.budget - A.s.startPrice * (n - 1)); }
  function eligible(A, ti) { return need(A, ti) > 0 && maxBid(A, ti) >= A.s.startPrice; }
  function nextLot(A) {
    A.lotIdx++;
    const active = A.teams.map((t, i) => i).filter(i => eligible(A, i));
    if (A.lotIdx >= A.lots.length || active.length === 0) return finish(A);
    A.cur = { pid: A.lots[A.lotIdx], price: A.s.startPrice, leader: null, active, turn: active[A.lotIdx % active.length], round: 0, sealed: {} };
    if (active.length === 1) { // 只剩一队：以起拍价直接成交
      const ti = active[0]; A.cur.leader = ti; return sell(A);
    }
  }
  function minNext(A) { return A.cur.leader == null ? A.s.startPrice : A.cur.price + A.s.increment; }
  function canBid(A, ti, amt) {
    if (A.done || !A.cur) return { ok: false, why: '拍卖已结束' };
    if (A.s.mode === 'sealed') return { ok: false, why: '密封模式请提交报价' };
    if (A.cur.turn !== ti) return { ok: false, why: '还没轮到你' };
    if (!A.cur.active.includes(ti)) return { ok: false, why: '你已放弃本件拍品' };
    if (!Number.isFinite(amt) || amt < minNext(A)) return { ok: false, why: `出价至少 ${NX.U.money(minNext(A))}` };
    if (amt > maxBid(A, ti)) return { ok: false, why: `超出可用预算（需为剩余阵容位保留起拍价），最多 ${NX.U.money(maxBid(A, ti))}` };
    if (A.cur.leader === ti) return { ok: false, why: '你已是最高出价者' };
    return { ok: true };
  }
  function advance(A) {
    const c = A.cur; c.round++;
    if (c.round > 400) return closeLot(A);
    const act = c.active;
    if (c.leader != null && act.length === 1 && act[0] === c.leader) return closeLot(A);
    if (act.length === 0) return closeLot(A);
    let idx = act.indexOf(c.turn);
    for (let k = 1; k <= act.length; k++) { const nx = act[(idx + k) % act.length]; if (nx !== c.leader || act.length === 1) { c.turn = nx; break; } }
    if (c.leader != null && act.every(i => i === c.leader)) return closeLot(A);
  }
  function bid(A, ti, amt) {
    amt = Math.round(amt);
    const ok = canBid(A, ti, amt); if (!ok.ok) return ok;
    A.cur.price = amt; A.cur.leader = ti;
    A.log.unshift(`${A.teams[ti].name} 出价 ${NX.U.money(amt)} 竞拍 ${P(A, A.cur.pid).name}`);
    advance(A); return { ok: true };
  }
  function pass(A, ti) {
    if (A.done || !A.cur || A.cur.turn !== ti || A.s.mode === 'sealed') return { ok: false };
    A.cur.active = A.cur.active.filter(i => i !== ti);
    A.log.unshift(`${A.teams[ti].name} 放弃`);
    const c = A.cur;
    if (c.active.length === 0 || (c.leader != null && c.active.length === 1 && c.active[0] === c.leader)) { closeLot(A); return { ok: true }; }
    if (c.leader == null && c.active.length === 0) { closeLot(A); return { ok: true }; }
    advance(A); return { ok: true };
  }
  function submitSealed(A, ti, amt) {
    if (A.s.mode !== 'sealed' || A.done) return { ok: false };
    amt = Math.round(amt || 0);
    if (amt !== 0 && (amt < A.s.startPrice || amt > maxBid(A, ti))) return { ok: false, why: `报价需在 ${NX.U.money(A.s.startPrice)} 至 ${NX.U.money(maxBid(A, ti))} 之间（0 表示放弃）` };
    if (!A.cur.active.includes(ti)) return { ok: false, why: '无法参与' };
    A.cur.sealed[ti] = amt;
    if (A.cur.active.every(i => A.cur.sealed[i] != null)) {
      let best = null, bv = 0;
      for (const i of A.cur.active) { const v = A.cur.sealed[i]; if (v > bv) { bv = v; best = i; } }
      A.log.unshift('密封报价揭晓：' + A.cur.active.map(i => `${A.teams[i].name} ${A.cur.sealed[i] ? NX.U.money(A.cur.sealed[i]) : '放弃'}`).join('，'));
      if (best != null) { A.cur.leader = best; A.cur.price = bv; }
      closeLot(A);
    }
    return { ok: true };
  }
  function closeLot(A) { if (A.cur.leader != null) return sell(A); A.unsold.push(A.cur.pid); A.log.unshift(`${P(A, A.cur.pid).name} 流拍`); nextLot(A); }
  function sell(A) {
    const c = A.cur, t = A.teams[c.leader];
    const price = Math.min(c.price, maxBid(A, c.leader));
    if (price < 0 || price > t.budget) { A.unsold.push(c.pid); return nextLot(A); }
    t.budget -= price; t.squad.push(c.pid);
    A.log.unshift(`✔ ${P(A, c.pid).name} 以 ${NX.U.money(price)} 加入 ${t.name}`);
    A.lastSale = { pid: c.pid, team: c.leader, price };
    nextLot(A);
  }
  function finish(A) {
    A.done = true; A.cur = null;
    const rng = rngOf(A);
    A.teams.forEach((t, ti) => {
      const fams = { G: 0, D: 0, M: 0, A: 0 }; t.squad.forEach(id => fams[M.FAMILY[P(A, id).pos]]++);
      const fill = [];
      if (fams.G < 1) fill.push('GK');
      while (t.squad.length + fill.length < 11) fill.push(rng.pick(['CB', 'CM', 'ST', 'LB', 'RB', 'CDM', 'LW', 'RW']));
      fill.forEach(pos => { const p = NX.World.genPlayer(A.w, rng, { pos, ovr: rng.int(50, 60), age: rng.int(20, 30) }); p.filler = true; t.squad.push(p.id); });
      if (fill.length) A.log.unshift(`${t.name} 阵容不足，系统补充 ${fill.length} 名替补级球员（明确标注为“补位”）`);
    });
    A.log.unshift('拍卖结束！');
    A.rngState = rng.s;
  }
  // ---- AI 竞拍决策 ----
  function valuation(A, ti, p) {
    const t = A.teams[ti];
    const unit = A.s.budget / (A.s.squadSize * 260);
    let v = A.s.startPrice + Math.pow(Math.max(0, p.ovr - 58), 2) * unit;
    if (A.s.pool === 'youth') v = A.s.startPrice + Math.pow(Math.max(0, p.pot - 70), 2) * unit * 1.2;
    const fam = M.FAMILY[p.pos];
    const have = t.squad.filter(id => M.FAMILY[P(A, id).pos] === fam).length;
    if (have < NEED[fam]) v *= 1.35; else if (have >= NEED[fam] + 1) v *= 0.45;
    if (fam === 'G' && have >= 1) v *= 0.3;
    const persons = new Set(t.squad.map(id => P(A, id).person).filter(Boolean));
    if (p.person && NX.REAL.BONDS.some(b => b.members.includes(p.person) && b.members.some(m => persons.has(m)))) v *= 1.3;
    if (t.style === 'attack' && fam === 'A') v *= 1.12; if (t.style === 'defense' && fam === 'D') v *= 1.12;
    const later = A.lots.slice(A.lotIdx + 1).map(id => P(A, id)).filter(x => M.FAMILY[x.pos] === fam && x.ovr >= p.ovr).length;
    if (later >= 3) v *= 0.85;
    // 对手行为：若对手预算充裕且与自己同需求，适度抬高心理价位
    const rivals = A.cur ? A.cur.active.filter(i => i !== ti && A.teams[i].budget > t.budget) : [];
    if (rivals.length && have < NEED[fam]) v *= 1.06;
    const rem = need(A, ti); if (rem <= 2) v *= 1.25;
    return Math.min(v, maxBid(A, ti));
  }
  function aiAct(A) {
    if (A.done || !A.cur) return false;
    const r = rngOf(A);
    if (A.s.mode === 'sealed') {
      let acted = false;
      for (const ti of A.cur.active) { if (A.teams[ti].human || A.cur.sealed[ti] != null) continue; const v = valuation(A, ti, P(A, A.cur.pid)); const b = v >= A.s.startPrice ? Math.round(v * r.float(0.55, 0.85) / 1e5) * 1e5 : 0; submitSealed(A, ti, Math.max(b >= A.s.startPrice ? b : 0, 0)); acted = true; if (A.done || !A.cur) break; }
      A.rngState = r.s; return acted;
    }
    const ti = A.cur.turn; if (A.teams[ti].human) return false;
    const p = P(A, A.cur.pid);
    const v = valuation(A, ti, p) * r.float(0.9, 1.1);
    const next = minNext(A);
    if (next <= v && next <= maxBid(A, ti)) { const jump = r.chance(0.25) ? A.s.increment * r.int(1, 3) : 0; bid(A, ti, Math.min(maxBid(A, ti), next + jump)); }
    else pass(A, ti);
    A.rngState = r.s; return true;
  }
  function runAI(A, max = 2000) { let n = 0; while (!A.done && n++ < max && aiAct(A)) { /* loop */ } return n; }
  // 拍卖队伍 → 比赛阵容
  function teamSpec(A, ti, ctrl) {
    const t = A.teams[ti];
    const club = { id: 'auc' + ti, name: t.name, short: t.name.replace(/[^A-Z]/g, '').slice(0, 3) || ('T' + ti), colors: [t.color, '#0a0f1e'], squad: t.squad.slice(), formation: '4-3-3', tactics: NX.Tactics.fromTemplate('balanced'), staff: {}, facilities: { training: 1, youth: 1 } };
    NX.Club.autoLineup(A.w, club);
    return NX.Club.teamSpec(A.w, club, ctrl);
  }
  // 知识挑战：按难度遮蔽信息
  function visible(A, p) {
    const d = A.s.difficulty;
    if (d === 'easy') return { level: 'full' };
    if (d === 'normal') return { level: 'partial', hide: M.mains(p).filter((_, i) => (NX.hashStr(p.id) >> i) % 2) .slice(0, 3) };
    return { level: 'clue', clues: [p.real ? `年代版本：${p.era} 赛季，效力 ${(NX.REAL.CLUBS[p.eraClub] || {}).name || NX.REAL.OTHER[p.eraClub] || p.eraClub}` : `原创球员，${p.age} 岁`, p.skills.length ? `拥有技能：${NX.Skills.get(p.skills[0]).name}` : '无独家技能', `惯用脚：${p.foot || '未知'}`] };
  }
  NX.Auction = { create, bid, pass, submitSealed, aiAct, runAI, maxBid, minNext, canBid, need, teamSpec, visible, valuation };
})(globalThis.NX = globalThis.NX || {});
