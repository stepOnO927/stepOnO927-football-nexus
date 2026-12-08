// 主菜单、新建世界、存档管理、设置、百科、荣誉殿堂、快速比赛、历史球队挑战
(function (NX) {
  'use strict';
  const { h, App, Screens, go, toast, modal, confirm, prompt, busy, nextFrame, Settings, saveSettings, ovrBadge, face, badge, dataTable, stat, skillChip } = NX.UI;
  const U = NX.U, M = NX.M;
  let menuAnim = null;
  function holoCanvas() {
    const c = h('canvas', { style: { position: 'absolute', inset: '40px', width: 'calc(100% - 80px)', height: 'calc(100% - 80px)' } });
    let t = 0;
    const lines = Array.from({ length: 7 }, (_, i) => ({ a: [Math.random(), Math.random()], b: [Math.random(), Math.random()], s: Math.random() }));
    const dots = Array.from({ length: 22 }, (_, i) => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .002, vy: (Math.random() - .5) * .002, team: i % 2 }));
    function frame() {
      if (!c.isConnected) return;
      menuAnim = requestAnimationFrame(frame);
      if (Settings.lowfx && t > 2) return;
      t++;
      const W = c.width = c.clientWidth, H = c.height = c.clientHeight, ctx = c.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      const px = W * .08, py = H * .14, pw = W * .84, ph = H * .62;
      ctx.save(); ctx.translate(W / 2, py + ph / 2); ctx.transform(1, 0, -0.25, 0.55, 0, 0); ctx.translate(-W / 2, -(py + ph / 2));
      ctx.strokeStyle = 'rgba(51,209,255,.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(px, py, pw, ph);
      ctx.beginPath(); ctx.moveTo(px + pw / 2, py); ctx.lineTo(px + pw / 2, py + ph); ctx.stroke();
      ctx.beginPath(); ctx.arc(px + pw / 2, py + ph / 2, ph * .14, 0, 7); ctx.stroke();
      ctx.strokeRect(px, py + ph * .22, pw * .15, ph * .56); ctx.strokeRect(px + pw * .85, py + ph * .22, pw * .15, ph * .56);
      for (const d of dots) { d.x += d.vx; d.y += d.vy; if (d.x < .02 || d.x > .98) d.vx *= -1; if (d.y < .03 || d.y > .97) d.vy *= -1; ctx.fillStyle = d.team ? '#ff4d5e' : '#33d1ff'; ctx.beginPath(); ctx.arc(px + d.x * pw, py + d.y * ph, 5, 0, 7); ctx.fill(); }
      for (const l of lines) { const k = (Math.sin(t / 60 + l.s * 6) + 1) / 2; ctx.strokeStyle = `rgba(255,200,69,${.15 + k * .5})`; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t; ctx.beginPath(); ctx.moveTo(px + l.a[0] * pw, py + l.a[1] * ph); ctx.quadraticCurveTo(px + pw / 2, py + ph * (l.s), px + l.b[0] * pw, py + l.b[1] * ph); ctx.stroke(); }
      ctx.setLineDash([]); ctx.restore();
    }
    setTimeout(frame, 30);
    return c;
  }
  Screens.menu = () => {
    if (menuAnim) cancelAnimationFrame(menuAnim);
    const items = [
      ['CLASSIC MODE — 经典模式', '经营你的俱乐部，执教你的国家队，建立属于你的足球王朝。', () => go('newworld')],
      ['继续生涯', '读取最近的存档', continueCareer],
      ['存档管理', '读取 · 重命名 · 复制 · 管理备份', () => go('saves')],
      ['传奇拍卖', '公开竞拍 / 密封报价 / 盲拍 · 本地多人', () => go('auctionSetup')],
      ['快速战术比赛', '直接进入 11v11 回合制对抗', () => go('quick')],
      ['历史球队挑战', '跨年代真实阵容正面交锋', () => go('quick', { history: true })],
      ['独立点球大战', '任选历史阵容，轮流主罚和扑救', () => go('quick', { penalties: true })],
      ['沙盒模式', '自定义资金、年龄、规则与难度', () => go('newworld', { mode: 'sandbox' })],
      ['足球百科', '真实球员库 · 技能机制 · 规则', () => go('encyclopedia')],
      ['荣誉殿堂', '冠军、奖项、传奇与纪录', () => go('hall')],
      ['比赛实验室', '开发者工具 · 16 个战术场景 / 20 个门将场景 · 检查器观察 AI', () => go('lab')],
      ['离线游玩', NX.Offline.badge(), NX.Offline.open],
      ...(NX.Account.configured ? [['退出登录', NX.Account.current().email, NX.AccountUI.logout]] : []),
      ['更新公告', `版本 ${NX.VERSION} · 版本历史 · 检查更新`, () => NX.Update.changelogModal()],
      ['设置', '画面效果、音效、动画速度', settingsModal],
    ];
    const ticker = h('div', { class: 'ticker' });
    NX.Save.list().then(list => {
      list = list.filter(save => save.kind !== 'backup');
      const last = list[0];
      ticker.appendChild(h('div', { class: 'panel' }, stat('真实年代版本', NX.REAL.players.length)));
      ticker.appendChild(h('div', { class: 'panel' }, stat('技能机制', Object.keys(NX.Skills.DEFS).length)));
      ticker.appendChild(h('div', { class: 'panel' }, stat('存档', list.length)));
      if (last) ticker.appendChild(h('div', { class: 'panel', style: { minWidth: '260px' } }, h('div', { class: 'kpi-l' }, '最近的世界'), h('div', { style: { fontWeight: 700 } }, last.club), h('div', { class: 'dim', style: { fontSize: '12px' } }, `${last.name} · ${last.year} 赛季第 ${last.week} 周`)));
    }).catch(() => ticker.appendChild(h('div', { class: 'panel warn' }, '暂时无法读取存档')));
    return h('div', { class: 'screen menu' },
      h('div', { class: 'menu-left' }, h('div', { class: 'logo' }, 'FOOTBALL', h('br'), 'NEXUS'), h('div', { class: 'logo-sub' }, 'GENESIS UPDATE · v' + NX.VERSION),
        items.map(([t, d, fn], i) => h('div', { class: 'menu-item', onclick: fn }, h('span', { class: 'n' }, String(i + 1).padStart(2, '0')), h('div', null, h('div', { class: 't' }, t), h('div', { class: 'd' }, d)))),
        h('div', { class: 'grow' }), h('div', { class: 'hint' }, 'BUILD YOUR CLUB · COMMAND YOUR TEAM · CREATE YOUR LEGACY')),
      h('div', { class: 'menu-right' }, h('div', { class: 'holo' }), holoCanvas(), h('div', { style: { position: 'absolute', left: '60px', top: '56px' } }, h('div', { class: 'mono cyan', style: { letterSpacing: '.3em', fontSize: '11px' } }, 'NEXUS WORLD ENGINE'), h('h1', { style: { fontSize: '26px', marginTop: '6px' } }, 'Build. Command. Conquer.')), ticker));
  };
  async function continueCareer() {
    try {
      const list = (await NX.Save.list()).filter(save => save.kind !== 'backup');
      if (!list.length) return toast('还没有存档，请先新建足球世界', 'bad');
      await loadSave(list[0].id);
    } catch (e) { toast('读取失败：' + e.message, 'bad'); }
  }
  async function loadSave(id) {
    const user = NX.Account.current()?.user;
    busy(true, '读取存档…', 0.3); await nextFrame();
    try {
      const { w, log, backupId, identityUpgrade } = await NX.Save.load(id);
      if (NX.Account.current()?.user !== user) return;
      App.w = w; App.saveId = id;
      if(w.settings.mode!=='sandbox')NX.Classic.prepare(w);
      go('career', { tab: 'home' });
      if(identityUpgrade&&(identityUpgrade.restored||identityUpgrade.added))toast('旧档兼容：补齐 '+identityUpgrade.restored+' 位真实球员身份，新增 '+identityUpgrade.added+' 位自由球员','good');
      if (log.length) { const m = w.market && w.market.migratedV2; modal(h('div', { class: 'col', style: { width: '460px' } }, h('div', null, `存档已从旧版本迁移到 ${NX.VERSION}（${log.join('，')}）。`), h('div', { class: 'good' }, '资金、阵容、合同、赛季进度与历史记录均已保留。'), m ? h('div', { class: 'hint' }, `世界中新增 ${m.made} 名市场人才、${m.realAdded} 名真实年代球员。`) : null, h('div', { class: 'hint' }, backupId ? '原始存档已自动备份，可在“存档管理 → 更新前自动备份”中恢复。' : '')), { title: '存档已更新' }); }
    } catch (e) {
      busy(false);
      modal(h('div', { class: 'col', style: { width: '460px' } }, h('div', { class: 'bad' }, '读取失败：' + e.message), h('div', { class: 'hint' }, '原始存档没有被修改或删除。你可以从备份恢复，或等待修复版本。'), h('div', { class: 'row' }, e.backupId ? h('button', { class: 'btn primary', onclick: async () => { const r = await NX.Save.restoreBackup(e.backupId); toast('已从备份恢复：' + r.name, 'good'); go('saves'); } }, '从备份恢复为新存档') : null, h('button', { class: 'btn', onclick: () => go('saves') }, '打开存档管理'))), { title: '存档读取失败' });
    } finally { busy(false); }
  }
  NX.UI.loadSave = loadSave;
  function settingsModal() {
    const tg = (k, label, hint) => h('label', { class: 'row', style: { padding: '6px 0' } }, h('input', { type: 'checkbox', checked: Settings[k] ? true : null, onchange: e => { Settings[k] = e.target.checked; saveSettings(); } }), h('span', null, label), hint ? h('span', { class: 'hint' }, hint) : null);
    modal(h('div', { class: 'col', style: { width: '440px' } },
      tg('lowfx', '低配置模式', '关闭所有动画、扫描线与过渡效果'), tg('particles', '背景粒子与数据流'), tg('sound', '音效'), tg('matchAnim', '比赛动画', '关闭后比赛直接显示结果位置'), tg('autosave', '每周自动存档'),
      h('label', { class: 'col' }, h('span', null, '比赛动画速度'), h('input', { type: 'range', min: 0.5, max: 3, step: 0.25, value: Settings.animSpeed, oninput: e => { Settings.animSpeed = +e.target.value; saveSettings(); } }))), { title: '设置' });
  }
  NX.UI.settingsModal = settingsModal;

  // ---------- 新建世界 ----------
  const MODES = [
    ['real', '真实豪门接管', '直接执掌真实俱乐部的经典年代阵容'], ['scratch', '白手起家', '创建原创俱乐部，从低级别联赛起步'], ['random', '随机俱乐部', '命运为你分配一家俱乐部'],
    ['fallen', '落魄豪门', '高声望，但背负债务、阵容老化'], ['capital', '资本帝国', '巨额资金，缺少底蕴与球迷'], ['youth', '青训奇迹', '顶级青训学院，一线队薄弱'], ['sandbox', '自定义沙盒', '自由设置资金、年龄、规则与难度'],
  ];
  Screens.newworld = (params) => {
    const st = { mode: params.mode || 'real', realClub: 'BAR', seed: String(Math.floor(Math.random() * 1e9)), name: '', difficulty: 'normal', custom: { name: 'NEXUS GENESIS FC', region: 'ENG', city: '', colors: ['#0b3d91', '#33d1ff'], stadium: '', culture: 'attack', style: 'balanced', money: 15e6 }, startTier: 3, moneyMult: 1, ageShift: 0, allowMultiEra: false, transferLimit: true, levelMult: 1 };
    const body = h('div', { class: 'col grow' });
    function opt() {
      body.innerHTML = '';
      const common = h('div', { class: 'grid g3' }, NX.UI.field('世界名称', h('input', { type: 'text', value: st.name, placeholder: '留空自动命名', oninput: e => st.name = e.target.value })), NX.UI.field('随机种子', h('input', { type: 'text', value: st.seed, oninput: e => st.seed = e.target.value }), '相同种子 + 相同版本 = 相同的初始世界'),
        NX.UI.field('整体难度', sel(...Object.entries(NX.Diff.PRESETS).map(([k, v]) => [k, v.name]))(st.diffPreset || 'standard', v => { st.diffPreset = v; st.difficulty = NX.Diff.PRESETS[v].matchAI; opt(); }), '控制成长、收入、成本、伤病等；生涯中可随时修改'),
        NX.UI.field('比赛 AI 难度', sel(['casual', '休闲'], ['normal', '普通'], ['hard', '困难'], ['expert', '专家'], ['legend', '传奇'])(st.difficulty, v => st.difficulty = v), '高难度提升 AI 决策质量，不增加隐藏属性'));
      body.appendChild(h('div', { class: 'panel' }, h('h3', null, '世界参数'), common,
        st.mode==='sandbox'?NX.UI.field('联赛体系', sel(['nexus', 'NEXUS 全球联赛'], ['spain', '西甲 / 西乙 · NEXUS'])(st.pyramid || 'nexus', v => { st.pyramid = v; st.realClub = 'BAR'; st.realEra = null; opt(); }), '沙盒保留原联赛选择。'):h('p',{class:'hint'},'欧洲五大联赛、中超及其他国内联赛 · 俱乐部、欧冠和国家队共用赛季日历。')));
      if (st.mode === 'real') {
        const grid = h('div', { class: 'grid g4' });
        const aliases={SHS:'申花',SHP:'上港 海港 SIPG',SCP:'葡体 里斯本竞技 Sporting',AJA:'阿贾克斯 Ajax',GZE:'广州队 恒大',SDT:'山东鲁能 泰山',DLY:'大连人 一方',TJT:'津门虎 泰达'};
        const filterCards=()=>{const q=(st.clubSearch||'').trim().toLowerCase();for(const el of grid.children)el.style.display=!q||el.dataset.search.toLowerCase().includes(q)?'':'none';};
        for (const k in NX.ClubArchive.clubs) { const C = NX.ClubArchive.clubs[k]; if ((st.pyramid === 'spain' && C.country !== 'ESP') || (st.clubCountry && C.country !== st.clubCountry)) continue; const n = NX.ClubArchive.roster(k,C.era).length; grid.appendChild(h('div', { class: 'facility', 'data-search': [k,C.name,C.latin,aliases[k]||''].join(' '), style: { cursor: 'pointer', borderColor: st.realClub === k ? 'var(--cyan)' : '' }, onclick: () => { st.realClub = k; st.realEra = null; opt(); } }, h('div', { class: 'row' }, badge({ id: k, name: C.name, colors: C.colors, short: k }, 34), h('div', null, h('b', null, C.name), h('div', { class: 'dim' }, `${C.identityOnly?'真实俱乐部 · 模拟阵容':C.mixed?'历史国脚混编':C.era+' 年代版'} · ${C.mixed?'跨年代资料':C.coachCn}`))), h('div', { class: 'hint' }, `${C.identityOnly?'模拟阵容（真实俱乐部）':n+' 名真实球员'} · ${C.formation} · ${NX.Tactics.TEMPLATES[C.template]?.name||'均衡'}`))); }
        filterCards();
        const eras = Object.values(NX.ClubArchive.eras).filter(e => e.club === st.realClub).sort((a,b)=>b.era-a.era);if(!eras.length&&NX.ClubArchive.clubs[st.realClub])eras.push(NX.ClubArchive.clubs[st.realClub]);
        const selected = NX.ClubArchive.club(st.realClub,st.realEra);
        body.appendChild(h('div', { class: 'panel' }, h('h3', null, '选择俱乐部与赛季'), h('p',{class:'hint'},'真实俱乐部：'+NX.ClubArchive.stats.identities+' 家（其中 '+NX.ClubArchive.stats.clubs+' 家有历史阵容） / '+NX.ClubArchive.stats.seasons+' 个真实赛季 / '+NX.ClubArchive.stats.mixedClubs+' 家历史国脚混编队'), NX.UI.field('搜索俱乐部',h('input',{type:'search',value:st.clubSearch||'',placeholder:'申花、海港、葡体、Ajax…',oninput:e=>{st.clubSearch=e.target.value;filterCards();}})), NX.UI.field('国家筛选',NX.UI.countryPicker([['','全部'],...Array.from(new Set(Object.values(NX.ClubArchive.clubs).map(c=>c.country))).sort().map(code=>[code,NX.Nation.BY[code]?.name||code,code])],st.clubCountry||'','历史俱乐部国家筛选',v=>{st.clubCountry=v;const candidates=Object.entries(NX.ClubArchive.clubs).filter(([,c])=>(!v||c.country===v)&&(st.pyramid!=='spain'||c.country==='ESP'));if(candidates.length&&!candidates.some(([k])=>k===st.realClub)){st.realClub=candidates[0][0];st.realEra=null;}opt();}).root), grid,
          NX.UI.field('赛季阵容', sel(...eras.map(e => [String(e.era), `${e.mixed?'历史国脚混编（跨年代）':(e.country==='CHN'?e.era:e.era - 1+'–'+e.era)+' · '+e.coachCn}`]))(String(selected.era), v => { st.realEra = Number(v); opt(); }), selected.challenge || ''), h('div', { class: 'hint', style: { marginTop: '8px' } }, '所选年代决定初始阵容、教练与战术特色。同一真实球员在同一世界中只保留一个年代版本，优先保留你所选阵容的版本。')));
      }
      if (st.mode === 'scratch') {
        const cu = st.custom;
        const regs = NX.Classic.top.map(([k,l])=>[k,l]);
        body.appendChild(h('div', { class: 'panel' }, h('h3', null, '创建你的俱乐部'), h('div', { class: 'grid g3' },
          NX.UI.field('俱乐部名称', h('input', { type: 'text', value: cu.name, oninput: e => cu.name = e.target.value })),
          NX.UI.field('国家/地区', sel(...regs)(cu.region, v => { cu.region = v; cu.city = ''; opt(); })),
          NX.UI.field('城市', sel(...NX.REGIONS[cu.region].cities.map(c => [c, c]))(cu.city || NX.REGIONS[cu.region].cities[0], v => cu.city = v)),
          NX.UI.field('主色', h('input', { type: 'color', value: cu.colors[0], oninput: e => cu.colors[0] = e.target.value })), NX.UI.field('副色', h('input', { type: 'color', value: cu.colors[1], oninput: e => cu.colors[1] = e.target.value })),
          NX.UI.field('主场名称', h('input', { type: 'text', value: cu.stadium, placeholder: '自动生成', oninput: e => cu.stadium = e.target.value })),
          NX.UI.field('初始资金', sel(['5000000', '€5M（硬核）'], ['15000000', '€15M（标准）'], ['40000000', '€40M（宽裕）'])(String(cu.money), v => cu.money = +v)),
          NX.UI.field('俱乐部文化', sel(...NX.World.CULTURES)(cu.culture, v => cu.culture = v)),
          NX.UI.field('战术倾向', sel(...Object.entries(NX.Tactics.TEMPLATES).map(([k, t]) => [k, t.name]))(cu.style, v => cu.style = v)),
          NX.UI.field('初始联赛等级', sel(['3', '丙级（推荐）'], ['2', '乙级'], ['1', '甲级'], ['0', '超级联赛'])(String(st.startTier), v => st.startTier = +v)))));
      }
      if (st.mode === 'sandbox') {
        body.appendChild(h('div', { class: 'panel' }, h('h3', null, '沙盒规则'), h('div', { class: 'grid g3' },
          NX.UI.field('你的初始资金倍率', h('input', { type: 'number', value: st.moneyMult, step: 0.5, min: 0.1, max: 50, oninput: e => st.moneyMult = +e.target.value })),
          NX.UI.field('球员年龄偏移', h('input', { type: 'number', value: st.ageShift, min: -6, max: 6, oninput: e => st.ageShift = +e.target.value }), '正数 = 世界更老'),
          NX.UI.field('原创球员整体水平倍率', h('input', { type: 'number', value: st.levelMult, step: 0.05, min: 0.7, max: 1.25, oninput: e => st.levelMult = +e.target.value })),
          NX.UI.field('起始联赛', sel(['0', '超级联赛'], ['1', '甲级'], ['2', '乙级'], ['3', '丙级'])(String(st.startTier === 3 ? 1 : st.startTier), v => st.startTier = +v)),
          h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: st.allowMultiEra ? true : null, onchange: e => st.allowMultiEra = e.target.checked }), '允许同一球员多个年代版本共存'),
          h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: st.transferLimit ? true : null, onchange: e => st.transferLimit = e.target.checked }), '启用转会窗口限制'))));
      }
      body.appendChild(h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn lg primary', onclick: e => create(e.currentTarget) }, '生成世界 ▶')));
    }
    async function create(btn) {
      const user = NX.Account.current()?.user;
      busy(true, '正在生成足球世界…', 0.2); await nextFrame(); await nextFrame();
      try {
        const settings = { mode: st.mode, difficulty: st.difficulty, diffPreset: st.diffPreset || 'standard', realClub: st.realClub, realEra: st.realEra, pyramid: st.pyramid, custom: st.custom, startTier: st.startTier, moneyMult: st.mode === 'sandbox' ? st.moneyMult : 1, ageShift: st.ageShift, allowMultiEra: st.mode === 'sandbox' && st.allowMultiEra, transferLimit: st.mode === 'sandbox' ? st.transferLimit : true, levelMult: st.mode === 'sandbox' ? st.levelMult : 1 };
        if (st.mode === 'scratch' && !st.custom.city) st.custom.city = NX.REGIONS[st.custom.region].cities[0];
        settings.classic=st.mode!=='sandbox';
        const year=settings.classic&&st.mode==='real'?(st.realEra||NX.ClubArchive.club(st.realClub).era):undefined;
        const w = NX.World.create({ seed: st.seed, year, name: st.name || undefined, settings, now: Date.now() });
        busy(true, '写入存档…', 0.8); await nextFrame();
        if (NX.Account.current()?.user !== user) return;
        const rec = await NX.Save.save(w, null, w.name);
        App.w = w; App.saveId = rec.id;
        if (rec.syncPending) toast('已保存在当前浏览器，联网后同步');
        go('career', { tab: 'home' });
      } catch (e) { console.error(e); toast('生成失败：' + e.message, 'bad'); } finally { busy(false); }
    }
    opt();
    return h('div', { class: 'screen', style: { padding: '24px 32px', gap: '20px' } },
      h('div', { class: 'col', style: { width: '300px' } }, h('button', { class: 'btn ghost', onclick: () => go('menu'), style: { alignSelf: 'flex-start' } }, '← 主菜单'), h('h2', null, '新建足球世界'),
        MODES.map(([k, t, d]) => h('div', { class: 'menu-item', style: { borderColor: st.mode === k ? 'var(--cyan)' : '', background: st.mode === k ? 'rgba(51,209,255,.1)' : '' }, onclick: () => go('newworld', { mode: k }) }, h('div', null, h('div', { class: 't', style: { fontSize: '15px' } }, t), h('div', { class: 'd' }, d))))),
      h('div', { class: 'col grow scroll', style: { overflow: 'auto' } }, body));
  };
  function sel(...opts) { return (val, on) => { const s = h('select', { onchange: e => on(e.target.value) }, opts.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) ? true : null }, l))); return s; }; }
  NX.UI.sel = sel;

  // ---------- 存档管理 ----------
  Screens.saves = () => {
    const box = h('div', { class: 'col' });
    async function action(run) {
      try { await run(); } catch (error) { toast('存档操作失败：' + error.message, 'bad'); }
    }
    async function load() {
      box.innerHTML = '';
      let list = [];
      try { list = await NX.Save.list(); } catch (e) { box.appendChild(h('div', { class: 'bad' }, '无法读取存档：' + e.message)); return; }
      const backups = list.filter(s => s.kind === 'backup'); list = list.filter(s => s.kind !== 'backup');
      if (!list.length) box.appendChild(h('div', { class: 'dim' }, '暂无存档'));
      if (list.some(s => (s.saveVersion || 0) < NX.SAVE_VERSION)) box.appendChild(h('div', { class: 'panel hint' }, `部分存档来自旧版本（存档格式低于 v${NX.SAVE_VERSION}）。读取时会先自动备份原始存档，再迁移到新版本；迁移失败时原始存档保持不变。`));
      for (const s of list) {
        box.appendChild(h('div', { class: 'panel row' }, h('div', { class: 'grow' }, h('b', null, s.name), h('div', { class: 'dim', style: { fontSize: '12px' } }, `${s.club} · ${s.year} 赛季第 ${s.week} 周 · ${s.kind === 'auto' ? '自动存档' : '手动存档'} · ${new Date(s.updated).toLocaleString()} · ${(s.size / 1024 / 1024).toFixed(2)}MB${s.syncPending ? ' · 等待云同步' : ''} · 存档版本 v${s.saveVersion} / 游戏 ${s.version}`)),
          h('button', { class: 'btn primary sm', onclick: () => loadSave(s.id) }, '读取'),
          h('button', { class: 'btn sm', onclick: () => action(async () => { const n = await prompt('新名称', s.name); if (n) { await NX.Save.rename(s.id, n); load(); } }) }, '重命名'),
          h('button', { class: 'btn sm', onclick: () => action(async () => { await NX.Save.copy(s.id); toast('已复制'); load(); }) }, '复制'),
          h('button', { class: 'btn danger sm', onclick: () => action(async () => { if (await confirm(`确定删除存档「${s.name}」？此操作不可撤销。`, '删除', true)) { await NX.Save.remove(s.id); toast('已删除'); load(); } }) }, '删除')));
      }
      if (backups.length) {
        box.appendChild(h('h3', null, `更新前自动备份（${backups.length}）`));
        box.appendChild(h('div', { class: 'hint' }, '每次用新版本读取旧存档前自动生成，内容与原始存档完全相同。“恢复”会创建一份新存档，不会覆盖现有存档。'));
        for (const s of backups) box.appendChild(h('div', { class: 'panel row' }, h('div', { class: 'grow' }, h('b', null, s.name), h('div', { class: 'dim', style: { fontSize: '12px' } }, `${s.club} · ${s.year} 赛季第 ${s.week} 周 · 备份于 ${new Date(s.backupAt || s.updated).toLocaleString()}`)),
          h('button', { class: 'btn primary sm', onclick: () => action(async () => { const r = await NX.Save.restoreBackup(s.id); toast('已恢复为新存档：' + r.name, 'good'); load(); }) }, '恢复为新存档'),
          h('button', { class: 'btn danger sm', onclick: () => action(async () => { if (await confirm(`删除这份备份？原始存档不受影响。`, '删除备份', true)) { await NX.Save.remove(s.id); load(); } }) }, '删除备份')));
      }
    }
    load();
    return h('div', { class: 'screen col', style: { padding: '24px 32px', overflow: 'auto' } }, h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => go('menu') }, '← 主菜单'), h('h2', { class: 'grow' }, NX.Account.configured ? '账号存档' : '本机存档')), box);
  };

  // ---------- 快速比赛 / 历史挑战 ----------
  function buildHistoryTeam(key, w) {
    const C = NX.ClubArchive.eras[key];
    const rng = new NX.RNG('hist:' + key);
    const club = { id: 'h_' + key, name: `${C.name} ${C.era}`, short: C.club, colors: C.colors, squad: [], formation: C.formation, tactics: NX.Tactics.fromTemplate(C.template), staff: {}, facilities: { training: 1, youth: 1 } };
    for (const e of NX.ClubArchive.activeRoster(C.club,C.era)) { const p = NX.World.makeReal(w, rng, e); p.club = null; club.squad.push(p.id); }
    const need = ['GK', 'CB', 'CB', 'LB', 'RB', 'CM', 'CM', 'ST', 'LW', 'RW'];
    for (const pos of need) if (club.squad.filter(id => w.players[id].pos === pos).length === 0) { const p = NX.World.genPlayer(w, rng, { pos, ovr: 72, age: 27 }); p.filler = true; club.squad.push(p.id); }
    NX.Club.autoLineup(w, club);
    return club;
  }
  Screens.quick = (params) => {
    const hist = !!params.history || !!params.penalties;
    const title = params.penalties ? '独立点球大战' : hist ? '历史球队挑战' : '快速战术比赛';
    const w = { players: {}, nextId: 1, year: 2026, _names: new Set(), settings: {}, clubs: {} };
    let options = [];
    if (hist) options = Object.entries(NX.ClubArchive.eras).map(([key, e]) => ({ key, label: `${e.name} ${e.era - 1}–${e.era}` }));
    else { const qw = NX.World.create({ seed: 'quick-' + (params.seed || 'nexus'), settings: { mode: 'random' } }); Object.assign(w, qw); options = Object.values(qw.clubs).sort((a, b) => NX.Club.strength(qw, b) - NX.Club.strength(qw, a)).map(c => ({ key: c.id, label: `${c.name}（${NX.Club.strength(qw, c)}）` })); }
    const st = { a: options[0].key, b: options[1].key, ctrlA: 'human', ctrlB: 'ai', diff: 'normal', knockout: false };
    const pick = (k, v) => st[k] = v;
    const optEls = options.map(o => [o.key, o.label]);
    return h('div', { class: 'screen col', style: { padding: '24px 32px', gap: '16px', overflow: 'auto' } },
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => go('menu') }, '← 主菜单'), h('h2', null, title)),
      hist ? h('div', { class: 'hint' }, '可选择同一俱乐部的不同时代，同一球员可以代表各自年代的阵容。') : null,
      h('div', { class: 'panel grid g2' },
        h('div', { class: 'col' }, h('h3', null, '主队'), sel(...optEls)(st.a, v => pick('a', v)), sel(['human', '玩家控制'], ['key', '关键回合接管'], ['ai', 'AI 控制'])(st.ctrlA, v => pick('ctrlA', v))),
        h('div', { class: 'col' }, h('h3', null, '客队'), sel(...optEls)(st.b, v => pick('b', v)), sel(['ai', 'AI 控制'], ['human', '玩家2（本地双人）'], ['key', '关键回合接管'])(st.ctrlB, v => pick('ctrlB', v)))),
      h('div', { class: 'panel row wrap' }, h('span', null, 'AI 难度'), sel(['casual', '休闲'], ['normal', '普通'], ['hard', '困难'], ['expert', '专家'], ['legend', '传奇'])(st.diff, v => pick('diff', v)), params.penalties ? null : h('label', { class: 'row' }, h('input', { type: 'checkbox', onchange: e => st.knockout = e.target.checked }), '淘汰赛（平局进入加时与点球大战）')),
      h('div', null, h('button', { class: 'btn lg primary', onclick: () => {
        if (st.a === st.b) return toast('请选择两支不同的球队', 'bad');
        let A, B;
        if (hist) { A = buildHistoryTeam(st.a, w); B = buildHistoryTeam(st.b, w); }
        else { A = w.clubs[st.a]; B = w.clubs[st.b]; }
        const spec = { home: NX.Club.teamSpec(w, A, st.ctrlA), away: NX.Club.teamSpec(w, B, st.ctrlB), seed: 'q' + Date.now(), difficulty: st.diff, knockout: st.knockout || !!params.penalties, penaltiesOnly: !!params.penalties, neutral: !!params.penalties };
        go('match', { spec, world: w, back: () => go('quick', params), title });
      } }, '进入比赛 ▶')));
  };

  // ---------- 百科 ----------
  Screens.encyclopedia = (params) => {
    const tab = params.tab || 'real';
    const tabs = [['real', '真实球员库'], ['skills', '技能机制'], ['rules', '规则与行动点'], ['rarity', '稀有度'], ['formations', '阵型战术']];
    let body;
    if (tab === 'real') {
      const rows = NX.REAL.players.map(e => ({ e, name: e.cn, latin: e.latin, year: e.year, club: (NX.REAL.CLUBS[e.club] || {}).name || NX.REAL.OTHER[e.club] || e.club, pos: e.pos, nat: (NX.REAL.NAT[e.nat] || [e.nat])[0], avg: Math.round(e.attrs.reduce((a, b) => a + b, 0) / 6), skill: e.skill ? NX.Skills.get(e.skill).name : '—' }));
      body = h('div', { class: 'col' }, h('div', { class: 'hint' }, `共 ${rows.length} 个年代版本（均为 1995 年及以后的赛季）。其中 ${NX.REAL.players.filter(e => e.verified).length} 个已与维基百科对应赛季的阵容名单核对（标记“已核对”，可点击查看来源），其余仍标记“待核对”。六项数值是游戏设计数值，不是真实统计数据。`),
        dataTable({ rows, per: 25, text: r => r.name + r.latin + r.club, columns: [{ key: 'name', label: '球员', render: r => h('span', null, r.name, h('span', { class: 'dim' }, ' ' + r.latin)) }, { key: 'year', label: '版本赛季' }, { key: 'club', label: '该赛季俱乐部' }, { key: 'pos', label: '位置' }, { key: 'nat', label: '国籍' }, { key: 'avg', label: '六维均值(设计值)' }, { key: 'skill', label: '独家技能' }, { key: 'v', label: '核对', val: r => (r.e.verified ? 1 : 0), render: r => r.e.verified ? h('a', { class: 'tag good', href: r.e.source, target: '_blank', rel: 'noopener' }, '已核对') : h('span', { class: 'tag warn' }, '待核对') }] }));
    } else if (tab === 'skills') {
      const rows = Object.values(NX.Skills.DEFS).map(d => ({ d, name: d.name, cat: NX.Skills.CAT_CN[d.cat], src: d.real ? '真实球员' : d.trait ? '普通特性' : d.bond ? '羁绊' : '原创机制', desc: d.desc, counter: NX.Skills.COUNTER_CN[d.counter] }));
      body = h('div', { class: 'col' }, h('div', { class: 'hint' }, `共 ${rows.length} 种技能定义：24 种真实球员独家技能 + ${NX.Skills.ORIG_COUNT} 种原创机制 + 16 种普通特性 + 6 种羁绊技能。每个技能的数值都由比赛引擎在计算成功率时实时读取。`),
        dataTable({ rows, per: 20, text: r => r.name + r.desc, columns: [{ key: 'name', label: '技能', render: r => skillChip(r.d.id) }, { key: 'src', label: '来源' }, { key: 'cat', label: '类型' }, { key: 'desc', label: '效果', render: r => h('span', { style: { whiteSpace: 'normal' } }, r.desc) }, { key: 'counter', label: '反制', render: r => h('span', { class: 'hint', style: { whiteSpace: 'normal' } }, r.counter) }] }));
    } else if (tab === 'rules') {
      body = h('div', { class: 'grid g2' }, h('div', { class: 'panel' }, h('h3', null, '行动点（AP）'), h('table', { class: 't' }, h('tbody', null, [['移动 / 无球跑位 / 带球', '1（同一人连续带球每次额外+1，最多+2）'], ['短传（≤25米）', '1'], ['长传 / 直塞 / 传中', '2'], ['盘带突破', '2'], ['射门', '3'], ['头球（接传中后）', '2'], ['撞墙配合（羁绊搭档）', '2'], ['独家技能', '按技能定义'], ['每回合基础', '进攻 6 AP；防守反应点 1（高位逼抢+1）；防守阶段 3 DP']].map(([a, b]) => h('tr', null, h('td', null, a), h('td', null, b)))))),
        h('div', { class: 'panel' }, h('h3', null, '回合流程'), h('div', { class: 'hint', style: { lineHeight: 1.8 } }, '① 进攻方用 AP 行动，每个行动前可看到预估成功率与对手可能的反应。', h('br'), '② 防守方在对方回合中自动使用“反应点”进行拦截、封堵、上抢（玩家可设置反应策略）。', h('br'), '③ 进攻回合结束后，防守方获得防守阶段：移动、盯人、逼抢持球人。', h('br'), '④ 每回合消耗比赛时间（约 1-2 分钟），连续无推进会被判定控球停滞并扣除 AP。', h('br'), '⑤ 已实现：进球、越位、界外球、角球、球门球、任意球、点球、黄红牌、犯规、换人（5人）、伤病、补时、加时、点球大战。')));
    } else if (tab === 'rarity') {
      body = h('div', { class: 'panel' }, h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, '等级'), h('th', null, '初始评分'), h('th', null, '说明'))), h('tbody', null, [['COMMON 普通', '40–64', ''], ['ELITE 精英', '65–79', '可能拥有普通特性'], ['MASTER 大师', '80–89', '必定拥有独家技能'], ['WORLD CLASS 世界级', '90–94', '两项独家技能'], ['LEGEND 传奇', '95–97', ''], ['MYTHIC 神话', '98–99', ''], ['TRANSCENDENT 超越', '100+', '仅特殊模式（第一阶段未开放）']].map(r => h('tr', null, r.map(x => h('td', null, x)))))));
    } else {
      body = h('div', { class: 'grid g2' }, h('div', { class: 'panel' }, h('h3', null, '阵型'), h('div', { class: 'row wrap' }, Object.keys(NX.FORMATIONS).map(f => h('span', { class: 'tag' }, f)), h('span', { class: 'tag' }, '自定义阵型（阵容编辑器中拖动站位后保存）'))), h('div', { class: 'panel' }, h('h3', null, '历史战术模板'), Object.values(NX.Tactics.TEMPLATES).map(t => h('div', { class: 'hint' }, `${t.name}：防线${t.line} 宽度${t.width} 逼抢${t.press} 节奏${t.tempo} ${t.passing === 'short' ? '短传' : t.passing === 'long' ? '长传' : '混合'}${t.counter ? ' 反击' : ''} ${t.marking === 'man' ? '人盯人' : '区域防守'}`))));
    }
    return h('div', { class: 'screen col', style: { padding: '24px 32px', overflow: 'auto' } }, h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => go('menu') }, '← 主菜单'), h('h2', null, '足球百科')), h('div', { class: 'tabs' }, tabs.map(([k, l]) => h('div', { class: 'tb' + (k === tab ? ' on' : ''), onclick: () => go('encyclopedia', { tab: k }) }, l))), body);
  };

  // ---------- 荣誉殿堂 ----------
  function hallContent(w) {
    if (!w) return h('div', { class: 'dim' }, '请先读取一个存档。');
    const seasons = w.history.seasons.slice().reverse();
    const nm = id => (w.clubs[id] || {}).name || '—';
    const pn = a => (a ? `${a.name}（${a.v}）` : '—');
    const rec = w.history.records;
    return h('div', { class: 'col' },
      h('div', { class: 'grid g4' }, h('div', { class: 'panel' }, stat('已完成赛季', seasons.length)), h('div', { class: 'panel' }, stat('最大比分', rec.biggestWin ? rec.biggestWin.txt : '—')), h('div', { class: 'panel' }, stat('单季进球纪录', rec.topScorerSeason ? `${rec.topScorerSeason.name} ${rec.topScorerSeason.goals}球` : '—')), h('div', { class: 'panel' }, stat('最贵转会', rec.mostExpensive ? `${rec.mostExpensive.name} ${U.money(rec.mostExpensive.fee)}` : '—'))),
      h('div', { class: 'panel' }, h('h3', null, '历届冠军与奖项'), seasons.length ? h('table', { class: 't' }, h('thead', null, h('tr', null, ['赛季', '超级联赛', '甲级', 'NEXUS 杯', '最佳球员', '金靴', '最佳年轻球员', '最佳教练'].map(x => h('th', { class: 'nosort' }, x)))), h('tbody', null, seasons.map(s => h('tr', null, h('td', null, s.year), h('td', null, nm(s.champions.L0)), h('td', null, nm(s.champions.L1)), h('td', null, nm(s.cup)), h('td', null, pn(s.awards.best)), h('td', null, pn(s.awards.boot)), h('td', null, pn(s.awards.young)), h('td', null, s.awards.coach ? s.awards.coach.name : '—'))))) : h('div', { class: 'dim' }, '完成第一个赛季后，这里将记录由模拟产生的真实历史。')),
      h('div', { class: 'grid g2' }, h('div', { class: 'panel' }, h('h3', null, '传奇球员'), w.history.legends.length ? w.history.legends.slice().reverse().map(l => h('div', { class: 'hint' }, `${l.y} 退役 · ${l.name} · ${l.apps}场 ${l.goals}球 · ${l.honors}项荣誉`)) : h('div', { class: 'dim' }, '暂无')),
        h('div', { class: 'panel' }, h('h3', null, '雕像 · 退役球衣 · 纪念卡'), (w.history.statues.length + w.history.retiredShirts.length) ? [...w.history.statues.map(s => h('div', { class: 'hint' }, `🗿 ${s.y} ${s.club} 为 ${s.name} 竖立雕像`)), ...w.history.retiredShirts.map(s => h('div', { class: 'hint' }, `👕 ${s.y} ${s.club} 退役 ${s.no} 号球衣（${s.name}）`))] : h('div', { class: 'dim' }, '在生涯模式“历史”页面为功勋球员建立雕像或退役球衣。'))));
  }
  NX.UI.hallContent = hallContent;
  Screens.hall = () => {
    const box = h('div');
    if (App.w) box.appendChild(hallContent(App.w));
    else NX.Save.list().then(async l => { if (!l.length) return box.appendChild(h('div', { class: 'dim' }, '暂无存档')); try { const { w } = await NX.Save.load(l[0].id); box.appendChild(h('div', { class: 'hint', style: { marginBottom: '8px' } }, `显示最近存档：${l[0].name}`)); box.appendChild(hallContent(w)); } catch (e) { box.appendChild(h('div', { class: 'bad' }, e.message)); } });
    return h('div', { class: 'screen col', style: { padding: '24px 32px', overflow: 'auto' } }, h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => go(App.w ? 'career' : 'menu', { tab: 'home' }) }, '← 返回'), h('h2', null, '荣誉殿堂')), box);
  };
})(globalThis.NX = globalThis.NX || {});

