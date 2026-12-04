// NATIONAL LEGACY 界面：开局选择（国家/职责/难度/规则/年代）与国家队生涯主界面
(function (NX) {
  'use strict';
  const { h, toast, modal, App, Screens, go, busy } = NX.UI;
  const U = NX.U, M = NX.M;
  const Nn = () => NX.Nation;
  Screens.natnew = () => {
    const st = { code: 'ISL', role: 'full', diff: 'standard', rules: 'modern', era: 2020, conf: '' };
    const root = h('div', { class: 'col', style: { padding: '24px', maxWidth: '1200px', margin: '0 auto' } });
    const draw = () => {
      root.innerHTML = '';
      root.append(h('div', { class: 'row between' }, h('h1', null, 'NATIONAL LEGACY · 国家队生涯'), h('button', { class: 'btn ghost', onclick: () => go('menu') }, '← 主菜单')),
        h('div', { class: 'hint' }, '你将领导一个国家/地区足球协会。国家队不能购买球员，只能从具备参赛资格的球员中征召；球员平时在各自俱乐部效力。国家队生涯是独立存档，不影响你的俱乐部存档。所有国际赛事为架空简化赛制。'));
      const confs = Object.entries(Nn().CONF_CN);
      root.append(h('div', { class: 'tabs' }, [['', '全部']].concat(confs).map(([k, l]) => h('div', { class: 'tb' + (st.conf === k ? ' on' : ''), onclick: () => { st.conf = k; draw(); } }, l))));
      const list = Nn().RAW.filter(n => !st.conf || n.conf === st.conf).sort((a, b) => b.strength - a.strength);
      root.append(h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))', gap: '8px', display: 'grid' } }, list.map(n => h('div', { class: 'panel click' + (st.code === n.code ? ' sel' : ''), style: { border: st.code === n.code ? '1px solid var(--cyan)' : '' }, onclick: () => { st.code = n.code; draw(); } },
        h('div', { class: 'row', style: { gap: '6px', alignItems: 'center' } }, NX.Kit.flag(n.code, 16), h('b', { style: { fontSize: '15px' } }, n.name)), h('div', { class: 'hint' }, `${Nn().CONF_CN[n.conf]} · 实力 ${n.strength} · 声望 ${n.rep}`), h('div', { class: 'hint' }, `足球人口 ${n.pop}/10 · 青训 ${n.youth}/10 · 预算 ${n.budget}/10`)))));
      const n = Nn().BY[st.code];
      const sel = (k, opts) => h('select', { onchange: e => { st[k] = isNaN(+e.target.value) ? e.target.value : +e.target.value; } }, opts.map(([v, l]) => h('option', { value: v, selected: st[k] === v ? true : null }, l)));
      const vers = NX.History ? NX.History.natVersions(st.code) : []; if (st.verCode !== st.code) { st.ver = null; st.verCode = st.code; }
      const CMP = { wc: '世界杯', euro: '欧洲杯', copa: '美洲杯', asia: '亚洲杯', afcon: '非洲杯', gold: '金杯赛', confed: '联合会杯' };
      const vp = st.ver ? NX.History.natPreview(st.ver.ti, st.ver.mi) : null;
      const verBox = vers.length ? h('div', { class: 'panel col' }, h('b', null, `历史国家队版本（${vers.length} 个，来自维基百科大赛名单）`), h('div', { class: 'row wrap', style: { gap: '6px' } }, h('button', { class: 'btn sm' + (!st.ver ? ' primary' : ' ghost'), onclick: () => { st.ver = null; draw(); } }, '当前世界（按年代偏好）'), vers.map(v => h('button', { class: 'btn sm' + (st.ver && st.ver.ti === v.ti && st.ver.mi === v.mi ? ' primary' : ' ghost'), onclick: () => { st.ver = v; draw(); } }, `${v.year} ${CMP[v.comp] || v.comp}`))),
        vp ? h('div', { class: 'col' }, h('div', { class: 'hint' }, `主教练 ${vp.tm.coach || '—'} · ${vp.squad.length} 人大名单 · 首发平均游戏评分 ${Math.round(vp.xi.reduce((a, e) => a + e.ovr, 0) / Math.max(1, vp.xi.length))} · 资料来源：维基百科《${vp.t.src}》`), h('div', { class: 'row wrap', style: { gap: '4px' } }, vp.xi.map(e => h('span', { class: 'tag' }, `${e.slot} ${e.cn} ${e.ovr}`)))) : null) : h('div', { class: 'hint' }, '这个国家暂时没有可用的历史大赛名单。');
      root.append(verBox);
      root.append(h('div', { class: 'panel col' }, h('h2', { class: 'row', style: { gap: '8px', alignItems: 'center' } }, NX.Kit.flag(n.code, 22), n.name), h('div', { class: 'hint' }, `历史荣誉：${n.honours} · 文化 ${n.culture}/10 · 国内联赛 ${n.league}/10 · 设施 ${n.facilities}/10 · 球迷 ${n.fans}/10 · 协会管理 ${n.admin}/10`),
        n.strength < 55 ? h('div', { class: 'good' }, '小国开局：起点很低，但持续的足球建设可以培养出世界级球员。建议从“休闲/标准”难度开始。') : null,
        h('div', { class: 'row wrap' }, h('label', null, '职责 ', sel('role', Object.entries(Nn().ROLES))), h('label', null, '难度 ', sel('diff', [['casual', '休闲'], ['standard', '标准'], ['challenge', '挑战'], ['hardcore', '硬核'], ['sandbox', '沙盒（资格规则可自定义）']])),
          h('label', null, '规则 ', sel('rules', [['modern', '现代规则（VAR）'], ['classic', '历史规则（无 VAR）'], ['sandbox', '自定义架空规则（放宽改投资格）']])),
          h('label', null, '真实球员年代偏好 ', sel('era', [[2024, '2020 年代'], [2015, '2010 年代'], [2005, '2000 年代'], [1998, '1990 年代']]))),
        h('button', { class: 'btn primary', onclick: async () => {
          const user = NX.Account.current()?.user;
          busy(true, '正在生成足球世界与国家队…');
          await new Promise(r => setTimeout(r, 30));
          try {
            const w = NX.World.create({ seed: 'nat-' + st.code + '-' + Date.now().toString(36), settings: { mode: 'random', era: st.era, diffPreset: st.diff === 'sandbox' ? 'sandbox' : st.diff, rules: st.rules === 'classic' ? 'classic' : 'modern' } });
            const { r, save } = NX.World.rngOf(w);
            Nn().setup(w, r, st); save();
            if (st.ver) { NX.History.applyNational(w, st.ver.ti, st.ver.mi); }
            w.name = st.ver ? `${st.ver.year} ${n.name} · 国家队生涯` : `${n.name} · 国家队生涯`;
            if (NX.Account.current()?.user !== user) return;
            const record = await NX.Save.save(w, null, w.name);
            App.w = w; App.saveId = record.id;
            if (record.syncPending) toast('已保存在当前浏览器，联网后同步');
            go('national', { tab: 'home' });
          } catch (e) { console.error(e); toast('创建失败：' + e.message, 'bad'); } finally { busy(false); }
        } }, `开始 ${n.name} 国家队生涯 ▶`)));
    };
    draw();
    return root;
  };
  const TABS = [['home', '总览'], ['squad', '国家队征召'], ['youth', '青年国家队'], ['fixtures', '赛程与赛事'], ['rank', '世界排名'], ['dev', '发展科技树'], ['fin', '协会财政与支持机构'], ['staff', '职责与员工'], ['inbox', '邮件与事件']];
  // 本周需要处理的玩家比赛（国际比赛日或正赛）
  function pending(w) {
    const N = w.nation;
    if (N.tournament && !N.tournament.done) return Nn().tourNextUserMatch(w) || 'tour-ai';
    return N.fixtures.find(f => f.week === w.week && !f.done) || null;
  }
  function playMatch(w, f, watch) {
    const N = w.nation; const { r, save } = NX.World.rngOf(w);
    const after = S => {
      const res = Nn().recordUser(w, f, S, r);
      if (f.tour) { const ur = [S.teams[0].score, S.teams[1].score]; ur.pens = S.result && S.result.winner != null && S.teams[0].score === S.teams[1].score ? S.result.winner : undefined; Nn().tourStep(w, r, ur); }
      else if (f.comp === 'wcq' || f.comp === 'nl') Nn().simGroupOthers(w, f.comp, r);
      if (f.comp === 'invit' && !f.tour) { const won = res.myG > res.opG || (res.myG === res.opG && S.result.winner === (f.home === N.code ? 0 : 1)); if (won && f.stage === '半决赛') N.fixtures.push({ key: `INV${w.year}F`, week: w.week, comp: 'invit', home: N.code, away: r.pick(Nn().RAW.filter(x => x.code !== N.code && x.code !== res.opp)).code, done: false, stage: '决赛' }); if (f.stage === '决赛' && won) { N.trophies.push({ y: w.year, comp: '邀请赛' }); N.history.push({ y: w.year, comp: '邀请赛', placing: '冠军' }); } }
      save();
      return res;
    };
    const spec = Nn().matchSpecFor(w, f, watch ? 'human' : 'ai');
    if (watch) { go('match', { spec, world: w, title: `${Nn().COMP[f.comp].short}${f.stage ? ' · ' + f.stage : ''}`, onEnd: S => { after(S); }, back: () => go('national', { tab: 'home' }) }); return; }
    const S = NX.Match.create(spec); S.fast = true; NX.Match.simulate(S); const res = after(S);
    toast(`${Nn().BY[f.home].name} ${S.teams[0].score}-${S.teams[1].score} ${Nn().BY[f.away].name}`, res.myG > res.opG ? 'good' : res.myG < res.opG ? 'bad' : '');
  }
  async function advance(w) {
    const N = w.nation; const p = pending(w);
    if (p === 'tour-ai') { const { r, save } = NX.World.rngOf(w); Nn().tourStep(w, r, null); save(); return go('national', { tab: 'home' }); }
    if (p) return toast('本周有国家队比赛，请先进行比赛（观看/执教或快速模拟）', 'bad');
    busy(true, '推进中…'); await new Promise(r => setTimeout(r, 20));
    try {
      const { r, save } = NX.World.rngOf(w);
      if (w.week > NX.Season.LEAGUE_WEEKS) {
        if (!N._seasonEndDone) { const res = Nn().seasonEnd(w, r); N._seasonEndDone = true; N._tourQueue = res.tours; N._youthRes = [res.u20 && `U20 世界杯：${res.u20}`, res.oly && `奥运会：${res.oly}`].filter(Boolean); toast(`赛季结束：新一代本国青年球员 ${res.youth.length} 人${N._youthRes.length ? '；' + N._youthRes.join('；') : ''}`); }
        if (N._tourQueue && N._tourQueue.length && (!N.tournament || N.tournament.done)) { const id = N._tourQueue.shift(); const T = Nn().startTournament(w, id, r); save(); toast(T.inIt ? `${T.short} 正赛开始！` : `${T.short}：${Nn().BY[N.code].name} 未能参赛（冠军：${Nn().BY[T.champion].name}）`); busy(false); return go('national', { tab: 'home' }); }
        if (N.tournament && !N.tournament.done) { busy(false); return go('national', { tab: 'home' }); }
        // 自动处理俱乐部世界中的事件（国家队生涯不管理俱乐部）
        for (const m of w.inbox) if (m.type === 'event' && !m.done) m.done = true;
        NX.Season.advanceWeek(w); Nn().newSeason(w, r); N._seasonEndDone = false; save();
      } else {
        for (const m of w.inbox) if (m.type === 'event' && !m.done) m.done = true;
        NX.Season.advanceWeek(w);
      }
      await NX.UI.saveNow(true).catch(() => {});
    } catch (e) { console.error(e); toast('推进失败：' + e.message, 'bad'); } finally { busy(false); }
    go('national', { tab: App.params.tab || 'home' });
  }
  Screens.national = (params) => {
    const w = App.w; if (!w || !w.nation) return go('menu');
    const N = w.nation; const me = Nn().BY[N.code]; const tab = params.tab || 'home';
    const shell = h('div', { class: 'career' });
    const side = h('div', { class: 'side' }, h('div', { style: { fontSize: '28px', textAlign: 'center' } }, me.flag), h('div', { style: { textAlign: 'center', fontWeight: 800 } }, me.name), h('div', { class: 'hint', style: { textAlign: 'center' } }, Nn().ROLES[N.role]),
      TABS.map(([k, l]) => h('div', { class: 'navi' + (tab === k ? ' on' : ''), onclick: () => go('national', { tab: k }) }, l)),
      h('div', { class: 'navi', onclick: () => NX.Universe.browser(w) }, '🌐 浏览器'), h('div', { class: 'navi', onclick: () => NX.Games.open(w) }, '🎮 Nexus Games'), h('div', { class: 'navi', onclick: () => NX.Universe.career(w) }, '👤 个人生涯'), h('div', { class: 'navi', onclick: () => { const ys = Object.keys(w.awards || {}); if (ys.length) NX.Universe.ceremony(w, +ys.sort().pop()); else toast('赛季结束时举行颁奖典礼'); } }, '🏆 颁奖典礼'),
      h('div', { class: 'navi', onclick: () => go('menu') }, '← 主菜单'));
    const p = pending(w);
    const top = h('div', { class: 'row between topbar' }, h('div', null, h('b', null, `${w.year} 赛季 · 第 ${Math.min(w.week, NX.Season.LEAGUE_WEEKS)} 周`), h('span', { class: 'dim' }, `　世界排名 #${Nn().rankOf(w, N.code)} · 协会资金 ${U.money(N.money)} · 声望 ${Math.round(N.rep)}`)),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => NX.UI.saveNow() }, '💾 保存'), h('button', { class: 'btn primary', onclick: () => advance(w) }, p ? (p === 'tour-ai' ? '模拟本轮其他比赛 ▶' : '先进行国家队比赛') : w.week > NX.Season.LEAGUE_WEEKS ? '进入赛季末赛事 ▶' : '推进一周 ▶')));
    const main = h('div', { class: 'main col' }, top, (TABS_IMPL[tab] || TABS_IMPL.home)(w, N));
    shell.append(side, main);
    return shell;
  };
  const pl = (w, id) => w.players[id];
  const row = (w, p, extra) => h('tr', { class: 'click', onclick: () => NX.UI.showPlayer(p, w) }, h('td', null, p.flag + ' ', h('b', null, p.name), p.nat2 ? h('span', { class: 'tag', title: '双重国籍' }, '双籍 ' + p.nat + '/' + p.nat2) : null), h('td', null, p.pos), h('td', null, NX.UI.ovrBadge ? NX.UI.ovrBadge(p.ovr) : p.ovr), h('td', null, p.age), h('td', null, p.club && w.clubs[p.club] ? w.clubs[p.club].name : '自由球员'), h('td', null, p.caps || 0), h('td', null, p.injury > 0 ? h('span', { class: 'bad' }, `伤 ${p.injury} 周`) : '健康'), extra || null);
  const TABS_IMPL = {
    home(w, N) {
      const p = pending(w); const box = h('div', { class: 'col' });
      if (p && p !== 'tour-ai') box.append(h('div', { class: 'panel col', style: { border: '1px solid var(--cyan)' } }, h('h3', null, `本周比赛：${Nn().COMP[p.comp].short}${p.stage ? ' · ' + p.stage : ''}`), h('div', { style: { fontSize: '18px' } }, `${Nn().BY[p.home].flag} ${Nn().BY[p.home].name}  vs  ${Nn().BY[p.away].name} ${Nn().BY[p.away].flag}`), h('div', { class: 'hint' }, Nn().COMP[p.comp].name),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => playMatch(w, p, true) }, '⚽ 亲自执教这场比赛'), h('button', { class: 'btn', onclick: () => { playMatch(w, p, false); go('national', { tab: 'home' }); } }, '快速模拟'))));
      if (N.tournament) { const T = N.tournament; box.append(h('div', { class: 'panel col' }, h('h3', null, `${T.name}${T.done ? '（已结束）' : ''}`), T.groups.map((g, i) => h('table', { class: 't' }, h('thead', null, h('tr', null, ['小组 ' + String.fromCharCode(65 + i), '赛', '胜', '平', '负', '进', '失', '分'].map(x => h('th', { class: 'nosort' }, x)))), h('tbody', null, Nn().standings(T.tables[i]).map(r => h('tr', { style: { fontWeight: r.code === N.code ? 800 : 400 } }, h('td', null, Nn().BY[r.code].flag + ' ' + Nn().BY[r.code].name), h('td', null, r.p), h('td', null, r.w), h('td', null, r.d), h('td', null, r.l), h('td', null, r.gf), h('td', null, r.ga), h('td', null, r.pts)))))), T.ko.length && !T.done ? h('div', null, `${T.koRound}：` + T.ko.map(([a, b]) => `${Nn().BY[a].name} vs ${Nn().BY[b].name}`).join('；')) : null, T.done ? h('div', { class: 'good' }, `冠军：${Nn().BY[T.champion].flag} ${Nn().BY[T.champion].name}${T.inIt ? ' · 我们的成绩：' + T.placing : ''}`) : null, h('div', { class: 'hint' }, T.log.slice(-6).join(' · ')))); }
      const S = N.stats;
      box.append(h('div', { class: 'row wrap' },
        h('div', { class: 'panel col grow' }, h('h3', null, '国家队'), h('div', null, `大名单 ${N.squad.length} 人 · 预估首发实力 ${Nn().strengthOf(w, N.squad).toFixed(1)}`), h('div', null, `战绩 ${S.played} 场 ${S.won} 胜 ${S.drawn} 平 ${S.lost} 负 · 进 ${S.gf} 失 ${S.ga}`), h('div', null, '荣誉：' + (N.trophies.length ? N.trophies.map(t => `${t.y} ${t.comp}`).join('、') : '暂无') + `（历史：${me(N).honours}）`)),
        h('div', { class: 'panel col grow' }, h('h3', null, '近期结果'), N.results.slice(0, 6).map(r => h('div', { class: r.gf > r.ga ? 'good' : r.gf < r.ga ? 'bad' : '' }, `${Nn().COMP[r.comp].short}${r.stage ? '·' + r.stage : ''} ${r.home ? 'vs' : '@'} ${Nn().BY[r.opp].name} ${r.gf}-${r.ga}`)), N.results.length ? null : h('div', { class: 'dim' }, '还没有比赛')),
        h('div', { class: 'panel col grow' }, h('h3', null, '支持机构任务'), N.tasks.map(t => h('div', { class: t.done ? 'good' : '' }, `${'★'.repeat(t.stars)} ${t.name}（${t.org}，奖励 ${U.money(t.reward)}）${t.done ? ' ✓' : ''}`)))));
      box.append(h('div', { class: 'panel' }, h('h3', null, '本赛季国际比赛日'), h('div', { class: 'row wrap' }, N.fixtures.slice().sort((a, b) => a.week - b.week).map(f => h('span', { class: 'tag' + (f.done ? '' : ' warn') }, `W${f.week} ${Nn().COMP[f.comp].short} ${f.home === N.code ? 'vs' : '@'} ${Nn().BY[f.home === N.code ? f.away : f.home].name}${f.done ? ` ${f.score[0]}-${f.score[1]}` : ''}`))), h('div', { class: 'hint' }, `赛季末：${Nn().isWC(w.year) ? '世界杯正赛' : Nn().isCont(w.year) ? Nn().COMP[Nn().CONT[me(N).conf]].short + '正赛' : '无成年正赛'}${w.year % 2 === 1 ? ' · U20 世界杯' : ''}${w.year % 4 === 0 ? ' · 奥运会' : ''}`)));
      return box;
    },
    squad(w, N) {
      const box = h('div', { class: 'col' }); const { r, save } = NX.World.rngOf(w);
      box.append(h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', onclick: () => { Nn().autoCallup(w); save(); toast('已按员工建议生成 26 人名单'); go('national', { tab: 'squad' }); } }, '自动征召建议'), h('span', { class: 'hint' }, `大名单 ${N.squad.length}/26 · 正式比赛注册 23 人（简化）· 队长：${N.captain ? pl(w, N.captain).name : '未指定'}`)));
      const head = ['球员', '位置', '评分', '年龄', '俱乐部', '出场', '状态', ''];
      box.append(h('h3', null, '大名单'), h('table', { class: 't' }, h('thead', null, h('tr', null, head.map(x => h('th', { class: 'nosort' }, x)))), h('tbody', null, N.squad.map(id => pl(w, id)).filter(Boolean).sort((a, b) => M.POS.indexOf(a.pos) - M.POS.indexOf(b.pos)).map(p => row(w, p, h('td', null, h('button', { class: 'btn sm ghost', onclick: e => { e.stopPropagation(); Nn().drop(w, p.id); save(); go('national', { tab: 'squad' }); } }, '移出'), h('button', { class: 'btn sm', onclick: e => { e.stopPropagation(); N.captain = p.id; save(); go('national', { tab: 'squad' }); } }, N.captain === p.id ? '©' : '设为队长')))))));
      const cands = Nn().pool(w, N.code).filter(p => !N.squad.includes(p.id) && p.age >= 17).sort((a, b) => b.ovr - a.ovr).slice(0, 40);
      box.append(h('h3', null, '可征召球员（具备参赛资格）'), h('table', { class: 't' }, h('thead', null, h('tr', null, head.map(x => h('th', { class: 'nosort' }, x)))), h('tbody', null, cands.map(p => row(w, p, h('td', null, N.retiredNT[p.id] ? h('button', { class: 'btn sm', onclick: e => { e.stopPropagation(); const x = Nn().comeback(w, p.id, r); save(); toast(x.ok ? x.msg : x.why, x.ok ? 'good' : 'bad'); go('national', { tab: 'squad' }); } }, '劝说复出') : h('button', { class: 'btn sm primary', onclick: e => { e.stopPropagation(); const x = Nn().callUp(w, p.id, r); save(); toast(x.ok ? (x.warn || '已征召') : x.why, x.ok ? (x.warn ? '' : 'good') : 'bad'); if (x.warn) modal(h('div', null, x.warn), { title: '俱乐部交涉' }); go('national', { tab: 'squad' }); } }, '征召')))))));
      const dual = Object.values(w.players).filter(p => p.nat2 && [p.nat, p.nat2].includes(N.code) && !p.retired && p.ovr >= 55).sort((a, b) => b.ovr - a.ovr).slice(0, 15);
      if (dual.length) box.append(h('h3', null, '双重国籍球员（正式邮件 + 面谈介绍国家队计划；不能用钱购买）'), h('table', { class: 't' }, h('tbody', null, dual.map(p => row(w, p, h('td', null, p.natChoice ? h('span', { class: p.natChoice === N.code ? 'good' : 'bad' }, `已选择 ${Nn().BY[p.natChoice] ? Nn().BY[p.natChoice].name : p.natChoice}`) : h('div', { class: 'row' }, [['plan', '介绍长期计划'], ['starter', '承诺主力位置'], ['family', '家庭与文化纽带']].map(([k, l]) => h('button', { class: 'btn sm', onclick: e => { e.stopPropagation(); const x = Nn().persuade(w, p.id, r, k); save(); toast(x.ok ? x.msg : x.why, x.ok ? 'good' : 'bad'); go('national', { tab: 'squad' }); } }, l)))))))));
      return box;
    },
    youth(w, N) {
      const box = h('div', { class: 'col' }); const { save } = NX.World.rngOf(w);
      box.append(h('button', { class: 'btn', onclick: () => { Nn().youthAuto(w); save(); go('national', { tab: 'youth' }); } }, '自动生成青年队名单'));
      for (const [k, l] of [['u23', 'U23 国家队（奥运会）'], ['u20', 'U20 国家队'], ['u17', 'U17 国家队']]) box.append(h('h3', null, `${l} · 预估实力 ${Nn().strengthOf(w, N[k]).toFixed(1)}`), h('table', { class: 't' }, h('tbody', null, N[k].map(id => pl(w, id)).filter(Boolean).slice(0, 23).map(p => row(w, p, h('td', null, `潜力 ${N.proj.data.lv >= 1 ? p.pot : Math.max(p.ovr, p.pot - 6) + '-' + Math.min(99, p.pot + 6)}`))))));
      box.append(h('div', { class: 'hint' }, '青年赛事采用快速模拟（不使用完整比赛引擎）。'));
      return box;
    },
    fixtures(w, N) {
      const box = h('div', { class: 'col' });
      box.append(h('div', { class: 'hint' }, '所有赛事均为架空简化赛制（不是真实赛事规则的复刻）：', Object.values(Nn().COMP).map(c => c.name).join('；')));
      for (const id of ['wcq', 'nl']) { const C = N.comps[id]; if (!C) continue; box.append(h('h3', null, Nn().COMP[id].name), h('table', { class: 't' }, h('tbody', null, Nn().standings(C.table).map((r, i) => h('tr', { style: { fontWeight: r.code === N.code ? 800 : 400 } }, h('td', null, i + 1), h('td', null, Nn().BY[r.code].flag + ' ' + Nn().BY[r.code].name), h('td', null, `${r.p} 赛 ${r.w}-${r.d}-${r.l}`), h('td', null, `${r.gf}:${r.ga}`), h('td', null, r.pts + ' 分')))))); }
      box.append(h('h3', null, '国家队历史'), N.history.length ? N.history.slice().reverse().map(x => h('div', null, `${x.y} ${x.comp}：${x.placing}`)) : h('div', { class: 'dim' }, '暂无'));
      box.append(h('h3', null, '全部结果'), N.results.slice(0, 40).map(r => h('div', null, `${r.y} W${r.wk} ${Nn().COMP[r.comp].short}${r.stage ? '·' + r.stage : ''} ${r.home ? 'vs' : '@'} ${Nn().BY[r.opp].name} ${r.gf}-${r.ga}`)));
      return box;
    },
    rank(w, N) { return h('table', { class: 't' }, h('thead', null, h('tr', null, ['排名', '国家', '洲', '积分'].map(x => h('th', { class: 'nosort' }, x)))), h('tbody', null, Nn().rankList(w).map(r => h('tr', { style: { fontWeight: r.code === N.code ? 800 : 400 } }, h('td', null, r.rank), h('td', null, Nn().BY[r.code].flag + ' ' + Nn().BY[r.code].name), h('td', null, Nn().CONF_CN[Nn().BY[r.code].conf]), h('td', null, r.elo))))); },
    dev(w, N) {
      const { save } = NX.World.rngOf(w);
      const box = h('div', { class: 'col' }, h('div', { class: 'hint' }, '投资会逐年改善本国青年球员的数量、潜力与培养效率；不存在一次升级让全队变成 99 的捷径。低难度下建设更快、效果更明显。'));
      box.append(h('div', { class: 'grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '8px' } }, Nn().PROJECTS.map(([id, name, kind]) => { const P = N.proj[id]; return h('div', { class: 'panel col' }, h('b', null, `${name} · Lv${P.lv}/5`), h('div', { class: 'hint' }, Nn().PROJ_DESC[kind]), h('div', { class: 'row' }, Array.from({ length: 5 }, (_, i) => h('span', { style: { width: '18%', height: '6px', background: i < P.lv ? 'var(--cyan)' : '#223', marginRight: '2%' } }))),
        P.building ? h('div', { class: 'warn' }, `建设中：还需 ${P.building} 周`) : P.lv >= 5 ? h('div', { class: 'good' }, '已满级') : h('button', { class: 'btn sm primary', onclick: () => { const r = Nn().invest(w, id); save(); toast(r.ok ? `已投资 ${U.money(r.cost)}，${r.weeks} 周后完成` : r.why, r.ok ? 'good' : 'bad'); go('national', { tab: 'dev' }); } }, `投资 ${U.money(Nn().projCost(id, P.lv))}`)); })));
      box.append(h('h3', null, '本国青训产出记录'), N.youthGen.length ? N.youthGen.map(g => h('div', null, `${g.y} 赛季：新增 ${g.n} 名青年球员，平均潜力 ${g.potMean}，最高潜力 ${g.top}`)) : h('div', { class: 'dim' }, '每个赛季结束时产生新一代本国青年球员'));
      return box;
    },
    fin(w, N) {
      const box = h('div', { class: 'col' }); const { r, save } = NX.World.rngOf(w);
      const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
      const CN = { grant: '政府体育拨款', sponsor: '企业赞助', tickets: '国家队门票', prize: '国际赛事奖金', support: '支持机构任务', staff: '教练及员工工资', camp: '集训', travel: '国家队旅行与酒店', projects: '足球发展项目', community: '社区活动', equipment: '装备' };
      box.append(h('div', { class: 'row wrap' }, h('div', { class: 'panel col grow' }, h('h3', null, `本赛季收入 ${U.money(sum(N.fin.income))}`), Object.entries(N.fin.income).map(([k, v]) => h('div', null, `${CN[k] || k}：${U.money(v)}`))), h('div', { class: 'panel col grow' }, h('h3', null, `本赛季支出 ${U.money(sum(N.fin.expense))}`), Object.entries(N.fin.expense).map(([k, v]) => h('div', null, `${CN[k] || k}：${U.money(v)}`)))));
      box.append(h('h3', null, '支持机构（1–6 星任务）'), N.tasks.map(t => h('div', { class: 'panel row between' }, h('div', null, h('b', null, '★'.repeat(t.stars) + '☆'.repeat(6 - t.stars)), ` ${t.name}`, h('div', { class: 'hint' }, `${t.org} · 奖励 ${U.money(t.reward)} · 截止 ${t.until} 年`)), t.done ? h('span', { class: 'good' }, '已完成') : t.name.includes('社区') ? h('button', { class: 'btn sm', onclick: () => { const x = Nn().community(w); Nn().checkTasks(w); save(); toast(x.ok ? '社区足球活动举办成功' : x.why); go('national', { tab: 'fin' }); } }, '举办活动（€150k）') : h('span', { class: 'dim' }, '进行中'))));
      void r;
      return box;
    },
    staff(w, N) {
      const { save } = NX.World.rngOf(w);
      return h('div', { class: 'col' }, h('div', null, `你的职责：${Nn().ROLES[N.role]}`), h('div', { class: 'hint' }, '员工可以自动负责你不想管理的部门：'),
        [['callup', '国家队征召（每个比赛日前自动生成名单）'], ['dev', '足球发展项目（资金充足时自动投资）'], ['finance', '普通协会事务与差旅（始终自动）']].map(([k, l]) => h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: N.staffAuto[k] ? true : null, onchange: e => { N.staffAuto[k] = e.target.checked; save(); } }), l)),
        h('select', { onchange: e => { N.role = e.target.value; save(); go('national', { tab: 'staff' }); } }, Object.entries(Nn().ROLES).map(([k, l]) => h('option', { value: k, selected: N.role === k ? true : null }, '改为：' + l))));
    },
    inbox(w, N) {
      const msgs = w.inbox.filter(m => /^nt|^nat/.test(m.id));
      return h('div', { class: 'col' }, h('h3', null, '国家队事件'), N.events.slice(0, 20).map(e => h('div', null, `${e.y} W${e.wk} · ${e.title}`)), h('h3', null, '邮件'), msgs.slice(0, 40).map(m => h('div', { class: 'panel' }, h('b', null, m.title), h('div', { class: 'hint' }, m.body || ''))));
    },
  };
  const me = N => Nn().BY[N.code];
})(globalThis.NX = globalThis.NX || {});
