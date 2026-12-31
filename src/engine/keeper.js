// 门将独立 AI：动态站位 / 状态机 / 足球轨迹预测扑救 / 出击判断 / 单刀 / 传中处理 / 出球
// 六项门将属性全部参与计算：扑救=覆盖范围与飞扑速度  反应=反应延迟  手控球=接球稳定/脱手  站位=站位误差  出击=出击判断与单刀  开球=出球质量
// 公平性：门将只在“反应延迟”之后根据足球的实际轨迹行动；射门落点由射手的随机误差决定，门将不能预读结果。
(function (NX) {
  'use strict';
  const { clamp, sigmoid } = NX.U;
  const MG = NX.MG;
  const L = 105, W = 68, HALF_GOAL = 3.66, BAR = 2.44;
  const STATES = { alert: '常规警戒', adjust: '调整站位', set: '扑救准备', diveL: '左侧扑救', diveR: '右侧扑救', diveHigh: '高空扑救', diveLow: '低空扑救', rush: '主动出击', oneOnOne: '单刀封堵', claim: '接高空传中', hold: '持球保护', second: '扑救后的二次反应', recover: '回撤球门', build: '后场组织', throw: '手抛球', clear: '大脚解围', punch: '拳击解围' };
  const g = (m, k) => (m.ref.sub[k] || 50) * (0.85 + 0.15 * Math.min(1, m.stamina / 60));
  const mod = (S, m, k) => NX.Skills.mod(S, m, k);
  function setState(S, gk, st, dur, reason) {
    const k = gk.kst || (gk.kst = { log: [] });
    if (k.state !== st) k.log.push({ t: +S.clock.toFixed(1), st, reason }), k.log.length > 30 && k.log.shift();
    k.state = st; k.since = S.clock; k.until = S.clock + (dur || 0); k.reason = reason || '';
  }
  // ---------------- 动态站位 ----------------
  function idealPosition(S, gk) {
    const t = gk.team, gx = MG.goalX(1 - t) === 0 ? 0 : L; // 本方球门
    const own = t === 0 ? 0 : L, dir = t === 0 ? 1 : -1;
    const bx = S.ball.x, by = S.ball.y;
    const c = NX.Match.carrier(S);
    const T = S.teams[t];
    if (S.poss === t) {
      // 本方控球：前移提供回传线路；足球在本方危险区域时不离门太远
      const bp = MG.prog(t, bx);
      const depth = clamp(4 + (bp - 20) * 0.18 + (gk.prof ? gk.prof.sweeper * 4 : 0), 3, 18);
      return { x: own + dir * depth, y: W / 2 + (by - W / 2) * 0.15, state: 'build', reason: '本方控球，前移提供回传选择' };
    }
    const d = Math.hypot(bx - own, by - W / 2);
    // 角平分线：足球与两门柱夹角的平分方向
    const a1 = Math.atan2(W / 2 - HALF_GOAL - by, own - bx), a2 = Math.atan2(W / 2 + HALF_GOAL - by, own - bx);
    let bis = (a1 + a2) / 2; if (Math.abs(a1 - a2) > Math.PI) bis += Math.PI;
    let depth;
    const line = NX.Brain ? NX.Brain.lineHeight(S, t) : 25;
    const shooterLsh = c ? (c.ref.sub.lsh || 50) : 50;
    let state = 'alert', reason = '对方在禁区外组织进攻，保持准备距离';
    if (d > 40) { depth = clamp(4 + (line - 20) * 0.25 + (gk.prof ? gk.prof.sweeper * 5 : 0), 3, 20); reason = '足球距离较远，根据防线高度前顶，准备处理身后球'; }
    else if (d > 22) { depth = 3.2 - (shooterLsh > 75 ? 0.8 : 0); state = 'adjust'; reason = shooterLsh > 75 ? '对手具备远射能力，避免站位过于靠前（防吊射）' : '封堵射门角度'; }
    else { depth = clamp(1 + d * 0.11, 1, 3); state = 'set'; reason = '对手进入危险区域，缩小射门角度准备扑救'; }
    // 单刀：持球人在禁区内且与球门之间无防守球员
    if (c && c.team !== t && MG.inBox(c.team, c.x, c.y) && NX.Skills.TRIG.oneOnOne(S, c)) {
      const out = g(gk, 'out') + mod(S, gk, 'oneOnOne');
      depth = clamp(Math.min(d - 3.5, 2 + out * 0.06), 1.5, 9); state = 'oneOnOne'; reason = '面对单刀：前出缩小角度并扩大防守面积';
    }
    let x = bx + Math.cos(bis) * (d - depth), y = by + Math.sin(bis) * (d - depth);
    if (Math.abs(x - own) > depth + 0.5 || d <= depth) { x = own + dir * depth; y = W / 2 + (by - W / 2) * 0.25; }
    // 站位误差：站位属性越低误差越大（按时间片稳定，不抖动）
    const err = (100 - g(gk, 'gpo') - mod(S, gk, 'gkPos') * 3) / 100 * 1.4;
    const n = Math.sin(NX.hashStr(gk.id + Math.floor(S.clock / 6)) % 628 / 100);
    y += n * Math.max(0, err);
    return { x: clamp(x, own === 0 ? 0.3 : L - 30, own === 0 ? 30 : L - 0.3), y: clamp(y, W / 2 - 9, W / 2 + 9), state, reason };
  }
  function position(S, gk, dt) {
    const k = gk.kst || setState(S, gk, 'alert', 0, '开赛') || gk.kst;
    if (k.state === 'recover' && S.clock < k.until) { /* 出击失败后回撤 */ }
    const ip = gk.gkHold && S.clock < gk.gkHold.until ? { x: gk.gkHold.x, y: gk.gkHold.y, state: (gk.kst && gk.kst.state) || 'adjust', reason: '执行玩家站位指令' } : idealPosition(S, gk);
    const v = 4.2 + g(gk, 'out') * 0.02;
    const d = Math.hypot(ip.x - gk.x, ip.y - gk.y);
    if (!k.state || (k.state !== ip.state && !(k.state === 'recover' && S.clock < k.until))) setState(S, gk, ip.state, 0, ip.reason);
    else if (k.state === 'recover' && d < 1) setState(S, gk, ip.state, 0, '回到合理位置');
    if (d < (k.state === 'set' || k.state === 'oneOnOne' ? 0.2 : 0.7)) return; // 站位死区：远距离时不随足球左右抖动
    const step = Math.min(d, v * dt);
    const fx = gk.x, fy = gk.y;
    gk.x += (ip.x - gk.x) / d * step; gk.y += (ip.y - gk.y) / d * step;
    gk.plan = { beh: 'keeper', cn: STATES[gk.kst.state], reason: gk.kst.reason, target: { x: ip.x, y: ip.y }, since: gk.kst.since, until: S.clock + 1 };
    if (!S.fast) S.anim.push({ t: 'move', id: gk.id, fx, fy, x: gk.x, y: gk.y, at: S.tickAt || 0, dur: Math.min(dt, Math.max(0.2, step / v)), auto: true });
  }
  // ---------------- 射门：轨迹、扑救模型 ----------------
  function shotSetup(S, sh, gk, opts) {
    const t = sh.team, gx = MG.goalX(t);
    const d = MG.goalDist(t, sh.x, sh.y);
    const sk = opts.sk;
    // 射手选择目标：远离门将覆盖的一侧
    const gy = gk ? gk.y : W / 2;
    const leftGap = Math.abs(gy - (W / 2 - HALF_GOAL)), rightGap = Math.abs((W / 2 + HALF_GOAL) - gy);
    const side = opts.side != null ? opts.side : (leftGap > rightGap ? -1 : 1);
    const inside = 0.5 + (100 - sk) / 100 * 1.5 + (opts.pressed ? 0.4 : 0); // 射门能力越低，瞄准点离门柱越远（更靠近门将）
    const aimY = W / 2 + side * (HALF_GOAL - inside);
    const high = opts.high != null ? opts.high : (opts.header ? false : sk > 70 && d > 12);
    const aimZ = opts.chip ? 1.9 : high ? 1.75 : 0.35;
    const sigma = Math.max(0.35, d * (0.05 + (100 - sk) / 100 * 0.13) * (opts.header ? 1.35 : 1) * (opts.chip ? 1.2 : 1)) * (opts.acc || 1);
    const sigmaZ = Math.max(0.15, d * (0.02 + (100 - sk) / 100 * 0.05));
    const v = opts.chip ? 12 : opts.header ? 15 + (sh.ref.sub.hea || 50) * 0.08 : 15 + (sh.ref.sub.pow || 50) * 0.17 - Math.max(0, d - 25) * 0.1;
    return { gx, d, aimY, aimZ, sigma, sigmaZ, v: v * (opts.power || 1), side };
  }
  function reactionTime(S, gk, sh, extra) {
    let r = 0.21 + (100 - g(gk, 'ref')) * 0.0032 - mod(S, gk, 'reflex') * 0.01;
    // 视野遮挡：射门线路上门将前方的球员
    const own = MG.goalX(sh.team);
    for (const o of NX.Match.onPitch(S, 0).concat(NX.Match.onPitch(S, 1))) { if (o === gk || o === sh) continue; const s = NX.U.segDist(o, sh, { x: own, y: gk.y }); if (s.d < 1.1 && s.t > 0.15 && s.t < 0.9) r += 0.06; }
    if (gk.stamina < 40) r += 0.05;
    return clamp(r + (extra || 0), 0.12, 0.8);
  }
  // 给定实际落点，计算扑救结果（纯几何/时间判定 + 属性）
  function saveChance(S, gk, sh, pt, setup, r) {
    // 门将相对射门轨迹的最近点（适用于任何角度，包括底线附近的小角度射门）
    const own = setup.gx, sx = sh.x, sy = sh.y;
    const ex = own, ey = pt.y, dx = ex - sx, dy = ey - sy, len2 = dx * dx + dy * dy || 1;
    const s = clamp(((gk.x - sx) * dx + (gk.y - sy) * dy) / len2, 0, 1);
    const px = sx + dx * s, yi = sy + dy * s, zi = pt.z * (0.6 + 0.4 * s);
    const tPlane = Math.hypot(px - sx, yi - sy) / setup.v;
    const avail = tPlane - r;
    const lateral = Math.hypot(gk.x - px, gk.y - yi), vert = Math.max(0, zi - 2.0);
    const R0 = 1.0 + mod(S, gk, 'reach') * 0.1, R1 = 1.15 + g(gk, 'div') * 0.012 + mod(S, gk, 'reach') * 0.1;
    const vd = 3.6 + g(gk, 'div') * 0.032;
    const skill = (g(gk, 'div') * 0.4 + g(gk, 'ref') * 0.35 + g(gk, 'gpo') * 0.25) + mod(S, gk, 'save');
    const need = Math.hypot(Math.max(0, lateral - R0), vert * 0.8);
    let margin;
    if (need <= 0) margin = avail + 0.3;
    else margin = avail - need / vd - (need > R1 ? (need - R1) / 2.2 : 0);
    const close = setup.d < 7 ? clamp((g(gk, 'out') + mod(S, gk, 'oneOnOne') * 3 - 70) / 90, -0.3, 0.3) : 0; // 近距离：出击/单刀能力只做温和修正
    const p = clamp(sigmoid(margin * 6.5 + (skill - 72) / 26 + close + (NX.TUNE.gk0 || 0)), 0.02, 0.97);
    return { p, margin, lateral, yi, zi, tPlane, need, px };
  }
  // 射门结果（onTarget 由射手精度决定；门将只对实际轨迹做出反应）
  function shotPoint(S, setup, onTarget) {
    const r = S.rng;
    if (onTarget) {
      const ty = clamp(setup.aimY + r.normal(0, setup.sigma * 0.6), W / 2 - HALF_GOAL + 0.12, W / 2 + HALF_GOAL - 0.12);
      const tz = clamp(setup.aimZ + r.normal(0, setup.sigmaZ), 0.05, BAR - 0.1);
      return { y: ty, z: tz };
    }
    // 偏出：门柱附近 / 横梁上方 / 明显偏出
    const side = r.chance(0.5) ? 1 : -1, u = r.next();
    if (u < 0.1) return { y: W / 2 + side * (HALF_GOAL + 0.05), z: r.float(0.3, 2.2), post: true };
    if (u < 0.16) return { y: W / 2 + r.float(-3, 3), z: BAR + 0.04, post: true, bar: true };
    if (u < 0.45) return { y: W / 2 + r.float(-3.4, 3.4), z: r.float(2.6, 4.5) };
    return { y: W / 2 + side * r.float(HALF_GOAL + 0.3, HALF_GOAL + 5), z: r.float(0.2, 2) };
  }
  function resolveShot(S, sh, gk, opts, onTarget) {
    const r = S.rng;
    const setup = shotSetup(S, sh, gk, opts);
    const pt = shotPoint(S, setup, onTarget);
    const out = { setup, target: pt, react: 0, result: null, gkTo: null, T: setup.d / setup.v };
    if (!onTarget) {
      out.result = pt.post ? 'post' : 'miss';
      if (gk) { out.gkTo = { x: gk.x, y: gk.y + clamp(pt.y - gk.y, -1.2, 1.2) * 0.5 }; setState(S, gk, 'set', 0.5, pt.post ? '球击中门框' : '判断射门偏出球门，不做无谓扑救'); }
      return out;
    }
    if (!gk) { out.result = 'goal'; return out; }
    out.react = reactionTime(S, gk, sh, (opts.deflected ? 0.15 : 0) + (opts.extraReact || 0) + (opts.curl || 0));
    // 玩家手动扑救：射门前选择的方向/高度（看不到结果）。猜对 → 更早启动；猜错 → 需要重新调整
    if (opts.guess) { const zy = pt.y < W / 2 - 1.2 ? 'L' : pt.y > W / 2 + 1.2 ? 'R' : 'C'; const zh = pt.z > 1.3 ? 'H' : 'L'; const sideOK = opts.guess.side === zy, hOK = !opts.guess.h || opts.guess.h === zh; const gy = gk.team === 0 ? zy : zy; void gy; if (sideOK) out.react = Math.max(0.1, out.react - (hOK ? 0.1 : 0.05)); else out.react += 0.14; out.guessHit = sideOK; setState(S, gk, 'set', 0.3, sideOK ? '玩家判断正确，提前启动' : '玩家判断方向错误'); }
    if (opts.chip) {
      const depth = Math.abs(gk.x - setup.gx);
      const pSave = chipSave(gk, depth);
      if (r.chance(pSave)) { out.result = 'catch'; out.gkTo = { x: setup.gx + (gk.x - setup.gx) * 0.3, y: pt.y }; setState(S, gk, 'diveHigh', 0.8, '及时回撤，跃起摘下吊射'); }
      else { out.result = 'goal'; out.gkTo = { x: setup.gx + (gk.x - setup.gx) * 0.5, y: pt.y }; setState(S, gk, 'recover', 1, '被吊射越过头顶'); }
      return out;
    }
    const sc = saveChance(S, gk, sh, pt, setup, out.react);
    out.save = sc;
    const kind = sc.need <= 0 ? 'set' : pt.z > 1.6 ? 'diveHigh' : pt.z < 0.5 ? 'diveLow' : sc.yi < gk.y ? 'diveL' : 'diveR';
    out.dive = kind;
    out.gkTo = { x: gk.x + (setup.gx - gk.x) * 0.1, y: gk.y + clamp(sc.yi - gk.y, -3.4, 3.4) };
    if (!r.chance(sc.p)) { out.result = 'goal'; setState(S, gk, kind, 0.8, sc.margin < -0.3 ? '射门角度太刁，鞭长莫及' : '奋力扑救但差之毫厘'); return out; }
    const catchP = clamp(sigmoid((g(gk, 'han') - 60) / 12 - (setup.v - 22) / 7 - (sc.need > 0 ? 0.9 : 0) - (S.weather && S.weather.id === 'rain' ? 0.6 : 0) + mod(S, gk, 'save') * 0.03), 0.04, 0.95);
    if (r.chance(catchP)) { out.result = 'catch'; setState(S, gk, kind === 'set' ? 'hold' : kind, 0.8, kind === 'set' ? '站位到位，稳稳接住' : '飞身扑救并将球抱住'); return out; }
    const u = r.next();
    const fumble = clamp((72 - g(gk, 'han')) / 180, 0.02, 0.2);
    if (u < fumble) { out.result = 'fumble'; setState(S, gk, 'second', 1, '扑救脱手，准备二次反应'); }
    else if (pt.z > 1.9 && u < 0.55) { out.result = 'tipOver'; setState(S, gk, 'diveHigh', 0.8, '单手将球托出横梁'); }
    else if (u < 0.6) { out.result = 'parryWide'; setState(S, gk, kind, 0.8, '将球扑出底线'); }
    else if (u < 0.8) { out.result = 'parrySide'; setState(S, gk, kind, 0.8, '将球扑向边路安全区域'); }
    else { out.result = 'parryDanger'; setState(S, gk, 'second', 1, '扑救后球落在危险区域'); }
    return out;
  }
  function chipSave(gk, depth) { const back = (depth - 4) / (2.5 + g(gk, 'gpo') * 0.02); return clamp(sigmoid(-back * 1.4 + 0.3) * 0.9, 0.05, 0.9); }
  // 射正条件下的进球概率（AI/预览估计；对代表性落点取期望，不使用本次随机结果）
  function estimate(S, sh, gk, opts) {
    const setup = shotSetup(S, sh, gk, opts);
    if (!gk) return { pG: 1, setup, react: 0 };
    const r = reactionTime(S, gk, sh, 0);
    if (opts.chip) return { pG: 1 - chipSave(gk, Math.abs(gk.x - setup.gx)), setup, react: r };
    const ks = [-1.3, -0.5, 0.3, 1.0], wts = [0.2, 0.3, 0.3, 0.2];
    let pG = 0;
    ks.forEach((k, i) => {
      const y = clamp(setup.aimY + k * setup.sigma * 0.6, W / 2 - HALF_GOAL + 0.12, W / 2 + HALF_GOAL - 0.12);
      pG += wts[i] * (1 - saveChance(S, gk, sh, { y, z: setup.aimZ }, setup, r).p);
    });
    return { pG, setup, react: r };
  }
  // ---------------- 出击判断 ----------------
  function sweepDecision(S, gk, pt, tAttacker) {
    const own = MG.goalX(1 - gk.team) === 0 ? 0 : L;
    const dGoal = Math.abs(pt.x - (gk.team === 0 ? 0 : L));
    const inBox = MG.inOwnBox(gk.team, pt.x, pt.y);
    const sweeper = gk.prof ? gk.prof.sweeper : 0;
    const maxRange = inBox ? 99 : 16 + sweeper * 12 + mod(S, gk, 'sweep') * 0.6;
    if (dGoal > maxRange + 16.5) return { go: false, reason: '足球距离球门太远，不出击' };
    const v = 5.2 + g(gk, 'out') * 0.025 + mod(S, gk, 'sweep') * 0.05;
    const react = 0.25 + (100 - g(gk, 'out')) * 0.003;
    const tGK = react + Math.hypot(pt.x - gk.x, pt.y - gk.y) / v;
    const caution = 0.35 - sweeper * 0.15 - (g(gk, 'out') - 60) / 200;
    const go = tGK + caution < tAttacker;
    return { go, tGK, margin: tAttacker - tGK, inBox, reason: go ? (inBox ? '判断能先于对手拿到球，果断出击' : '冲出禁区用脚解围身后球') : '对手会先到球，保持站位' };
  }
  // ---------------- 传中 / 角球 ----------------
  function crossDecision(S, gk, land, attackersNear, defendersNear) {
    if (!MG.inOwnBox(gk.team, land.x, land.y)) return { act: 'stay', reason: '落点在禁区外，留在门线' };
    const reach = 4.2 + g(gk, 'out') * 0.025 + mod(S, gk, 'aerial') * 0.15 + (gk.prof ? (gk.prof.claim - 1) * 1.5 : 0);
    const d = Math.hypot(land.x - gk.x, land.y - gk.y);
    if (d > reach) return { act: 'stay', reason: '落点超出出击范围，指挥后卫争顶' };
    const traffic = attackersNear + defendersNear * 0.5;
    const catchP = clamp(sigmoid((g(gk, 'han') - 60) / 14 - traffic * 0.45 - d / reach + 0.9 + mod(S, gk, 'aerial') * 0.05), 0.1, 0.95);
    if (traffic >= 3) return { act: 'punch', p: clamp(catchP + 0.15, 0, 0.95), reason: '禁区人群密集，选择拳击解围' };
    return { act: 'claim', p: catchP, reason: '判断能够控制落点，出击接球' };
  }
  // ---------------- 出球 ----------------
  function distribute(S, gk) {
    const t = gk.team, mates = NX.Match.onPitch(S, t).filter(m => m !== gk);
    const press = m => NX.MG.nearestOpp(S, m).d;
    const opts = [];
    const loop = (S.gkLoop || 0) >= 2;
    const kic = g(gk, 'kic') + mod(S, gk, 'kickDist') * 2;
    for (const m of mates) {
      const d = Math.hypot(m.x - gk.x, m.y - gk.y), pr = press(m), prog = MG.prog(t, m.x);
      const kind = NX.Match.passKind(S, gk, m.x, m.y);
      const c = NX.Match.calcPass(S, gk, m.x, m.y, kind, m, null);
      if(c.offside)continue;
      let v = c.p * (0.2 + prog / 105 * 0.6) - (1 - c.p) * (prog < 35 ? 0.9 : 0.3);
      let label = d < 32 ? '短传' : '长传';
      if (pr < 6 && prog < 35) v -= 0.4; // 不传给被逼抢的后卫
      if (m.id===S.assistCand && pr<9) v-=.18;
      if (pr>7 && prog>23 && c.p>.75 && Math.abs(m.y-34)>14) v+=.08;
      if (S.minute>=78 && S.teams[t].score<S.teams[1-t].score && prog>40 && c.p>.5) v+=.13;
      if (loop && prog < 30) v -= 1;      // 防止门将与后卫无限回传
      if (d < 35 && pr > 10 && prog > 30 && S.possSince > S.clock - 4) { v += 0.15; label = '快速手抛球'; }
      if (kind !== 'pass') v += (kic - 65) / 150 + (gk.prof ? (gk.prof.distLong - 1) * 0.15 : 0);
      opts.push({ m, v, label, p: c.p, kind });
    }
    opts.sort((a, b) => b.v - a.v);
    const best = opts[0];
    const pressed = press(gk) < 7;
    if ((!best || best.v < -0.1) && pressed) {
      const tgt = mates.slice().sort((a, b) => MG.prog(t, b.x) - MG.prog(t, a.x))[0]; if (!tgt) return { type: 'end' };
      setState(S, gk, 'clear', 0.5, '高压逼抢下没有安全选择，大脚解围');
      return { type: 'pass', from: gk.id, to: tgt.id, label: '大脚解围', opts };
    }
    if (!best) return { type: 'end' };
    setState(S, gk, best.label === '快速手抛球' ? 'throw' : 'build', 0.5, `${best.label}给 ${best.m.ref.short}（成功率 ${Math.round(best.p * 100)}%）`);
    return { type: 'pass', from: gk.id, to: best.m.id, label: best.label, opts };
  }
  // ---------------- 点球 ----------------
  function penalty(S, kicker, gk, dir, kickSkill, forced) {
    const r = S.rng;
    // 门将在射门前做出判断（依据射手习惯与心理战技能），不能看到结果
    const hist = S.penHist || (S.penHist = {}); const h = hist[kicker.ref.id] || [1, 1, 1];
    const tot = h[0] + h[1] + h[2];
    const read = clamp((g(gk, 'gpo') - 50) / 100 + mod(S, gk, 'penSave') * 0.04, 0, 0.6);
    const w = [0, 1, 2].map(i => (i === 1 ? 0.6 : 1) * (1 - read) + read * h[i] / tot * 3);
    const gkDir = forced != null ? forced : r.weighted([0, 1, 2], i => w[i]);
    h[dir]++; hist[kicker.ref.id] = h;
    let p = clamp(sigmoid((kickSkill - (g(gk, 'div') * 0.5 + g(gk, 'ref') * 0.5) * 0.8) / 12 + 1.1 - mod(S, gk, 'penSave') * 0.05), 0.45, 0.95);
    if (gkDir === dir) p *= dir === 1 ? 0.35 : 0.55; else p = Math.min(0.97, p + 0.1);
    return { gkDir, p };
  }
  NX.Keeper = { STATES, position, idealPosition, resolveShot, shotSetup, estimate, saveChance, reactionTime, sweepDecision, crossDecision, distribute, penalty, setState };
})(globalThis.NX = globalThis.NX || {});
