// 回合制比赛引擎（纯逻辑，不依赖任何渲染）。动画层只读取 S.anim / S.events。
(function (NX) {
  'use strict';
  const { clamp, sigmoid, dist, segDist } = NX.U; const U_clamp = clamp;
  const MG = NX.MG, Sk = NX.Skills;
  const L = 105, W = 68;
  NX.TUNE = Object.assign({ pG0: -0.15, pOT0: 2.3, shotW: 3.5, react: 1, reactK: 0.5, formSd: 5.5, lowBlock: 8, crowd: 2.5, vShot: 0.8, lookK: 0.7, ap: 6, autoTk: 0.4 }, NX.TUNE || {});
  const BASE_AP = 6, BASE_DP = 3, BASE_REACT = 1;
  const AP = { move: 1, run: 1, carry: 1, pass: 1, long: 2, through: 2, cross: 2, dribble: 2, shot: 3, header: 2, onetwo: 2 };

  // ---------- 创建 ----------
  function create(spec) {
    const rng = new NX.RNG(spec.seed || 'match');
    const S = { L, W, rng, seedState: 0, teams: [], P: {}, ball: { x: L / 2, y: W / 2, owner: null }, poss: 0, phase: 'kickoff', minute: 0, sec: 0, half: 1,
      add: { 1: 0, 2: 0, 3: 0, 4: 0 }, turnIdx: 0, passChain: 0, counterTurn: false, assistCand: null, events: [], anim: [], knockout: !!spec.knockout,
      noSkills: !!spec.noSkills, ended: false, shootout: null, refStrict: spec.refStrict || 55, refName: spec.refName || '主裁判', weather: spec.weather || pickWeather(rng),
      difficulty: spec.difficulty || 'normal', pairs: {}, refBias: spec.refBias || null, stallCount: [0, 0], lastProg: [0, 0], turnover: false, homeAdv: spec.neutral ? 0 : 2, kickoffTeam: 0, ctx: spec.ctx || null, maxEvents: 400 };
    [spec.home, spec.away].forEach((t, i) => {
      const T = { idx: i, id: t.id, name: t.name, short: t.short || t.name.slice(0, 3).toUpperCase(), colors: t.colors || (i ? ['#e84a5f', '#fff'] : ['#33d1ff', '#001']),
        formation: t.formation || '4-3-3', slots: t.slots || NX.FORMATIONS[t.formation] || NX.FORMATIONS['4-3-3'], tactics: Object.assign({}, NX.Tactics.TEMPLATES.balanced, t.tactics || {}),
        on: [], bench: [], subsLeft: 5, score: 0, pens: 0, ap: 0, dp: 0, react: 0, buffs: [], captain: null, pk: null, fk: null, ck: null, mgr: Object.assign({}, t.mgr || {}),
        ctrl: t.ctrl || 'ai', reactPolicy: t.reactPolicy || 'balanced', tendency: { short: 0, long: 0, through: 0, wing: 0, dribble: 0, shot: 0 },
        stats: { shots: 0, onTarget: 0, passes: 0, passOk: 0, tackles: 0, fouls: 0, yellows: 0, reds: 0, corners: 0, offsides: 0, possTurns: 0, xg: 0, skills: 0, saves: 0 } };
      S.teams.push(T);
      t.players.slice(0, 11).forEach((p, si) => { const m = mkMP(S, p, i, si); T.on.push(m.id); });
      (t.bench || []).forEach(p => { const m = mkMP(S, p, i, -1); T.bench.push(m.id); });
      const findMP = pid => { const id = T.on.find(x => S.P[x].ref.id === pid); return id || null; };
      T.captain = findMP(t.captain) || bestBy(S, T.on, m => m.ref.leadership || 50);
      T.pk = findMP(t.pk) || bestBy(S, T.on, m => (m.ref.sub.pen || 0) + (m.ref.sub.cmp || 0));
      T.fk = findMP(t.fk) || bestBy(S, T.on, m => (m.ref.sub.lsh || 0) + (m.ref.sub.crs || 0));
      T.ck = findMP(t.ck) || bestBy(S, T.on, m => m.ref.sub.crs || 0);
    });
    // 主教练技能：对手射门心理压力
    S.teams.forEach((T, i) => { if (T.mgr.oppShot) { S.teams[1 - i].mgr.shot = (S.teams[1 - i].mgr.shot || 0) + T.mgr.oppShot; } });
    { const all = S.teams.flatMap(T => T.on.map(id => S.P[id].ref.ovr)); const mean = all.reduce((a, b) => a + b, 0) / all.length; S.lvlAdj = spec.noLevelNorm ? 0 : (75 - mean) * 0.85; }
    S.teams.forEach(T => { T.dayForm = U_clamp(rng.normal(0, spec.formSd != null ? spec.formSd : NX.TUNE.formSd), -5, 5); });
    applyBonds(S, spec.dynBonds || {});
    const prevCur = CUR; CUR = S;
    resetKickoff(S, 0);
    S.phase = 'attack'; startAttack(S, true);
    log(S, 'info', `比赛开始！${S.teams[0].name} vs ${S.teams[1].name}　天气：${S.weather.cn}　主裁判：${S.refName}`);
    CUR = prevCur;
    return S;
  }
  function pickWeather(rng) { return rng.weighted([{ id: 'clear', cn: '晴朗' }, { id: 'rain', cn: '雨天' }, { id: 'wind', cn: '大风' }, { id: 'snow', cn: '雪天' }, { id: 'night', cn: '夜场灯光' }], w => ({ clear: 6, rain: 2, wind: 1.2, snow: 0.5, night: 2 }[w.id])); }
  function mkMP(S, p, team, slot) {
    const m = { id: 'm' + team + '_' + p.id, ref: p, team, slot, x: 0, y: 0, stamina: clamp(p.fitness != null ? p.fitness : 100, 30, 100), yellow: 0, off: false, injured: !!(p.injury > 0),
      buffs: [], cd: {}, ultUsed: {}, mark: null, moved: false, beaten: -1, skills: (p.skills || []).slice(), fromCross: false,
      st: { passes: 0, passOk: 0, shots: 0, goals: 0, assists: 0, tackles: 0, ints: 0, saves: 0, dribbles: 0, key: 0, losses: 0, rating: 6.0, mins: 0 } };
    if (p.hiddenSkill && p.hiddenAwake) m.skills.push(p.hiddenSkill);
    S.P[m.id] = m; return m;
  }
  function bestBy(S, ids, f) { let b = null, bv = -1e9; for (const id of ids) { const v = f(S.P[id]); if (v > bv) { bv = v; b = id; } } return b; }
  // 羁绊：历史羁绊（按人物）+ 动态羁绊（原创球员长期配合）
  function applyBonds(S, dyn) {
    S.activeBonds = [[], []];
    S.teams.forEach((T, ti) => {
      const persons = {}; T.on.forEach(id => { const m = S.P[id]; if (m.ref.person) persons[m.ref.person] = m; });
      for (const B of NX.REAL.BONDS) {
        const present = B.members.filter(n => persons[n]);
        const need = Math.min(B.members.length, B.members.length >= 3 ? 3 : 2);
        if (present.length >= need) {
          present.forEach(n => { const m = persons[n]; m.skills.push('b_' + B.effect); m.bondMates = (m.bondMates || []).concat(present.filter(x => x !== n).map(x => persons[x].id)); });
          S.activeBonds[ti].push({ name: B.name, members: present.map(n => persons[n].ref.name), effect: B.effect });
        }
      }
      for (const key in dyn) {
        const b = dyn[key]; if (!b.active) continue;
        const [a, c] = key.split('|');
        const ma = T.on.map(id => S.P[id]).find(m => m.ref.id === a), mc = T.on.map(id => S.P[id]).find(m => m.ref.id === c);
        if (ma && mc) {
          [ma, mc].forEach((m, k) => { m.skills.push('b_pair'); m.bondMates = (m.bondMates || []).concat([(k ? ma : mc).id]); });
          S.activeBonds[ti].push({ name: b.name || '默契搭档', members: [ma.ref.name, mc.ref.name], effect: 'pair' });
        }
      }
    });
  }

  // ---------- 工具 ----------
  const opp = t => 1 - t;
  const carrier = S => (S.ball.owner ? S.P[S.ball.owner] : null);
  const onPitch = (S, t) => MG.onPitch(S, t);
  function fat(m) { return (0.72 + 0.28 * Math.min(1, m.stamina / 80)) * (m.injured ? 0.6 : 1); }
  // 属性读取：疲劳 × (原始值 + 比赛日状态 + 级别归一)。级别归一让低级别联赛同样保持合理的进球与节奏，只保留相对实力差
  let CUR = null;
  function A(m, k) { const S = CUR; return ((m.ref.sub[k] || 30) + (S ? S.lvlAdj + S.teams[m.team].dayForm : 0)) * fat(m); }
  function mod(S, m, stat) { return Sk.mod(S, m, stat); }
  function weatherMod(S, kind) {
    const w = S.weather.id;
    if (w === 'rain') return { pass: -3, dribble: -3, save: -2, long: -1 }[kind] || 0;
    if (w === 'wind') return { long: -4, longShot: -4, cross: -3 }[kind] || 0;
    if (w === 'snow') return { pass: -2, dribble: -4, carry: -1.5 }[kind] || 0;
    return 0;
  }
  function home(S, m) { return m.team === 0 ? S.homeAdv : 0; }
  // 低位密集防守：防线≤2 的球队在本方 40 米区域内获得拦截/封堵加成
  function blockBonus(S, o) { const t = S.teams[o.team].tactics; return t.line <= 2 && MG.prog(o.team, o.x) < 38 ? (3 - t.line) * NX.TUNE.lowBlock + (t.defWidth <= 2 ? 2 : 0) : 0; }
  function pressurePen(S, m) {
    const n = MG.nearestOpp(S, m).d;
    const raw = n <= 2 ? 12 : n <= 4 ? 6 : 0;
    return Math.max(0, raw - (mod(S, m, 'composure') + (A(m, 'cmp') - 60) / 5) * 0.5);
  }
  function log(S, type, text, extra) {
    const e = Object.assign({ min: Math.floor(S.minute), half: S.half, type, text }, extra || {});
    S.events.push(e); if (S.events.length > S.maxEvents) S.events.shift();
    return e;
  }
  function anim(S, a) { S.anim.push(a); }
  function setPos(S, m, x, y) { const fx = m.x, fy = m.y; m.x = clamp(x, 0.5, L - 0.5); m.y = clamp(y, 0.5, W - 0.5); anim(S, { t: 'move', id: m.id, fx, fy, x: m.x, y: m.y }); }
  function giveBall(S, m) { S.ball.owner = m.id; S.ball.x = m.x; S.ball.y = m.y; }
  function moveRange(S, m) { return 5 + A(m, 'spd') * 0.05 + mod(S, m, 'move'); }
  function carryRange(S, m) { return 3 + A(m, 'acc') * 0.03 + A(m, 'spd') * 0.02 + mod(S, m, 'carry') + weatherMod(S, 'carry'); }
  function drain(S, m, v) { const save = clamp(mod(S, m, 'staminaSave'), 0, 70); m.stamina = clamp(m.stamina - v * (1 - save / 100) * (1.15 - A(m, 'sta') / 300), 0, 100); }
  function secondLastDefProg(S, att) {
    const d = onPitch(S, opp(att)).map(o => MG.prog(att, o.x)).sort((a, b) => b - a);
    return d.length >= 2 ? d[1] : 105;
  }
  function isOffside(S, m) {
    const pr = MG.prog(m.team, m.x);
    if (pr <= L / 2) return false;
    const bp = MG.prog(m.team, S.ball.x);
    return pr > bp + 0.3 && pr > secondLastDefProg(S, m.team) + 0.3;
  }

  // ---------- 回合流程 ----------
  function startAttack(S, first) {
    const T = S.teams[S.poss], D = S.teams[opp(S.poss)];
    S.phase = 'attack'; S.turnIdx++;
    for (const m of Object.values(S.P)) { m.moved = false; m.carries = 0; m.fromCross = m.fromCross && S.ball.owner === m.id; m.buffs = m.buffs.filter(b => b.until >= S.turnIdx); }
    T.buffs = T.buffs.filter(b => b.until >= S.turnIdx); D.buffs = D.buffs.filter(b => b.until >= S.turnIdx);
    let ap = NX.TUNE.ap;
    if (T.tactics.tempo >= 5) ap += 1; if (T.tactics.tempo <= 1) ap -= 1;
    if (S.counterTurn && T.tactics.counter) ap += 2;
    if (S.stallCount[S.poss] >= 3) { ap -= 1; log(S, 'info', `${T.short} 控球停滞，本回合行动点 -1`); }
    if (onPitch(S, S.poss).length < 11) ap -= 1;
    T.ap = Math.max(3, ap); T.apMax = T.ap;
    let rp = NX.TUNE.react + (D.tactics.press >= 4 ? 1 : 0) + (D.mgr.react || 0);
    for (const m of onPitch(S, D.idx)) for (const sid of m.skills) { const d = Sk.get(sid); if (d && !d.active && d.eff.reactTeam && d.cat === 'defense') rp += d.eff.reactTeam; }
    D.react = rp; D.reactMax = rp;
    T.stats.possTurns++;
    S.lastProg[S.poss] = MG.prog(S.poss, S.ball.x);
    S.turnover = false;
  }
  function needsAdvance(S) { return S.phase === 'attack' && (S.turnover || S.teams[S.poss].ap <= 0); }
  // 结束进攻回合 → 防守阶段 / 换边
  function endAttack(S) {
    if (S.phase !== 'attack') return;
    const pr = MG.prog(S.poss, S.ball.x);
    if (!S.turnover) {
      if (pr - S.lastProg[S.poss] < 3) S.stallCount[S.poss]++; else S.stallCount[S.poss] = 0;
      S.phase = 'defense';
      const D = S.teams[opp(S.poss)];
      D.dp = BASE_DP + (D.tactics.press >= 5 ? 1 : 0); D.dpMax = D.dp;
      S.counterTurn = false;
    } else { advanceTime(S, 35); if (!S.ended && S.phase !== 'halftime' && S.phase !== 'shootout') startAttack(S); }
  }
  function endDefense(S) {
    if (S.phase !== 'defense') return;
    advanceTime(S, 55);
    if (!S.ended && S.phase !== 'halftime' && S.phase !== 'shootout') startAttack(S);
  }
  function resumeAfterBreak(S) { // 中场/加时休息后
    if (S.phase !== 'halftime') return;
    for (const m of Object.values(S.P)) if (!m.off) m.stamina = clamp(m.stamina + 15, 0, 100);
    const kt = S.half % 2 === 0 ? opp(S.kickoffTeam) : S.kickoffTeam;
    resetKickoff(S, kt); startAttack(S);
  }
  // 时间推进：与行动挂钩，任何回合至少推进时间，杜绝无限拖延
  function advanceTime(S, secs) {
    const T = S.teams[S.poss];
    const used = (T.apMax || 6) - Math.max(0, T.ap);
    S.sec += secs + used * 4;
    while (S.sec >= 60) { S.sec -= 60; S.minute++; for (const m of Object.values(S.P)) if (!m.off && S.teams[m.team].on.includes(m.id)) m.st.mins++; }
    // 体力
    for (const t of [0, 1]) for (const m of onPitch(S, t)) drain(S, m, 0.22 + S.teams[t].tactics.press * 0.05 + (S.teams[t].tactics.tempo - 3) * 0.04);
    updateShape(S);
    aiManage(S);
    const ends = { 1: 45, 2: 90, 3: 105, 4: 120 };
    if (S.minute >= ends[S.half] + S.add[S.half]) endPeriod(S);
  }
  function endPeriod(S) {
    const t0 = S.teams[0], t1 = S.teams[1];
    if (S.half === 1 || S.half === 3) { log(S, 'whistle', S.half === 1 ? `半场结束 ${t0.score}-${t1.score}` : `加时上半场结束 ${t0.score}-${t1.score}`); S.half++; S.minute = { 2: 45, 4: 105 }[S.half]; S.sec = 0; S.phase = 'halftime'; anim(S, { t: 'banner', text: '中场休息' }); return; }
    if (S.half === 2 && S.knockout && t0.score === t1.score) { log(S, 'whistle', `常规时间结束 ${t0.score}-${t1.score}，进入加时赛`); S.half = 3; S.minute = 90; S.sec = 0; S.phase = 'halftime'; return; }
    if (S.half === 4 && t0.score === t1.score) { log(S, 'whistle', `加时赛结束 ${t0.score}-${t1.score}，进入点球大战`); S.phase = 'shootout'; S.shootout = { kicks: [[], []], turn: 0, order: [0, 0] }; return; }
    finish(S);
  }
  function finish(S) {
    S.ended = true; S.phase = 'ended';
    const [a, b] = S.teams;
    let txt = `全场结束 ${a.name} ${a.score}-${b.score} ${b.name}`;
    if (S.shootout) txt += `（点球 ${a.pens}-${b.pens}）`;
    log(S, 'whistle', txt); anim(S, { t: 'banner', text: '全场结束' });
    for (const m of Object.values(S.P)) {
      if (m.st.mins === 0 && !S.teams[m.team].on.includes(m.id)) continue;
      const T = S.teams[m.team], O = S.teams[opp(m.team)];
      if (O.score === 0 && m.st.mins >= 60 && ['GK', 'CB', 'LB', 'RB'].includes(m.ref.pos)) m.st.rating += 0.6;
      if (T.score > O.score) m.st.rating += 0.3;
      m.st.rating = clamp(Math.round(m.st.rating * 10) / 10, 3, 10);
    }
    S.result = { home: a.score, away: b.score, pens: S.shootout ? [a.pens, b.pens] : null, winner: a.score > b.score ? 0 : b.score > a.score ? 1 : S.shootout ? (a.pens > b.pens ? 0 : 1) : -1 };
  }
  function resetKickoff(S, team) {
    S.poss = team; S.passChain = 0; S.counterTurn = false; S.assistCand = null;
    for (const t of [0, 1]) {
      const T = S.teams[t];
      for (const id of T.on) {
        const m = S.P[id]; if (m.off) continue;
        const [, fx, fy] = T.slots[m.slot] || ['CM', .4, .5];
        let px = m.slot === 0 ? 0.03 : clamp(0.08 + fx * 0.55, 0.05, 0.47);
        const x = t === 0 ? px * L : L - px * L, y = fy * W;
        m.x = x; m.y = y; m.mark = null; m.fromCross = false;
      }
    }
    const fwd = onPitch(S, team).filter(m => m.ref.pos !== 'GK').sort((a, b) => MG.prog(team, b.x) - MG.prog(team, a.x));
    const k = fwd[0]; k.x = L / 2 - (team === 0 ? 0.6 : -0.6); k.y = W / 2;
    giveBall(S, k);
    for (const m of Object.values(S.P)) m.moved = true;
    anim(S, { t: 'reset' });
  }
  // 阵型站位更新（含越位线约束、盯人、防线高度、宽度）
  function updateShape(S) {
    const bx = S.ball.x, by = S.ball.y;
    // 防守方：最近的一到两名球员主动向持球人施压（球导向防守）
    const press = {};
    const cr = carrier(S);
    if (cr) {
      const dt = opp(cr.team), tac = S.teams[dt].tactics;
      const cand = onPitch(S, dt).filter(m => m.ref.pos !== 'GK' && !m.moved && !m.mark).sort((a, b) => dist(a, cr) - dist(b, cr));
      const gx = dt === 0 ? 0 : L; const dirx = Math.sign(gx - cr.x) || 1;
      const close = tac.press >= 4 ? 1.8 : tac.press <= 2 ? 4 : 2.8;
      if (cand[0] && dist(cand[0], cr) < 22 + tac.press * 2) press[cand[0].id] = { x: cr.x + dirx * close, y: cr.y + (W / 2 - cr.y) * 0.08 };
      if (cand[1] && dist(cand[1], cr) < 16 + tac.press * 2) press[cand[1].id] = { x: cr.x + dirx * 6.5, y: cr.y + (W / 2 - cr.y) * 0.3 };
    }
    for (const t of [0, 1]) {
      const T = S.teams[t], att = S.poss === t, tac = T.tactics;
      const ballProg = MG.prog(t, bx);
      const offLine = secondLastDefProg(S, t);
      for (const id of T.on) {
        const m = S.P[id]; if (m.off || S.ball.owner === m.id || m.moved) continue;
        const [, fx, fy] = T.slots[m.slot] || ['CM', .4, .5];
        let px, py;
        if (m.ref.pos === 'GK' || m.slot === 0) {
          px = clamp(2 + (ballProg - 30) * 0.06, 1.5, att ? 14 : 8);
          py = W / 2 + (by - W / 2) * 0.18;
        } else if (att) {
          px = (fx * 0.62 + 0.15) * L + (tac.line - 3) * 1 + (ballProg - 50) * 0.32;
          py = W / 2 + (fy - 0.5) * W * (0.78 + tac.width * 0.06) + (by - W / 2) * 0.15;
          const smart = mod(S, m, 'offsideSmart') > 0;
          if (px > L / 2) px = Math.min(px, Math.max(L / 2, offLine - (smart ? 0.4 : 1.2)));
          // 前场球员寻找防守球员之间的空当
          if (fx > 0.5) {
            const ax = t === 0 ? px : L - px;
            const ys = onPitch(S, opp(t)).filter(o => Math.abs(o.x - ax) < 9).map(o => o.y).concat([0, W]).sort((a, b) => a - b);
            let bestY = py, bestGap = 0;
            for (let i = 0; i < ys.length - 1; i++) { const mid = (ys[i] + ys[i + 1]) / 2, gap = ys[i + 1] - ys[i]; const sc = gap - Math.abs(mid - py) * 0.6; if (sc > bestGap) { bestGap = sc; bestY = mid; } }
            py = py * 0.4 + bestY * 0.6;
          }
        } else {
          px = (fx * 0.55 + 0.04) * L + (tac.line - 3) * 4 + (ballProg - 50) * 0.42;
          py = W / 2 + (fy - 0.5) * W * (0.5 + tac.defWidth * 0.06) + (by - W / 2) * 0.32;
          if (m.mark && S.P[m.mark] && !S.P[m.mark].off) {
            const tg = S.P[m.mark];
            const ox = t === 0 ? tg.x - 1.6 : tg.x + 1.6; px = MG.prog(t, ox); py = tg.y + (W / 2 - tg.y) * 0.05;
          } else if (tac.counter && fx > 0.6) {
            px = Math.max(px, L * 0.42); // 反击：前锋留在前场作为出球点
          } else if (tac.marking === 'man' && fx < 0.5) {
            // 人盯人：靠近最近的对方前场球员
            const near = MG.opps(S, m).filter(o => MG.prog(t, o.x) < 45).sort((a, b) => dist(a, m) - dist(b, m))[0];
            if (near && dist(near, m) < 14) { px = MG.prog(t, near.x) - 1.5; py = near.y; }
          }
        }
        px = clamp(px, 1, L - 1); py = clamp(py, 1, W - 1);
        let tx = t === 0 ? px : L - px;
        if (press[m.id]) { tx = press[m.id].x; py = press[m.id].y; }
        const step = 9 + A(m, 'spd') * 0.06;
        const d = Math.hypot(tx - m.x, py - m.y);
        const k = d > step ? step / d : 1;
        setPos(S, m, m.x + (tx - m.x) * k, m.y + (py - m.y) * k);
      }
    }
    const c = carrier(S); if (c) giveBall(S, c);
  }

  // ---------- 行动计算 ----------
  function passKind(S, a, tx, ty, forced) {
    if (forced) return forced;
    const d = Math.hypot(tx - a.x, ty - a.y);
    const wide = a.y < 18 || a.y > W - 18;
    if (wide && MG.inBox(a.team, tx, ty) && d > 12) return 'cross';
    return d > 25 ? 'long' : 'pass';
  }
  function passSkill(S, a, kind) {
    let s;
    if (kind === 'pass') s = A(a, 'spa') * .6 + A(a, 'vis') * .2 + A(a, 'cmp') * .2 + mod(S, a, 'pass') + weatherMod(S, 'pass');
    else if (kind === 'long') s = A(a, 'lpa') * .6 + A(a, 'vis') * .3 + A(a, 'cmp') * .1 + mod(S, a, 'longPass') + weatherMod(S, 'long');
    else if (kind === 'through') s = A(a, 'vis') * .5 + A(a, 'lpa') * .3 + A(a, 'spa') * .2 + mod(S, a, 'through');
    else s = A(a, 'crs') * .7 + A(a, 'lpa') * .3 + mod(S, a, 'cross') + weatherMod(S, 'cross');
    if (a.ref.pos === 'GK') s = Math.max(s, (a.ref.sub.kic || 50) * fat(a) + mod(S, a, 'longPass'));
    const tac = S.teams[a.team].tactics;
    if (tac.passing === 'short' && kind === 'pass') s += 2; if (tac.passing === 'long' && kind !== 'pass') s += 2;
    if (tac.tempo <= 1) s += 2;
    return s + home(S, a) - pressurePen(S, a);
  }
  // 传球成功率（含线路拦截、接球、争抢）
  function calcPass(S, a, tx, ty, kind, rec, reactDef) {
    const d = Math.hypot(tx - a.x, ty - a.y);
    const skill = passSkill(S, a, kind);
    const df = kind === 'pass' ? 0.6 : 0.7;
    const pAcc = clamp(sigmoid((skill - 10 - d * df) / 9), 0.05, 0.99);
    const P0 = { x: a.x, y: a.y }, P1 = { x: tx, y: ty };
    const ints = []; let keep = 1;
    const oppI = rec ? mod(S, a, 'oppIntercept') + mod(S, rec, 'oppIntercept') * 0.5 : mod(S, a, 'oppIntercept');
    for (const o of MG.opps(S, a)) {
      const sd = segDist(o, P0, P1); if (sd.t < 0.08) continue;
      let reach = 1.5 + A(o, 'spd') * 0.012 + A(o, 'int') * 0.012 + mod(S, o, 'intercept') * 0.06;
      let bonus = 0;
      if (o.id === reactDef) { reach += 2.5 * NX.TUNE.reactK; bonus = 10 * NX.TUNE.reactK; }
      if (o.ref.pos === 'GK') { reach = 1.2 + mod(S, o, 'sweep') * 0.12; if (!MG.inOwnBox(o.team, sd.t * tx + (1 - sd.t) * a.x, ty)) continue; }
      if (sd.d >= reach) continue;
      const air = kind !== 'pass' && sd.t > 0.2 && sd.t < 0.8 ? 0.35 : 1;
      const defI = A(o, 'int') * .6 + A(o, 'awr') * .4 + mod(S, o, 'intercept') + bonus + blockBonus(S, o);
      const q = 1 - sd.d / reach;
      const pI = clamp(q * sigmoid((defI - (skill - 60) * 0.4 - oppI - 48) / 10) * 0.7 * air, 0, 0.9);
      ints.push({ o, pI, t: sd.t }); keep *= 1 - pI;
    }
    ints.sort((x, y) => x.t - y.t);
    let pCtl = 1;
    if (rec) pCtl = clamp(sigmoid(((rec.ref.pos === 'GK' ? A(rec, 'han') : A(rec, 'ctl')) - 20 - (kind === 'pass' ? 0 : 10)) / 9), 0.5, 0.995);
    const p = pAcc * keep * pCtl;
    const offside = rec && kind !== 'through' && isOffside(S, rec) && MG.prog(a.team, rec.x) > MG.prog(a.team, a.x);
    return { p: offside ? 0 : p, pAcc, ints, pCtl, skill, offside, kind, d };
  }
  function calcThrough(S, a, rec, tx, ty, reactDef) {
    const base = calcPass(S, a, tx, ty, 'through', rec, reactDef);
    const offside = isOffside(S, rec);
    const recT = Math.hypot(tx - rec.x, ty - rec.y) / (A(rec, 'spd') * 0.6 + A(rec, 'acc') * 0.4 + mod(S, rec, 'move') * 3);
    let race = 1, raceBy = null;
    for (const o of MG.opps(S, a)) {
      const dd = Math.hypot(tx - o.x, ty - o.y);
      let sp = A(o, 'spd') * 0.6 + A(o, 'acc') * 0.4;
      if (o.ref.pos === 'GK') { if (!MG.inOwnBox(o.team, tx, ty)) continue; sp = 40 + A(o, 'out') * 0.5 + mod(S, o, 'sweep') * 3; }
      const hl = o.ref.pos === 'GK' ? 1 : 1 + Math.max(0, S.teams[o.team].tactics.line - 3) * 0.14; // 高位防线转身回追更慢
      const ot = dd / Math.max(20, sp) * hl;
      const pr = clamp(sigmoid((ot - recT) * 90), 0.05, 1);
      if (pr < race) { race = pr; raceBy = o; }
    }
    const reachOK = Math.hypot(tx - rec.x, ty - rec.y) <= moveRange(S, rec) + 6;
    const p = offside || !reachOK ? 0 : base.p * race;
    return Object.assign(base, { p, race, raceBy, offside, reachOK, kind: 'through' });
  }
  function dribbleSkill(S, a) { return A(a, 'dri') * .4 + A(a, 'agi') * .25 + A(a, 'ctl') * .2 + A(a, 'acc') * .15 + mod(S, a, 'dribble') + weatherMod(S, 'dribble') + home(S, a) - pressurePen(S, a) * 0.5; }
  function tackleSkill(S, o) {
    if (o.ref.pos === 'GK') return A(o, 'out') * .7 + A(o, 'ref') * .3 + mod(S, o, 'sweep');
    return A(o, 'tkl') * .55 + A(o, 'str') * .2 + A(o, 'awr') * .25 + mod(S, o, 'tackle') + blockBonus(S, o) * 0.6;
  }
  function calcDribble(S, a, tx, ty, reactDef) {
    const defs = MG.opps(S, a).filter(o => o.ref.pos !== 'GK' || MG.inOwnBox(o.team, o.x, o.y)).filter(o => { const sd = segDist(o, a, { x: tx, y: ty }); return sd.d < 4 && sd.t > 0.05 || dist(o, a) < 3; }).sort((x, y) => dist(x, a) - dist(y, a));
    const main = defs[0];
    if (!main) return { p: 0.98, def: null, defs, skill: dribbleSkill(S, a) };
    let dt = tackleSkill(S, main) + (main.beaten === S.turnIdx ? -25 : 0);
    let dbl = 0;
    if (defs.length > 1) dbl += 6;
    if (reactDef && reactDef !== main.id) dbl += 8 * NX.TUNE.reactK; if (reactDef === main.id) dt += 8 * NX.TUNE.reactK;
    const skill = dribbleSkill(S, a) + mod(S, a, 'evade');
    const p = clamp(sigmoid((skill - dt - dbl) / 8 + 0.7), 0.05, 0.95);
    return { p, def: main, defs, skill };
  }
  function calcCarry(S, a, tx, ty, reactDef) {
    const path = { x: tx, y: ty };
    let worst = null, pw = 0, keep = 1;
    const att = A(a, 'dri') * .4 + A(a, 'ctl') * .3 + A(a, 'str') * .3 + mod(S, a, 'evade');
    for (const o of MG.opps(S, a)) {
      if (o.beaten === S.turnIdx) continue;
      const sd = segDist(o, a, path);
      const endD = Math.hypot(o.x - tx, o.y - ty);
      const gkR = o.ref.pos === 'GK' ? (MG.inOwnBox(o.team, tx, ty) ? 5 + mod(S, o, 'sweep') * 0.1 : 0) : 0;
      if (o.ref.pos === 'GK' && !gkR) continue;
      const auto = (sd.d < Math.max(2.5, gkR) && sd.t > 0.1) || endD < Math.max(3, gkR);
      const react = o.id === reactDef && sd.d < 5;
      if (!auto && !react) continue;
      let pt = clamp(sigmoid((tackleSkill(S, o) - att) / 9 - 1.0), 0.03, 0.85);
      if (!react) pt *= endD < 3 && sd.d >= 2.5 ? 0.35 * NX.TUNE.autoTk / 0.55 : NX.TUNE.autoTk; else pt *= 0.55 + 0.45 * NX.TUNE.reactK;
      keep *= 1 - pt;
      if (pt > pw) { pw = pt; worst = o; }
    }
    return { p: keep, def: worst };
  }
  function shotSkill(S, a, header) {
    const d = MG.goalDist(a.team, a.x, a.y);
    let s;
    if (S.setPiece && S.setPiece.type === 'freekick' && S.setPiece.taker === a.id && !header) return A(a, 'lsh') * .45 + A(a, 'crs') * .3 + A(a, 'cmp') * .25 + mod(S, a, 'freeKick') + mod(S, a, 'longShot') * 0.4 + 4 + home(S, a);
    if (header) s = A(a, 'hea') * .7 + A(a, 'str') * .15 + A(a, 'fin') * .15 + mod(S, a, 'header');
    else if (d > 20) s = A(a, 'lsh') * .6 + A(a, 'pow') * .3 + A(a, 'fin') * .1 + mod(S, a, 'longShot') + mod(S, a, 'shot') * 0.5 + weatherMod(S, 'longShot');
    else s = A(a, 'fin') * .5 + A(a, 'pow') * .2 + A(a, 'cmp') * .3 + mod(S, a, 'shot');
    return s + home(S, a) - pressurePen(S, a) * (header ? 0.5 : 1);
  }
  function gkOf(S, team) { return onPitch(S, team).find(m => m.ref.pos === 'GK') || null; }
  function gkSkill(S, g) { if (!g) return 20; return A(g, 'div') * .35 + A(g, 'ref') * .35 + A(g, 'gpo') * .3 + mod(S, g, 'save') + weatherMod(S, 'save'); }
  function calcShot(S, a, header, reactDef) {
    const d = MG.goalDist(a.team, a.x, a.y), ang = MG.goalAngle(a.team, a.x, a.y);
    let sk = shotSkill(S, a, header);
    const crowd = MG.opps(S, a).filter(o => o.ref.pos !== 'GK' && Math.hypot(o.x - a.x, o.y - a.y) < 9 && Math.abs(MG.goalX(a.team) - o.x) < Math.abs(MG.goalX(a.team) - a.x)).length;
    sk -= Math.max(0, crowd - 1) * NX.TUNE.crowd;
    const g = gkOf(S, opp(a.team));
    const gs = gkSkill(S, g);
    const pOT = clamp(sigmoid((sk - 50) / 24 + NX.TUNE.pOT0 - d / 6) * (header ? 0.85 : 1), 0.03, 0.96);
    const pG = clamp(sigmoid((sk - gs) / 12 + ang * 2.0 - 0.07 * d + NX.TUNE.pG0), 0.02, 0.92);
    const goalPt = { x: MG.goalX(a.team), y: W / 2 };
    let keep = 1; const blocks = [];
    for (const o of MG.opps(S, a)) {
      if (o.ref.pos === 'GK') continue;
      const sd = segDist(o, a, goalPt); if (sd.t < 0.03) continue;
      let r = 1.3 + mod(S, o, 'block') * 0.06 + blockBonus(S, o) * 0.04; let bonus = blockBonus(S, o);
      if (o.id === reactDef) { r += 1.6 * NX.TUNE.reactK; bonus = 10 * NX.TUNE.reactK; }
      if (sd.d >= r) continue;
      const pb = clamp((1 - sd.d / r) * sigmoid((A(o, 'awr') * .5 + A(o, 'str') * .2 + A(o, 'tkl') * .3 + mod(S, o, 'block') + bonus - 55) / 10) * 0.7, 0, 0.8);
      blocks.push({ o, pb }); keep *= 1 - pb;
    }
    const p = keep * pOT * pG;
    return { p, pOT, pG, keep, blocks, d, ang, sk, gs, g, xg: pOT * pG };
  }

  // ---------- 预览（玩家看到的预估成功率） ----------
  function preview(S, act) {
    const a = S.P[act.from]; const T = S.teams[a.team];
    const out = { ap: apCost(S, act), ok: true, warn: [], p: 1, pReact: null, risk: [] };
    if ((act.type === 'carry' || act.type === 'dribble') && a.carries) out.risk.push(`连续持球推进：额外消耗 ${Math.min(2, a.carries)} AP`);
    if (out.ap > T.ap) { out.ok = false; out.warn.push('行动点不足'); }
    const react = S.teams[opp(a.team)].react > 0;
    const best = (fn, list) => { let bp = 1, bd = null; for (const o of list) { const r = fn(o.id); if (r < bp) { bp = r; bd = o; } } return { bp, bd }; };
    const near = (pt, r) => MG.opps(S, a).filter(o => Math.hypot(o.x - pt.x, o.y - pt.y) < r);
    switch (act.type) {
      case 'pass': case 'cross': {
        const rec = S.P[act.to]; const kind = passKind(S, a, rec.x, rec.y, act.type === 'cross' ? 'cross' : null);
        const c = calcPass(S, a, rec.x, rec.y, kind, rec, null); out.p = c.p; out.kind = kind; out.ap = AP[kind === 'pass' ? 'pass' : kind];
        if (c.offside) out.warn.push('接球人处于越位位置！');
        c.ints.filter(i => i.pI > 0.05).forEach(i => out.risk.push(`${i.o.ref.short} 可能拦截 ${(i.pI * 100) | 0}%`));
        if (react) { const b = best(id => calcPass(S, a, rec.x, rec.y, kind, rec, id).p, near({ x: (a.x + rec.x) / 2, y: (a.y + rec.y) / 2 }, Math.max(8, c.d / 2 + 4))); out.pReact = b.bp; }
        break;
      }
      case 'through': {
        const rec = S.P[act.to]; const c = calcThrough(S, a, rec, act.x, act.y, null); out.p = c.p;
        if (c.offside) out.warn.push('接应者越位！'); if (!c.reachOK) out.warn.push('接应者跑不到该点');
        if (c.raceBy) out.risk.push(`${c.raceBy.ref.short} 争抢落点 ${((1 - c.race) * 100) | 0}%`);
        if (react) { const b = best(id => calcThrough(S, a, rec, act.x, act.y, id).p, near({ x: act.x, y: act.y }, 25)); out.pReact = b.bp; }
        break;
      }
      case 'dribble': {
        const c = calcDribble(S, a, act.x, act.y, null); out.p = c.p;
        if (c.def) out.risk.push(`对位 ${c.def.ref.short}（抢断 ${Math.round(tackleSkill(S, c.def))}）`);
        if (Math.hypot(act.x - a.x, act.y - a.y) > carryRange(S, a) + 4) { out.ok = false; out.warn.push('超出突破距离'); }
        if (react) { const b = best(id => calcDribble(S, a, act.x, act.y, id).p, near(a, 12)); out.pReact = b.bp; }
        break;
      }
      case 'carry': {
        const c = calcCarry(S, a, act.x, act.y, null); out.p = c.p;
        if (Math.hypot(act.x - a.x, act.y - a.y) > carryRange(S, a)) { out.ok = false; out.warn.push('超出带球距离'); }
        if (react) { const b = best(id => calcCarry(S, a, act.x, act.y, id).p, near(a, 12)); out.pReact = b.bp; }
        break;
      }
      case 'shot': case 'header': {
        if (act.type === 'header' && !a.fromCross) { out.ok = false; out.warn.push('需先接到传中球'); }
        const c = calcShot(S, a, act.type === 'header', null); out.p = c.p; out.xg = c.xg; out.pOT = c.pOT;
        c.blocks.forEach(b => out.risk.push(`${b.o.ref.short} 封堵 ${(b.pb * 100) | 0}%`));
        out.risk.push(`门将 ${c.g ? c.g.ref.short : '无'} 扑救能力 ${Math.round(c.gs)}`);
        if (react) { const b = best(id => calcShot(S, a, act.type === 'header', id).p, near(a, 10)); out.pReact = b.bp; }
        break;
      }
      case 'onetwo': {
        const mate = S.P[act.to];
        const c1 = calcPass(S, a, mate.x, mate.y, 'pass', mate, null);
        const c2 = calcPass(S, mate, act.x, act.y, 'pass', null, null);
        out.p = clamp(c1.p * c2.pAcc * 1.08, 0, 0.97);
        if (!(a.bondMates || []).includes(mate.id)) { out.ok = false; out.warn.push('仅羁绊搭档可使用撞墙配合'); }
        if (Math.hypot(act.x - a.x, act.y - a.y) > 14) { out.ok = false; out.warn.push('前插距离过远'); }
        break;
      }
      case 'move': case 'run': {
        if (act.type === 'move' && Math.hypot(act.x - a.x, act.y - a.y) > moveRange(S, a)) { out.ok = false; out.warn.push('超出移动范围'); }
        if (S.ball.owner === a.id) { out.ok = false; out.warn.push('持球人请使用带球'); }
        break;
      }
      case 'skill': { const r = Sk.canUse(S, a, act.skill); if (!r.ok) { out.ok = false; out.warn.push(r.why); } out.ap = Sk.get(act.skill).ap; break; }
    }
    if (out.ap > T.ap) { out.ok = false; if (!out.warn.includes('行动点不足')) out.warn.push('行动点不足'); }
    return out;
  }
  function apCost(S, act) {
    if (act.type === 'pass') { const a = S.P[act.from], r = S.P[act.to]; const k = passKind(S, a, r.x, r.y); return AP[k === 'pass' ? 'pass' : k]; }
    if (act.type === 'skill') return Sk.get(act.skill).ap;
    if (act.type === 'carry' || act.type === 'dribble') { const a = S.P[act.from]; return (AP[act.type] || 1) + Math.min(2, a.carries || 0); }
    return AP[act.type] || 1;
  }

  // ---------- 防守反应（自动决策，按反应策略） ----------
  function decideReaction(S, a, evalFn, candidates, danger) {
    const D = S.teams[opp(a.team)];
    if (D.react <= 0 || !candidates.length) return null;
    const base = evalFn(null);
    let best = null, bp = base;
    for (const o of candidates) { if (o.beaten === S.turnIdx) continue; const p = evalFn(o.id); if (p < bp) { bp = p; best = o; } }
    if (!best) return null;
    const gain = base - bp;
    let pol = D.reactPolicy;
    if (D.ctrl !== 'human') pol = 'smart';
    const th = { aggressive: 0.02, balanced: 0.06, conservative: 0.12, smart: 0.04 }[pol] || 0.06;
    let need = gain > th;
    if (pol === 'conservative') need = need && danger > 0.6;
    if (pol === 'smart') {
      const left = D.react, dz = danger;
      need = gain * (0.6 + dz) > th * (left <= 1 ? 1.6 : 1);
      // 针对玩家常用套路的反制倾向
      const ten = S.teams[a.team].tendency; const tot = Object.values(ten).reduce((x, y) => x + y, 0) || 1;
      if (S._actKind && ten[S._actKind] / tot > 0.35) need = need || gain > th * 0.5;
    }
    return need ? best : null;
  }
  function useReact(S, o, a, label) {
    const D = S.teams[o.team]; D.react--;
    const tx = a.x + (o.x - a.x) * 0.55, ty = a.y + (o.y - a.y) * 0.55;
    const d = Math.hypot(tx - o.x, ty - o.y), mx = Math.min(2.5, d);
    if (d > 0) setPos(S, o, o.x + (tx - o.x) / d * mx, o.y + (ty - o.y) / d * mx);
    drain(S, o, 2);
    log(S, 'react', `防守反应：${o.ref.short} ${label}`, { team: o.team });
  }
  function dangerOf(S, team, x) { return clamp((MG.prog(team, x) - 40) / 55, 0, 1); }

  // ---------- 执行行动 ----------
  function act(S, action) {
    if (S.phase !== 'attack' || S.ended) return { ok: false, why: '当前不是进攻阶段' };
    if (action.type === 'end') { S.teams[S.poss].ap = 0; if (S.setPiece && S.setPiece.type !== 'penalty') S.setPiece = null; return { ok: true }; }
    const a = S.P[action.from]; if (!a || a.team !== S.poss || a.off) return { ok: false, why: '无效球员' };
    const T = S.teams[a.team];
    if (action.type === 'end') { T.ap = 0; S.setPiece = S.setPiece && S.setPiece.type === 'penalty' ? S.setPiece : null; return { ok: true }; }
    if (S.setPiece && S.setPiece.type === 'penalty') return { ok: false, why: '请选择点球方向' };
    if ((action.type === 'pass' || action.type === 'cross' || action.type === 'through' || action.type === 'onetwo')) { const r = S.P[action.to]; if (!r || r.off || r.team !== a.team || r === a) return { ok: false, why: '无效的接球人' }; }
    const pv = preview(S, action);
    if (!pv.ok) return { ok: false, why: pv.warn.join('；') };
    const isCarrier = S.ball.owner === a.id;
    if (['pass', 'cross', 'through', 'dribble', 'carry', 'shot', 'header', 'onetwo'].includes(action.type) && !isCarrier) return { ok: false, why: '该球员没有持球' };
    S.anim.length = 0;
    T.ap -= pv.ap;
    const spBefore = S.setPiece;
    let res;
    switch (action.type) {
      case 'move': res = doMove(S, a, action.x, action.y); break;
      case 'run': res = doRun(S, a); break;
      case 'pass': case 'cross': res = doPass(S, a, S.P[action.to], action.type === 'cross'); break;
      case 'through': res = doThrough(S, a, S.P[action.to], action.x, action.y); break;
      case 'dribble': res = doDribble(S, a, action.x, action.y); break;
      case 'carry': res = doCarry(S, a, action.x, action.y); break;
      case 'shot': res = doShot(S, a, false); break;
      case 'header': res = doShot(S, a, true); break;
      case 'onetwo': res = doOneTwo(S, a, S.P[action.to], action.x, action.y); break;
      case 'skill': { T.ap += pv.ap; const d = Sk.use(S, a, action.skill); anim(S, { t: 'skill', id: a.id, name: d.name }); log(S, 'skill', `★ ${a.ref.short} 发动「${d.name}」：${d.desc}`, { team: a.team }); res = { ok: true }; break; }
    }
    if (S.setPiece && S.setPiece === spBefore && action.type !== 'move' && action.type !== 'run' && action.type !== 'skill') S.setPiece = null;
    return Object.assign({ ok: true }, res || {});
  }
  function doMove(S, m, x, y) { setPos(S, m, x, y); m.moved = true; drain(S, m, 1.5); return {}; }
  // 无球跑位：自动寻找附近最有威胁且无人看管的空间
  function doRun(S, m) {
    const r = moveRange(S, m); let best = null, bv = -1e9;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2; const x = m.x + Math.cos(ang) * r * 0.9, y = m.y + Math.sin(ang) * r * 0.9;
      if (x < 1 || x > L - 1 || y < 1 || y > W - 1) continue;
      const v = NX.AI ? NX.AI.posValue(S, m.team, x, y, m) : MG.prog(m.team, x);
      const offs = (() => { const fake = { team: m.team, x, y }; return isOffside(S, fake); })();
      if (offs && !(mod(S, m, 'offsideSmart') > 0)) continue;
      if (v > bv) { bv = v; best = { x, y }; }
    }
    if (best) doMove(S, m, best.x, best.y);
    return {};
  }
  function noteTend(S, team, k) { S.teams[team].tendency[k] = (S.teams[team].tendency[k] || 0) + 1; S._actKind = k; }
  function doPass(S, a, rec, forceCross) {
    const T = S.teams[a.team];
    const kind = passKind(S, a, rec.x, rec.y, forceCross ? 'cross' : null);
    noteTend(S, a.team, kind === 'pass' ? 'short' : kind === 'cross' ? 'wing' : 'long');
    const mid = { x: (a.x + rec.x) / 2, y: (a.y + rec.y) / 2 };
    const cands = MG.opps(S, a).filter(o => Math.hypot(o.x - mid.x, o.y - mid.y) < Math.max(8, dist(a, rec) / 2 + 4));
    const rd = decideReaction(S, a, id => calcPass(S, a, rec.x, rec.y, kind, rec, id).p, cands, dangerOf(S, a.team, rec.x));
    if (rd) useReact(S, rd, { x: mid.x, y: mid.y }, '扑向传球线路');
    const c = calcPass(S, a, rec.x, rec.y, kind, rec, rd ? rd.id : null);
    T.stats.passes++; a.st.passes++; drain(S, a, kind === 'pass' ? 1 : 1.6);
    if (c.offside) return offside(S, rec);
    return resolvePass(S, a, rec, rec.x, rec.y, c, kind);
  }
  function resolvePass(S, a, rec, tx, ty, c, kind) {
    const T = S.teams[a.team], r = S.rng;
    if (!r.chance(c.pAcc)) {
      // 传球失准：落点偏移
      const ang = r.float(0, Math.PI * 2), off = r.float(4, 11);
      const lx = tx + Math.cos(ang) * off, ly = ty + Math.sin(ang) * off;
      anim(S, { t: 'ball', fx: a.x, fy: a.y, x: lx, y: ly, arc: kind !== 'pass' });
      log(S, 'pass', `${a.ref.short} 的传球失准`, { team: a.team });
      a.st.losses++; a.st.rating -= 0.05;
      return looseBall(S, lx, ly, a);
    }
    for (const it of c.ints) {
      if (r.chance(it.pI)) {
        const ix = a.x + (tx - a.x) * it.t, iy = a.y + (ty - a.y) * it.t;
        anim(S, { t: 'ball', fx: a.x, fy: a.y, x: ix, y: iy, arc: false });
        setPos(S, it.o, ix, iy);
        it.o.st.ints++; it.o.st.rating += 0.12; a.st.losses++; a.st.rating -= 0.05;
        log(S, 'int', `${it.o.ref.short} 拦截了 ${a.ref.short} 的传球！`, { team: it.o.team });
        turnover(S, it.o); return { ok: true, lost: true };
      }
    }
    if (rec && !r.chance(c.pCtl)) {
      anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, arc: kind !== 'pass' });
      log(S, 'pass', `${rec.ref.short} 停球失误`, { team: a.team });
      return looseBall(S, tx + r.float(-3, 3), ty + r.float(-3, 3), rec);
    }
    // 成功
    anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, arc: kind !== 'pass' });
    if (rec && (rec.x !== tx || rec.y !== ty)) setPos(S, rec, tx, ty);
    T.stats.passOk++; a.st.passOk++; a.st.rating += kind === 'pass' ? 0.02 : 0.05;
    if (MG.inBox(a.team, tx, ty)) { a.st.key++; a.st.rating += 0.12; }
    S.passChain++; S.assistCand = a.id;
    if (rec) {
      giveBall(S, rec); rec.fromCross = kind === 'cross';
      const key = [a.ref.id, rec.ref.id].sort().join('|'); S.pairs[key] = (S.pairs[key] || 0) + 1;
    }
    const kcn = { pass: '短传', long: '长传', through: '直塞', cross: '传中' }[kind];
    log(S, 'pass', `${a.ref.short} ${kcn}给 ${rec ? rec.ref.short : '空当'}`, { team: a.team, minor: true });
    return { ok: true, success: true };
  }
  function doThrough(S, a, rec, tx, ty) {
    noteTend(S, a.team, 'through');
    const cands = MG.opps(S, a).filter(o => Math.hypot(o.x - tx, o.y - ty) < 25);
    const rd = decideReaction(S, a, id => calcThrough(S, a, rec, tx, ty, id).p, cands, dangerOf(S, a.team, tx));
    if (rd) useReact(S, rd, { x: tx, y: ty }, '回追落点');
    const c = calcThrough(S, a, rec, tx, ty, rd ? rd.id : null);
    S.teams[a.team].stats.passes++; a.st.passes++; drain(S, a, 1.6); drain(S, rec, 3);
    if (c.offside) return offside(S, rec);
    if (!S.rng.chance(c.race)) {
      const o = c.raceBy; anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, arc: true });
      setPos(S, o, tx, ty); setPos(S, rec, rec.x + (tx - rec.x) * 0.7, rec.y + (ty - rec.y) * 0.7);
      log(S, 'int', o.ref.pos === 'GK' ? `门将 ${o.ref.short} 果断出击，没收直塞球！` : `${o.ref.short} 抢先一步拿到直塞球`, { team: o.team });
      o.st.ints++; o.st.rating += 0.15; turnover(S, o); return { ok: true, lost: true };
    }
    return resolvePass(S, a, rec, tx, ty, Object.assign({}, c, { pCtl: c.pCtl }), 'through');
  }
  function offside(S, rec) {
    const T = S.teams[rec.team]; T.stats.offsides++;
    log(S, 'offside', `越位！${rec.ref.short} 越位在先`, { team: rec.team });
    anim(S, { t: 'text', text: '越位', x: rec.x, y: rec.y, color: '#ffc845' });
    const D = opp(rec.team); const taker = nearestOf(S, D, rec.x, rec.y);
    setPiece(S, D, 'freekick', rec.x, rec.y, taker);
    return { ok: true, lost: true };
  }
  function nearestOf(S, team, x, y, excludeGK) { let b = null, bd = 1e9; for (const m of onPitch(S, team)) { if (excludeGK && m.ref.pos === 'GK') continue; const d = Math.hypot(m.x - x, m.y - y); if (d < bd) { bd = d; b = m; } } return b; }
  function doDribble(S, a, tx, ty) {
    noteTend(S, a.team, 'dribble');
    const cands = MG.opps(S, a).filter(o => dist(o, a) < 12);
    const rd = decideReaction(S, a, id => calcDribble(S, a, tx, ty, id).p, cands, dangerOf(S, a.team, a.x));
    if (rd) useReact(S, rd, a, '上前包夹');
    const c = calcDribble(S, a, tx, ty, rd ? rd.id : null);
    drain(S, a, 4);
    const lim = carryRange(S, a) + 4; const d = Math.hypot(tx - a.x, ty - a.y);
    if (d > lim) { tx = a.x + (tx - a.x) * lim / d; ty = a.y + (ty - a.y) * lim / d; }
    if (!c.def || S.rng.chance(c.p)) {
      if (c.def) { c.def.beaten = S.turnIdx; a.st.dribbles++; a.st.rating += 0.12; log(S, 'dribble', `${a.ref.short} 盘带过掉了 ${c.def.ref.short}！`, { team: a.team }); anim(S, { t: 'text', text: '过人!', x: a.x, y: a.y - 3, color: '#33d1ff' }); }
      setPos(S, a, tx, ty); giveBall(S, a); closeDown(S, a); return { ok: true, success: true };
    }
    return tackleOutcome(S, c.def, a);
  }
  function closeDown(S, a) {
    a.carries = (a.carries || 0) + 1;
    const n = MG.opps(S, a).filter(o => o.ref.pos !== 'GK' && o.beaten !== S.turnIdx).sort((x, y) => dist(x, a) - dist(y, a))[0];
    if (n) { const d = dist(n, a); if (d < 11 && d > 2) { const k = Math.min(2.5, d - 1.8) / d; setPos(S, n, n.x + (a.x - n.x) * k, n.y + (a.y - n.y) * k); } }
  }
  function doCarry(S, a, tx, ty) {
    const cands = MG.opps(S, a).filter(o => dist(o, a) < 12);
    const rd = decideReaction(S, a, id => calcCarry(S, a, tx, ty, id).p, cands, dangerOf(S, a.team, tx));
    if (rd) useReact(S, rd, { x: (a.x + tx) / 2, y: (a.y + ty) / 2 }, '上抢');
    const c = calcCarry(S, a, tx, ty, rd ? rd.id : null);
    drain(S, a, 2.5);
    if (c.def && !S.rng.chance(c.p)) { setPos(S, a, (a.x + tx) / 2, (a.y + ty) / 2); return tackleOutcome(S, c.def, a); }
    setPos(S, a, tx, ty); giveBall(S, a); closeDown(S, a);
    return { ok: true, success: true };
  }
  // 抢断成功后的结果：犯规 / 干净断球
  function tackleOutcome(S, def, att) {
    const r = S.rng;
    drain(S, def, 3);
    const foulP = clamp(0.08 + (100 - A(def, 'awr')) / 700 + (S.teams[def.team].tactics.press - 3) * 0.02 + mod(S, att, 'foulDraw') / 100, 0.03, 0.4);
    // 裁判判罚倾向（仅由虚构存档内的幕后交易产生，效果有限，不保证结果）
    const bias = S.refBias ? (S.refBias.team === att.team ? S.refBias.k : S.refBias.team === def.team ? -S.refBias.k : 0) : 0;
    if (r.chance(clamp(foulP * (MG.inBox(att.team, att.x, att.y) ? 0.3 : 1) * (1 + bias * 0.6), 0, 0.6))) return foul(S, def, att);
    def.st.tackles++; def.st.rating += 0.15; att.st.losses++; att.st.rating -= 0.05; S.teams[def.team].stats.tackles++;
    log(S, 'tackle', `${def.ref.short} 抢断 ${att.ref.short} 成功`, { team: def.team });
    anim(S, { t: 'text', text: '抢断', x: def.x, y: def.y - 3, color: '#ff4d5e' });
    injuryCheck(S, att, 0.012);
    turnover(S, def); return { ok: true, lost: true };
  }
  function foul(S, def, att) {
    const r = S.rng, D = S.teams[def.team];
    D.stats.fouls++;
    const inBox = MG.inBox(att.team, att.x, att.y);
    const lastMan = MG.prog(att.team, att.x) > 75 && Math.abs(att.y - W / 2) < 22;
    log(S, 'foul', `${def.ref.short} 对 ${att.ref.short} 犯规${inBox ? '，裁判判罚点球！' : ''}`, { team: def.team });
    const bias = S.refBias ? (S.refBias.team === def.team ? -S.refBias.k : S.refBias.team === att.team ? S.refBias.k : 0) : 0;
    const strict = clamp(S.refStrict / 100 * (1 + bias * 0.5), 0.05, 1);
    let card = null;
    if (r.chance(0.025 + (lastMan ? 0.08 : 0) * strict)) card = 'red';
    else if (r.chance(strict * 0.38 + (lastMan ? 0.25 : 0))) card = 'yellow';
    if (card) giveCard(S, def, card);
    injuryCheck(S, att, 0.02);
    if (inBox) setPiece(S, att.team, 'penalty', MG.goalX(att.team) === L ? L - 11 : 11, W / 2, S.P[S.teams[att.team].pk] && !S.P[S.teams[att.team].pk].off ? S.P[S.teams[att.team].pk] : att);
    else setPiece(S, att.team, 'freekick', att.x, att.y, att);
    return { ok: true, foul: true };
  }
  function giveCard(S, m, color) {
    const T = S.teams[m.team];
    if (color === 'yellow') {
      m.yellow++; T.stats.yellows++; m.st.rating -= 0.3;
      if (m.yellow >= 2) { color = 'red'; log(S, 'card', `两黄变一红！${m.ref.short} 被罚下`, { team: m.team, card: 'red' }); }
      else log(S, 'card', `黄牌：${m.ref.short}`, { team: m.team, card: 'yellow' });
    }
    if (color === 'red') {
      if (m.yellow < 2) log(S, 'card', `直接红牌！${m.ref.short} 被罚下`, { team: m.team, card: 'red' });
      T.stats.reds++; m.off = true; m.red = true; m.st.rating -= 1.2;
      if (S.ball.owner === m.id) S.ball.owner = null;
    }
    S.add[S.half] += 0.5;
    anim(S, { t: 'card', id: m.id, color });
  }
  function injuryCheck(S, m, base) {
    if (m.injured) return;
    if (S.rng.chance(base * (m.ref.injuryProne || 30) / 30)) {
      m.injured = true; S.add[S.half] += 1;
      log(S, 'injury', `${m.ref.short} 受伤了，状态大幅下降！`, { team: m.team });
      anim(S, { t: 'text', text: '受伤', x: m.x, y: m.y, color: '#ff8a3d' });
    }
  }
  function looseBall(S, x, y, lastTouch) {
    x = clamp(x, -2, L + 2); y = clamp(y, -2, W + 2);
    if (y <= 0 || y >= W) { // 边线球
      const team = opp(lastTouch.team); const yy = y <= 0 ? 0.6 : W - 0.6;
      log(S, 'out', `界外球，${S.teams[team].short} 掷界外球`);
      setPiece(S, team, 'throwin', clamp(x, 1, L - 1), yy, nearestOf(S, team, x, yy, true));
      return { ok: true, lost: lastTouch.team !== team };
    }
    if (x <= 0 || x >= L) {
      const defTeam = x <= 0 ? 0 : 1; // 防守该球门的一方
      if (lastTouch.team === defTeam) { const att = opp(defTeam); S.teams[att].stats.corners++; log(S, 'out', `角球！${S.teams[att].short}`); setPiece(S, att, 'corner', x <= 0 ? 0.5 : L - 0.5, y < W / 2 ? 0.5 : W - 0.5, S.P[S.teams[att].ck] && !S.P[S.teams[att].ck].off ? S.P[S.teams[att].ck] : nearestOf(S, att, x, y)); return { ok: true }; }
      log(S, 'out', `球门球，${S.teams[defTeam].short}`);
      setPiece(S, defTeam, 'goalkick', defTeam === 0 ? 5.5 : L - 5.5, W / 2, gkOf(S, defTeam) || nearestOf(S, defTeam, x, y));
      return { ok: true, lost: lastTouch.team !== defTeam };
    }
    // 场内：最近者得球（距离加权随机）
    const all = onPitch(S, 0).concat(onPitch(S, 1)).map(m => ({ m, d: Math.hypot(m.x - x, m.y - y) })).sort((a, b) => a.d - b.d).slice(0, 3);
    const w = all.map(o => 1 / Math.pow(o.d + 1.5, 2) * (o.m.team === lastTouch.team ? 1 + mod(S, o.m, 'rebound') / 100 : 1));
    let r = S.rng.next() * w.reduce((a, b) => a + b, 0), win = all[0].m;
    for (let i = 0; i < all.length; i++) { r -= w[i]; if (r <= 0) { win = all[i].m; break; } }
    setPos(S, win, x, y);
    if (win.team === S.poss) { giveBall(S, win); log(S, 'loose', `${win.ref.short} 拿到了第二落点`, { team: win.team, minor: true }); return { ok: true }; }
    log(S, 'loose', `${win.ref.short} 抢到了球`, { team: win.team });
    turnover(S, win); return { ok: true, lost: true };
  }
  function turnover(S, m) {
    S.poss = m.team; giveBall(S, m); S.passChain = 0; S.counterTurn = true; S.assistCand = null; S.turnover = true;
    for (const x of Object.values(S.P)) x.fromCross = false;
    S.teams[opp(m.team)].ap = 0;
  }
  function doShot(S, a, header) {
    const T = S.teams[a.team], D = S.teams[opp(a.team)], r = S.rng;
    noteTend(S, a.team, 'shot');
    const cands = MG.opps(S, a).filter(o => o.ref.pos !== 'GK' && dist(o, a) < 10);
    const rd = decideReaction(S, a, id => calcShot(S, a, header, id).p, cands, 1);
    if (rd) useReact(S, rd, a, '飞身封堵');
    const c = calcShot(S, a, header, rd ? rd.id : null);
    T.stats.shots++; a.st.shots++; T.stats.xg += c.xg; drain(S, a, 2);
    if (S._dbgShots) S._dbgShots.push({ d: c.d.toFixed(1), pOT: c.pOT.toFixed(2), pG: c.pG.toFixed(2), keep: c.keep.toFixed(2), sk: c.sk.toFixed(0), gs: c.gs.toFixed(0), team: a.team });
    const gx = MG.goalX(a.team);
    for (const b of c.blocks) {
      if (r.chance(b.pb)) {
        log(S, 'block', `${b.o.ref.short} 封堵了 ${a.ref.short} 的射门`, { team: b.o.team });
        b.o.st.rating += 0.15; anim(S, { t: 'ball', fx: a.x, fy: a.y, x: b.o.x, y: b.o.y });
        if (r.chance(0.3)) { T.stats.corners++; setPiece(S, a.team, 'corner', gx === L ? L - 0.5 : 0.5, b.o.y < W / 2 ? 0.5 : W - 0.5, S.P[T.ck] && !S.P[T.ck].off ? S.P[T.ck] : a); return { ok: true }; }
        return looseBall(S, b.o.x + r.float(-5, 5), b.o.y + r.float(-5, 5), b.o);
      }
    }
    const ty = W / 2 + r.float(-3.2, 3.2);
    if (!r.chance(c.pOT)) {
      const my = W / 2 + (r.chance(0.5) ? 1 : -1) * r.float(4.5, 9);
      anim(S, { t: 'ball', fx: a.x, fy: a.y, x: gx, y: my, shot: true });
      log(S, 'shot', `${a.ref.short} ${header ? '头球' : '射门'}偏出！`, { team: a.team });
      a.st.rating -= 0.05;
      setPiece(S, D.idx, 'goalkick', gx === L ? L - 5.5 : 5.5, W / 2, gkOf(S, D.idx) || nearestOf(S, D.idx, gx, W / 2));
      return { ok: true };
    }
    T.stats.onTarget++;
    if (r.chance(c.pG)) return goal(S, a, header, ty);
    // 扑救
    const g = c.g; D.stats.saves++;
    if (g) { g.st.saves++; g.st.rating += 0.3; anim(S, { t: 'save', id: g.id, x: gx, y: ty }); }
    anim(S, { t: 'ball', fx: a.x, fy: a.y, x: gx === L ? L - 1 : 1, y: ty, shot: true });
    log(S, 'save', `${g ? g.ref.short : '门将'} 精彩扑救！化解了 ${a.ref.short} 的${header ? '头球' : '射门'}`, { team: D.idx });
    a.st.rating += 0.05;
    const roll = r.next();
    if (roll < 0.6 && g) { setPos(S, g, gx === L ? L - 3 : 3, ty); turnover(S, g); return { ok: true, lost: true }; }
    if (roll < 0.82) { T.stats.corners++; setPiece(S, a.team, 'corner', gx === L ? L - 0.5 : 0.5, ty < W / 2 ? 0.5 : W - 0.5, S.P[T.ck] && !S.P[T.ck].off ? S.P[T.ck] : a); return { ok: true }; }
    return looseBall(S, (gx === L ? L - 7 : 7) + r.float(-3, 3), ty + r.float(-6, 6), g || a);
  }
  function goal(S, a, header, ty) {
    const T = S.teams[a.team], gx = MG.goalX(a.team);
    T.score++; a.st.goals++; a.st.rating += 1.0;
    let assistTxt = '';
    if (S.assistCand && S.assistCand !== a.id && S.P[S.assistCand].team === a.team) { const as = S.P[S.assistCand]; as.st.assists++; as.st.rating += 0.6; assistTxt = `（助攻：${as.ref.short}）`; }
    const g = gkOf(S, opp(a.team)); if (g) g.st.rating -= 0.3;
    onPitch(S, opp(a.team)).forEach(m => { if (['CB', 'LB', 'RB'].includes(m.ref.pos)) m.st.rating -= 0.1; });
    anim(S, { t: 'ball', fx: a.x, fy: a.y, x: gx === L ? L + 1 : -1, y: ty, shot: true });
    anim(S, { t: 'goal', team: a.team, id: a.id });
    log(S, 'goal', `⚽ 进球！${a.ref.short}${header ? ' 头球破门' : ' 破门得分'}${assistTxt}　${S.teams[0].short} ${S.teams[0].score}-${S.teams[1].score} ${S.teams[1].short}`, { team: a.team, scorer: a.ref.id, assist: S.assistCand ? S.P[S.assistCand].ref.id : null, minute: Math.floor(S.minute) });
    S.add[S.half] += 0.5;
    resetKickoff(S, opp(a.team));
    S.turnover = true; T.ap = 0;
    return { ok: true, goal: true };
  }
  function doOneTwo(S, a, mate, tx, ty) {
    const c1 = calcPass(S, a, mate.x, mate.y, 'pass', mate, null);
    S.teams[a.team].stats.passes += 2;
    if (!S.rng.chance(c1.p)) return resolvePass(S, a, mate, mate.x, mate.y, c1, 'pass');
    anim(S, { t: 'ball', fx: a.x, fy: a.y, x: mate.x, y: mate.y });
    setPos(S, a, tx, ty);
    const c2 = calcPass(S, mate, tx, ty, 'pass', a, null);
    const res = resolvePass(S, mate, a, tx, ty, Object.assign({}, c2, { pAcc: Math.min(0.99, c2.pAcc * 1.08) }), 'pass');
    if (res.success) { log(S, 'combo', `🔗 撞墙配合！${a.ref.short} 与 ${mate.ref.short} 打穿防线`, { team: a.team }); anim(S, { t: 'skill', id: a.id, name: '撞墙配合' }); S.teams[a.team].stats.passOk++; }
    return res;
  }

  // ---------- 定位球 ----------
  function setPiece(S, team, type, x, y, taker) {
    S.poss = team; S.passChain = 0; S.assistCand = null; S.turnover = true;
    if (!taker || taker.off) taker = nearestOf(S, team, x, y, type !== 'goalkick');
    setPos(S, taker, x, y); giveBall(S, taker);
    S.setPiece = { type, team, taker: taker.id };
    const goalX = MG.goalX(team);
    if (type === 'corner' || (type === 'freekick' && MG.goalDist(team, x, y) < 32)) {
      // 布置禁区站位
      const att = onPitch(S, team).filter(m => m !== taker && m.ref.pos !== 'GK').sort((a, b) => (b.ref.sub.hea || 0) - (a.ref.sub.hea || 0)).slice(0, 5);
      att.forEach((m, i) => setPos(S, m, goalX === L ? L - 6 - (i % 3) * 4 : 6 + (i % 3) * 4, W / 2 - 8 + i * 4));
      const def = onPitch(S, opp(team)).filter(m => m.ref.pos !== 'GK');
      att.forEach((m, i) => { if (def[i]) setPos(S, def[i], m.x + (goalX === L ? 1.2 : -1.2), m.y + 0.6); });
      if (type === 'freekick') { const wall = def.slice(5, 8); const gy = W / 2, dx = goalX - x, dy = gy - y, dd = Math.hypot(dx, dy); wall.forEach((m, i) => setPos(S, m, x + dx / dd * 9.15, y + dy / dd * 9.15 + (i - 1) * 0.9)); }
    }
    if (type === 'penalty') {
      onPitch(S, 0).concat(onPitch(S, 1)).forEach(m => { if (m !== taker && m.ref.pos !== 'GK') setPos(S, m, goalX === L ? L - 22 - S.rng.float(0, 8) : 22 + S.rng.float(0, 8), S.rng.float(14, 54)); });
      const g = gkOf(S, opp(team)); if (g) setPos(S, g, goalX === L ? L - 0.5 : 0.5, W / 2);
    }
    for (const t of [0, 1]) for (const mm of onPitch(S, t)) mm.moved = true;
    const cn = { freekick: '任意球', corner: '角球', penalty: '点球', throwin: '界外球', goalkick: '球门球' }[type];
    anim(S, { t: 'banner', text: cn });
    S.teams[opp(team)].ap = 0;
  }
  // 点球（方向心理战：0左 1中 2右）
  function penaltyKick(S, dir) {
    const T = S.teams[S.poss], a = carrier(S), D = S.teams[opp(S.poss)], g = gkOf(S, D.idx), r = S.rng;
    if (!S.setPiece || S.setPiece.type !== 'penalty') return { ok: false };
    const gkDir = r.weighted([0, 1, 2], d => d === 1 ? 1 : 2);
    const sk = A(a, 'pen') * .7 + A(a, 'cmp') * .3 + mod(S, a, 'penalty') + (a.ref.pressure - 50) / 10;
    let pGoal = clamp(sigmoid((sk - gkSkill(S, g) * 0.8) / 12 + 1.1), 0.4, 0.95);
    if (gkDir === dir) pGoal *= dir === 1 ? 0.35 : 0.55; else pGoal = Math.min(0.97, pGoal + 0.1);
    const miss = r.chance(dir === 1 ? 0.01 : 0.06);
    T.stats.shots++; a.st.shots++;
    S.setPiece = null; T.ap = 0;
    const gx = MG.goalX(a.team), ty = W / 2 + (dir - 1) * 2.6;
    if (!miss && r.chance(pGoal)) { T.stats.onTarget++; return goal(S, a, false, ty); }
    anim(S, { t: 'save', id: g ? g.id : null, x: gx, y: W / 2 + (gkDir - 1) * 2.6 });
    log(S, 'save', miss ? `${a.ref.short} 点球打飞了！` : `${g ? g.ref.short : '门将'} 扑出点球！`, { team: D.idx });
    if (g && !miss) { g.st.rating += 0.8; turnover(S, g); }
    else setPiece(S, D.idx, 'goalkick', gx === L ? L - 5.5 : 5.5, W / 2, g || nearestOf(S, D.idx, gx, W / 2));
    return { ok: true };
  }
  // 点球大战
  function shootoutKick(S, dir) {
    const so = S.shootout; if (!so || S.ended) return null;
    const t = so.turn % 2; const T = S.teams[t];
    const kickers = onPitch(S, t).sort((a, b) => (b.ref.sub.pen || 0) - (a.ref.sub.pen || 0));
    const k = kickers[so.order[t] % kickers.length]; so.order[t]++;
    const g = gkOf(S, opp(t));
    if (dir == null) dir = S.rng.weighted([0, 1, 2], d => d === 1 ? 0.6 : 1);
    const gkDir = S.rng.weighted([0, 1, 2], d => d === 1 ? 1 : 2);
    const sk = A(k, 'pen') * .7 + A(k, 'cmp') * .3 + mod(S, k, 'penalty') + ((k.ref.pressure || 50) - 50) / 8;
    let p = clamp(sigmoid((sk - gkSkill(S, g) * 0.8) / 12 + 1.1), 0.4, 0.95);
    if (gkDir === dir) p *= dir === 1 ? 0.35 : 0.55; else p = Math.min(0.97, p + 0.1);
    const scored = S.rng.chance(p);
    so.kicks[t].push(scored); if (scored) T.pens++;
    log(S, 'pens', `点球大战：${k.ref.short} ${scored ? '罚进 ✓' : '罚失 ✗'}　(${S.teams[0].pens}-${S.teams[1].pens})`, { team: t });
    so.turn++;
    const n0 = so.kicks[0].length, n1 = so.kicks[1].length, p0 = S.teams[0].pens, p1 = S.teams[1].pens;
    const rem0 = Math.max(0, 5 - n0), rem1 = Math.max(0, 5 - n1);
    if (n0 <= 5 && n1 <= 5 && (p0 + rem0 < p1 || p1 + rem1 < p0)) finish(S);
    else if (n0 >= 5 && n0 === n1 && p0 !== p1) finish(S);
    return { kicker: k.ref.short, scored, dir, gkDir, team: t };
  }

  // ---------- 防守阶段 ----------
  function defPreview(S, a) {
    const m = S.P[a.id]; const D = S.teams[m.team]; const c = carrier(S);
    const out = { ok: true, warn: [], ap: a.type === 'press' ? 2 : a.type === 'dskill' ? Sk.get(a.skill).ap : 1, p: null };
    if (S.phase !== 'defense' || m.team === S.poss) { out.ok = false; out.warn.push('当前不是你的防守阶段'); }
    if (a.type === 'dmove' && Math.hypot(a.x - m.x, a.y - m.y) > moveRange(S, m)) { out.ok = false; out.warn.push('超出移动范围'); }
    if (a.type === 'press') {
      const pr = 4 + mod(S, m, 'press') + (D.tactics.press - 3) * 0.6;
      if (!c || dist(m, c) > pr) { out.ok = false; out.warn.push(`距离持球人过远（逼抢范围 ${pr.toFixed(1)} 米）`); }
      else out.p = clamp(sigmoid((tackleSkill(S, m) - (A(c, 'dri') * .4 + A(c, 'ctl') * .3 + A(c, 'str') * .3 + mod(S, c, 'evade'))) / 9 - 1.2), 0.05, 0.8);
    }
    if (a.type === 'mark') { const t = S.P[a.target]; if (!t || t.team === m.team) { out.ok = false; out.warn.push('请选择对方球员'); } }
    if (a.type === 'dskill') { const r = Sk.canUse(S, m, a.skill); if (!r.ok) { out.ok = false; out.warn.push(r.why); } }
    if (out.ap > D.dp) { out.ok = false; out.warn.push('防守行动点不足'); }
    return out;
  }
  function defAct(S, a) {
    if (a.type === 'dend') { S.teams[opp(S.poss)].dp = 0; return { ok: true }; }
    const pv = defPreview(S, a); if (!pv.ok) return { ok: false, why: pv.warn.join('；') };
    const m = S.P[a.id], D = S.teams[m.team]; S.anim.length = 0;
    D.dp -= pv.ap;
    if (a.type === 'dmove') { setPos(S, m, a.x, a.y); m.moved = true; drain(S, m, 1.5); }
    if (a.type === 'mark') { m.mark = a.target; const t = S.P[a.target]; setPos(S, m, t.x + (m.team === 0 ? -1.6 : 1.6), t.y); m.moved = true; log(S, 'mark', `${m.ref.short} 贴身盯防 ${t.ref.short}`, { team: m.team, minor: true }); }
    if (a.type === 'dskill') { D.dp += pv.ap; const d = Sk.use(S, m, a.skill); D.dp -= 0; anim(S, { t: 'skill', id: m.id, name: d.name }); log(S, 'skill', `★ ${m.ref.short} 发动「${d.name}」`, { team: m.team }); }
    if (a.type === 'press') {
      const c = carrier(S); drain(S, m, 3);
      setPos(S, m, c.x + (m.x - c.x) * 0.25, c.y + (m.y - c.y) * 0.25);
      if (S.rng.chance(pv.p)) {
        const r = tackleOutcome(S, m, c);
        if (r.lost) { S.phase = 'attack'; S.turnIdx++; startAttack(S); return { ok: true, won: true }; }
        if (r.foul) { S.phase = 'attack'; startAttack(S); return { ok: true, foul: true }; }
      } else { m.beaten = S.turnIdx + 1; log(S, 'press', `${m.ref.short} 上抢落空`, { team: m.team }); if (S.rng.chance(0.12)) { const r = foul(S, m, c); if (r.foul) { S.phase = 'attack'; startAttack(S); return { ok: true, foul: true }; } } }
    }
    return { ok: true };
  }

  // ---------- 换人与 AI 临场管理 ----------
  function substitute(S, team, outId, inId) {
    const T = S.teams[team];
    if (T.subsLeft <= 0) return { ok: false, why: '换人名额已用完' };
    const o = S.P[outId], i = S.P[inId];
    if (!o || !i || o.off || !T.on.includes(outId) || !T.bench.includes(inId)) return { ok: false, why: '无效换人' };
    i.slot = o.slot; i.x = o.x; i.y = o.y;
    T.on[T.on.indexOf(outId)] = inId; T.bench.splice(T.bench.indexOf(inId), 1);
    o.off = true; o.subbedOff = true; T.subsLeft--; T._aura = null;
    if (S.ball.owner === outId) giveBall(S, i);
    if (T.captain === outId) T.captain = bestBy(S, T.on.filter(id => !S.P[id].off), m => m.ref.leadership || 50);
    S.add[S.half] += 0.3;
    log(S, 'sub', `换人：${i.ref.short} 替换 ${o.ref.short}`, { team });
    return { ok: true };
  }
  function aiManage(S) {
    for (const t of [0, 1]) {
      const T = S.teams[t]; if (T.ctrl === 'human') continue;
      const O = S.teams[opp(t)];
      // 战术随比分调整
      if (S.minute >= 65 && !T._adj) {
        if (T.score < O.score) { T.tactics.press = Math.min(5, T.tactics.press + 1); T.tactics.line = Math.min(5, T.tactics.line + 1); T.tactics.tempo = Math.min(5, T.tactics.tempo + 1); T._adj = 1; log(S, 'tactic', `${T.short} 落后，提高逼抢与进攻节奏`); }
        else if (T.score > O.score && S.minute >= 75) { T.tactics.line = Math.max(1, T.tactics.line - 1); T.tactics.tempo = Math.max(1, T.tactics.tempo - 1); T._adj = 1; log(S, 'tactic', `${T.short} 领先，收缩防线`); }
      }
      // 针对对手偏好调整防守宽度
      const ten = O.tendency, tot = Object.values(ten).reduce((a, b) => a + b, 0);
      if (tot > 12 && ten.wing / tot > 0.25) T.tactics.defWidth = 5;
      if (T.subsLeft <= 0 || S.minute < 55) continue;
      const tired = T.on.map(id => S.P[id]).filter(m => !m.off && (m.injured || m.stamina < 42) && S.ball.owner !== m.id).sort((a, b) => a.stamina - b.stamina);
      for (const o of tired.slice(0, 1)) {
        const fam = NX.M.FAMILY[o.ref.pos];
        let wantFam = fam;
        if (T.score < O.score && S.minute >= 68 && fam === 'D' && o.ref.pos !== 'GK') wantFam = 'A';
        const cand = T.bench.map(id => S.P[id]).filter(b => (NX.M.FAMILY[b.ref.pos] === wantFam || NX.M.FAMILY[b.ref.pos] === fam) && (b.ref.pos === 'GK') === (o.ref.pos === 'GK')).sort((a, b) => b.ref.ovr - a.ref.ovr)[0];
        if (cand) substitute(S, t, o.id, cand.id);
      }
    }
  }

  // ---------- 一键模拟（与完整比赛共用全部底层计算） ----------
  function simulate(S, maxSteps = 6000) {
    let steps = 0;
    while (!S.ended && steps++ < maxSteps) {
      S.anim.length = 0;
      if (S.phase === 'halftime') { resumeAfterBreak(S); continue; }
      if (S.phase === 'shootout') { shootoutKick(S, null); continue; }
      if (S.phase === 'attack') {
        if (needsAdvance(S)) { endAttack(S); continue; }
        const T = S.teams[S.poss];
        if (S.setPiece && S.setPiece.type === 'penalty') { penaltyKick(S, NX.AI.penDir(S)); continue; }
        const a = NX.AI.chooseAttack(S, S.poss);
        if (!a || a.type === 'end') { T.ap = 0; continue; }
        const r = act(S, a); if (!r.ok) T.ap = 0;
        continue;
      }
      if (S.phase === 'defense') {
        const D = S.teams[opp(S.poss)];
        if (D.dp <= 0) { endDefense(S); continue; }
        const a = NX.AI.chooseDefense(S, D.idx);
        if (!a || a.type === 'dend') { D.dp = 0; continue; }
        const r = defAct(S, a); if (!r.ok) D.dp = 0;
        continue;
      }
      break;
    }
    if (!S.ended) { log(S, 'info', '比赛因安全上限强制结束'); finish(S); S.forced = true; }
    S.anim.length = 0;
    return S.result;
  }
  function playerStats(S) { return Object.values(S.P).filter(m => m.st.mins > 0 || S.teams[m.team].on.includes(m.id)).map(m => ({ pid: m.ref.id, team: m.team, st: m.st, off: m.off, red: !!m.red, injured: m.injured, stamina: m.stamina, yellow: m.yellow })); }

  // 所有对外接口在调用时绑定当前比赛（引擎是单线程同步执行）
  const bind = f => function (S, ...a) { const prev = CUR; CUR = S; try { return f(S, ...a); } finally { CUR = prev; } };
  const B = { act, preview, defAct, defPreview, endAttack, endDefense, needsAdvance, resumeAfterBreak, substitute, simulate, penaltyKick, shootoutKick, playerStats, carryRange, moveRange, calcShot, calcPass, calcThrough, calcDribble, calcCarry, passKind, isOffside, carrier, onPitch, gkOf, dribbleSkill, tackleSkill, shotSkill, updateShape };
  for (const k in B) B[k] = bind(B[k]);
  NX.Match = Object.assign(B, { create, AP, A: (m, k, S) => { const p = CUR; CUR = S || CUR; try { return A(m, k); } finally { CUR = p; } } });
})(globalThis.NX = globalThis.NX || {});
