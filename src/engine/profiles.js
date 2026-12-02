// 球员行为画像：位置职责 + 六维/子属性 + 性格 + 技能 + 真实球员风格 → 独立的行为与决策权重
// 不同球员不会使用完全相同的决策权重
(function (NX) {
  'use strict';
  const clamp = NX.U.clamp;
  const BASE = {
    // 进攻无球行为权重                        决策权重                                                         防守
    GK: { support: .2, findSpace: 0, width: 0, runInBehind: 0, overlap: 0, cutInside: 0, dropDeep: 0, boxAttack: 0, edgeBox: 0, restDef: 1, safety: 1.4, progress: .6, chance: .3, through: .2, switchPlay: .5, cross: 0, dribble: 0, shoot: 0, longShot: 0, pressEager: 0, coverSense: 1, laneRead: .6, lunge: 0, markTight: 0 },
    CB: { support: .5, findSpace: .2, width: .1, runInBehind: 0, overlap: 0, cutInside: 0, dropDeep: .1, boxAttack: .15, edgeBox: 0, restDef: 1.4, safety: 1.35, progress: .7, chance: .3, through: .4, switchPlay: .6, cross: .1, dribble: .3, shoot: .3, longShot: .1, pressEager: .55, coverSense: 1.2, laneRead: 1, lunge: .5, markTight: 1.1 },
    LB: { support: .8, findSpace: .5, width: 1.2, runInBehind: .3, overlap: 1, cutInside: .1, dropDeep: .1, boxAttack: .1, edgeBox: .2, restDef: .8, safety: 1.15, progress: .9, chance: .6, through: .5, switchPlay: .6, cross: 1, dribble: .6, shoot: .4, longShot: .2, pressEager: .8, coverSense: 1, laneRead: .9, lunge: .6, markTight: 1 },
    CDM: { support: 1.2, findSpace: .6, width: .2, runInBehind: .1, overlap: 0, cutInside: 0, dropDeep: .9, boxAttack: .1, edgeBox: .6, restDef: 1.3, safety: 1.25, progress: .9, chance: .5, through: .6, switchPlay: 1, cross: .2, dribble: .4, shoot: .5, longShot: .5, pressEager: .9, coverSense: 1.4, laneRead: 1.2, lunge: .7, markTight: .9 },
    CM: { support: 1.1, findSpace: 1, width: .3, runInBehind: .5, overlap: .1, cutInside: .2, dropDeep: .6, boxAttack: .4, edgeBox: .9, restDef: .7, safety: 1, progress: 1, chance: .8, through: .8, switchPlay: .9, cross: .3, dribble: .7, shoot: .7, longShot: .7, pressEager: .9, coverSense: 1, laneRead: 1, lunge: .7, markTight: .8 },
    CAM: { support: .9, findSpace: 1.4, width: .2, runInBehind: .8, overlap: 0, cutInside: .4, dropDeep: .5, boxAttack: .7, edgeBox: 1, restDef: .2, safety: .8, progress: 1.1, chance: 1.3, through: 1.2, switchPlay: .6, cross: .3, dribble: 1, shoot: 1, longShot: .9, pressEager: .8, coverSense: .5, laneRead: .7, lunge: .6, markTight: .5 },
    LM: { support: .8, findSpace: .9, width: 1.2, runInBehind: .7, overlap: .4, cutInside: .5, dropDeep: .3, boxAttack: .5, edgeBox: .5, restDef: .4, safety: .9, progress: 1.05, chance: 1, through: .7, switchPlay: .6, cross: 1.1, dribble: 1, shoot: .8, longShot: .6, pressEager: .8, coverSense: .7, laneRead: .7, lunge: .6, markTight: .7 },
    LW: { support: .5, findSpace: 1, width: 1.3, runInBehind: 1, overlap: 0, cutInside: .8, dropDeep: .2, boxAttack: .8, edgeBox: .4, restDef: .1, safety: .7, progress: 1.15, chance: 1.2, through: .7, switchPlay: .4, cross: 1, dribble: 1.3, shoot: 1.1, longShot: .7, pressEager: .9, coverSense: .4, laneRead: .5, lunge: .6, markTight: .5 },
    ST: { support: .5, findSpace: 1, width: .2, runInBehind: 1.3, overlap: 0, cutInside: .2, dropDeep: .4, boxAttack: 1.5, edgeBox: .3, restDef: 0, safety: .7, progress: 1.1, chance: 1.3, through: .6, switchPlay: .3, cross: .3, dribble: .9, shoot: 1.4, longShot: .6, pressEager: 1, coverSense: .2, laneRead: .4, lunge: .7, markTight: .3 },
    CF: { support: .9, findSpace: 1.3, width: .2, runInBehind: .9, overlap: 0, cutInside: .3, dropDeep: 1, boxAttack: 1.1, edgeBox: .6, restDef: 0, safety: .8, progress: 1.1, chance: 1.3, through: 1, switchPlay: .4, cross: .3, dribble: 1.1, shoot: 1.2, longShot: .8, pressEager: .9, coverSense: .3, laneRead: .5, lunge: .6, markTight: .3 },
  };
  BASE.RB = BASE.LB; BASE.RM = BASE.LM; BASE.RW = BASE.LW;
  // 真实球员风格（游戏机制设计，不代表官方能力评价）
  const STYLE = {
    'Lionel Messi': { cutInside: 1.8, findSpace: 1.6, dribble: 1.8, chance: 1.5, through: 1.3, halfSpace: 1.6, shoot: 1.3 },
    'Cristiano Ronaldo': { boxAttack: 2, runInBehind: 1.6, shoot: 1.7, longShot: 1.3, cross: .6, dribble: 1.2 },
    'Xavi': { dropDeep: 1.8, support: 1.8, safety: 1.5, switchPlay: 1.2, tempo: 1.5, dribble: .6, shoot: .5 },
    'Andrés Iniesta': { findSpace: 1.6, dribble: 1.5, support: 1.3, chance: 1.3 },
    'Sergio Busquets': { coverSense: 2, laneRead: 2, restDef: 1.8, safety: 1.5, lunge: .4, dribble: .5 },
    'Paolo Maldini': { coverSense: 1.8, laneRead: 1.7, lunge: .3, pressEager: .6, markTight: 1.3 },
    'Fabio Cannavaro': { laneRead: 1.9, coverSense: 1.5, lunge: .5 },
    'Manuel Neuer': { sweeper: 2, distLong: 1.4, safety: 1.1 },
    'Kevin De Bruyne': { through: 2, chance: 1.7, cross: 1.4, longShot: 1.4, safety: .8 },
    'Andrea Pirlo': { switchPlay: 2, through: 1.6, dropDeep: 1.5, safety: 1.1, dribble: .5 },
    'Thomas Müller': { runInBehind: 1.6, findSpace: 2, boxAttack: 1.5, dribble: .6 },
    'Thierry Henry': { cutInside: 1.7, runInBehind: 1.5, dribble: 1.4, shoot: 1.3 },
    'Arjen Robben': { cutInside: 2, dribble: 1.6, longShot: 1.6, shoot: 1.4, cross: .5 },
    'Franck Ribéry': { dribble: 1.7, cross: 1.2, cutInside: 1.2 },
    'Ronaldinho': { dribble: 2, chance: 1.6, through: 1.4, findSpace: 1.3 },
    'Ronaldo Nazário': { runInBehind: 1.7, dribble: 1.8, shoot: 1.5 },
    'Zinedine Zidane': { dribble: 1.5, findSpace: 1.4, safety: 1.2, chance: 1.3 },
    'Kaká': { dribble: 1.5, runInBehind: 1.4, progress: 1.4 },
    'Luka Modrić': { support: 1.5, switchPlay: 1.4, through: 1.3, tempo: 1.3 },
    'Toni Kroos': { switchPlay: 1.8, safety: 1.5, longShot: 1.2, dropDeep: 1.3 },
    'Gennaro Gattuso': { pressEager: 1.9, lunge: 1.4, safety: 1.3 },
    'David Beckham': { cross: 2, switchPlay: 1.6, width: 1.3 },
    'Roberto Carlos': { overlap: 2, longShot: 1.8, width: 1.5 },
    'Luis Suárez': { boxAttack: 1.7, runInBehind: 1.4, pressEager: 1.4 },
    'Neymar': { dribble: 1.9, cutInside: 1.6, chance: 1.3 },
    'Dani Alves': { overlap: 1.9, width: 1.4, cross: 1.3 },
    'Marcelo': { overlap: 1.7, dribble: 1.4, findSpace: 1.3 },
    'Filippo Inzaghi': { runInBehind: 2, boxAttack: 1.8, dribble: .4 },
    'Dennis Bergkamp': { dropDeep: 1.6, through: 1.7, findSpace: 1.5 },
    "N'Golo Kanté": { pressEager: 1.8, coverSense: 1.5, laneRead: 1.6 },
    'Patrick Vieira': { coverSense: 1.4, progress: 1.3, dribble: 1.1 },
    'Virgil van Dijk': { laneRead: 1.7, lunge: .4, coverSense: 1.4 },
    'Erling Haaland': { runInBehind: 1.8, boxAttack: 2, shoot: 1.6 },
    'Robert Lewandowski': { boxAttack: 1.8, dropDeep: 1.1, shoot: 1.5 },
    'Kylian Mbappé': { runInBehind: 2, dribble: 1.5, shoot: 1.4 },
    'Ederson': { distLong: 2, safety: .9 },
    'Gianluigi Buffon': { safety: 1.2, claim: 1.1 },
    'Iker Casillas': { claim: .75, sweeper: .6 },
    'Edwin van der Sar': { claim: 1.3, distLong: 1.2, safety: 1.2 },
    'Petr Čech': { claim: 1.35 },
    'Thibaut Courtois': { claim: 1.4 },
    'David de Gea': { claim: .85, sweeper: .7 },
    'Jan Oblak': { safety: 1.3, claim: 1.1 },
    'Emiliano Martínez': { claim: 1.15, sweeper: 1.1 },
  };
  function make(m) {
    const p = m.ref, pos = p.pos, b = Object.assign({ halfSpace: 1, tempo: 1, sweeper: 0, distLong: 1, claim: 1 }, BASE[pos] || BASE.CM);
    const s = p.sub;
    const n = (k, mid = 65) => ((s[k] || mid) - mid) / 30; // 属性偏离
    // 属性 → 行为倾向
    b.dribble *= 1 + n('dri') * 0.6 + n('agi') * 0.2; b.shoot *= 1 + n('fin') * 0.5; b.longShot *= 1 + n('lsh') * 0.8;
    b.through *= 1 + n('vis') * 0.7; b.switchPlay *= 1 + n('lpa') * 0.6; b.cross *= 1 + n('crs') * 0.8;
    b.runInBehind *= 1 + n('spd') * 0.7 + n('acc') * 0.3; b.overlap *= 1 + n('sta') * 0.5 + n('spd') * 0.4;
    b.boxAttack *= 1 + n('hea') * 0.4 + n('fin') * 0.3; b.pressEager *= 1 + n('sta') * 0.4 + n('tkl') * 0.2; b.laneRead *= 1 + n('int') * 0.5 + n('awr') * 0.4;
    b.coverSense *= 1 + n('awr') * 0.6; b.lunge *= 1 + n('tkl') * 0.3 - n('awr') * 0.4;
    if (pos === 'GK') { b.sweeper = clamp(((s.out || 60) - 60) / 25, 0, 1.4); b.distLong = 1 + ((s.kic || 60) - 65) / 40; b.claim = 1 + ((s.out || 60) - 65) / 40; }
    // 惯用脚：逆足边锋更倾向内切
    if (p.foot && (pos === 'LW' || pos === 'LM') && p.foot === '右') b.cutInside *= 1.5;
    if (p.foot && (pos === 'RW' || pos === 'RM') && p.foot === '左') b.cutInside *= 1.5;
    // 性格
    const per = p.personality;
    if (per === 'ambitious' || per === 'lone') { b.dribble *= 1.15; b.shoot *= 1.2; b.safety *= 0.9; }
    if (per === 'model') { b.safety *= 1.1; b.restDef *= 1.1; }
    if (per === 'casual') { b.restDef *= 0.85; b.pressEager *= 0.85; }
    if (per === 'bigheart') b.chance *= 1.1;
    if (per === 'fragile') b.safety *= 1.15;
    if (per === 'leader') b.coverSense *= 1.1;
    // 技能 → 行为（技能存在 = 球员懂得利用它）
    for (const id of (p.skills || [])) {
      const d = NX.Skills.get(id); if (!d) continue;
      if (d.eff.through) b.through *= 1.2; if (d.eff.dribble || d.eff.evade) b.dribble *= 1.15; if (d.eff.shot || d.eff.longShot) b.shoot *= 1.15;
      if (d.eff.intercept) b.laneRead *= 1.15; if (d.eff.cross) b.cross *= 1.2; if (d.eff.move) b.findSpace *= 1.15; if (d.eff.sweep) b.sweeper += .5;
    }
    if (p.person && STYLE[p.person]) for (const [k, v] of Object.entries(STYLE[p.person])) b[k] = (b[k] || 1) * v;
    // 足球智商：视野 + 防守意识 + 冷静 + 经验（年龄）→ 决策噪声与行为承诺
    const exp = clamp(((p.age || 26) - 18) / 14, 0, 1);
    b.iq = clamp(((s.vis || 55) * 0.35 + (s.awr || 55) * 0.25 + (s.cmp || 55) * 0.25 + exp * 100 * 0.15) / 100, 0.3, 1);
    if (pos === 'GK') b.iq = clamp(((s.gpo || 60) * 0.6 + exp * 100 * 0.4) / 100, 0.3, 1);
    return b;
  }
  NX.Profiles = { make, BASE, STYLE };
})(globalThis.NX = globalThis.NX || {});
