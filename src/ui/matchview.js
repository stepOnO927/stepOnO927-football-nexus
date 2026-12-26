// 比赛界面：Canvas 渲染器（与逻辑解耦）+ 玩家操作 + AI 驱动 + 换人/战术/回放
(function (NX) {
  'use strict';
  const { h, App, Screens, go, toast, modal, confirm, Settings, sfx, ovrBadge, face, sel } = NX.UI;
  const U = NX.U, MG = NX.MG, Mt = NX.Match;
  const L = 105, W = 68;

  // ---------------- 渲染器 ----------------
  function Renderer(canvas, S) {
    const R = { S, disp: {}, ball: { x: S.ball.x, y: S.ball.y, z: 0 }, steps: [], cur: null, fx: [], busy: false, hover: null, sel: null, mode: null, preview: null, range: null, marks: true, replay: null, flash: 0, crowd: [] };
    for (const id in S.P) R.disp[id] = { x: S.P[id].x, y: S.P[id].y };
    for (let i = 0; i < 160; i++) R.crowd.push({ x: Math.random(), y: Math.random(), c: Math.random() < .5 ? S.teams[0].colors[0] : S.teams[1].colors[0], p: Math.random() * 6 });
    let scale = 1, ox = 0, oy = 0;
    function layout() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!r.width || !r.height) return;
      const width = Math.max(1, Math.round(r.width * dpr)), height = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      scale = Math.min(canvas.width / (L + 10), canvas.height / (W + 10)); ox = (canvas.width - L * scale) / 2; oy = (canvas.height - W * scale) / 2;
    }
    R.toPx = (x, y) => [ox + x * scale, oy + y * scale];
    R.toScreen = (x, y) => { const r = canvas.getBoundingClientRect(); return [r.left + (ox + x * scale) * r.width / canvas.width, r.top + (oy + y * scale) * r.height / canvas.height]; };
    R.toPitch = (cx, cy) => { const r = canvas.getBoundingClientRect(); return [((cx - r.left) * canvas.width / r.width - ox) / scale, ((cy - r.top) * canvas.height / r.height - oy) / scale]; };
    R.layout = layout;
    R.pickRadius = () => matchMedia('(pointer:coarse)').matches
      ? Math.min(5.5, Math.max(2.6, 18 * canvas.width / (canvas.clientWidth || 1) / scale)) : 2.6;
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(layout) : null;
    // 将逻辑层产生的动画事件转为“片段时间线”：每个动画有 at/dur（比赛秒），球员移动与足球飞行并行播放
    R.clips = []; R.clip = null; R.ballOwner = S.ball.owner;
    R.consume = (anims, instant) => {
      if (R.recording) R.recording.push(...anims);
      if (!anims.length) return Promise.resolve();
      if (instant || !Settings.matchAnim) { for (const a of anims) if (!['move', 'ball', 'own', 'reset'].includes(a.t)) startFx(a, true); R.sync(); return Promise.resolve(); }
      const clip = { tracks: {}, balls: [], owns: [], events: [], resets: [], len: 0, pause: 0 };
      for (const a of anims) {
        const at = a.at || 0, dur = a.dur || 0;
        if (a.t === 'move') (clip.tracks[a.id] || (clip.tracks[a.id] = [])).push({ at, dur, fx: a.fx, fy: a.fy, x: a.x, y: a.y });
        else if (a.t === 'ball') clip.balls.push({ at, dur, fx: a.fx, fy: a.fy, x: a.x, y: a.y, arc: a.arc, shot: a.shot });
        else if (a.t === 'own') clip.owns.push({ at, id: a.id });
        else if (a.t === 'reset') clip.resets.push({ at, pos: a.pos, ball: a.ball });
        else { clip.events.push({ at, a }); if (a.t === 'goal') clip.pause += 1.3; if (a.t === 'banner') clip.pause += 0.6; }
        clip.len = Math.max(clip.len, at + dur);
      }
      for (const id in clip.tracks) clip.tracks[id].sort((p, q) => p.at - q.at);
      clip.owns.sort((p, q) => p.at - q.at);
      R.clips.push(clip); R.busy = true;
      return new Promise(res => { clip.done = res; });
    };
    R.sync = () => { for (const id in S.P) { R.disp[id] = R.disp[id] || {}; R.disp[id].x = S.P[id].x; R.disp[id].y = S.P[id].y; } R.ball.x = S.ball.x; R.ball.y = S.ball.y; R.ball.z = 0; R.ballOwner = S.ball.owner; };
    function startFx(f, quiet) {
      const now = performance.now();
      if (f.t === 'goal') { R.flash = now; if (!quiet) sfx('goal'); R.fx.push({ t: 'burst', team: f.team, id: f.id, at: now, dur: 1600 }); R.banner(`GOAL!`, S.teams[f.team].colors[0]); }
      else if (f.t === 'banner') R.banner(f.text);
      else if (f.t === 'card') { if (!quiet) sfx('card'); R.fx.push({ t: 'card', id: f.id, color: f.color, at: now, dur: 1400 }); }
      else if (f.t === 'skill') { if (!quiet) sfx('skill'); R.fx.push({ t: 'skill', id: f.id, name: f.name, at: now, dur: 1500 }); }
      else if (f.t === 'text') R.fx.push({ t: 'text', x: f.x, y: f.y, text: f.text, color: f.color, at: now, dur: 1000 });
      else if (f.t === 'save') R.fx.push({ t: 'save', id: f.id, x: f.x, y: f.y, at: now, dur: 700 });
    }
    R.banner = () => {};
    R.paused = false; R.speedK = 1; R.gameT = 0;
    const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    let lastNow = 0;
    function advance(now) {
      const dtMs = lastNow ? Math.min(100, now - lastNow) : 0; lastNow = now;
      if (!R.clip && R.clips.length) {
        const c = R.clip = R.clips.shift(); c.t = 0; c.ei = 0; c.ri = 0; c.oi = 0;
        c.start = {}; for (const id in c.tracks) { const d = R.disp[id]; const f = c.tracks[id][0]; c.start[id] = d ? { x: d.x, y: d.y } : { x: f.fx, y: f.fy }; }
      }
      const c = R.clip;
      if (!c) { if (R.busy) { R.busy = false; R.sync(); } return; }
      if (!R.paused || R.stepping) c.t += dtMs / 1000 / ((NX.TUNE.dispK || 0.45)) * (Settings.animSpeed || 1) * R.speedK;
      const t = c.t;
      while (c.ri < c.resets.length && c.resets[c.ri].at <= t) { const r = c.resets[c.ri++]; for (const id in r.pos) R.disp[id] = { x: r.pos[id][0], y: r.pos[id][1] }; R.ball.x = r.ball[0]; R.ball.y = r.ball[1]; for (const id in c.tracks) if (c.tracks[id][0].at >= r.at) c.start[id] = R.disp[id] ? { x: R.disp[id].x, y: R.disp[id].y } : c.start[id]; }
      while (c.ei < c.events.length && c.events[c.ei].at <= t) startFx(c.events[c.ei++].a);
      while (c.oi < c.owns.length && c.owns[c.oi].at <= t) R.ballOwner = c.owns[c.oi++].id;
      for (const id in c.tracks) {
        const segs = c.tracks[id]; let pos = null;
        for (let i = segs.length - 1; i >= 0; i--) { const sg = segs[i]; if (sg.at <= t) { const k = sg.dur > 0 ? Math.min(1, (t - sg.at) / sg.dur) : 1; const f = i === 0 ? c.start[id] : { x: sg.fx, y: sg.fy }; const e = sg.dur > 1 ? k : ease(k); pos = { x: f.x + (sg.x - f.x) * e, y: f.y + (sg.y - f.y) * e }; break; } }
        if (pos) R.disp[id] = pos;
      }
      // 足球：飞行中按轨迹移动；否则贴在当前持球人脚下
      let flying = null; for (const b of c.balls) if (b.at <= t && t < b.at + b.dur) flying = b;
      if (flying) { const k = (t - flying.at) / flying.dur; R.ball.x = flying.fx + (flying.x - flying.fx) * k; R.ball.y = flying.fy + (flying.y - flying.fy) * k; R.ball.z = flying.arc || flying.shot ? Math.sin(Math.PI * k) * (flying.arc ? 6 : 1.2) : 0; }
      else {
        const owner = R.ballOwner && R.disp[R.ballOwner];
        const lastB = c.balls.filter(b => b.at + b.dur <= t).pop();
        const ownAt = c.owns.filter(o => o.at <= t).pop();
        if (owner && (!lastB || !ownAt || ownAt.at >= lastB.at + lastB.dur - 1e-6 || !c.balls.length)) { R.ball.x = owner.x + 0.6; R.ball.y = owner.y + 0.3; R.ball.z = 0; }
        else if (lastB) { R.ball.x = lastB.x; R.ball.y = lastB.y; R.ball.z = 0; }
      }
      if (t >= c.len + c.pause) { R.clip = null; R.stepping = false; if (!R.clips.length) { R.busy = false; R.sync(); } if (c.done) c.done(); }
    }
    function draw(now) {
      const c = canvas.getContext('2d'); const cw = canvas.width, ch = canvas.height;
      c.clearRect(0, 0, cw, ch);
      // 观众席与灯光
      const lightK = 0.6 + 0.4 * Math.sin(now / 1800);
      c.fillStyle = '#050a14'; c.fillRect(0, 0, cw, ch);
      if (!Settings.lowfx) for (const p of R.crowd) { const x = p.x * cw, y = p.y < .5 ? p.y * oy * 1.6 : ch - (p.y - .5) * oy * 1.6; c.globalAlpha = .25 + .2 * Math.sin(now / 400 + p.p); c.fillStyle = p.c; c.fillRect(x, y, 3, 3); }
      c.globalAlpha = 1;
      const [px0, py0] = R.toPx(0, 0);
      // 草皮条纹
      for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#0d4a33' : '#0f533a'; c.fillRect(px0 + i * L / 12 * scale, py0, L / 12 * scale + 1, W * scale); }
      const g = c.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw * .6); g.addColorStop(0, `rgba(120,220,255,${.06 * lightK})`); g.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = g; c.fillRect(px0, py0, L * scale, W * scale);
      if (R.flash && now - R.flash < 500) { c.fillStyle = `rgba(255,255,255,${.35 * (1 - (now - R.flash) / 500)})`; c.fillRect(0, 0, cw, ch); }
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = Math.max(1, scale * .15);
      const line = (x1, y1, x2, y2) => { const a = R.toPx(x1, y1), b = R.toPx(x2, y2); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); };
      const rect = (x, y, w2, h2) => { const a = R.toPx(x, y); c.strokeRect(a[0], a[1], w2 * scale, h2 * scale); };
      rect(0, 0, L, W); line(L / 2, 0, L / 2, W);
      c.beginPath(); c.arc(...R.toPx(L / 2, W / 2), 9.15 * scale, 0, 7); c.stroke();
      rect(0, W / 2 - 20.16, 16.5, 40.32); rect(L - 16.5, W / 2 - 20.16, 16.5, 40.32); rect(0, W / 2 - 9.16, 5.5, 18.32); rect(L - 5.5, W / 2 - 9.16, 5.5, 18.32);
      c.fillStyle = 'rgba(255,255,255,.85)'; [[11, W / 2], [L - 11, W / 2], [L / 2, W / 2]].forEach(([x, y]) => { c.beginPath(); c.arc(...R.toPx(x, y), scale * .35, 0, 7); c.fill(); });
      c.lineWidth = scale * .35; c.strokeStyle = '#fff'; line(0, W / 2 - 3.66, 0, W / 2 + 3.66); line(L, W / 2 - 3.66, L, W / 2 + 3.66);
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; rect(-1.5, W / 2 - 3.66, 1.5, 7.32); rect(L, W / 2 - 3.66, 1.5, 7.32);
      // 越位线（当前进攻方）
      if (S.phase === 'attack' && !S.ended) { const att = S.poss; const d = MG.onPitch(S, 1 - att).map(o => MG.prog(att, o.x)).sort((a, b) => b - a); if (d.length > 1 && d[1] > L / 2) { const x = att === 0 ? d[1] : L - d[1]; c.strokeStyle = 'rgba(255,200,69,.35)'; c.setLineDash([4, 6]); line(x, 0, x, W); c.setLineDash([]); } }
      // 范围
      if (R.range) { c.strokeStyle = 'rgba(51,209,255,.5)'; c.fillStyle = 'rgba(51,209,255,.07)'; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.beginPath(); c.arc(...R.toPx(R.range.x, R.range.y), R.range.r * scale, 0, 7); c.fill(); c.stroke(); c.setLineDash([]); }
      // 盯人线
      if (R.marks) for (const m of Object.values(S.P)) { if (m.off || !m.mark || !S.P[m.mark]) continue; const a = R.disp[m.id], b = R.disp[m.mark]; if (!a || !b) continue; c.strokeStyle = 'rgba(255,200,69,.45)'; c.setLineDash([3, 4]); c.lineWidth = 1.2; const p1 = R.toPx(a.x, a.y), p2 = R.toPx(b.x, b.y); c.beginPath(); c.moveTo(...p1); c.lineTo(...p2); c.stroke(); c.setLineDash([]); }
      // 预览线
      if (R.preview && R.preview.line) { const pv = R.preview; const col = pv.p > .7 ? '#3ee08f' : pv.p > .4 ? '#ffc845' : '#ff4d5e'; c.strokeStyle = col; c.lineWidth = 2.5; c.setLineDash([8, 5]); c.lineDashOffset = -now / 30; const a = R.toPx(pv.line[0], pv.line[1]), b = R.toPx(pv.line[2], pv.line[3]); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]); c.font = `bold ${Math.round(scale * 2.2)}px sans-serif`; c.fillStyle = col; c.fillText(Math.round(pv.p * 100) + '%', b[0] + 8, b[1] - 8); if (pv.line2) { const d2 = R.toPx(pv.line2[0], pv.line2[1]); c.strokeStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.moveTo(...b); c.lineTo(...d2); c.stroke(); } }
      if (R.insp && R.insp.on) drawInspector(c, now);
      // 球员
      const rad = Math.max(6, scale * 1.35);
      const ballOwner = S.ball.owner;
      for (const m of Object.values(S.P)) {
        if (m.off || !S.teams[m.team].on.includes(m.id)) continue;
        const d = R.disp[m.id] || m; const [x, y] = R.toPx(d.x, d.y);
        const T = S.teams[m.team];
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + 2, y + rad * .7, rad, rad * .45, 0, 0, 7); c.fill();
        const col = m.ref.pos === 'GK' ? (m.team === 0 ? '#ffd23f' : '#9b5de5') : T.colors[0];
        c.fillStyle = col; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
        c.lineWidth = 2; c.strokeStyle = T.colors[1] || '#fff'; c.stroke();
        if (ballOwner === m.id) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, rad + 3.5 + Math.sin(now / 150), 0, 7); c.stroke(); }
        if (R.sel === m.id) { c.strokeStyle = '#33d1ff'; c.lineWidth = 3; c.shadowColor = '#33d1ff'; c.shadowBlur = 12; c.beginPath(); c.arc(x, y, rad + 6, 0, 7); c.stroke(); c.shadowBlur = 0; }
        if (R.hover === m.id) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, rad + 5, 0, 7); c.stroke(); }
        c.fillStyle = luminance(col) > .55 ? '#071022' : '#fff'; c.font = `bold ${Math.round(rad * .95)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(m.slot + 1), x, y + .5);
        c.font = `${Math.round(rad * .8)}px sans-serif`; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText(NX.M.displayName(m.ref).slice(0, 8), x, y + rad + rad * .8);
        // 体力条
        c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(x - rad, y - rad - 6, rad * 2, 3); c.fillStyle = m.stamina > 60 ? '#3ee08f' : m.stamina > 35 ? '#ffc845' : '#ff4d5e'; c.fillRect(x - rad, y - rad - 6, rad * 2 * m.stamina / 100, 3);
        if (m.yellow) { c.fillStyle = '#ffd23f'; c.fillRect(x + rad - 2, y - rad - 2, 4, 6); }
        if (m.injured) { c.fillStyle = '#ff8a3d'; c.font = `bold ${Math.round(rad)}px sans-serif`; c.fillText('+', x - rad, y - rad); }
      }
      // 球
      const [bx, by] = R.toPx(R.ball.x, R.ball.y);
      c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(bx + 1, by + 2, scale * .55, scale * .3, 0, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by - R.ball.z * scale, Math.max(3.5, scale * .55), 0, 7); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1; c.stroke();
      // 特效
      R.fx = R.fx.filter(f => now - f.at < f.dur);
      for (const f of R.fx) {
        const k = (now - f.at) / f.dur;
        if (f.t === 'text') { const [x, y] = R.toPx(f.x, f.y); c.globalAlpha = 1 - k; c.fillStyle = f.color || '#fff'; c.font = `bold ${Math.round(scale * 2.4)}px sans-serif`; c.fillText(f.text, x, y - k * 30); c.globalAlpha = 1; }
        if (f.t === 'skill') { const d = R.disp[f.id]; if (!d) continue; const [x, y] = R.toPx(d.x, d.y); c.globalAlpha = 1 - k; c.strokeStyle = '#a66bff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, rad + 6 + k * 40, 0, 7); c.stroke(); c.fillStyle = '#e3d1ff'; c.font = `bold ${Math.round(scale * 2.2)}px sans-serif`; c.fillText('★ ' + f.name, x, y - rad - 18 - k * 20); c.globalAlpha = 1; }
        if (f.t === 'card') { const d = R.disp[f.id]; if (!d) continue; const [x, y] = R.toPx(d.x, d.y); c.globalAlpha = 1 - k * .7; c.fillStyle = f.color === 'red' ? '#ff2e3e' : '#ffd23f'; c.fillRect(x - 8, y - rad - 40 + k * 10, 16, 22); c.globalAlpha = 1; }
        if (f.t === 'burst') { const d = R.disp[f.id] || { x: L / 2, y: W / 2 }; const [x, y] = R.toPx(d.x, d.y); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; c.fillStyle = i % 2 ? S.teams[f.team].colors[0] : '#ffc845'; c.globalAlpha = 1 - k; c.beginPath(); c.arc(x + Math.cos(a) * k * 90, y + Math.sin(a) * k * 90, 3, 0, 7); c.fill(); } c.globalAlpha = 1; }
        if (f.t === 'save') { const [x, y] = R.toPx(f.x, f.y); c.globalAlpha = 1 - k; c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 10 + k * 25, 0, 7); c.stroke(); c.globalAlpha = 1; }
      }
    }
    // ---------------- MATCH INSPECTOR 调试图层 ----------------
    R.insp = { on: false, layers: { heat: true, press: false, danger: false, plans: true, lanes: true, roles: true, gk: true } };
    function drawInspector(c, now) {
      const L2 = R.insp.layers, team = S.poss;
      const col = S.teams[team].colors[0];
      let sp = null; try { NX.Space.invalidate(S); sp = NX.Space.build(S, team); } catch (e) { sp = null; }
      const CS = NX.Space.CS;
      if (sp) for (const cell of sp.all()) {
        const [x, y] = R.toPx(cell.x - CS / 2, cell.y - CS / 2);
        if (L2.heat) { const k = cell.control; c.fillStyle = k > 0.5 ? hexA(col, (k - 0.5) * 0.55) : hexA(S.teams[1 - team].colors[0], (0.5 - k) * 0.55); c.fillRect(x, y, CS * scale, CS * scale); }
        if (L2.press && cell.press > 0.2) { c.fillStyle = `rgba(255,60,80,${Math.min(0.5, cell.press * 0.18)})`; c.fillRect(x, y, CS * scale, CS * scale); }
        if (L2.danger && cell.value * cell.control > 0.06) { c.fillStyle = `rgba(255,210,63,${Math.min(0.6, cell.value * cell.control * 1.6)})`; c.fillRect(x + 2, y + 2, CS * scale - 4, CS * scale - 4); }
      }
      if (sp) { const ox2 = team === 0 ? sp.offLine : L - sp.offLine; const a = R.toPx(ox2, 0), b = R.toPx(ox2, W); c.strokeStyle = 'rgba(255,120,40,.7)'; c.lineWidth = 1.5; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]); }
      const car = Mt.carrier(S);
      if (L2.lanes && car && !S.ended) for (const m of MG.onPitch(S, car.team)) {
        if (m === car) continue; let pc; try { const lp = Mt.leadPoint(S, car, m); pc = Mt.calcPass(S, car, lp.x, lp.y, Mt.passKind(S, car, lp.x, lp.y), m, null); pc.lp = lp; } catch (e) { continue; }
        const d = R.disp[car.id] || car; const a = R.toPx(d.x, d.y), b = R.toPx(pc.lp.x, pc.lp.y);
        c.strokeStyle = pc.offside ? 'rgba(255,200,69,.35)' : pc.p > .8 ? 'rgba(62,224,143,.55)' : pc.p > .55 ? 'rgba(255,200,69,.5)' : 'rgba(255,77,94,.45)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
        c.fillStyle = '#fff'; c.font = `${Math.round(scale * 1.4)}px monospace`; c.fillText(Math.round(pc.p * 100) + '', b[0] + 6, b[1] - 6);
      }
      if (L2.plans || L2.roles) for (const m of Object.values(S.P)) {
        if (m.off || !S.teams[m.team].on.includes(m.id) || !m.plan || !m.plan.target) continue;
        const d = R.disp[m.id] || m; const a = R.toPx(d.x, d.y), b = R.toPx(m.plan.target.x, m.plan.target.y);
        const def = m.team !== S.poss;
        const rc = { press: '#ff4d5e', counterPress: '#ff4d5e', cover: '#ff9f43', blockLane: '#ffc845', mark: '#c56cf0', contain: '#ff9f43', recover: '#ff7675' }[m.plan.beh];
        if ((def && L2.roles) || (!def && L2.plans)) {
          c.strokeStyle = rc || (def ? 'rgba(200,200,255,.35)' : 'rgba(120,230,255,.6)'); c.lineWidth = rc ? 2 : 1; c.setLineDash(def ? [3, 3] : []); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]);
          c.beginPath(); c.arc(b[0], b[1], 2.5, 0, 7); c.fillStyle = rc || '#9ff'; c.fill();
          if (R.insp.labels !== false) { c.fillStyle = 'rgba(255,255,255,.75)'; c.font = `${Math.round(scale * 1.25)}px sans-serif`; c.fillText(String(NX.Brain.BEH_CN[m.plan.beh] || m.plan.beh || '').slice(0, 6), a[0] + 8, a[1] - scale * 2.2); }
        }
      }
      if (L2.gk) for (const t of [0, 1]) {
        const g = Mt.gkOf(S, t); if (!g) continue; const own = t === 0 ? 0 : L; const d = R.disp[g.id] || g;
        const bp = R.toPx(R.ball.x, R.ball.y);
        c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1; [W / 2 - 3.66, W / 2 + 3.66].forEach(py => { const q = R.toPx(own, py); c.beginPath(); c.moveTo(...bp); c.lineTo(...q); c.stroke(); });
        const ip = NX.Keeper.idealPosition(S, g); const q = R.toPx(ip.x, ip.y); c.strokeStyle = '#ffd23f'; c.beginPath(); c.arc(q[0], q[1], 3, 0, 7); c.stroke();
        const a = R.toPx(d.x, d.y); c.fillStyle = '#ffd23f'; c.font = `bold ${Math.round(scale * 1.3)}px sans-serif`; c.fillText(g.kst ? NX.Keeper.STATES[g.kst.state] || '' : '', a[0] - 20, a[1] + scale * 4.5);
      }
      // 策略说明框放在球场左下角（避免被顶部比分栏遮挡）
      const fs = Math.max(12, Math.round(scale * 1.6)), bx = R.toPx(1, W - 1)[0], by = R.toPx(1, W - 1)[1] - fs * 2.6;
      c.textAlign = 'left'; c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(bx, by, fs * 24, fs * 2.5); c.fillStyle = '#9ff'; c.font = `${fs}px sans-serif`;
      const st0 = S.teams[0].strat, st1 = S.teams[1].strat;
      c.fillText(`${S.teams[0].short}：${st0 ? st0.cn + ' / ' + st0.inCn : ''} · ${NX.Brain.STATE_CN[S.teams[0].pstate] || ''}`, bx + 6, by + fs * 1.05);
      c.fillText(`${S.teams[1].short}：${st1 ? st1.cn + ' / ' + st1.inCn : ''} · ${NX.Brain.STATE_CN[S.teams[1].pstate] || ''}`, bx + 6, by + fs * 2.2);
    }
    function hexA(hex, a) { const v = parseInt((hex || '#888888').slice(1), 16); return `rgba(${v >> 16 & 255},${v >> 8 & 255},${v & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`; }
    function luminance(hex) { const v = parseInt((hex || '#888888').slice(1), 16); return ((v >> 16 & 255) * .299 + (v >> 8 & 255) * .587 + (v & 255) * .114) / 255; }
    let raf;
    function loop(now) { raf=null; if (!canvas.isConnected) {R.stop();return;} try{advance(now); draw(now);}catch(e){R.stop();R.onError?.(e);return;} raf=requestAnimationFrame(loop); }
    R.start = () => { if(raf!=null||!canvas.isConnected)return; layout(); observer?.observe(canvas); raf = requestAnimationFrame(loop); };
    R.stop = () => {observer?.disconnect();if(raf!=null)cancelAnimationFrame(raf);raf=null;const pending=[R.clip,...R.clips].filter(Boolean);R.clip=null;R.clips=[];R.busy=false;R.sync();for(const c of pending)c.done?.();};
    return R;
  }

  function lum(hex) { const v = parseInt((hex || '#888888').slice(1), 16); return ((v >> 16 & 255) * .299 + (v >> 8 & 255) * .587 + (v & 255) * .114) / 255; }
  // ---------------- 比赛界面 ----------------
  Screens.match = (params) => {
    if(params.world&&['europe','continental'].includes(params.fixture?.comp)){
      return h('div',{class:'panel col'},h('h2',null,'欧洲赛事 · 仅快速模拟'),h('p',null,'该赛事不开放手动比赛、关键接管或全程操作。'),h('button',{class:'btn primary',onclick:()=>NX.UI.playCareerFixture(params.fixture,'ai')},'快速模拟'),h('button',{class:'btn',onclick:()=>go('career',{tab:params.fixture.comp==='europe'?'europe':'home'})},'返回赛事'));
    }
    let S;
    if (params.lab) {
      // 实验室：用场景库搭建比赛与站位；双方由 AI 控制
      S = NX.Scenarios.make(params.spec.seed, params.spec.labMake || {});
      if (params.spec.labMake && params.spec.labMake.weather) S.weather = params.spec.labMake.weather;
      params.lab.sc.setup(S);
      S.teams.forEach(T => T.ctrl = 'ai');
      S.lab = true;
    } else {try{S=Mt.create(params.spec);}catch(e){return h('div',{class:'panel col'},h('h2',null,'比赛阵容需要检查'),h('p',null,e.message),h('button',{class:'btn primary',onclick:()=>params.back?params.back():go(params.world?'career':'menu')},'返回调整阵容（不结算本场）'));}}
    const w = params.world;
    const canvas = h('canvas', { id: 'pitch' });
    const R = Renderer(canvas, S);
    App.matchS = S; App.matchR = R;
    const stage = h('div', { class: 'match-stage' });
    if(params.fixture?.comp==='europe')stage.classList.add('euro-match-stage');
    if(params.fixture?.comp==='europe'&&params.fixture.neutral)stage.style.background=NX.ClassicUI.finalBackground;
    const otherContent=params.otherMatches?.length?h('div',{class:'euro-live'}):null;
    const otherPanel=otherContent?h('details',{class:'euro-live-panel'},h('summary',null,'其他赛场'),otherContent):null;
    canvas.style.touchAction = 'none';
    const st = { mode: null, pending: null, auto: false, paused: false, speedSkip: false, aiTimer: null, replay: null, ended: false };
    const humanCtrl = t => S.teams[t].ctrl === 'human' || S.teams[t].ctrl === 'key';
    const isKey = t => S.teams[t].ctrl === 'key';
    function actingTeam() { if (S.phase === 'attack') return S.poss; if (S.phase === 'defense') return 1 - S.poss; if (S.phase === 'shootout' && S.shootout) return S.shootout.turn % 2; return -1; }
    function humanActs() {
      if(st.managing||st.failed||S.ended)return false;
      const t = actingTeam(); if (t < 0 || st.auto) return false;
      if (!humanCtrl(t)) return false;
      if (isKey(t)) { const c = Mt.carrier(S); if (!c) return false; if (S.phase === 'attack') return MG.prog(S.poss, c.x) >= 68 || (S.setPiece && S.setPiece.type === 'penalty'); if (S.phase === 'defense') return MG.prog(S.poss, c.x) >= 65; return true; }
      return true;
    }
    // ---- 侧栏 ----
    const sb = h('div', { class: 'scoreboard' });
    const phaseBox = h('div', { class: 'panel', style: { margin: '8px', padding: '10px' } });
    const selBox = h('div', { style: { padding: '0 10px' } });
    const actBox = h('div', { style: { padding: '8px 10px' } });
    const pvBox = h('div', { class: 'preview', style: { margin: '0 10px' } }, '选择球员与行动，悬停目标查看预估成功率。');
    const logBox = h('div', { class: 'log scroll' });
    const toolBox = h('div', { class: 'row wrap', style: { padding: '8px 10px', gap: '6px', borderTop: '1px solid var(--line)' } });
    R.banner = (text, color) => { const b = h('div', { class: 'banner', style: { color: color || '#fff' } }, text); stage.appendChild(b); setTimeout(() => b.remove(), 1000); };
    function renderSB() {
      const [a, b] = S.teams;
      sb.innerHTML = '';
      sb.append(h('div', { class: 'row' }, h('span', { style: { width: '14px', height: '14px', borderRadius: '3px', background: a.colors[0] } }), h('b', null, a.name)), h('div', { class: 'sc' }, `${a.score} - ${b.score}`), h('div', { class: 'row' }, h('b', null, b.name), h('span', { style: { width: '14px', height: '14px', borderRadius: '3px', background: b.colors[0] } })),
        h('div', { class: 'mono cyan' }, `${Math.min(S.minute, 130)}'${S.half === 1 && S.minute >= 45 || S.half === 2 && S.minute >= 90 ? ' +' : ''}`), h('span', { class: 'tag' }, S.shootout ? '点球大战' : S.half <= 2 ? `第${S.half === 1 ? '一' : '二'}半场` : '加时'), S.shootout ? h('span', { class: 'tag warn' }, `点球 ${a.pens}-${b.pens}`) : null, h('span', { class: 'dim', style: { fontSize: '11px' } }, S.weather.cn));
    }
    function apBar(n, max, def) { return h('div', { class: 'apbar' + (def ? ' def' : '') }, Array.from({ length: Math.max(max, n) }, (_, i) => h('i', { class: i < n ? 'on' : '' }))); }
    function renderPhase() {
      phaseBox.innerHTML = '';
      const t = actingTeam();
      if (S.ended) { phaseBox.append(h('b', null, '比赛结束')); return; }
      if (S.phase === 'halftime') { phaseBox.append(h('b', null, '休息时间'), h('div', { class: 'hint' }, '可换人或调整战术后继续')); return; }
      if (S.phase === 'shootout') { phaseBox.append(h('b', null, '点球大战'), h('div', { class: 'hint' }, `${S.teams[t].name} 主罚`)); return; }
      const T = S.teams[t];
      const label = S.phase === 'attack' ? `${T.short} 进攻回合` : `${T.short} 防守阶段`;
      phaseBox.append(h('div', { class: 'row between' }, h('b', { style: { color: lum(T.colors[0]) > .35 ? T.colors[0] : '#dce8f7' } }, label), h('span', { class: 'tag' + (humanActs() ? ' good' : '') }, humanActs() ? '你的操作' : 'AI 思考中')),
        S.phase === 'attack' ? h('div', { class: 'col', style: { gap: '4px', marginTop: '6px' } }, h('div', { class: 'row between hint' }, '行动点 AP', apBar(T.ap, T.apMax || 6)), h('div', { class: 'row between hint' }, `${S.teams[1 - t].short} 防守反应点`, apBar(S.teams[1 - t].react, S.teams[1 - t].reactMax || 1, true))) :
          h('div', { class: 'row between hint', style: { marginTop: '6px' } }, '防守行动点 DP', apBar(T.dp, T.dpMax || 3, true)),
        S.setPiece ? h('div', { class: 'tag warn', style: { marginTop: '6px' } }, { freekick: '任意球', corner: '角球', penalty: '点球', throwin: '界外球', goalkick: '球门球' }[S.setPiece.type]) : null,
        S.activeBonds && S.activeBonds[t] && S.activeBonds[t].length ? h('div', { class: 'hint', style: { marginTop: '6px' } }, '激活羁绊：' + S.activeBonds[t].map(b => b.name).join('、')) : null);
    }
    function selPlayer() { const m=R.sel&&S.P[R.sel];return m&&!m.off&&S.teams[m.team].on.includes(m.id)?m:null; }
    function renderSel() {
      selBox.innerHTML = '';
      const m = selPlayer(); if (!m) return;
      selBox.appendChild(h('div', { class: 'row', style: { gap: '8px' } }, face(m.ref, 40, null), h('div', { class: 'grow' }, h('b', null, `${m.slot + 1}. ${m.ref.name}`), h('div', { class: 'hint' }, `${m.ref.pos} · 评分 ${m.ref.ovr} · 体力 ${Math.round(m.stamina)}${m.injured ? ' · 受伤' : ''}${m.yellow ? ' · 黄牌' : ''}`)), h('div', { class: 'row wrap', style: { gap: '3px', maxWidth: '120px' } }, m.skills.map(NX.UI.skillChip))));
    }
    function setMode(mode) { st.mode = mode; st.pending = null; R.preview = null; const m = selPlayer(); R.range = null; if (m && (mode === 'carry' || mode === 'dribble')) R.range = { x: m.x, y: m.y, r: Mt.carryRange(S, m) + (mode === 'dribble' ? 4 : 0) }; if (m && (mode === 'move' || mode === 'dmove')) R.range = { x: m.x, y: m.y, r: Mt.moveRange(S, m) }; renderActs(); }
    // ---- 关键扑救：玩家在射门前选择门将的扑救方向（看不到结果；与门将属性共同决定） ----
    function gkPrompt(pen, shooter) {
      return new Promise(res => {
        const secs = Settings.saveWindow || 3; let done = false, iv = null;
        const pick = v => { if (done) return; done = true; clearInterval(iv); close(); res(v); };
        const btn = (l, v) => h('button', { class: 'btn', onclick: () => pick(v) }, l);
        const timer = h('div', { class: 'hint' }, `${secs} 秒内选择，超时由门将自动判断`);
        const body = pen ? h('div', { class: 'col' }, h('div', null, '点球！选择门将扑救方向'), h('div', { class: 'row' }, btn('↑ 屏幕上侧', { dir: 0 }), btn('站中', { dir: 1 }), btn('↓ 屏幕下侧', { dir: 2 })), timer)
          : h('div', { class: 'col' }, h('div', null, `${shooter ? shooter.ref.short : '对手'} 准备射门！选择门将的扑救方向（按屏幕方向）`), h('div', { class: 'row' }, btn('⤒ 屏幕上侧·高球', { side: 'L', h: 'H' }), btn('⤓ 屏幕下侧·高球', { side: 'R', h: 'H' })), h('div', { class: 'row' }, btn('↑ 屏幕上侧·低球', { side: 'L', h: 'L' }), btn('中路', { side: 'C' }), btn('↓ 屏幕下侧·低球', { side: 'R', h: 'L' })), h('div', { class: 'row' }, btn('交给门将自动判断', null)), timer);
        // 底部浮层，不遮挡球场：玩家可以看到射门者位置再做判断
        const ov = h('div', { class: 'save-overlay' }, h('div', { class: 'row between' }, h('b', null, '🧤 关键扑救'), h('button', { class: 'btn ghost sm', onclick: () => pick(null) }, '✕')), body);
        document.body.appendChild(ov);
        const close = () => ov.remove();
        let left = secs; iv = setInterval(() => { left--; timer.textContent = `${left} 秒内选择，超时由门将自动判断`; if (left <= 0) { clearInterval(iv); pick(null); } }, 1000);
      });
    }
    function refereeModal() {
      const R0 = S.ref || {};
      const A = NX.Referee ? NX.Referee.ATTR : {};
      modal(h('div', { class: 'col', style: { width: '460px', maxHeight: '70vh', overflow: 'auto' } },
        h('div', null, h('b', null, `${R0.flag || ''} ${R0.name || '主裁判'}`), h('span', { class: 'dim' }, `　${R0.persona || ''} · ${S.rules === 'modern' ? '现代规则（VAR）' : '历史规则（无 VAR）'}`)),
        h('div', { class: 'row wrap', style: { gap: '6px' } }, Object.keys(A).map(k => h('span', { class: 'tag' }, `${A[k]} ${R0[k] ?? '—'}`))),
        S.refStats ? h('div', { class: 'hint' }, `本场：判罚犯规 ${S.refStats.fouls} · 漏判 ${S.refStats.missed} · 误判 ${S.refStats.wrong} · 有利原则 ${S.refStats.advantage} · 出牌 ${S.refStats.cards} · VAR 复核 ${S.refStats.var}（改判 ${S.refStats.varOverturn}）`) : null,
        h('h4', null, '判罚记录（含原因）'),
        (S.refLog || []).slice().reverse().map(e => h('div', { class: 'hint' }, `${e.min}' ${e.call === 'var' ? '📺 ' : e.truth ? '⚠ ' : ''}${e.reason}${e.card ? `（${e.card === 'red' ? '红牌' : '黄牌'}）` : ''}`))), { title: '裁判与 VAR' });
    }
    function skillCard(m, inf, onUse) {
      return h('div', { class: 'panel', style: { padding: '6px', margin: '4px 0', border: '1px solid ' + (inf.ok ? 'var(--cyan)' : 'var(--line)') } },
        h('div', { class: 'row between' }, h('b', null, `✦ ${inf.name}`), h('span', { class: 'tag' }, `${NX.UI.skillKind ? NX.UI.skillKind(NX.Skills.get(inf.id)) : ''} · ${inf.type} · Lv${inf.lv}`)),
        h('div', { class: 'hint' }, inf.desc),
        h('div', { class: 'hint' }, `消耗 ${inf.ap} AP · 体力 ${inf.sta} · 冷却 ${inf.cd} 回合 · 范围 ${inf.range} 米 · 目标：${{ point: '选择地点', defender: '选择对方球员', corner: '选择射门方向', mate: '选择队友', mates: '依次选择 2–3 名队友', none: '无需目标' }[inf.needs]}`),
        h('div', { class: 'hint' }, `被动效果：${inf.passive}`),
        inf.ok ? h('button', { class: 'btn sm primary', onclick: onUse }, '释放') : h('div', { class: 'warn' }, '无法释放：' + inf.why));
    }
    function pvRender(pv, title) {
      pvBox.innerHTML = '';
      pvBox.append(h('div', null, h('div', null, h('b', null, title || ''), pv.ok ? h('span', null, `　成功率 ${pv.p != null ? Math.round(pv.p * 100) + '%' : '—'} · ${pv.ap} AP${pv.sta ? ' · 体力 -' + pv.sta : ''}`) : h('span', { class: 'bad' }, '　' + pv.warn.join('；'))), (pv.risk || []).map(r => h('div', { class: 'hint' }, '• ' + r)), pv.ok ? (pv.warn || []).map(w => h('div', { class: 'warn' }, w)) : null));
    }
    function ctlBtn(label, action, defense, ap) {
      const pv = defense ? Mt.defPreview(S, action) : Mt.preview(S, action);
      return h('button', { class: 'btn sm' + (pv.ok ? '' : ' dis'), title: pv.ok ? '' : pv.warn.join('；'), onmouseenter: () => pvRender(pv, label), onclick: () => { if (!pv.ok) { toast(pv.warn.join('；') || '无法执行', 'bad'); return; } run(() => defense ? Mt.defAct(S, action) : Mt.act(S, action)); } }, label, h('small', null, ` ${pv.ap ?? ap ?? ''}${defense ? 'DP' : 'AP'}`));
    }
    function renderControl(m, T) {
      const box = h('div', { class: 'ctl', style: { marginTop: '6px' } });
      const sec = (t, ...c) => h('div', { style: { marginTop: '6px' } }, h('div', { class: 'dim', style: { fontSize: '11px' } }, t), h('div', { class: 'row wrap', style: { gap: '4px' } }, ...c));
      const C = NX.Control; if (!C) return box;
      if (S.phase === 'attack' && S.ball.owner === m.id) {
        box.append(sec('射门方式', ...Object.entries(C.SHOTS).filter(([k]) => k !== 'normal').map(([k, v]) => ctlBtn(v.name, { type: 'shot2', from: m.id, style: k }))));
        box.append(sec('传球方式（之后点击接球人）', ...Object.entries(C.PASS_STYLE).map(([k, v]) => h('button', { class: 'btn sm' + (st.passStyle === k ? ' sel' : ''), onclick: () => { st.passStyle = k; setMode('pass2'); } }, v.name))));
        box.append(sec('带球方式（之后点击目标点）', h('button', { class: 'btn sm' + (st.mode === 'sprint' ? ' sel' : ''), onclick: () => setMode('sprint') }, '加速带球'), h('button', { class: 'btn sm' + (st.mode === 'slow' ? ' sel' : ''), onclick: () => setMode('slow') }, '慢速控球'), ctlBtn('护球', { type: 'shield', from: m.id })));
        const stars = C.smStars(m.ref);
        box.append(sec(`花式动作 SKILL MOVES（${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}，每回合最多 2 次；悬停查看成功率，点击后可再点选防守者）`, ...Object.entries(C.MOVES).map(([k, v]) => { const pv = Mt.preview(S, { type: 'trick', from: m.id, move: k }); return h('button', { class: 'btn sm' + (pv.ok ? '' : ' dis') + (st.mode === 'trick' && st.move === k ? ' sel' : ''), title: (v.stars > stars ? `需要 ${v.stars} 星` : '') + (pv.ok ? '' : ' ' + pv.warn.join('；')), onmouseenter: () => pvRender(pv, v.name), onclick: () => { if (v.stars > stars) { toast(`需要 ${v.stars} 星花式熟练度`, 'bad'); return; } if (!pv.ok) { toast(pv.warn.join('；'), 'bad'); return; } run(() => Mt.act(S, { type: 'trick', from: m.id, move: k, target: st.trickTarget || undefined })); } }, `${v.name}${'★'.repeat(v.stars)}`); })));
      }
      if (S.phase === 'attack' && S.ball.owner !== m.id) {
        box.append(sec('无球指令（1 AP，立即生效，在之后的行动时间里执行；可撤销）', ...['runInBehind', 'dropDeep', 'overlap', 'cutInside', 'width', 'boxAttack', 'edgeBox', 'decoy', 'aerial'].map(b => ctlBtn(C.ORDER_CN[b], { type: 'order', from: m.id, beh: b })), ctlBtn('请求传球', { type: 'order', from: m.id, beh: 'request' }), h('button', { class: 'btn sm' + (st.mode === 'ordergoto' ? ' sel' : ''), onclick: () => setMode('ordergoto') }, '指定跑位点'), h('button', { class: 'btn sm' + (st.mode === 'orderswap' ? ' sel' : ''), onclick: () => setMode('orderswap') }, '交叉换位'), ctlBtn('↶ 撤销上一条指令', { type: 'unorder', from: m.id })));
      }
      if (S.phase === 'defense' && m.team !== S.poss) {
        if (m.ref.pos === 'GK') box.append(sec('门将指令', h('button', { class: 'btn sm' + (st.mode === 'gkpos' ? ' sel' : ''), onclick: () => setMode('gkpos') }, '调整站位'), ctlBtn('封堵近角', { type: 'gknear', id: m.id }, true), h('button', { class: 'btn sm' + (st.mode === 'gkrush' ? ' sel' : ''), onclick: () => setMode('gkrush') }, '主动出击'), ctlBtn('回撤球门', { type: 'gkline', id: m.id }, true), ctlBtn('指挥防线前压', { type: 'gkcmd', id: m.id, dir: 1 }, true), ctlBtn('指挥防线后撤', { type: 'gkcmd', id: m.id, dir: -1 }, true)));
        else {
          box.append(sec('抢断与对抗', ctlBtn('高强度逼抢', { type: 'hpress', id: m.id }, true), ctlBtn('双人夹击', { type: 'double', id: m.id }, true), ctlBtn('滑铲', { type: 'slide', id: m.id }, true), ctlBtn('身体对抗', { type: 'shove', id: m.id }, true)));
          box.append(sec('站位与协防', h('button', { class: 'btn sm' + (st.mode === 'blockLane' ? ' sel' : ''), onclick: () => setMode('blockLane') }, '封堵传球（点对方接球人）'), ctlBtn('封堵射门', { type: 'blockShot', id: m.id }, true), ctlBtn('回追', { type: 'recover', id: m.id }, true), ctlBtn('补位', { type: 'cover', id: m.id }, true)));
          box.append(sec('犯规（承担判罚风险）', ctlBtn('战术犯规', { type: 'tfoul', id: m.id }, true), ctlBtn('拉拽球衣', { type: 'pull', id: m.id }, true)));
        }
      }
      // 主动独家技能（纯被动技能不提供释放按钮）
      const act = m.skills.filter(id => C.ASKILL[id]);
      for (const id of act) {
        const inf = C.askillInfo(S, m, id); if (!inf) continue;
        box.append(skillCard(m, inf, () => {
          if (inf.needs === 'none') return run(() => S.phase === 'defense' ? Mt.defAct(S, { type: 'askill', id: m.id, skill: id }) : Mt.act(S, { type: 'askill', from: m.id, skill: id }));
          if (inf.needs === 'corner') { const ch = (side, high) => h('button', { class: 'btn', onclick: () => { close(); run(() => Mt.act(S, { type: 'askill', from: m.id, skill: id, side, high })); } }, `${side < 0 ? '左' : '右'}${high ? '上' : '下'}角`); const close = modal(h('div', { class: 'col' }, h('div', null, '选择射门方向（门将视角相反）'), h('div', { class: 'row' }, ch(-1, true), ch(1, true)), h('div', { class: 'row' }, ch(-1, false), ch(1, false))), { title: inf.name }); return; }
          st.askill = { id, needs: inf.needs, chain: [] }; setMode('askill'); toast(inf.needs === 'mates' ? '依次点击 2–3 名接球队友，再点“确认连续传递”' : inf.needs === 'point' ? '点击球场选择地点' : inf.needs === 'defender' ? '点击要突破的防守球员' : '点击接球队友');
        }));
      }
      if (st.mode === 'askill' && st.askill && st.askill.needs === 'mates') box.append(h('div', { class: 'row' }, h('span', { class: 'hint' }, `已选择 ${st.askill.chain.length} 人`), h('button', { class: 'btn sm primary', onclick: () => run(() => Mt.act(S, { type: 'askill', from: m.id, skill: st.askill.id, chain: st.askill.chain })) }, '确认连续传递'), h('button', { class: 'btn sm ghost', onclick: () => { st.askill = null; setMode(null); } }, '取消')));
      if (st.mode) box.append(h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { class: 'btn sm ghost', onclick: () => { st.askill = null; st.trickTarget = null; setMode(null); } }, '✕ 取消当前操作')));
      return box;
    }
    function suggestedPasses(m) {
      const mates = MG.onPitch(S, m.team).filter(p => p !== m && p.ref.pos !== 'GK');
      const backwards = (p, origin) => MG.prog(m.team, p.x) - MG.prog(m.team, origin.x);
      const choices = mates.map(p => {
        const point = Mt.leadPoint(S, m, p);
        const c = Mt.calcPass(S, m, point.x, point.y, Mt.passKind(S, m, p.x, p.y), p, null);
        return { p, point, percentage: c.p, cost: c.kind === 'pass' ? 1 : 2 };
      }).filter(x => x.cost <= S.teams[m.team].ap && x.percentage > 0.35);
      const safe = choices.slice().sort((a, b) => b.percentage - a.percentage)[0];
      const forward = choices.filter(x => x !== safe && backwards(x.point, m) > 3).sort((a, b) => (backwards(b.point, m) + 8) * b.percentage - (backwards(a.point, m) + 8) * a.percentage)[0];
      const options = [[safe, '安全接应'], [forward, '向前推进']].filter(([option]) => option);
      return options.length ? h('div', { class: 'row wrap' }, options.map(([option, label]) => {
        const action = { type: 'pass', from: m.id, to: option.p.id };
        return h('button', { class: 'btn sm', onmouseenter: () => showPv(action, [m.x, m.y, option.point.x, option.point.y]), onclick: () => run(() => Mt.act(S, action)) }, `${label} · ${option.p.ref.short}`);
      })) : null;
    }
    function analystButton(team, defender) {
      const c = params.world?.clubs?.[team.id];
      if (!c || team.id !== params.world.userClub) return null;
      const tier = NX.TaoBao.analyst(c);
      if (!tier || (defender && tier < 3)) return null;
      return h('button', { class: 'btn sm', onclick: () => {
        if (R.busy || !humanActs()) return;
        const ball = Mt.carrier(S);
        if (!ball) return;
        let summary;
        if (defender) {
          const actions = ['press', 'standTackle'];
          const options = MG.onPitch(S, team.idx).filter(p => p.ref.pos !== 'GK').flatMap(p => actions.map(type => {
            const plan = Mt.defPreview(S, { type, id: p.id });
            return { p, type, plan };
          })).filter(x => x.plan.ok).sort((a, b) => b.plan.p - a.plan.p);
          const best = options[0];
          summary = best ? `${best.p.ref.short} · ${best.type === 'press' ? '逼抢' : '站立抢断'}，预估 ${Math.round(best.plan.p * 100)}%` : '目前没有合适的抢断，考虑回收站位。';
          if (tier >= 4 && best) {
            const alternatives = options.filter(x => x.p.id !== best.p.id).slice(0, tier >= 6 ? 2 : 1);
            if (alternatives.length) summary += ' · 后备人选 ' + alternatives.map(x => x.p.ref.short + ' ' + Math.round(x.plan.p * 100) + '%').join(' / ');
          }
          if (tier >= 5 && best) summary += ' · 此动作消耗 ' + best.plan.ap + ' 防守行动点';
          if (tier >= 7 && best) summary += ' · 用两名球员分开封住回传与中路，再决定是否上抢。';
        } else {
          const options = MG.onPitch(S, team.idx).filter(p => p.id !== ball.id).map(p => {
            const plan = Mt.preview(S, { type: 'pass', from: ball.id, to: p.id });
            return { p, chance: Math.min(plan.p, plan.pReact ?? plan.p), ok: plan.ok };
          }).filter(x => x.ok && x.chance > 0);
          options.sort((a, b) => b.chance - a.chance);
          const best = options[0];
          const notes = [best ? `安全传球给 ${best.p.ref.short}（${Math.round(best.chance * 100)}%）` : '没有明显安全的传球点'];
          if (tier >= 2) {
            const forward = options.filter(x => MG.prog(team.idx, x.p.x) - MG.prog(team.idx, ball.x) > 5)
              .sort((a, b) => b.chance - a.chance)[0];
            if (forward && forward !== best) notes.push(`向前找 ${forward.p.ref.short}（${Math.round(forward.chance * 100)}%）`);
            const shot = Mt.preview(S, { type: 'shot', from: ball.id });
            if (shot.ok) notes.push(`直接射门（${Math.round(shot.p * 100)}%）`);
          }
          if (tier >= 4 && options.length > 1) notes.push('后备出球 ' + options.slice(1, tier >= 6 ? 4 : 2).map(x => x.p.ref.short + ' ' + Math.round(x.chance * 100) + '%').join(' / '));
          if (tier >= 5 && best && best.chance < .6) notes.push('安全选项偏少，先调整接应站位');
          if (tier >= 7 && best) notes.push(best.chance >= .8 ? '优先保留可回传的后场接应点' : '避免在中路强行传球');
          summary = notes.join(' · ');
        }
        pvBox.textContent = 'TaoBao AI 判断助手 · ' + summary;
      } }, 'AI 判断助手');
    }
    function renderActs() {
      actBox.innerHTML = '';
      if (S.ended) return;
      if (S.phase === 'halftime') { actBox.appendChild(h('div', { class: 'col' }, h('div', { class: 'hint' }, '休息时间：可以先换人或调整战术'), h('button', { class: 'btn primary', onclick: () => { if (R.busy) return; Mt.resumeAfterBreak(S); startRecording(); R.consume(S.anim.splice(0)).then(step); updateAll(); } }, '继续比赛 ▶'))); return; }
      if (S.phase === 'shootout' && !humanActs() && manualShootoutSave()) {
        actBox.append(h('div', { class: 'col' }, h('div', { class: 'hint' }, '对方主罚，选择扑救方向（以射手视角标示）'), shootoutHistory(), directionButtons(dir => doShootout(null, dir)))); return;
      }
      if (!humanActs()) { actBox.appendChild(h('div', { class: 'hint' }, st.auto ? 'AI 代打中…' : '等待对手…')); return; }
      const T = S.teams[actingTeam()];
      if (S.phase === 'shootout') { actBox.append(h('div', { class: 'col' }, h('div', { class: 'hint' }, '选择射门方向'), shootoutHistory(), directionButtons(dir => doShootout(dir)))); return; }
      const m = selPlayer();
      if (S.phase === 'attack') {
        // 定位球：可以更换主罚球员（踢出之前）
        if (S.setPiece && S.setPiece.team === actingTeam() && !S.setPiece.kicked) {
          const sp = S.setPiece, cur = S.P[sp.taker];
          const mates = MG.onPitch(S, sp.team).filter(x => x !== cur && (x.ref.pos !== 'GK' || sp.type === 'goalkick' || sp.type === 'freekick'));
          const pickSel = h('select', { onchange: e => { if (!e.target.value) return; const r = Mt.changeTaker(S, e.target.value); if (!r.ok) return toast(r.why, 'bad'); R.sel = e.target.value; R.sync && R.sync(); renderSel(); renderActs(); renderLog && renderLog(); } },
            h('option', { value: '' }, '更换主罚球员…'), mates.map(x => h('option', { value: x.id }, `${x.ref.short}（${NX.M.POS_CN[x.ref.pos] || x.ref.pos}）`)));
          actBox.appendChild(h('div', { class: 'row', style: { gap: '6px', marginBottom: '6px' } }, h('span', { class: 'hint' }, `主罚：${cur ? cur.ref.short : '—'}`), pickSel));
        }
        if (S.setPiece && S.setPiece.type === 'penalty') { actBox.appendChild(h('div', { class: 'col' }, h('div', { class: 'hint' }, '点球！选择射门方向'), h('div', { class: 'row' }, ['左下角', '中路', '右下角'].map((l, i) => h('button', { class: 'btn primary', onclick: () => run(() => Mt.penaltyKick(S, i)) }, l))))); return; }
        const advice = analystButton(T, false);
        if (advice) actBox.append(advice);
        if (!m || m.team !== S.poss) { actBox.appendChild(h('div', { class: 'hint' }, '点击己方球员以选择')); }
        else if (S.ball.owner === m.id) {
          const btn = (k, label, ap, extra) => h('button', { class: 'btn' + (st.mode === k ? ' sel' : ''), disabled: T.ap < ap || (extra && extra.disabled), onclick: () => { if (k === 'shot' || k === 'header') { run(() => Mt.act(S, { type: k, from: m.id })); } else setMode(k); }, onmouseenter: () => { if (k === 'shot' || k === 'header') showPv({ type: k, from: m.id }, [m.x, m.y, MG.goalX(m.team), W / 2]); } }, label, h('small', null, ap + ' AP'));
          const carryCost = 1 + Math.min(2, m.carries || 0);
          const suggestion = suggestedPasses(m);
          if (suggestion) actBox.append(suggestion);
          actBox.appendChild(h('div', { class: 'actgrid' }, btn('pass', '传球', 1), btn('through', '直塞', 2), btn('carry', '带球', carryCost), btn('dribble', '盘带突破', 2 + Math.min(2, m.carries || 0)), btn('shot', '射门', Mt.AP.shot), m.fromCross ? btn('header', '头球攻门', 2) : btn('onetwo', '撞墙配合', 2, { disabled: !(m.bondMates || []).length }), m.fromCross ? btn('headPass', '头球摆渡', 1) : null));
          if (m.fromCross) actBox.appendChild(h('div', { class: 'hint' }, '高空来球：可以直接头球攻门，或选“头球摆渡”再点一名 20 米内的队友。'));
        } else actBox.appendChild(h('div', { class: 'actgrid' }, h('button', { class: 'btn' + (st.mode === 'move' ? ' sel' : ''), disabled: T.ap < 1 || m.moved, onclick: () => setMode('move') }, '移动', h('small', null, '1 AP')), h('button', { class: 'btn', disabled: T.ap < 1 || m.moved, onclick: () => run(() => Mt.act(S, { type: 'run', from: m.id })) }, '无球跑位', h('small', null, '1 AP · 自动'))));
        if (m && m.team === S.poss) { const sk = m.skills.map(NX.Skills.get).filter(d => d && d.active && d.trigger !== 'defending'); if (sk.length) actBox.appendChild(h('div', { class: 'row wrap', style: { marginTop: '6px', gap: '4px' } }, sk.map(d => { const ok = NX.Skills.canUse(S, m, d.id); return h('button', { class: 'btn sm', disabled: !ok.ok, title: ok.ok ? NX.UI.skillTip(d) : ok.why, onclick: () => run(() => Mt.act(S, { type: 'skill', from: m.id, skill: d.id })) }, `⚡${d.name} ${d.ap}AP`); }))); }
        if (m && m.team === S.poss) {
          if (m.id === S.ball.owner) {
            const aim = (kind, label) => h('button', { class: 'btn sm' + (st.mode === kind ? ' sel' : ''), onclick: () => { setMode(kind); pvBox.textContent = '从持球人拖向落点。也可以先点接应者，再点落点。'; } }, label);
            actBox.append(h('div', { class: 'row wrap' }, aim('aimPass', '画线传球 · 1 AP'), aim('aimThrough', '画线直塞 · 2 AP')));
          }
          const advanced = h('details', { open: st.advanced ? true : null, ontoggle: e => { if (e.target.isConnected) st.advanced = e.target.open; } }, h('summary', null, '高级动作'), renderControl(m, T));
          actBox.append(advanced);
        }
        actBox.appendChild(h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn primary grow', onclick: () => run(() => Mt.act(S, { type: 'end' })) }, `结束回合（剩余 ${T.ap} AP）`)));
      } else if (S.phase === 'defense') {
        const advice = analystButton(T, true);
        if (advice) actBox.append(advice);
        if (!m || m.team === S.poss) actBox.appendChild(h('div', { class: 'hint' }, '点击己方防守球员以选择'));
        else {
          const pv = Mt.defPreview(S, { type: 'press', id: m.id });
          actBox.appendChild(h('div', { class: 'actgrid' }, h('button', { class: 'btn' + (st.mode === 'dmove' ? ' sel' : ''), disabled: T.dp < 1, onclick: () => setMode('dmove') }, '移动', h('small', null, '1 DP')), h('button', { class: 'btn' + (st.mode === 'mark' ? ' sel' : ''), disabled: T.dp < 1, onclick: () => setMode('mark') }, '盯人', h('small', null, '1 DP')),
            h('button', { class: 'btn', disabled: !pv.ok, title: pv.ok ? '' : pv.warn.join('；'), onclick: () => run(() => Mt.defAct(S, { type: 'press', id: m.id })), onmouseenter: () => { pvBox.innerHTML = ''; pvBox.append(pv.ok ? h('div', null, `逼抢成功率 `, h('b', null, Math.round(pv.p * 100) + '%'), h('div', { class: 'hint' }, '失败后该球员本回合被突破；有一定犯规风险')) : h('div', { class: 'bad' }, pv.warn.join('；'))); } }, '逼抢', h('small', null, pv.ok ? Math.round(pv.p * 100) + '% · 2 DP' : '距离过远'))));
          const sk = m.skills.map(NX.Skills.get).filter(d => d && d.active && d.trigger === 'defending'); if (sk.length) actBox.appendChild(h('div', { class: 'row wrap', style: { marginTop: '6px' } }, sk.map(d => { const ok = NX.Skills.canUse(S, m, d.id); return h('button', { class: 'btn sm', disabled: !ok.ok, title: ok.ok ? NX.UI.skillTip(d) : ok.why, onclick: () => run(() => Mt.defAct(S, { type: 'dskill', id: m.id, skill: d.id })) }, `⚡${d.name}`); })));
        }
        if (m && m.team !== S.poss) {
          if (m.ref.pos !== 'GK') actBox.append(ctlBtn('站立抢断', { type: 'standTackle', id: m.id }, true));
          actBox.appendChild(renderControl(m, T));
        }
        actBox.appendChild(h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn primary grow', onclick: () => run(() => Mt.defAct(S, { type: 'dend' })) }, `结束防守阶段（剩余 ${T.dp} DP）`)));
      }
    }
    function renderLog() {
      logBox.innerHTML = '';
      S.events.slice(-120).reverse().forEach(e => { if (e.minor && !App.showMinor) return; logBox.appendChild(h('div', { class: e.type }, h('span', { class: 'mono dim' }, e.min + "' "), e.text)); });
    }
    function renderTools() {
      toolBox.innerHTML = '';
      bench.disabled=S.ended||S.phase==='shootout'||st.managing;
      bench.hidden=![0,1].some(humanCtrl);
      const myTeams = [0, 1].filter(t => S.teams[t].ctrl !== 'ai');
      toolBox.append(
        myTeams.length ? h('button', { class: 'btn sm desktop-sub', onclick: subsModal,disabled:S.ended||S.phase==='shootout' }, '换人 / 自由换位') : null,
        myTeams.length ? h('button', { class: 'btn sm', onclick: tacticsModal }, '战术') : null,
        myTeams.length ? h('button', { class: 'btn sm ' + (st.auto ? 'primary' : ''), onclick: () => { st.auto = !st.auto; updateAll(); step(); } }, st.auto ? 'AI代打：开' : 'AI代打') : null,
        h('button', { class: 'btn sm ' + (st.paused ? 'primary' : ''), onclick: () => { st.paused = !st.paused; updateAll(); if (!st.paused) step(); } }, st.paused ? '▶ 继续' : '⏸ 暂停'),
        h('select', { onchange: e => { Settings.animSpeed = +e.target.value; NX.UI.saveSettings(); } }, [0.5, 1, 1.5, 2, 3].map(v => h('option', { value: v, selected: Settings.animSpeed === v ? true : null }, v + 'x'))),
        st.replay ? h('button', { class: 'btn sm', onclick: playReplay }, '⟲ 进球回放') : null,
        h('label', { class: 'row hint' }, h('input', { type: 'checkbox', checked: App.showMinor ? true : null, onchange: e => { App.showMinor = e.target.checked; renderLog(); } }), '详细日志'),
        h('button', { class: 'btn sm', onclick: async () => { if(st.managing||st.failed||R.busy||S.ended)return;st.managing=true;clearTimeout(st.aiTimer);try{if(!await confirm('立即模拟剩余比赛？（使用同一比赛引擎，AI 接管双方）','快速完成'))return;st.speedSkip=true;S.teams.forEach(T=>T.ctrl='ai');S.fast=true;Mt.simulate(S);S.anim.length=0;R.sync();finishUI();}catch(e){failMatch(e);}finally{st.managing=false;step();} } }, '⏩ 快速完成'),
        h('button', { class: 'btn sm', id: 'ref-btn', onclick: refereeModal }, '🟨 裁判'),
        myTeams.length ? h('label', { class: 'row hint' }, h('input', { type: 'checkbox', checked: Settings.manualSave !== false ? true : null, onchange: e => { Settings.manualSave = e.target.checked; NX.UI.saveSettings(); if (S.phase === 'shootout') step(); } }), '手动扑救') : null,
        h('button', { class: 'btn sm ' + (R.insp.on ? 'primary' : ''), id: 'insp-btn', onclick: () => { R.insp.on = !R.insp.on; updateAll(); } }, '🔍 检查器'),
        params.fixture ? null : h('button', { class: 'btn sm ghost', onclick: async () => { if (await confirm('放弃这场比赛并返回？')) { R.stop(); params.back ? params.back() : go('menu'); } } }, '退出'));
    }
    // MATCH INSPECTOR 面板：图层开关 / 暂停-单步-慢放-快放 / 按种子重播 / 选中球员的决策解释
    const inspBox = h('div', { class: 'insp', style: { padding: '6px 10px', borderTop: '1px solid var(--line)', fontSize: '12px', display: 'none' } });
    function renderInsp() {
      inspBox.style.display = R.insp.on ? '' : 'none'; if (!R.insp.on) return;
      inspBox.innerHTML = '';
      const LN = { heat: '空间控制', press: '压迫强度', danger: '危险区域', plans: '进攻跑位目标', lanes: '传球线路', roles: '防守职责', gk: '门将站位' };
      inspBox.append(h('div', { class: 'row wrap', style: { gap: '4px' } }, Object.keys(LN).map(k => h('label', { class: 'row hint', style: { gap: '2px' } }, h('input', { type: 'checkbox', checked: R.insp.layers[k] ? true : null, onchange: e => { R.insp.layers[k] = e.target.checked; } }), LN[k]))));
      inspBox.append(h('div', { class: 'row wrap', style: { gap: '4px', marginTop: '4px' } },
        h('button', { class: 'btn sm', id: 'insp-pause', onclick: () => { R.paused = !R.paused; renderInsp(); } }, R.paused ? '▶ 播放' : '⏸ 冻结'),
        h('button', { class: 'btn sm', id: 'insp-step', onclick: () => { if (!R.paused) R.paused = true; R.stepping = true; if (!R.clip && !R.clips.length && st.paused) { st.paused = false; step(); st.paused = true; } renderInsp(); } }, '⏭ 单步'),
        [0.25, 0.5, 1, 3].map(k => h('button', { class: 'btn sm ' + (R.speedK === k ? 'primary' : ''), onclick: () => { R.speedK = k; renderInsp(); } }, k === 0.25 ? '慢放¼' : k === 3 ? '快放×3' : k + 'x')),
        h('button', { class: 'btn sm ghost', onclick: () => { R.stop(); go('match', Object.assign({}, params)); } }, `⟲ 按种子重播 (${params.spec.seed || 'match'})`),
        params.lab ? h('button', { class: 'btn sm ' + (st.edit ? 'primary' : ''), id: 'insp-edit', onclick: () => { st.edit = !st.edit; if (st.edit) { st.paused = true; R.paused = false; } else { NX.Space.invalidate(S); S.teams.forEach((T, i) => { T.strat = NX.Brain.strategy(S, i); T.pstate = NX.Brain.possState(S, i); T._lh = null; }); for (const m of Object.values(S.P)) { m.plan = null; } NX.Brain.assign(S); st.paused = false; step(); } renderInsp(); } }, st.edit ? '▶ 从当前站位运行' : '✋ 拖拽编辑站位') : null));
      if (st.edit) inspBox.append(h('div', { class: 'hint', style: { marginTop: '4px' } }, '拖动任意球员（含门将）或足球到新位置；持球人与足球一起移动。完成后点击“从当前站位运行”，AI 会从这个局面按正常规则继续。'));
      const m = R.inspSel ? S.P[R.inspSel] : R.sel ? S.P[R.sel] : null;
      if (m && m.plan !== undefined) {
        const ex = NX.Brain.explain(S, m);
        const rows = [['球员', `${ex.name}（${ex.role}）`], ['当前行为', ex.beh], ['原因', ex.reason], ['已持续 / 剩余', `${ex.held}s / ${ex.left}s`], ['目标点', ex.target ? `${ex.target.x}, ${ex.target.y}` : '—'], ['球队策略', ex.strat], ['球权状态', ex.state], ['体力 / 跑动', `${ex.stamina} / 约 ${ex.km} km（按比赛时间换算）`]];
        if (m.kst) rows.push(['门将状态', `${NX.Keeper.STATES[m.kst.state] || m.kst.state}：${m.kst.reason}`]);
        inspBox.append(h('table', { class: 'mini', style: { width: '100%', marginTop: '6px' } }, rows.map(([k, v]) => h('tr', null, h('td', { class: 'dim', style: { whiteSpace: 'nowrap', paddingRight: '6px' } }, k), h('td', null, v)))));
        if (ex.scores) inspBox.append(h('div', { class: 'hint', style: { marginTop: '4px' } }, '行为评分：' + Object.entries(ex.scores).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${NX.Brain.BEH_CN[k] || k} ${v}`).join(' · ')));
        const d = S.decisions && S.decisions[m.id];
        if (d) inspBox.append(h('div', { style: { marginTop: '4px' } }, h('b', null, `最近持球决策（${d.min}'）：${d.chosen}`), h('ol', { style: { margin: '2px 0 0 16px', padding: 0 } }, d.opts.map(o => h('li', null, `${o.label}　成功率 ${o.p != null ? Math.round(o.p * 100) + '%' : '—'}　效用 ${o.u}`)))));
        if (m.kst && m.kst.log.length) inspBox.append(h('div', { class: 'hint', style: { marginTop: '4px' } }, '门将状态流：' + m.kst.log.slice(-6).map(l => `${l.t}s ${NX.Keeper.STATES[l.st] || l.st}`).join(' → ')));
      } else inspBox.append(h('div', { class: 'hint', style: { marginTop: '4px' } }, '点击任意球员（含对方/门将）查看其行为计划、原因与决策评分。'));
    }
    if (!R._inspTimer) R._inspTimer = setInterval(() => { if (!canvas.isConnected) { clearInterval(R._inspTimer); return; } if (R.insp.on) renderInsp(); }, 700);
    function updateAll() { renderSB(); renderPhase(); renderSel(); renderActs(); renderLog(); renderTools(); renderInsp(); if(otherContent)NX.ClassicUI.live(w,params.fixture,params.otherMatches,S,otherContent); }
    // ---- 执行与推进 ----
    function autoSelect() {
      if (!humanActs()) { R.sel = null; return; }
      const t = actingTeam();
      if (S.phase === 'attack') { const c = Mt.carrier(S); if (!R.sel || !S.P[R.sel] || S.P[R.sel].team !== t || S.P[R.sel].off || S.ball.owner !== st.lastOwner) R.sel = c ? c.id : null; st.lastOwner = S.ball.owner; }
      if (S.phase === 'defense' && (!selPlayer() || selPlayer().team !== t)) { const c = Mt.carrier(S)||S.ball; const near = MG.onPitch(S, t).filter(m => m.ref.pos !== 'GK').sort((a, b) => U.dist(a, c) - U.dist(b, c))[0]; R.sel = near ? near.id : null; }
    }
    function failMatch(error){if(st.failed)return;st.failed=true;st.paused=true;clearTimeout(st.aiTimer);console.error(error);toast('比赛已暂停：'+(error?.message||error),'bad');toolBox.append(h('button',{class:'btn',onclick:()=>{R.stop();params.back?params.back():go(params.world?'career':'menu');}},'返回（不结算本场）'));}
    R.onError=failMatch;
    async function run(fn) {
      if (R.busy || S.ended || st.managing || st.failed || !canvas.isConnected) return;
      try{
      const before = S.events.length;
      const turnBefore = S.turnIdx;
      if (!st.recStart) startRecording();
      const r = fn();
      if (r && r.ok === false && r.why) { toast(r.why, 'bad'); return; }
      st.mode = null; R.preview = null; R.range = null;
      const anims = S.anim.splice(0);
      const goal = anims.some(a => a.t === 'goal');
      await R.consume(anims);
      if (goal) saveReplay();
      if (S.events.length !== before) renderLog();
      if (r && r.lost) {
        const cause = S.events.slice(before).reverse().find(e => ['int', 'pass', 'press', 'tackle', 'offside', 'save'].includes(e.type));
        if (cause) pvBox.textContent = cause.text;
      }
      void turnBefore;
      step();
      }catch(e){failMatch(e);}
    }
    function startRecording() { st.recStart = { pos: Object.fromEntries(Object.values(S.P).map(m => [m.id, [m.x, m.y]])), ball: [S.ball.x, S.ball.y] }; R.recording = []; }
    function saveReplay() { if (st.recStart) st.replay = { start: st.recStart, anims: R.recording.slice() }; }
    async function playReplay() {
      if (!st.replay || R.busy) return;
      const cur = { pos: Object.fromEntries(Object.values(S.P).map(m => [m.id, [m.x, m.y]])), ball: [S.ball.x, S.ball.y] };
      for (const id in st.replay.start.pos) R.disp[id] = { x: st.replay.start.pos[id][0], y: st.replay.start.pos[id][1] };
      R.ball.x = st.replay.start.ball[0]; R.ball.y = st.replay.start.ball[1];
      R.banner('REPLAY', '#33d1ff');
      const rec = R.recording; R.recording = null;
      await R.consume(st.replay.anims.filter(a => a.t !== 'reset'));
      R.recording = rec; void cur; R.sync();
    }
    const directionButtons = choose => h('div', { class: 'row wrap' }, ['左路', '中路', '右路'].map((label, dir) => h('button', { class: 'btn primary', onclick: () => choose(dir) }, label)));
    const manualShootoutSave = () => !st.auto && !st.paused && Settings.manualSave !== false && humanCtrl(1 - actingTeam()) && !humanCtrl(actingTeam());
    function shootoutHistory() {
      return h('div', { class: 'col' }, S.shootout.kicks.map((kicks, t) => h('div', { class: 'row wrap' }, h('b', null, S.teams[t].short), kicks.map(goal => h('span', { class: goal ? 'good' : 'bad', title: goal ? '罚进' : '罚失' }, goal ? '●' : '×')))), h('div', { class: 'hint' }, S.shootout.turn < 10 ? `第 ${Math.floor(S.shootout.turn / 2) + 1} 轮 · 五轮制` : '突然死亡阶段'));
    }
    function doShootout(dir, keeperDir) { const r = Mt.shootoutKick(S, dir, keeperDir); if (r) R.banner(r.scored ? '罚进！' : '罚失！', r.scored ? '#3ee08f' : '#ff4d5e'); updateAll(); step(); }
    function step() {
      clearTimeout(st.aiTimer);
      if(!canvas.isConnected||st.managing||st.failed)return;
      try{
      if (S.ended) return finishUI();
      if (st.paused || R.busy) { updateAll(); return; }
      // 阶段自动推进
      if (S.phase === 'attack' && Mt.needsAdvance(S)) { Mt.endAttack(S); startRecording(); return R.consume(S.anim.splice(0)).then(step); }
      if (S.phase === 'defense' && S.teams[1 - S.poss].dp <= 0) { Mt.endDefense(S); startRecording(); return R.consume(S.anim.splice(0)).then(step); }
      if (S.phase === 'halftime' && !humanCtrl(0) && !humanCtrl(1)) { Mt.resumeAfterBreak(S); return R.consume(S.anim.splice(0)).then(step); }
      autoSelect(); updateAll();
      if (humanActs() || (S.phase === 'shootout' && manualShootoutSave())) return;
      if (S.phase === 'halftime') { if (st.auto) { Mt.resumeAfterBreak(S); return R.consume(S.anim.splice(0)).then(step); } return; }
      // AI 行动
      st.aiTimer = setTimeout(() => {
        if (st.paused || st.managing || st.failed || R.busy || S.ended || !canvas.isConnected) return;
        try{
        const t = actingTeam();
        if (S.phase === 'shootout') { doShootout(null); return; }
        if (S.phase === 'attack') {
          const defT = 1 - t, humanGK = humanCtrl(defT) && !st.auto && Settings.manualSave !== false;
          if (S.setPiece && S.setPiece.type === 'penalty') { if (humanGK) return gkPrompt(true).then(g => { if (g) S.gkGuess = { team: defT, dir: g.dir }; run(() => Mt.penaltyKick(S, NX.AI.penDir(S))); }); return run(() => Mt.penaltyKick(S, NX.AI.penDir(S))); }
          const a = NX.AI.chooseAttack(S, t);
          if(!a)return run(()=>Mt.act(S,{type:'end'}));
          const isShot = a && (a.type === 'shot' || a.type === 'header' || a.type === 'shot2' || (a.type === 'askill' && a.skill === 'cr_box'));
          if (isShot && humanGK) { const c = Mt.carrier(S); const xg = c ? (Mt.calcShot || Mt._i.calcShot)(S, c, a.type === 'header', null).xg : 0; if (xg > 0.12 || Settings.manualSave === 'all') return gkPrompt(false, c).then(g => { if (g) S.gkGuess = { team: defT, side: g.side, h: g.h }; run(() => { const r = Mt.act(S, a); if (!r.ok) S.teams[t].ap = 0; return { ok: true }; }); }); }
          return run(() => { const r = Mt.act(S, a); if (!r.ok) S.teams[t].ap = 0; return { ok: true }; });
        }
        if (S.phase === 'defense') { const a = NX.AI.chooseDefense(S, t); return run(() => { if(!a||a.type==='dend'){S.teams[t].dp=0;return {ok:true};}const r = Mt.defAct(S, a); if (!r.ok) S.teams[t].dp = 0; return { ok: true }; }); }
        }catch(e){failMatch(e);}
      }, Math.max(60, 260 / (Settings.animSpeed || 1)));
      }catch(e){failMatch(e);}
    }
    function finishUI() {
      if (st.ended) { return; }
      st.ended = true; updateAll();
      if (params.onEnd) { try { params.onEnd(S); } catch (e) { console.error(e); toast('结果写入失败：' + e.message, 'bad'); } }
      if(params.fixture?.comp==='europe'&&params.fixture.neutral&&S.result.winner>=0) R.banner('🏆 '+S.teams[S.result.winner].name+' · 欧冠冠军','#f4d781');
      sfx('whistle');
      setTimeout(() => resultModal(), 600);
    }
    function resultModal() {
      const [a, b] = S.teams;
      const row = (l, x, y) => h('tr', null, h('td', null, x), h('td', { style: { textAlign: 'center' }, class: 'dim' }, l), h('td', { style: { textAlign: 'right' } }, y));
      const ps = Mt.playerStats(S);
      const rt = t => ps.filter(p => p.team === t && p.st.mins > 0).sort((x, y) => y.st.rating - x.st.rating).map(p => { const pl = S.P['m' + t + '_' + p.pid].ref; return h('div', { class: 'row between hint' }, h('span', null, pl.short, p.st.goals ? ' ⚽'.repeat(p.st.goals) : '', p.st.assists ? ' 🅰'.repeat(p.st.assists) : '', p.red ? ' 🟥' : p.yellow ? ' 🟨' : '', p.st.km ? h('span', { class: 'dim' }, ` ${p.st.km}km`) : null), h('b', { class: p.st.rating >= 7.5 ? 'good' : p.st.rating < 6 ? 'bad' : '' }, p.st.rating.toFixed(1))); });
      modal(h('div', { class: 'col', style: { width: '720px' } }, h('div', { class: 'row', style: { justifyContent: 'center', gap: '20px', fontSize: '22px', fontWeight: 900 } }, a.name, h('span', { class: 'mono' }, `${a.score} - ${b.score}`), b.name), S.result.pens ? h('div', { class: 'hint', style: { textAlign: 'center' } }, `点球大战 ${S.result.pens[0]}-${S.result.pens[1]}`) : null,
        h('div', { class: 'grid', style: { gridTemplateColumns: '1fr 1.3fr 1fr' } }, h('div', { class: 'panel' }, h('h3', null, a.short + ' 评分'), rt(0)),
          h('table', { class: 't' }, h('tbody', null, row('控球回合', a.stats.possTurns, b.stats.possTurns), row('射门', a.stats.shots, b.stats.shots), row('射正', a.stats.onTarget, b.stats.onTarget), row('xG(预期进球)', a.stats.xg.toFixed(2), b.stats.xg.toFixed(2)), row('传球成功', `${a.stats.passOk}/${a.stats.passes}`, `${b.stats.passOk}/${b.stats.passes}`), row('抢断', a.stats.tackles, b.stats.tackles), row('扑救', a.stats.saves, b.stats.saves), row('角球', a.stats.corners, b.stats.corners), row('越位', a.stats.offsides, b.stats.offsides), row('犯规', a.stats.fouls, b.stats.fouls), row('黄/红牌', `${a.stats.yellows}/${a.stats.reds}`, `${b.stats.yellows}/${b.stats.reds}`), row('技能释放', a.stats.skills, b.stats.skills))),
          h('div', { class: 'panel' }, h('h3', null, b.short + ' 评分'), rt(1))),
        S.trace?h('details',{class:'panel'},h('summary',null,'战术复盘 · 射门、传球与跑位'),NX.ReplayUI.board(S.trace,NX.MatchReplay.analysis(S),[a.name,b.name])):null,
        h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn primary', onclick: () => { document.querySelectorAll('.modal-bg').forEach(x => x.remove()); R.stop(); params.back ? params.back() : go('menu'); } }, params.fixture ? '返回俱乐部' : '返回'))), { title: params.title || '比赛结果', locked: true });
    }
    // ---- 换人 / 战术 ----
    function subsModal() {
      const teams=[0,1].filter(x=>humanCtrl(x));if(!teams.length||S.ended||S.phase==='shootout'||st.managing||st.failed)return;
      if(R.busy)return toast('请等待动画结束','bad');
      st.managing=true;clearTimeout(st.aiTimer);
      let t=teams[0],out=null,incoming=null,swap=false;
      const box=h('div',{class:'col match-subs',style:{width:'min(680px,85vw)',maxHeight:'70vh',overflowY:'auto'}});
      const clear=()=>{out=null;incoming=null;};
      const refreshMatch=()=>{st.mode=null;st.pending=null;st.askill=null;R.sel=null;R.inspSel=null;R.preview=null;R.range=null;S.anim.length=0;R.sync();autoSelect();updateAll();};
      const draw=()=>{
        const T=S.teams[t],a=S.P[out],b=S.P[incoming];
        // Rank the available bench in the selected role, not by global OVR.
        const rating=(m,role)=>NX.M.ratingAt(m.naturalRef||m.ref,role);
        const reserves=T.bench.map(id=>S.P[id]).filter(m=>m&&!m.off&&!m.injured);
        const best=!swap&&a&&T.subsLeft>0&&reserves.sort((x,y)=>
          rating(y,a.ref.pos)-rating(x,a.ref.pos)||y.stamina-x.stamina)[0];
        const card=(m,active,click)=>h('button',{class:'btn sm '+(active?'primary':''),type:'button',style:{display:'flex',width:'100%',minWidth:0,gap:'6px',textAlign:'left',whiteSpace:'normal'},onclick:click},ovrBadge(m.ref.ovr),h('span',{class:'grow',style:{minWidth:0,overflowWrap:'anywhere'}},NX.M.displayName(m.ref)+' · '+m.ref.pos),h('span',{class:'dim'},Math.round(m.stamina)+'%'),m.injured?'伤':null);
        box.replaceChildren(h('div',{class:'row wrap'},teams.map(i=>h('button',{class:'btn sm '+(t===i?'primary':''),onclick:()=>{t=i;clear();draw();}},S.teams[i].name))),
          h('div',{class:'row wrap'},h('button',{class:'btn sm '+(!swap?'primary':''),onclick:()=>{swap=false;clear();draw();}},'替补换人'),h('button',{class:'btn sm '+(swap?'primary':''),onclick:()=>{swap=true;clear();draw();}},'场上自由换位')),
          h('p',{class:'hint'},swap?'点击两名场上球员交换位置，不消耗换人名额。':'可先选替补或先选场上球员；任何位置都可以替换，不熟悉位置会降低有效评分。剩余 '+T.subsLeft+' 次换人。'),
          h('div',{class:'grid',style:{gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:'8px'}},
            h('div',{class:'col'},h('b',null,'场上球员'),T.on.map(id=>S.P[id]).filter(m=>m&&!m.off).map(m=>card(m,m.id===out||swap&&m.id===incoming,()=>{if(swap&&out&&out!==m.id)incoming=m.id;else {out=out===m.id?null:m.id;if(swap)incoming=null;}draw();}))),
            h('div',{class:'col'},h('b',null,swap?'目标站位':'注册替补席'),(swap?T.on:T.bench).map(id=>S.P[id]).filter(m=>m&&!m.off&&(!swap||m.id!==out)).map(m=>card(m,m.id===incoming,()=>{incoming=incoming===m.id?null:m.id;draw();})))),
          h('div',{class:'sub-confirm'},
          best&&!b?h('button',{type:'button',class:'btn sub-suggest',onclick:()=>{incoming=best.id;draw();}},
            '推荐 '+NX.M.displayName(best.ref)+' · '+a.ref.pos+' '+rating(best,a.ref.pos)+' · 体力 '+Math.round(best.stamina)+'%'):null,
          a&&b?h('div',{class:'panel col'},h('b',null,NX.M.displayName(b.ref)+' → '+a.ref.pos+' · 有效评分 '+rating(a,a.ref.pos)+' → '+rating(b,a.ref.pos)),swap?h('span',{class:'hint'},NX.M.displayName(a.ref)+' → '+b.ref.pos+' · 有效评分 '+NX.M.ratingAt(a.naturalRef||a.ref,b.ref.pos)):null):null,
          h('button',{class:'btn primary',disabled:!a||!b||a===b||(!swap&&T.subsLeft<=0),onclick:()=>{try{const r=swap?Mt.swapRoles(S,t,out,incoming):Mt.substitute(S,t,out,incoming);if(!r.ok)return toast(r.why,'bad');toast(swap?'站位已交换':'换人完成','good');clear();refreshMatch();draw();}catch(e){failMatch(e);}}},swap?'确认交换站位':'确认换人')));
      };
      draw();modal(box,{title:'比赛阵容管理（已暂停）',onClose:()=>{st.managing=false;if(!st.failed){refreshMatch();step();}}});
    }
    function tacticsModal() {
      const t = [0, 1].find(x => S.teams[x].ctrl !== 'ai'); if (t == null||R.busy||st.managing||st.failed||S.ended) return;
      st.managing=true;clearTimeout(st.aiTimer);const T = S.teams[t];
      modal(h('div', { class: 'col', style: { width: '380px' } }, ['line', 'width', 'defWidth', 'press', 'tempo'].map(k => h('label', { class: 'col' }, h('span', { class: 'dim' }, NX.Tactics.LABELS[k] + '：' + T.tactics[k]), h('input', { type: 'range', min: 1, max: 5, value: T.tactics[k], oninput: e => { T.tactics[k] = +e.target.value; e.target.previousSibling.textContent = NX.Tactics.LABELS[k] + '：' + T.tactics[k]; } }))),
        h('label', { class: 'col' }, h('span', { class: 'dim' }, '防守反应策略'), sel(['balanced', '均衡'], ['aggressive', '积极'], ['conservative', '保守'])(T.reactPolicy, v => T.reactPolicy = v)),
        h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: T.tactics.counter ? true : null, onchange: e => T.tactics.counter = e.target.checked }), '反击策略'),
        h('label', { class: 'col' }, h('span', { class: 'dim' }, '战术体系（改变站位、行为权重与体力消耗）'), sel(...Object.entries(NX.Tactics.TEMPLATES).map(([k, v]) => [k, v.name]))(T.tactics.template || 'balanced', v => { const keep = { kickoff: T.tactics.kickoff }; T.tactics = Object.assign(NX.Tactics.fromTemplate(v), keep); T._stratAt = -99; T._lh = null; toast('战术体系已切换：' + NX.Tactics.TEMPLATES[v].name); })),
        h('label', { class: 'col' }, h('span', { class: 'dim' }, '开球战术'), sel(...Object.entries(NX.Control.KO_CN))(T.tactics.kickoff || 'short', v => T.tactics.kickoff = v)),
        h('div', { class: 'dim' }, '临时指令（立即影响球员行为，可多选）'),
        h('div', { class: 'row wrap', style: { gap: '4px' } }, Object.entries(NX.Tactics.INSTR).map(([k, l]) => h('label', { class: 'tag' }, h('input', { type: 'checkbox', checked: (T.instr || {})[k] ? true : null, onchange: e => { T.instr = Object.assign({}, T.instr, { [k]: e.target.checked }); T._stratAt = -99; T._lh = null; } }), l)))), { title: '临场战术与指令',onClose:()=>{st.managing=false;step();} });
    }
    // ---- 鼠标交互 ----
    function hitPlayer(px, py) { let best = null, bd = R.pickRadius(); for (const m of Object.values(S.P)) { if (m.off || !S.teams[m.team].on.includes(m.id)) continue; const d = Math.hypot(m.x - px, m.y - py); if (d < bd) { bd = d; best = m; } } return best; }
    function showPv(action, line, line2) {
      const pv = Mt.preview(S, action);
      R.preview = { p: pv.ok ? (pv.pReact != null ? Math.min(pv.p, (pv.p + pv.pReact) / 2) : pv.p) : 0, line, line2 };
      pvBox.innerHTML = '';
      pvBox.append(h('div', null, '预估成功率 ', h('b', { class: pv.p > .7 ? 'good' : pv.p > .4 ? 'warn' : 'bad' }, Math.round(pv.p * 100) + '%'), pv.pReact != null ? h('span', { class: 'dim' }, `（若对手反应：${Math.round(pv.pReact * 100)}%）`) : null, h('span', { class: 'dim' }, ` · 消耗 ${pv.ap} AP`), pv.xg != null ? h('span', { class: 'dim' }, ` · xG ${pv.xg.toFixed(2)}`) : null),
        pv.warn.length ? h('div', { class: 'bad' }, pv.warn.join('；')) : null, pv.risk.length ? h('div', { class: 'hint' }, '防守干扰：' + pv.risk.join('，')) : null);
      return pv;
    }
    const aiming = () => st.mode === 'aimPass' || st.mode === 'aimThrough';
    function aimAt(m, x, y, picked) {
      const from = { x: m.x, y: m.y };
      if (Math.hypot(x - from.x, y - from.y) < 1.5) return null;
      const target = st.pending?.to ? S.P[st.pending.to] : picked && picked.team === m.team && picked !== m ? picked :
        MG.onPitch(S, m.team).filter(p => p !== m).sort((a, b) => NX.Space.tReach(a, x, y) - NX.Space.tReach(b, x, y))[0];
      if (!target) return null;
      const action = { type: st.mode === 'aimPass' ? 'aimPass' : 'through', from: m.id, to: target.id, x, y };
      const preview = showPv(action, [from.x, from.y, x, y], [target.x, target.y]);
      pvBox.prepend(h('div', { class: 'hint' }, `接应者 ${target.ref.short}`));
      return { action, preview };
    }
    let aimPointer = null, suppressClick = false;
    canvas.addEventListener('pointerdown', e => {
      if (st.edit || !aiming() || R.busy || !humanActs() || e.button !== 0) return;
      const m = selPlayer(), [x, y] = R.toPitch(e.clientX, e.clientY);
      if (!m || S.ball.owner !== m.id || Math.hypot(x - m.x, y - m.y) > 4) return;
      aimPointer = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== aimPointer || !aiming() || !humanActs() || R.busy) return;
      const m = selPlayer(), [x, y] = R.toPitch(e.clientX, e.clientY);
      if (m && m.id === S.ball.owner) aimAt(m, x, y, hitPlayer(x, y));
    });
    canvas.addEventListener('pointerup', e => {
      if (e.pointerId !== aimPointer) return;
      aimPointer = null; suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      if (!aiming() || !humanActs() || R.busy) return;
      const m = selPlayer(), [x, y] = R.toPitch(e.clientX, e.clientY);
      const route = m && m.id === S.ball.owner && aimAt(m, x, y, hitPlayer(x, y));
      if (route?.preview.ok) run(() => Mt.act(S, route.action));
    });
    canvas.addEventListener('pointercancel', () => { aimPointer = null; R.preview = null; });
    // 实验室：拖拽编辑站位
    let drag = null;
    canvas.addEventListener('mousedown', e => {
      if (!st.edit) return;
      const [x, y] = R.toPitch(e.clientX, e.clientY);
      const hp = hitPlayer(x, y);
      if (hp) drag = hp; else if (Math.hypot(S.ball.x - x, S.ball.y - y) < 2.5) drag = 'ball';
      e.preventDefault();
    });
    window.addEventListener('mouseup', () => { if (drag) { drag = null; renderInsp(); } });
    canvas.addEventListener('mousemove', e => {
      if (st.edit && drag) {
        const [x, y] = R.toPitch(e.clientX, e.clientY); const cx = Math.max(0.5, Math.min(L - 0.5, x)), cy = Math.max(0.5, Math.min(W - 0.5, y));
        if (drag === 'ball') { const n = MG.onPitch(S, 0).concat(MG.onPitch(S, 1)).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0]; if (n) { S.ball.owner = n.id; S.poss = n.team; S.phase = 'attack'; S.teams[n.team].ap = S.teams[n.team].apMax; } }
        else { drag.x = cx; drag.y = cy; if (S.ball.owner === drag.id) { S.ball.x = cx; S.ball.y = cy; } }
        const c = Mt.carrier(S); if (c) { S.ball.x = c.x; S.ball.y = c.y; }
        R.sync(); return;
      }
      const [x, y] = R.toPitch(e.clientX, e.clientY);
      const hp = hitPlayer(x, y); R.hover = hp ? hp.id : null;
      if (!humanActs() || R.busy) return;
      const m = selPlayer(); if (!m) return;
      if (st.mode === 'headPass' && hp && hp.team === m.team && hp !== m) showPv({ type: 'headPass', from: m.id, to: hp.id }, [m.x, m.y, hp.x, hp.y]);
      if (st.mode === 'pass' && hp && hp.team === m.team && hp !== m) { const lp = Mt.leadPoint(S, m, hp); showPv({ type: 'pass', from: m.id, to: hp.id }, [m.x, m.y, lp.x, lp.y], lp.lead > 1 ? [hp.x, hp.y] : null); }
      else if (st.mode === 'through' && st.pending && st.pending.to) { const r = S.P[st.pending.to]; showPv({ type: 'through', from: m.id, to: r.id, x, y }, [m.x, m.y, x, y], [r.x, r.y]); }
      else if (st.mode === 'onetwo' && st.pending && st.pending.to) { const r = S.P[st.pending.to]; showPv({ type: 'onetwo', from: m.id, to: r.id, x, y }, [m.x, m.y, r.x, r.y], [x, y]); }
      else if (st.mode === 'carry' || st.mode === 'dribble') showPv({ type: st.mode, from: m.id, x, y }, [m.x, m.y, x, y]);
      else if (st.mode === 'move' || st.mode === 'dmove') { R.preview = { p: 1, line: [m.x, m.y, x, y] }; }
      else if (st.mode === 'pass2' && hp && hp.team === m.team && hp !== m) showPv({ type: 'pass2', from: m.id, to: hp.id, style: st.passStyle || 'ground' }, [m.x, m.y, hp.x, hp.y]);
      else if (st.mode === 'sprint' || st.mode === 'slow') showPv({ type: 'carry2', from: m.id, x, y, style: st.mode }, [m.x, m.y, x, y]);
      else if (st.mode === 'askill' && st.askill) { const A = { type: 'askill', from: m.id, skill: st.askill.id }; if (st.askill.needs === 'point') showPv(Object.assign(A, { x, y }), [m.x, m.y, x, y]); else if (st.askill.needs === 'defender' && hp && hp.team !== m.team) showPv(Object.assign(A, { target: hp.id }), [m.x, m.y, hp.x, hp.y]); else if (st.askill.needs === 'mate' && hp && hp.team === m.team && hp !== m) showPv(Object.assign(A, { to: hp.id }), [m.x, m.y, hp.x, hp.y]); }
      else if ((st.mode === 'gkpos' || st.mode === 'gkrush') && S.phase === 'defense') { const pv = Mt.defPreview(S, { type: st.mode, id: m.id, x, y }); pvRender(pv, st.mode === 'gkpos' ? '调整站位' : '主动出击'); R.preview = { p: pv.p != null ? pv.p : 1, line: [m.x, m.y, x, y] }; }
    });
    canvas.addEventListener('click', e => {
      if (suppressClick) { suppressClick = false; return; }
      if (R.insp.on) { const [ix, iy] = R.toPitch(e.clientX, e.clientY); const ip = hitPlayer(ix, iy); if (ip) { R.inspSel = ip.id; renderInsp(); } }
      if (R.busy || S.ended || !humanActs()) return;
      const [x, y] = R.toPitch(e.clientX, e.clientY);
      const hp = hitPlayer(x, y);
      const m = selPlayer(); const t = actingTeam();
      sfx('click');
      if (S.phase === 'attack' && m) {
        if (aiming()) {
          if (!st.pending && hp && hp.team === m.team && hp !== m) { st.pending = { to: hp.id }; pvBox.textContent = `接应者：${hp.ref.short}，请选择落点`; return; }
          const route = aimAt(m, x, y, hp);
          if (route?.preview.ok) return run(() => Mt.act(S, route.action));
          return;
        }
        if (st.mode === 'pass') { if (hp && hp.team === m.team && hp !== m) return run(() => Mt.act(S, { type: 'pass', from: m.id, to: hp.id })); }
        if (st.mode === 'headPass') { if (hp && hp.team === m.team && hp !== m) return run(() => Mt.act(S, { type: 'headPass', from: m.id, to: hp.id })); }
        else if (st.mode === 'through') { if (!st.pending && hp && hp.team === m.team && hp !== m) { st.pending = { to: hp.id }; pvBox.textContent = `接应者：${hp.ref.short}，再点击球场选择直塞落点`; return; } if (st.pending) return run(() => Mt.act(S, { type: 'through', from: m.id, to: st.pending.to, x, y })); }
        else if (st.mode === 'onetwo') { if (!st.pending && hp && (m.bondMates || []).includes(hp.id)) { st.pending = { to: hp.id }; pvBox.textContent = `搭档：${hp.ref.short}，再点击前插位置`; return; } if (!st.pending) return toast('请选择羁绊搭档：' + (m.bondMates || []).map(id => S.P[id].ref.short).join('、'), 'bad'); return run(() => Mt.act(S, { type: 'onetwo', from: m.id, to: st.pending.to, x, y })); }
        else if (st.mode === 'carry' || st.mode === 'dribble') return run(() => Mt.act(S, { type: st.mode, from: m.id, x, y }));
        else if (st.mode === 'move') return run(() => Mt.act(S, { type: 'move', from: m.id, x, y }));
        else if (st.mode === 'pass2') { if (hp && hp.team === m.team && hp !== m) return run(() => Mt.act(S, { type: 'pass2', from: m.id, to: hp.id, style: st.passStyle || 'ground' })); }
        else if (st.mode === 'sprint' || st.mode === 'slow') return run(() => Mt.act(S, { type: 'carry2', from: m.id, x, y, style: st.mode }));
        else if (st.mode === 'ordergoto') return run(() => Mt.act(S, { type: 'order', from: m.id, beh: 'goto', x, y }));
        else if (st.mode === 'orderswap') { if (hp && hp.team === m.team && hp !== m && hp.id !== S.ball.owner) return run(() => Mt.act(S, { type: 'order', from: m.id, beh: 'swap', with: hp.id })); return toast('请点击要交换位置的无球队友', 'bad'); }
        else if (st.mode === 'askill' && st.askill) {
          const A = { type: 'askill', from: m.id, skill: st.askill.id };
          if (st.askill.needs === 'point') return run(() => Mt.act(S, Object.assign(A, { x, y })));
          if (st.askill.needs === 'defender') { if (hp && hp.team !== m.team) return run(() => Mt.act(S, Object.assign(A, { target: hp.id }))); return toast('请点击对方球员', 'bad'); }
          if (st.askill.needs === 'mate') { if (hp && hp.team === m.team && hp !== m) return run(() => Mt.act(S, Object.assign(A, { to: hp.id }))); return toast('请点击队友', 'bad'); }
          if (st.askill.needs === 'mates') { if (hp && hp.team === m.team && hp !== m && !st.askill.chain.includes(hp.id) && st.askill.chain.length < 3) { st.askill.chain.push(hp.id); renderActs(); return; } return; }
        }
      }
      if (S.phase === 'defense' && m) {
        if (st.mode === 'dmove') return run(() => Mt.defAct(S, { type: 'dmove', id: m.id, x, y }));
        if (st.mode === 'mark' && hp && hp.team !== m.team) return run(() => Mt.defAct(S, { type: 'mark', id: m.id, target: hp.id }));
        if (st.mode === 'gkpos' || st.mode === 'gkrush') return run(() => Mt.defAct(S, { type: st.mode, id: m.id, x, y }));
        if (st.mode === 'blockLane') { if (hp && hp.team !== m.team) return run(() => Mt.defAct(S, { type: 'blockLane', id: m.id, target: hp.id })); return toast('请点击对方的潜在接球人', 'bad'); }
        if (st.mode === 'askill' && st.askill && st.askill.needs === 'point') return run(() => Mt.defAct(S, { type: 'askill', id: m.id, skill: st.askill.id, x, y }));
      }
      if (hp && hp.team === t) { R.sel = hp.id; st.mode = null; R.range = null; R.preview = null; pvBox.textContent = '选择行动'; renderSel(); renderActs(); }
      else if (hp && !R.insp.on) NX.UI.showPlayer(hp.ref, w && w.clubs ? w : null, { noActions: true });
    });
    document.addEventListener('keydown', function onKey(e) {
      if (!canvas.isConnected) return document.removeEventListener('keydown', onKey);
      if(st.managing||st.failed||document.querySelector('.modal-bg'))return;
      if (e.key === 'Escape') { setMode(null); R.preview = null; }
      if (e.key === ' ' && !e.target.closest?.('button,input,select,textarea,summary') && humanActs() && !R.busy) { e.preventDefault(); if (S.phase === 'attack') run(() => Mt.act(S, { type: 'end' })); else if (S.phase === 'defense') run(() => Mt.defAct(S, { type: 'dend' })); }
    });
    // Listen only for the lifetime of this match, including a mobile toolbar resize.
    const resize=()=>{if(canvas.isConnected)R.layout();else removeEventListener('resize',resize);};
    if(typeof ResizeObserver!=='function')addEventListener('resize',resize);
    stage.append(sb, canvas, otherPanel, w && params.fixture ? NX.BossUI.provisions(w,params.fixture.home,['led','screen','stadium']) : null,
      h('div', { class: 'hint', style: { padding: '4px 2px' } }, '点击己方球员选择 · 选择行动后悬停目标查看成功率 · 空格=结束回合 · Esc=取消 · 黄色虚线=越位线'));
    const sidebar = h('div', { class:'match-side', 'data-pane':'actions' });
    const nav = h('nav', {class:'match-dock', 'aria-label':'比赛控制'});
    const panes = [['actions','操作'],['events','赛况'],['tools','管理']];
    for(const [key,title] of panes){
      const button=h('button',{type:'button',class:'btn', 'data-target':key, 'aria-pressed':String(key==='actions'), onclick:()=>{
        sidebar.dataset.pane=key;
        for(const b of nav.querySelectorAll('[data-target]'))b.setAttribute('aria-pressed',String(b===button));
        sidebar.scrollTop=0;
      }},title);
      nav.append(button);
    }
    const bench=h('button',{type:'button',class:'btn dock-sub',onclick:subsModal},'换人 / 自由换位');
    if([0,1].some(humanCtrl))nav.append(bench);
    const eventTitle=h('div',{class:'row between',style:{padding:'6px 12px 0'}},h('b',null,'比赛事件'),h('span',{class:'dim'},params.title||''));
    for(const [group,nodes] of Object.entries({actions:[phaseBox,selBox,actBox,pvBox],events:[eventTitle,logBox],tools:[toolBox,inspBox]})){
      for(const node of nodes)node.dataset.group=group;
    }
    toolBox.classList.add('match-tools');
    phaseBox.classList.add('match-phase');
    actBox.classList.add('match-actions');
    sidebar.append(nav,phaseBox,selBox,actBox,pvBox,eventTitle,logBox,toolBox,inspBox);
    const view=h('div',{class:'screen match'},stage,sidebar);
    if (params.lab) { R.insp.on = true; st.auto = true; }
    setTimeout(() => { R.start(); startRecording(); R.consume(S.anim.splice(0), true); if (params.lab) { updateAll(); } step(); }, 30);
    return view;
  };
})(globalThis.NX = globalThis.NX || {});

