// 历史足球数据库的运行时：把维基百科赛季名单（NX.HistoryDB）变成游戏里的球员年代版本、历史球队和历史国家队。
// 评分说明：游戏评分 = 由知名度（维基语言版本数）、该赛季年龄、球队成绩和出场情况推算的【游戏设计数值】，不是任何官方评分。
// 身份：同一历史人物使用统一身份（person = 英文名），每个年代版本有独立版本 ID（key）。默认世界里同一人物只出现一个版本。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const H = s => NX.hashStr(String(s));
  const DB = () => NX.HistoryDB || { people: [], seasons: [], tours: [] };
  const META = () => (NX.HistoryMeta || {}).META || {};
  let IDX = null;
  function idx() {
    if (IDX) return IDX; const D = DB(); const byClub = {}, byPerson = {};
    D.seasons.forEach((s, si) => { (byClub[s.k] = byClub[s.k] || []).push(si); for (const x of s.p) (byPerson[x[0]] = byPerson[x[0]] || []).push(['c', si]); });
    for (const k in byClub) byClub[k].sort((a, b) => D.seasons[a].y - D.seasons[b].y);
    D.tours.forEach((t, ti) => t.t.forEach((tm, mi) => { for (const x of tm.p) (byPerson[x[0]] = byPerson[x[0]] || []).push(['t', ti, mi]); }));
    const byName = new Map(D.people.map((p, i) => [p[2], i]));
    return (IDX = { byClub, byPerson, byName });
  }
  const person = i => { const p = DB().people[i]; return p ? { i, link: p[0], zh: p[1], en: p[2], birth: p[3], byear: Math.floor(p[3] / 1e4), bmon: Math.floor(p[3] / 100) % 100, sl: p[4], role: p[5], height: p[6], photo: !!p[7] } : null; };
  const photoId = link => 'h' + (H(link) >>> 0).toString(36);
  // 按人物英文名查本地头像（Wikimedia Commons 自由许可照片，下载到 assets/img/people）；手工真实球员库的球员也能用
  let PH = null;
  const NK = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const PALIAS = { 'Ronaldo Nazário': 'Ronaldo', 'Alejandro Grimaldo': 'Álex Grimaldo' };
  function photoFor(name, byear) {
    if (!name || !NX.Pics || !NX.Pics.people || !NX.Pics.people.size) return null;
    if (!PH) { PH = new Map(); for (const p of DB().people) if (p[7]) { const id = photoId(p[0]); if (!NX.Pics.people.has(id)) continue; const v = { ph: 'people/' + id + '.jpg', by: Math.floor(p[3] / 1e4), sl: p[4] };
      for (const k of new Set([NK(p[2]), NK(p[0].replace(/ \(.*\)$/, ''))])) { const L = PH.get(k) || []; if (!L.includes(v)) L.push(v); PH.set(k, L); } } }
    const L = PH.get(NK(PALIAS[name] || name)); if (!L) return null;
    // 同名多人：出生年份必须吻合（相差不超过 1 年）；不知道出生年份时只在唯一时使用
    if (byear) { const m = L.filter(x => !x.by || Math.abs(x.by - byear) <= 1).sort((a, b) => b.sl - a.sl)[0]; return m ? m.ph : null; }
    return L.length === 1 ? L[0].ph : null;
  }
  // 赛季结束年份 y 时的年龄（以赛季开始的 9 月计）
  const ageAt = (P, y) => (y - 1) - P.byear - (P.bmon > 9 ? 1 : 0);

  // ---------- 位置：维基 GK/DF/MF/FW + Wikidata 细分 → 游戏位置 ----------
  function posOf(P, wpos, seed) {
    const r = H(P.link + seed) % 100; const role = P.role;
    if (wpos === 'GK' || role === 'GK') return ['GK', null];
    if (role === 'CB') return ['CB', null];
    if (role === 'FB') return LEFT.has(P.en) ? ['LB', 'LM'] : ['RB', 'RM'];
    if (role === 'DM') return ['CDM', 'CM'];
    if (role === 'CM') return ['CM', 'CDM'];
    if (role === 'AM') return ['CAM', 'CM'];
    if (role === 'W') return wpos === 'MF' ? (r < 50 ? ['LM', 'LW'] : ['RM', 'RW']) : (r < 50 ? ['LW', 'ST'] : ['RW', 'ST']);
    if (role === 'SS') return ['CF', 'ST'];
    if (wpos === 'DF') return r < 62 ? ['CB', null] : r < 81 ? ['LB', null] : ['RB', null];
    if (wpos === 'MF') return r < 34 ? ['CM', null] : r < 54 ? ['CDM', 'CM'] : r < 72 ? ['CAM', 'CM'] : r < 86 ? ['LM', 'LW'] : ['RM', 'RW'];
    if (wpos === 'FW') return r < 66 ? ['ST', null] : r < 83 ? ['LW', 'ST'] : ['RW', 'ST'];
    return ['CM', null];
  }
  // 维基数据没有惯用脚信息：常见左后卫单独列出，其余边后卫默认右路，组队时再自动平衡左右
  const LEFT = new Set(['Ashley Cole', 'Roberto Carlos', 'Denis Irwin', 'Patrice Evra', 'Marcelo (footballer, born 1988)', 'Marcelo', 'Jordi Alba', 'Eric Abidal', 'Éric Abidal', 'Gaël Clichy', 'Giovanni van Bronckhorst', 'Christian Fuchs', 'Alejandro Grimaldo', 'Álex Grimaldo', 'Andrew Robertson', 'Ben Chilwell', 'Leighton Baines', 'Fábio Coentrão', 'Theo Hernandez', 'Theo Hernández', 'David Alaba', 'Sergio Reguilón', 'Benjamin Mendy', 'Luke Shaw', 'Alex Sandro', 'Filipe Luís', 'Marcos Alonso', 'Ferland Mendy', 'Nuno Mendes', 'Raphaël Guerreiro', 'Bixente Lizarazu', 'Gianluca Zambrotta', 'Fabio Grosso', 'Silvinho', 'Wayne Bridge', 'Juan Bernat', 'Jérémie Boga', 'Kieran Tierney', 'Oleksandr Zinchenko', 'Joško Gvardiol', 'Alphonso Davies', 'Sead Kolašinac', 'Dimitri Payet', 'Aleksandar Kolarov', 'Federico Dimarco', 'Robin Gosens', 'Achraf Hakimi']);
  // 六项主属性模板（PAC SHO PAS DRI DEF PHY；门将：扑救 反应 手控 站位 出击 开球）
  const TPL = { GK: [0, 0, 0, 0, 0, 0], CB: [-8, -26, -10, -16, 6, 4], LB: [2, -20, -4, -6, -2, -4], RB: [2, -20, -4, -6, -2, -4], CDM: [-8, -12, 0, -6, 2, 2], CM: [-6, -6, 4, 0, -8, -4], CAM: [-2, 0, 4, 4, -24, -10], LM: [4, -6, 0, 2, -16, -8], RM: [4, -6, 0, 2, -16, -8], LW: [6, -2, -4, 4, -30, -12], RW: [6, -2, -4, 4, -30, -12], ST: [0, 4, -8, -2, -34, 0], CF: [-2, 2, 0, 4, -32, -6] };
  // 球队成绩 → 质量加成
  function quality(s) {
    const lr = String(s.lr || '').toLowerCase(); let q = 0;
    if (/^1st|winners|champions/.test(lr)) q += 3; else if (/^2nd|runners/.test(lr)) q += 1.6; else if (/^3rd|^4th/.test(lr)) q += 0.7; else if (/1[5-9]th|20th|relegat/.test(lr)) q -= 1.5;
    for (const [cup, res] of s.cups || []) if (/winner/i.test(res)) q += /champions league|european cup/i.test(cup) ? 2.5 : /uefa cup|europa|cup winners/i.test(cup) ? 1.2 : 0.4;
    return q;
  }
  // 年龄曲线：巅峰 26–30 岁
  const ageAdj = a => a <= 17 ? -12 : a <= 19 ? -8 : a <= 21 ? -4.5 : a <= 23 ? -2 : a <= 25 ? -0.5 : a <= 30 ? 0 : a <= 32 ? -1.2 : a <= 34 ? -3 : a <= 36 ? -5.5 : -8;
  function rateVersion(P, y, ctx) {
    const age = ageAt(P, y); let o = 47.6 + 8.68 * Math.log(1 + P.sl) + ageAdj(age) + (ctx.q || 0) * 0.6;
    if (ctx.apps != null && ctx.apps >= 0) o += ctx.apps <= 3 ? -4 : ctx.apps <= 10 ? -1.5 : ctx.apps >= 35 ? 1 : 0;
    o += ((H(P.link + y) % 100) / 100 - 0.5) * 3;
    return clamp(Math.round(o), 45, 96);
  }
  // 把六项属性整体平移，使游戏自己的评分公式算出的总评正好等于目标评分
  function normalize(pos, attrs, target) {
    let a = attrs.slice();
    for (let k = 0; k < 3; k++) { const p = { pos, sub: {}, cap: 99 }; NX.M.setMains(p, a, null); const d = target - p.ovr; if (!d) break; a = a.map(v => clamp(v + d, 20, 99)); }
    return a;
  }
  function attrsFor(P, pos, ovr, y) {
    const age = ageAt(P, y); const t = TPL[pos] || TPL.CM; const r = n => ((H(P.link + 'a' + n) % 100) / 100 - 0.5) * 10;
    if (pos === 'GK') return normalize('GK', [0, 1, 2, 3, 4, 5].map(i => clamp(Math.round(ovr + r(i) * 0.6 + (i === 4 ? -3 : i === 5 ? -6 : 1)), 30, 97)), ovr);
    const pacAge = age > 29 ? -(age - 29) * 1.6 : age < 21 ? 2 : 0; const passAge = age > 27 ? Math.min(4, (age - 27) * 0.8) : 0;
    const v = t.map((d, i) => ovr + 4 + d + r(i) + (i === 0 ? pacAge : 0) + (i === 2 ? passAge : 0));
    return normalize(pos, v.map(x => clamp(Math.round(x), 25, 98)), ovr);
  }
  // 已有手工数据库（realdb）的同一人物同一赛季：沿用其设计数值与独家技能
  function realdbOverride(P, clubKey, y) { const e = NX.REAL.players.find(x => x.person === P.en && x.year === y && (!clubKey || x.club === clubKey)); return e || null; }

  // ---------- 生成年代版本条目（与 realdb 相同格式，交给 World.makeReal） ----------
  function entryFromSeason(si, row) {
    const s = DB().seasons[si]; const P = person(row[0]); if (!P) return null;
    const [pos, alt] = posOf(P, row[2], s.k + s.y);
    const over = realdbOverride(P, s.k, s.y); const ovr = rateVersion(P, s.y, { q: quality(s), apps: row[3] });
    return { key: `${P.en}@${s.k}${s.y}`.replace(/\s+/g, '_'), person: P.en, cn: P.zh || P.en, latin: P.en, nat: row[1] || 'UNK', birth: P.byear, year: s.y, club: s.k, pos: over ? over.pos : pos, alt: over ? over.alt : alt, attrs: over ? over.attrs : attrsFor(P, pos, ovr, s.y), skill: over ? over.skill : null, verified: true, source: `维基百科：${s.src}（自动抓取，出生日期等见 Wikidata）`, photo: P.photo ? 'people/' + photoId(P.link) + '.jpg' : null, height: P.height || null, hist: true };
  }
  function entryFromTour(ti, mi, row) {
    const t = DB().tours[ti], tm = t.t[mi]; const P = person(row[0]); if (!P) return null;
    const [pos, alt] = posOf(P, row[1], 'nt' + tm.code + t.y); const y = t.y; // 国家队赛事年份视作该赛季结束年份
    const q = (row[2] >= 60 ? 1.5 : row[2] >= 25 ? 0.6 : 0) + (/winner/i.test(tm.result || '') ? 2 : 0);
    const over = realdbOverride(P, null, y); const ovr = rateVersion(P, y, { q });
    return { key: `${P.en}@${tm.code}${y}`.replace(/\s+/g, '_'), person: P.en, cn: P.zh || P.en, latin: P.en, nat: tm.code, birth: P.byear, year: y, club: row[4] || tm.code, pos: over ? over.pos : pos, alt: over ? over.alt : alt, attrs: over ? over.attrs : attrsFor(P, pos, ovr, y), skill: over ? over.skill : null, verified: true, source: `维基百科：${t.src}（自动抓取）`, photo: P.photo ? 'people/' + photoId(P.link) + '.jpg' : null, height: P.height || null, hist: true, caps: row[2], goals: row[3] };
  }
  function makePlayer(w, rng, e) {
    const p = NX.World.makeReal(w, rng, e);
    if (e.photo && NX.Pics && NX.Pics.people && NX.Pics.people.has(e.photo.slice(7, -4))) p.photo = e.photo;
    if (e.height) p.height = e.height; if (e.caps) p.caps = e.caps;
    if (NX.Nations && NX.Nations.BY[e.nat]) p.natCn = NX.Nations.BY[e.nat].cn;
    p.history[0].club = clubName(e.club) || e.club; p.hist = true;
    return p;
  }
  const clubName = k => (META()[k] || {}).cn || (NX.REAL.CLUBS[k] || {}).name || NX.REAL.OTHER[k] || null;

  // ---------- 查询 ----------
  function clubs() { const I = idx(); return Object.keys(I.byClub).map(k => ({ key: k, meta: META()[k] || { cn: k, en: k, country: '', colors: ['#334', '#ccc'], league: '' }, seasons: I.byClub[k].map(si => DB().seasons[si]) })).filter(c => c.seasons.length); }
  function season(key, y) { const I = idx(); const si = (I.byClub[key] || []).find(i => DB().seasons[i].y === y); return si == null ? null : { si, s: DB().seasons[si] }; }
  // 某个历史赛季的阵容预览（不改动世界）：按位置挑首发 11 人 + 替补
  function preview(key, y) {
    const S = season(key, y); if (!S) return null; const E = S.s.p.map(row => entryFromSeason(S.si, row)).filter(Boolean);
    const withOvr = E.map(e => { const p = { pos: e.pos, main: {}, sub: {} }; return Object.assign(e, { ovr: ovrOf(e) }); });
    return { s: S.s, meta: META()[key], squad: withOvr.sort((a, b) => b.ovr - a.ovr), xi: pickXI(withOvr), style: styleOf(key, y) };
  }
  function ovrOf(e) { if (e.pos === 'GK') return Math.round(e.attrs.reduce((a, b) => a + b, 0) / 6); const wts = { CB: [.1, .02, .1, .08, .45, .25], LB: [.25, .03, .15, .12, .3, .15], RB: [.25, .03, .15, .12, .3, .15], CDM: [.08, .05, .25, .12, .3, .2], CM: [.1, .12, .35, .23, .1, .1], CAM: [.12, .2, .3, .3, .02, .06], LM: [.25, .15, .2, .3, .05, .05], RM: [.25, .15, .2, .3, .05, .05], LW: [.25, .2, .15, .32, .02, .06], RW: [.25, .2, .15, .32, .02, .06], ST: [.2, .4, .08, .17, .02, .13], CF: [.15, .35, .17, .25, .02, .06] }[e.pos] || [1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6]; return Math.round(e.attrs.reduce((a, v, i) => a + v * wts[i], 0)); }
  const SHAPE = { '4-3-3': ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'LW', 'ST', 'RW'], '4-4-2': ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'ST', 'ST'], '4-2-3-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CDM', 'LW', 'CAM', 'RW', 'ST'], '3-5-2': ['GK', 'CB', 'CB', 'CB', 'LM', 'CDM', 'CM', 'CM', 'RM', 'ST', 'ST'] };
  const NEAR = { GK: ['GK'], CB: ['CB', 'CDM', 'LB', 'RB'], LB: ['LB', 'LM', 'CB', 'RB'], RB: ['RB', 'RM', 'CB', 'LB'], CDM: ['CDM', 'CM', 'CB'], CM: ['CM', 'CDM', 'CAM'], CAM: ['CAM', 'CM', 'CF', 'LW', 'RW'], LM: ['LM', 'LW', 'LB', 'CM'], RM: ['RM', 'RW', 'RB', 'CM'], LW: ['LW', 'LM', 'RW', 'ST', 'CAM'], RW: ['RW', 'RM', 'LW', 'ST', 'CAM'], ST: ['ST', 'CF', 'LW', 'RW'], CF: ['CF', 'ST', 'CAM'] };
  function pickXI(E, form) { const shape = SHAPE[form || '4-3-3']; const used = new Set(); const xi = []; for (const slot of shape) { let best = null; for (const cand of NEAR[slot]) { const c = E.filter(e => !used.has(e.key) && (e.pos === cand || e.alt === cand)).sort((a, b) => b.ovr - a.ovr)[0]; if (c) { best = c; break; } } if (!best) best = E.filter(e => !used.has(e.key) && e.pos !== 'GK').sort((a, b) => b.ovr - a.ovr)[0]; if (best) { used.add(best.key); xi.push(Object.assign({ slot }, best)); } } return xi; }
  function styleOf(key, y) { const S = (NX.HistoryMeta.STYLE || {})[key + ':' + y]; const m = META()[key]; return S ? { template: S[0], note: S[1] } : { template: m ? m.template : 'balanced', note: null }; }
  const FORM = { tikitaka: '4-3-3', highpress: '4-3-3', counter: '4-4-2', lowblock: '4-2-3-1', balanced: '4-2-3-1' };
  function sixOf(list) { const k = ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY']; const f = list.filter(e => e.pos !== 'GK'); return k.map((_, i) => Math.round(f.reduce((a, e) => a + e.attrs[i], 0) / Math.max(1, f.length))); }

  // ---------- 改造世界：把一家俱乐部变成历史版本 ----------
  const COACH_SKILL = { 'Pep Guardiola': 'mgr_possession', 'José Mourinho': 'mgr_mind', 'Alex Ferguson': 'mgr_mind', 'Jürgen Klopp': 'mgr_press', 'Carlo Ancelotti': 'mgr_dressing', 'Zinedine Zidane': 'mgr_dressing', 'Arsène Wenger': 'mgr_youth', 'Diego Simeone': 'mgr_mind', 'Xabi Alonso': 'mgr_possession', 'Johan Cruyff': 'mgr_possession', 'Antonio Conte': 'mgr_press', 'Marcelo Bielsa': 'mgr_press', 'Claudio Ranieri': 'mgr_dressing' };
  function convertClub(w, c, key, y, rng, opts = {}) {
    const S = season(key, y); if (!S) return { ok: false, why: '没有这个历史赛季' }; const m = META()[key] || {}; const st = styleOf(key, y);
    // 原有球员：生成球员转为自由球员；真实球员在“历史沉浸模式”中退场，其他模式转为自由球员
    for (const id of c.squad.slice()) { const p = w.players[id]; if (!p) continue; p.club = null; if (p.real && opts.mode === 'immersion') { p.retired = true; delete w.realUsed[p.person]; } else if (!w.freeAgents.includes(id)) w.freeAgents.push(id); }
    c.squad = []; c.lineup = null;
    Object.assign(c, { name: m.cn || key, latin: m.en || key, short: key, city: m.city || c.city, colors: m.colors || c.colors, stadium: NX.HistoryMeta.stadiumAt(key, y) || c.stadium, real: true, realKey: key, era: y, style: st.template, formation: FORM[st.template] || '4-2-3-1' });
    c.historical = { key, year: y, season: S.s.s, src: S.s.src, manager: S.s.m, league: S.s.lg, lr: S.s.lr, cups: S.s.cups, note: st.note };
    c.reputation = clamp(Math.round(c.reputation * 0.5 + (70 + quality(S.s) * 4) * 0.5), 40, 99);
    const rows = S.s.p.slice().sort((a, b) => (b[3] < 0 ? 15 : b[3]) - (a[3] < 0 ? 15 : a[3])).slice(0, 30); let added = 0, skipped = 0;
    for (const row of rows) {
      const e = entryFromSeason(S.si, row); if (!e) continue;
      const usedKey = w.realUsed[e.person];
      if (usedKey && !w.settings.allowMultiEra) {
        if (opts.takeOver) { const other = Object.values(w.players).find(p => p.person === e.person && !p.retired); if (other) { const oc = other.club && w.clubs[other.club]; if (oc) { oc.squad = oc.squad.filter(x => x !== other.id); refill(w, oc, other, rng); } other.retired = true; } }
        else { skipped++; continue; }
      }
      w.realUsed[e.person] = e.key; NX.World.signPlayer(w, makePlayer(w, rng, e), c, rng); added++;
    }
    while (c.squad.length < 18) { const p = NX.World.genPlayer(w, rng, { pos: rng.pick(['CB', 'CM', 'ST', 'GK', 'LB', 'RW']), age: rng.int(19, 30), ovr: 66 }); NX.World.signPlayer(w, p, c, rng); }
    // 主教练
    if (S.s.m) { const old = c.staff && c.staff.head; if (old && w.staff[old]) { w.staff[old].club = null; (w.staffFree = w.staffFree || []).push(old); } const s = NX.World.genStaff(w, rng, 'head', 82, { cn: S.s.m, latin: S.s.m, nat: m.country, skill: COACH_SKILL[S.s.m] || null }); s.real = true; s.club = c.id; c.staff = c.staff || {}; c.staff.head = s.id; }
    try { NX.Club.autoLineup(w, c); } catch (e) { }
    return { ok: true, added, skipped };
  }
  function refill(w, c, like, rng) { const p = NX.World.genPlayer(w, rng, { pos: like.pos, age: clamp(like.age, 19, 33), ovr: clamp(like.ovr - 4, 50, 86) }); NX.World.signPlayer(w, p, c, rng); }
  // 开局：用户俱乐部 → 选择的历史版本；按模式处理其他俱乐部
  function apply(w, opts) {
    const { r, save } = NX.World.rngOf(w); const uc = w.clubs[w.userClub];
    if (opts.mode === 'sandbox') w.settings.allowMultiEra = true;
    const res = convertClub(w, uc, opts.club, opts.year, r, { mode: opts.mode, takeOver: true }); w.settings.historyMode = opts.mode || 'cross';
    // 初始资金按历史阵容水平给出（与选择界面显示的一致），保证有足够的工资空间运营一支历史豪门
    const xi = uc.lineup && uc.lineup.slots ? uc.lineup.slots.map(id => w.players[id]).filter(Boolean) : []; const avg = xi.length ? xi.reduce((a, p) => a + p.ovr, 0) / xi.length : 75;
    uc.money = Math.round((30 + avg * 1.4) * 1e6 / 1e6) * 1e6;
    const top = Object.values(w.clubs).filter(c => c.id !== uc.id && c.league === uc.league);
    if (w.structure === 2) {
      // 新世界里各国联赛本来就是真实俱乐部：历史沉浸模式把有当年数据的俱乐部都换成同一年的阵容，其他年代的真实球员退场
      if (opts.mode === 'immersion') {
        for (const c of Object.values(w.clubs)) if (c.id !== uc.id && c.historical && c.historical.key && season(c.historical.key, opts.year)) convertClub(w, c, c.historical.key, opts.year, r, { mode: 'immersion' });
        for (const p of Object.values(w.players)) if (p.real && !p.retired && p.era && p.era !== opts.year && !(p.club && w.clubs[p.club] && w.clubs[p.club].historical && w.clubs[p.club].historical.year === opts.year)) { const c = p.club && w.clubs[p.club]; if (c) { c.squad = c.squad.filter(x => x !== p.id); refill(w, c, p, r); } else { const i = w.freeAgents.indexOf(p.id); if (i >= 0) w.freeAgents.splice(i, 1); } p.retired = true; p.club = null; }
      }
    } else if (opts.mode === 'immersion') {
      // 同一年份能找到的其他历史俱乐部，替换同级联赛的原创俱乐部；其他年代的真实球员退场
      const same = clubs().filter(c => c.key !== opts.club && c.seasons.some(s => s.y === opts.year)).slice(0, top.length);
      same.forEach((hc, i) => { const victim = top.filter(c => !c.historical)[i]; if (victim) convertClub(w, victim, hc.key, opts.year, r, { mode: 'immersion' }); });
      for (const p of Object.values(w.players)) if (p.real && !p.retired && p.era && p.era !== opts.year && !(p.club && w.clubs[p.club] && w.clubs[p.club].historical)) { const c = p.club && w.clubs[p.club]; if (c) { c.squad = c.squad.filter(x => x !== p.id); refill(w, c, p, r); } p.retired = true; delete w.realUsed[p.person]; }
    } else {
      // 跨年代宇宙：同级联赛再加入几支不同年代的历史球队（每个人物只出现一个版本）
      const pool = clubs().filter(c => c.key !== opts.club && c.seasons.length >= 2); const n = Math.min(5, top.length);
      for (let i = 0; i < n; i++) { const hc = pool[(H(w.seed + i) >>> 0) % pool.length]; if (!hc || Object.values(w.clubs).some(c => c.historical && c.historical.key === hc.key)) continue; const s = hc.seasons[(H(w.seed + 'y' + i) >>> 0) % hc.seasons.length]; const victim = top.filter(c => !c.real && !c.historical)[0]; if (victim) convertClub(w, victim, hc.key, s.y, r, { mode: 'cross' }); }
    }
    save(); return res;
  }
  // 国家队历史版本：开档后用该届大赛名单替换国家队名单（球员放入低级别俱乐部或自由球员）
  function natVersions(code) { const out = []; DB().tours.forEach((t, ti) => t.t.forEach((tm, mi) => { if (tm.code === code) out.push({ ti, mi, comp: t.c, year: t.y, coach: tm.coach, n: tm.p.length, src: t.src }); })); return out.sort((a, b) => a.year - b.year); }
  function natPreview(ti, mi) { const t = DB().tours[ti], tm = t.t[mi]; const E = tm.p.map(row => entryFromTour(ti, mi, row)).filter(Boolean).map(e => Object.assign(e, { ovr: ovrOf(e) })); return { t, tm, squad: E.sort((a, b) => b.ovr - a.ovr), xi: pickXI(E) }; }
  function applyNational(w, ti, mi) {
    const { r, save } = NX.World.rngOf(w); const t = DB().tours[ti], tm = t.t[mi]; const N = w.nation; if (!N) return { ok: false };
    const ids = [];
    for (const row of tm.p) {
      const e = entryFromTour(ti, mi, row); if (!e) continue;
      const exist = Object.values(w.players).find(p => p.person === e.person && !p.retired);
      if (exist) { if (!w.settings.allowMultiEra) { exist.retired = true; const c = exist.club && w.clubs[exist.club]; if (c) { c.squad = c.squad.filter(x => x !== exist.id); refill(w, c, exist, r); } } }
      w.realUsed[e.person] = e.key; const p = makePlayer(w, r, e); p.nat = tm.code;
      const cs = Object.values(w.clubs).filter(c => c.id !== w.userClub && c.squad.length < 32); const c = cs.length ? cs[Math.floor(r.float(0, 1) * cs.length) % cs.length] : null;
      if (c) NX.World.signPlayer(w, p, c, r); else if (!w.freeAgents.includes(p.id)) w.freeAgents.push(p.id);
      ids.push(p.id);
    }
    N.squad = ids.slice(0, 26); N.version = { comp: t.c, year: t.y, src: t.src, coach: tm.coach };
    save(); return { ok: true, n: ids.length };
  }
  function stats() { const D = DB(); const persons = D.people.length; const cv = D.seasons.reduce((a, s) => a + s.p.length, 0), nv = D.tours.reduce((a, t) => a + t.t.reduce((b, x) => b + x.p.length, 0), 0); return { persons, clubSeasons: D.seasons.length, clubs: new Set(D.seasons.map(s => s.k)).size, natVersions: D.tours.reduce((a, t) => a + t.t.length, 0), tours: D.tours.length, playerVersions: cv + nv, nations: new Set(D.tours.flatMap(t => t.t.map(x => x.code))).size }; }
  NX.History = { photoFor, idx, person, clubs, season, preview, pickXI, sixOf, styleOf, quality, rateVersion, entryFromSeason, entryFromTour, convertClub, apply, natVersions, natPreview, applyNational, stats, clubName, ageAt, ovrOf, FORM };
})(globalThis.NX = globalThis.NX || {});
