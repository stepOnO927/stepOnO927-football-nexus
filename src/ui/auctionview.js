// 传奇拍卖界面
(function (NX) {
  'use strict';
  const { h, App, Screens, go, toast, modal, ovrBadge, face, sfx, sel, playerCard } = NX.UI;
  const U = NX.U, M = NX.M;
  Screens.auctionSetup = () => {
    const st = { parts: [{ name: '玩家1', human: true }, { name: 'AI·NOVA', human: false }, { name: 'AI·TITAN', human: false }, { name: 'AI·ECLIPSE', human: false }], budget: 200e6, squadSize: 14, startPrice: 1e6, increment: 1e6, mode: 'open', difficulty: 'easy', pool: 'mixed', seed: String(Math.floor(Math.random() * 1e8)) };
    const partBox = h('div', { class: 'col' });
    const drawParts = () => { partBox.innerHTML = ''; st.parts.forEach((p, i) => partBox.appendChild(h('div', { class: 'row' }, h('input', { type: 'text', value: p.name, oninput: e => p.name = e.target.value }), sel(['1', '玩家（本地）'], ['0', 'AI 竞拍者'])(p.human ? '1' : '0', v => { p.human = v === '1'; }), st.parts.length > 2 ? h('button', { class: 'btn sm ghost', onclick: () => { st.parts.splice(i, 1); drawParts(); } }, '移除') : null))); if (st.parts.length < 6) partBox.appendChild(h('button', { class: 'btn sm', onclick: () => { st.parts.push({ name: 'AI·' + ['ORBIT', 'VOLT', 'HELIX', 'APEX'][st.parts.length % 4], human: false }); drawParts(); } }, '+ 添加参与者')); };
    drawParts();
    const num = (k, step) => h('input', { type: 'number', value: st[k], step, oninput: e => st[k] = +e.target.value });
    return h('div', { class: 'screen col', style: { padding: '24px 32px', gap: '14px', overflow: 'auto' } },
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => go('menu') }, '← 主菜单'), h('h2', null, '传奇拍卖')),
      h('div', { class: 'grid g2' }, h('div', { class: 'panel' }, h('h3', null, '参与者（2-6）'), partBox, h('div', { class: 'hint', style: { marginTop: '6px' } }, '多名“玩家”时为本地轮流操作（热座）。密封报价模式下，请在交接设备时遮挡屏幕。')),
        h('div', { class: 'panel grid g2' }, NX.UI.field('初始预算 €', num('budget', 1e7)), NX.UI.field('阵容人数', num('squadSize', 1)), NX.UI.field('起拍价 €', num('startPrice', 1e5)), NX.UI.field('加价幅度 €', num('increment', 1e5)),
          NX.UI.field('拍卖方式', sel(['open', '公开竞拍'], ['sealed', '密封报价'], ['blind', '盲拍（隐藏资料的公开竞拍）'])(st.mode, v => st.mode = v)),
          NX.UI.field('知识挑战难度', sel(['easy', '简单：公开完整资料'], ['normal', '普通：隐藏部分属性'], ['hard', '困难：仅显示线索'])(st.difficulty, v => st.difficulty = v)),
          NX.UI.field('拍品专场', sel(['mixed', '混合'], ['legend', '传奇球员专场'], ['original', '原创球员专场'], ['youth', '青年球员专场'], ['position', '按位置专场'])(st.pool, v => st.pool = v)),
          NX.UI.field('随机种子', h('input', { type: 'text', value: st.seed, oninput: e => st.seed = e.target.value })))),
      h('div', null, h('button', { class: 'btn lg primary', onclick: () => {
        if (st.parts.filter(p => p.human).length < 1) return toast('至少需要一名玩家', 'bad');
        const A = NX.Auction.create({ seed: st.seed, participants: st.parts, budget: Math.max(1e6, st.budget), squadSize: st.squadSize, startPrice: Math.max(1e4, st.startPrice), increment: Math.max(1e4, st.increment), mode: st.mode === 'blind' ? 'open' : st.mode, difficulty: st.mode === 'blind' ? 'hard' : st.difficulty, pool: st.pool });
        App.auction = A; go('auction');
      } }, '开始拍卖 ▶')));
  };
  Screens.auction = () => {
    const A = App.auction; if (!A) { setTimeout(() => go('auctionSetup')); return h('div'); }
    const root = h('div', { class: 'screen', style: { padding: '18px 24px', gap: '16px', overflow: 'auto' } });
    let sealedFor = null; let lastLot = null;
    function draw() {
      root.innerHTML = '';
      const P = id => A.w.players[id];
      const left = h('div', { class: 'col grow' });
      if (A.done) {
        left.appendChild(h('div', { class: 'panel' }, h('h3', null, '拍卖结束 · 选择两支队伍进行战术比赛'), matchPicker()));
      } else {
        const p = P(A.cur.pid);
        const vis = NX.Auction.visible(A, p);
        const turn = A.cur.turn, T = A.teams[turn];
        const newLot = lastLot !== A.cur.pid; lastLot = A.cur.pid;
        if (newLot) sfx(vis.level === 'full' ? p.rarity : 'nav');
        const cardEl = vis.level === 'clue' ? h('div', { class: 'pcard reveal', style: { '--rc': '#8193ad' } }, h('div', { class: 'big' }, '??'), h('div', { class: 'nm' }, '神秘球员'), h('div', { class: 'hint' }, `${p.flag} ${p.natCn} · ${M.POS_CN[p.pos]} · ${p.height ? p.height + 'cm' : '身高未录入'}`), h('div', { class: 'col', style: { marginTop: '8px' } }, vis.clues.map(c => h('div', { class: 'hint' }, '🔎 ' + c))))
          : playerCard(p, null, { reveal: newLot, hide: vis.hide || [], hideOvr: vis.level === 'partial' });
        left.appendChild(h('div', { class: 'panel lot' }, cardEl,
          h('div', { class: 'col' }, h('div', { class: 'row between' }, h('h2', null, `拍品 ${A.lotIdx + 1}/${A.lots.length}`), h('span', { class: 'tag' }, A.s.mode === 'sealed' ? '密封报价' : '公开竞拍')),
            vis.level === 'full' ? h('div', { class: 'hint' }, `${p.name} · ${M.POS_CN[p.pos]} · ${p.age}岁${p.real ? ` · ${p.era} 年代版本` : ' · 原创球员'}${A.s.pool === 'youth' ? ` · 潜力约 ${p.pot}` : ''}`) : h('div', { class: 'hint' }, vis.level === 'partial' ? '普通难度：总评与部分属性已隐藏' : '困难难度：仅凭线索判断'),
            A.s.mode === 'open' ? h('div', { class: 'col' }, h('div', { class: 'row', style: { gap: '20px' } }, NX.UI.stat('当前价格', A.cur.leader == null ? '无人出价' : U.money(A.cur.price), 'cyan'), NX.UI.stat('领先者', A.cur.leader == null ? '—' : A.teams[A.cur.leader].name), NX.UI.stat('轮到', T.name)),
              T.human ? h('div', { class: 'col' }, h('div', { class: 'hint' }, `${T.name} 可用预算上限 ${U.money(NX.Auction.maxBid(A, turn))}（已为剩余 ${NX.Auction.need(A, turn) - 1} 个阵容位保留起拍价）`),
                h('div', { class: 'row wrap' }, [1, 2, 5].map(k => { const amt = A.cur.leader == null && k === 1 ? A.s.startPrice : A.cur.price + A.s.increment * k; const ok = NX.Auction.canBid(A, turn, amt); return h('button', { class: 'btn primary', disabled: !ok.ok, title: ok.why || '', onclick: () => act(() => NX.Auction.bid(A, turn, amt)) }, `出价 ${U.money(amt)}`); }),
                  (() => { const inp = h('input', { type: 'number', step: A.s.increment, placeholder: '自定义金额', style: { width: '140px' } }); return h('span', { class: 'row' }, inp, h('button', { class: 'btn', onclick: () => act(() => NX.Auction.bid(A, turn, +inp.value)) }, '出价')); })(),
                  h('button', { class: 'btn danger', onclick: () => act(() => NX.Auction.pass(A, turn)) }, '放弃本件'))) : h('div', { class: 'hint' }, 'AI 竞拍中…'))
              : sealedUI())));
      }
      left.appendChild(h('div', { class: 'panel' }, h('h3', null, '拍卖记录'), h('div', { class: 'log scroll', style: { maxHeight: '220px' } }, A.log.slice(0, 60).map(l => h('div', null, l)))));
      const right = h('div', { class: 'col', style: { width: '380px' } }, A.teams.map((t, i) => h('div', { class: 'panel', style: { borderColor: !A.done && A.cur && A.cur.turn === i ? t.color : '' } }, h('div', { class: 'row between' }, h('b', { style: { color: t.color } }, t.name + (t.human ? '' : ' 🤖')), h('span', null, U.money(t.budget))), h('div', { class: 'hint' }, `阵容 ${t.squad.length}/${A.s.squadSize}`),
        h('div', { class: 'row wrap', style: { gap: '4px', marginTop: '4px' } }, t.squad.map(id => { const p = A.w.players[id]; return h('span', { class: 'tag', title: `${p.name} ${p.pos} ${p.ovr}`, style: { cursor: 'pointer' }, onclick: () => NX.UI.showPlayer(p, A.w, { noActions: true }) }, `${p.pos} ${NX.M.displayName(p).slice(0, 6)} ${A.done || A.s.difficulty === 'easy' ? p.ovr : '?'}${p.filler ? '(补位)' : ''}`); })))));
      root.append(h('div', { class: 'col grow' }, h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => go('menu') }, '← 主菜单'), h('h2', null, '传奇拍卖')), left), right);
    }
    function sealedUI() {
      const humans = A.cur.active.filter(i => A.teams[i].human && A.cur.sealed[i] == null);
      if (!humans.length) return h('div', { class: 'hint' }, '等待 AI 提交密封报价…');
      const ti = humans[0];
      const inp = h('input', { type: 'number', step: A.s.increment, value: A.s.startPrice });
      return h('div', { class: 'col' }, h('div', null, `${A.teams[ti].name} 请提交密封报价（其他人请回避）`), h('div', { class: 'hint' }, `范围 ${U.money(A.s.startPrice)} – ${U.money(NX.Auction.maxBid(A, ti))}，0 表示放弃。价高者得，按自己的报价支付。`), h('div', { class: 'row' }, inp, h('button', { class: 'btn primary', onclick: () => act(() => NX.Auction.submitSealed(A, ti, +inp.value)) }, '提交'), h('button', { class: 'btn', onclick: () => act(() => NX.Auction.submitSealed(A, ti, 0)) }, '放弃')));
    }
    function act(fn) { const r = fn(); if (r && r.ok === false && r.why) toast(r.why, 'bad'); tickAI(); }
    function tickAI() {
      draw();
      if (A.done) return;
      const needAI = A.s.mode === 'sealed' ? A.cur.active.some(i => !A.teams[i].human && A.cur.sealed[i] == null) && A.cur.active.filter(i => A.teams[i].human && A.cur.sealed[i] == null).length === 0 || A.cur.active.every(i => !A.teams[i].human) : !A.teams[A.cur.turn].human;
      if (needAI) setTimeout(() => { if (!root.isConnected) return; NX.Auction.aiAct(A); tickAI(); }, 380);
      else if (A.s.mode === 'sealed' && A.cur.active.some(i => !A.teams[i].human && A.cur.sealed[i] == null)) { /* 等待玩家提交 */ }
    }
    function matchPicker() {
      const st = { a: 0, b: 1, ca: A.teams[0].human ? 'human' : 'ai', cb: A.teams[1].human ? 'human' : 'ai' };
      const opts = A.teams.map((t, i) => [String(i), t.name]);
      return h('div', { class: 'col' }, h('div', { class: 'row wrap' }, sel(...opts)('0', v => st.a = +v), sel(['human', '玩家控制'], ['ai', 'AI'])(st.ca, v => st.ca = v), h('b', null, 'VS'), sel(...opts)('1', v => st.b = +v), sel(['ai', 'AI'], ['human', '玩家控制'])(st.cb, v => st.cb = v)),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { if (st.a === st.b) return toast('请选择不同队伍', 'bad'); const spec = { home: NX.Auction.teamSpec(A, st.a, st.ca), away: NX.Auction.teamSpec(A, st.b, st.cb), seed: 'auc' + Date.now(), difficulty: 'normal' }; go('match', { spec, world: A.w, title: '拍卖战队对决', back: () => go('auction') }); } }, '进入比赛 ▶'), h('button', { class: 'btn', onclick: () => go('auctionSetup') }, '重新拍卖')));
    }
    setTimeout(tickAI, 50);
    draw();
    return root;
  };
})(globalThis.NX = globalThis.NX || {});
