// 足球宇宙界面：个人生涯与足球集团、特殊拍卖、人物关系图、年度颁奖典礼、虚拟足球互联网（手机浏览器）
(function (NX) {
  'use strict';
  const { h, modal, toast, App } = NX.UI;
  const U = NX.U, M = NX.M;
  const E = () => NX.Empire, W2 = () => NX.World2;
  const rngOf = w => NX.World.rngOf(w);
  // ---------- 个人生涯 + 足球集团 ----------
  function career(w) {
    const P = E().initProfile(w); E().initGroup(w);
    const box = h('div', { class: 'col', style: { width: 'min(980px, 92vw)' } });
    const draw = () => {
      box.innerHTML = '';
      const R = E().report(w);
      box.append(h('div', { class: 'row', style: { gap: '14px' } }, h('div', { html: NX.Avatar.face(P.avatar, { age: P.age, region: P.nat, size: 72 }) }),
        h('div', { class: 'col' }, h('h2', { style: { margin: 0 } }, P.name, w.mode === 'national' ? '' : ' · 俱乐部老板'), h('div', { class: 'hint' }, `${P.age} 岁 · 国籍 ${P.nat} · 管理 ${P.mgmt} · 谈判 ${P.nego} · 商业声望 ${P.bizRep} · 足球声望 ${P.footRep}`),
          h('div', null, `个人财富 ${U.money(P.wealth)}（与俱乐部资金分开）· 每周个人收入 ${U.money(E().weeklyIncome(w))} · 累计比赛奖金 ${U.money(P.matchIncome || 0)} · 个人净资产 ${U.money(R.netWorth)}`), P.titles.length ? h('div', { class: 'good' }, '现任：' + P.titles.join('、')) : null)));
      box.append(h('h3', null, '职业履历与荣誉'), h('div', { class: 'hint' }, P.history.map(x => `${x.y} ${x.role} · ${x.where}${x.left ? '（离任）' : ''}`).join('　｜　')), h('div', null, P.honours.length ? P.honours.map(x => `${x.y} ${x.t}`).join('；') : h('span', { class: 'dim' }, '暂无荣誉')));
      if (w.mode === 'national' && P.offers.length) box.append(h('h3', null, '工作邀请'), P.offers.map((o, i) => h('div', { class: 'panel row between' }, h('span', null, o.club ? `${w.clubs[o.club].name}（声望 ${w.clubs[o.club].reputation}）` : `${NX.Nation.BY[o.nation].flag} ${NX.Nation.BY[o.nation].name} 足球协会`, ` · 周薪 ${U.money(o.salary)}`), h('button', { class: 'btn sm primary', onclick: () => { if (!confirm('确定辞去现职并接受邀请？')) return; const r = E().acceptJob(w, i); toast(r.ok ? '已就任新职位' : r.why, r.ok ? 'good' : 'bad'); if (r.ok) { NX.UI.go(w.mode === 'national' ? 'national' : 'career', { tab: 'home' }); } else draw(); } }, '辞职并接受'))));
      box.append(h('h3', null, '竞选虚构足球协会职位'), h('div', { class: 'row wrap' }, E().POSTS.map(([t, need, fee], i) => h('button', { class: 'btn sm', onclick: () => { const { r, save } = rngOf(w); const x = E().runElection(w, i, r); save(); toast(x.ok ? x.msg : x.why, x.ok ? 'good' : 'bad'); draw(); } }, `${t}（声望要求约 ${need}，竞选费 ${U.money(fee)}）`))));
      if (w.mode === 'national') return;
      box.append(h('h3', null, `足球集团 · 统一资产报告`), h('div', { class: 'hint' }, '股份用个人财富购买；控股（>50%）的俱乐部由员工自动经营，可设为卫星俱乐部（集团内租借、共享青训报告、共享球探）。简化规则：同一联赛最多控股一家；集团内租借不能在同一联赛进行。'));
      box.append(h('table', { class: 't' }, h('thead', null, h('tr', null, ['俱乐部', '联赛', '持股', '成本', '估值', '盈亏', '累计分红', '卫星', ''].map(x => h('th', { class: 'nosort' }, x)))), h('tbody', null, R.rows.map(r => h('tr', null, h('td', null, r.name), h('td', null, r.league), h('td', null, r.pct + '%' + (r.control ? ' 控股' : '')), h('td', null, U.money(r.cost)), h('td', null, U.money(r.value)), h('td', { class: r.gain >= 0 ? 'good' : 'bad' }, U.money(r.gain)), h('td', null, U.money(r.div)),
        h('td', null, r.control ? h('input', { type: 'checkbox', checked: r.satellite ? true : null, onchange: e => { E().setSatellite(w, r.id, e.target.checked); draw(); } }) : '—'), h('td', null, h('button', { class: 'btn sm ghost', onclick: () => { const x = E().sellShares(w, r.id, Math.min(10, r.pct)); toast(x.ok ? `卖出 10%：${U.money(x.value)}` : x.why); draw(); } }, '卖出 10%')))))));
      box.append(h('div', null, `合计估值 ${U.money(R.totalValue)} · 成本 ${U.money(R.totalCost)} · 累计分红 ${U.money(R.divTotal)}`));
      const others = Object.values(w.clubs).filter(c => c.id !== w.userClub).sort((a, b) => b.reputation - a.reputation);
      let pick = others[0].id, pct = 10;
      box.append(h('div', { class: 'row wrap' }, h('select', { onchange: e => { pick = e.target.value; } }, others.map(c => h('option', { value: c.id }, `${c.name}（${(w.leagues.find(l => l.id === c.league) || {}).name} · 估值 ${U.money(E().valuation(w, c))}）`))), h('select', { onchange: e => { pct = +e.target.value; } }, [10, 25, 51, 100].map(v => h('option', { value: v }, v === 100 ? '全资收购' : v + '%'))),
        h('button', { class: 'btn primary', onclick: () => { const x = E().buyShares(w, pick, pct); toast(x.ok ? `买入成功：持股 ${x.pct}%（${U.money(x.price)}）` : x.why, x.ok ? 'good' : 'bad'); draw(); } }, '买入股份')));
      const yn = E().youthNetwork(w); if (yn.length) box.append(h('h3', null, '共享青训网络（卫星俱乐部潜力≥78 的青训球员）'), h('div', { class: 'row wrap' }, yn.map(p => h('span', { class: 'tag click', onclick: () => NX.UI.showPlayer(p, w) }, `${p.name} ${p.age}岁 潜力${p.pot}`))));
      const sats = (w.group.satellites || []);
      if (sats.length) { let pid = '', to = sats[0]; const mine = w.clubs[w.userClub].squad.map(id => w.players[id]).filter(p => p && p.age <= 23); box.append(h('div', { class: 'row wrap' }, h('span', null, '集团内租借：'), h('select', { onchange: e => { pid = e.target.value; } }, [h('option', { value: '' }, '选择球员')].concat(mine.map(p => h('option', { value: p.id }, `${p.name} ${p.ovr}`)))), h('select', { onchange: e => { to = e.target.value; } }, sats.map(id => h('option', { value: id }, w.clubs[id].name))), h('button', { class: 'btn sm', onclick: () => { const x = E().satelliteLoan(w, pid, to); toast(x.ok ? '已租借至卫星俱乐部（免租借费）' : x.why, x.ok ? 'good' : 'bad'); draw(); } }, '租借'))); }
      box.append(h('h3', null, '投资足球相关企业（虚拟，个人财富）'), h('div', { class: 'row wrap' }, E().FIRMS.map(([n], i) => h('button', { class: 'btn sm', onclick: () => { const x = E().investFirm(w, i, 1e6); toast(x.ok ? `已投资 ${n} €1M` : x.why); draw(); } }, `${n}${w.group.firms && w.group.firms[i] ? '（持有 ' + U.money(w.group.firms[i]) + '）' : ''} +€1M`))));
    };
    draw();
    modal(box, { title: '个人生涯 · 足球集团', wide: true });
  }
  // ---------- 特殊拍卖 ----------
  function auction(w) {
    const C = W2().initCollect(w); const box = h('div', { class: 'col', style: { width: 'min(980px, 92vw)' } });
    const draw = () => {
      box.innerHTML = ''; if (!C.lots.length) { const { r, save } = rngOf(w); W2().weeklyCollect(w, r); save(); }
      box.append(h('div', { class: 'hint' }, '稀有收藏、特殊资产与幽默商品。部分物品可能是假货：雇佣鉴定师可以在出价前判断真伪（准确率取决于鉴定师）。收藏品用个人财富，俱乐部资产（大巴、飞机、训练设备、破产资产）用俱乐部资金并真实生效。'));
      box.append(h('div', { class: 'row wrap' }, h('span', null, C.appraiser ? `当前鉴定师：${C.appraiser.name}（剩余 ${C.appraiser.uses} 次）` : '尚未雇佣鉴定师'), [['见习鉴定师 €2k', 0], ['资深鉴定师 €8k', 1], ['传奇鉴定师 €25k', 2]].map(([l, t]) => h('button', { class: 'btn sm', onclick: () => { const x = W2().hireAppraiser(w, t); toast(x.ok ? '已雇佣' : x.why); draw(); } }, l))));
      box.append(h('div', { class: 'grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: '10px' } }, C.lots.map(l => { let amt = Math.round(l.estimate); return h('div', { class: 'panel col' }, h('b', null, l.title), h('div', { class: 'hint' }, `${l.cat === 'club' ? '俱乐部资产' : '收藏品'} · 品质 ${'★'.repeat(l.quality)} · 估价 ${U.money(l.estimate)}`), h('div', { class: 'hint' }, '来源记录：' + l.prov.join(' → ')),
        l.appraised ? h('div', { class: l.appraised.authentic ? 'good' : 'bad' }, `${l.appraised.by}：${l.appraised.authentic ? '真品' : '疑似赝品'}，估值约 ${U.money(l.appraised.value)}`) : h('button', { class: 'btn sm ghost', onclick: () => { const { r, save } = rngOf(w); const x = W2().appraise(w, l.id, r); save(); if (!x.ok) toast(x.why, 'bad'); draw(); } }, '请鉴定师鉴定'),
        h('div', { class: 'row' }, h('input', { type: 'number', value: amt, style: { width: '120px' }, onchange: e => { amt = +e.target.value; } }), h('button', { class: 'btn sm primary', onclick: () => { const { r, save } = rngOf(w); const x = W2().bid(w, l.id, amt, r); save(); toast(x.ok ? `拍得！成交价 ${U.money(x.price)}` : x.why, x.ok ? 'good' : 'bad'); draw(); } }, '出价'))); })));
      box.append(h('h3', null, `我的收藏与资产（${C.owned.length}）`), C.owned.map(it => h('div', { class: 'panel row between' }, h('div', null, h('b', null, it.title), h('div', { class: 'hint' }, `买入 ${U.money(it.paid)} · ` + it.prov.slice(-1)[0])), h('button', { class: 'btn sm ghost', onclick: () => { const x = W2().sellCollect(w, it.id); toast(x.ok ? `售出 ${U.money(x.value)}${x.fake ? '（买家鉴定后发现是赝品，只能低价成交）' : ''}` : x.why); draw(); } }, '出售'))));
      const A = C.assets; box.append(h('div', { class: 'hint' }, `生效中的俱乐部资产：${A.jet ? '专用飞机（客场免费包机）' : ''} ${A.bus ? '豪华大巴（近途免费）' : ''} ${A.gym ? `训练设备 ×${A.gym}（训练收益 +${Math.min(2, A.gym) * 3}%）` : ''}` || '无'));
    };
    draw(); modal(box, { title: '特殊拍卖 · 地下收藏市场', wide: true });
  }
  // ---------- 人物关系图 ----------
  const RCOL = { friend: '#4caf50', mentor: '#ffb300', teammate: '#78909c', rival: '#ff7043', biz: '#26c6da', coach: '#42a5f5', agent: '#ab47bc', enemy: '#e53935', partner: '#8d6e63' };
  function relations(w) {
    W2().initRel(w); const R = w.rel; const c = w.clubs[w.userClub];
    const ps = c.squad.map(id => w.players[id]).filter(Boolean).slice(0, 26);
    const S = 620, cx = S / 2, cy = S / 2, rad = 250;
    const pos = { ME: [cx, cy] }; ps.forEach((p, i) => { const a = i / ps.length * Math.PI * 2; pos[p.id] = [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]; });
    let svg = `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">`;
    for (const [k, e] of Object.entries(R.e)) { const [a, b] = k.split('|'); if (!pos[a] || !pos[b] || (e.type === 'coach' && Math.abs(e.v) < 15)) continue; svg += `<line x1="${pos[a][0]}" y1="${pos[a][1]}" x2="${pos[b][0]}" y2="${pos[b][1]}" stroke="${RCOL[e.type]}" stroke-width="${1 + Math.abs(e.v) / 30}" opacity=".7"><title>${W2().REL[e.type]} ${e.v}</title></line>`; }
    svg += `<circle cx="${cx}" cy="${cy}" r="22" fill="#1565c0"/><text x="${cx}" y="${cy + 4}" font-size="11" fill="#fff" text-anchor="middle">你</text>`;
    ps.forEach(p => { const [x, y] = pos[p.id]; svg += `<g data-pid="${p.id}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="15" fill="#132238" stroke="#33d1ff"/><text x="${x}" y="${y + 28}" font-size="10" fill="#dce8f7" text-anchor="middle">${(p.short || p.name).slice(0, 8)}</text><text x="${x}" y="${y + 4}" font-size="10" fill="#fff" text-anchor="middle">${p.ovr}</text></g>`; });
    svg += '</svg>';
    const info = h('div', { class: 'col', style: { width: '300px' } });
    const g = h('div', { html: svg });
    g.addEventListener('click', e => { const t = e.target.closest('g[data-pid]'); if (!t) return; const p = w.players[t.dataset.pid]; info.innerHTML = '';
      const rel = Object.entries(R.e).filter(([k]) => k.split('|').includes(p.id)).map(([k, e2]) => { const o = k.split('|').find(x => x !== p.id); return { o, e: e2 }; });
      info.append(h('h3', null, p.name), h('div', { class: 'hint' }, `士气 ${Math.round(p.morale || 70)} · 经纪人 ${R.agents[p.id] || '—'}`), rel.map(({ o, e: e2 }) => h('div', { style: { color: RCOL[e2.type] } }, `${o === 'ME' ? '你' : (w.players[o] || {}).name} · ${W2().REL[e2.type]} ${e2.v}`)),
        h('div', { class: 'row wrap' }, [['praise', '表扬'], ['demand', '严格要求'], ['promise', '承诺出场']].map(([k, l]) => h('button', { class: 'btn sm', onclick: () => { const x = W2().talk(w, p.id, k); toast(x.line); } }, l)))); });
    modal(h('div', { class: 'col' }, h('div', { class: 'hint' }, '关系会影响：士气与更衣室（每周）、比赛中的“好友/师徒默契”加成、转会意愿（好友在队）、出售球员时只影响他的好友。点击球员查看关系并谈话。'), h('div', { class: 'row wrap' }, Object.entries(W2().REL).map(([k, l]) => h('span', { style: { color: RCOL[k], marginRight: '8px' } }, '— ' + l))), h('div', { class: 'row', style: { alignItems: 'flex-start' } }, g, info), h('h3', null, '最近的关系变化'), R.log.slice(0, 10).map(x => h('div', { class: 'hint' }, `${x.a === 'ME' ? '你' : (w.players[x.a] || {}).name} ↔ ${(w.players[x.b] || {}).name}：${x.why} → ${W2().REL[x.type]} ${x.v}`))), { title: '人物关系网络', wide: true });
  }
  // ---------- 年度颁奖典礼 ----------
  function ceremony(w, year) {
    const list = (w.awards || {})[year]; if (!list || !list.length) return toast('该赛季没有颁奖记录');
    let i = 0; const stage = h('div', { class: 'col', style: { width: 'min(760px,92vw)', minHeight: '360px' } });
    const name = n => (n.pid && w.players[n.pid] ? `${w.players[n.pid].flag || ''} ${w.players[n.pid].name}` : '') + (n.label ? `　${n.label}` : '');
    const show = () => {
      stage.innerHTML = ''; const a = list[i];
      stage.append(h('div', { class: 'hint' }, `${year} 年度足球颁奖典礼 · ${i + 1}/${list.length} · ${a.real ? '参照现实奖项名称的游戏内奖项' : '原创娱乐奖项'}`), h('h2', null, '🏆 ' + a.name), h('div', { class: 'hint' }, '评选依据：' + a.criteria), h('h3', null, '提名'), ...a.noms.map(n => h('div', null, '· ' + name(n))));
      const reveal = h('div', { class: 'award-reveal' }, '揭晓中…'); stage.append(reveal);
      setTimeout(() => { reveal.innerHTML = ''; reveal.append(h('div', { style: { fontSize: '22px', color: '#ffd54f' } }, '获奖者：' + name(a.winner)), h('div', { class: 'hint' }, `获奖感言：“${a.speech}”`)); reveal.classList.add('on'); }, 900);
      stage.append(h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '12px' } }, h('button', { class: 'btn ghost', onclick: () => { i = list.length - 1; show(); } }, '跳过动画'), i < list.length - 1 ? h('button', { class: 'btn primary', onclick: () => { i++; show(); } }, '下一个奖项 ▶') : null));
    };
    show(); modal(stage, { title: '年度颁奖典礼' });
  }
  // ---------- 虚拟足球互联网 ----------
  const SITES = [['news', 'Nexus 新闻', '头条、赛果、转会与专栏'], ['assistant', '俱乐部智能助理', '阵容、对手与赛季目标'], ['nexustube', 'NexusTube', '比赛集锦、采访与搞笑视频'], ['wiki', 'TransferWiki', '球员资料与历史履历'], ['reddit', 'FootReddit', '球迷论坛'], ['bay', 'FootBay', '二手物品交易'], ['maps', 'Nexus Maps', '球场、酒店与训练基地'], ['career', 'CareerLink', '员工招聘与职业履历'], ['stocks', 'Football Stocks', '虚拟足球企业与俱乐部股份'], ['games', 'Nexus Games', '娱乐小游戏'], ['rmc', 'RateMyCoach', '匿名教练评价'], ['rank', 'Global Rankings', '全球球员与球队排行榜'], ['footloop', 'Footloop', '足球鞋购物']];
  function browser(w, site) {
    const root = h('div', { class: 'web' }); const st = { site: site || 'home', q: '' };
    const go = s => { st.site = s; draw(); };
    const ps = () => Object.values(w.players).filter(p => !p.retired);
    function draw() {
      root.replaceChildren();
      const address = h('input', { class: 'web-url', 'aria-label': '站内地址', value: st.site === 'home' ? 'nexus://start' : 'https://' + st.site + '.nexus' });
      function navigate(e) {
        e.preventDefault();
        const key = address.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\.nexus\/?$/, '');
        const found = SITES.find(([id, label]) => id === key || label.toLowerCase() === key);
        if (found?.[0] === 'footloop') NX.Footloop.open(w);
        else if (found?.[0] === 'games') NX.Games.open(w);
        else if (found) go(found[0]);
        else if (key === 'nexus://start' || !key) go('home');
        else { go('wiki'); root.querySelector('[aria-label="搜索球员"]').value = key; root.querySelector('[aria-label="搜索球员"]').dispatchEvent(new Event('input')); }
      }
      root.append(h('form', { class: 'web-bar', onsubmit: navigate },
        h('button', { class: 'web-home', type: 'button', onclick: () => go('home'), 'aria-label': '站内主页' }, '⌂'), address,
        h('button', { class: 'web-home', type: 'submit' }, '前往')));
      const body = h('div', { class: 'web-body' }); root.append(body);
      if (st.site === 'home') {
        body.append(h('nav', { class: 'nx-web-sites', 'aria-label': '站内应用' }, SITES.map(([key, name]) =>
          h('button', { type: 'button', onclick: () => key === 'footloop' ? NX.Footloop.open(w) : key === 'games' ? NX.Games.open(w) : go(key) }, name))));
        NX.NewsDesk.render(w, body);
        return;
      }
      if (st.site === 'news') { NX.NewsDesk.render(w, body); return; }
      if (st.site === 'assistant') { NX.NewsDesk.assistant(w, body); return; }
      if (st.site === 'nexustube') {
        const H = w.season?.hl || {};
        const clips = NX.News.articles(w).filter(n => n.type === 'match' || n.type === 'club').slice(0, 9);
        body.append(h('h2', null, 'NexusTube'), h('p', { class: 'hint' }, '比赛集锦与赛前简报'),
          h('div', { class: 'nxn-grid' }, H.goal && w.players[H.goal.pid] ? h('article', { class: 'panel' },
            h('b', null, '本赛季最远进球'), h('p', null, `${w.players[H.goal.pid].name} · ${H.goal.dist} 米`)) : null,
          H.save && w.players[H.save.pid] ? h('article', { class: 'panel' }, h('b', null, '门将赛季扑救'), h('p', null, `${w.players[H.save.pid].name} · xG ${H.save.xg?.toFixed(2)}`)) : null,
          clips.map(n => h('button', { class: 'nxn-card', type: 'button', onclick: () => modal(h('article', { class: 'col' }, h('h2', null, n.title), h('p', null, n.body)), { title: '赛况简报' }) },
            h('div', { class: 'nxn-art', 'data-section': 'match' }, h('span', null, '⚽')), h('div', { class: 'nxn-copy' }, h('strong', null, n.title), h('small', null, n.outlet))))));
        return;
      }
      if (st.site === 'wiki') {
        const results = h('div', { class: 'wiki-results' });
        const inp = h('input', { type: 'search', class: 'wiki-search', placeholder: '输入球员中文名或外文名', 'aria-label': '搜索球员', value: st.q,
          oninput: e => { st.q = e.target.value; paint(); } });
        function paint() {
          const query = st.q.trim().toLowerCase();
          const matches = query ? ps().filter(p => [p.name, p.short, p.latin].some(name => name?.toLowerCase().includes(query))).slice(0, 15)
            : ps().sort((a,b) => b.ovr - a.ovr).slice(0, 6);
          results.replaceChildren(...(matches.length ? matches.map(p => h('article', { class: 'panel' },
            h('button', { class: 'nxn-link', type: 'button', onclick: () => NX.UI.showPlayer(p, w) }, p.name),
            h('p', { class: 'hint' }, `${p.age} 岁 · ${M.POS_CN[p.pos]} · 评分 ${p.ovr} · ${w.clubs[p.club]?.name || '自由球员'} · 生涯 ${p.career?.apps || 0} 场 ${p.career?.goals || 0} 球`),
            h('small', null, (p.history || []).map(row => `${row.year} ${row.club}`).join(' → '))))
            : [h('p', null, '没有找到匹配球员。')]));
        }
        body.append(h('h2', null, 'TransferWiki'), inp, results);
        paint();
        return;
      }
      if (st.site === 'reddit') {
        const uc = w.clubs[w.userClub]; const threads = [];
        for (const L of (w.leagues || []).slice(0, 2)) { const t = NX.Season.table(w, L.id); if (t[0]) threads.push([`[${L.name}] ${w.clubs[t[0].id].name} 领跑，有人能阻止他们吗？`, 312 + NX.hashStr(t[0].id) % 400]); }
        (w.history.transfers || []).slice(-3).forEach(x => { const p = w.players[x.pid]; if (p) threads.push([`[转会] ${p.name} 以 ${U.money(x.fee || 0)} 加盟 ${(w.clubs[x.to] || {}).name || '?'}，这笔交易值吗？`, 120 + NX.hashStr(x.pid) % 300]); });
        if (uc && w.mode !== 'national') threads.push([`[${uc.name}] 球迷讨论帖：本赛季目标到底是什么？`, 88]);
        if (w.nation) threads.push([`[国家队] ${NX.Nation.BY[w.nation.code].name} 最近 ${w.nation.stats.won} 胜，主帅该留任吗？`, 260]);
        const viral = ps().filter(p => p.fame > 30).slice(0, 2); viral.forEach(p => threads.push([`[梗图] ${p.name} 的颠球视频已经被做成了表情包`, 999]));
        body.append(h('h2', null, 'FootReddit'), threads.map(([t, n]) => h('div', { class: 'panel row between' }, h('span', null, t), h('span', { class: 'dim' }, `▲ ${n}`))));
      }
      if (st.site === 'bay') { const g = w.gear; body.append(h('h2', null, 'FootBay'), h('div', { class: 'hint' }, '二手球鞋（与 FOOTLOOP 二手区同步）与收藏品。'), (g ? g.used.slice(0, 12) : []).map(u => { const P = NX.Gear.prod(w, u.sku); return P ? h('div', { class: 'panel row between' }, `${P.model} · 耐久 ${u.dur}% · 卖家 ${u.seller}`, h('b', null, U.money(u.price))) : null; }), h('button', { class: 'btn', onclick: () => auction(w) }, '进入特殊拍卖')); }
      if (st.site === 'maps') { body.append(h('h2', null, 'Nexus Maps'), h('table', { class: 't' }, h('tbody', null, Object.values(w.clubs).slice(0, 40).map(c => h('tr', null, h('td', null, c.name), h('td', null, c.city || ''), h('td', null, c.stadium || '球场'), h('td', null, (c.capacity || 0) + ' 座'), h('td', null, NX.Gear ? NX.Gear.pitchOf(w, c) + ' 草皮' : '')))))); }
      if (st.site === 'career') { const free = Object.values(w.staff || {}).filter(s => !s.club).sort((a, b) => b.rating - a.rating).slice(0, 15); body.append(h('h2', null, 'CareerLink'), h('div', { class: 'hint' }, '可以在“管理层”页面签约这些员工。'), free.map(s => h('div', { class: 'panel' }, `${s.name} · ${s.role || ''} · 评分 ${s.rating}${s.formerPlayer ? ' · 退役球员转型' : ''}`))); }
      if (st.site === 'stocks') {
        const P = E().initProfile(w); E().initGroup(w);
        const list = Object.values(w.clubs).sort((a, b) => b.reputation - a.reputation).slice(0, 14);
        body.append(h('h2', null, 'Football Stocks'), h('div', { class: 'hint' }, `仅使用游戏内资产 · 个人财富 ${U.money(P.wealth)}。俱乐部“股票”即足球集团股份（每 1% 为一手）。`), h('table', { class: 't' }, h('tbody', null, list.map(c => { const px = Math.round(E().valuation(w, c) / 100); const hold = (w.group.holdings[c.id] || {}).pct || 0; return h('tr', null, h('td', null, c.name), h('td', null, `每 1%：${U.money(px)}`), h('td', null, (c.formIdx || 0) >= 0 ? h('span', { class: 'good' }, '▲') : h('span', { class: 'bad' }, '▼')), h('td', null, `持有 ${hold}%`), h('td', null, c.id === w.userClub ? '—' : h('button', { class: 'btn sm', onclick: () => { const x = E().buyShares(w, c.id, 1); toast(x.ok ? '买入 1%' : x.why, x.ok ? 'good' : 'bad'); draw(); } }, '买 1%'), hold ? h('button', { class: 'btn sm ghost', onclick: () => { E().sellShares(w, c.id, 1); draw(); } }, '卖 1%') : null)); }))));
      }
      if (st.site === 'rmc') { const heads = Object.values(w.clubs).map(c => ({ c, s: NX.Club.staffOf(w, c, 'head') })).filter(x => x.s).sort((a, b) => b.s.rating - a.s.rating).slice(0, 15); body.append(h('h2', null, 'RateMyCoach'), heads.map(({ c, s }) => h('div', { class: 'panel' }, `${s.name}（${c.name}）· ${'★'.repeat(Math.max(1, Math.round(s.rating / 20)))} · “${['战术很清楚', '更衣室氛围很好', '换人太保守', '训练强度太大了', '喜欢年轻人'][NX.hashStr(s.name) % 5]}”`))); }
      if (st.site === 'rank') { body.append(h('h2', null, 'Global Rankings'), h('h3', null, '球员 TOP 30'), h('table', { class: 't' }, h('tbody', null, ps().filter(p => !p.youth).sort((a, b) => b.ovr - a.ovr).slice(0, 30).map((p, i) => h('tr', { class: 'click', onclick: () => NX.UI.showPlayer(p, w) }, h('td', null, i + 1), h('td', null, `${p.flag} ${p.name}`), h('td', null, p.ovr), h('td', null, p.club && w.clubs[p.club] ? w.clubs[p.club].name : '自由球员'))))), h('h3', null, '俱乐部'), h('table', { class: 't' }, h('tbody', null, Object.values(w.clubs).sort((a, b) => NX.Club.strength(w, b) - NX.Club.strength(w, a)).slice(0, 15).map((c, i) => h('tr', null, h('td', null, i + 1), h('td', null, c.name), h('td', null, NX.Club.strength(w, c)))))), w.nation ? h('div', null, h('h3', null, '国家队'), NX.Nation.rankList(w).slice(0, 15).map(r => h('div', null, `${r.rank}. ${NX.Nation.BY[r.code].flag} ${NX.Nation.BY[r.code].name} ${r.elo}`))) : null); }
    }
    draw(); modal(root, { title: '🌐 浏览器', wide: true });
  }
  // 球员资料中的技能进化面板
  function evoPanel(w, p) {
    if (!p.evoPending || p.club !== w.userClub) return (p.evoLv ? h('div', { class: 'hint' }, `技能进化：Lv${p.evoLv}（路线 ${p.evoRoute}）`) : W2().evoEligible(p) ? h('div', { class: 'hint' }, `独家技能经验 ${Math.round(p.skillXP || 0)}/${W2().XP_NEED}（比赛出场、进球、助攻、高评分获得）`) : null);
    const fam = M.FAMILY[p.pos];
    return h('div', { class: 'panel col' }, h('b', null, '🌱 独家技能可以进化：选择方向（会真实改变比赛效果，原技能保留）'), W2().ROUTES[fam].map(([r, n, eff, d]) => h('button', { class: 'btn sm', onclick: () => { const x = W2().evolve(w, p, r); toast(x.ok ? `进化完成：${x.spec.name}` : x.why, x.ok ? 'good' : 'bad'); } }, `路线 ${r}：${n} — ${d}（${Object.entries(eff).map(([k, v]) => `${NX.Skills.STAT_CN ? (NX.Skills.STAT_CN[k] || k) : k}+${v}`).join(' ')}）`)));
  }
  NX.Universe = { career, auction, relations, ceremony, browser, evoPanel, SITES };
})(globalThis.NX = globalThis.NX || {});
