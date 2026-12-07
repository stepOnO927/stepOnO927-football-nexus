// TOTAL CONTROL：玩家控制层（同一引擎、同一判定，AI 也通过同样的动作接口使用）
//  进攻：花式动作 trick / 射门方式 shot2 / 传球方式 pass2 / 带球方式 carry2 / 护球 shield / 无球指令 order / 撤销指令 unorder / 主动独家技能 askill
//  防守：高强度逼抢 hpress / 双人夹击 double / 滑铲 slide / 身体对抗 shove / 战术犯规 tfoul / 拉拽 pull / 封堵传球 blockLane / 封堵射门 blockShot / 回追 recover / 补位 cover
//        门将：站位 gkpos / 封近角 gknear / 出击 gkrush / 回撤 gkline / 指挥防线 gkcmd / 防守独家技能 askill
(function (NX) {
  'use strict';
  const { clamp, sigmoid } = NX.U;
  const MG = NX.MG;
  const L = 105, W = 68;
  const I = () => NX.Match._i;
  const A = (m, k) => I().A(m, k);
  const opps = (S, m) => MG.onPitch(S, 1 - m.team);
  const goalX = t => MG.goalX(t);
  const dirOf = t => (goalX(t) === L ? 1 : -1);
  const nearestDefAhead = (S, m, r) => opps(S, m).filter(o => o.ref.pos !== 'GK' && Math.hypot(o.x - m.x, o.y - m.y) < r).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
  const defSkill = (S, d) => A(d, 'tkl') * 0.45 + A(d, 'awr') * 0.3 + A(d, 'agi') * 0.25 + I().mod(S, d, 'tackle');
  const turnTag = S => S.turnIdx;

  // ======================= 花式熟练度 =======================
  const SM5 = ['Neymar', 'Ronaldinho', 'Lionel Messi', 'Cristiano Ronaldo', 'Zinedine Zidane', 'Lamine Yamal', 'Vinícius Júnior', 'Kylian Mbappé', 'Eden Hazard', 'Ronaldo', 'Luís Figo', 'Rivaldo', 'Jamal Musiala', 'Khvicha Kvaratskhelia'];
  const SM4 = ['Andrés Iniesta', 'Thierry Henry', 'Kaká', 'Luka Modrić', 'Pedri', 'Raphinha', 'Mohamed Salah', 'Florian Wirtz', 'Bukayo Saka', 'Ousmane Dembélé', 'Riyad Mahrez', 'Zlatan Ibrahimović'];
  function smStars(p) {
    if (p.smStars) return p.smStars;
    if (p.real && SM5.includes(p.latin || p.person)) return 5;
    if (p.real && SM4.includes(p.latin || p.person)) return 4;
    const s = p.sub || {};
    const v = (s.dri || 50) * 0.5 + (s.agi || 50) * 0.3 + (s.ctl || s.bal || 50) * 0.2;
    return clamp(Math.round((v - 50) / 9), 1, 5);
  }
  // ======================= 花式动作库 =======================
  // eff: beat=越过防守者 / turn=转身摆脱压迫 / feint=让对手失去重心 / aerial=挑球过人(足球离地) / nutmeg=穿裆 / shield=护球
  const MOVES = {
    stepover: { name: '踩单车', cat: 'basic', stars: 1, ap: 1, range: 5, eff: 'feint', bonus: 4, lose: 0.05 },
    dstepover: { name: '双重踩单车', cat: 'basic', stars: 2, ap: 1, range: 5, eff: 'feint', bonus: 7, lose: 0.07 },
    bodyfeint: { name: '身体假动作', cat: 'basic', stars: 1, ap: 1, range: 4, eff: 'feint', bonus: 5, lose: 0.05 },
    pullback: { name: '拉球', cat: 'basic', stars: 1, ap: 1, range: 4, eff: 'turn', bonus: 6, lose: 0.04, back: true },
    chop: { name: '扣球', cat: 'basic', stars: 2, ap: 1, range: 4, eff: 'turn', bonus: 6, lose: 0.06 },
    stopgo: { name: '急停变向', cat: 'basic', stars: 2, ap: 1, range: 5, eff: 'beat', bonus: 4, lose: 0.1 },
    fakeshot: { name: '假射真扣', cat: 'basic', stars: 2, ap: 1, range: 6, eff: 'feint', bonus: 9, lose: 0.07, needShotZone: true },
    dragback: { name: '脚底拉球', cat: 'basic', stars: 2, ap: 1, range: 3, eff: 'turn', bonus: 5, lose: 0.05, back: true },
    inout: { name: '内外脚背变向', cat: 'basic', stars: 3, ap: 1, range: 4, eff: 'beat', bonus: 6, lose: 0.1 },
    spinshield: { name: '转身护球', cat: 'basic', stars: 1, ap: 1, range: 3, eff: 'shield', bonus: 8, lose: 0.04 },
    rainbow: { name: '彩虹过人', cat: 'adv', stars: 4, ap: 2, range: 4, eff: 'aerial', bonus: 10, lose: 0.22 },
    elastico: { name: '牛尾巴', cat: 'adv', stars: 4, ap: 2, range: 3.5, eff: 'beat', bonus: 12, lose: 0.18 },
    relastico: { name: '反向牛尾巴', cat: 'adv', stars: 4, ap: 2, range: 3.5, eff: 'beat', bonus: 11, lose: 0.18 },
    marseille: { name: '马赛回旋', cat: 'adv', stars: 3, ap: 2, range: 3, eff: 'beat', bonus: 10, lose: 0.14, spin: true },
    cruyff: { name: '克鲁伊夫转身', cat: 'adv', stars: 2, ap: 1, range: 4, eff: 'turn', bonus: 9, lose: 0.06 },
    nutmeg: { name: '穿裆过人', cat: 'adv', stars: 3, ap: 2, range: 2.4, eff: 'nutmeg', bonus: 6, lose: 0.3 },
    croqueta: { name: '油炸丸子', cat: 'adv', stars: 3, ap: 1, range: 3, eff: 'beat', bonus: 8, lose: 0.1 },
    heelflick: { name: '脚后跟拨球', cat: 'adv', stars: 4, ap: 2, range: 3, eff: 'beat', bonus: 9, lose: 0.2 },
    flickup: { name: '挑球过人', cat: 'adv', stars: 4, ap: 2, range: 3.5, eff: 'aerial', bonus: 8, lose: 0.2 },
    ballroll: { name: '磕球变向', cat: 'adv', stars: 3, ap: 1, range: 3.5, eff: 'beat', bonus: 7, lose: 0.12 },
    veronica: { name: '维罗妮卡转身', cat: 'adv', stars: 4, ap: 2, range: 3, eff: 'beat', bonus: 10, lose: 0.14, spin: true },
    fakepass: { name: '假传突破', cat: 'adv', stars: 3, ap: 1, range: 5, eff: 'feint', bonus: 8, lose: 0.08 },
  };
  // 特殊射门：需要满足来球高度/身体方向等条件
  const SHOTS = {
    normal: { name: '普通射门', ap: 2 },
    power: { name: '大力射门', ap: 2, sk: -6, power: 1.18, acc: 1.25 },
    placed: { name: '推射', ap: 2, sk: 5, power: 0.88, acc: 0.8, maxD: 22 },
    finesse: { name: '搓射（弧线）', ap: 2, sk: 2, curl: 0.06, acc: 1.05, minAng: 0.12 },
    chip: { name: '吊射', ap: 2, chip: true, cond: (S, m) => { const g = I().gkOf(S, 1 - m.team); return g && Math.abs(g.x - goalX(m.team)) > 4 ? null : '门将没有离开门线，吊射机会不大'; } },
    outside: { name: '外脚背射门', ap: 2, sk: 1, curl: 0.05, acc: 1.1, cond: (S, m) => (Math.abs(m.y - W / 2) > 9 ? null : '外脚背射门需要在偏侧位置') },
    knuckle: { name: '落叶球', ap: 2, sk: -2, power: 1.1, extraReact: 0.07, acc: 1.2, minD: 20 },
    volley: { name: '凌空抽射', ap: 2, sk: 0, power: 1.15, acc: 1.3, aerial: true },
    halfvolley: { name: '半凌空射门', ap: 2, sk: 2, power: 1.08, acc: 1.15, aerial: true },
    bicycle: { name: '倒挂金钩', ap: 3, sk: -8, power: 1.05, acc: 1.5, extraReact: 0.12, aerial: true, stars: 4, maxD: 14 },
    scorpion: { name: '蝎子摆尾', ap: 3, sk: -12, acc: 1.6, extraReact: 0.15, aerial: true, stars: 5, maxD: 10 },
    heel: { name: '脚后跟射门', ap: 2, sk: -8, acc: 1.4, extraReact: 0.12, maxD: 9, stars: 3 },
    diving: { name: '鱼跃冲顶', ap: 2, header: true, aerial: true, sk: 4, maxD: 12 },
    fake: { name: '假射', ap: 1, fake: true },
  };
  function shotCond(S, m, st) {
    const d = MG.goalDist(m.team, m.x, m.y), ang = MG.goalAngle(m.team, m.x, m.y);
    if (st.aerial && !m.fromCross) return '需要来球在空中（接传中/高球时）';
    if (st.maxD && d > st.maxD) return `距离过远（需在 ${st.maxD} 米内）`;
    if (st.minD && d < st.minD) return `距离过近（需在 ${st.minD} 米外）`;
    if (st.minAng && ang < st.minAng) return '角度太小';
    if (st.stars && smStars(m.ref) < st.stars) return `需要 ${st.stars} 星花式熟练度`;
    if (st.cond) return st.cond(S, m);
    if (!st.fake && d > 38) return '距离球门过远';
    return null;
  }
  const ORDER_CN = { runInBehind: '主动前插（反越位跑动）', dropDeep: '回撤接应', overlap: '套边', cutInside: '内切肋部', width: '拉边', boxAttack: '进入禁区', findSpace: '寻找空当', edgeBox: '禁区弧顶接应', decoy: '吸引防守', request: '请求传球', swap: '交叉换位', goto: '跑向指定位置', aerial: '准备争顶' };

  // ======================= 主动独家技能（目标化） =======================
  // needs: point / defender / mate / mates / corner / none
  const ASKILL = {
    messi_god: { needs: 'point', type: '主动', ap: 2, cd: 4, sta: 4, range: 16, desc: '选择突破终点，沿路线连续突破，每遇到一名防守者单独判定（每段突破 +16）', cond: S => null },
    dinho_samba: { needs: 'defender', type: '主动', ap: 1, cd: 3, sta: 3, range: 7, desc: '选择要突破的防守球员，发动连续假动作：该防守者失去重心，随后突破他（+20）' },
    cr_box: { needs: 'corner', type: '主动', ap: 2, cd: 4, sta: 3, range: 30, desc: '选择射门方向（左/右 · 高/低）与射门类型，本次射门射术 +18、落点精准', cond: (S, m) => (MG.goalDist(m.team, m.x, m.y) <= 30 ? null : '需在 30 米内') },
    pirlo_long: { needs: 'mate', type: '主动', ap: 1, cd: 2, sta: 2, range: 68, desc: '选择远距离接球人（≤68 米），预览飞行路线：高空长传不会在中途被拦截，精度 +16' },
    xavi_net: { needs: 'mates', type: '主动', ap: 2, cd: 4, sta: 4, range: 30, desc: '依次指定 2–3 名接球人，连续一脚传递（每脚传球 +12），总共只消耗 2 AP' },
    maldini_line: { needs: 'none', type: '防守', ap: 1, cd: 3, sta: 2, range: 15, desc: '防守阶段释放：本回合自身抢断/拦截 +14，15 米内队友 +7，防线整体收紧' },
    neuer_sweep: { needs: 'point', type: '防守', ap: 1, cd: 2, sta: 2, range: 26, desc: '选择合法出击点（距球门 26 米内），门将冲出处理身后球；若先于对手到达则直接拿下球权' },
  };
  function skillLevel(m) { const o = m.ref.ovr; return o >= 92 ? 5 : o >= 87 ? 4 : o >= 82 ? 3 : o >= 76 ? 2 : 1; }
  function askillInfo(S, m, id) {
    const X = ASKILL[id], d = NX.Skills.get(id);
    if (!X || !d) return null;
    const lv = skillLevel(m);
    const cdLeft = Math.max(0, (m.cd[id] || 0) - S.turnIdx);
    const T = S.teams[m.team];
    const atk = S.poss === m.team;
    let why = null;
    if (S.noSkills) why = '本场技能已禁用';
    else if (X.type === '防守' ? atk || S.phase !== 'defense' : !atk || S.phase !== 'attack') why = X.type === '防守' ? '仅在防守阶段可释放' : '仅在进攻阶段可释放';
    else if (cdLeft) why = `冷却中（还需 ${cdLeft} 回合）`;
    else if ((atk ? T.ap : T.dp) < X.ap) why = `行动点不足（需要 ${X.ap}）`;
    else if (m.stamina < X.sta + 5) why = '体力不足';
    else if (['messi_god', 'dinho_samba', 'cr_box', 'pirlo_long', 'xavi_net'].includes(id) && S.ball.owner !== m.id) why = '需要持球';
    else if (id === 'neuer_sweep' && m.ref.pos !== 'GK') why = '仅门将可用';
    else if (X.cond) why = X.cond(S, m);
    return { id, name: d.name, desc: X.desc, type: X.type, lv, ap: X.ap, cd: X.cd, cdLeft, sta: X.sta, range: X.range, needs: X.needs, ok: !why, why, passive: d.desc };
  }
  function useAskill(S, m, id) { const X = ASKILL[id]; m.cd[id] = S.turnIdx + X.cd; I().drain(S, m, X.sta * (m.ref.gear && m.ref.gear.special === 'trickSave' && ['messi_god', 'dinho_samba'].includes(id) ? 0.7 : 1)); S.teams[m.team].stats.skills++; I().anim(S, { t: 'skill', id: m.id, name: NX.Skills.get(id).name }); }

  // ======================= 进攻动作 =======================
  const ATTACK = {};
  // ---- 花式动作 ----
  ATTACK.trick = {
    needBall: true,
    preview(S, act, a, out) {
      const mv = MOVES[act.move]; if (!mv) { out.ok = false; out.warn.push('未知动作'); return; }
      out.ap = mv.ap;
      const stars = smStars(a.ref);
      if (stars < mv.stars) { out.ok = false; out.warn.push(`需要 ${mv.stars} 星花式熟练度（当前 ${stars} 星）`); }
      if ((a.tricks || 0) >= 2 && a.trickTurn === turnTag(S)) { out.ok = false; out.warn.push('本回合花式动作已达上限（2 次）'); }
      if (a.lastTrick === act.move && a.trickTurn === turnTag(S)) { out.ok = false; out.warn.push('不能连续使用同一个花式动作'); }
      const d = act.target ? S.P[act.target] : nearestDefAhead(S, a, mv.range + 1);
      if (mv.eff !== 'shield' && mv.eff !== 'turn' && !d) { out.ok = false; out.warn.push(`附近 ${mv.range} 米内没有可以突破的防守球员`); }
      if (d && Math.hypot(d.x - a.x, d.y - a.y) > mv.range + 1.5) { out.ok = false; out.warn.push(`目标距离过远（需 ${mv.range} 米内）`); }
      if (mv.needShotZone && MG.goalDist(a.team, a.x, a.y) > 30) { out.ok = false; out.warn.push('需要在射门区域内'); }
      if (mv.eff === 'nutmeg' && d && Math.abs((d.x - a.x) * dirOf(a.team)) < 0.5) { out.ok = false; out.warn.push('防守者没有正面堵截，无法穿裆'); }
      out.p = trickP(S, a, d, mv);
      out.risk.push(`失败可能：${mv.eff === 'nutmeg' ? '被对手直接断球' : mv.eff === 'aerial' ? '球被顶出/落点失控' : '失去平衡或被抢断'}（约 ${Math.round((1 - out.p) * (0.5 + mv.lose) * 100)}% 丢球）`);
      out.target = d ? d.id : null; out.sta = mv.ap * 2;
    },
    run(S, act, a, pv) {
      const mv = MOVES[act.move], d = pv.target ? S.P[pv.target] : null, r = S.rng, i = I();
      a.tricks = a.trickTurn === turnTag(S) ? (a.tricks || 0) + 1 : 1; a.trickTurn = turnTag(S); a.lastTrick = act.move;
      i.drain(S, a, mv.ap * 2 * (a.ref.gear && a.ref.gear.special === 'trickSave' ? 0.7 : 1)); // 量子缓震鞋
      const dir = dirOf(a.team);
      const p = pv.p;
      i.anim(S, { t: 'text', text: mv.name, x: a.x, y: a.y - 3, color: '#c56cf0' });
      S.teams[a.team].stats.dribbles = (S.teams[a.team].stats.dribbles || 0) + 1;
      if (r.chance(p)) {
        S.teams[a.team].stats.dribblesOk = (S.teams[a.team].stats.dribblesOk || 0) + 1;
        a.st.rating += 0.12;
        if (mv.eff === 'feint' || mv.eff === 'shield') {
          if (d) { d.beaten = S.turnIdx + 1; d.offBalance = S.turnIdx; i.setPos(S, d, d.x - dir * 1.2, d.y + (d.y > a.y ? 1.4 : -1.4), 0, 0.5); }
          a.buffs.push({ stat: 'dribble', value: 10, until: S.turnIdx }); a.buffs.push({ stat: 'shot', value: mv.needShotZone ? 6 : 0, until: S.turnIdx });
          i.log(S, 'dribble', `${a.ref.short} 用「${mv.name}」晃开了${d ? ' ' + d.ref.short : '防守'}，对手失去重心`, { team: a.team });
          if (mv.eff === 'shield') S.teams[a.team].ap += 0; // 护球：保住球权
          return { ok: true, success: true };
        }
        if (mv.eff === 'turn') {
          const away = d ? Math.sign(a.y - d.y) || 1 : (a.y < W / 2 ? 1 : -1);
          const tx = a.x + (mv.back ? -dir * 2.5 : dir * 1.5), ty = clamp(a.y + away * 4.5, 1.5, W - 1.5);
          i.setPos(S, a, tx, ty, 0, 0.8); i.giveBall(S, a);
          if (d) d.beaten = S.turnIdx + 1;
          i.log(S, 'dribble', `${a.ref.short} 「${mv.name}」转身摆脱压迫`, { team: a.team });
          return { ok: true, success: true };
        }
        // 越过防守者：足球与球员的实际位置都发生变化
        const tx = clamp((d ? d.x : a.x) + dir * (mv.eff === 'aerial' ? 4.5 : 3.2), 1, L - 1), ty = clamp((d ? d.y : a.y) + (mv.spin ? (a.y < W / 2 ? 1.6 : -1.6) : (a.y - (d ? d.y : a.y)) * 0.4), 1, W - 1);
        if (mv.eff === 'aerial') {
          // 彩虹/挑球：足球离地越过防守者头顶；高大的防守者有机会头球破坏
          const hea = d ? A(d, 'hea') + A(d, 'str') * 0.3 : 0;
          i.anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, arc: true, dur: 0.75 });
          if (d && r.chance(clamp((hea - 70) / 120, 0, 0.25))) { i.log(S, 'dribble', `${d.ref.short} 跳起将挑过头顶的球顶开！`, { team: d.team }); return i.looseBall(S, d.x + dir * 3, d.y + r.float(-4, 4), d); }
          i.setPos(S, a, tx, ty, 0, 0.9); i.giveBall(S, a);
        } else if (mv.eff === 'nutmeg') {
          i.anim(S, { t: 'ball', fx: a.x, fy: a.y, x: tx, y: ty, dur: 0.4 }); i.setPos(S, a, tx, ty, 0.1, 0.8); i.giveBall(S, a);
          if (d) d.beaten = S.turnIdx + 2; // 被穿裆：两回合内反应迟缓
        } else { i.setPos(S, a, tx, ty, 0, 0.8); i.giveBall(S, a); }
        if (d) { d.beaten = Math.max(d.beaten || 0, S.turnIdx + 1); d.st.rating -= 0.08; }
        i.log(S, 'dribble', `★ ${a.ref.short} 「${mv.name}」过掉了${d ? ' ' + d.ref.short : '防守者'}！`, { team: a.team });
        return { ok: true, success: true };
      }
      // 失败：按动作风险决定丢球、失去平衡或球权仍在
      a.st.rating -= 0.08;
      const loseP = clamp(0.45 + mv.lose, 0.2, 0.9);
      if (d && r.chance(loseP)) {
        if (mv.eff === 'aerial') { i.anim(S, { t: 'ball', fx: a.x, fy: a.y, x: d.x, y: d.y, arc: true, dur: 0.6 }); i.log(S, 'dribble', `${a.ref.short} 的「${mv.name}」被 ${d.ref.short} 识破，球落在对手脚下`, { team: d.team }); i.turnover(S, d); return { ok: true, lost: true }; }
        i.log(S, 'dribble', `${a.ref.short} 尝试「${mv.name}」失败`, { team: a.team });
        return i.tackleOutcome(S, d, a);
      }
      a.offBalance = S.turnIdx; a.buffs.push({ stat: 'dribble', value: -12, until: S.turnIdx }); a.buffs.push({ stat: 'pass', value: -6, until: S.turnIdx });
      i.log(S, 'dribble', `${a.ref.short} 的「${mv.name}」没有晃动对手，自己失去平衡`, { team: a.team });
      return { ok: true };
    },
    time: () => 1.6,
  };
  function trickP(S, a, d, mv) {
    const st = smStars(a.ref);
    const atk = I().dribbleSkill(S, a) + mv.bonus + (st - mv.stars) * 2 - (a.offBalance === S.turnIdx ? 10 : 0);
    if (!d) return clamp(sigmoid((atk - 55) / 10), 0.4, 0.97);
    const df = defSkill(S, d) - (d.beaten && d.beaten > S.turnIdx ? 12 : 0);
    const close = Math.hypot(d.x - a.x, d.y - a.y);
    return clamp(sigmoid((atk - df) / 12 - 0.9 + (mv.eff === 'turn' || mv.eff === 'shield' ? 0.8 : 0) + (close < 1.2 ? -0.3 : 0)), 0.05, 0.86);
  }
  // ---- 射门方式 ----
  ATTACK.shot2 = {
    needBall: true,
    preview(S, act, a, out) {
      const st = SHOTS[act.style] || SHOTS.normal; out.ap = st.ap;
      const why = shotCond(S, a, st); if (why) { out.ok = false; out.warn.push(why); }
      if (!st.fake) {
        const c = withShotMods(S, a, st, () => I().calcShot(S, a, !!st.header, null));
        out.p = c.p; out.xg = c.xg; out.risk.push(`射正率 ${Math.round(c.pOT * 100)}% · 射正后进球率 ${Math.round(c.pG * 100)}%`);
        if (c.blocks.length) out.risk.push(`可能被 ${c.blocks.map(b => b.o.ref.short).join('、')} 封堵`);
      } else { const d = nearestDefAhead(S, a, 6); out.p = d ? clamp(sigmoid((A(a, 'cmp') + A(a, 'dri') * 0.3 - A(d, 'awr') - 20) / 12 + 0.6), 0.2, 0.9) : 0.9; out.risk.push('假射成功：附近防守者与门将被晃动，下一次射门 +10'); }
      out.sta = 2;
    },
    run(S, act, a) {
      const st = SHOTS[act.style] || SHOTS.normal, i = I();
      if (st.fake) {
        const d = nearestDefAhead(S, a, 6), r = S.rng;
        const p = d ? clamp(sigmoid((A(a, 'cmp') + A(a, 'dri') * 0.3 - A(d, 'awr') - 20) / 12 + 0.6), 0.2, 0.9) : 0.9;
        i.anim(S, { t: 'text', text: '假射', x: a.x, y: a.y - 3, color: '#c56cf0' });
        if (r.chance(p)) { if (d) { d.beaten = S.turnIdx + 1; i.setPos(S, d, d.x + (r.chance(0.5) ? 1.5 : -1.5), d.y + 1.5, 0, 0.5); } const g = i.gkOf(S, 1 - a.team); if (g) NX.Keeper.setState(S, g, 'set', 1, '被假射晃动，提前倒地'); a.buffs.push({ stat: 'shot', value: 10, until: S.turnIdx }); i.log(S, 'dribble', `${a.ref.short} 一记假射晃倒了${d ? ' ' + d.ref.short : '防守'}！`, { team: a.team }); return { ok: true, success: true }; }
        i.log(S, 'dribble', `${a.ref.short} 的假射没有骗过对手`, { team: a.team }); return { ok: true };
      }
      if (st.sk) a.buffs.push({ stat: 'shot', value: st.sk, until: S.turnIdx });
      S._shotOpts = { power: st.power, acc: st.acc, curl: st.curl, extraReact: st.extraReact, chip: st.chip, style: st.name };
      i.log(S, 'shot', `${a.ref.short} 选择${st.name}`, { team: a.team, minor: true });
      const res = i.doShot(S, a, !!st.header);
      S._shotOpts = null;
      return res;
    },
    time: () => 1.4,
  };
  function withShotMods(S, a, st, fn) { const b = st.sk ? { stat: 'shot', value: st.sk, until: S.turnIdx } : null; if (b) a.buffs.push(b); S._shotOpts = { power: st.power, acc: st.acc, curl: st.curl, extraReact: st.extraReact, chip: st.chip }; try { return fn(); } finally { if (b) a.buffs.splice(a.buffs.indexOf(b), 1); S._shotOpts = null; } }
  // ---- 传球方式：地面 / 高空（过顶） / 低平快速 ----
  const PASS_STYLE = { ground: { name: '地面传球' }, lofted: { name: '高空传球（过顶）', air: true }, driven: { name: '低平快速传球', fast: true } };
  ATTACK.pass2 = {
    needBall: true,
    preview(S, act, a, out) {
      const rec = S.P[act.to]; if (!rec || rec.team !== a.team || rec === a) { out.ok = false; out.warn.push('请选择接球队友'); return; }
      const ps = PASS_STYLE[act.style] || PASS_STYLE.ground;
      out.ap = Math.hypot(rec.x - a.x, rec.y - a.y) > 32 || ps.air ? 2 : 1;
      const c = stylePass(S, a, rec, ps, () => { const lp = I().leadPoint(S, a, rec); return I().calcPass(S, a, lp.x, lp.y, ps.air ? 'long' : 'pass', rec, null); });
      out.p = c.p; if (c.offside) out.warn.push('接球人处于越位位置');
      out.risk.push(`被拦截风险 ${Math.round((1 - c.ints) * 100)}% · 接球难度 ${Math.round((1 - c.pCtl) * 100)}%`);
    },
    run(S, act, a) { const ps = PASS_STYLE[act.style] || PASS_STYLE.ground; return stylePass(S, a, S.P[act.to], ps, () => I().doPass(S, a, S.P[act.to], false)); },
  };
  function stylePass(S, a, rec, ps, fn) {
    const b = [];
    if (ps.air) b.push({ stat: 'oppIntercept', value: 14, until: S.turnIdx }, { stat: 'pass', value: -4, until: S.turnIdx });
    if (ps.fast) b.push({ stat: 'oppIntercept', value: 8, until: S.turnIdx }, { stat: 'pass', value: -3, until: S.turnIdx });
    b.forEach(x => a.buffs.push(x)); if (ps.fast) rec.buffs.push({ stat: 'ctl', value: -6, until: S.turnIdx });
    try { return fn(); } finally { b.forEach(x => { const k = a.buffs.indexOf(x); if (k >= 0) a.buffs.splice(k, 1); }); if (ps.fast) rec.buffs.pop(); }
  }
  // ---- 带球方式：加速 / 慢速控球 / 护球 ----
  ATTACK.carry2 = {
    needBall: true,
    preview(S, act, a, out) {
      const sprint = act.style === 'sprint';
      const r = I().carryRange(S, a) * (sprint ? 1.45 : 0.6);
      out.ap = 1 + Math.min(2, a.carries || 0);
      if (Math.hypot(act.x - a.x, act.y - a.y) > r + 0.5) { out.ok = false; out.warn.push(`超出${sprint ? '加速' : '慢速'}带球范围（${r.toFixed(1)} 米）`); }
      const c = I().calcCarry(S, a, act.x, act.y, null);
      out.p = clamp(c.p * (sprint ? 0.9 : 1.08), 0.05, 0.99); out.sta = sprint ? 5 : 1;
      out.risk.push(sprint ? '加速带球：距离更远，但控球更容易出现失误，体力消耗 ×2.5' : '慢速控球：距离短，球更难被断');
    },
    run(S, act, a) {
      const sprint = act.style === 'sprint', i = I();
      const b = { stat: 'carry', value: sprint ? -6 : 8, until: S.turnIdx }; a.buffs.push(b);
      i.drain(S, a, (sprint ? 5 : 0.5) * (a.ref.gear && a.ref.gear.special === 'sprintSave' ? 0.7 : 1));
      try { return i.doCarry(S, a, act.x, act.y); } finally { const k = a.buffs.indexOf(b); if (k >= 0) a.buffs.splice(k, 1); }
    },
    time: (S, act) => (act.style === 'sprint' ? 2.2 : 2.8),
  };
  ATTACK.shield = {
    needBall: true,
    preview(S, act, a, out) { out.ap = 1; const d = nearestDefAhead(S, a, 4); out.p = d ? clamp(sigmoid((A(a, 'str') * 0.5 + A(a, 'bal') * 0.3 + A(a, 'ctl') * 0.2 - A(d, 'str') * 0.5 - A(d, 'tkl') * 0.5) / 10 + 0.8), 0.2, 0.95) : 0.97; out.risk.push('护球：原地保护球权，等待队友跑位；对手强行上抢容易犯规'); },
    run(S, act, a, pv) {
      const i = I(), d = nearestDefAhead(S, a, 4);
      i.anim(S, { t: 'text', text: '护球', x: a.x, y: a.y - 3, color: '#9ff' });
      if (!d || S.rng.chance(pv.p)) { if (d && S.rng.chance(0.25)) return i.foul(S, d, a, { kind: 'push', severity: 0.25 }); i.log(S, 'dribble', `${a.ref.short} 背身护住了球`, { team: a.team, minor: true }); return { ok: true }; }
      return i.tackleOutcome(S, d, a);
    },
    time: () => 2.0,
  };
  // ---- 无球指令（所有球员共享同一行动点预算；计划会在接下来的行动时间内执行） ----
  ATTACK.order = {
    preview(S, act, a, out) {
      out.ap = act.beh === 'request' ? 0 : 1;
      if (S.ball.owner === a.id) { out.ok = false; out.warn.push('持球球员请使用持球动作'); }
      if (a.ref.pos === 'GK' && act.beh !== 'goto') { out.ok = false; out.warn.push('门将不能执行该跑位'); }
      if (act.beh === 'swap' && !S.P[act.with]) { out.ok = false; out.warn.push('请选择交换位置的队友'); }
      if (act.beh === 'goto' && Math.hypot(act.x - a.x, act.y - a.y) > 30) { out.ok = false; out.warn.push('目标点过远（30 米内）'); }
      if (act.beh === 'request' && a.requestTurn === S.turnIdx) { out.ok = false; out.warn.push('本回合已经请求过传球'); }
      const used = (S.teams[a.team].orders || []).filter(o => o.turn === S.turnIdx).length;
      if (used >= 4) { out.ok = false; out.warn.push('本回合无球指令已达上限（4 条）'); }
      out.p = 1; out.sta = act.beh === 'runInBehind' || act.beh === 'overlap' ? 3 : 1.5;
      out.risk.push('指令立即生效，球员会在接下来的行动时间里执行（不会瞬移）');
    },
    run(S, act, a, pv) {
      const T = S.teams[a.team], c = I().carrier(S) || a;
      T.orders = (T.orders || []).filter(o => o.turn >= S.turnIdx - 1);
      T.orders.push({ turn: S.turnIdx, id: a.id, prev: a.plan, ap: pv.ap, beh: act.beh });
      if (act.beh === 'request') { a.requestTurn = S.turnIdx; a.request = S.clock; I().log(S, 'order', `${a.ref.short} 举手要球`, { team: a.team, minor: true }); I().anim(S, { t: 'text', text: '要球!', x: a.x, y: a.y - 3, color: '#ffd23f' }); return { ok: true, noTime: true }; }
      if (act.beh === 'swap') {
        const b = S.P[act.with]; const ta = { x: b.x, y: b.y }, tb = { x: a.x, y: a.y };
        NX.Brain.setPlan(S, a, 'findSpace', ta, 10, `与 ${b.ref.short} 交叉换位`, { order: true, sprint: true });
        NX.Brain.setPlan(S, b, 'findSpace', tb, 10, `与 ${a.ref.short} 交叉换位`, { order: true, sprint: true });
      } else if (act.beh === 'goto') NX.Brain.setPlan(S, a, 'receive', { x: act.x, y: act.y }, 10, '执行玩家指定跑位', { order: true, sprint: true });
      else if (act.beh === 'decoy') { const t = NX.Brain.behTarget(S, a, 'findSpace', c); NX.Brain.setPlan(S, a, 'runInBehind', { x: t.x, y: t.y }, 8, '斜向跑动吸引防守', { order: true, sprint: true, decoy: true }); }
      else if (act.beh === 'aerial') NX.Brain.setPlan(S, a, 'boxAttack', NX.Brain.behTarget(S, a, 'boxAttack', c), 8, '准备争顶', { order: true });
      else NX.Brain.setPlan(S, a, act.beh, NX.Brain.behTarget(S, a, act.beh, c), 10, `玩家指令：${ORDER_CN[act.beh] || act.beh}`, { order: true, sprint: ['runInBehind', 'overlap', 'boxAttack'].includes(act.beh) });
      I().log(S, 'order', `指令：${a.ref.short} ${ORDER_CN[act.beh] || act.beh}`, { team: a.team, minor: true });
      return { ok: true, noTime: true };
    },
    time: () => 0,
  };
  ATTACK.unorder = {
    preview(S, act, a, out) { const T = S.teams[a.team]; const last = (T.orders || []).filter(o => o.turn === S.turnIdx).pop(); out.ap = 0; if (!last) { out.ok = false; out.warn.push('本回合没有可以撤销的指令'); } },
    run(S, act, a) { const T = S.teams[a.team]; const k = T.orders.map(o => o.turn === S.turnIdx).lastIndexOf(true); const o = T.orders.splice(k, 1)[0]; const m = S.P[o.id]; m.plan = o.prev; T.ap += o.ap; I().log(S, 'order', `撤销指令：${m.ref.short}`, { team: m.team, minor: true }); return { ok: true, noTime: true }; },
    time: () => 0,
  };
  // ---- 主动独家技能 ----
  ATTACK.askill = {
    preview(S, act, a, out) {
      const inf = askillInfo(S, a, act.skill); if (!inf) { out.ok = false; out.warn.push('该技能没有主动释放方式'); return; }
      out.ap = inf.ap; if (!inf.ok) { out.ok = false; out.warn.push(inf.why); return; }
      const i = I();
      if (act.skill === 'messi_god') { if (act.x == null) { out.ok = false; out.warn.push('请选择突破终点'); return; } if (Math.hypot(act.x - a.x, act.y - a.y) > 16) { out.ok = false; out.warn.push('终点超出 16 米'); return; } const segs = routeDefs(S, a, act.x, act.y); out.p = segs.reduce((p, d) => p * segP(S, a, d, 16), 1); out.risk.push(`路线上需要连续突破 ${segs.length} 名防守者：${segs.map(d => d.ref.short).join(' → ') || '无'}`); }
      if (act.skill === 'dinho_samba') { const d = S.P[act.target]; if (!d || d.team === a.team) { out.ok = false; out.warn.push('请选择要突破的防守球员'); return; } if (Math.hypot(d.x - a.x, d.y - a.y) > 7) { out.ok = false; out.warn.push('目标距离超过 7 米'); return; } out.p = segP(S, a, d, 20); out.risk.push(`失败时 ${d.ref.short} 有机会断球`); }
      if (act.skill === 'cr_box') { const c = withShotMods(S, a, { sk: 18, acc: 0.6 }, () => i.calcShot(S, a, false, null)); out.p = c.p; out.xg = c.xg; out.risk.push(`方向：${act.side === -1 ? '左' : '右'}${act.high ? '上' : '下'}角`); }
      if (act.skill === 'pirlo_long') { const rec = S.P[act.to]; if (!rec || rec.team !== a.team) { out.ok = false; out.warn.push('请选择接球队友'); return; } if (Math.hypot(rec.x - a.x, rec.y - a.y) > 68) { out.ok = false; out.warn.push('超过 68 米'); return; } const b = [{ stat: 'longPass', value: 16, until: S.turnIdx }, { stat: 'oppIntercept', value: 25, until: S.turnIdx }]; b.forEach(x => a.buffs.push(x)); const lp = i.leadPoint(S, a, rec); const c = i.calcPass(S, a, lp.x, lp.y, 'long', rec, null); b.forEach(() => a.buffs.pop()); out.p = c.p; out.line = [a.x, a.y, lp.x, lp.y]; if (c.offside) out.warn.push('接球人越位'); }
      if (act.skill === 'xavi_net') { const ids = act.chain || []; if (ids.length < 2) { out.ok = false; out.warn.push('请依次选择 2–3 名接球人'); return; } let p = 1, from = a; for (const id of ids) { const rec = S.P[id]; if (!rec || rec.team !== a.team) { out.ok = false; out.warn.push('接球人无效'); return; } a.buffs.push({ stat: 'pass', value: 12, until: S.turnIdx }); const c = i.calcPass(S, from, rec.x, rec.y, i.passKind(S, from, rec.x, rec.y), rec, null); a.buffs.pop(); p *= c.p; from = rec; } out.p = p; out.risk.push(`连续传递 ${ids.length} 脚，任意一脚失败都会丢失球权`); }
      out.sta = inf.sta;
    },
    run(S, act, a) {
      const i = I(), r = S.rng;
      useAskill(S, a, act.skill);
      const name = NX.Skills.get(act.skill).name;
      i.log(S, 'skill', `★ ${a.ref.short} 发动「${name}」`, { team: a.team });
      if (act.skill === 'messi_god') {
        const segs = routeDefs(S, a, act.x, act.y);
        for (const d of segs) {
          if (!r.chance(segP(S, a, d, 16))) { i.log(S, 'dribble', `${d.ref.short} 卡住了 ${a.ref.short} 的突破路线`, { team: d.team }); i.setPos(S, a, d.x - dirOf(a.team) * 1, d.y, 0, 0.6); return i.tackleOutcome(S, d, a); }
          d.beaten = S.turnIdx + 1; i.log(S, 'dribble', `${a.ref.short} 过掉 ${d.ref.short}`, { team: a.team });
        }
        i.setPos(S, a, act.x, act.y, 0, 1.2); i.giveBall(S, a); return { ok: true, success: true };
      }
      if (act.skill === 'dinho_samba') {
        const d = S.P[act.target];
        if (!r.chance(segP(S, a, d, 20))) { i.log(S, 'dribble', `${d.ref.short} 没有被假动作骗到`, { team: d.team }); return i.tackleOutcome(S, d, a); }
        d.beaten = S.turnIdx + 2; d.offBalance = S.turnIdx;
        const dir = dirOf(a.team); i.setPos(S, d, d.x - dir * 1.5, d.y + (d.y > a.y ? 2 : -2), 0, 0.5);
        i.setPos(S, a, clamp(d.x + dir * 4, 1, L - 1), clamp(d.y + (a.y - d.y) * 0.3, 1, W - 1), 0.2, 0.9); i.giveBall(S, a);
        i.log(S, 'dribble', `★ 桑巴幻术！${d.ref.short} 被晃倒在地`, { team: a.team }); return { ok: true, success: true };
      }
      if (act.skill === 'cr_box') {
        a.buffs.push({ stat: 'shot', value: 18, until: S.turnIdx });
        S._shotOpts = { side: act.side === -1 ? -1 : 1, high: !!act.high, acc: 0.6, style: '禁区主宰' };
        const res = i.doShot(S, a, false); S._shotOpts = null; return res;
      }
      if (act.skill === 'pirlo_long') { a.buffs.push({ stat: 'longPass', value: 16, until: S.turnIdx }, { stat: 'oppIntercept', value: 25, until: S.turnIdx }); return i.doPass(S, a, S.P[act.to], false); }
      if (act.skill === 'xavi_net') {
        let res = { ok: true };
        for (const id of act.chain) {
          const cur = i.carrier(S); if (!cur || cur.team !== a.team) break;
          cur.buffs.push({ stat: 'pass', value: 12, until: S.turnIdx });
          res = i.doPass(S, cur, S.P[id], false);
          if (!res.success && S.poss !== a.team) break;
        }
        return res;
      }
      return { ok: true };
    },
    time: (S, act) => (act.skill === 'xavi_net' ? 3.5 : act.skill === 'messi_god' ? 3 : 1.6),
  };
  function routeDefs(S, a, x, y) {
    const P0 = { x: a.x, y: a.y }, P1 = { x, y };
    return opps(S, a).filter(o => o.ref.pos !== 'GK').map(o => ({ o, s: NX.U.segDist(o, P0, P1) })).filter(z => z.s.d < 3 && z.s.t > 0.05).sort((p, q) => p.s.t - q.s.t).map(z => z.o).slice(0, 4);
  }
  function segP(S, a, d, bonus) { const df = defSkill(S, d) - (d.beaten && d.beaten > S.turnIdx ? 12 : 0); return clamp(sigmoid((I().dribbleSkill(S, a) + bonus - df) / 9 + 0.2), 0.08, 0.93); }

  // ======================= 防守动作 =======================
  const DEFENSE = {};
  const carrierOf = S => I().carrier(S);
  function tackleP(S, m, c, bonus) { return clamp(sigmoid((I().tackleSkill(S, m) + bonus - (A(c, 'dri') * 0.4 + A(c, 'ctl') * 0.3 + A(c, 'str') * 0.3 + I().mod(S, c, 'evade'))) / 9 - 1.1), 0.05, 0.85); }
  const backToAttack = (S, r) => { S.phase = 'attack'; I().startAttack(S); return r; };
  DEFENSE.standTackle = {
    preview(S, a, m, out) {
      const c = carrierOf(S);
      out.ap = 1; out.sta = 3;
      if (!c || m.ref.pos === 'GK' || m.beaten > S.turnIdx || Math.hypot(c.x - m.x, c.y - m.y) > 3.2) {
        out.ok = false; out.warn.push('站立抢断需要未失位的外场球员贴近持球人（3.2 米）'); return;
      }
      const gap = Math.hypot(c.x - m.x, c.y - m.y);
      const behind = isBehind(m, c);
      out.p = tackleP(S, m, c, 13 - gap * 2 - (behind ? 8 : 0));
      out.foulP = (behind ? 0.25 : 0.08) * (1 - out.p);
      out.risk.push(`犯规风险约 ${Math.round(out.foulP * 100)}% · ${behind ? '身后伸脚风险较高' : '从正面或侧面争球'}`);
    },
    run(S, a, m, pv) {
      const c = carrierOf(S), i = I();
      i.drain(S, m, pv.sta);
      if (S.rng.chance(pv.p)) {
        const dx = m.x - c.x, dy = m.y - c.y, gap = Math.hypot(dx, dy) || 1;
        i.setPos(S, m, c.x + dx / gap, c.y + dy / gap, 0, 0.35);
        m.st.tackles++; m.st.rating += 0.15; c.st.losses++;
        S.teams[m.team].stats.tackles++;
        i.log(S, 'tackle', `${m.ref.short} 站立抢断夺回球权`, { team: m.team });
        i.turnover(S, m);
        S.turnIdx++;
        return backToAttack(S, { won: true });
      }
      m.beaten = S.turnIdx + 1;
      if (S.rng.chance(pv.foulP / (1 - pv.p))) {
        const r = i.foul(S, m, c, { kind: 'tackle', severity: 0.28 });
        if (r.foul || r.lost) return backToAttack(S, { foul: !!r.foul, won: !!r.lost });
      }
      i.log(S, 'press', `${m.ref.short} 没能碰到球，${c.ref.short} 继续持球`, { team: m.team });
      return { ok: true, dt: 0.6 };
    },
  };
  DEFENSE.hpress = {
    preview(S, a, m, out) { const c = carrierOf(S); out.ap = 2; const pr = 7 + I().mod(S, m, 'press'); if (!c || Math.hypot(c.x - m.x, c.y - m.y) > pr) { out.ok = false; out.warn.push(`距离持球人过远（高强度逼抢范围 ${pr.toFixed(1)} 米）`); return; } out.p = tackleP(S, m, c, 5); out.sta = 6; out.risk.push(`犯规风险约 ${Math.round(28 * (1 - out.p))}% · 失败后该球员本回合被甩开`); },
    run(S, a, m, pv) { return pressLike(S, m, carrierOf(S), pv.p, 6, 0.28, 'press', '高强度逼抢'); },
  };
  DEFENSE.double = {
    preview(S, a, m, out) {
      const c = carrierOf(S); out.ap = 3;
      if (!c || Math.hypot(c.x - m.x, c.y - m.y) > 9) { out.ok = false; out.warn.push('距离持球人超过 9 米'); return; }
      const mate = MG.onPitch(S, m.team).filter(o => o !== m && o.ref.pos !== 'GK' && Math.hypot(o.x - c.x, o.y - c.y) < 10).sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y))[0];
      if (!mate) { out.ok = false; out.warn.push('附近没有可以协助夹击的队友'); return; }
      const p1 = tackleP(S, m, c, 4), p2 = tackleP(S, mate, c, 0);
      out.p = 1 - (1 - p1) * (1 - p2 * 0.6); out.mate = mate.id; out.sta = 5;
      out.risk.push(`与 ${mate.ref.short} 夹击；失败会在身后留下空当`);
    },
    run(S, a, m, pv) {
      const c = carrierOf(S), mate = S.P[pv.mate], i = I();
      i.setPos(S, mate, c.x + (mate.x - c.x) * 0.3, c.y + (mate.y - c.y) * 0.3, 0, 0.7); i.drain(S, mate, 4);
      i.log(S, 'press', `${m.ref.short} 与 ${mate.ref.short} 包夹 ${c.ref.short}`, { team: m.team });
      const r = pressLike(S, m, c, pv.p, 5, 0.2, 'press', '双人夹击');
      if (!r.won && !r.foul) mate.beaten = S.turnIdx + 1;
      return r;
    },
  };
  DEFENSE.slide = {
    preview(S, a, m, out) { const c = carrierOf(S); out.ap = 2; if (!c || Math.hypot(c.x - m.x, c.y - m.y) > 6.5) { out.ok = false; out.warn.push('滑铲需在 6.5 米内'); return; } const behind = isBehind(m, c); out.p = tackleP(S, m, c, 8 - (behind ? 10 : 0)); out.sta = 5; out.risk.push(`犯规风险约 ${Math.round((behind ? 55 : 30))}%${behind ? '（从身后滑铲，危险程度高）' : ''} · 失败会倒地 2 回合`); if (MG.inBox(c.team, c.x, c.y)) out.risk.push('⚠ 禁区内滑铲：犯规将判罚点球'); },
    run(S, a, m, pv) {
      const c = carrierOf(S), i = I(), r = S.rng, behind = isBehind(m, c);
      i.setPos(S, m, c.x, c.y, 0, 0.6); i.drain(S, m, 5);
      i.anim(S, { t: 'text', text: '滑铲', x: m.x, y: m.y - 3, color: '#ff9f43' });
      if (r.chance(pv.p)) {
        if (r.chance(0.3)) { i.log(S, 'tackle', `${m.ref.short} 滑铲将球捅出`, { team: m.team }); return backToAttack(S, Object.assign(i.looseBall(S, c.x + r.float(-6, 6), c.y + r.float(-8, 8), m), { won: true })); }
        S.teams[m.team].stats.tackles++; m.st.tackles++; m.st.rating += 0.2; i.log(S, 'tackle', `${m.ref.short} 一记干净的滑铲断下皮球`, { team: m.team }); i.turnover(S, m); return backToAttack(S, { won: true });
      }
      m.beaten = S.turnIdx + 2; m.offBalance = S.turnIdx;
      if (r.chance(behind ? 0.55 : 0.3)) { const fr = i.foul(S, m, c, { kind: 'slide', severity: (behind ? 0.6 : 0.35) + r.next() * 0.35 }); if (fr.foul) return backToAttack(S, { foul: true }); if (fr.lost) return backToAttack(S, { won: true }); }
      i.log(S, 'press', `${m.ref.short} 滑铲扑空，倒在地上`, { team: m.team });
      return { ok: true };
    },
  };
  DEFENSE.shove = {
    preview(S, a, m, out) { const c = carrierOf(S); out.ap = 1; if (!c || Math.hypot(c.x - m.x, c.y - m.y) > 2.8) { out.ok = false; out.warn.push('身体对抗需贴身（2.8 米内）'); return; } out.p = clamp(sigmoid((A(m, 'str') * 0.6 + A(m, 'bal') * 0.4 - A(c, 'str') * 0.5 - A(c, 'bal') * 0.5) / 8), 0.1, 0.85); out.sta = 3; out.risk.push('合法的肩部对抗不会被判犯规；失败可能被判推人'); },
    run(S, a, m, pv) {
      const c = carrierOf(S), i = I(), r = S.rng;
      i.setPos(S, m, c.x + (m.x - c.x) * 0.3, c.y + (m.y - c.y) * 0.3, 0, 0.4); i.drain(S, m, 3);
      if (r.chance(pv.p)) { i.log(S, 'tackle', `${m.ref.short} 用身体把 ${c.ref.short} 挤开`, { team: m.team }); const res = i.looseBall(S, c.x + r.float(-2, 2), c.y + r.float(-2, 2), c); if (S.poss === m.team) return backToAttack(S, { won: true }); return res; }
      if (r.chance(0.22)) { const fr = i.foul(S, m, c, { kind: 'push', severity: 0.25 + r.next() * 0.2 }); if (fr.foul) return backToAttack(S, { foul: true }); if (fr.lost) return backToAttack(S, { won: true }); }
      i.log(S, 'press', `${c.ref.short} 顶住了 ${m.ref.short} 的冲撞`, { team: c.team }); return { ok: true };
    },
  };
  DEFENSE.tfoul = {
    preview(S, a, m, out) {
      const c = carrierOf(S); out.ap = 1;
      if (!c || Math.hypot(c.x - m.x, c.y - m.y) > 3.5) { out.ok = false; out.warn.push('战术犯规需在 3.5 米内'); return; }
      const toGoal = MG.goalDist(c.team, c.x, c.y), cover = MG.onPitch(S, m.team).filter(o => o !== m && o.ref.pos !== 'GK' && MG.prog(c.team, o.x) > MG.prog(c.team, c.x)).length;
      out.p = clamp(sigmoid((I().tackleSkill(S, m) - A(c, 'agi') * 0.6 - A(c, 'dri') * 0.4) / 12 + 2.0), 0.65, 0.96); // 故意拉人/放倒：比正常抢断容易得多
      const dogso = toGoal < 32 && cover === 0;
      out.risk.push(dogso ? '⚠ 破坏明显进球机会：很可能被直接红牌罚下' : `大概率黄牌${m.yellow ? '（已有黄牌，将两黄变一红！）' : ''}`);
      if (MG.inBox(c.team, c.x, c.y)) out.risk.push('⚠ 禁区内：判罚点球');
      out.risk.push(`裁判（严格 ${S.ref ? S.ref.strict : '—'} / 观察 ${S.ref ? S.ref.obs : '—'}）也可能没看到或给出有利原则`);
    },
    run(S, a, m, pv) {
      const c = carrierOf(S), i = I(), r = S.rng;
      i.setPos(S, m, c.x + (m.x - c.x) * 0.2, c.y + (m.y - c.y) * 0.2, 0, 0.4);
      if (!r.chance(pv.p)) { m.beaten = S.turnIdx + 1; i.log(S, 'press', `${c.ref.short} 甩开了 ${m.ref.short} 的拉扯`, { team: c.team }); return { ok: true }; }
      const fr = i.foul(S, m, c, { kind: 'tactical', deliberate: true, severity: 0.45 });
      if (fr.foul) return backToAttack(S, { foul: true }); if (fr.lost) return backToAttack(S, { won: true }); return { ok: true };
    },
  };
  DEFENSE.pull = {
    preview(S, a, m, out) { const c = carrierOf(S); out.ap = 1; if (!c || Math.hypot(c.x - m.x, c.y - m.y) > 2.5) { out.ok = false; out.warn.push('拉拽需贴身（2.5 米内）'); return; } out.p = 0.75; out.risk.push(`隐蔽犯规：裁判观察 ${S.ref ? S.ref.obs : '—'}，没看到时对手下一次动作 -12；看到则判犯规`); },
    run(S, a, m) {
      const c = carrierOf(S), i = I();
      const fr = i.foul(S, m, c, { kind: 'pull', severity: 0.2 });
      if (fr.foul) return backToAttack(S, { foul: true });
      if (fr.missed) { /* 裁判没看到：拉拽得逞 */ return backToAttack(S, { won: true }); }
      c.buffs.push({ stat: 'dribble', value: -12, until: S.turnIdx + 1 }); return { ok: true };
    },
  };
  // 断球：站到持球人 → 指定接球人的传球线路上，并预判这脚传球。
  // 预览会给出“对手传给他的成功率：原来 → 封堵后”，让效果看得见；AI 往往会因此放弃这条线路，被迫选择更差的选项。
  function passP(S, c, t) { const lp = I().leadPoint ? I().leadPoint(S, c, t) : { x: t.x, y: t.y }; return I().calcPass(S, c, lp.x, lp.y, 'pass', t).p; }
  DEFENSE.blockLane = {
    preview(S, a, m, out) {
      const t = S.P[a.target], c = carrierOf(S); out.ap = 1;
      if (!t || !c || t.team !== c.team || t === c) { out.ok = false; out.warn.push('请点击对方的潜在接球人（断球目标）'); return; }
      const pt = laneSpot(c, t); if (Math.hypot(pt.x - m.x, pt.y - m.y) > I().moveRange(S, m) + 3) { out.ok = false; out.warn.push('封堵点超出移动范围'); return; }
      out.line = [c.x, c.y, t.x, t.y];
      const before = passP(S, c, t); const ox = m.x, oy = m.y, olb = m.laneBlock;
      m.x = pt.x; m.y = pt.y; m.laneBlock = { target: t.id, until: S.turnIdx + 1 };
      const after = passP(S, c, t); m.x = ox; m.y = oy; m.laneBlock = olb;
      out.p = clamp(1 - after, 0.05, 0.95);
      out.risk.push(`对手传给 ${t.ref.short} 的成功率：${Math.round(before * 100)}% → ${Math.round(after * 100)}%`);
      out.risk.push('对手仍可能改传别人；离开原位置后身后会留出空当');
    },
    run(S, a, m) {
      const c = carrierOf(S), t = S.P[a.target], pt = laneSpot(c, t);
      I().setPos(S, m, pt.x, pt.y); NX.Brain.setPlan(S, m, 'blockLane', pt, 8, `断球：封堵 ${c.ref.short} → ${t.ref.short}`, { order: true });
      m.laneBlock = { target: t.id, until: S.turnIdx + 1 };
      m.buffs.push({ stat: 'intercept', value: 10, until: S.turnIdx + 1 });
      I().log(S, 'react', `${m.ref.short} 卡住 ${c.ref.short} 传给 ${t.ref.short} 的线路，准备断球`, { team: m.team });
      return { ok: true };
    },
  };
  DEFENSE.blockShot = {
    preview(S, a, m, out) { const c = carrierOf(S); out.ap = 1; if (!c) { out.ok = false; return; } const pt = shotSpot(S, c); if (Math.hypot(pt.x - m.x, pt.y - m.y) > I().moveRange(S, m) + 3) { out.ok = false; out.warn.push('封堵点超出移动范围'); } out.risk.push('站到射门线路上，提高封堵概率'); },
    run(S, a, m) { const c = carrierOf(S), pt = shotSpot(S, c); I().setPos(S, m, pt.x, pt.y); NX.Brain.setPlan(S, m, 'cover', pt, 6, `封堵 ${c.ref.short} 的射门线路`, { order: true }); m.buffs.push({ stat: 'block', value: 10, until: S.turnIdx + 1 }); return { ok: true }; },
  };
  DEFENSE.recover = {
    preview(S, a, m, out) { out.ap = 1; out.sta = 4; out.risk.push('冲刺回追到球门一侧（距离为普通移动的 1.6 倍，体力消耗大）'); },
    run(S, a, m) { const c = carrierOf(S) || m; const own = MG.goalX(c.team); const tx = c.x + (own - c.x) * 0.35, ty = c.y + (W / 2 - c.y) * 0.3; const r = I().moveRange(S, m) * 1.6, d = Math.hypot(tx - m.x, ty - m.y), k = d > r ? r / d : 1; I().setPos(S, m, m.x + (tx - m.x) * k, m.y + (ty - m.y) * k); I().drain(S, m, 4); NX.Brain.setPlan(S, m, 'recover', { x: tx, y: ty }, 6, '玩家指令：回追', { order: true }); return { ok: true }; },
  };
  DEFENSE.cover = {
    preview(S, a, m, out) { out.ap = 1; out.risk.push('补到最危险的空当（防线身后/肋部）'); },
    run(S, a, m) {
      const c = carrierOf(S); const sp = NX.Space.build(S, c.team);
      const best = NX.Space.bestSpace(S, c.team, (m.x + c.x) / 2, (m.y + c.y) / 2, 16, cell => cell.value * cell.control * 3 - Math.hypot(cell.x - m.x, cell.y - m.y) / 40);
      const tgt = best ? { x: best.x, y: best.y } : { x: m.x, y: m.y }; void sp;
      const r = I().moveRange(S, m), d = Math.hypot(tgt.x - m.x, tgt.y - m.y), k = d > r ? r / d : 1;
      I().setPos(S, m, m.x + (tgt.x - m.x) * k, m.y + (tgt.y - m.y) * k); NX.Brain.setPlan(S, m, 'cover', tgt, 6, '玩家指令：补位危险空当', { order: true }); return { ok: true };
    },
  };
  // ---- 门将 ----
  const isGK = m => m.ref.pos === 'GK';
  DEFENSE.gkpos = {
    preview(S, a, m, out) { out.ap = 1; if (!isGK(m)) { out.ok = false; out.warn.push('仅门将可用'); return; } const own = MG.goalX(1 - m.team); if (Math.abs(a.x - (m.team === 0 ? 0 : L)) > 16 || Math.abs(a.y - W / 2) > 20) { out.ok = false; out.warn.push('站位需在禁区内'); } void own; out.risk.push('门将将保持该站位 6 秒（之后回到自动站位）'); },
    run(S, a, m) { I().setPos(S, m, a.x, a.y); m.gkHold = { x: a.x, y: a.y, until: S.clock + 6 }; NX.Keeper.setState(S, m, 'adjust', 2, '玩家指定站位'); return { ok: true }; },
  };
  DEFENSE.gknear = {
    preview(S, a, m, out) { out.ap = 1; if (!isGK(m)) { out.ok = false; out.warn.push('仅门将可用'); } out.risk.push('靠近近门柱封堵近角（远角会暴露更多）'); },
    run(S, a, m) { const c = carrierOf(S); const own = m.team === 0 ? 0 : L; const near = c && c.y < W / 2 ? -1 : 1; const x = own + (m.team === 0 ? 1.2 : -1.2), y = W / 2 + near * 2.4; I().setPos(S, m, x, y); m.gkHold = { x, y, until: S.clock + 6 }; NX.Keeper.setState(S, m, 'set', 2, '封堵近角'); return { ok: true }; },
  };
  DEFENSE.gkline = { preview(S, a, m, out) { out.ap = 1; if (!isGK(m)) { out.ok = false; out.warn.push('仅门将可用'); } }, run(S, a, m) { const own = m.team === 0 ? 0 : L; const x = own + (m.team === 0 ? 0.8 : -0.8); I().setPos(S, m, x, W / 2); m.gkHold = { x, y: W / 2, until: S.clock + 6 }; NX.Keeper.setState(S, m, 'recover', 2, '回撤门线'); return { ok: true }; } };
  DEFENSE.gkrush = {
    preview(S, a, m, out) { out.ap = 1; if (!isGK(m)) { out.ok = false; out.warn.push('仅门将可用'); return; } const own = m.team === 0 ? 0 : L; const lim = 17 + (NX.Skills.mod(S, m, 'sweep') > 0 ? 9 : 0); if (Math.abs(a.x - own) > lim) { out.ok = false; out.warn.push(`出击点超出范围（距球门 ${lim} 米内）`); } const c = carrierOf(S); if (c) { const sd = NX.Keeper.sweepDecision(S, m, { x: a.x, y: a.y }, NX.Space.tReach(c, a.x, a.y)); out.p = clamp(sigmoid(sd.margin * 3), 0.05, 0.95); out.risk.push(sd.margin > 0 ? '能先于对手到达该点' : '⚠ 对手可能先到，门将出击失败会暴露空门'); } },
    run(S, a, m, pv) {
      const c = carrierOf(S), i = I(); i.setPos(S, m, a.x, a.y, 0, 0.9); NX.Keeper.setState(S, m, 'rush', 1, '玩家指令：出击');
      if (c && Math.hypot(c.x - a.x, c.y - a.y) < 3 && S.rng.chance(pv.p || 0.3)) { i.log(S, 'save', `门将 ${m.ref.short} 果断出击，抢在 ${c.ref.short} 之前拿到球`, { team: m.team }); i.turnover(S, m); return backToAttack(S, { won: true }); }
      m.gkHold = { x: a.x, y: a.y, until: S.clock + 4 }; return { ok: true };
    },
  };
  DEFENSE.gkcmd = {
    preview(S, a, m, out) { out.ap = 1; if (!isGK(m)) { out.ok = false; out.warn.push('仅门将可用'); } out.risk.push(a.dir > 0 ? '指挥防线前压 6 米（制造越位，但身后空间变大）' : '指挥防线后撤 6 米（保护身后，但中场空间变大）'); },
    run(S, a, m) { S.teams[m.team].lineShift = { v: a.dir > 0 ? 6 : -6, until: S.clock + 25 }; S.teams[m.team]._lh = null; I().log(S, 'order', `门将 ${m.ref.short} 指挥防线${a.dir > 0 ? '前压' : '后撤'}`, { team: m.team }); return { ok: true }; },
  };
  DEFENSE.askill = {
    preview(S, a, m, out) {
      const inf = askillInfo(S, m, a.skill); if (!inf) { out.ok = false; out.warn.push('该技能没有防守主动释放方式'); return; }
      out.ap = inf.ap; if (!inf.ok) { out.ok = false; out.warn.push(inf.why); return; }
      if (a.skill === 'neuer_sweep') { if (a.x == null) { out.ok = false; out.warn.push('请选择出击点'); return; } const own = m.team === 0 ? 0 : L; if (Math.abs(a.x - own) > 26) { out.ok = false; out.warn.push('出击点超出 26 米'); return; } const c = carrierOf(S); if (c) { const sd = NX.Keeper.sweepDecision(S, m, { x: a.x, y: a.y }, NX.Space.tReach(c, a.x, a.y) + 0.3); out.p = clamp(sigmoid(sd.margin * 3 + 0.8), 0.1, 0.95); } }
    },
    run(S, a, m, pv) {
      const i = I(); useAskill(S, m, a.skill);
      i.log(S, 'skill', `★ ${m.ref.short} 发动「${NX.Skills.get(a.skill).name}」`, { team: m.team });
      if (a.skill === 'maldini_line') {
        m.buffs.push({ stat: 'tackle', value: 14, until: S.turnIdx + 1 }, { stat: 'intercept', value: 14, until: S.turnIdx + 1 });
        for (const o of MG.onPitch(S, m.team)) if (o !== m && Math.hypot(o.x - m.x, o.y - m.y) < 15) o.buffs.push({ stat: 'tackle', value: 7, until: S.turnIdx + 1 }, { stat: 'intercept', value: 7, until: S.turnIdx + 1 });
        S.teams[m.team].react += 1; S.teams[m.team].lineShift = { v: 3, until: S.clock + 20 };
        return { ok: true };
      }
      if (a.skill === 'neuer_sweep') {
        const c = carrierOf(S); i.setPos(S, m, a.x, a.y, 0, 0.8); NX.Keeper.setState(S, m, 'rush', 1, '禁区之外：主动出击');
        if (c && Math.hypot(c.x - a.x, c.y - a.y) < 4 && S.rng.chance(pv.p || 0.4)) { i.log(S, 'save', `★ ${m.ref.short} 冲出禁区抢先解围！`, { team: m.team }); i.turnover(S, m); return backToAttack(S, { won: true }); }
        m.gkHold = { x: a.x, y: a.y, until: S.clock + 5 }; return { ok: true };
      }
      return { ok: true };
    },
  };
  function pressLike(S, m, c, p, sta, foulK, kind, label) {
    const i = I(), r = S.rng; i.drain(S, m, sta);
    i.setPos(S, m, c.x + (m.x - c.x) * 0.2, c.y + (m.y - c.y) * 0.2, 0, 0.5);
    if (r.chance(p)) { const res = i.tackleOutcome(S, m, c); if (res.lost) return backToAttack(S, { won: true }); if (res.foul) return backToAttack(S, { foul: true }); return res; }
    m.beaten = S.turnIdx + 1; i.log(S, 'press', `${m.ref.short} ${label}落空`, { team: m.team });
    if (r.chance(foulK)) { const fr = i.foul(S, m, c, { kind, severity: 0.3 + r.next() * 0.4 }); if (fr.foul) return backToAttack(S, { foul: true }); if (fr.lost) return backToAttack(S, { won: true }); }
    return { ok: true };
  }
  const isBehind = (m, c) => (MG.prog(c.team, m.x) < MG.prog(c.team, c.x) - 0.5);
  const laneSpot = (c, t) => ({ x: c.x + (t.x - c.x) * 0.45, y: c.y + (t.y - c.y) * 0.45 });
  function shotSpot(S, c) { const gx = MG.goalX(c.team); const dx = gx - c.x, dy = W / 2 - c.y, d = Math.hypot(dx, dy) || 1; const k = Math.min(5, d * 0.35); return { x: c.x + dx / d * k, y: c.y + dy / d * k }; }

  // ======================= 开球：放行全队跑位 =======================
  const KO_CN = { short: '短传组织', back: '回传控球', wing: '边路快速推进', triangle: '中场三角传递', rush: '快速前插', long: '长传发动进攻' };
  function kickoffRelease(S) {
    const k = S.kickoff; if (!k) return 0;
    S.kickoff = null;
    const T = S.teams[k.team], plan = (T.tactics && T.tactics.kickoff) || (T.strat && T.strat.mode === 'longBall' ? 'long' : T.strat && T.strat.mode === 'counter' ? 'rush' : 'short');
    const c = I().carrier(S) || I().nearestOf(S, k.team, L / 2, W / 2);
    for (const m of MG.onPitch(S, k.team)) {
      if (m.ref.pos === 'GK' || S.ball.owner === m.id) continue;
      const role = m.slotRole || m.ref.pos;
      let beh = 'support';
      if (['ST', 'CF'].includes(role)) beh = plan === 'back' ? 'dropDeep' : 'runInBehind';
      else if (['LW', 'RW', 'LM', 'RM'].includes(role)) beh = plan === 'rush' || plan === 'long' ? 'runInBehind' : 'width';
      else if (['LB', 'RB'].includes(role)) beh = plan === 'wing' ? 'overlap' : 'width';
      else if (role === 'CDM') beh = 'support';
      else if (NX.M.FAMILY[m.ref.pos] === 'D') beh = 'hold';
      NX.Brain.setPlan(S, m, beh, NX.Brain.behTarget(S, m, beh, c), 6, `开球战术「${KO_CN[plan]}」：${NX.Brain.BEH_CN[beh]}`);
    }
    I().log(S, 'order', `${T.short} 开球战术：${KO_CN[plan]}`, { team: k.team, minor: true });
    return 2.5; // 哨响后所有球员同时启动的额外时间
  }

  // ======================= AI 使用新动作（与玩家同一接口、同一判定） =======================
  function aiAttackExtras(S, c, level) {
    const out = [];
    const T = S.teams[c.team];
    // 花式：面前有防守者且熟练度足够时，评估成功率
    const d = nearestDefAhead(S, c, 4);
    if (d && level >= 1) {
      const stars = smStars(c.ref);
      for (const id of Object.keys(MOVES)) {
        const mv = MOVES[id]; if (mv.stars > stars || mv.ap > T.ap) continue;
        const pv = NX.Match.preview(S, { type: 'trick', from: c.id, move: id, target: d.id }); if (!pv.ok) continue;
        out.push({ a: { type: 'trick', from: c.id, move: id, target: d.id }, p: pv.p, kind: mv.eff, label: mv.name, ap: mv.ap });
      }
    }
    // 主动独家技能
    for (const sid of c.skills) {
      const inf = askillInfo(S, c, sid); if (!inf || !inf.ok) continue;
      if (sid === 'messi_god') { const gx = goalX(c.team), dir = dirOf(c.team); const x = clamp(c.x + dir * 14, 1, L - 1), y = clamp(c.y + (W / 2 - c.y) * 0.35, 2, W - 2); const pv = NX.Match.preview(S, { type: 'askill', from: c.id, skill: sid, x, y }); if (pv.ok && pv.p > 0.35) out.push({ a: { type: 'askill', from: c.id, skill: sid, x, y }, p: pv.p, kind: 'askill', label: '上帝视角', ap: 2, dest: { x, y } }); void gx; }
      if (sid === 'dinho_samba' && d) { const pv = NX.Match.preview(S, { type: 'askill', from: c.id, skill: sid, target: d.id }); if (pv.ok) out.push({ a: { type: 'askill', from: c.id, skill: sid, target: d.id }, p: pv.p, kind: 'askill', label: '桑巴幻术', ap: 1, dest: { x: d.x + dirOf(c.team) * 4, y: d.y } }); }
      if (sid === 'cr_box' && MG.goalDist(c.team, c.x, c.y) < 25) { const g = I().gkOf(S, 1 - c.team); const side = g && g.y > W / 2 ? -1 : 1; const pv = NX.Match.preview(S, { type: 'askill', from: c.id, skill: sid, side, high: true }); if (pv.ok) out.push({ a: { type: 'askill', from: c.id, skill: sid, side, high: true }, p: pv.p, kind: 'askillShot', label: '禁区主宰', ap: 2 }); }
    }
    return out;
  }
  function aiDefenseExtras(S, team, level) {
    const c = carrierOf(S); if (!c) return null;
    const D = S.teams[team];
    const danger = MG.prog(c.team, c.x) > 62;
    const near = MG.onPitch(S, team).filter(m => m.ref.pos !== 'GK').sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y));
    const m = near[0]; if (!m) return null;
    // 防守独家技能
    for (const o of MG.onPitch(S, team)) for (const sid of o.skills) { if (sid === 'maldini_line') { const inf = askillInfo(S, o, sid); if (inf && inf.ok && danger) return { type: 'askill', id: o.id, skill: sid }; } }
    // 战术犯规：对方快速反击且身后无人，按难度/比分/牌况权衡
    const cover = MG.onPitch(S, team).filter(o => o !== m && o.ref.pos !== 'GK' && MG.prog(c.team, o.x) > MG.prog(c.team, c.x)).length;
    const counter = c.team !== team && (S.teams[team].pstate === 'oppCounter' || S.teams[team].pstate === 'lost');
    if (level >= 2 && counter && cover <= 1 && !m.yellow && MG.prog(c.team, c.x) > 45 && MG.prog(c.team, c.x) < 70 && Math.hypot(m.x - c.x, m.y - c.y) < 3.5 && D.dp >= 1 && S.rng.chance(0.15 + level * 0.03)) return { type: 'tfoul', id: m.id };
    // 滑铲：最后一道防线且对手已经越过
    if (Math.hypot(m.x - c.x, m.y - c.y) < 6 && danger && cover === 0 && !MG.inBox(c.team, c.x, c.y) && D.dp >= 2 && S.rng.chance(0.25)) return { type: 'slide', id: m.id };
    return null;
  }

  NX.Control = { ATTACK, DEFENSE, MOVES, SHOTS, PASS_STYLE, ORDER_CN, ASKILL, KO_CN, smStars, askillInfo, skillLevel, kickoffRelease, aiAttackExtras, aiDefenseExtras, trickP };
})(globalThis.NX = globalThis.NX || {});

