// 训练中心：7 种真正可玩的训练小游戏（成绩真实影响子属性成长，受每周次数/收益衰减/疲劳/潜力限制）
(function (NX) {
  'use strict';
  const { h, App, refresh, toast, modal, ovrBadge, face, sfx, Settings } = NX.UI;
  const U = NX.U, M = NX.M;
  const GW = 760, GH = 420;
  const GAMES = {
    shoot: { name: '精准射门', desc: '鼠标左右瞄准，按住鼠标蓄力、松开射门。击中移动靶得分，连续命中有连击奖励。', attrs: '射门精度 · 远射 · 射门力量', make: shootGame },
    passnet: { name: '传球网络', desc: '30秒内点击队友传球，避开不断移动的防守球员。长传得分更高，被拦截会中断连击。', attrs: '短传 · 长传 · 视野', make: passGame },
    dribble: { name: '障碍盘带', desc: '用 WASD / 方向键控制球员绕过锥桶与防守者，尽快到达终点。碰到锥桶扣分，被防守者抢到即失败。', attrs: '盘带 · 敏捷 · 控球', make: dribbleGame },
    sprint: { name: '极速冲刺', desc: '在节奏光标进入绿色区域时交替按 ← →（或点击左右半屏）。按得太乱会消耗体力导致减速。', attrs: '加速度 · 最高速度 · 耐力', make: sprintGame },
    defend: { name: '防守大师', desc: '观察进攻球员的假动作，在其真正启动时按下对应方向（← ↑ →）完成拦截。过早或方向错误都会失败。', attrs: '抢断 · 拦截 · 防守意识', make: defendGame },
    keeper: { name: '门将反应', desc: '移动鼠标控制门将位置，点击扑救。射门角度和速度逐渐加快。', attrs: '反应 · 扑救 · 手控球', make: keeperGame },
    freekick: { name: '任意球大师', desc: '鼠标左右瞄准、上下调整弧线高度，按住蓄力松开射门。球必须越过人墙并落入球门，击中死角额外加分。', attrs: '远射 · 传中弧线 · 冷静', make: freekickGame },
    physical: { name: '身体训练', desc: '对抗训练：对手会不断冲撞你，按住空格（或鼠标）发力保持平衡，让指针停留在绿色区域内，但发力过度同样会失去平衡。', attrs: '力量 · 平衡 · 头球', make: physicalGame },
    tactic: { name: '战术解谜', desc: '用有限的行动点（每次传球 1 点）破解防守：点击队友传球，防守者会向球移动。把球传到禁区内且身边 2 米内无人的队友即为创造单刀。共 3 关。', attrs: '视野 · 防守意识 · 冷静', make: tacticGame },
    penalty: { name: '点球心理战', desc: '选择方向（← ↑ →）并在力量条到达绿区时按空格。门将会学习你的习惯，重复同一方向更容易被扑出。', attrs: '点球 · 冷静', make: penaltyGame },
  };
  // ---------- 通用框架 ----------
  function runGame(def, diff, onDone) {
    const canvas = h('canvas', { width: GW, height: GH, style: { width: '100%', maxWidth: GW + 'px', aspectRatio: GW + '/' + GH } });
    const hud = h('div', { class: 'row between', style: { padding: '6px 2px' } });
    const keys = {}; let over = false, raf = 0, last = performance.now();
    const spd = { easy: 0.75, normal: 1, hard: 1.35 }[diff] || 1;
    const G = def.make({ spd, keys, canvas, sfx });
    const kd = e => { keys[e.key] = true; if (G.key) G.key(e.key, true); if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault(); };
    const ku = e => { keys[e.key] = false; if (G.key) G.key(e.key, false); };
    const pos = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * GW / r.width, (e.clientY - r.top) * GH / r.height]; };
    canvas.addEventListener('mousemove', e => G.move && G.move(...pos(e)));
    canvas.addEventListener('mousedown', e => G.down && G.down(...pos(e)));
    canvas.addEventListener('mouseup', e => G.up && G.up(...pos(e)));
    document.addEventListener('keydown', kd); document.addEventListener('keyup', ku);
    const ctx = canvas.getContext('2d');
    function loop(now) {
      if (!canvas.isConnected) return cleanup();
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!over) G.update(dt);
      ctx.clearRect(0, 0, GW, GH); G.draw(ctx);
      hud.innerHTML = ''; hud.append(h('span', null, '得分 ', h('b', { class: 'cyan' }, Math.round(G.score))), h('span', null, '连击 ', h('b', { class: 'warn' }, 'x' + (G.combo || 0))), h('span', null, G.info ? G.info() : ''));
      if (!over && G.done) { over = true; setTimeout(() => { cleanup(); onDone(U.clamp(G.result(), 0, 1), G); }, 500); }
    }
    function cleanup() { cancelAnimationFrame(raf); document.removeEventListener('keydown', kd); document.removeEventListener('keyup', ku); }
    raf = requestAnimationFrame(loop);
    return { el: h('div', { class: 'col' }, hud, h('div', { class: 'mg' }, canvas)), cleanup, skip: () => { if (!over) { over = true; cleanup(); onDone(U.clamp(G.result(), 0, 1), G); } } };
  }
  const bg = (c, color = '#0b3d2b') => { c.fillStyle = color; c.fillRect(0, 0, GW, GH); for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.04)'; c.fillRect(i * GW / 10, 0, GW / 10, GH); } };
  const txt = (c, s, x, y, size = 16, col = '#fff', al = 'center') => { c.fillStyle = col; c.font = `bold ${size}px sans-serif`; c.textAlign = al; c.fillText(s, x, y); };
  // 1 精准射门
  function shootGame({ spd, sfx }) {
    const G = { score: 0, combo: 0, shots: 8, taken: 0, aim: GW / 2, power: 0, charging: false, ball: null, hits: 0, targets: [], t: 0, msg: '' };
    for (let i = 0; i < 2; i++) G.targets.push({ x: 200 + i * 300, y: 90 + i * 30, r: 26, vx: (90 + i * 40) * spd * (i ? -1 : 1) });
    G.move = x => { G.aim = U.clamp(x, 120, GW - 120); };
    G.down = () => { if (!G.ball && G.taken < G.shots) { G.charging = true; G.power = 0; } };
    G.up = () => { if (!G.charging) return; G.charging = false; const err = Math.abs(G.power - 0.78) * 260; const dir = (Math.random() - .5) * err; G.ball = { x: GW / 2, y: GH - 40, tx: G.aim + dir, ty: 60 + (1 - G.power) * 180, k: 0 }; G.taken++; sfx('click'); };
    G.update = dt => {
      G.t += dt;
      if (G.charging) G.power = Math.min(1.15, G.power + dt * 0.9 * spd);
      for (const t of G.targets) { t.x += t.vx * dt; if (t.x < 150 || t.x > GW - 150) t.vx *= -1; }
      if (G.ball) { G.ball.k += dt * 2.2; if (G.ball.k >= 1) { const b = G.ball; const hit = G.targets.find(t => Math.hypot(t.x - b.tx, t.y - b.ty) < t.r + 6); const inGoal = b.tx > 130 && b.tx < GW - 130 && b.ty > 40 && b.ty < 220; if (hit) { G.combo++; G.hits++; G.score += 100 + G.combo * 25; G.msg = '命中！'; sfx('ELITE'); } else if (inGoal) { G.score += 20; G.combo = 0; G.msg = '进球但未中靶'; } else { G.combo = 0; G.msg = G.power > 1 ? '发力过猛，打飞了' : '偏出'; } G.ball = null; if (G.taken >= G.shots) G.done = true; } }
    };
    G.draw = c => {
      bg(c); c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(130, 40, GW - 260, 180); c.strokeStyle = 'rgba(255,255,255,.15)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(130 + i * (GW - 260) / 12, 40); c.lineTo(130 + i * (GW - 260) / 12, 220); c.stroke(); }
      for (const t of G.targets) { c.fillStyle = 'rgba(255,77,94,.85)'; c.beginPath(); c.arc(t.x, t.y, t.r, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(t.x, t.y, t.r * .45, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(51,209,255,.6)'; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(GW / 2, GH - 40); c.lineTo(G.aim, 130); c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(GW - 60, 250, 22, 140); c.fillStyle = '#3ee08f'; c.fillRect(GW - 60, 250 + 140 * (1 - 0.85), 22, 140 * 0.14); c.fillStyle = G.power > 1 ? '#ff4d5e' : '#33d1ff'; c.fillRect(GW - 56, 250 + 140 * (1 - Math.min(1, G.power)), 14, 140 * Math.min(1, G.power));
      if (G.ball) { const b = G.ball; const x = GW / 2 + (b.tx - GW / 2) * b.k, y = GH - 40 + (b.ty - (GH - 40)) * b.k; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 9 - b.k * 3, 0, 7); c.fill(); } else { c.fillStyle = '#fff'; c.beginPath(); c.arc(GW / 2, GH - 40, 9, 0, 7); c.fill(); }
      txt(c, G.msg, GW / 2, GH - 80, 18, '#ffc845'); txt(c, `剩余 ${G.shots - G.taken} 球`, 20, GH - 14, 14, '#9fb3cc', 'left');
    };
    G.result = () => G.hits / G.shots * 0.85 + Math.min(0.15, G.score / 6000);
    G.info = () => `命中 ${G.hits}/${G.taken}`;
    return G;
  }
  // 2 传球网络
  function passGame({ spd, sfx }) {
    const G = { score: 0, combo: 0, time: 30, mates: [], defs: [], holder: 0, ball: null, ok: 0, fail: 0 };
    for (let i = 0; i < 6; i++) G.mates.push({ x: 90 + (i % 3) * 290, y: 90 + Math.floor(i / 3) * 240, ph: Math.random() * 6 });
    for (let i = 0; i < 5; i++) G.defs.push({ x: 200 + Math.random() * 360, y: 100 + Math.random() * 220, vx: (Math.random() - .5) * 200 * spd, vy: (Math.random() - .5) * 200 * spd });
    G.down = (x, y) => { if (G.ball) return; const i = G.mates.findIndex((m, k) => k !== G.holder && Math.hypot(m.x - x, m.y - y) < 30); if (i < 0) return; const a = G.mates[G.holder], b = G.mates[i]; G.ball = { fx: a.x, fy: a.y, tx: b.x, ty: b.y, k: 0, to: i, d: Math.hypot(b.x - a.x, b.y - a.y) }; };
    G.update = dt => {
      G.time -= dt; if (G.time <= 0) { G.done = true; return; }
      for (const m of G.mates) { m.ph += dt; m.x += Math.sin(m.ph * 1.3) * 18 * dt; m.y += Math.cos(m.ph) * 18 * dt; }
      for (const d of G.defs) { d.x += d.vx * dt; d.y += d.vy * dt; if (d.x < 60 || d.x > GW - 60) d.vx *= -1; if (d.y < 40 || d.y > GH - 40) d.vy *= -1; }
      if (G.ball) { const b = G.ball; b.k += dt * 900 / Math.max(120, b.d); const x = b.fx + (b.tx - b.fx) * b.k, y = b.fy + (b.ty - b.fy) * b.k; if (G.defs.some(d => Math.hypot(d.x - x, d.y - y) < 22)) { G.fail++; G.combo = 0; G.score = Math.max(0, G.score - 40); G.ball = null; sfx('err'); return; } if (b.k >= 1) { G.ok++; G.combo++; G.score += 30 + b.d / 8 + G.combo * 5; G.holder = b.to; G.ball = null; sfx('click'); } }
    };
    G.draw = c => {
      bg(c);
      for (const d of G.defs) { c.fillStyle = '#ff4d5e'; c.beginPath(); c.arc(d.x, d.y, 15, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,77,94,.25)'; c.beginPath(); c.arc(d.x, d.y, 22, 0, 7); c.stroke(); }
      G.mates.forEach((m, i) => { c.fillStyle = i === G.holder ? '#ffc845' : '#33d1ff'; c.beginPath(); c.arc(m.x, m.y, 16, 0, 7); c.fill(); });
      const b = G.ball; const hx = b ? b.fx + (b.tx - b.fx) * b.k : G.mates[G.holder].x, hy = b ? b.fy + (b.ty - b.fy) * b.k : G.mates[G.holder].y;
      c.fillStyle = '#fff'; c.beginPath(); c.arc(hx, hy, 6, 0, 7); c.fill();
      txt(c, `${Math.ceil(G.time)}s`, GW - 20, 26, 18, '#ffc845', 'right');
    };
    G.result = () => Math.min(1, G.ok / 22) * (G.ok / Math.max(1, G.ok + G.fail * 1.5)) * 1.1;
    G.info = () => `成功 ${G.ok} · 被断 ${G.fail}`;
    return G;
  }
  // 3 障碍盘带
  function dribbleGame({ spd, keys, sfx }) {
    const G = { score: 0, combo: 0, p: { x: 40, y: GH / 2 }, t: 0, cones: [], defs: [], touches: 0, failed: false };
    for (let i = 0; i < 9; i++) G.cones.push({ x: 120 + i * 65, y: GH / 2 + (i % 2 ? -50 : 50) + (Math.random() - .5) * 40 });
    for (let i = 0; i < 3; i++) G.defs.push({ x: 260 + i * 160, y: 60 + Math.random() * 300, vy: (110 + i * 30) * spd * (i % 2 ? 1 : -1) });
    G.update = dt => {
      G.t += dt; const v = 170;
      const dx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), dy = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0);
      const n = Math.hypot(dx, dy) || 1; G.p.x = U.clamp(G.p.x + dx / n * v * dt, 10, GW - 10); G.p.y = U.clamp(G.p.y + dy / n * v * dt, 20, GH - 20);
      for (const c of G.cones) if (!c.hit && Math.hypot(c.x - G.p.x, c.y - G.p.y) < 16) { c.hit = true; G.touches++; G.combo = 0; sfx('err'); }
      for (const d of G.defs) { d.y += d.vy * dt; if (d.y < 40 || d.y > GH - 40) d.vy *= -1; if (Math.hypot(d.x - G.p.x, d.y - G.p.y) < 22) { G.failed = true; G.done = true; } }
      if (G.p.x >= GW - 30) G.done = true;
      if (G.t > 30) { G.failed = true; G.done = true; }
      G.score = Math.max(0, 1000 - G.t * 25 - G.touches * 80); G.combo = G.cones.filter(c => !c.hit && c.x < G.p.x).length;
    };
    G.draw = c => { bg(c); c.fillStyle = 'rgba(62,224,143,.25)'; c.fillRect(GW - 30, 0, 30, GH); for (const k of G.cones) { c.fillStyle = k.hit ? '#555' : '#ff8a3d'; c.beginPath(); c.moveTo(k.x, k.y - 12); c.lineTo(k.x - 9, k.y + 9); c.lineTo(k.x + 9, k.y + 9); c.fill(); } for (const d of G.defs) { c.fillStyle = '#ff4d5e'; c.beginPath(); c.arc(d.x, d.y, 15, 0, 7); c.fill(); } c.fillStyle = '#33d1ff'; c.beginPath(); c.arc(G.p.x, G.p.y, 13, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(G.p.x + 10, G.p.y + 6, 5, 0, 7); c.fill(); txt(c, `${G.t.toFixed(1)}s`, GW - 40, 26, 16, '#ffc845', 'right'); if (G.failed) txt(c, '被抢断 / 超时', GW / 2, GH / 2, 30, '#ff4d5e'); };
    G.result = () => (G.failed ? 0.15 : U.clamp(1.15 - G.t / 22 - G.touches * 0.08, 0.25, 1));
    G.info = () => `触碰锥桶 ${G.touches}`;
    return G;
  }
  // 4 极速冲刺
  function sprintGame({ spd, sfx }) {
    const G = { score: 0, combo: 0, dist: 0, v: 0, sta: 100, t: 0, beat: 0, last: null, good: 0, bad: 0 };
    const press = side => { const phase = (G.beat % 1); const inZone = Math.abs(phase - 0.5) < 0.16; if (G.last === side) { G.bad++; G.combo = 0; G.sta -= 6; return; } G.last = side; if (inZone) { G.v = Math.min(11, G.v + 1.2); G.good++; G.combo++; sfx('click'); } else { G.v = Math.max(0, G.v - 0.6); G.sta -= 4; G.combo = 0; G.bad++; } };
    G.key = (k, d) => { if (!d) return; if (k === 'ArrowLeft') press('L'); if (k === 'ArrowRight') press('R'); };
    G.down = x => press(x < GW / 2 ? 'L' : 'R');
    G.update = dt => { G.t += dt; G.beat += dt * 2.2 * spd; G.v = Math.max(0, G.v - dt * 1.4) * (G.sta < 30 ? 0.995 : 1); G.sta = Math.min(100, G.sta + dt * 4); G.dist += G.v * dt; G.score = G.dist * 10; if (G.dist >= 100) G.done = true; if (G.t > 25) G.done = true; };
    G.draw = c => { bg(c, '#122a4a'); for (let i = 0; i <= 10; i++) { const x = 40 + i * (GW - 80) / 10; c.strokeStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(x, 150); c.lineTo(x, 260); c.stroke(); txt(c, i * 10 + 'm', x, 280, 11, '#9fb3cc'); } const px = 40 + Math.min(1, G.dist / 100) * (GW - 80); c.fillStyle = '#33d1ff'; c.beginPath(); c.arc(px, 205, 16, 0, 7); c.fill();
      const bx = 180, bw = 400, ph = G.beat % 1; c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(bx, 330, bw, 22); c.fillStyle = 'rgba(62,224,143,.6)'; c.fillRect(bx + bw * 0.34, 330, bw * 0.32, 22); c.fillStyle = '#fff'; c.fillRect(bx + bw * ph - 3, 326, 6, 30);
      c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(20, 30, 160, 12); c.fillStyle = G.sta > 40 ? '#3ee08f' : '#ff4d5e'; c.fillRect(20, 30, 160 * G.sta / 100, 12); txt(c, '体力', 20, 24, 12, '#9fb3cc', 'left'); txt(c, `${G.t.toFixed(2)}s  速度 ${G.v.toFixed(1)}m/s`, GW - 20, 36, 16, '#ffc845', 'right'); };
    G.result = () => (G.dist < 100 ? G.dist / 100 * 0.5 : U.clamp(1.6 - G.t / 18, 0.3, 1)) * (G.good / Math.max(1, G.good + G.bad * 0.5));
    G.info = () => `${Math.min(100, G.dist).toFixed(0)}m`;
    return G;
  }
  // 5 防守大师
  function defendGame({ spd, sfx }) {
    const G = { score: 0, combo: 0, round: 0, total: 10, state: 'wait', t: 0, dir: 0, fake: 0, ok: 0, msg: '', go: 0 };
    const next = () => { G.round++; if (G.round > G.total) { G.done = true; return; } G.state = 'feint'; G.t = 0; G.dir = Math.floor(Math.random() * 3); G.fake = Math.floor(Math.random() * 3); G.go = 0.9 + Math.random() * 1.1; G.msg = ''; };
    G.key = (k, d) => { if (!d || G.state === 'result') return; const map = { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2 }; if (!(k in map)) return; if (G.state === 'feint') { G.msg = '过早出脚，被晃过！'; G.combo = 0; G.state = 'result'; G.t = 0; return; } if (G.state === 'go') { const ok = map[k] === G.dir && G.t < 0.42 / spd; if (ok) { G.ok++; G.combo++; G.score += 100 + G.combo * 20 + Math.round((0.42 / spd - G.t) * 300); G.msg = '漂亮的拦截！'; sfx('ELITE'); } else { G.combo = 0; G.msg = map[k] === G.dir ? '反应慢了' : '方向判断错误'; } G.state = 'result'; G.t = 0; } };
    G.update = dt => { G.t += dt; if (G.state === 'wait' && G.t > 0.8) next(); else if (G.state === 'feint' && G.t > G.go / spd) { G.state = 'go'; G.t = 0; } else if (G.state === 'go' && G.t > 0.6 / spd) { G.msg = '没有出脚，对手突破'; G.combo = 0; G.state = 'result'; G.t = 0; } else if (G.state === 'result' && G.t > 0.9) { G.state = 'wait'; G.t = 0.5; } };
    G.draw = c => { bg(c); const ax = GW / 2, ay = 150; const dx = [-1, 0, 1]; let ox = 0, oy = 0; if (G.state === 'feint') ox = Math.sin(G.t * 14) * 10 + dx[G.fake] * 8; if (G.state === 'go') { ox = dx[G.dir] * G.t * 260 * spd; oy = (G.dir === 1 ? 1 : .4) * G.t * 160 * spd; } c.fillStyle = '#ff4d5e'; c.beginPath(); c.arc(ax + ox, ay + oy, 18, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ax + ox, ay + oy + 22, 6, 0, 7); c.fill(); c.fillStyle = '#33d1ff'; c.beginPath(); c.arc(GW / 2, 320, 18, 0, 7); c.fill(); if (G.state === 'go') { c.strokeStyle = '#ffc845'; c.lineWidth = 3; c.beginPath(); c.arc(ax + ox, ay + oy, 26, 0, 7); c.stroke(); } txt(c, G.msg, GW / 2, 390, 20, '#ffc845'); txt(c, `第 ${Math.min(G.round, G.total)}/${G.total} 次`, 20, 26, 14, '#9fb3cc', 'left'); txt(c, '← ↑ →', GW - 20, 26, 14, '#9fb3cc', 'right'); };
    G.result = () => G.ok / G.total;
    G.info = () => `拦截 ${G.ok}`;
    return G;
  }
  // 6 门将反应
  function keeperGame({ spd, sfx }) {
    const G = { score: 0, combo: 0, gx: GW / 2, gy: 200, shot: null, n: 0, total: 12, saves: 0, dive: 0, msg: '' };
    const fire = () => { G.n++; if (G.n > G.total) { G.done = true; return; } const tx = 150 + Math.random() * (GW - 300), ty = 90 + Math.random() * 160; G.shot = { fx: GW / 2 + (Math.random() - .5) * 200, fy: GH - 20, tx, ty, k: 0, sp: (0.9 + G.n * 0.08) * spd }; G.dive = 0; };
    G.move = (x, y) => { G.gx = U.clamp(x, 140, GW - 140); G.gy = U.clamp(y, 80, 260); };
    G.down = () => { if (G.shot && !G.dive) G.dive = 0.25; };
    G.update = dt => { if (!G.shot) { G.t = (G.t || 0) + dt; if (G.t > 0.7) { G.t = 0; fire(); } return; } const s = G.shot; s.k += dt * s.sp; if (G.dive > 0) G.dive -= dt; const x = s.fx + (s.tx - s.fx) * s.k, y = s.fy + (s.ty - s.fy) * s.k; const reach = G.dive > 0 ? 60 : 30; if (s.k > 0.75 && Math.hypot(x - G.gx, y - G.gy) < reach) { G.saves++; G.combo++; G.score += 100 + G.combo * 20; G.msg = G.dive > 0 ? '飞身扑救！' : '稳稳没收'; G.shot = null; sfx('MASTER'); return; } if (s.k >= 1) { G.combo = 0; G.msg = '球进了'; G.shot = null; } };
    G.draw = c => { bg(c); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(130, 60, GW - 260, 220); c.fillStyle = G.dive > 0 ? '#ffc845' : '#9b5de5'; c.beginPath(); c.ellipse(G.gx, G.gy, G.dive > 0 ? 55 : 28, 22, 0, 0, 7); c.fill(); if (G.shot) { const s = G.shot; const x = s.fx + (s.tx - s.fx) * s.k, y = s.fy + (s.ty - s.fy) * s.k; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 6 + s.k * 6, 0, 7); c.fill(); } txt(c, G.msg, GW / 2, 330, 20, '#ffc845'); txt(c, `第 ${Math.min(G.n, G.total)}/${G.total} 脚射门`, 20, 26, 14, '#9fb3cc', 'left'); };
    G.result = () => G.saves / G.total * 1.15;
    G.info = () => `扑救 ${G.saves}`;
    return G;
  }
  // 7 点球心理战
  function penaltyGame({ spd, sfx }) {
    const G = { score: 0, combo: 0, n: 0, total: 6, dir: 1, pow: 0, up: true, hist: [0, 0, 0], state: 'aim', goals: 0, msg: '选择方向后按空格', anim: 0, gk: 1 };
    G.key = (k, d) => { if (!d) return; if (G.state !== 'aim') return; if (k === 'ArrowLeft') G.dir = 0; if (k === 'ArrowUp') G.dir = 1; if (k === 'ArrowRight') G.dir = 2; if (k === ' ') shoot(); };
    G.down = x => { if (G.state !== 'aim') return; G.dir = x < GW / 3 ? 0 : x > GW * 2 / 3 ? 2 : 1; shoot(); };
    function shoot() {
      G.n++; const tot = G.hist.reduce((a, b) => a + b, 0) + 3;
      const w = G.hist.map(x => (x + 1) / tot); G.gk = Math.random() < w[0] ? 0 : Math.random() < w[1] / (1 - w[0]) ? 1 : 2;
      G.hist[G.dir]++;
      const powOK = G.pow > 0.6 && G.pow < 0.88, over = G.pow > 0.95;
      let goal = !over && (G.gk !== G.dir || (G.dir !== 1 && powOK && Math.random() < 0.35));
      if (G.pow < 0.35 && G.gk === G.dir) goal = false;
      if (goal) { G.goals++; G.combo++; G.score += 100 + G.combo * 30 + (powOK ? 40 : 0); G.msg = '罚进！'; sfx('ELITE'); } else { G.combo = 0; G.msg = over ? '打飞了！' : '被门将扑出'; }
      G.state = 'anim'; G.anim = 0;
    }
    G.update = dt => { if (G.state === 'aim') { G.pow += (G.up ? 1 : -1) * dt * 1.2 * spd; if (G.pow > 1) { G.pow = 1; G.up = false; } if (G.pow < 0) { G.pow = 0; G.up = true; } } else { G.anim += dt; if (G.anim > 1.1) { G.state = 'aim'; G.msg = '选择方向后按空格'; if (G.n >= G.total) G.done = true; } } };
    G.draw = c => { bg(c); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(150, 60, GW - 300, 200); const zx = [230, GW / 2, GW - 230]; for (let i = 0; i < 3; i++) { c.fillStyle = i === G.dir && G.state === 'aim' ? 'rgba(51,209,255,.18)' : 'rgba(255,255,255,.03)'; c.fillRect(150 + i * (GW - 300) / 3, 60, (GW - 300) / 3, 200); } const gkx = G.state === 'anim' ? GW / 2 + (zx[G.gk] - GW / 2) * Math.min(1, G.anim * 3) : GW / 2; c.fillStyle = '#9b5de5'; c.beginPath(); c.ellipse(gkx, 200, 30, 40, 0, 0, 7); c.fill(); const bx = G.state === 'anim' ? GW / 2 + (zx[G.dir] - GW / 2) * Math.min(1, G.anim * 2.5) : GW / 2, by = G.state === 'anim' ? 330 - Math.min(1, G.anim * 2.5) * 180 : 330; c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, 9, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(GW / 2 - 150, 380, 300, 14); c.fillStyle = 'rgba(62,224,143,.6)'; c.fillRect(GW / 2 - 150 + 300 * 0.6, 380, 300 * 0.28, 14); c.fillStyle = '#ffc845'; c.fillRect(GW / 2 - 150 + 300 * G.pow - 3, 376, 6, 22); txt(c, G.msg, GW / 2, 40, 18, '#ffc845'); txt(c, `${G.goals}/${G.n}`, 20, 26, 16, '#9fb3cc', 'left'); };
    G.result = () => G.goals / G.total;
    G.info = () => `进球 ${G.goals}/${G.n}`;
    return G;
  }
  // 8 任意球大师
  function freekickGame({ spd, sfx }) {
    const G = { score: 0, combo: 0, n: 0, total: 6, goals: 0, aim: GW / 2, arc: 0.5, pow: 0, charging: false, ball: null, msg: '', wallX: GW / 2 };
    const reset = () => { G.wallX = GW / 2 + (Math.random() - .5) * 160; };
    reset();
    G.move = (x, y) => { G.aim = U.clamp(x, 120, GW - 120); G.arc = U.clamp(1 - (y - 120) / 260, 0, 1); };
    G.down = () => { if (!G.ball && G.n < G.total) { G.charging = true; G.pow = 0; } };
    G.up = () => {
      if (!G.charging) return; G.charging = false; G.n++;
      const err = Math.abs(G.pow - 0.72) * 200 * (1.2 - 0.2 * spd);
      const tx = G.aim + (Math.random() - .5) * err, height = G.arc * (G.pow > 0.9 ? 1.4 : 1);
      const overWall = height > 0.42 && height < 0.92, inGoal = tx > 220 && tx < GW - 220 && height < 0.95 && G.pow > 0.45;
      const blockedByWall = Math.abs(tx - G.wallX) < 90 && !overWall;
      G.ball = { tx, k: 0, ok: inGoal && !blockedByWall, corner: Math.min(tx - 220, GW - 220 - tx) < 50, wall: blockedByWall };
      sfx('click');
    };
    G.update = dt => {
      if (G.charging) G.pow = Math.min(1.1, G.pow + dt * 0.85 * spd);
      if (G.ball) { G.ball.k += dt * 1.6; if (G.ball.k >= 1) { const b = G.ball; if (b.ok) { G.goals++; G.combo++; G.score += 120 + (b.corner ? 80 : 0) + G.combo * 20; G.msg = b.corner ? '死角破门！' : '进球！'; sfx('MASTER'); } else { G.combo = 0; G.msg = b.wall ? '打在人墙上' : '偏出球门'; } G.ball = null; reset(); if (G.n >= G.total) G.done = true; } }
    };
    G.draw = c => {
      bg(c); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(220, 50, GW - 440, 120);
      c.fillStyle = 'rgba(255,200,69,.15)'; c.fillRect(220, 50, 50, 120); c.fillRect(GW - 270, 50, 50, 120);
      for (let i = -2; i <= 2; i++) { c.fillStyle = '#ff4d5e'; c.fillRect(G.wallX + i * 34 - 12, 240, 24, 50); }
      c.strokeStyle = 'rgba(51,209,255,.6)'; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(GW / 2, GH - 40); c.quadraticCurveTo((GW / 2 + G.aim) / 2 + (G.aim - GW / 2) * .3, 240 - G.arc * 160, G.aim, 110); c.stroke(); c.setLineDash([]);
      if (G.ball) { const b = G.ball, k = b.k; const x = GW / 2 + (b.tx - GW / 2) * k, y = GH - 40 + (110 - (GH - 40)) * k - Math.sin(Math.PI * k) * G.arc * 120; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); } else { c.fillStyle = '#fff'; c.beginPath(); c.arc(GW / 2, GH - 40, 8, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(GW - 60, 250, 22, 140); c.fillStyle = '#3ee08f'; c.fillRect(GW - 60, 250 + 140 * 0.2, 22, 140 * 0.16); c.fillStyle = G.pow > 0.9 ? '#ff4d5e' : '#33d1ff'; c.fillRect(GW - 56, 250 + 140 * (1 - Math.min(1, G.pow)), 14, 140 * Math.min(1, G.pow));
      txt(c, G.msg, GW / 2, GH - 80, 18, '#ffc845'); txt(c, `弧线 ${Math.round(G.arc * 100)}% · 剩余 ${G.total - G.n} 球`, 20, GH - 14, 14, '#9fb3cc', 'left');
    };
    G.result = () => G.goals / G.total * 0.85 + Math.min(0.15, G.score / 5000);
    G.info = () => `进球 ${G.goals}/${G.n}`;
    return G;
  }
  // 9 身体训练
  function physicalGame({ spd, keys, sfx }) {
    const G = { score: 0, combo: 0, t: 0, x: 0, v: 0, push: 0, inZone: 0, hits: 0, holding: false, falls: 0, shove: 1.2 };
    G.down = () => { G.holding = true; }; G.up = () => { G.holding = false; };
    G.update = dt => {
      G.t += dt; if (G.t >= 20) { G.done = true; return; }
      G.shove -= dt; if (G.shove <= 0) { G.v += (0.9 + Math.random() * 1.2) * spd; G.shove = 0.8 + Math.random() * 1.4 / spd; G.hits++; }
      const hold = G.holding || keys[' '];
      if (hold) G.v -= 2.6 * dt * (1 + Math.max(0, G.x) * 0.5);
      G.v -= G.x * 0.6 * dt; G.v *= 0.985; G.x += G.v * dt;
      if (Math.abs(G.x) > 1) { G.falls++; G.combo = 0; G.x = 0; G.v = 0; sfx('err'); }
      if (Math.abs(G.x) < 0.25) { G.inZone += dt; G.combo = Math.floor(G.inZone); }
      G.score = Math.round(G.inZone * 50 - G.falls * 80);
    };
    G.draw = c => { bg(c, '#1a1a2e'); const cx = GW / 2, w2 = 300; c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(cx - w2, 200, w2 * 2, 30); c.fillStyle = 'rgba(62,224,143,.5)'; c.fillRect(cx - w2 * .25, 200, w2 * .5, 30); c.fillStyle = 'rgba(255,77,94,.35)'; c.fillRect(cx - w2, 200, 40, 30); c.fillRect(cx + w2 - 40, 200, 40, 30); c.fillStyle = '#fff'; c.fillRect(cx + G.x * w2 - 4, 192, 8, 46);
      c.fillStyle = '#33d1ff'; c.beginPath(); c.arc(cx + G.x * 60, 320, 24, 0, 7); c.fill(); c.fillStyle = '#ff4d5e'; c.beginPath(); c.arc(cx + G.x * 60 - 60 + (G.shove < 0.15 ? 18 : 0), 320, 22, 0, 7); c.fill();
      txt(c, `${(20 - G.t).toFixed(1)}s`, GW - 20, 30, 18, '#ffc845', 'right'); txt(c, '按住 空格/鼠标 发力对抗', cx, 140, 16, '#9fb3cc'); txt(c, `失衡 ${G.falls} 次`, 20, 30, 14, '#9fb3cc', 'left'); };
    G.result = () => U.clamp(G.inZone / 14 - G.falls * 0.08, 0, 1);
    G.info = () => `平衡区 ${G.inZone.toFixed(1)}s`;
    return G;
  }
  // 10 战术解谜
  function tacticGame({ spd, sfx }) {
    const LV = [
      { ap: 4, mates: [[120, 210], [330, 110], [340, 310], [520, 200], [665, 140]], defs: [[240, 160], [430, 160], [450, 290], [600, 200], [690, 250]] },
      { ap: 4, mates: [[120, 300], [270, 90], [390, 330], [540, 110], [670, 290]], defs: [[210, 210], [350, 190], [470, 230], [600, 150], [640, 210]] },
      { ap: 3, mates: [[140, 200], [320, 70], [360, 340], [560, 330], [680, 110]], defs: [[250, 160], [420, 210], [500, 120], [620, 230], [700, 300]] },
    ];
    const G = { score: 0, combo: 0, lv: 0, holder: 0, ap: 0, mates: [], defs: [], msg: '', solved: 0, wait: 0 };
    const load = () => { const L = LV[G.lv]; G.mates = L.mates.map(([x, y]) => ({ x, y })); G.defs = L.defs.map(([x, y]) => ({ x, y })); G.ap = L.ap; G.holder = 0; G.msg = `第 ${G.lv + 1} 关：${L.ap} 行动点`; };
    load();
    const BOX = { x: GW - 150, y: 90, w: 150, h: 240 };
    const inBox = m => m.x > BOX.x && m.y > BOX.y && m.y < BOX.y + BOX.h;
    const blocked = (a, b) => G.defs.some(d => { const sd = U.segDist(d, a, b); return sd.d < 26 && sd.t > 0.05 && sd.t < 0.98; });
    const next = (ok) => { if (ok) { G.solved++; G.combo++; G.score += 200 + G.ap * 80; G.msg = '创造单刀！'; sfx('WORLD'); } else { G.combo = 0; G.msg = '行动点耗尽 / 被断'; } G.wait = 1.2; };
    G.down = (x, y) => {
      if (G.wait > 0 || G.done) return;
      const i = G.mates.findIndex((m, k) => k !== G.holder && Math.hypot(m.x - x, m.y - y) < 24); if (i < 0) return;
      const a = G.mates[G.holder], b = G.mates[i];
      G.ap--;
      if (blocked(a, b)) { next(false); return; }
      G.holder = i; sfx('click');
      for (const d of G.defs) { const dx = b.x - d.x, dy = b.y - d.y, dd = Math.hypot(dx, dy); const step = Math.min(dd - 20, 30 * spd); if (step > 0) { d.x += dx / dd * step; d.y += dy / dd * step; } }
      const free = !G.defs.some(d => Math.hypot(d.x - b.x, d.y - b.y) < 48);
      if (inBox(b) && free) { next(true); return; }
      if (G.ap <= 0) next(false);
    };
    G.update = dt => { if (G.wait > 0) { G.wait -= dt; if (G.wait <= 0) { G.lv++; if (G.lv >= LV.length) G.done = true; else load(); } } };
    G.draw = c => { bg(c); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.strokeRect(BOX.x, BOX.y, BOX.w, BOX.h); c.fillStyle = 'rgba(255,200,69,.06)'; c.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
      const h0 = G.mates[G.holder];
      G.mates.forEach((m, i) => { if (i !== G.holder) { c.strokeStyle = blocked(h0, m) ? 'rgba(255,77,94,.35)' : 'rgba(62,224,143,.35)'; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(h0.x, h0.y); c.lineTo(m.x, m.y); c.stroke(); c.setLineDash([]); } });
      for (const d of G.defs) { c.fillStyle = '#ff4d5e'; c.beginPath(); c.arc(d.x, d.y, 14, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,77,94,.2)'; c.beginPath(); c.arc(d.x, d.y, 48, 0, 7); c.stroke(); }
      G.mates.forEach((m, i) => { c.fillStyle = i === G.holder ? '#ffc845' : '#33d1ff'; c.beginPath(); c.arc(m.x, m.y, 15, 0, 7); c.fill(); });
      txt(c, G.msg, GW / 2, 30, 18, '#ffc845'); txt(c, `AP ${G.ap}`, 20, GH - 14, 16, '#33d1ff', 'left'); txt(c, '绿色虚线=安全传球线路  红色=会被拦截', GW - 20, GH - 14, 12, '#9fb3cc', 'right'); };
    G.setLevel = i => { G.lv = i; load(); }; G.LV = LV;
    G.result = () => G.solved / LV.length * 0.9 + Math.min(0.1, G.score / 4000);
    G.info = () => `破解 ${G.solved}/${LV.length}`;
    return G;
  }
  // ---------- 训练中心页面 ----------
  function trainingCenter(w, c, params) {
    const players = c.squad.concat(c.youth).map(id => w.players[id]).sort((a, b) => b.ovr - a.ovr);
    let sel = params.pid ? w.players[params.pid] : players.find(p => p.pos !== 'GK') || players[0];
    const key = w.year * 100 + w.week;
    const left = h('div', { class: 'panel col scroll', style: { maxHeight: 'calc(100vh - 160px)', minWidth: '260px' } }, h('h3', null, '选择球员'), players.map(p => { const used = p.trainWeek === key ? p.trainCount : 0; return h('div', { class: 'benchp', style: { borderColor: sel && p.id === sel.id ? 'var(--cyan)' : '' }, onclick: () => NX.UI.go('career', { tab: 'training', pid: p.id }) }, face(p, 26, w), ovrBadge(p.ovr), h('div', { class: 'grow' }, h('div', null, p.short + (p.youth ? '（青训）' : '')), h('div', { class: 'dim', style: { fontSize: '11px' } }, `${p.pos} · 体能 ${Math.round(p.fitness)} · 本周 ${used}/${NX.Club.DAILY_LIMIT}`))); }));
    const rec = w.trainingRecords || (w.trainingRecords = {});
    const right = h('div', { class: 'col grow' });
    const e=NX.Club.staffEffects(w,c);
    right.appendChild(h('div',{class:'panel col'},h('b',null,'训练与康复团队'),h('div',{class:'hint'},'训练收益 ×'+e.training.toFixed(2)+' · 身体训练 ×'+e.physical.toFixed(2)+' · 疲劳 ×'+e.fatigue.toFixed(2)+' · 伤病风险 ×'+e.injurySafety.toFixed(2)),h('div',{class:'hint'},'每周恢复体能 +'+Math.round(e.recovery)+' · 康复额外进度 '+Math.round(e.rehab*100)+'% · 士气最多 +'+e.morale)));
    if (sel) {
      const used = sel.trainWeek === key ? sel.trainCount : 0;
      right.appendChild(h('div', { class: 'panel row' }, NX.UI.playerCard(sel, w, { mini: true }), h('div', { class: 'col grow' }, h('b', null, `${sel.name} 的训练`), h('div', { class: 'hint' }, `本周已训练 ${used}/${NX.Club.DAILY_LIMIT} 次（游戏日程以“周”为单位）。同周第2、3次训练收益分别衰减至 60%、35%；每次训练消耗体能；达到潜力上限后几乎不再成长；进攻/防守/门将教练评分会放大收益。`), NX.UI.radarEl(sel, null, 190))));
      const fits = k => NX.Club.TRAIN_MAP[k].some(x => sel.sub[x] != null);
      right.appendChild(h('div', { class: 'grid g3' }, Object.entries(GAMES).map(([k, g]) => h('div', { class: 'facility', style: { opacity: fits(k) ? 1 : .45 } }, h('b', null, g.name + (fits(k) ? '' : '（不适用于该位置）')), h('div', { class: 'hint' }, g.desc), h('div', { class: 'tag' }, '提升：' + g.attrs), h('div', { class: 'hint' }, `最高纪录：${rec[k] ? rec[k].g + '（' + rec[k].s + '）' : '—'}`),
        h('div', { class: 'row' }, ['easy', 'normal', 'hard'].map(d => h('button', { class: 'btn sm ' + (d === 'normal' ? 'primary' : ''), disabled: used >= NX.Club.DAILY_LIMIT || !fits(k), onclick: () => play(k, d) }, { easy: '简单', normal: '普通', hard: '困难' }[d]))),
        h('button', { class: 'btn sm ghost', disabled: used >= NX.Club.DAILY_LIMIT || !fits(k), onclick: () => { const r = NX.Club.autoTrain(w, c, sel, k); showResult(r, null); } }, '自动训练（B 级 × 教练 80–110%）')))));
      right.appendChild(h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { let n = 0; for (const p of c.squad.map(id => w.players[id])) { const r = NX.Club.autoTrain(w, c, p); if (r.ok) n++; } toast(`一线队 ${n} 名球员完成自动训练`); refresh(); } }, '一线队全员自动训练一次')));
    }
    function play(k, diff) {
      const def = GAMES[k];
      let close;
      const game = runGame(def, diff, (score01, G) => {
        const diffMult = { easy: 0.85, normal: 1, hard: 1.12 }[diff];
        const s = U.clamp(score01 * diffMult, 0, 1);
        const r = NX.Club.applyTraining(w, c, sel, k, s);
        if (r.ok) { const old = rec[k]; if (!old || G.score > old.s) rec[k] = { s: Math.round(G.score), g: r.grade, who: sel.name }; }
        close(); showResult(r, Math.round(G.score));
      });
      close = modal(h('div', { class: 'col', style: { width: '800px' } }, h('div', { class: 'hint' }, def.desc), game.el, h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn sm', onclick: () => game.skip() }, '提前结算'))), { title: `${def.name} · ${sel.name}`, onClose: () => game.cleanup() });
    }
    function showResult(r, score) {
      if (!r.ok) { toast(r.why, 'bad'); return; }
      const col = { 'S+': '#ff7ae0', S: '#ffc845', A: '#a66bff', B: '#33d1ff', C: '#8193ad', D: '#ff4d5e' }[r.grade];
      sfx(r.grade.startsWith('S') ? 'WORLD' : r.grade === 'A' ? 'MASTER' : 'click');
      modal(h('div', { class: 'col', style: { width: '420px', alignItems: 'center' } }, h('div', { class: 'gradebig', style: { color: col } }, r.grade), score != null ? h('div', null, '得分 ' + score) : h('div', { class: 'dim' }, '自动训练'),
        h('div', { class: 'col', style: { width: '100%' } }, Object.entries(r.gains).map(([k, g]) => h('div', { class: 'row between hint' }, h('span', null, (Object.values(M.SUB).flat().find(x => x[0] === k) || [k, k])[1]), h('span', null, `经验 +${g.amt}${g.up ? `　→ 属性 +${g.up}` : ''}`)))),
        h('div', { class: 'hint' }, `收益系数 ${Math.round(r.decay * 100)}% · 体能 -${r.fatigue} · 本周剩余 ${r.left} 次`), h('div',{class:r.hurt?'bad':'good'},r.hurt?'训练中受伤（预计缺阵1周）':'士气 +'+r.moraleGain+' · 受伤风险 '+(r.risk*100).toFixed(1)+'%'), r.ovrAfter !== r.ovrBefore ? h('div', { class: 'good' }, `总评 ${r.ovrBefore} → ${r.ovrAfter}`) : null,
        h('button', { class: 'btn primary', onclick: () => { document.querySelectorAll('.modal-bg').forEach(x => x.remove()); refresh(); } }, '确定')), { title: '训练结果' });
    }
    return h('div', { class: 'row', style: { alignItems: 'flex-start' } }, left, right);
  }
  NX.UI.trainingCenter = trainingCenter;
  NX.UI.TRAIN_GAMES = GAMES;
})(globalThis.NX = globalThis.NX || {});

