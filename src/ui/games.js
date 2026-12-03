// Nexus Games：12 款娱乐小游戏。每款都有一句话说明、动态教学和明确的操作反馈；不是每日任务，纯粹为了好玩。
(function (NX) {
  'use strict';
  const { h, modal, toast } = NX.UI;
  const GAMES = [
    ['g2048', '足球 2048', '方向键滑动，合并相同的球员卡，一路升到“传奇”。', ['用方向键或按钮滑动所有卡片', '两张相同等级的卡片相撞会合并升级', '每次滑动都会出现一张新卡片', '格子满了且无法合并时游戏结束']],
    ['pens', '点球大战', '先罚 5 个点球，再扑 5 个点球，比比谁进得多。', ['射门阶段：选择左 / 中 / 右', '门将会随机扑向一侧', '扑救阶段：猜对方向就能扑出', '5 轮后比较总比分']],
    ['guess', '猜球员', '根据线索从 4 个选项中猜出是哪名球员。', ['先看国籍、位置、年龄等线索', '从 4 个名字里选一个', '答对得 1 分，共 5 题']],
    ['budget', '限定预算拍卖', '100 金币，和 AI 竞拍，组一支 5 人梦之队。', ['每轮出现一名球员', '加价或放弃，AI 也会出价', '预算用完就只能放弃', '最后按 5 人总评分排名']],
    ['scout', '免费球探券', '刮开 3 张球探券，可能发现被低估的青年天才。', ['点击卡片刮开', '天才球员会加入你的球探名单（真实存在于世界中）', '每周一次，不是必须完成的任务']],
    ['golf', '足球高尔夫', '调整角度和力度，用最少的脚数把球踢进洞。', ['拖动“角度”和“力度”', '点击“踢球”', '球会在边界和障碍物处停下', '3 个洞，杆数越少越好']],
    ['puzzle', '战术残局', '找出不会被拦截的传球路线，把球送到无人盯防的队友。', ['蓝色是队友，红色是防守者', '选择一名队友作为传球目标', '传球线路附近 3 米内有防守者就会被拦截', '共 5 局']],
    ['fk', '任意球挑战', '选择射门点和弧线，绕过人墙、躲开门将。', ['点击球门选择射门位置', '调整弧线', '人墙会挡住低平球，门将能扑到中间区域', '5 次机会']],
    ['kit', '球衣设计师', '设计俱乐部球衣配色和图案，可以直接应用到你的球队。', ['选择主色和副色', '选择图案', '点击“应用”会改变俱乐部颜色（比赛与界面中可见）']],
    ['stadium', '球场设计师', '给你的球场改名、选座椅颜色和顶棚样式。', ['输入新的球场名称', '选择座椅颜色和顶棚', '点击“应用”保存到俱乐部资料']],
    ['bootart', '球鞋配色设计师', '为仓库里的球鞋设计专属配色。', ['选择一双球鞋', '挑选两种颜色', '保存后这双鞋在仓库和 FOOTLOOP 中显示你的配色（纯外观）']],
    ['quiz', '国家队足球知识挑战', '回答 5 道国家队知识题（题目来自游戏内资料）。', ['阅读题目', '选择答案', '答完 5 题看总分']],
  ];
  function tutorial(steps) {
    const box = h('div', { class: 'tut' }); let i = 0;
    const draw = () => { box.innerHTML = ''; steps.forEach((s, k) => box.append(h('div', { class: 'tut-step' + (k === i ? ' on' : '') }, `${k + 1}. ${s}`))); i = (i + 1) % steps.length; };
    draw(); const iv = setInterval(() => { if (!box.isConnected) return clearInterval(iv); draw(); }, 1300);
    return box;
  }
  function open(w) {
    const root = h('div', { class: 'col', style: { width: 'min(900px,92vw)' } });
    const home = () => { root.innerHTML = ''; root.append(h('div', { class: 'hint' }, '纯娱乐，不是每日任务。每款游戏都有说明和动态教学。'), h('div', { class: 'grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: '10px' } }, GAMES.map(g => h('div', { class: 'panel click', onclick: () => start(g) }, h('b', null, g[1]), h('div', { class: 'hint' }, g[2]))))); };
    const start = g => { root.innerHTML = ''; const area = h('div', { class: 'col' }); root.append(h('div', { class: 'row between' }, h('h2', null, g[1]), h('button', { class: 'btn ghost sm', onclick: home }, '← 游戏列表')), h('div', { class: 'hint' }, g[2]), tutorial(g[3]), area); IMPL[g[0]](w, area); };
    home(); modal(root, { title: '🎮 Nexus Games', wide: true });
  }
  const fb = (el, txt, ok) => { el.textContent = txt; el.className = 'game-fb ' + (ok === true ? 'good' : ok === false ? 'bad' : ''); el.animate([{ transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 250 }); };
  const IMPL = {
    g2048(w, area) {
      const LV = ['', '青训', '替补', '主力', '国脚', '球星', '巨星', '传奇', '神话', '宇宙', '∞', '∞∞'];
      let g = Array(16).fill(0), score = 0; const msg = h('div', { class: 'game-fb' }, '开始滑动吧');
      const add = () => { const e = g.map((v, i) => (v ? -1 : i)).filter(i => i >= 0); if (e.length) g[e[Math.floor(Math.random() * e.length)]] = Math.random() < 0.9 ? 1 : 2; };
      const grid = h('div', { class: 'g2048' });
      const draw = () => { grid.innerHTML = ''; g.forEach(v => grid.append(h('div', { class: 'cell l' + v }, v ? LV[v] || v : ''))); };
      const slide = dir => { let moved = false; const L = i => (dir === 'L' ? [i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3] : dir === 'R' ? [i * 4 + 3, i * 4 + 2, i * 4 + 1, i * 4] : dir === 'U' ? [i, i + 4, i + 8, i + 12] : [i + 12, i + 8, i + 4, i]);
        for (let i = 0; i < 4; i++) { const idx = L(i); let line = idx.map(k => g[k]).filter(Boolean); for (let k = 0; k < line.length - 1; k++) if (line[k] === line[k + 1]) { line[k]++; score += 2 ** line[k]; line.splice(k + 1, 1); } while (line.length < 4) line.push(0); idx.forEach((k, j) => { if (g[k] !== line[j]) moved = true; g[k] = line[j]; }); }
        if (moved) { add(); draw(); fb(msg, `得分 ${score}${g.includes(7) ? ' · 合成了“传奇”！' : ''}`, true); } else fb(msg, '这个方向不能移动', false);
        if (!g.includes(0) && ![0, 1, 2, 3].some(i => [0, 1, 2].some(j => g[i * 4 + j] === g[i * 4 + j + 1] || g[j * 4 + i] === g[(j + 1) * 4 + i]))) fb(msg, `游戏结束！最终得分 ${score}`, false); };
      add(); add(); draw();
      const key = e => { const m = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D' }[e.key]; if (!m) return; if (!grid.isConnected) return document.removeEventListener('keydown', key); e.preventDefault(); slide(m); };
      document.addEventListener('keydown', key);
      area.append(grid, h('div', { class: 'row' }, [['←', 'L'], ['↑', 'U'], ['↓', 'D'], ['→', 'R']].map(([l, d]) => h('button', { class: 'btn', onclick: () => slide(d) }, l))), msg);
    },
    pens(w, area) {
      let me = 0, ai = 0, round = 0; const msg = h('div', { class: 'game-fb' }, '射门阶段：选择方向'); const sc = h('h2', null, '0 : 0');
      const btns = h('div', { class: 'row' });
      const step = pick => { const dirs = ['左', '中', '右'];
        if (round < 5) { const gk = Math.floor(Math.random() * 3); const goal = pick !== gk && Math.random() > 0.08; if (goal) me++; fb(msg, `你射向${dirs[pick]}，门将扑向${dirs[gk]}——${goal ? '球进了！' : '被扑出 / 打偏！'}`, goal); }
        else { const kick = Math.floor(Math.random() * 3); const saved = pick === kick && Math.random() < 0.8; if (!saved) ai++; fb(msg, `对手射向${dirs[kick]}，你扑向${dirs[pick]}——${saved ? '扑出！' : '球进了'}`, saved); }
        round++; sc.textContent = `${me} : ${ai}`;
        if (round === 5) setTimeout(() => fb(msg, '扑救阶段：猜对方的射门方向'), 900);
        if (round >= 10) { btns.innerHTML = ''; setTimeout(() => fb(msg, me > ai ? `你赢了 ${me}:${ai}！` : me < ai ? `输了 ${me}:${ai}，再来一局？` : `平局 ${me}:${ai}`, me > ai), 900); btns.append(h('button', { class: 'btn', onclick: () => { area.innerHTML = ''; IMPL.pens(w, area); } }, '再来一局')); } };
      [0, 1, 2].forEach(k => btns.append(h('button', { class: 'btn primary', onclick: () => step(k) }, ['← 左', '中', '右 →'][k])));
      area.append(sc, btns, msg);
    },
    guess(w, area) {
      const pool = Object.values(w.players).filter(p => !p.retired && !p.youth && p.ovr >= 75);
      let n = 0, score = 0; const msg = h('div', { class: 'game-fb' }); const q = h('div', { class: 'col' });
      const next = () => { q.innerHTML = ''; if (n >= 5) { fb(msg, `完成！答对 ${score}/5`, score >= 3); return; }
        const ans = pool[Math.floor(Math.random() * pool.length)]; const opts = [ans]; while (opts.length < 4) { const x = pool[Math.floor(Math.random() * pool.length)]; if (!opts.includes(x)) opts.push(x); } opts.sort(() => Math.random() - 0.5);
        q.append(h('div', { class: 'panel' }, `线索：${ans.flag} · ${NX.M.POS_CN[ans.pos]} · ${ans.age} 岁 · 评分 ${ans.ovr - 2}~${ans.ovr + 2} · ${ans.club && w.clubs[ans.club] ? (w.leagues.find(l => l.id === w.clubs[ans.club].league) || {}).name : '自由球员'}${ans.real ? ' · 真实年代版本 ' + ans.era : ''}`), h('div', { class: 'row wrap' }, opts.map(o => h('button', { class: 'btn', onclick: () => { n++; if (o === ans) score++; fb(msg, o === ans ? `答对了！是 ${ans.name}` : `不对，是 ${ans.name}`, o === ans); setTimeout(next, 900); } }, o.name)))); };
      area.append(q, msg); next();
    },
    budget(w, area) {
      const top = Object.values(w.players).filter(p => !p.retired && p.ovr >= 80).sort(() => Math.random() - 0.5).slice(0, 8);
      let coins = 100, team = [], i = 0, price = 10; const msg = h('div', { class: 'game-fb' }); const box = h('div', { class: 'col' });
      const lot = () => { box.innerHTML = ''; if (i >= top.length || team.length >= 5) { const s = team.reduce((a, p) => a + p.ovr, 0); fb(msg, `结束！你的 ${team.length} 人梦之队总评分 ${s}`, team.length >= 4); box.append(h('div', null, team.map(p => p.name).join('、'))); return; }
        const p = top[i]; const aiMax = Math.round((p.ovr - 70) * 1.6 + Math.random() * 10);
        box.append(h('div', { class: 'panel' }, `${p.flag} ${p.name} · ${NX.M.POS_CN[p.pos]} · 评分 ${p.ovr}`), h('div', null, `当前价 ${price} 金币 · 你还有 ${coins} 金币 · 已拍 ${team.length}/5`),
          h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { if (price + 5 > coins) return fb(msg, '预算不够了', false); price += 5; if (price > aiMax) { coins -= price; team.push(p); fb(msg, `${price} 金币拍下 ${p.name}！`, true); i++; price = 10; } else { price += 5; fb(msg, `AI 跟价到 ${price}`, null); } lot(); } }, '+5 加价'), h('button', { class: 'btn ghost', onclick: () => { fb(msg, `放弃了 ${p.name}`); i++; price = 10; lot(); } }, '放弃'))); };
      area.append(box, msg); lot();
    },
    scout(w, area) {
      const msg = h('div', { class: 'game-fb' }); w.games = w.games || {}; const wkk = w.year * 100 + w.week;
      if (w.games.scoutWk === wkk) { area.append(h('div', { class: 'hint' }, '本周的球探券已经用过了，下周再来吧（这不是必须完成的任务）。')); return; }
      const cands = Object.values(w.players).filter(p => !p.retired && p.age <= 20 && p.pot >= 82 && p.club !== w.userClub);
      const lucky = Math.floor(Math.random() * 3); let opened = false;
      area.append(h('div', { class: 'row' }, [0, 1, 2].map(k => { const card = h('div', { class: 'scratch', onclick: () => { if (opened) return; opened = true; w.games.scoutWk = wkk;
        if (k === lucky && cands.length) { const p = cands[Math.floor(Math.random() * cands.length)]; card.textContent = `${p.name} 潜力 ${p.pot}`; w.shortlist = Array.from(new Set((w.shortlist || []).concat(p.id))); p.scouted = true; fb(msg, `发现天才：${p.name}（${p.age} 岁，真实潜力 ${p.pot}），已加入球探名单`, true); }
        else { card.textContent = ['谢谢参与', '再接再厉', '球探在睡觉'][k]; fb(msg, '这张没有发现……', false); } } }, '刮开'); return card; })), msg);
    },
    golf(w, area) {
      const cv = h('canvas', { width: 600, height: 320, style: { background: '#2e7d32', borderRadius: '10px' } }); const ctx = cv.getContext('2d');
      const holes = [{ b: [60, 160], hole: [520, 160], obs: [[300, 100, 30, 120]] }, { b: [60, 280], hole: [540, 60], obs: [[250, 0, 30, 200], [400, 140, 30, 180]] }, { b: [300, 290], hole: [300, 40], obs: [[200, 150, 200, 25]] }];
      let hi = 0, ball, strokes = 0, total = 0, ang = 0, pow = 50; const msg = h('div', { class: 'game-fb' });
      const reset = () => { ball = holes[hi].b.slice(); strokes = 0; draw(); };
      const draw = () => { const H = holes[hi]; ctx.fillStyle = '#2e7d32'; ctx.fillRect(0, 0, 600, 320); ctx.fillStyle = '#1b5e20'; H.obs.forEach(o => ctx.fillRect(...o)); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(H.hole[0], H.hole[1], 12, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ball[0], ball[1], 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffeb3b'; ctx.beginPath(); ctx.moveTo(ball[0], ball[1]); ctx.lineTo(ball[0] + Math.cos(ang) * pow, ball[1] + Math.sin(ang) * pow); ctx.stroke(); };
      const kick = () => { strokes++; const H = holes[hi]; let x = ball[0], y = ball[1]; const d = pow * 5; const steps = 60;
        for (let s = 0; s < steps; s++) { const nx = x + Math.cos(ang) * d / steps, ny = y + Math.sin(ang) * d / steps; if (nx < 7 || nx > 593 || ny < 7 || ny > 313 || H.obs.some(([ox, oy, ow, oh]) => nx > ox - 6 && nx < ox + ow + 6 && ny > oy - 6 && ny < oy + oh + 6)) break; x = nx; y = ny; if (Math.hypot(x - H.hole[0], y - H.hole[1]) < 12) break; }
        ball = [x, y]; draw();
        if (Math.hypot(x - H.hole[0], y - H.hole[1]) < 13) { total += strokes; fb(msg, `进洞！本洞 ${strokes} 脚`, true); hi++; if (hi >= holes.length) { fb(msg, `完成 3 洞，总共 ${total} 脚${total <= 7 ? '，高手！' : ''}`, true); return; } setTimeout(reset, 800); } else fb(msg, `第 ${strokes} 脚，距离洞口 ${Math.round(Math.hypot(x - H.hole[0], y - H.hole[1]))}`, null); };
      area.append(cv, h('div', { class: 'row' }, h('label', null, '角度 ', h('input', { type: 'range', min: -180, max: 180, value: 0, oninput: e => { ang = e.target.value * Math.PI / 180; draw(); } })), h('label', null, '力度 ', h('input', { type: 'range', min: 10, max: 100, value: 50, oninput: e => { pow = +e.target.value; draw(); } })), h('button', { class: 'btn primary', onclick: kick }, '踢球')), msg); reset();
    },
    puzzle(w, area) {
      let n = 0, score = 0; const msg = h('div', { class: 'game-fb' }); const box = h('div');
      const next = () => { box.innerHTML = ''; if (n >= 5) return fb(msg, `完成：成功 ${score}/5`, score >= 3);
        const mates = [0, 1, 2].map(() => [80 + Math.random() * 420, 40 + Math.random() * 220]); const defs = [0, 1, 2, 3].map(() => [80 + Math.random() * 420, 40 + Math.random() * 220]); const ball = [40, 150];
        const blocked = m => defs.some(d => { const t = Math.max(0, Math.min(1, ((d[0] - ball[0]) * (m[0] - ball[0]) + (d[1] - ball[1]) * (m[1] - ball[1])) / ((m[0] - ball[0]) ** 2 + (m[1] - ball[1]) ** 2))); return Math.hypot(ball[0] + t * (m[0] - ball[0]) - d[0], ball[1] + t * (m[1] - ball[1]) - d[1]) < 30; });
        let svg = `<svg viewBox="0 0 560 300" width="560" height="300" style="background:#2e7d32;border-radius:8px"><circle cx="${ball[0]}" cy="${ball[1]}" r="9" fill="#fff"/>`; defs.forEach(d => { svg += `<circle cx="${d[0]}" cy="${d[1]}" r="10" fill="#e53935"/><circle cx="${d[0]}" cy="${d[1]}" r="30" fill="none" stroke="#e53935" stroke-dasharray="3 3" opacity=".5"/>`; }); mates.forEach((m, i) => { svg += `<circle cx="${m[0]}" cy="${m[1]}" r="11" fill="#1e88e5"/><text x="${m[0]}" y="${m[1] + 4}" font-size="11" fill="#fff" text-anchor="middle">${i + 1}</text>`; }); svg += '</svg>';
        box.append(h('div', { html: svg }), h('div', { class: 'row' }, mates.map((m, i) => h('button', { class: 'btn', onclick: () => { n++; const ok = !blocked(m); if (ok) score++; fb(msg, ok ? `传给 ${i + 1} 号，成功！` : `传给 ${i + 1} 号被拦截了`, ok); setTimeout(next, 900); } }, `传给 ${i + 1} 号`)))); };
      area.append(box, msg); next();
    },
    fk(w, area) {
      let n = 0, goals = 0, aim = null, curve = 0; const msg = h('div', { class: 'game-fb' }); const goalEl = h('div', { class: 'fk-goal' }); const mark = h('div', { class: 'fk-mark' }); goalEl.append(mark);
      goalEl.addEventListener('click', e => { const r = goalEl.getBoundingClientRect(); aim = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; mark.style.left = aim[0] * 100 + '%'; mark.style.top = aim[1] * 100 + '%'; fb(msg, `瞄准 ${aim[1] < 0.4 ? '上' : '下'}${aim[0] < 0.33 ? '左' : aim[0] > 0.66 ? '右' : '中'}`); });
      const shoot = () => { if (!aim) return fb(msg, '先点击球门选择射门位置', false); n++;
        const wall = aim[1] > 0.55 && aim[0] > 0.2 && aim[0] < 0.6 && Math.abs(curve) < 30; const keeper = Math.abs(aim[0] - 0.5) < 0.18 + Math.random() * 0.1 && Math.random() < 0.85; const off = Math.random() < Math.abs(curve) / 300 + (aim[0] < 0.05 || aim[0] > 0.95 ? 0.5 : 0);
        const ok = !wall && !keeper && !off; if (ok) goals++; fb(msg, wall ? '打在人墙上！' : keeper ? '门将扑出！' : off ? '弧线太大，偏出了' : '漂亮的任意球！', ok);
        if (n >= 5) setTimeout(() => fb(msg, `5 次任意球打进 ${goals} 个`, goals >= 2), 900); };
      area.append(goalEl, h('div', { class: 'row' }, h('label', null, '弧线 ', h('input', { type: 'range', min: -60, max: 60, value: 0, oninput: e => { curve = +e.target.value; } })), h('button', { class: 'btn primary', onclick: shoot }, '射门')), msg);
    },
    kit(w, area) {
      const c = w.clubs[w.userClub]; if (!c || w.mode === 'national') { area.append(h('div', { class: 'hint' }, '俱乐部生涯中可用')); return; }
      let c1 = c.colors[0], c2 = c.colors[1], pat = 'stripes'; const prev = h('div'); const msg = h('div', { class: 'game-fb' });
      const draw = () => { const p = pat === 'stripes' ? [0, 1, 2, 3, 4].map(i => `<rect x="${60 + i * 24}" y="40" width="12" height="150" fill="${c2}"/>`).join('') : pat === 'hoops' ? [0, 1, 2, 3].map(i => `<rect x="40" y="${50 + i * 36}" width="160" height="14" fill="${c2}"/>`).join('') : pat === 'sash' ? `<polygon points="40,40 80,40 200,190 160,190" fill="${c2}"/>` : ''; prev.innerHTML = `<svg viewBox="0 0 240 220" width="240"><path d="M70 20 L100 30 L140 30 L170 20 L210 50 L190 80 L180 75 L180 200 L60 200 L60 75 L50 80 L30 50Z" fill="${c1}" stroke="#111" stroke-width="2"/><clipPath id="kc"><path d="M70 20 L100 30 L140 30 L170 20 L210 50 L190 80 L180 75 L180 200 L60 200 L60 75 L50 80 L30 50Z"/></clipPath><g clip-path="url(#kc)">${p}</g><text x="120" y="120" font-size="30" text-anchor="middle" fill="#fff" stroke="#000" stroke-width="1">10</text></svg>`; };
      area.append(h('div', { class: 'row' }, prev, h('div', { class: 'col' }, h('label', null, '主色 ', h('input', { type: 'color', value: c1, oninput: e => { c1 = e.target.value; draw(); } })), h('label', null, '副色 ', h('input', { type: 'color', value: c2, oninput: e => { c2 = e.target.value; draw(); } })), h('select', { onchange: e => { pat = e.target.value; draw(); } }, [['stripes', '竖条纹'], ['hoops', '横条纹'], ['sash', '斜带'], ['plain', '纯色']].map(([v, l]) => h('option', { value: v }, l))),
        h('button', { class: 'btn primary', onclick: () => { c.colors = [c1, c2]; c.kitPattern = pat; fb(msg, '新球衣已应用到俱乐部！', true); } }, '应用到俱乐部'))), msg); draw();
    },
    stadium(w, area) {
      const c = w.clubs[w.userClub]; if (!c || w.mode === 'national') { area.append(h('div', { class: 'hint' }, '俱乐部生涯中可用')); return; }
      let name = c.stadium || '', seat = '#1565c0', roof = 'full'; const prev = h('div'); const msg = h('div', { class: 'game-fb' });
      const draw = () => { prev.innerHTML = `<svg viewBox="0 0 300 180" width="300"><ellipse cx="150" cy="95" rx="140" ry="75" fill="${seat}"/>${roof !== 'none' ? `<ellipse cx="150" cy="95" rx="140" ry="75" fill="none" stroke="#ddd" stroke-width="${roof === 'full' ? 18 : 8}"/>` : ''}<rect x="70" y="60" width="160" height="70" fill="#2e7d32" stroke="#fff"/><line x1="150" y1="60" x2="150" y2="130" stroke="#fff"/><text x="150" y="172" font-size="13" text-anchor="middle" fill="#dce8f7">${name}</text></svg>`; };
      area.append(h('div', { class: 'row' }, prev, h('div', { class: 'col' }, h('input', { type: 'text', value: name, placeholder: '球场名称', oninput: e => { name = e.target.value; draw(); } }), h('label', null, '座椅颜色 ', h('input', { type: 'color', value: seat, oninput: e => { seat = e.target.value; draw(); } })), h('select', { onchange: e => { roof = e.target.value; draw(); } }, [['full', '全顶棚'], ['half', '半顶棚'], ['none', '露天']].map(([v, l]) => h('option', { value: v }, l))),
        h('button', { class: 'btn primary', onclick: () => { if (!name.trim()) return fb(msg, '请输入球场名称', false); c.stadium = name.trim(); c.stadiumStyle = { seat, roof }; fb(msg, `球场已更名为“${c.stadium}”`, true); } }, '应用'))), msg); draw();
    },
    bootart(w, area) {
      const g = w.gear; if (!g || !Object.keys(g.inv).length) { area.append(h('div', { class: 'hint' }, '装备仓库里还没有球鞋')); return; }
      const items = Object.values(g.inv).slice(0, 40); let it = items[0], c1 = '#ff4081', c2 = '#111111'; const prev = h('div'); const msg = h('div', { class: 'game-fb' });
      const draw = () => { const P = Object.assign({}, NX.Gear.prod(w, it.sku)); P.colors = [['我的配色', c1, c2]]; prev.innerHTML = NX.Footloop.bootSVG(P, 0, 'side', 320); };
      area.append(h('div', { class: 'row' }, prev, h('div', { class: 'col' }, h('select', { onchange: e => { it = g.inv[e.target.value]; draw(); } }, items.map(x => h('option', { value: x.iid }, `${NX.Gear.prod(w, x.sku).model}${x.by ? ' · ' + w.players[x.by].name : ''}`))), h('label', null, '主色 ', h('input', { type: 'color', value: c1, oninput: e => { c1 = e.target.value; draw(); } })), h('label', null, '副色 ', h('input', { type: 'color', value: c2, oninput: e => { c2 = e.target.value; draw(); } })),
        h('button', { class: 'btn primary', onclick: () => { it.customColor = [c1, c2]; fb(msg, '配色已保存（纯外观，不改变属性）', true); } }, '保存配色'))), msg); draw();
    },
    quiz(w, area) {
      const N = NX.Nation.RAW.filter(n => n.honours !== '—'); let n = 0, score = 0; const msg = h('div', { class: 'game-fb' }); const box = h('div', { class: 'col' });
      const next = () => { box.innerHTML = ''; if (n >= 5) return fb(msg, `答对 ${score}/5`, score >= 3);
        const a = N[Math.floor(Math.random() * N.length)]; const type = Math.random() < 0.5 ? 'conf' : 'hon';
        const opts = type === 'conf' ? Object.entries(NX.Nation.CONF_CN).sort(() => Math.random() - 0.5).slice(0, 3) : [];
        if (type === 'conf' && !opts.some(([k]) => k === a.conf)) opts[0] = [a.conf, NX.Nation.CONF_CN[a.conf]];
        const q = type === 'conf' ? `${a.flag} ${a.name} 属于哪个洲际足联？` : `哪支国家队的历史荣誉包括：“${a.honours}”？`;
        const choices = type === 'conf' ? opts.map(([k, l]) => [k === a.conf, l]) : [a].concat(N.filter(x => x !== a).sort(() => Math.random() - 0.5).slice(0, 3)).sort(() => Math.random() - 0.5).map(x => [x === a, x.flag + ' ' + x.name]);
        box.append(h('div', { class: 'panel' }, q), h('div', { class: 'row wrap' }, choices.map(([ok, l]) => h('button', { class: 'btn', onclick: () => { n++; if (ok) score++; fb(msg, ok ? '正确！' : '答错了', ok); setTimeout(next, 800); } }, l)))); };
      area.append(box, h('div', { class: 'hint' }, '题目来自游戏内资料（国家队荣誉为简要整理）。'), msg); next();
    },
  };
  NX.Games = { open, GAMES, IMPL, tutorial };
})(globalThis.NX = globalThis.NX || {});
