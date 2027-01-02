// 回合制比赛引擎（纯逻辑，不依赖任何渲染）。动画层只读取 S.anim / S.events。
(function (NX) {
  'use strict';
  const { clamp, sigmoid, dist, segDist } = NX.U; const U_clamp = clamp;
  const MG = NX.MG, Sk = NX.Skills;
  const L = 105, W = 68;
  NX.TUNE = Object.assign({ pG0: -0.15, pOT0: 2.3, shotW: 3.5, react: 1, reactK: 0.5, formSd: 5.5, lowBlock: 8, crowd: 2.5, vShot: 0.8, lookK: 0.3, ap: 6, autoTk: 0.4, gk0: 0.3, dispK: 0.45, ctlK: 0.006 }, NX.TUNE || {});
  const BASE_AP = 6, BASE_DP = 3, BASE_REACT = 1;
  const AP = { headPass: 1, move: 1, run: 1, carry: 1, pass: 1, long: 2, through: 2, cross: 2, dribble: 2, shot: 2, header: 2, onetwo: 2 }; // v2：射门 2 AP（连续移动的防守让进攻回合更短）

  // Compact whole-match trajectory: draw the actual recorded pitch, not invented highlights.
  function traceFrame(S,force=false){
    const t=S.trace;if(!t)return;
    const sec=Math.max(0,(S.minute||0)*60+(S.sec||0)),last=t.frames.at(-1),a=S.teams[0].score,b=S.teams[1].score;
    if(!force&&last&&sec>=last[0]&&sec-last[0]<30&&last[1]===a&&last[2]===b)return;
    const pos=[];for(const T of S.teams)for(const id of T.on){const m=S.P[id];if(!m||m.off)continue;let i=t.ids.indexOf(m.ref.id);if(i<0){i=t.ids.length;t.ids.push(m.ref.id);t.names.push(NX.M.displayName(m.ref));}pos.push([i,Math.round(m.x*10),Math.round(m.y*10),T.idx]);}
    const next=[sec,a,b,Math.round(S.ball.x*10),Math.round(S.ball.y*10),pos];if(t.frames.length>=300)t.frames.splice(1,1);t.frames.push(next);
  }
  // ---------- 创建 ----------
  function create(spec) {
    const rng = new NX.RNG(spec.seed || 'match');
    const S = { L, W, rng, seedState: 0, teams: [], P: {}, ball: { x: L / 2, y: W / 2, owner: null }, poss: 0, phase: 'kickoff', minute: 0, sec: 0, half: 1,
      add: { 1: 0, 2: 0, 3: 0, 4: 0 }, turnIdx: 0, passChain: 0, counterTurn: false, assistCand: null, events: [], anim: [], knockout: !!spec.knockout, aggregate: spec.aggregate || null,
      noSkills: !!spec.noSkills, ended: false, shootout: null, refStrict: spec.refStrict || 55, refName: spec.refName || '主裁判', weather: spec.weather || pickWeather(rng),
      difficulty: spec.difficulty || 'normal', injuryK: spec.injuryK || 1, pairs: {}, refBias: spec.refBias || null, stallCount: [0, 0], lastProg: [0, 0], turnover: false, homeAdv: spec.neutral ? 0 : 2, kickoffTeam: 0, ctx: spec.ctx || null, maxEvents: 400 };
    [spec.home, spec.away].forEach((t, i) => {
      const T = { idx: i, id: t.id, name: t.name, short: t.short || String(t.name||t.id||'TEAM').slice(0, 3).toUpperCase(), colors: Array.isArray(t.colors)&&typeof t.colors[0]==='string' ? t.colors : (i ? ['#e84a5f', '#fff'] : ['#33d1ff', '#001']),
        formation: t.formation || '4-3-3', slots: NX.validFormation(t.slots)?t.slots.map(r=>r.slice()):NX.FORMATIONS[t.formation] || NX.FORMATIONS['4-3-3'], tactics: Object.assign({}, NX.Tactics.TEMPLATES.balanced, t.tactics || {}),
        on: [], bench: [], subsLeft: 5, score: 0, pens: 0, ap: 0, dp: 0, react: 0, buffs: [], captain: null, pk: null, fk: null, ck: null, mgr: Object.assign({}, t.mgr || {}),
        scout:t.scout,ctrl: t.ctrl || 'ai', difficulty: t.difficulty, coach: t.coach, reactPolicy: t.reactPolicy || 'balanced', tendency: { short: 0, long: 0, through: 0, wing: 0, dribble: 0, shot: 0, left: 0, right: 0 },
        stats: { shots: 0, onTarget: 0, passes: 0, passOk: 0, tackles: 0, fouls: 0, yellows: 0, reds: 0, corners: 0, offsides: 0, possTurns: 0, xg: 0, skills: 0, saves: 0 } };
      S.teams.push(T);
      const seen=new Set(), valid=p=>p&&p.id!=null&&NX.M.POS.includes(p.pos)&&(p.sub||p.main||Number.isFinite(p.ovr))&&!p.retired;
      const available=p=>valid(p)&&!p.injury&&!p.ban;
      const distinct=(rows,test)=>(Array.isArray(rows)?rows:[]).filter(p=>test(p)&&!seen.has(p.id)&&(seen.add(p.id),true));
      const xi=distinct(t.players,valid), reserves=distinct(t.bench,available);
      while(xi.length<11&&reserves.length)xi.push(reserves.shift());
      if(xi.length<11)throw Error(T.name+' 可用球员不足11人，请调整阵容后重试');
      xi.slice(0,11).forEach((p,si)=>{const m=mkMP(S,p,i,si);T.on.push(m.id);});
      T.startingPlayers = T.on.map(id => S.P[id].ref.id);
      reserves.slice(0,9).forEach(p => { const m = mkMP(S, p, i, -1); T.bench.push(m.id); });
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
    S.reports=spec.reports||[{},{}];
    for(const t of S.teams) if(t.ctrl==="ai") reviewPlan(S,t,S.teams[1-t.idx]);
    applyBonds(S, spec.dynBonds || {});
    if(spec.userClub&&S.teams.some(t=>t.id===spec.userClub))S.trace={ids:[],names:[],frames:[]};
    const prevCur = CUR; CUR = S;
    if (NX.Referee) NX.Referee.setup(S, spec);
    resetKickoff(S, 0);
    NX.Brain.init(S);
    S.phase = 'attack'; startAttack(S, true);
    if (spec.penaltiesOnly) { S.phase = 'shootout'; S.shootout = { kicks: [[], []], turn: 0, order: [0, 0] }; S.anim.length = 0; }
    log(S, 'info', `比赛开始！${S.teams[0].name} vs ${S.teams[1].name}　天气：${S.weather.cn}　主裁判：${S.refName}`);
    traceFrame(S,true);
    CUR = prevCur;
    return S;
  }
  function pickWeather(rng) { return rng.weighted([{ id: 'clear', cn: '晴朗' }, { id: 'rain', cn: '雨天' }, { id: 'wind', cn: '大风' }, { id: 'snow', cn: '雪天' }, { id: 'night', cn: '夜场灯光' }], w => ({ clear: 6, rain: 2, wind: 1.2, snow: 0.5, night: 2 }[w.id])); }
  function mkMP(S, p, team, slot) {
    const m = { id: 'm' + team + '_' + p.id, ref: NX.M.matchRole(p,S.teams[team].slots[slot]?.[0]||p.pos), naturalRef: p, team, slot, x: 0, y: 0, stamina: clamp(Number.isFinite(p.fitness) ? p.fitness : 100, 30, 100), yellow: 0, off: false, injured: !!(p.injury > 0),
      buffs: [], cd: {}, ultUsed: {}, mark: null, moved: false, beaten: -1, skills: Array.isArray(p.skills)?p.skills.slice():[], fromCross: false,
      st: { passes: 0, passOk: 0, shots: 0, goals: 0, assists: 0, tackles: 0, ints: 0, saves: 0, dribbles: 0, key: 0, losses: 0, rating: 6.0, mins: 0 } };
    if (p.hiddenSkill && p.hiddenAwake) m.skills.push(p.hiddenSkill);
    S.P[m.id] = m; return m;
  }
  function bestBy(S, ids, f) { let b = null, bv = -1e9; for (const id of ids) { const v = f(S.P[id]); if (v > bv) { bv = v; b = id; } } return b; }
  // 羁绊：历史羁绊（按人物）+ 动态羁绊（原创球员长期配合）
  function applyBonds(S, dyn) {
    S.activeBonds = [[], []];
    S.teams.forEach((T, ti) => {
      const normalize=x=>String(x||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
      const persons=new Map(),ambiguous=new Set();
      T.on.forEach(id=>{const m=S.P[id];if(!m.ref.person||m.ref.real===false)return;for(const n of [m.ref.person,m.ref.latin]){const k=normalize(n);if(!k)continue;if(persons.has(k)&&persons.get(k)!==m)ambiguous.add(k);else persons.set(k,m);}});
      for(const B of NX.REAL.BONDS){
        const present=[...new Set(B.members.map(n=>{const k=normalize(n);return ambiguous.has(k)?null:persons.get(k);}).filter(Boolean))];
        const need=Math.min(B.members.length,B.members.length>=3?3:2);
        if(present.length>=need){
          present.forEach(m=>{const skill='b_'+B.effect;if(!m.skills.includes(skill))m.skills.push(skill);m.bondMates=[...new Set([...(m.bondMates||[]),...present.filter(x=>x!==m).map(x=>x.id)])];});
          S.activeBonds[ti].push({name:B.name,members:present.map(m=>m.ref.name),effect:B.effect});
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
  function weatherMod(S, kind, m) {
    const w = S.weather.id;
    if (m && m.ref.gear && m.ref.gear.special === 'rainGrip' && (w === 'rain' || w === 'snow')) return Math.round(weatherMod(S, kind) * 0.2 * 10) / 10; // 雨战防滑鞋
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
  // 动画时间线：每个动画带 at（开始秒）与 dur（持续秒）。足球飞行推进时间游标，球员移动与之并行。
  const BALL_V = { shot: 26, arc: 19, pass: 15 };
  function anim(S, a) {
    if (S.fast && (a.t === 'move' || a.t === 'own' || a.t === 'text')) return;
    if (a.at == null) a.at = S.aclock || 0;
    if (a.t === 'ball' && a.dur == null) { const d = Math.hypot(a.x - a.fx, a.y - a.fy); a.dur = Math.max(0.15, d / (a.shot ? BALL_V.shot : a.arc ? BALL_V.arc : BALL_V.pass) + (a.arc ? 0.25 : 0)); }
    if (a.dur == null) a.dur = a.t === 'move' ? 0.45 : 0;
    S.anim.push(a);
    if (a.t === 'ball') { S.aclock = a.at + a.dur; S.ball.flight = { fx: a.fx, fy: a.fy, x: a.x, y: a.y, at: a.at, dur: a.dur, shot: !!a.shot }; }
  }
  function setPos(S, m, x, y, at, dur) {
    const fx = m.x, fy = m.y; m.x = clamp(x, 0.5, L - 0.5); m.y = clamp(y, 0.5, W - 0.5);
    const d = Math.hypot(m.x - fx, m.y - fy);
    if (S._touched) S._touched.add(m.id);
    if (m.distRun != null && d < 40) m.distRun += d;
    anim(S, { t: 'move', id: m.id, fx, fy, x: m.x, y: m.y, at: at != null ? at : (S.aclock || 0), dur: dur != null ? dur : Math.max(0.3, d / (NX.Space ? NX.Space.speed(m) * 0.9 : 7)) });
  }
  function giveBall(S, m) { S.ball.owner = m.id; S.ball.x = m.x; S.ball.y = m.y; S.ball.flight = null; anim(S, { t: 'own', id: m.id }); }
  function moveRange(S, m) { return 5 + A(m, 'spd') * 0.05 + mod(S, m, 'move'); }
  function carryRange(S, m) { return 3 + A(m, 'acc') * 0.03 + A(m, 'spd') * 0.02 + mod(S, m, 'carry') + weatherMod(S, 'carry', m); }
  function drain(S, m, v) { const save = clamp(mod(S, m, 'staminaSave'), 0, 70); m.stamina = clamp(m.stamina - v * (1 - save / 100) * (1.15 - A(m, 'sta') / 300), 0, 100); }
  function secondLastDefProg(S, att) {
    const d = onPitch(S, opp(att)).map(o => MG.prog(att, o.x)).sort((a, b) => b - a);
    return d.length >= 2 ? d[1] : 105;
  }
  function offMargin(S, m) { return MG.prog(m.team, m.x) - Math.max(MG.prog(m.team, S.ball.x), secondLastDefProg(S, m.team)); }
  function isOffside(S, m) {
    if (S._offCall && S._offCall.id === m.id) return S._offCall.v; // 本次传球的助理裁判判罚（可能漏判/误判）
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
    S.aclock = 0;
    if (!S.setPiece && S.phase !== 'halftime') NX.Brain.reshape(S, 3);
    if(S.forfeit!=null){const loser=S.teams[S.forfeit],winner=S.teams[opp(S.forfeit)];winner.score=Math.max(winner.score,loser.score+3);finish(S);return;}
    // Capture completed phases once, independently of the review cadence.
    for(const t of S.teams){
      if(!t.scout)continue;
      const other=S.teams[1-t.idx];
      if(S.minute>=30 && !t.openingReview)t.openingReview={
        created:t.stats.xg,against:other.stats.xg,margin:t.score-other.score,
        uneven:t.on.length!==other.on.length};
      if(S.minute>=45 && !t.halfTime)t.halfTime={created:t.stats.xg,against:other.stats.xg};
    }
    aiManage(S);
    traceFrame(S);
    const ends = { 1: 45, 2: 90, 3: 105, 4: 120 };
    if (S.minute >= ends[S.half] + S.add[S.half]) endPeriod(S);
  }
  function endPeriod(S) {
    const t0 = S.teams[0], t1 = S.teams[1];
    if (S.half === 1 || S.half === 3) { log(S, 'whistle', S.half === 1 ? `半场结束 ${t0.score}-${t1.score}` : `加时上半场结束 ${t0.score}-${t1.score}`); S.half++; S.minute = { 2: 45, 4: 105 }[S.half]; S.sec = 0; S.phase = 'halftime'; anim(S, { t: 'banner', text: '中场休息' }); return; }
    const tied = t0.score + (S.aggregate?.[0] || 0) === t1.score + (S.aggregate?.[1] || 0);
    if (S.half === 2 && S.knockout && tied) { log(S, 'whistle', `常规时间结束 ${t0.score}-${t1.score}，进入加时赛`); S.half = 3; S.minute = 90; S.sec = 0; S.phase = 'halftime'; return; }
    if (S.half === 4 && tied) { log(S, 'whistle', `加时赛结束 ${t0.score}-${t1.score}，进入点球大战`); S.phase = 'shootout'; S.shootout = { kicks: [[], []], turn: 0, order: [0, 0] }; return; }
    finish(S);
  }
  function finish(S) {
    S.ended = true; S.phase = 'ended';
    traceFrame(S,true);
    const [a, b] = S.teams;
    let txt = `全场结束 ${a.name} ${a.score}-${b.score} ${b.name}`;
    if (S.shootout) txt += `（点球 ${a.pens}-${b.pens}）`;
    log(S, 'whistle', txt); anim(S, { t: 'banner', text: '全场结束' });
    // 跑动距离：引擎行动时间轴上的移动距离按“比赛真实时长 / 行动时间轴”换算为全场公里数（估算）
    const kScale = S.clock > 0 ? S.minute * 60 / S.clock : 0;
    for (const m of Object.values(S.P)) if (m.distRun) m.st.km = +(m.distRun * kScale / 1000).toFixed(1);
    for (const m of Object.values(S.P)) {
      if (m.st.mins === 0 && !S.teams[m.team].on.includes(m.id)) continue;
      const T = S.teams[m.team], O = S.teams[opp(m.team)];
      if (O.score === 0 && m.st.mins >= 60 && ['GK', 'CB', 'LB', 'RB'].includes(m.ref.pos)) m.st.rating += 0.6;
      if (T.score > O.score) m.st.rating += 0.3;
      m.st.rating = clamp(Math.round(m.st.rating * 10) / 10, 3, 10);
    }
    const totalA=a.score+(S.aggregate?.[0]||0), totalB=b.score+(S.aggregate?.[1]||0);
    S.result = { home: a.score, away: b.score, pens: S.shootout ? [a.pens, b.pens] : null,
      winner: totalA > totalB ? 0 : totalB > totalA ? 1 : S.shootout ? (a.pens > b.pens ? 0 : 1) : -1 };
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
    const k = fwd[0] || onPitch(S,team)[0]; k.x = L / 2 - (team === 0 ? 0.6 : -0.6); k.y = W / 2;
    for (const m of Object.values(S.P)) { m.moved = true; m.plan = null; m.markOn = null; }
    const pos = {}; for (const m of Object.values(S.P)) pos[m.id] = [m.x, m.y];
    anim(S, { t: 'reset', pos, ball: [k.x, k.y] });
    giveBall(S, k);
    if (S.clock != null) { S.possSince = S.clock; S.lastPoss = team; }
    S.kickoff = { team };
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
    if (S._headPass) s = A(a, 'hea') * .6 + A(a, 'spa') * .2 + A(a, 'cmp') * .2 - 9 + mod(S, a, 'header'); // 头球摆渡 / 头球传球
    else if (kind === 'pass') s = A(a, 'spa') * .6 + A(a, 'vis') * .2 + A(a, 'cmp') * .2 + mod(S, a, 'pass') + weatherMod(S, 'pass', a);
    else if (kind === 'long') s = A(a, 'lpa') * .6 + A(a, 'vis') * .3 + A(a, 'cmp') * .1 + mod(S, a, 'longPass') + weatherMod(S, 'long', a);
    else if (kind === 'through') s = A(a, 'vis') * .5 + A(a, 'lpa') * .3 + A(a, 'spa') * .2 + mod(S, a, 'through');
    else s = A(a, 'crs') * .7 + A(a, 'lpa') * .3 + mod(S, a, 'cross') + weatherMod(S, 'cross', a);
    if (a.ref.pos === 'GK') s = Math.max(s, (a.ref.sub.kic || 50) * fat(a) + mod(S, a, 'longPass'));
    const tac = S.teams[a.team].tactics;
    if (tac.passing === 'short' && kind === 'pass') s += 2; if (tac.passing === 'long' && kind !== 'pass') s += 2;
    if (tac.tempo <= 1) s += 2;
    return s + home(S, a) - pressurePen(S, a);
  }
  // 足球飞行时间（秒）：地面短传 / 直塞 / 空中长传与传中
  function flightTime(S, a, d, kind) {
    const v = kind === 'pass' ? 13 + (a.ref.sub.spa || 50) * 0.05 + (a.ref.sub.pow || 50) * 0.02 : kind === 'through' ? 16 + (a.ref.sub.vis || 50) * 0.03 : 18 + (a.ref.sub.lpa || 50) * 0.04;
    return d / v + (kind === 'long' || kind === 'cross' ? 0.3 : 0);
  }
  // 提前量传球：接球人正在执行跑动计划时，传向其预计到达的位置，而不是当前位置
  const LEAD_BEH = new Set(['runInBehind', 'overlap', 'giveAndGo', 'boxAttack', 'cutInside', 'findSpace', 'support', 'dropDeep', 'width', 'edgeBox', 'receive']);
  function leadPoint(S, a, rec, kind) {
    const p = rec.plan;
    if (!p || !p.target || !LEAD_BEH.has(p.beh) || rec.ref.pos === 'GK') return { x: rec.x, y: rec.y, lead: 0 };
    const tg = p.behind && p.beh === 'runInBehind' ? p.target : p.target;
    const dx = tg.x - rec.x, dy = tg.y - rec.y, dd = Math.hypot(dx, dy);
    if (dd < 0.8) return { x: rec.x, y: rec.y, lead: 0 };
    const v = NX.Space.speed(rec) * 0.85;
    let x = rec.x, y = rec.y;
    for (let i = 0; i < 2; i++) { const tf = flightTime(S, a, Math.hypot(x - a.x, y - a.y), kind || passKind(S, a, x, y)); const run = Math.min(dd, v * tf, 7); x = rec.x + dx / dd * run; y = rec.y + dy / dd * run; }
    // 越位只按传球瞬间的位置判定（isOffside 使用接球人当前位置），接球人在球传出后跑到防线身后是合法的
    return { x: clamp(x, 1, L - 1), y: clamp(y, 1, W - 1), lead: Math.hypot(x - rec.x, y - rec.y) };
  }
  // 传球成功率（含线路拦截、接球、争抢）
  function calcPass(S, a, tx, ty, kind, rec, reactDef) {
    const d = Math.hypot(tx - a.x, ty - a.y);
    const skill = passSkill(S, a, kind);
    const df = kind === 'pass' ? 0.6 : 0.7;
    const pAcc = clamp(sigmoid((skill - 10 - d * df) / 9), 0.05, 0.99);
    const P0 = { x: a.x, y: a.y }, P1 = { x: tx, y: ty };
    const tf = flightTime(S, a, d, kind);
    const ints = []; let keep = 1;
    const oppI = rec ? mod(S, a, 'oppIntercept') + mod(S, rec, 'oppIntercept') * 0.5 : mod(S, a, 'oppIntercept');
    for (const o of MG.opps(S, a)) {
      const sd = segDist(o, P0, P1); if (sd.t < 0.08) continue;
      // 拦截范围由“足球到达该点的时间”决定：慢速长距离地面球更容易被预判拦截
      const ti = sd.t * tf;
      let reach = Math.min(5.5, 0.9 + A(o, 'int') * 0.008 + mod(S, o, 'intercept') * 0.06 + Math.max(0, ti - 0.35) * NX.Space.speed(o) * (NX.TUNE.intK || 0.3) * (0.8 + 0.2 * (o.prof ? o.prof.laneRead : 1)));
      let bonus = 0;
      if (o.id === reactDef) { reach += 2.5 * NX.TUNE.reactK; bonus = 10 * NX.TUNE.reactK; }
      // 玩家下达的“断球 / 封堵传球线路”指令：对指定接球人的传球有很强的预判（其他线路也略有加成）
      if (o.laneBlock && o.laneBlock.until >= S.turnIdx) { if (rec && o.laneBlock.target === rec.id) { reach += 2.2; bonus += 20; } else { reach += 0.6; bonus += 5; } }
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
    return { p: offside ? 0 : p, pAcc, ints, pCtl, skill, offside, kind, d, tf };
  }
  function calcThrough(S, a, rec, tx, ty, reactDef, ground = false) {
    const base = calcPass(S, a, tx, ty, ground ? 'pass' : 'through', rec, reactDef);
    const offside = isOffside(S, rec);
    const running = rec.plan && ['runInBehind', 'giveAndGo', 'overlap'].includes(rec.plan.beh) ? 0.35 : 0;
    const recT = NX.Space.tReach(rec, tx, ty) * (100 / (90 + A(rec, 'spd') * 0.15 + mod(S, rec, 'move') * 2)) - running;
    const recEff = Math.max(recT, base.tf);
    let race = 1, raceBy = null;
    for (const o of MG.opps(S, a)) {
      let ot;
      if (o.ref.pos === 'GK') {
        const sd = NX.Keeper.sweepDecision(S, o, { x: tx, y: ty }, recEff);
        if (!sd.go && !MG.inOwnBox(o.team, tx, ty)) continue;
        ot = sd.tGK;
      } else {
        const hl = 1 + Math.max(0, S.teams[o.team].tactics.line - 3) * 0.1; // 高位防线转身回追更慢
        ot = NX.Space.tReach(o, tx, ty, a.team) * hl - (o.id === reactDef ? 0.3 * NX.TUNE.reactK : 0) - (o.prof ? (o.prof.coverSense - 1) * 0.15 : 0);
      }
      const pr = clamp(sigmoid((ot - recEff) * 6 + 0.3), 0.05, 1);
      if (pr < race) { race = pr; raceBy = o; }
    }
    const reachOK = recT <= 3.6;
    const p = offside || !reachOK ? 0 : base.p * race;
    return Object.assign(base, { p, race, raceBy, offside, reachOK, kind: 'through', recT });
  }
  function dribbleSkill(S, a) { return A(a, 'dri') * .4 + A(a, 'agi') * .25 + A(a, 'ctl') * .2 + A(a, 'acc') * .15 + mod(S, a, 'dribble') + weatherMod(S, 'dribble', a) + home(S, a) - pressurePen(S, a) * 0.5; }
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
    // 内切弧线（如亚马尔）：从右侧肋部/边路内切到禁区弧附近时，逆足弧线射门更难扑救
    if (!header && mod(S, a, 'cutInside') > 0) { const rightSide = a.team === 0 ? a.y > W / 2 + 6 : a.y < W / 2 - 6; if (rightSide && d < 26) sk += 6; }
    const g = gkOf(S, opp(a.team));
    const gs = gkSkill(S, g);
    const pOT = clamp(sigmoid((sk - 50) / 24 + NX.TUNE.pOT0 - d / 6 + Math.min(0, ang - 0.3) * 3) * (header ? 0.85 : 1), 0.03, 0.96); // 小角度射门更难射正
    const est = NX.Keeper.estimate(S, a, g, Object.assign({ sk, header }, S._shotOpts || {}));
    const pG = clamp(est.pG, 0.01, 0.97);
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
    return { p, pOT, pG, keep, blocks, d, ang, sk, gs, g, xg: pOT * pG, react: est.react };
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
    const X = NX.Control && NX.Control.ATTACK[act.type];
    if (X) { X.preview(S, act, a, out); if (out.ap > T.ap && out.ok) { out.ok = false; out.warn.push('行动点不足'); } return out; }
    switch (act.type) {
      case 'pass': case 'cross': {
        const rec = S.P[act.to]; const kind = passKind(S, a, rec.x, rec.y, act.type === 'cross' ? 'cross' : null);
        const lp = leadPoint(S, a, rec, kind); out.lead = lp;
        const c = calcPass(S, a, lp.x, lp.y, kind, rec, null); out.p = c.p; out.kind = kind; out.ap = AP[kind === 'pass' ? 'pass' : kind];
        if (lp.lead > 1) out.risk.push(`提前量传球：传向 ${rec.ref.short} 跑动路线前方 ${lp.lead.toFixed(1)} 米`);
        if (c.offside) out.warn.push('接球人处于越位位置！');
        c.ints.filter(i => i.pI > 0.05).forEach(i => out.risk.push(`${i.o.ref.short} 可能拦截 ${(i.pI * 100) | 0}%`));
        if (react) { const b = best(id => calcPass(S, a, lp.x, lp.y, kind, rec, id).p, near({ x: (a.x + lp.x) / 2, y: (a.y + lp.y) / 2 }, Math.max(8, c.d / 2 + 4))); out.pReact = b.bp; }
        break;
      }
      case 'aimPass': case 'through': {
        const rec = S.P[act.to], ground = act.type === 'aimPass';
        if (!rec || rec.off || rec === a || rec.team !== a.team || ![act.x, act.y].every(Number.isFinite) || act.x < 1 || act.x > L - 1 || act.y < 1 || act.y > W - 1) { out.ok = false; out.p = 0; out.warn.push('请选择场内落点和有效接应球员'); break; }
        const c = calcThrough(S, a, rec, act.x, act.y, null, ground); out.p = c.p;
        if (ground && (c.d > 30 || dist(rec, { x: act.x, y: act.y }) > 6)) { out.ok = false; out.warn.push('地面传球最多 30 米，落点需在接应者 6 米内'); }
        if (!c.reachOK) out.ok = false;
        if (c.offside) out.warn.push('接应者越位！'); if (!c.reachOK) out.warn.push('接应者跑不到该点');
        if (c.raceBy) out.risk.push(`${c.raceBy.ref.short} 争抢落点 ${((1 - c.race) * 100) | 0}%`);
        if (react) { const b = best(id => calcThrough(S, a, rec, act.x, act.y, id, ground).p, near({ x: act.x, y: act.y }, 25)); out.pReact = b.bp; }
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
      case 'headPass': {
        const rec = S.P[act.to]; out.ap = AP.headPass;
        if (!a.fromCross) { out.ok = false; out.warn.push('只有接高空球（传中 / 长传）时才能头球摆渡'); break; }
        if (!rec || rec.team !== a.team || rec === a) { out.ok = false; out.warn.push('请选择队友'); break; }
        if (Math.hypot(rec.x - a.x, rec.y - a.y) > 20) { out.ok = false; out.warn.push('头球摆渡最远约 20 米'); }
        const c = calcHeadPass(S, a, rec); out.p = c.p; out.kind = 'pass'; out.lead = c.lp; out.risk.push(`头球能力 ${Math.round(A(a, 'hea'))}`);
        break;
      }
      case 'shot': case 'header': {
        if (act.type === 'header' && !a.fromCross) { out.ok = false; out.warn.push('需先接到高空球（传中 / 长传）');}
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
    if (act.type === 'aimPass') return AP.pass;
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
    if ((action.type === 'pass' || action.type === 'cross' || action.type === 'through' || action.type === 'aimPass' || action.type === 'onetwo')) { const r = S.P[action.to]; if (!r || r.off || r.team !== a.team || r === a) return { ok: false, why: '无效的接球人' }; }
    const pv = preview(S, action);
    if (!pv.ok) return { ok: false, why: pv.warn.join('；') };
    const isCarrier = S.ball.owner === a.id;
    if (['pass', 'cross', 'through', 'aimPass', 'dribble', 'carry', 'shot', 'header', 'onetwo', 'headPass'].includes(action.type) && !isCarrier) return { ok: false, why: '该球员没有持球' };
    const XA = NX.Control && NX.Control.ATTACK[action.type];
    if (XA && XA.needBall && !isCarrier) return { ok: false, why: '该球员没有持球' };
    S.anim.length = 0; S.aclock = 0; S._touched = new Set([a.id]);
    T.ap -= pv.ap;
    const spBefore = S.setPiece;
    const scoreBefore = S.teams[0].score + S.teams[1].score;
    let res;
    switch (action.type) {
      case 'move': res = doMove(S, a, action.x, action.y); break;
      case 'run': res = doRun(S, a); break;
      case 'pass': case 'cross': res = doPass(S, a, S.P[action.to], action.type === 'cross'); break;
      case 'aimPass': case 'through': res = doThrough(S, a, S.P[action.to], action.x, action.y, action.type === 'aimPass'); break;
      case 'dribble': res = doDribble(S, a, action.x, action.y); break;
      case 'carry': res = doCarry(S, a, action.x, action.y); break;
      case 'shot': res = doShot(S, a, false); break;
      case 'header': res = doShot(S, a, true); break;
      case 'headPass': res = doHeadPass(S, a, S.P[action.to]); break;
      case 'onetwo': res = doOneTwo(S, a, S.P[action.to], action.x, action.y); break;
      default: if (XA) { res = XA.run(S, action, a, pv); break; } res = { ok: false }; break;
      case 'skill': { T.ap += pv.ap; const d = Sk.use(S, a, action.skill); anim(S, { t: 'skill', id: a.id, name: d.name }); log(S, 'skill', `★ ${a.ref.short} 发动「${d.name}」：${d.desc}`, { team: a.team }); res = { ok: true }; break; }
    }
    if (S.setPiece && S.setPiece === spBefore && action.type !== 'move' && action.type !== 'run' && action.type !== 'skill') S.setPiece = null;
    // 行动消耗的真实比赛时间内，其余球员按各自行为计划连续移动（双方同等受速度/体力/时间限制）
    if (S._giveGo && S._giveGo.id === a.id && res && res.success && S.poss === a.team) { const nc = carrier(S); if (nc) { NX.Brain.setPlan(S, a, 'giveAndGo', NX.Brain.behTarget(S, a, 'giveAndGo', nc), 6, '传球后立即前插，准备接回传（传切配合）'); S.patterns.giveGo = (S.patterns.giveGo || 0) + 1; } }
    S._giveGo = null;
    let dt = actionTime(S, action, res || {});
    if (S.kickoff && NX.Control && a.team === S.kickoff.team && dt > 0) dt += NX.Control.kickoffRelease(S);
    const scored = S.teams[0].score + S.teams[1].score !== scoreBefore;
    if (!scored && !(S.setPiece && S.setPiece !== spBefore)) { S.tickAt = 0; NX.Brain.tick(S, dt, S._touched, { react: true }); }
    else S.clock += dt;
    S._touched = null;
    return Object.assign({ ok: true }, res || {});
  }
  function actionTime(S, action, res) {
    switch (action.type) {
      case 'move': case 'run': return 2.2;
      case 'carry': return 2.4; case 'dribble': return 2.8;
      case 'pass': case 'cross': case 'aimPass': case 'through': case 'headPass': return Math.max(0.8, (S.aclock || 1) + 0.5);
      case 'shot': case 'header': return 1.4; case 'onetwo': return Math.max(2.5, (S.aclock || 2) + 0.5);
      case 'skill': return 0.3;
    }
    const XT = NX.Control && NX.Control.ATTACK[action.type]; if (XT) return XT.time ? XT.time(S, action, res) : Math.max(0.6, (S.aclock || 1) + 0.4);
    return 0;
  }
  // 玩家/AI 指令：被指挥的球员保持该指令一段时间（行为承诺），之后回到自主行为
  function cmdPlan(S, m, x, y, secs, extra) { NX.Brain.setPlan(S, m, 'cmd', { x, y }, secs, '执行指令', extra); }
  function doMove(S, m, x, y) { setPos(S, m, x, y); m.moved = true; cmdPlan(S, m, m.x, m.y, 8); drain(S, m, 1.5); return {}; }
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
    if (best) { doMove(S, m, best.x, best.y); cmdPlan(S, m, best.x, best.y, 6); }
    return {};
  }
  function noteTend(S, team, k) {
    const t = S.teams[team].tendency;
    t[k] = (t[k] || 0) + 1;
    const y = team === 0 ? S.ball.y : S.W - S.ball.y;
    if (y < S.W * 0.3) t.left++;
    else if (y > S.W * 0.7) t.right++;
    S._actKind = k;
  }
  function doPass(S, a, rec, forceCross) {
    const T = S.teams[a.team];
    const kind = passKind(S, a, rec.x, rec.y, forceCross ? 'cross' : null);
    noteTend(S, a.team, kind === 'pass' ? 'short' : kind === 'cross' ? 'wing' : 'long');
    const lp = leadPoint(S, a, rec, kind);
    const mid = { x: (a.x + lp.x) / 2, y: (a.y + lp.y) / 2 };
    const cands = MG.opps(S, a).filter(o => Math.hypot(o.x - mid.x, o.y - mid.y) < Math.max(8, Math.hypot(a.x - lp.x, a.y - lp.y) / 2 + 4));
    const rd = decideReaction(S, a, id => calcPass(S, a, lp.x, lp.y, kind, rec, id).p, cands, dangerOf(S, a.team, lp.x));
    if (rd) useReact(S, rd, { x: mid.x, y: mid.y }, '扑向传球线路');
    const c = calcPass(S, a, lp.x, lp.y, kind, rec, rd ? rd.id : null);
    T.stats.passes++; a.st.passes++; drain(S, a, kind === 'pass' ? 1 : 1.6);
    if (NX.Referee && MG.prog(a.team, rec.x) > L / 2 && Math.abs(offMargin(S, rec)) < 0.7) { const call = NX.Referee.offsideCall(S, rec, c.offside, offMargin(S, rec)); if (call !== c.offside) { S._offCall = { id: rec.id, v: call }; const c2 = calcPass(S, a, lp.x, lp.y, kind, rec, rd ? rd.id : null); S._offCall = null; Object.assign(c, c2); c.offside = call; } }
    if (c.offside) return offside(S, rec);
    if (rec.ref.pos === 'GK') S.gkLoop = (S.gkLoop || 0) + 1; else if (MG.prog(a.team, lp.x) > 40) S.gkLoop = 0;
    if (lp.lead > 0.5) { setPos(S, rec, lp.x, lp.y, 0, c.tf); if (lp.lead > 2) S.patterns.lead = (S.patterns.lead || 0) + 1; }
    S.ballFlightTo = rec.id;
    const res = resolvePass(S, a, rec, lp.x, lp.y, c, kind);
    S.ballFlightTo = null;
    return res;
  }
  function resolvePass(S, a, rec, tx, ty, c, kind) {
    const T = S.teams[a.team], r = S.rng;
    if (!r.chance(c.pAcc)) {
      // 传球失准：落点偏移
      const ang = r.float(0, Math.PI * 2), off = r.float(4, 11);
      const lx = tx + Math.cos(ang) * off, ly = ty + Math.sin(ang) * off;
      anim(S, { t: 'ball', fx: a.x, fy: a.y, x: lx, y: ly, arc: kind !== 'pass' });
      log(S, 'pass', `${a.ref.short} 的传球失准`, { team: a.team });
      if(S.trace)(S.trace.lost||=[]).push([a.team,Math.round(a.x),Math.round(a.y)]);
      a.st.losses++; a.st.rating -= 0.05;
      return looseBall(S, lx, ly, a);
    }
    for (const it of c.ints) {
      if (r.chance(it.pI)) {
        const ix = a.x + (tx - a.x) * it.t, iy = a.y + (ty - a.y) * it.t;
        const ti = Math.max(0.25, (c.tf || 1) * it.t);
        anim(S, { t: 'ball', fx: a.x, fy: a.y, x: ix, y: iy, arc: false, dur: ti });
        setPos(S, it.o, ix, iy, 0, ti);
        it.o.st.ints++; it.o.st.rating += 0.12;
        if(S.trace)(S.trace.lost||=[]).push([a.team,Math.round(a.x),Math.round(a.y)]);
        a.st.losses++; a.st.rating -= 0.05;
        log(S, 'int', `${it.o.ref.short} 拦截了 ${a.ref.short} 的传球！`, { team: it.o.team });
        turnover(S, it.o); return { ok: true, lost: true };
      }
    }
    if (kind === 'cross' && rec) {
      const gk = gkOf(S, opp(a.team));
      if (gk && !gk.off) {
        const near = (t2, rr) => onPitch(S, t2).filter(m => m !== gk && Math.hypot(m.x - tx, m.y - ty) < rr).length;
        const cd = NX.Keeper.crossDecision(S, gk, { x: tx, y: ty }, near(a.team, 4), near(gk.team, 4));
        if (cd.act !== 'stay') {
          anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, arc: true });
          setPos(S, gk, tx, ty, Math.max(0, S.aclock - 0.6), 0.6);
          if (r.chance(cd.p)) {
            gk.st.rating += 0.1;
            if (cd.act === 'claim') { NX.Keeper.setState(S, gk, 'claim', 0.8, cd.reason); log(S, 'save', `门将 ${gk.ref.short} 出击稳稳摘下传中球`, { team: gk.team }); turnover(S, gk); return { ok: true, lost: true }; }
            NX.Keeper.setState(S, gk, 'punch', 0.8, cd.reason); log(S, 'save', `门将 ${gk.ref.short} 出击将传中球击出`, { team: gk.team });
            const dir = gk.team === 0 ? 1 : -1;
            return looseBall(S, tx + dir * r.float(12, 22), ty + r.float(-10, 10), gk);
          }
          NX.Keeper.setState(S, gk, 'recover', 1.5, '出击未能碰到球，急忙回撤');
          log(S, 'gkerr', `门将 ${gk.ref.short} 出击判断失误！`, { team: gk.team }); gk.st.rating -= 0.2;
          return looseBall(S, tx + r.float(-2, 2), ty + r.float(-2, 2), gk);
        }
      }
    }
    // 争顶：传中 / 长传落点附近有对方球员时，双方比头球能力（头球、力量、平衡、意识）。防守方赢了就头球解围
    if (rec && (kind === 'cross' || kind === 'long')) {
      const duel = aerialDuel(S, rec, tx, ty);
      if (duel && !duel.won) {
        const d = duel.def, dir = d.team === 0 ? 1 : -1;
        anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, arc: true, dur: c.tf });
        setPos(S, d, tx, ty, 0, c.tf || 0.6);
        d.st.aerials = (d.st.aerials || 0) + 1; d.st.rating += 0.1; rec.st.rating -= 0.03;
        log(S, 'int', `${d.ref.short} 头球争顶赢了 ${rec.ref.short}，${MG.inOwnBox(d.team, tx, ty) ? '把球顶出危险区' : '把球顶回'}`, { team: d.team });
        return looseBall(S, tx + dir * r.float(10, 20), ty + r.float(-9, 9), d);
      }
      if (duel && duel.won) { rec.st.aerials = (rec.st.aerials || 0) + 1; rec.st.rating += 0.05; log(S, 'pass', `${rec.ref.short} 争顶成功！`, { team: rec.team, minor: true }); }
    }
    if (rec && !r.chance(c.pCtl)) {
      anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, arc: kind !== 'pass' });
      log(S, 'pass', `${rec.ref.short} 停球失误`, { team: a.team });
      return looseBall(S, tx + r.float(-3, 3), ty + r.float(-3, 3), rec);
    }
    // 成功
    anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, arc: kind === 'long' || kind === 'cross', dur: c.tf });
    if (rec && (Math.abs(rec.x - tx) > 0.05 || Math.abs(rec.y - ty) > 0.05)) setPos(S, rec, tx, ty, 0, c.tf || 0.6);
    T.stats.passOk++; a.st.passOk++; a.st.rating += kind === 'pass' ? 0.02 : 0.05;
    if (MG.inBox(a.team, tx, ty)) { a.st.key++; a.st.rating += 0.12; }
    // Track territorial stagnation, not the number of passes in a good move.
    const start = MG.prog(a.team,a.x), end = MG.prog(a.team,tx);
    if (!S.passChain || !S.buildUp || S.buildUp.team!==a.team) S.buildUp={team:a.team,base:start,flat:0};
    const b=S.buildUp;
    if (end>=b.base+7 || (Math.abs(ty-a.y)>25 && end>=start-4)) { b.flat=0; b.base=end; }
    else b.flat=Math.min(6,b.flat+1);
    S.passChain++; S.assistCand = a.id;
    if (rec) {
      giveBall(S, rec); rec.fromCross = kind === 'cross' || kind === 'long'; // 高空来球：可以头球攻门 / 头球摆渡
      const key = [a.ref.id, rec.ref.id].sort().join('|'); S.pairs[key] = (S.pairs[key] || 0) + 1;
    }
    const kcn = { pass: '短传', long: '长传', through: '直塞', cross: '传中' }[kind];
    log(S, 'pass', `${a.ref.short} ${kcn}给 ${rec ? rec.ref.short : '空当'}`, { team: a.team, minor: true });
    return { ok: true, success: true };
  }
  // 头球能力：头球为主，力量、平衡、防守意识（预判落点）为辅
  function aerialRating(S, m) { return A(m, 'hea') * 0.6 + A(m, 'str') * 0.2 + A(m, 'bal') * 0.1 + A(m, 'awr') * 0.1 + mod(S, m, 'header'); }
  function aerialDuel(S, rec, tx, ty) {
    const def = MG.opps(S, rec).filter(o => o.ref.pos !== 'GK' && Math.hypot(o.x - tx, o.y - ty) < 3.5).sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0];
    if (!def) return null;
    const diff = aerialRating(S, rec) - aerialRating(S, def) - (Math.hypot(def.x - tx, def.y - ty) < 1.2 ? 4 : 0);
    const pWin = clamp(sigmoid(diff / 9 + 0.35), 0.12, 0.9); // 进攻方先启动，略占优势
    return { def, pWin, won: S.rng.chance(pWin) };
  }
  function calcHeadPass(S, a, rec) { S._headPass = true; try { const lp = { x: rec.x, y: rec.y }; return Object.assign(calcPass(S, a, lp.x, lp.y, 'pass', rec, null), { lp }); } finally { S._headPass = false; } }
  function doHeadPass(S, a, rec) {
    if (!a.fromCross) return { ok: false, why: '只有接高空球（传中 / 长传）时才能头球摆渡' };
    if (!rec || rec.team !== a.team || rec === a) return { ok: false, why: '请选择队友' };
    if (Math.hypot(rec.x - a.x, rec.y - a.y) > 20) return { ok: false, why: '头球摆渡最远约 20 米' };
    S._headPass = true;
    try { a.st.headPass = (a.st.headPass || 0) + 1; log(S, 'pass', `${a.ref.short} 头球摆渡给 ${rec.ref.short}`, { team: a.team }); return doPass(S, a, rec, false); }
    finally { S._headPass = false; }
  }
  function doThrough(S, a, rec, tx, ty, ground = false) {
    noteTend(S, a.team, 'through');
    const cands = MG.opps(S, a).filter(o => Math.hypot(o.x - tx, o.y - ty) < 25);
    const rd = decideReaction(S, a, id => calcThrough(S, a, rec, tx, ty, id, ground).p, cands, dangerOf(S, a.team, tx));
    if (rd) useReact(S, rd, { x: tx, y: ty }, '回追落点');
    const c = calcThrough(S, a, rec, tx, ty, rd ? rd.id : null, ground);
    S.teams[a.team].stats.passes++; a.st.passes++; drain(S, a, 1.6); drain(S, rec, 3);
    if (NX.Referee && Math.abs(offMargin(S, rec)) < 0.7) { const call = NX.Referee.offsideCall(S, rec, c.offside, offMargin(S, rec)); if (call !== c.offside) { S._offCall = { id: rec.id, v: call }; const c2 = calcThrough(S, a, rec, tx, ty, null, ground); S._offCall = null; Object.assign(c, c2); c.offside = call; } }
    if (c.offside) return offside(S, rec);
    S.patterns.through = (S.patterns.through || 0) + 1;
    if (c.raceBy && !S.rng.chance(c.race)) {
      const o = c.raceBy; anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, arc: false, dur: c.tf });
      setPos(S, o, tx, ty, 0, c.tf); setPos(S, rec, rec.x + (tx - rec.x) * 0.7, rec.y + (ty - rec.y) * 0.7, 0, c.tf);
      if (o.ref.pos === 'GK') NX.Keeper.setState(S, o, 'rush', 0.8, '判断能先于对手拿到直塞球，果断出击');
      log(S, 'int', o.ref.pos === 'GK' ? `门将 ${o.ref.short} 果断出击，没收直塞球！` : `${o.ref.short} 抢先一步拿到直塞球`, { team: o.team });
      o.st.ints++; o.st.rating += 0.15; turnover(S, o); return { ok: true, lost: true };
    }
    setPos(S, rec, tx, ty, 0, Math.max(c.tf, 0.4));
    return resolvePass(S, a, rec, tx, ty, c, ground ? 'pass' : 'through');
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
    // 犯规概率（0.6 起下调）：防守意识越高越少犯规；干净的抢断是常态
    const foulP = clamp(0.075 + (100 - A(def, 'awr')) / 1400 + (S.teams[def.team].tactics.press - 3) * 0.009 + mod(S, att, 'foulDraw') / 100, 0.03, 0.28);
    // 裁判判罚倾向（仅由虚构存档内的幕后交易产生，效果有限，不保证结果）
    const bias = S.refBias ? (S.refBias.team === att.team ? S.refBias.k : S.refBias.team === def.team ? -S.refBias.k : 0) : 0;
    if (r.chance(clamp(foulP * (MG.inBox(att.team, att.x, att.y) ? 0.3 : 1) * (1 + bias * 0.6), 0, 0.6))) return foul(S, def, att, { kind: 'tackle', severity: 0.3 + r.next() * 0.5 });
    if (NX.Referee) { const w = NX.Referee.judgeClean(S, def, att); if (w.call === 'foul') return applyFoulCall(S, def, att, w); }
    def.st.tackles++; def.st.rating += 0.15; att.st.losses++; att.st.rating -= 0.05; S.teams[def.team].stats.tackles++;
    log(S, 'tackle', `${def.ref.short} 抢断 ${att.ref.short} 成功`, { team: def.team });
    anim(S, { t: 'text', text: '抢断', x: def.x, y: def.y - 3, color: '#ff4d5e' });
    injuryCheck(S, att, 0.012);
    turnover(S, def); return { ok: true, lost: true };
  }
  // 犯规：先由裁判判断（看没看到、有利原则、出牌、VAR），再执行比赛恢复方式
  function foul(S, def, att, ev) {
    ev = Object.assign({ kind: 'tackle', severity: 0.4 }, ev || {}, { def, att });
    if (!NX.Referee) return applyFoulCall(S, def, att, { call: 'foul', penalty: MG.inBox(att.team, att.x, att.y) });
    const bias = S.refBias ? (S.refBias.team === def.team ? -S.refBias.k : S.refBias.team === att.team ? S.refBias.k : 0) : 0;
    if (bias) ev.severity = clamp(ev.severity + bias * 0.3, 0, 1);
    let d = NX.Referee.judgeFoul(S, ev);
    S.teams[def.team].stats.fouls++;
    if (d.call === 'none') {
      // 漏判：禁区内的明显犯规可能被 VAR 改判
      if (d.inBox && ev.severity > 0.45 && NX.Referee.varMissedPenalty(S, def, att)) d = { call: 'foul', penalty: true, card: d.dogso ? 'yellow' : null };
      else { log(S, 'foul', `${def.ref.short} 与 ${att.ref.short} 发生接触，裁判示意比赛继续`, { team: def.team, minor: false }); turnover(S, def); return { ok: true, lost: true, missed: true }; }
    }
    if (d.call === 'advantage') {
      log(S, 'foul', `${def.ref.short} 对 ${att.ref.short} 犯规，裁判示意有利原则，比赛继续${d.card ? '（稍后补牌）' : ''}`, { team: def.team });
      if (d.card) giveCard(S, def, d.card);
      anim(S, { t: 'text', text: '有利原则', x: att.x, y: att.y - 3, color: '#9ff' });
      return { ok: true, foul: false, advantage: true };
    }
    return applyFoulCall(S, def, att, d);
  }
  function applyFoulCall(S, def, att, d) {
    if (d.penalty && NX.Referee) d = NX.Referee.varPenalty(S, d);
    if (d.call === 'none') { log(S, 'var', `VAR：取消点球，坠球恢复比赛`, { team: att.team }); giveBall(S, att); return { ok: true, varOverturned: true }; }
    const inBox = !!d.penalty;
    log(S, 'foul', `${def.ref.short} 对 ${att.ref.short} 犯规${inBox ? '，裁判判罚点球！' : ''}${d.wrong ? '（存在争议）' : ''}`, { team: def.team, reason: d.reason });
    anim(S, { t: 'text', text: '哨声', x: att.x, y: att.y - 3, color: '#fff' });
    if (d.card) giveCard(S, def, d.card);
    injuryCheck(S, att, 0.02);
    if (inBox) setPiece(S, att.team, 'penalty', MG.goalX(att.team) === L ? L - 11 : 11, W / 2, S.P[S.teams[att.team].pk] && !S.P[S.teams[att.team].pk].off ? S.P[S.teams[att.team].pk] : att);
    else setPiece(S, att.team, 'freekick', att.x, att.y, att);
    return { ok: true, foul: true };
  }
  function giveCard(S, m, color) {
    const T = S.teams[m.team];
    if (S.refStats) S.refStats.cards++;
    if (color === 'yellow') {
      m.yellow++; T.stats.yellows++; m.st.rating -= 0.3;
      if (m.yellow >= 2) { color = 'red'; log(S, 'card', `两黄变一红！${m.ref.short} 被罚下`, { team: m.team, card: 'red' }); }
      else log(S, 'card', `黄牌：${m.ref.short}`, { team: m.team, card: 'yellow' });
    }
    if (color === 'red') {
      if (m.yellow < 2) log(S, 'card', `直接红牌！${m.ref.short} 被罚下`, { team: m.team, card: 'red' });
      T.stats.reds++; m.off = true; m.red = true; m.st.rating -= 1.2;
      // 红牌：离场后该队阵型重新分配（少一人），避免出现红牌球员继续比赛
      T.on = T.on.filter(id => id !== m.id); T._aura = null;
      if (S.ball.owner === m.id) {const next=onPitch(S,m.team).sort((a,b)=>dist(a,m)-dist(b,m))[0];if(next)giveBall(S,next);else S.ball.owner=null;}
      clearTarget(S,m.id);updateRoles(S,T);
      if(S.setPiece?.taker===m.id){const k=pickTaker(S,m.team,S.setPiece.type,S.ball.x,S.ball.y);if(k){S.setPiece.taker=k.id;giveBall(S,k);}}
      if(m.ref.pos==='GK'&&T.on.length){const best=bestBy(S,T.on,p=>NX.M.ratingAt(p.naturalRef||p.ref,'GK'));const cover=S.P[best];setRole(S,cover,0);log(S,'info',NX.M.displayName(cover.ref)+' 临时担任门将',{team:m.team});}
      if(T.on.length<7)S.forfeit=m.team;
    }
    S.add[S.half] += 0.5;
    anim(S, { t: 'card', id: m.id, color });
  }
  function injuryCheck(S, m, base) {
    if (m.injured) return;
    if (S.rng.chance(base * (m.ref.injuryProne || 30) / 30 * (S.injuryK || 1) * (S.teams[m.team].mgr.injurySafety ?? 1))) {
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
    // 高位夺回球权统计：在失球方本方 1/3 区域丢球（衡量高位逼抢的真实效果）
    if (S.poss !== m.team) { const lose = S.teams[opp(m.team)]; const prog = MG.prog(lose.idx, m.x); lose.stats.lost = (lose.stats.lost || 0) + 1; if (prog < 35) lose.stats.lostDeep = (lose.stats.lostDeep || 0) + 1; }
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
    // Include blocked attempts in the learning sample, even in fast mode.
    const map=T.shotMap ||= {shots:0,xg:0,inside:0,insideXg:0,central:0};
    map.shots++;map.xg+=c.p;
    if(c.d<=16){map.inside++;map.insideXg+=c.p;}
    if(Math.abs(a.y-W/2)<8)map.central+=c.p;
    let attempt;
    if(!header && !a.fromCross && !S.setPiece){
      const zone=c.d<=16?'near':'far';
      const style=S._shotOpts?.technique||'normal';
      const row=(T.finishes ||= {})[zone] ||= {};
      attempt=row[style] ||= {n:0,residual:0};
      attempt.n++;attempt.residual-=c.p;
    }
    T.stats.shots++; a.st.shots++; T.stats.xg += c.xg * c.keep; drain(S, a, 2);
    if (S._dbgShots) S._dbgShots.push({ d: c.d.toFixed(1), pOT: c.pOT.toFixed(2), pG: c.pG.toFixed(2), keep: c.keep.toFixed(2), sk: c.sk.toFixed(0), gs: c.gs.toFixed(0), team: a.team });
    const gx = MG.goalX(a.team), dir = gx === L ? 1 : -1;
    for (const b of c.blocks) {
      if (r.chance(b.pb)) {
        if (NX.Referee && NX.Referee.handball(S, b.o, a)) { log(S, 'foul', `手球！${b.o.ref.short} 封堵时手臂扩大了防守面积，判罚点球`, { team: b.o.team }); const pr = applyFoulCall(S, b.o, a, { call: 'foul', penalty: true }); return pr; }
        log(S, 'block', `${b.o.ref.short} 封堵了 ${a.ref.short} 的射门`, { team: b.o.team });
        b.o.st.rating += 0.15; anim(S, { t: 'ball', fx: a.x, fy: a.y, x: b.o.x, y: b.o.y, shot: true });
        if (r.chance(0.3)) { T.stats.corners++; setPiece(S, a.team, 'corner', gx === L ? L - 0.5 : 0.5, b.o.y < W / 2 ? 0.5 : W - 0.5, S.P[T.ck] && !S.P[T.ck].off ? S.P[T.ck] : a); return { ok: true }; }
        return looseBall(S, b.o.x + r.float(-5, 5), b.o.y + r.float(-5, 5), b.o);
      }
    }
    const onTarget = r.chance(c.pOT);
    const g = c.g;
    const out = NX.Keeper.resolveShot(S, a, g, Object.assign({ sk: c.sk, header }, S._shotOpts || {}, S.gkGuess && S.gkGuess.team === (g && g.team) ? { guess: S.gkGuess } : {}), onTarget); S.gkGuess = null;
    const ty = out.target.y;
    const t0 = S.aclock || 0;
    const shotRec = { x: +a.x.toFixed(2), y: +a.y.toFixed(2), min: Math.floor(S.minute), shooter: a.ref.short, team: a.team, d: +c.d.toFixed(1), xg: +(c.xg * c.keep).toFixed(3), onTarget, result: out.result, react: +out.react.toFixed(2), T: +out.T.toFixed(2), save: out.save ? +out.save.p.toFixed(2) : null, dive: out.dive || null, gk: g ? g.ref.short : null };
    (S.shotLog || (S.shotLog = [])).push(shotRec);
    // 门将在反应延迟之后才开始移动（与足球飞行并行）
    if (g && out.gkTo) setPos(S, g, out.gkTo.x, out.gkTo.y, t0 + out.react, Math.max(0.15, out.T - out.react));
    if (out.result === 'miss' || out.result === 'post') {
      anim(S, { t: 'ball', fx: a.x, fy: a.y, x: out.result === 'post' ? gx : gx + dir * 1.5, y: ty, shot: true, dur: out.T });
      if (out.result === 'post') {
        anim(S, { t: 'text', text: out.target.bar ? '击中横梁!' : '击中门柱!', x: gx - dir * 3, y: ty, color: '#ffc845' });
        log(S, 'post', `${a.ref.short} 的${header ? '头球' : '射门'}击中${out.target.bar ? '横梁' : '门柱'}！`, { team: a.team });
        return looseBall(S, gx - dir * r.float(4, 11), ty + r.float(-7, 7), g || a);
      }
      log(S, 'shot', `${a.ref.short} ${header ? '头球' : '射门'}偏出！`, { team: a.team });
      a.st.rating -= 0.05;
      setPiece(S, D.idx, 'goalkick', gx === L ? L - 5.5 : 5.5, W / 2, gkOf(S, D.idx) || nearestOf(S, D.idx, gx, W / 2));
      return { ok: true };
    }
    T.stats.onTarget++;
    const line = NX.Referee?.reviewShot(out);
    if(line){
      shotRec.line=line;if(line.crossed)shotRec.result='goal';
      const message='鹰眼 · '+(line.crossed?'全球越线 +':'未完全越线 ')+line.mm+' mm';
      (S.lineReviews ||= []).push({...line,minute:S.minute,player:a.ref.id});
      log(S,'var',message,{team:a.team});
      if(out.result!=='goal') anim(S,{t:'banner',text:message});
    }
    if (line ? line.crossed : out.result === 'goal') {
      if(attempt)attempt.residual++;
      return goal(S, a, header, ty);
    }
    // 扑救：足球先飞到门将处，然后出现扑救效果
    if(attempt)attempt.saved=(attempt.saved||0)+1;
    D.stats.saves++;
    const gp = out.gkTo || { x: gx - dir, y: ty };
    anim(S, { t: 'ball', fx: a.x, fy: a.y, x: gp.x, y: gp.y, shot: true, dur: out.T });
    if (g) { g.st.saves++; g.st.rating += 0.3; anim(S, { t: 'save', id: g.id, x: gp.x, y: gp.y }); (S.hl || (S.hl = { goals: [], saves: [] })).saves.push({ pid: g.ref.id, xg: c.xg, vs: a.ref.id, min: Math.round(S.minute) }); } // 年度最佳扑救候选
    const kcn = { catch: '没收', parryWide: '扑出底线', parrySide: '扑向边路', parryDanger: '扑出（落点危险）', fumble: '扑救脱手', tipOver: '托出横梁' }[out.result] || '扑出';
    log(S, 'save', `${g ? g.ref.short : '门将'} ${out.dive && out.dive !== 'set' ? '飞身' : ''}扑救！${kcn}了 ${a.ref.short} 的${header ? '头球' : '射门'}`, { team: D.idx, gkResult: out.result });
    a.st.rating += 0.05;
    const corner = () => { T.stats.corners++; setPiece(S, a.team, 'corner', gx === L ? L - 0.5 : 0.5, ty < W / 2 ? 0.5 : W - 0.5, S.P[T.ck] && !S.P[T.ck].off ? S.P[T.ck] : a); return { ok: true }; };
    switch (out.result) {
      case 'catch': if (g) { turnover(S, g); return { ok: true, lost: true }; } return corner();
      case 'parryWide': case 'tipOver': return corner();
      case 'parrySide': return looseBall(S, gx - dir * r.float(5, 10), ty < W / 2 ? ty - r.float(10, 16) : ty + r.float(10, 16), g || a);
      case 'parryDanger': return looseBall(S, gx - dir * r.float(5, 9), ty + r.float(-4, 4), g || a);
      case 'fumble': return looseBall(S, gp.x - dir * r.float(1, 3), gp.y + r.float(-2.5, 2.5), g || a);
    }
    return corner();
  }
  function goal(S, a, header, ty) {
    const T = S.teams[a.team], gx = MG.goalX(a.team);
    if (NX.Referee) { const v = NX.Referee.varGoal(S, a.team); if (!v.stand) { log(S, 'var', `VAR：${a.ref.short} 的进球因${v.reason}被取消！`, { team: a.team }); anim(S, { t: 'banner', text: 'VAR：进球无效' }); const D = S.teams[opp(a.team)]; setPiece(S, D.idx, 'freekick', gx === L ? L - 20 : 20, W / 2, nearestOf(S, D.idx, gx === L ? L - 20 : 20, W / 2, true)); return { ok: true, disallowed: true }; } }
    T.score++; a.st.goals++; a.st.rating += 1.0;
    (S.hl || (S.hl = { goals: [], saves: [] })).goals.push({ pid: a.ref.id, dist: Math.round(Math.hypot(a.x - gx, a.y - W / 2)), header: !!header, min: Math.round(S.minute) }); // 年度最佳进球候选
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
  // 定位球战术站位：进攻方分配近门柱/远门柱/点球点/小禁区中路/弧顶补射/留守；防守方区域 + 人盯人混合、人墙、留一人反击
  function arrangeSetPiece(S, team, type, x, y, taker) {
    const goalX = MG.goalX(team), dir = goalX === L ? 1 : -1, near = y < W / 2 ? -1 : 1;
    const gx = d => goalX - dir * d;
    const atkAll = onPitch(S, team).filter(m => m !== taker && m.ref.pos !== 'GK');
    const byHead = atkAll.slice().sort((a, b) => (b.ref.sub.hea || 0) + (b.ref.sub.str || 0) * 0.5 - (a.ref.sub.hea || 0) - (a.ref.sub.str || 0) * 0.5);
    const isFK = type === 'freekick';
    const spots = [
      { k: '近门柱', s: { x: gx(10), y: W / 2 + near * 2 }, r: { x: gx(5), y: W / 2 + near * 3.2 } },
      { k: '点球点', s: { x: gx(14), y: W / 2 }, r: { x: gx(10.5), y: W / 2 - near * 0.5 } },
      { k: '远门柱', s: { x: gx(12), y: W / 2 - near * 5 }, r: { x: gx(5.5), y: W / 2 - near * 4 } },
      { k: '小禁区中路', s: { x: gx(8), y: W / 2 - near * 1 }, r: { x: gx(4.5), y: W / 2 } },
      { k: '弧顶补射', s: { x: gx(20), y: W / 2 + near * 3 }, r: { x: gx(17), y: W / 2 + near * 2 } },
    ];
    const n = isFK ? 4 : 5;
    const runners = byHead.slice(0, n);
    // 留守：至少 2 名后卫在中圈附近防反击
    const rest = atkAll.filter(m => !runners.includes(m)).sort((a, b) => MG.prog(team, a.x) - MG.prog(team, b.x)).slice(0, 2);
    rest.forEach((m, i) => { setPos(S, m, L / 2 - dir * (6 + i * 4), W / 2 + (i ? 10 : -10), 0, 1.2); NX.Brain.setPlan(S, m, 'restDef', { x: m.x, y: m.y }, 12, '定位球留守，防止反击'); });
    runners.forEach((m, i) => {
      const sp = spots[i]; setPos(S, m, sp.s.x, sp.s.y, 0, 1.2);
      // 发球时的冲刺跑位：从站位点冲向攻击点（提前量传球会传向攻击点）
      NX.Brain.setPlan(S, m, 'receive', sp.r, 6, `定位球跑位：${sp.k}`);
    });
    // 防守：区域（近门柱、小禁区中路、远门柱）+ 盯防最强的争顶者 + 一人在弧顶 + 一名前锋留在前场
    const D = opp(team), def = onPitch(S, D).filter(m => m.ref.pos !== 'GK');
    const used = new Set();
    const pick = (cond, sortKey) => { const c = def.filter(m => !used.has(m.id) && cond(m)).sort(sortKey)[0]; if (c) used.add(c.id); return c; };
    const fwd = pick(m => NX.M.FAMILY[m.ref.pos] === 'A', (a, b) => (b.ref.sub.spd || 0) - (a.ref.sub.spd || 0));
    if (fwd) { setPos(S, fwd, L / 2 + dir * 2, W / 2, 0, 1.2); NX.Brain.setPlan(S, fwd, 'cmd', { x: fwd.x, y: fwd.y }, 12, '留在前场准备反击'); }
    if (isFK && MG.goalDist(team, x, y) < 30) {
      // 人墙：距离越近、角度越正，人数越多
      const ang = MG.goalAngle(team, x, y); const wn = Math.max(2, Math.min(5, Math.round(ang * 9)));
      const dx = goalX - x, dy = W / 2 + near * 1.2 - y, dd = Math.hypot(dx, dy);
      for (let i = 0; i < wn; i++) { const m = pick(() => true, (a, b) => (b.ref.sub.str || 0) - (a.ref.sub.str || 0)); if (!m) break; setPos(S, m, x + dx / dd * 9.15 - dy / dd * (i - (wn - 1) / 2) * 0.75, y + dy / dd * 9.15 + dx / dd * (i - (wn - 1) / 2) * 0.75, 0, 1.2); NX.Brain.setPlan(S, m, 'cmd', { x: m.x, y: m.y }, 12, '组成人墙'); }
    } else {
      const zones = [{ x: gx(5.5), y: W / 2 + near * 3 }, { x: gx(5.5), y: W / 2 }, { x: gx(5.5), y: W / 2 - near * 3 }];
      for (const z of zones) { const m = pick(m => NX.M.FAMILY[m.ref.pos] !== 'A', (a, b) => (b.ref.sub.hea || 0) - (a.ref.sub.hea || 0)); if (m) { setPos(S, m, z.x, z.y, 0, 1.2); NX.Brain.setPlan(S, m, 'cmd', { x: z.x, y: z.y }, 12, '区域防守：守住小禁区落点'); } }
    }
    for (const r of runners) { const m = pick(() => true, (a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y)); if (!m) break; setPos(S, m, r.x + dir * 1.0, r.y + 0.6, 0, 1.2); m.markOn = r.id; NX.Brain.setPlan(S, m, 'cmd', { x: m.x, y: m.y }, 12, `定位球人盯人：${r.ref.short}`, { mark: r.id }); }
    const edge = pick(() => true, (a, b) => Math.hypot(a.x - gx(19), a.y - W / 2) - Math.hypot(b.x - gx(19), b.y - W / 2)); if (edge) { setPos(S, edge, gx(19), W / 2 + near * 2, 0, 1.2); NX.Brain.setPlan(S, edge, 'cmd', { x: edge.x, y: edge.y }, 12, '弧顶：封堵二点球'); }
    const g = gkOf(S, D); if (g) { setPos(S, g, goalX - dir * (isFK ? 1.5 : 0.8), W / 2 + (isFK ? -near * 1.2 : near * 0.8), 0, 1.2); NX.Keeper.setState(S, g, 'set', 2, isFK ? '指挥人墙，站在人墙另一侧' : '角球：站在门线偏近门柱一侧，准备出击'); }
  }
  function setPiece(S, team, type, x, y, taker) {
    S.poss = team; S.passChain = 0; S.assistCand = null; S.turnover = true;
    if (!taker || taker.off) taker = pickTaker(S, team, type, x, y);
    setPos(S, taker, x, y); giveBall(S, taker);
    S.setPiece = { type, team, taker: taker.id };
    const goalX = MG.goalX(team);
    if (type === 'corner' || (type === 'freekick' && MG.goalDist(team, x, y) < 32)) arrangeSetPiece(S, team, type, x, y, taker);
    if (type === 'penalty') {
      onPitch(S, 0).concat(onPitch(S, 1)).forEach(m => { if (m !== taker && m.ref.pos !== 'GK') setPos(S, m, goalX === L ? L - 22 - S.rng.float(0, 8) : 22 + S.rng.float(0, 8), S.rng.float(14, 54)); });
      const g = gkOf(S, opp(team)); if (g) setPos(S, g, goalX === L ? L - 0.5 : 0.5, W / 2);
    }
    for (const t of [0, 1]) for (const mm of onPitch(S, t)) mm.moved = true;
    const cn = { freekick: '任意球', corner: '角球', penalty: '点球', throwin: '界外球', goalkick: '球门球' }[type];
    anim(S, { t: 'banner', text: cn });
    S.teams[opp(team)].ap = 0;
  }
  // 定位球主罚：先看球队指定的主罚球员（阵容界面设置），否则选场上最合适的人；界外球 / 球门球 / 远距离任意球由最近的人发
  const TAKER_SCORE = { corner: m => A(m, 'crs') * 0.7 + A(m, 'lpa') * 0.3, freekick: m => A(m, 'lsh') * 0.35 + A(m, 'crs') * 0.3 + A(m, 'fin') * 0.2 + A(m, 'pow') * 0.15, penalty: m => A(m, 'pen') * 0.7 + A(m, 'cmp') * 0.3 };
  function takerKind(S, team, type, x, y) { return type === 'freekick' && MG.goalDist(team, x, y) >= 32 ? null : TAKER_SCORE[type] ? type : null; }
  function pickTaker(S, team, type, x, y) {
    const kind = takerKind(S, team, type, x, y);
    if (!kind) return nearestOf(S, team, x, y, type !== 'goalkick');
    const T = S.teams[team], fid = kind === 'penalty' ? T.pk : kind === 'freekick' ? T.fk : T.ck, fixed = fid ? S.P[fid] : null;
    if (fixed && !fixed.off && T.on.includes(fixed.id)) return fixed;
    const cands = onPitch(S, team).filter(m => m.ref.pos !== 'GK');
    return cands.sort((a, b) => TAKER_SCORE[kind](b) - TAKER_SCORE[kind](a))[0] || nearestOf(S, team, x, y, true);
  }
  // 比赛中更换定位球主罚球员（只能在定位球还没有踢出之前）
  function changeTaker(S, id) {
    const sp = S.setPiece; if (!sp || sp.kicked) return { ok: false, why: '现在不是定位球' };
    const cur = S.P[sp.taker], nx = S.P[id];
    if(!cur||!active(S,cur.id))return {ok:false,why:'主罚球员已经不在场上'};
    if (!nx || nx.team !== sp.team || nx.off || !S.teams[sp.team].on.includes(nx.id)) return { ok: false, why: '请选择本队场上球员' };
    if (nx === cur) return { ok: true };
    if (nx.ref.pos === 'GK' && sp.type !== 'goalkick' && sp.type !== 'freekick') return { ok: false, why: '门将不能主罚这个定位球' };
    const bx = cur.x, by = cur.y; setPos(S, cur, nx.x, nx.y); setPos(S, nx, bx, by); giveBall(S, nx); sp.taker = nx.id;
    log(S, 'info', `${nx.ref.short} 接替 ${cur.ref.short} 主罚${{ freekick: '任意球', corner: '角球', penalty: '点球', throwin: '界外球', goalkick: '球门球' }[sp.type]}`, { team: sp.team });
    return { ok: true };
  }
  // 点球（方向心理战：0左 1中 2右）
  function penaltyKick(S, dir) {
    const T = S.teams[S.poss], a = carrier(S), D = S.teams[opp(S.poss)], g = gkOf(S, D.idx), r = S.rng;
    if (!S.setPiece || S.setPiece.type !== 'penalty') return { ok: false };
    const sk = A(a, 'pen') * .7 + A(a, 'cmp') * .3 + mod(S, a, 'penalty') + ((a.ref.pressure || 50) - 50) / 10;
    let gkDir, pGoal;
    if (g) { const pk = NX.Keeper.penalty(S, a, g, dir, sk, S.gkGuess && S.gkGuess.dir != null ? S.gkGuess.dir : null); gkDir = pk.gkDir; pGoal = pk.p; S.gkGuess = null; } else { gkDir = 1; pGoal = 0.97; }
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
  function shootoutKick(S, dir, keeperDir) {
    const so = S.shootout; if (!so || S.ended) return null;
    const t = so.turn % 2; const T = S.teams[t];
    const kickers = onPitch(S, t).sort((a, b) => (b.ref.sub.pen || 0) - (a.ref.sub.pen || 0));
    const k = kickers[so.order[t] % kickers.length]; so.order[t]++;
    const g = gkOf(S, opp(t));
    if (dir == null) dir = S.rng.weighted([0, 1, 2], d => d === 1 ? 0.6 : 1);
    const sk = A(k, 'pen') * .7 + A(k, 'cmp') * .3 + mod(S, k, 'penalty') + ((k.ref.pressure || 50) - 50) / 8;
    let gkDir = 1, p = 0.97;
    if (g) { const pk = NX.Keeper.penalty(S, k, g, dir, sk, keeperDir); gkDir = pk.gkDir; p = pk.p; }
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
    const m = S.P[a.id];
    if (!m || m.off || !S.teams[m.team].on.includes(m.id)) return { ok: false, ap: 0, warn: ['请选择场上的防守球员'], risk: [] };
    const D = S.teams[m.team]; const c = carrier(S);
    const out = { ok: true, warn: [], ap: a.type === 'press' ? 2 : a.type === 'dskill' ? (Sk.get(a.skill)?.ap??1) : 1, p: null, risk: [] };
    if (S.phase !== 'defense' || m.team === S.poss) { out.ok = false; out.warn.push('当前不是你的防守阶段'); }
    const XD = NX.Control && NX.Control.DEFENSE[a.type];
    if (XD) { if (out.ok) XD.preview(S, a, m, out); if (out.ap > D.dp && out.ok) { out.ok = false; out.warn.push('防守行动点不足'); } return out; }
    if (a.type === 'dmove' && Math.hypot(a.x - m.x, a.y - m.y) > moveRange(S, m)) { out.ok = false; out.warn.push('超出移动范围'); }
    if (a.type === 'press') {
      const pr = 4 + mod(S, m, 'press') + (D.tactics.press - 3) * 0.6;
      if (!c || dist(m, c) > pr) { out.ok = false; out.warn.push(`距离持球人过远（逼抢范围 ${pr.toFixed(1)} 米）`); }
      else out.p = clamp(sigmoid((tackleSkill(S, m) - (A(c, 'dri') * .4 + A(c, 'ctl') * .3 + A(c, 'str') * .3 + mod(S, c, 'evade'))) / 9 - 1.2), 0.05, 0.8);
    }
    if (a.type === 'mark') { const t = S.P[a.target]; if (!t || t.off || !S.teams[t.team].on.includes(t.id) || t.team === m.team) { out.ok = false; out.warn.push('请选择对方场上球员'); } }
    if (a.type === 'dskill') { const r = Sk.canUse(S, m, a.skill); if (!r.ok) { out.ok = false; out.warn.push(r.why); } }
    if (out.ap > D.dp) { out.ok = false; out.warn.push('防守行动点不足'); }
    return out;
  }
  function defAct(S, a) {
    if (!a) return {ok:false,why:'无效防守指令'};
    if (a.type === 'dend') { S.teams[opp(S.poss)].dp = 0; return { ok: true }; }
    const pv = defPreview(S, a); if (!pv.ok) return { ok: false, why: pv.warn.join('；') };
    const m = S.P[a.id], D = S.teams[m.team]; S.anim.length = 0; S.aclock = 0; S._touched = new Set([m.id]);
    D.dp -= pv.ap;
    const XD = NX.Control && NX.Control.DEFENSE[a.type];
    if (XD) { const r = XD.run(S, a, m, pv) || { ok: true }; if (r.won || r.foul || r.stop) { S._touched = null; return Object.assign({ ok: true }, r); } if (!S.setPiece && S.phase === 'defense') { S.tickAt = 0; NX.Brain.tick(S, r.dt || 1.2, S._touched); } S._touched = null; return Object.assign({ ok: true }, r); }
    if (a.type === 'dmove') { setPos(S, m, a.x, a.y); m.moved = true; cmdPlan(S, m, m.x, m.y, 6); drain(S, m, 1.5); }
    if (a.type === 'mark') { m.mark = a.target; m.markOn = a.target; const t = S.P[a.target]; const rr = moveRange(S, m) + 4; const tx = t.x + (m.team === 0 ? -1.6 : 1.6), ty0 = t.y; const dd = Math.hypot(tx - m.x, ty0 - m.y), k = dd > rr ? rr / dd : 1; setPos(S, m, m.x + (tx - m.x) * k, m.y + (ty0 - m.y) * k); m.moved = true; cmdPlan(S, m, m.x, m.y, 20, { mark: t.id }); log(S, 'mark', `${m.ref.short} 贴身盯防 ${t.ref.short}`, { team: m.team, minor: true }); }
    if (a.type === 'dskill') { D.dp += pv.ap; const d = Sk.use(S, m, a.skill); D.dp -= 0; anim(S, { t: 'skill', id: m.id, name: d.name }); log(S, 'skill', `★ ${m.ref.short} 发动「${d.name}」`, { team: m.team }); }
    if (a.type === 'press') {
      const c = carrier(S); drain(S, m, 3);
      setPos(S, m, c.x + (m.x - c.x) * 0.25, c.y + (m.y - c.y) * 0.25);
      if (S.rng.chance(pv.p)) {
        const r = tackleOutcome(S, m, c);
        if (r.lost) { S.phase = 'attack'; S.turnIdx++; startAttack(S); return { ok: true, won: true }; }
        if (r.foul) { S.phase = 'attack'; startAttack(S); return { ok: true, foul: true }; }
      } else { m.beaten = S.turnIdx + 1; log(S, 'press', `${m.ref.short} 上抢落空`, { team: m.team }); if (S.rng.chance(clamp(0.055 + (100 - A(m, 'awr')) / 1100, 0.04, 0.11))) { const r = foul(S, m, c, { kind: 'press', severity: 0.25 + S.rng.next() * 0.45 }); if (r.foul) { S.phase = 'attack'; startAttack(S); return { ok: true, foul: true }; } } }
    }
    if (a.type !== 'dskill' && !S.setPiece) { S.tickAt = 0; NX.Brain.tick(S, 1.2, S._touched); }
    S._touched = null;
    return { ok: true };
  }

  // ---------- 换人与 AI 临场管理 ----------
  function active(S,id){const m=S.P[id];return m&&!m.off&&S.teams[m.team].on.includes(id);}
  function updateRoles(S,T){
    const choices=T.on.filter(id=>active(S,id));
    for(const [key,score] of [['captain',m=>m.ref.leadership||50],['pk',m=>(m.ref.sub.pen||0)+(m.ref.sub.cmp||0)],['fk',m=>(m.ref.sub.lsh||0)+(m.ref.sub.crs||0)],['ck',m=>m.ref.sub.crs||0]])
      if(!choices.includes(T[key]))T[key]=bestBy(S,choices,score);
    T._aura=null; T._stratAt=-99; T._lh=null;
  }
  function clearTarget(S,id){
    for(const m of Object.values(S.P)){
      if(m.mark===id)m.mark=null;
      if(m.markOn===id)m.markOn=null;
      if(m.plan?.mark===id)m.plan=null;
    }
  }
  function setRole(S,m,slot){
    const T=S.teams[m.team],pos=T.slots[slot]?.[0]||m.ref.pos;
    m.slot=slot;m.ref=NX.M.matchRole(m.naturalRef||m.ref,pos);m.slotRole=pos;
    const dist=m.distRun||0;
    if(NX.Brain&&S.clock!=null)NX.Brain.setup(S,m);
    m.distRun=dist;m.mark=null;m.markOn=null;
  }
  function substitute(S, team, outId, inId) {
    const T = S.teams[team];
    if(!T||S.ended||S.phase==='shootout')return {ok:false,why:'当前阶段不能换人'};
    if (T.subsLeft <= 0) return { ok: false, why: '换人名额已用完' };
    const o = S.P[outId], i = S.P[inId];
    if (!active(S,outId)||!i||i.off||i.injured||o.team!==team||i.team!==team||!T.bench.includes(inId)||T.on.includes(inId)) return { ok: false, why: '无效换人' };
    setRole(S,i,o.slot);i.x=o.x;i.y=o.y;i.moved=o.moved;
    T.on[T.on.indexOf(outId)] = inId; T.bench.splice(T.bench.indexOf(inId), 1);
    o.off = true; o.subbedOff = true; T.subsLeft--;
    clearTarget(S,outId);updateRoles(S,T);
    if (S.ball.owner === outId) giveBall(S, i);
    if(S.setPiece?.taker===outId){S.setPiece.taker=inId;if(!S.setPiece.kicked)giveBall(S,i);}
    S.add[S.half] += 0.3;
    log(S, 'sub', `换人：${NX.M.displayName(i.ref)} 替换 ${NX.M.displayName(o.ref)}`, { team });
    return { ok: true };
  }
  // Tactical role exchange does not consume a substitution and keeps original identity.
  function swapRoles(S,team,aId,bId){
    if(S.ended||S.phase==='shootout'||aId===bId||!active(S,aId)||!active(S,bId))return {ok:false,why:'请选择两名场上球员'};
    const a=S.P[aId],b=S.P[bId],T=S.teams[team];
    if(!T||a.team!==team||b.team!==team)return {ok:false,why:'请选择同一队的球员'};
    const slot=a.slot;
    // Change duties/anchors, not physical coordinates or ball possession.
    setRole(S,a,b.slot);setRole(S,b,slot);
    updateRoles(S,T);log(S,'tactic',NX.M.displayName(a.ref)+' 与 '+NX.M.displayName(b.ref)+' 交换站位',{team});
    return {ok:true};
  }
  // Compare recent play with a smoothed scouting prior. Rebuild from the
  // starting plan so a score change can undo an earlier adjustment.
  function reviewPlan(S,T,O) {
    const level = ({casual:0,normal:1,hard:2,expert:3,legend:4})[T.difficulty||S.difficulty] ?? 1;
    const i=T.idx, min=S.minute;
    const margin=T.score-O.score+(S.aggregate?.[i]||0)-(S.aggregate?.[1-i]||0);
    const last=T.reading;
    if(last && min<last.next && last.margin===margin && last.size===T.on.length) return;
    const base=T.originalPlan ||= {...T.tactics};
    const report=S.reports?.[i]||{}, ten=O.tendency;
    const prior=report.games>=2 ? Math.min(24,4*report.games) : 0;
    const vertical=ten.through+ten.long, total=vertical+ten.short, wide=ten.left+ten.right;
    const observed={vertical,total,wide,left:ten.left,for:T.stats.xg,against:O.stats.xg};
    const window=T.readWindow ||= {vertical:0,total:0,wide:0,left:0,for:0,against:0,minute:0};
    const passes=total-window.total, wings=wide-window.wide;
    const direct=(vertical-window.vertical+prior*(report.direct??.65)+5.2)/(passes+prior+8);
    const left=(ten.left-window.left+prior*(report.left??.5)+3)/(wings+prior+6);
    const created=observed.for-window.for, allowed=observed.against-window.against;
    const beaten=allowed>.38 && allowed>created+.22;
    const stalled=min-window.minute>=12 && created<.12;
    const chase=margin<0 && (min>=49||margin<=-2);
    const protect=margin>0 && min>=76;
    const on=onPitch(S,i), tired=on.reduce((s,m)=>s+m.stamina,0)/Math.max(1,on.length)<43;
    const shortHanded=on.length<onPitch(S,1-i).length;
    const deep=direct>.74 || (direct>.68 && (beaten || report.threat>1.55));
    const flank=left>.62?'right':left<.38?'left':base.coverFlank;
    const high=min>12 ? O.tactics.press>=4 : report.games>=2 && report.press>=4;
    const tac={...base};
    const informed=T.scout?.samples>=3;
    // A wide attacking plan need not discard a counter team's outlets.
    // Against a compact opponent alternate pressure and a deeper trap,
    // depending on passing lanes and the last spell of possession.
    if(informed && !shortHanded && !protect){
      if(T.scout.identity==='counter' && T.scout.plan==='width'){
        tac.counter=true;
        tac.press=3;
      }
      if(min>12 && (high || T.scout.context==='advanced') && !beaten && !deep){
        tac.counter=true;
        tac.tempo=5;
      }
      if(min>12 && T.scout.context==='block' && direct>.62 && !beaten){
        tac.counter=true;
        tac.passing='long';
      }
    }
    if(informed && !tired && !protect && !shortHanded){
      if(T.scout.context==='advanced' && !beaten && min>12 && O.tactics.line>=4)tac.tempo=5;
      if(T.scout.context==='block' && !beaten && min>12 && O.tactics.line<=2){tac.press=direct>.70?3:5;tac.tempo=5;}
      if(stalled || (min>=55 && margin===0 && created<.24))tac.tempo=5;
      if(stalled && !deep)tac.press=5;
      if(high && min>12 && base.passing!=='short' && !beaten)tac.counter=true;
    }
    tac.line=deep?Math.max(1,Math.min(3,base.line-1)):base.line;
    const lesson=T.scout?.lesson;
    if(lesson && min>=46 && !chase && !protect && !shortHanded){
      // Don't repeat a second-half collapse when the current game also
      // shows danger. An old report alone cannot overrule the live play.
      if(lesson.lateRisk>.12 && (beaten || deep || allowed>created+.08)){
        tac.line=Math.min(2,tac.line);
        if(!stalled)tac.press=Math.min(tac.press,3);
      }
      if(high && lesson.pressure>.6 && (stalled || beaten))tac.passing='long';
    }
    if(flank){tac.coverFlank=flank;tac.defWidth=Math.max(4,base.defWidth);}
    if(high && (base.passing!=='short'||stalled||beaten)) tac.passing='long';
    if(beaten) tac.line=Math.min(2,tac.line); if(stalled && !protect) tac.style=O.tactics.defWidth<=3?'wings':'central';
    if(tired && !chase){tac.press=Math.min(3,tac.press);tac.tempo=informed && tac.counter && !beaten?5:Math.min(4,tac.tempo);if(tac.style==="fullpress"||tac.style==="tiki")tac.style="midpress";}
    if(chase&&!shortHanded){tac.style='allout';tac.tempo=5;tac.press=tired?4:5;if(!deep&&!shortHanded)tac.line=4;}
    if(protect||shortHanded){
      tac.line=Math.min(2,tac.line);tac.style='counter';tac.press=Math.min(3,tac.press);tac.counter=true;
      if(protect && min>=85){tac.passing='short';tac.tempo=3;}
    }
    const mode=shortHanded?'少打一人，收紧中路':protect?'保护领先':chase?'加强前场压迫':beaten?'回收保护身后':stalled?'切换进攻路线':high?'越过逼抢':deep?'限制纵深':base.counter?'快速转换':base.press>=4?'主动压迫':'保持体系';
    if(last && last.mode!==mode) log(S,'tactic',T.short+' · '+mode);
    T.tactics=tac;
    T.openingPlan ||= {...tac};
    T.reading={next:min+14-level*2,margin,size:T.on.length,mode,deep,high,flank,stalled,beaten};
    T.reviews=(T.reviews||0)+1;
    if(min-window.minute>=22) T.readWindow={...observed,minute:min};
    if(!T.originalShape){T.originalShape=T.formation;T.originalSlots=T.slots;}
    const shape=protect?'4-1-4-1':chase?'4-2-2-2':beaten&&min>=30?'4-2-3-1':T.originalShape;
    if(shape===T.formation || !NX.FORMATIONS[shape] || on.length!==11 || T.on.length!==11 ||
       S.setPiece || min-(T.lastShape??-20)<10 || (T.shapes||0)>=4) return;
    const slots=shape===T.originalShape?T.originalSlots:NX.FORMATIONS[shape];

    const pending=T.on.slice(), lineup=[];
    // Fill specialist roles first, keeping natural positions and player IDs.
    for(const [slot,[pos]] of slots.entries()){
      const id=bestBy(S,pending,m=>NX.M.ratingAt(m.naturalRef||m.ref,pos)) || pending[0];
      pending.splice(pending.indexOf(id),1);
      const m=S.P[id];m.slot=slot;m.ref=NX.M.matchRole(m.naturalRef||m.ref,pos);
      lineup.push(id);
    }
    T.formation=shape;T.slots=slots;T.on=lineup;T.lastShape=min;T.shapes=(T.shapes||0)+1;
    for(const id of lineup){const m=S.P[id],run=m.distRun;NX.Brain.setup(S,m);m.distRun=run;}
    log(S,'tactic',T.short+' 调整为 '+shape);
  }


  function aiManage(S) {
    for (const t of [0, 1]) {
      const T = S.teams[t]; if (T.ctrl !== 'ai') continue;
      const O = S.teams[opp(t)];
      // 战术随比分调整
      const coach = T.coach ?? 57;
      reviewPlan(S,T,O);
      if (T.subsLeft <= 0 || S.minute < (coach >= 75 ? 48 : 55)) continue;
      const tired = T.on.map(id => S.P[id]).filter(m => !m.off && (m.injured || m.stamina < (coach >= 72 ? 54 : 42) || coach >= 72 && S.minute >= 67 && (m.yellow || m.st.rating < 5.8) && m.stamina < 76) && S.ball.owner !== m.id).sort((a, b) => a.stamina - b.stamina);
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
  function playerStats(S) { return Object.values(S.P).filter(m => m.st.mins > 0 || S.teams[m.team].on.includes(m.id)).map(m => ({ pid: m.ref.id, role: m.ref.pos, team: m.team, st: m.st, off: m.off, red: !!m.red, injured: m.injured, stamina: m.stamina, yellow: m.yellow })); }

  // 所有对外接口在调用时绑定当前比赛（引擎是单线程同步执行）
  const bind = f => function (S, ...a) { const prev = CUR; CUR = S; try { return f(S, ...a); } finally { CUR = prev; } };
  // 供 control.js（玩家控制层）使用的引擎内部函数：所有扩展动作仍走同一套判定
  const _i = { aerialDuel, aerialRating, calcHeadPass, A, mod, log, anim, setPos, giveBall, drain, carrier, onPitch, gkOf, opp, looseBall, turnover, foul, giveCard, setPiece, goal, offside, isOffside, calcPass, calcThrough, calcDribble, calcCarry, calcShot, dribbleSkill, tackleSkill, passSkill, shotSkill, resolvePass, doPass, doShot, doDribble, doCarry, doThrough, leadPoint, flightTime, passKind, tackleOutcome, cmdPlan, startAttack, moveRange, carryRange, injuryCheck, nearestOf };
  const startSetPiece = (S, team, type, x, y) => { setPiece(S, team, type, x, y, null); S.phase = 'attack'; S.teams[team].ap = S.teams[team].apMax || NX.TUNE.ap; S.turnover = false; return carrier(S); };
  const B = { changeTaker, startSetPiece, act, preview, defAct, defPreview, endAttack, endDefense, needsAdvance, resumeAfterBreak, substitute, swapRoles, simulate, penaltyKick, shootoutKick, playerStats, carryRange, moveRange, calcShot, calcPass, calcThrough, calcDribble, calcCarry, passKind, isOffside, carrier, onPitch, gkOf, dribbleSkill, tackleSkill, shotSkill, updateShape, leadPoint, flightTime };
  for (const k in B) B[k] = bind(B[k]);
  NX.Match = Object.assign(B, { _i, create, AP, A: (m, k, S) => { const p = CUR; CUR = S || CUR; try { return A(m, k); } finally { CUR = p; } } });
})(globalThis.NX = globalThis.NX || {});



