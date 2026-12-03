// 场景实验室：16 个战术场景 + 20 个门将场景（Node 测试与游戏内“比赛实验室”共用同一份定义）
// 每个场景：搭建球员站位 → 由 AI 按正常引擎规则执行若干行动 → 统计指标并给出判定
(function (NX) {
  'use strict';
  const L = 105, W = 68, MG = NX.MG;
  const BASE = { ST: [0, 7, -8, 0, -32, 2], CF: [-2, 4, 2, 4, -30, -4], CB: [-6, -28, -10, -16, 7, 6], CM: [-4, -4, 5, 2, -4, -2], CAM: [-2, 0, 6, 6, -26, -8], LW: [6, -2, -3, 6, -34, -8], RW: [6, -2, -3, 6, -34, -8], LM: [4, -6, 2, 3, -16, -4], RM: [4, -6, 2, 3, -16, -4], LB: [4, -22, -4, -4, 2, -2], RB: [4, -22, -4, -4, 2, -2], CDM: [-6, -14, 0, -6, 6, 4] };
  let seq = 1;
  function gen(rng, pos, ovr, tag) {
    const p = { id: 'lab' + (seq++), name: (tag || 'L') + seq, short: (tag || 'L') + seq, pos, alt: null, sub: {}, skills: [], cap: 99, leadership: 50, pressure: 50, injuryProne: 30, fitness: 100, age: 26 };
    const base = pos === 'GK' ? [ovr, ovr, ovr, ovr, ovr, ovr] : BASE[pos].map(o => ovr + o);
    NX.M.setMains(p, base, rng); p.skills = []; return p;
  }
  function team(rng, lvl, formation, opts) {
    const f = NX.FORMATIONS[formation || '4-3-3'];
    return Object.assign({ name: 'LAB' + lvl, short: 'L' + lvl, players: f.map(s => gen(rng, s[0], lvl)), bench: [], formation: formation || '4-3-3' }, opts || {});
  }
  // 真实门将（年代版本 + 独家技能），用于门将对比
  function realGK(key) {
    const e = NX.REAL.players.find(p => p.key === key); if (!e) return null;
    const w = { year: 2026, nextId: 1, players: {} };
    const p = NX.World.makeReal(w, new NX.RNG('lab'), e); p.fitness = 100; return p;
  }
  // 创建比赛并把所有球员放到指定位置（坐标以“进攻方向朝右”的主队视角给出）
  function make(seed, o) {
    const rng = new NX.RNG('labteam:' + (o.teamSeed || 'x'));
    const H = team(rng, o.hl || 75, o.hf || '4-3-3', { tactics: Object.assign({}, NX.Tactics.TEMPLATES.balanced, o.ht || {}) });
    const A = team(rng, o.al || 75, o.af || '4-4-2', { tactics: Object.assign({}, NX.Tactics.TEMPLATES.balanced, o.at || {}) });
    if (o.gk) { const g = typeof o.gk === 'string' ? realGK(o.gk) : gen(rng, 'GK', o.gk, 'GK'); if (g) A.players[0] = g; }
    if (o.hskills) H.players.forEach((p, i) => { if (o.hskills[i]) p.skills = o.hskills[i]; });
    const S = NX.Match.create({ seed, home: H, away: A, neutral: true, noLevelNorm: true, formSd: 0, weather: o.weather || { id: 'clear', cn: '晴朗' }, difficulty: o.diff || 'normal' });
    S.teams.forEach(T => { T.ctrl = 'ai'; T.dayForm = 0; });
    S.events.length = 0; S.anim.length = 0;
    return S;
  }
  // 放置：pos = { home: [[x,y]...11], away: [[x,y]...11] }，carrier = 主队第几号持球
  function place(S, pos, carrier, team) {
    for (const t of [0, 1]) { const arr = pos[t ? 'away' : 'home']; if (!arr) continue; S.teams[t].on.forEach((id, i) => { const m = S.P[id]; if (arr[i]) { m.x = arr[i][0]; m.y = arr[i][1]; } m.plan = null; m.moved = false; }); }
    const tt = team || 0; S.poss = tt; S.lastPoss = tt; S.possSince = S.clock - 20; S.setPiece = null;
    const c = S.P[S.teams[tt].on[carrier]];
    S.ball.owner = c.id; S.ball.x = c.x; S.ball.y = c.y; S.ball.flight = null;
    S.phase = 'attack'; S.teams[tt].ap = S.teams[tt].apMax = 6; S.teams[1 - tt].react = 1; S.turnover = false;
    S.teams.forEach((T, i) => { T.strat = NX.Brain.strategy(S, i); T._stratAt = S.clock; T._lh = null; T.pstate = NX.Brain.possState(S, i); });
    NX.Space.invalidate(S);
    for (const m of Object.values(S.P)) if (m.kst) m.kst.log.length = 0;
    return c;
  }
  // 由 AI 执行至多 n 个行动（同一引擎、同一规则），返回过程记录
  function runAI(S, n, opts) {
    const rec = { acts: [], lostAt: -1, shots: 0, goals: 0, startPoss: S.poss };
    for (let i = 0; i < n && !S.ended; i++) {
      if (S.phase !== 'attack') break;
      if (S.poss !== rec.startPoss && !(opts && opts.continueAfterLoss)) { rec.lostAt = i; break; }
      if (NX.Match.needsAdvance(S)) {
        if (S.turnover || !(opts && opts.cont)) break;
        // 真实流程：行动点用完 → 对方防守阶段（AI 防守行动）→ 本方新回合继续进攻
        NX.Match.endAttack(S);
        let g = 0; while (S.phase === 'defense' && g++ < 8) { const D = S.teams[1 - S.poss]; if (D.dp <= 0) { NX.Match.endDefense(S); break; } const da = NX.AI.chooseDefense(S, D.idx); if (!da || da.type === 'dend') D.dp = 0; else if (!NX.Match.defAct(S, da).ok) D.dp = 0; }
        S.anim.length = 0;
        if (S.phase !== 'attack' || S.poss !== rec.startPoss) { rec.lostAt = i; break; }
        rec.turns = (rec.turns || 0) + 1;
      }
      const a = NX.AI.chooseAttack(S, S.poss);
      if (!a || a.type === 'end') { rec.acts.push({ type: 'end' }); if (opts && opts.refill) { S.teams[S.poss].ap = 6; NX.Brain.tick(S, 2, null); continue; } break; }
      const g0 = S.teams[0].score + S.teams[1].score;
      const dec = S.decisions[a.from] ? S.decisions[a.from].chosen : a.type;
      const r = NX.Match.act(S, a);
      rec.acts.push({ type: a.type, label: dec, ok: r.ok, success: r.success, lost: r.lost, goal: r.goal });
      if (a.type === 'shot' || a.type === 'header') rec.shots++;
      if (S.teams[0].score + S.teams[1].score > g0) rec.goals++;
      S.anim.length = 0;
      if (!r.ok) break;
    }
    if (rec.lostAt < 0 && S.poss !== rec.startPoss) rec.lostAt = rec.acts.length;
    return rec;
  }
  const P = (S, t, i) => S.P[S.teams[t].on[i]];
  // 4-3-3 主队默认站位（向右进攻）与 4-4-2 客队站位
  const H433 = (dx = 0) => [[5, 34], [30 + dx, 8], [26 + dx, 26], [26 + dx, 42], [30 + dx, 60], [42 + dx, 22], [38 + dx, 34], [42 + dx, 46], [58 + dx, 10], [62 + dx, 34], [58 + dx, 58]];
  const A442 = (dx = 0) => [[100, 34], [78 + dx, 12], [80 + dx, 28], [80 + dx, 40], [78 + dx, 56], [64 + dx, 12], [66 + dx, 28], [66 + dx, 40], [64 + dx, 56], [52 + dx, 28], [52 + dx, 40]];

  // ======================= 16 个战术场景 =======================
  const TACTIC = [
    { id: 'T01', name: '后场出球 vs 高位逼抢', desc: '中卫持球，对手 4 人高位压迫；检验是否通过短传/后腰回撤安全出球，而不是盲目长传。',
      setup: S => place(S, { home: [[4, 34], [12, 6], [8, 26], [8, 42], [12, 62], [20, 22], [18, 34], [22, 46], [40, 10], [44, 34], [40, 58]], away: [[100, 34], [60, 12], [58, 28], [58, 40], [60, 56], [34, 16], [30, 30], [28, 42], [32, 54], [14, 24], [14, 44]] }, 2),
      n: 4, check: (S, r) => ({ pass: r.lostAt < 0 || r.lostAt >= 3, value: r.lostAt < 0 ? '保持球权' : `第 ${r.lostAt} 次行动丢球`, metric: r.lostAt < 0 ? 1 : 0 }) },
    { id: 'T02', name: '一侧拥堵时的转移', desc: '持球人在左路被 4 人包围，右路边锋大片空当；检验是否转移到弱侧。',
      setup: S => place(S, { home: [[5, 34], [40, 6], [30, 26], [30, 42], [40, 62], [46, 14], [38, 34], [50, 46], [60, 8], [64, 30], [62, 62]], away: [[100, 34], [72, 10], [76, 22], [78, 38], [80, 54], [50, 6], [54, 18], [60, 30], [70, 46], [48, 22], [58, 38]] }, 5),
      n: 2, check: (S, r) => { const sw = r.acts.some(a => /转移|长传/.test(a.label || '')) || MG.prog(0, S.ball.x) > 0 && S.ball.y > 40; return { pass: sw, value: r.acts.map(a => a.label).join(' → '), metric: sw ? 1 : 0 }; } },
    { id: 'T03', name: '边后卫套边', desc: '边锋在右路持球，右后卫具备套边倾向；检验右后卫是否自动套上、后腰是否补位。',
      setup: S => place(S, { home: H433(18).map((p, i) => i === 10 ? [78, 60] : p), away: A442(6) }, 10),
      n: 0, check: S => { NX.Brain.tick(S, 1.5, null); const rb = P(S, 0, 4), cov = NX.Match.onPitch(S, 0).some(m => m.plan && m.plan.beh === 'coverFB'); const ok = rb.plan && ['overlap', 'width', 'support'].includes(rb.plan.beh) && MG.prog(0, rb.x) > 50; return { pass: ok, value: `右后卫：${rb.plan ? rb.plan.cn : '—'}（x=${rb.x.toFixed(0)}）补位：${cov ? '有' : '无'}`, metric: ok ? 1 : 0 }; } },
    { id: 'T04', name: '3 打 2 快速反击', desc: '断球后 3 名进攻球员面对 2 名后卫；检验能否在少量行动内形成射门。',
      setup: S => place(S, { home: [[5, 34], [20, 8], [18, 28], [18, 40], [20, 60], [30, 22], [32, 34], [30, 46], [56, 14], [58, 34], [56, 54]], away: [[100, 34], [82, 26], [84, 42], [44, 12], [46, 56], [40, 20], [36, 30], [38, 40], [40, 50], [30, 26], [30, 44]] }, 9) && (S.possSince = S.clock - 1, S.teams[0].pstate = NX.Brain.possState(S, 0), NX.Match.carrier(S)),
      n: 8, runOpts: { cont: true }, check: (S, r) => ({ pass: r.shots > 0 || r.goals > 0, value: `射门 ${r.shots}，进球 ${r.goals}，行动：${r.acts.map(a => a.label).join(' → ')}`, metric: r.shots > 0 ? 1 : 0 }) },
    { id: 'T05', name: '打高位防线身后', desc: '对手防线压到中线附近；检验前锋是否沿越位线前插、是否出现直塞。',
      setup: S => place(S, { home: H433(0).map((p, i) => i >= 8 ? [52, p[1]] : p), away: [[86, 34], [56, 12], [55, 28], [55, 40], [56, 56], [44, 12], [42, 28], [42, 40], [44, 56], [34, 28], [34, 40]] }, 6, 0),
      opts: { ap: 6 }, n: 4, check: (S, r) => { const thr = r.acts.some(a => a.type === 'through' || /直塞|提前量/.test(a.label || '')); const runs = NX.Match.onPitch(S, 0).filter(m => m.plan && m.plan.beh === 'runInBehind').length; return { pass: thr || runs >= 1, value: `直塞/提前量：${thr ? '有' : '无'}，前插人数 ${runs}`, metric: thr ? 1 : 0 }; } },
    { id: 'T06', name: '面对低位密集防守', desc: '对手 10 人退守禁区前；检验是否耐心倒脚、避免远射乱射。',
      setup: S => place(S, { home: H433(22), away: [[103, 34], [92, 14], [94, 28], [94, 40], [92, 54], [84, 12], [86, 28], [86, 40], [84, 56], [76, 28], [76, 40]] }, 6),
      n: 5, check: (S, r) => { const longShots = r.acts.filter(a => /远射/.test(a.label || '')).length; return { pass: longShots <= 1, value: `远射 ${longShots} 次，行动：${r.acts.map(a => a.label).join(' → ')}`, metric: longShots <= 1 ? 1 : 0 }; } },
    { id: 'T07', name: '底线：传中/倒三角而非小角度强射', desc: '边锋突到底线，禁区内与弧顶都有队友；检验是否选择传中或倒三角回传，而不是在极小角度强行射门。',
      setup: S => place(S, { home: [[5, 34], [40, 8], [36, 26], [36, 42], [40, 60], [60, 22], [56, 34], [86, 40], [100, 58], [96, 32], [70, 10]], away: [[103, 34], [98, 52], [99, 36], [98, 28], [94, 14], [88, 20], [90, 30], [80, 44], [82, 56], [70, 30], [66, 44]] }, 8),
      n: 1, check: (S, r) => { const lab = (r.acts[0] || {}).label || ''; const ok = /倒三角|短传|提前量|传中/.test(lab) && !/射门/.test(lab); return { pass: ok, value: lab, metric: ok ? 1 : 0 }; } },
    { id: 'T08', name: '边路传中与包抄', desc: '边路持球进入最后三分之一；检验禁区内是否有 2-3 名球员分别包抄近门柱/点球点/远门柱。',
      setup: S => place(S, { home: H433(20).map((p, i) => i === 8 ? [84, 6] : p), away: A442(10) }, 8),
      n: 0, check: S => { NX.Brain.tick(S, 1, null); const inBox = NX.Match.onPitch(S, 0).filter(m => m.plan && m.plan.beh === 'boxAttack').length; return { pass: inBox >= 2, value: `包抄人数 ${inBox}`, metric: inBox }; } },
    { id: 'T09', name: '丢球后立即反抢', desc: '主队在前场丢球；检验 3 秒内是否有至少 2 名球员执行反抢。',
      setup: S => { const c = place(S, { home: H433(26), away: A442(4) }, 3, 1); S.possSince = S.clock; S.lastPoss = 1; return c; },
      n: 0, check: S => { NX.Brain.tick(S, 1.5, null); const cp = NX.Match.onPitch(S, 0).filter(m => m.plan && ['counterPress', 'press'].includes(m.plan.beh)).length; return { pass: cp >= 2, value: `反抢人数 ${cp}，球权状态 ${NX.Brain.STATE_CN[S.teams[0].pstate]}`, metric: cp }; } },
    { id: 'T10', name: '第一/第二/第三防守人分工', desc: '对方中场持球；检验施压、协防、封堵线路三种职责分别由不同球员承担。',
      setup: S => place(S, { home: H433(0), away: A442(0) }, 6, 1),
      n: 0, check: S => { NX.Brain.tick(S, 1, null); const b = k => NX.Match.onPitch(S, 0).filter(m => m.plan && m.plan.beh === k).length; const ok = (b('press') + b('contain') + b('counterPress')) >= 1 && b('cover') + b('counterPress') >= 1 && b('blockLane') >= 1; return { pass: ok, value: `施压 ${b('press') + b('contain')} / 协防 ${b('cover')} / 封堵 ${b('blockLane')} / 盯人 ${b('mark')}`, metric: ok ? 1 : 0 }; } },
    { id: 'T11', name: '后防线保持一条线', desc: '对方推进到中场；检验 4 名后卫纵向间距是否在 6 米以内。',
      setup: S => place(S, { home: H433(-4), away: A442(-14) }, 9, 1),
      n: 3, check: S => { const ln = [1, 2, 3, 4].map(i => P(S, 0, i)).filter(m => m.plan && ['holdLine', 'protectBox'].includes(m.plan.beh)); const xs = (ln.length >= 2 ? ln : [1, 2, 3, 4].map(i => P(S, 0, i))).map(m => m.x); const spread = Math.max(...xs) - Math.min(...xs); return { pass: spread <= 6, value: `后卫纵向间距 ${spread.toFixed(1)} 米`, metric: +spread.toFixed(1) }; } },
    { id: 'T12', name: '越位纪律', desc: '前锋自动跑位时不应站在越位位置；统计传球瞬间越位的次数。',
      setup: S => place(S, { home: H433(12), away: A442(0) }, 6),
      n: 6, check: S => { const off = S.teams[0].stats.offsides; return { pass: off === 0, value: `越位 ${off} 次`, metric: off }; } },
    { id: 'T13', name: '中卫带球推进 → 后腰补位', desc: '中卫带球前进到中场；检验后腰是否自动回撤补位。',
      setup: S => place(S, { home: H433(0).map((p, i) => i === 2 ? [44, 30] : p), away: A442(-6) }, 2),
      n: 0, check: S => { NX.Brain.assign(S); const cdm = P(S, 0, 6); const ok = cdm.plan && ['coverCB', 'restDef', 'hold'].includes(cdm.plan.beh); return { pass: ok, value: `后腰：${cdm.plan ? cdm.plan.cn : '—'}`, metric: ok ? 1 : 0 }; } },
    { id: 'T14', name: '中锋回撤 → 边锋前插', desc: '中锋回撤接球；检验至少一名边锋同时向防线身后前插。',
      setup: S => { const c = place(S, { home: H433(8), away: A442(0) }, 6); const st = P(S, 0, 9); NX.Brain.setPlan(S, st, 'dropDeep', NX.Brain.behTarget(S, st, 'dropDeep', c), 6, '测试'); return c; },
      n: 0, check: S => { NX.Brain.assign(S); const w = [8, 10].map(i => P(S, 0, i)).filter(m => m.plan && m.plan.beh === 'runInBehind').length; return { pass: w >= 1, value: `前插边锋 ${w}`, metric: w }; } },
    { id: 'T15', name: '领先时控制节奏', desc: '第 85 分钟领先 1 球；检验球队策略切换为拖慢节奏/稳固防守。',
      setup: S => { S.minute = 85; S.teams[0].score = 1; const c = place(S, { home: H433(0), away: A442(0) }, 6); return c; },
      n: 0, check: S => { const st = S.teams[0].strat; const ok = ['slowDown', 'solidDefense'].includes(st.mode); return { pass: ok, value: `策略：${st.cn} / ${st.inCn}`, metric: ok ? 1 : 0 }; } },
    { id: 'T16', name: '落后时全力进攻', desc: '第 80 分钟落后 1 球；检验策略切换为紧急进攻、留守人数减少、高位逼抢。',
      setup: S => { S.minute = 80; S.teams[1].score = 1; return place(S, { home: H433(10), away: A442(0) }, 6); },
      n: 0, check: S => { const st = S.teams[0].strat; const ok = st.mode === 'allOut' && st.restDef <= 1 && st.inMode === 'highPress'; return { pass: ok, value: `策略：${st.cn} / ${st.inCn}，留守 ${st.restDef}`, metric: ok ? 1 : 0 }; } },
  ];

  // ======================= 20 个门将场景 =======================
  // 门将为客队（防守右侧球门 x=105）。shot(S, shooterIdx, opts) 直接走引擎射门流程。
  const FWD = (x, y) => H433(30).map((p, i) => i === 9 ? [x, y] : p);
  const LOWD = (extra) => { const a = [[103.5, 34], [90, 14], [92, 28], [92, 40], [90, 54], [80, 16], [82, 30], [82, 40], [80, 52], [70, 28], [70, 40]]; return extra ? extra(a) : a; };
  function shotStats(S, out) { return out; }
  const GKS = [
    { id: 'G01', name: '25 米正面远射', setup: S => place(S, { home: FWD(80, 34), away: LOWD(a => { a[2] = [94, 26]; a[3] = [94, 42]; a[6] = [70, 22]; a[7] = [70, 46]; return a; }) }, 9), action: 'shot' },
    { id: 'G02', name: '20 米近角低射', setup: S => place(S, { home: FWD(86, 24), away: LOWD(a => { a[2] = [95, 30]; a[6] = [76, 18]; return a; }) }, 9), action: 'shot' },
    { id: 'G03', name: '禁区内 9 米近射', setup: S => place(S, { home: FWD(96, 36), away: LOWD(a => { a[2] = [99, 26]; a[3] = [97, 44]; return a; }) }, 9), action: 'shot' },
    { id: 'G04', name: '小角度射门', setup: S => place(S, { home: FWD(100, 22), away: LOWD(a => { a[1] = [96, 12]; a[2] = [99, 30]; return a; }) }, 9), action: 'shot' },
    { id: 'G05', name: '单刀（门将前出封角）', setup: S => place(S, { home: FWD(90, 34), away: LOWD(a => { a[1] = [80, 14]; a[2] = [82, 26]; a[3] = [82, 42]; a[4] = [80, 54]; return a; }) }, 9), action: 'shot', prep: 2 },
    { id: 'G06', name: '吊射（门将站位靠前）', setup: S => { const c = place(S, { home: FWD(78, 34), away: LOWD(a => { a[0] = [93, 34]; a[2] = [86, 26]; a[3] = [86, 42]; return a; }) }, 9); return c; }, action: 'chip' },
    { id: 'G07', name: '低平球射门', setup: S => place(S, { home: FWD(88, 30), away: LOWD() }, 9), action: 'shot', opts: { high: false } },
    { id: 'G08', name: '大力高球射门', setup: S => place(S, { home: FWD(85, 38), away: LOWD() }, 9), action: 'shot', opts: { high: true } },
    { id: 'G09', name: '人群遮挡视线的射门', setup: S => place(S, { home: FWD(82, 34).map((p, i) => i === 8 ? [94, 33] : i === 10 ? [92, 36] : p), away: LOWD(a => { a[2] = [93, 33]; a[3] = [91, 35]; a[6] = [88, 34]; return a; }) }, 9), action: 'shot' },
    { id: 'G10', name: '禁区内身后直塞（出击）', setup: S => place(S, { home: H433(28).map((p, i) => i === 7 ? [70, 34] : i === 9 ? [85, 30] : p), away: LOWD(a => { a[2] = [86, 26]; a[3] = [84, 40]; a[1] = [82, 12]; a[4] = [82, 56]; return a; }) }, 7), action: 'through', thr: [9, 97, 32] },
    { id: 'G11', name: '禁区外身后球（清道夫门将）', setup: S => place(S, { home: H433(10).map((p, i) => i === 7 ? [50, 34] : i === 9 ? [63, 30] : p), away: [[96, 34], [66, 12], [64, 26], [64, 40], [66, 56], [54, 16], [56, 30], [56, 40], [54, 52], [46, 28], [46, 40]] }, 7), action: 'through', thr: [9, 82, 32] },
    { id: 'G12', name: '传中：近门柱落点（接球）', setup: S => place(S, { home: H433(26).map((p, i) => i === 8 ? [92, 6] : i === 9 ? [94, 34] : p), away: LOWD(a => { a[1] = [86, 22]; a[5] = [76, 24]; return a; }) }, 8), action: 'cross', to: 9, land: [99, 30] },
    { id: 'G13', name: '传中：禁区人群密集（拳击）', setup: S => place(S, { home: H433(26).map((p, i) => i === 8 ? [92, 6] : i === 9 ? [97, 32] : i === 7 ? [96, 36] : i === 10 ? [98, 38] : p), away: LOWD(a => { a[1] = [86, 22]; a[5] = [76, 24]; a[2] = [97, 33]; a[3] = [97, 37]; a[6] = [96, 30]; return a; }) }, 8), action: 'cross', to: 9, land: [98, 34] },
    { id: 'G14', name: '角球（定位球战术站位）', setup: S => { place(S, { home: H433(30), away: LOWD() }, 8); return NX.Match.startSetPiece(S, 0, 'corner', 104.5, 0.5); }, action: 'corner' },
    { id: 'G15', name: '点球', setup: S => place(S, { home: FWD(94, 34), away: LOWD() }, 9), action: 'penalty' },
    { id: 'G16', name: '扑救后的补射（二次反应）', setup: S => place(S, { home: FWD(93, 30).map((p, i) => i === 10 ? [95, 38] : i === 8 ? [92, 26] : p), away: LOWD() }, 9), action: 'shot', follow: 3 },
    { id: 'G17', name: '回传门将后遭逼抢', setup: S => { const c = place(S, { home: [[3, 34], [22, 10], [8, 24], [8, 44], [22, 58], [26, 22], [28, 34], [26, 46], [44, 12], [46, 34], [44, 56]], away: [[100, 34], [72, 10], [72, 26], [72, 42], [72, 58], [52, 20], [52, 34], [52, 48], [12, 22], [11, 44], [18, 34]] }, 0, 0); return c; }, action: 'dist', gkTeam: 0 },
    { id: 'G18', name: '出球循环防护', setup: S => { const c = place(S, { home: [[3, 34], [18, 8], [9, 26], [9, 42], [18, 60], [24, 22], [26, 34], [24, 46], [44, 12], [46, 34], [44, 56]], away: [[100, 34], [72, 10], [72, 26], [72, 42], [72, 58], [56, 20], [56, 34], [56, 48], [30, 22], [30, 46], [34, 34]] }, 0, 0); S.gkLoop = 2; return c; }, action: 'dist', gkTeam: 0 },
    { id: 'G19', name: '雨天射门（手控球与脱手）', setup: S => place(S, { home: FWD(86, 34), away: LOWD() }, 9), action: 'shot', weather: { id: 'rain', cn: '雨天' } },
    { id: 'G20', name: '本方控球时的站位（前移接应）', setup: S => place(S, { home: H433(0), away: LOWD(a => a.map((p, i) => i === 0 ? p : [p[0] - 30, p[1]])) }, 6, 1), action: 'position' },
  ];
  // 执行一个门将场景，返回结构化结果（用于统计）
  function runGK(sc, seed, gkSpec) {
    const S = make(seed, { gk: gkSpec, weather: sc.weather });
    if (sc.weather) S.weather = sc.weather;
    const c = sc.setup(S);
    const gk = NX.Match.gkOf(S, sc.gkTeam != null ? sc.gkTeam : 1);
    for (let i = 0; i < (sc.prep || 1); i++) { S.tickAt = 0; NX.Keeper.position(S, gk, 0.8); }
    const ideal = NX.Keeper.idealPosition(S, gk);
    const res = { id: sc.id, posErr: Math.hypot(ideal.x - gk.x, ideal.y - gk.y), state: gk.kst ? gk.kst.state : null };
    const g0 = S.teams[0].score;
    if (sc.action === 'shot' || sc.action === 'chip') {
      const sk = NX.Match.shotSkill(S, c, false);
      const pOT = NX.Match.calcShot(S, c, false, null).pOT;
      const out = NX.Keeper.resolveShot(S, c, gk, Object.assign({ sk, chip: sc.action === 'chip' }, sc.opts || {}), S.rng.chance(sc.action === 'chip' ? 0.75 : pOT));
      Object.assign(res, { result: out.result, react: out.react, saveP: out.save ? out.save.p : null, onTarget: !['miss', 'post'].includes(out.result) });
      if (sc.follow && ['parryDanger', 'fumble'].includes(out.result)) {
        // 二次反应：球落在门前，补射方与门将争抢
        const lx = 105 - S.rng.float(3, 7), ly = 34 + S.rng.float(-4, 4);
        const near = NX.Match.onPitch(S, 0).concat([gk]).map(m => ({ m, t: NX.Space.tReach(m, lx, ly) + (m === gk ? 0.35 : 0) })).sort((a, b) => a.t - b.t)[0];
        res.second = near.m === gk ? 'gk' : 'attacker';
      }
    } else if (sc.action === 'through') {
      const [ri, tx, ty] = sc.thr; const rec = P(S, 0, ri);
      const tc = NX.Match.calcThrough(S, c, rec, tx, ty, null);
      const sd = NX.Keeper.sweepDecision(S, gk, { x: tx, y: ty }, Math.max(tc.recT, tc.tf));
      const r = NX.Match.act(S, { type: 'through', from: c.id, to: rec.id, x: tx, y: ty });
      Object.assign(res, { result: S.events.some(e => e.type === 'offside') ? 'offside' : S.poss === 1 ? (S.ball.owner === gk.id ? 'gkWon' : 'defWon') : 'attWon', sweepGo: sd.go, sweepMargin: sd.margin, ok: r.ok });
    } else if (sc.action === 'cross') {
      const rec = P(S, 0, sc.to); rec.x = Math.min(rec.x, NX.Space.offLineOf(S, 0) - 0.5); NX.Brain.setPlan(S, rec, 'receive', { x: sc.land[0], y: sc.land[1] }, 4, '跑向传中落点');
      const near = (t, rr) => NX.Match.onPitch(S, t).filter(m => m !== gk && Math.hypot(m.x - sc.land[0], m.y - sc.land[1]) < rr).length;
      const cd = NX.Keeper.crossDecision(S, gk, { x: sc.land[0], y: sc.land[1] }, near(0, 4), near(1, 4));
      const r = NX.Match.act(S, { type: 'cross', from: c.id, to: rec.id });
      const last = S.events.filter(e => e.type === 'save' || e.type === 'gkerr').pop();
      Object.assign(res, { decision: cd.act, claimP: cd.p || 0, result: last ? (last.type === 'gkerr' ? 'gkError' : /击出/.test(last.text) ? 'punch' : 'claim') : (S.poss === 0 ? 'attWon' : 'defWon'), ok: r.ok });
    } else if (sc.action === 'corner') {
      const g = NX.Match.gkOf(S, 1);
      const lx = 105 - S.rng.float(3, 10), ly = 34 + S.rng.float(-7, 7);
      const near = (t, rr) => NX.Match.onPitch(S, t).filter(m => m !== g && Math.hypot(m.x - lx, m.y - ly) < rr).length;
      const cd = NX.Keeper.crossDecision(S, g, { x: lx, y: ly }, 3, 3);
      Object.assign(res, { decision: cd.act, claimP: cd.p || 0, result: cd.act === 'stay' ? 'stay' : S.rng.chance(cd.p) ? cd.act : 'gkError' });
      void near;
    } else if (sc.action === 'penalty') {
      const dir = S.rng.weighted([0, 1, 2], d => d === 1 ? 0.5 : 1);
      const sk = (c.ref.sub.pen || 60) * 0.7 + (c.ref.sub.cmp || 60) * 0.3;
      const pk = NX.Keeper.penalty(S, c, gk, dir, sk);
      Object.assign(res, { result: S.rng.chance(pk.p) ? 'goal' : 'saved', guessed: pk.gkDir === dir });
    } else if (sc.action === 'dist') {
      const d = NX.Keeper.distribute(S, gk);
      const tgt = d.to ? S.P[d.to] : null;
      Object.assign(res, { result: d.label || d.type, toGK: false, backToDef: tgt ? MG.prog(gk.team, tgt.x) < 30 : false, prog: tgt ? +MG.prog(gk.team, tgt.x).toFixed(0) : 0, pressedTarget: tgt ? MG.nearestOpp(S, tgt).d < 6 : false });
      if (d.type === 'pass') { const r = NX.Match.act(S, { type: 'pass', from: gk.id, to: d.to }); res.kept = r.ok && S.poss === gk.team; }
    } else if (sc.action === 'position') {
      NX.Keeper.position(S, gk, 3);
      res.depth = Math.abs(gk.x - (gk.team === 0 ? 0 : 105)); res.state = gk.kst.state; res.result = res.state;
    }
    res.goal = S.teams[0].score > g0 || res.result === 'goal';
    res.states = gk.kst ? gk.kst.log.map(l => l.st) : [];
    return res;
  }
  function runTactic(sc, seed) {
    const S = make(seed, sc.make || {});
    sc.setup(S);
    const r = runAI(S, sc.n != null ? sc.n : 3, sc.runOpts);
    const out = sc.check(S, r);
    return Object.assign({ id: sc.id, name: sc.name }, out);
  }
  NX.Scenarios = { TACTIC, GKS, make, place, runAI, runGK, runTactic, team, realGK };
})(globalThis.NX = globalThis.NX || {});
