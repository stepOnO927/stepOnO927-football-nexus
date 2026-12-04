// 历史球队选择（展览式界面）：国家 → 联赛 → 俱乐部 → 年代时间轴 → 阵容 / 战术 / 能力 / 荣誉 → 版本对比 → 世界模式 → 开始。
(function (NX) {
  'use strict';
  const { h, go, toast, busy, nextFrame, App, Screens } = NX.UI; const U = NX.U; const K = { flag: (...a) => NX.Kit.flag(...a), img: (...a) => NX.Kit.img(...a) };
  const HS = () => NX.History;
  const FLAG = c => K.flag(c, 14);
  const ctryCn = c => (NX.Nations && NX.Nations.BY[c] ? NX.Nations.BY[c].cn : c);
  function crestSVG(m, size = 64) { const [a, b] = m.colors || ['#334', '#ccc']; const t = (m.en || m.cn || '?').replace(/^(FC|AC|AS|SS|SL|RCD|RC|CF|SC|VfB|VfL|1\.)\s+/i, '').slice(0, 3).toUpperCase(); return `<svg viewBox="0 0 64 72" width="${size}" height="${size * 1.12}"><path d="M32 2 60 12v24c0 18-12 28-28 34C16 64 4 54 4 36V12z" fill="${a}" stroke="${b}" stroke-width="4"/><path d="M32 8 54 16v20c0 14-9 22-22 27C19 58 10 50 10 36V16z" fill="none" stroke="${b}" stroke-width="1.5" opacity=".6"/><text x="32" y="44" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="15" fill="${b}">${t}</text></svg>`; }
  function kitSVG(m, size = 60) { const [a, b] = m.colors || ['#334', '#ccc']; return `<svg viewBox="0 0 60 60" width="${size}" height="${size}"><path d="M18 6 8 12 2 26l10 4 4-6v32h28V24l4 6 10-4-6-14-10-6c-2 4-6 6-12 6S20 10 18 6z" fill="${a}" stroke="rgba(0,0,0,.35)"/><path d="M24 6c2 3 4 4 6 4s4-1 6-4" stroke="${b}" stroke-width="3" fill="none"/><rect x="16" y="30" width="28" height="4" fill="${b}" opacity=".8"/></svg>`; }
  function hexSVG(sets, size = 200) { const L = ['速度', '射门', '传球', '盘带', '防守', '身体']; const cx = size / 2, cy = size / 2, R = size * 0.36; const pt = (i, v) => { const a = -Math.PI / 2 + i * Math.PI / 3; const r = R * Math.max(0, v - 40) / 59; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }; let s = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`; for (const v of [60, 80, 99]) s += `<polygon points="${[0, 1, 2, 3, 4, 5].map(i => pt(i, v).join(',')).join(' ')}" fill="none" stroke="rgba(120,200,255,.25)"/>`; const cols = ['#33d1ff', '#ff4fa3', '#ffd34f']; sets.forEach((v, k) => { s += `<polygon points="${v.map((x, i) => pt(i, x).join(',')).join(' ')}" fill="${cols[k]}" fill-opacity=".18" stroke="${cols[k]}" stroke-width="2"/>`; }); L.forEach((l, i) => { const [x, y] = pt(i, 108); s += `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="#9fb6d6">${l}</text>`; }); return s + '</svg>'; }
  const honours = s => { const out = []; if (/^1st|winners|champions/i.test(s.lr)) out.push(`${s.lg} 冠军`); else if (s.lr) out.push(`${s.lg}：${s.lr}`); for (const [c, r] of s.cups || []) if (/winner/i.test(r)) out.push(`${c} 冠军`); else if (/runner/i.test(r) || /final/i.test(r)) out.push(`${c}：${r}`); return out; };
  const avgAge = (E, y) => (E.reduce((a, e) => a + (y - 1 - e.birth), 0) / Math.max(1, E.length)).toFixed(1);
  const diffOf = ovr => ovr >= 84 ? ['轻松', '#3ee28f'] : ovr >= 79 ? ['标准', '#33d1ff'] : ovr >= 74 ? ['挑战', '#ffd34f'] : ['困难', '#ff6b6b'];

  Screens.histnew = (params = {}) => {
    const st = { ctry: params.ctry || 'ESP', club: params.club || null, year: params.year || null, cmp: [], mode: 'cross', seed: String(Math.floor(Math.random() * 1e9)) };
    const root = h('div', { class: 'screen hist' });
    const all = HS().clubs(); const ctrys = [...new Set(all.map(c => c.meta.country))].sort((a, b) => all.filter(c => c.meta.country === b).length - all.filter(c => c.meta.country === a).length);
    function draw() {
      root.innerHTML = '';
      const S = HS().stats();
      root.append(h('div', { class: 'hist-top' }, h('button', { class: 'btn ghost', onclick: () => go('menu') }, '← 主菜单'), h('div', { class: 'hist-title' }, 'HISTORY EXHIBITION · 历史球队'), h('div', { class: 'hist-stats' }, `${S.clubs} 家俱乐部 · ${S.clubSeasons} 个历史赛季 · ${S.natVersions} 个国家队版本 · ${S.persons.toLocaleString()} 名真实球员 · ${S.playerVersions.toLocaleString()} 个年代版本`)));
      const body = h('div', { class: 'hist-body' }); root.append(body);
      // 左：国家与俱乐部
      const left = h('div', { class: 'hist-left' }, h('div', { class: 'hist-sec' }, '① 国家 / 地区'), h('div', { class: 'hist-ctrys' }, ctrys.map(c => h('button', { class: st.ctry === c ? 'on' : '', onclick: () => { st.ctry = c; st.club = null; st.year = null; draw(); } }, FLAG(c), ' ', ctryCn(c), h('small', null, all.filter(x => x.meta.country === c).length)))),
        h('div', { class: 'hist-sec' }, '② 联赛与俱乐部'), (() => { const L = all.filter(c => c.meta.country === st.ctry); const lgs = [...new Set(L.map(c => c.meta.league))]; return lgs.map(lg => h('div', null, h('div', { class: 'hist-lg' }, lg || '联赛'), h('div', { class: 'hist-clubs' }, L.filter(c => c.meta.league === lg).map(c => h('div', { class: 'hist-club' + (st.club === c.key ? ' on' : ''), onclick: () => { st.club = c.key; st.year = c.seasons[c.seasons.length - 1].y; st.cmp = []; draw(); } }, h('div', { html: crestSVG(c.meta, 40) }), h('div', null, h('b', null, c.meta.cn), h('div', { class: 'dim' }, `${c.seasons.length} 个年代版本`))))))); })());
      body.append(left);
      if (!st.club) { body.append(h('div', { class: 'hist-empty' }, h('div', { html: '<svg viewBox="0 0 120 80" width="220"><path d="M10 70h100M20 70V30l40-20 40 20v40" stroke="#33d1ff" fill="none" stroke-width="2"/><rect x="50" y="40" width="20" height="30" fill="none" stroke="#33d1ff"/></svg>' }), h('p', null, '选择一家俱乐部，进入它的年代展厅。'))); return; }
      const C = all.find(c => c.key === st.club); const P = HS().preview(st.club, st.year); if (!P) { body.append(h('div', null, '该赛季数据缺失')); return; }
      const xiOvr = Math.round(P.xi.reduce((a, e) => a + e.ovr, 0) / Math.max(1, P.xi.length)); const [dl, dc] = diffOf(xiOvr);
      const stadPic = NX.Pics ? NX.Pics.pick('es_stadium_big', NX.hashStr(st.club)) || NX.Pics.pick('es_stadium_small', NX.hashStr(st.club)) : null;
      const main = h('div', { class: 'hist-main' },
        h('div', { class: 'hist-hero', style: { '--c1': C.meta.colors[0], '--c2': C.meta.colors[1] } }, K.img(stadPic, NX.HistoryMeta.stadiumAt(st.club, st.year) || '', 'hist-stad'), h('div', { class: 'hist-heroin' }, h('div', { html: crestSVG(C.meta, 72) }), h('div', null, h('div', { class: 'hist-cn' }, C.meta.cn), h('div', { class: 'hist-en' }, `${C.meta.en} · ${C.meta.city} · ${NX.HistoryMeta.stadiumAt(st.club, st.year) || ''}`), h('div', { class: 'hist-hon' }, honours(P.s).map(x => h('span', null, x)))), h('div', { html: kitSVG(C.meta, 70) })), h('div', { class: 'hist-photonote' }, '球场照片为同类球场的示意实拍（Wikimedia Commons），不是该俱乐部主场。')),
        h('div', { class: 'hist-sec' }, '③ 年代时间轴（拖动或点击）'), timeline(C),
        h('div', { class: 'hist-grid' },
          h('div', { class: 'hist-card' }, h('div', { class: 'hist-h' }, `${P.s.s} 赛季 · ${P.s.m || '主教练未知'}`), h('div', { class: 'hist-kv' }, [['首发平均评分', xiOvr], ['阵容人数', P.squad.length], ['平均年龄', avgAge(P.squad, st.year)], ['推荐难度', h('b', { style: { color: dc } }, dl)], ['初始资金', U.money(Math.round((30 + xiOvr * 1.4) * 1e6 / 1e6) * 1e6)], ['战术', P.style.note || P.style.template]].map(([k, v]) => h('div', null, h('span', null, k), typeof v === 'object' ? v : h('b', null, String(v))))), h('div', { class: 'hist-src' }, `资料来源：维基百科《${P.s.src}》（自动抓取）。评分为本作设计的游戏数值，不是官方评分。`)),
          h('div', { class: 'hist-card' }, h('div', { class: 'hist-h' }, '六边形综合能力（首发）'), h('div', { html: hexSVG([HS().sixOf(P.xi)], 220) })),
          h('div', { class: 'hist-card wide' }, h('div', { class: 'hist-h' }, `首发阵容（${NX.History.FORM[P.style.template] || '4-3-3'}）`), pitch(P.xi), h('div', { class: 'hist-h' }, '替补与其他球员'), h('div', { class: 'hist-bench' }, P.squad.filter(e => !P.xi.find(x => x.key === e.key)).slice(0, 18).map(e => h('span', null, `${e.pos} ${e.cn}`, h('b', null, e.ovr)))))),
        h('div', { class: 'hist-sec' }, '④ 同一俱乐部年代对比（最多 3 个）'), compare(C),
        h('div', { class: 'hist-sec' }, '⑤ 世界模式'), h('div', { class: 'hist-modes' }, [['cross', '跨年代足球宇宙', '保留最初设计：不同年代的真实球员与历史球队共存（默认）。同一球员只出现一个版本。'], ['immersion', '历史沉浸模式', '尽量使用同一年份的历史球队；其他年代的真实球员不会出现。'], ['sandbox', '无限制沙盒', '允许同一球员多个年代版本同时存在。']].map(([k, t, d]) => h('div', { class: 'hist-mode' + (st.mode === k ? ' on' : ''), onclick: () => { st.mode = k; draw(); } }, h('b', null, t), h('div', null, d)))),
        h('div', { class: 'hist-go' }, h('button', { class: 'btn lg primary', onclick: e => start(e.currentTarget) }, `以 ${P.s.s} ${C.meta.cn} 开始 ▶`)));
      body.append(main);
    }
    function timeline(C) {
      const ys = C.seasons.map(s => s.y); const i = Math.max(0, ys.indexOf(st.year));
      const rng = h('input', { type: 'range', min: 0, max: ys.length - 1, value: i, class: 'hist-range', oninput: e => { st.year = ys[+e.target.value]; clearTimeout(st.t); st.t = setTimeout(draw, 120); } });
      return h('div', { class: 'hist-tl' }, rng, h('div', { class: 'hist-ticks' }, C.seasons.map(s => h('button', { class: s.y === st.year ? 'on' : '', onclick: () => { st.year = s.y; draw(); } }, s.s, /^1st|winners|champions/i.test(s.lr) ? h('i', null, '★') : null))));
    }
    function pitch(xi) {
      const POS = { GK: [50, 92], LB: [14, 72], CB: [38, 76], RB: [86, 72], CDM: [50, 60], CM: [32, 50], CAM: [50, 38], LM: [12, 45], RM: [88, 45], LW: [16, 24], RW: [84, 24], ST: [50, 14], CF: [50, 20] };
      const used = {}; const box = h('div', { class: 'hist-pitch' });
      for (const e of xi) { const base = POS[e.slot] || [50, 50]; const n = used[e.slot] = (used[e.slot] || 0) + 1; const dx = e.slot === 'CB' || e.slot === 'CM' || e.slot === 'CDM' || e.slot === 'ST' ? (n === 1 ? -12 : 12) + (e.slot === 'CM' ? 18 : 0) : 0; const pl = h('div', { class: 'hist-pl', style: { left: (base[0] + (n > 1 || ['CB', 'CDM', 'ST'].includes(e.slot) ? dx : 0)) + '%', top: base[1] + '%' } }, h('b', null, e.ovr), h('span', null, e.cn.length > 6 ? e.latin.split(' ').pop() : e.cn)); box.append(pl); }
      return box;
    }
    function compare(C) {
      const pick = h('div', { class: 'hist-cmppick' }, C.seasons.map(s => h('button', { class: st.cmp.includes(s.y) ? 'on' : '', onclick: () => { const i = st.cmp.indexOf(s.y); if (i >= 0) st.cmp.splice(i, 1); else if (st.cmp.length < 3) st.cmp.push(s.y); draw(); } }, s.s)));
      if (st.cmp.length < 2) return h('div', null, pick, h('div', { class: 'dim' }, '选择两个或三个赛季进行对比。'));
      const Ps = st.cmp.map(y => HS().preview(C.key, y)).filter(Boolean);
      const sets = Ps.map(P => HS().sixOf(P.xi)); const att = P => Math.round((HS().sixOf(P.xi)[1] + HS().sixOf(P.xi)[3]) / 2), def = P => HS().sixOf(P.xi)[4], spd = P => HS().sixOf(P.xi)[0];
      return h('div', null, pick, h('div', { class: 'hist-cmp' }, h('div', { html: hexSVG(sets, 240) }), h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, ''), Ps.map((P, k) => h('th', { style: { color: ['#33d1ff', '#ff4fa3', '#ffd34f'][k] } }, P.s.s)))), h('tbody', null,
        [['主教练', P => P.s.m], ['战术', P => P.style.note || P.style.template], ['首发平均', P => Math.round(P.xi.reduce((a, e) => a + e.ovr, 0) / P.xi.length)], ['进攻', att], ['防守', def], ['速度', spd], ['核心球员', P => P.squad.slice(0, 3).map(e => e.cn).join('、')], ['技能组合', P => P.squad.filter(e => e.skill).slice(0, 3).map(e => (NX.Skills.get(e.skill) || {}).name || e.skill).join('、') || '—'], ['荣誉', P => honours(P.s).join('、') || '—']].map(([l, f]) => h('tr', null, h('td', null, l), Ps.map(P => h('td', null, String(f(P))))))))));
    }
    async function start(btn) {
      busy(true, '正在生成历史足球世界…', 0.2); await nextFrame(); await nextFrame();
      try {
        const w = NX.World.create({ seed: st.seed, settings: { mode: 'history', histKey: st.club, startTier: 0, difficulty: 'normal', diffPreset: 'standard', custom: { name: 'HISTORY FC', region: 'ENG' }, allowMultiEra: st.mode === 'sandbox' }, now: Date.now() });
        // 选中的俱乐部如果在默认世界里已有另一个年代版本（例如 2008 曼联），把那家换成其他历史俱乐部，避免同一俱乐部出现两次
        const dup = Object.values(w.clubs).find(c => c.realKey === st.club && c.id !== w.userClub);
        const { r } = NX.World.rngOf(w);
        if (dup) { const alt = HS().clubs().find(c => c.key !== st.club && !Object.values(w.clubs).some(x => x.realKey === c.key)); if (alt) HS().convertClub(w, dup, alt.key, alt.seasons[alt.seasons.length - 1].y, r, { mode: st.mode }); }
        busy(true, '导入历史阵容…', 0.6); await nextFrame();
        HS().apply(w, { club: st.club, year: st.year, mode: st.mode }); const hc = w.clubs[w.userClub]; w.name = `${hc.historical.season} ${hc.name}`;
        App.w = w; App.saveId = null;
        try { const rec = await NX.Save.save(w, null, w.name); App.saveId = rec.id; } catch (e) { toast('存档失败（' + e.message + '）', 'bad'); }
        go('career', { tab: 'home' });
      } catch (e) { console.error(e); toast('生成失败：' + e.message, 'bad'); } finally { busy(false); }
    }
    draw(); return root;
  };
})(globalThis.NX = globalThis.NX || {});