// 比赛实验室：选择场景 → 在真实比赛界面中由 AI 执行（自动打开 MATCH INSPECTOR），可暂停/单步/慢放/按种子重播
(function (NX) {
  'use strict';
  const { h, Screens, go } = NX.UI;
  const sel = (...opts) => (val, on) => h('select', { onchange: e => on(e.target.value) }, opts.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) ? true : null }, l)));
  Screens.lab = (params) => {
    params = params || {};
    const SC = NX.Scenarios;
    const st = { gk: params.gk || 75, seed: params.seed || 1 };
    const gkOpts = [[60, '普通门将（60）'], [75, '标准门将（75）'], [88, '顶级门将（88）'], ['neuer13', '诺伊尔 2013'], ['buffon15', '布冯 2015'], ['casillas08', '卡西利亚斯 2008'], ['cech12', '切赫 2012'], ['vds', '范德萨 2008'], ['courtois22', '库尔图瓦 2022'], ['degea18', '德赫亚 2018'], ['oblak16', '奥布拉克 2016'], ['ederson19', '埃德森 2019'], ['emartinez22', '埃·马丁内斯 2022']];
    const run = (sc, gkMode) => {
      const seed = sc.id + ':' + st.seed;
      // 先用场景函数搭建一个状态，再把同样的站位交给比赛界面（同一引擎、同一 AI）
      go('match', { title: '比赛实验室 · ' + sc.name, lab: { sc, gkMode, gk: st.gk }, spec: { seed, labMake: { gk: gkMode ? st.gk : undefined, weather: sc.weather } }, back: () => go('lab', st) });
    };
    const row = (sc, gkMode) => h('tr', null, h('td', { class: 'mono cyan' }, sc.id), h('td', null, h('b', null, sc.name), sc.desc ? h('div', { class: 'hint' }, sc.desc) : null), h('td', null, h('button', { class: 'btn sm primary', onclick: () => run(sc, gkMode) }, '▶ 观察')));
    return h('div', { class: 'screen scroll', style: { padding: '18px' } },
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => go('menu') }, '← 主菜单'), h('h2', null, '比赛实验室（MATCH INSPECTOR / GK LAB）')),
      h('div', { class: 'panel hint' }, '每个场景都在真实比赛引擎中运行：先按场景搭建站位，再由 AI 按正常规则行动。进入后会自动打开检查器，可冻结、单步、慢放、快放、按种子重播，并点击任意球员查看其行为计划与决策评分。门将技能与数值为游戏机制设计，不代表真实球员的官方能力评价。'),
      h('div', { class: 'panel row wrap', style: { gap: '10px' } }, h('span', null, '门将'), sel(...gkOpts)(st.gk, v => { st.gk = isNaN(+v) ? v : +v; }), h('span', null, '种子'), h('input', { type: 'number', value: st.seed, style: { width: '70px' }, onchange: e => { st.seed = +e.target.value || 1; } })),
      h('div', { class: 'row wrap', style: { gap: '16px', alignItems: 'flex-start' } },
        h('div', { class: 'panel', style: { flex: '1 1 480px' } }, h('h3', null, '战术场景（16）'), h('table', { class: 't' }, h('tbody', null, SC.TACTIC.map(sc => row(sc, false))))),
        h('div', { class: 'panel', style: { flex: '1 1 480px' } }, h('h3', null, '门将场景（20）'), h('table', { class: 't' }, h('tbody', null, SC.GKS.map(sc => row(sc, true)))))));
  };
})(globalThis.NX = globalThis.NX || {});

