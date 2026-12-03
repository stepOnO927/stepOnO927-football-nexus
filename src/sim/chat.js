// NEXUS CHAT 的聊天世界：球队群、教练组群、董事会群、后勤群、青训群和私聊。
// 人物会根据真实事件主动发消息（比赛结果、训练迟到、伤病、转会、合同、士气、客场行程……）。
// 玩家可以自由打字回应：识别表扬 / 批评 / 罚款 / 承诺出场 / 加薪 / 开玩笑等，真实影响士气与关系。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const H = s => NX.hashStr(String(s));
  const R = seed => { let x = H(seed) || 3; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; };
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
  function chatState(w) { const C = w.chat = w.chat || {}; C.threads = C.threads || {}; C.seq = C.seq || 0; C.rel = C.rel || {}; C.done = C.done || {}; return C; }
  const uc = w => w.clubs[w.userClub];
  function staff(w, role) { const c = uc(w); return c ? NX.Club.staffOf(w, c, role) : null; }
  // 发送者信息：'me' / 'p:<球员id>' / 's:<员工id>' / 'board:x'
  function who(w, k) {
    if (k === 'me') return { name: '我', short: '我', role: '老板', me: true };
    if (k.startsWith('p:')) { const p = w.players[k.slice(2)]; return p ? { name: p.name, short: p.short || p.name, role: `${p.pos} · ${p.ovr}`, p } : { name: '前球员', role: '' }; }
    if (k.startsWith('s:')) { const s = w.staff[k.slice(2)]; return s ? { name: s.name, short: s.name, role: (NX.Club.ROLE[s.role] || {}).cn || '员工', s } : { name: '前员工', role: '' }; }
    const B = { 'board:chair': ['董事长 Richard', '董事长'], 'board:cfo': ['首席财务官 Helen', 'CFO'], 'board:fan': ['球迷代表 Tom', '球迷代表'] }[k];
    return B ? { name: B[0], short: B[0], role: B[1] } : { name: k, role: '' };
  }
  function ensureGroups(w) {
    const C = chatState(w); const c = uc(w); if (!c) return C;
    const sid = r => { const s = staff(w, r); return s ? 's:' + s.id : null; };
    const G = {
      team: { name: `${c.short || c.name} 一线队`, members: ['me'].concat(c.squad.map(id => 'p:' + id), [sid('head'), sid('assistant')]).filter(Boolean), color: c.colors[0] },
      coaches: { name: '教练组', members: ['me', sid('head'), sid('assistant'), sid('attack'), sid('defense'), sid('gk'), sid('fitness'), sid('analyst')].filter(Boolean), color: '#2563eb' },
      board: { name: '董事会', members: ['me', 'board:chair', 'board:cfo', 'board:fan', sid('finance'), sid('commercial')].filter(Boolean), color: '#334155' },
      logistics: { name: '后勤与医疗', members: ['me', sid('physio'), sid('fitness'), sid('pr'), sid('director')].filter(Boolean), color: '#0f766e' },
      youth: { name: '青训学院', members: ['me', sid('youthHead'), sid('youthCoach')].concat((c.youth || []).slice(0, 8).map(id => 'p:' + id)).filter(Boolean), color: '#a855f7' },
    };
    for (const [k, g] of Object.entries(G)) { const t = C.threads['g:' + k] = C.threads['g:' + k] || { id: 'g:' + k, type: 'group', msgs: [], unread: 0 }; t.name = g.name; t.members = g.members; t.color = g.color; }
    return C;
  }
  function dm(w, k) { const C = chatState(w); const id = 'd:' + k; if (!C.threads[id]) C.threads[id] = { id, type: 'dm', with: k, msgs: [], unread: 0 }; return C.threads[id]; }
  function post(w, tid, from, text, opts = {}) {
    const C = chatState(w); const t = C.threads[tid] || (tid.startsWith('d:') ? dm(w, tid.slice(2)) : null); if (!t) return;
    const last = t.msgs[t.msgs.length - 1]; const min = last && last.y === w.year && last.wk === w.week ? last.min + 1 + (H(text) % 25) : 8 * 60 + (H(tid + w.week) % 600);
    t.msgs.push({ id: 'c' + (++C.seq), from, text, y: w.year, wk: w.week, min, img: opts.img || null });
    if (from !== 'me') t.unread = (t.unread || 0) + 1;
    if (t.msgs.length > 160) t.msgs.splice(0, t.msgs.length - 160);
  }
  // ---------- 每周：根据真实事件生成消息 ----------
  function weekly(w) {
    const C = ensureGroups(w); const c = uc(w); if (!c) return;
    const r = R('chat' + w.year + w.week); const once = k => { if (C.done[k]) return false; C.done[k] = 1; return true; };
    const head = staff(w, 'head'), asst = staff(w, 'assistant'), phys = staff(w, 'physio'), yh = staff(w, 'youthHead');
    const H_ = head ? 's:' + head.id : null, A_ = asst ? 's:' + asst.id : null;
    const squad = c.squad.map(id => w.players[id]).filter(Boolean);
    // 1) 上一场比赛结果
    const res = (w.season.results || []).filter(x => (x.h === c.id || x.a === c.id) && x.wk === w.week - 1).slice(-1)[0];
    if (res && once('res' + w.year + res.key)) {
      const mine = res.h === c.id ? res.hs : res.as, opp = res.h === c.id ? res.as : res.hs; const oppN = (w.clubs[res.h === c.id ? res.a : res.h] || {}).name || '对手';
      const star = pick(r, squad.filter(p => p.pos !== 'GK').sort((a, b) => b.ovr - a.ovr).slice(0, 5)); const joker = pick(r, squad.filter(p => p.personality === 'casual' || p.personality === 'lone').concat(squad.slice(0, 3)));
      if (mine > opp) { post(w, 'g:team', 'p:' + star.id, pick(r, [`${mine}-${opp} 拿下 ${oppN}！今晚谁请客？`, `赢球的感觉太好了，大家辛苦了 💪`, `这球踢得漂亮，下一场继续！`])); post(w, 'g:team', 'p:' + joker.id, pick(r, ['我请客，但只请兄弟便利店的泡面 🍜', '我负责更衣室音乐，谁也别抢', '队长发红包！'])); if (H_) post(w, 'g:team', H_, mine - opp >= 3 ? '表现很好。但别飘，周一照常训练。' : '三分到手。比赛里还有很多问题，录像课见。'); }
      else if (mine < opp) { const cap = squad.slice().sort((a, b) => (b.leadership || 50) - (a.leadership || 50))[0]; post(w, 'g:team', 'p:' + cap.id, pick(r, [`${mine}-${opp}，没什么好说的。下周我们必须拿回来。`, '输球大家都有责任，别互相指责。', '抬起头来，赛季还很长。'])); if (r() < 0.5) post(w, 'g:team', 'p:' + pick(r, squad).id, pick(r, ['中场传过来的球全是烫手山芋……', '后防线又被打穿了几次', '我们的边路一点威胁都没有'])); if (H_) post(w, 'g:team', H_, '明天上午十点开会，所有人必须到。'); }
      else { post(w, 'g:team', 'p:' + star.id, pick(r, ['一分也是分。', '差一点点就赢了……', '平局，不满意但能接受。'])); }
    }
    // 2) 训练迟到（职业精神低的球员）
    const late = squad.filter(p => (p.professionalism || 60) < 48 && !(p.injury > 0));
    if (late.length && r() < 0.45 && H_) { const p = pick(r, late); const n = 1 + (H(p.id + w.week) % 2);
      post(w, 'g:team', H_, `${p.short || p.name}，你已经连续${n === 1 ? '' : '两'}天训练迟到了。`); post(w, 'g:team', 'p:' + p.id, pick(r, ['我昨天睡得太晚了。', '路上堵车……真的。', '闹钟没响，下次一定。', '我在做额外的拉伸，所以晚了。'])); post(w, 'g:team', H_, '这不是理由。今天训练结束后留下来，我们谈谈。'); if (A_) post(w, 'g:coaches', A_, `老板，${p.short || p.name} 迟到的事情我会跟进。要不要按队规罚款？回复“罚款”或“算了”。`); C.pending = { kind: 'late', pid: p.id, wk: w.week }; p.morale = clamp((p.morale || 70) - 2, 0, 100); }
    // 3) 伤病（后勤群）
    const inj = squad.filter(p => p.injury > 0 && once('inj' + p.id + w.year + (p.stats ? p.stats.injN || 0 : 0)));
    for (const p of inj.slice(0, 2)) post(w, 'g:logistics', phys ? 's:' + phys.id : 'board:fan', `${p.name} 受伤，预计缺阵 ${p.injury} 周。已安排影像检查和康复计划。`);
    // 4) 士气低落 / 出场时间
    const sad = squad.filter(p => (p.morale || 70) < 45 && once('sad' + p.id + w.year + Math.floor(w.week / 6)));
    for (const p of sad.slice(0, 1)) post(w, 'd:p:' + p.id, 'p:' + p.id, pick(r, ['老板，能聊聊吗？我觉得最近的出场时间太少了。', '我感觉自己不在主教练的计划里……', '我想知道我在这支球队的未来是什么。']));
    // 5) 合同 / 涨薪
    const under = squad.filter(p => p.contract && p.contract.wage && p.ovr >= 72 && p.contract.wage < NX.Market.demandWage(w, p, c) * 0.7 && once('raise' + p.id + w.year));
    for (const p of under.slice(0, 1)) post(w, 'd:p:' + p.id, 'p:' + p.id, `老板，我这赛季表现不错，现在的周薪（${NX.U.money(p.contract.wage)}）和我的贡献不太匹配。可以谈谈新合同吗？`);
    // 6) 转会（球队群欢迎 / 告别）
    for (const t of (w.history && w.history.transfers || []).filter(x => x.y === w.year && x.wk >= w.week - 1 && (x.to === c.id || x.from === c.id)).slice(-3)) {
      if (!once('tr' + t.name + t.y + t.wk)) continue;
      if (t.to === c.id) { post(w, 'g:team', H_ || 'me', `欢迎 ${t.name} 加入球队！`); const nb = squad.find(p => p.name === t.name); if (nb) post(w, 'g:team', 'p:' + nb.id, '大家好！很高兴来到这里，一起赢冠军！'); post(w, 'g:team', 'p:' + pick(r, squad).id, pick(r, ['欢迎兄弟 🙌', '更衣室的柜子给你留好了', '先说好，新人请客'])); }
      else post(w, 'g:team', 'p:' + pick(r, squad).id, `${t.name} 走了……祝他好运，兄弟。`);
    }
    // 7) 教练组讨论下一场
    const nx = NX.Life.upcoming(w, 2)[0];
    if (nx && H_ && A_ && once('nx' + nx.key)) { const opp = w.clubs[nx.home === c.id ? nx.away : nx.home]; const an = staff(w, 'analyst');
      post(w, 'g:coaches', A_, `下一场对 ${opp.name}，他们最近喜欢${pick(r, ['高位逼抢', '打防守反击', '边路传中', '控球打法'])}。`); post(w, 'g:coaches', H_, pick(r, ['我们按原计划，4 后卫，重点限制他们的边路。', '这周加练定位球防守。', '我想轮换两个位置，让主力休息。'])); if (an && r() < 0.6) post(w, 'g:coaches', 's:' + an.id, '数据显示他们最后 15 分钟体能下降明显，可以考虑晚一点换人。'); }
    // 8) 客场没订行程 → 后勤提醒
    const away = NX.Life.upcomingAway(w).find(f => f.week <= w.week + 1 && !(w.travel || {})[f.key]);
    if (away && once('trip' + away.key)) post(w, 'g:logistics', staff(w, 'director') ? 's:' + staff(w, 'director').id : 'board:fan', `下周客场 @ ${w.clubs[away.home].name}，还没有订机票和酒店。打开 NEXUS AIR 可以一键安排；不订的话我按经济舱 + 普通酒店处理。`);
    // 9) 董事会：财务
    if (w.week % 4 === 0 && once('fin' + w.year + w.week)) { const L = (w.ledger || []).filter(x => x.y === w.year && x.wk > w.week - 4); const net = L.reduce((a, x) => a + x.amt, 0); post(w, 'g:board', 'board:cfo', `过去四周净现金流 ${net >= 0 ? '+' : ''}${NX.U.money(net)}，当前余额 ${NX.U.money(c.money)}。`); post(w, 'g:board', 'board:chair', net < 0 ? '支出有点多了。下次采购之前请先和财务沟通。' : '财务状况健康，继续保持。'); }
    // 10) 青训
    if (yh && w.week % 5 === 2 && once('yt' + w.year + w.week)) { const y = (c.youth || []).map(id => w.players[id]).filter(Boolean).sort((a, b) => b.pot - a.pot)[0]; if (y) post(w, 'g:youth', 's:' + yh.id, `${y.name}（${y.age} 岁，${y.pos}）这几周进步很快，潜力评估在 ${y.potScout ? y.potScout.join('-') : y.pot} 之间。要不要让他跟一线队训练？`); }
    // 11) 员工之间互相讨论工作
    const fit = staff(w, 'fitness'); if (fit && phys && r() < 0.3) { post(w, 'g:logistics', 's:' + fit.id, '这周训练负荷我想再加 10%。'); post(w, 'g:logistics', 's:' + phys.id, '不建议，有三个人肌肉疲劳指标偏高。'); }
  }
  // ---------- 玩家回复 ----------
  function intent(text) { const s = text.toLowerCase(); return { praise: /好样|干得好|漂亮|牛|棒|厉害|表扬|好球|great|well done|nice|👍|💪/.test(s), scold: /失望|批评|太差|不能接受|丢人|不像话|认真点|垃圾|罚/.test(s), fine: /罚款|罚钱|扣工资|fine/.test(s), forgive: /算了|下不为例|原谅|没事|理解/.test(s), promise: /首发|上场|机会|出场|重用|主力/.test(s), raise: /加薪|涨薪|新合同|续约|加工资/.test(s), refuse: /不行|不可能|没门|拒绝|再说|等等/.test(s), joke: /哈哈|笑死|😂|🤣|lol|泡面/.test(s), meet: /谈谈|来办公室|聊聊|见面/.test(s), q: /[?？]$/.test(text.trim()) }; }
  function reply(w, tid, text) {
    const C = chatState(w); const t = C.threads[tid] || (tid.startsWith('d:') ? dm(w, tid.slice(2)) : null); if (!t) return [];
    post(w, tid, 'me', text); t.unread = 0;
    const I = intent(text); const r = R(tid + text + w.week); const out = []; const say = (from, s) => { post(w, tid, from, s); out.push(from); };
    const head = staff(w, 'head'), asst = staff(w, 'assistant');
    if (t.type === 'dm' && t.with.startsWith('p:')) {
      const p = w.players[t.with.slice(2)]; if (!p) return out; const k = 'p:' + p.id; const rel = C.rel[p.id] = clamp((C.rel[p.id] || 50) + (I.praise ? 6 : 0) - (I.scold ? 6 : 0), 0, 100);
      const asked = t.msgs.slice(-6).find(m => m.from === k && /新合同|周薪/.test(m.text)); const sad = t.msgs.slice(-6).find(m => m.from === k && /出场|计划|未来/.test(m.text));
      if (I.raise && asked && !I.refuse) { const nw = Math.round(p.contract.wage * 1.18 / 100) * 100; p.contract.wage = nw; p.morale = clamp((p.morale || 70) + 10, 0, 100); p.loyalty = clamp((p.loyalty || 50) + 5, 0, 99); say(k, `谢谢老板！新的周薪 ${NX.U.money(nw)}，我会用表现回报你。`); return out; }
      if (asked && I.refuse) { p.morale = clamp((p.morale || 70) - 8, 0, 100); say(k, p.ambition > 70 ? '明白了。那我需要考虑一下自己的未来。' : '好吧……我理解俱乐部的难处。'); return out; }
      if (I.promise) { p.morale = clamp((p.morale || 70) + 8, 0, 100); p.promised = { y: w.year, wk: w.week }; say(k, sad ? '真的吗？谢谢老板，我不会让你失望的！' : '收到！我会准备好的。'); return out; }
      if (I.praise) { p.morale = clamp((p.morale || 70) + 4, 0, 100); say(k, pick(r, ['谢谢老板！', '全队的功劳 🙏', '还能做得更好！'])); return out; }
      if (I.fine) { p.morale = clamp((p.morale || 70) - 6, 0, 100); p.professionalism = clamp((p.professionalism || 60) + 2, 1, 99); say(k, p.personality === 'ambitious' || p.personality === 'lone' ? '罚就罚吧，但我觉得不公平。' : '我接受，下次不会了。'); return out; }
      if (I.scold) { p.morale = clamp((p.morale || 70) - (p.personality === 'fragile' ? 7 : 3), 0, 100); say(k, p.personality === 'fragile' ? '……好的，我知道了。' : p.personality === 'bigheart' ? '你说得对，我会证明自己。' : '我会改进。'); return out; }
      if (I.joke) { p.morale = clamp((p.morale || 70) + 2, 0, 100); say(k, pick(r, ['哈哈哈老板你太有趣了', '😂😂', '这个梗我要发到球队群'])); return out; }
      if (I.meet) { say(k, '好的，训练结束后我去你办公室。'); return out; }
      say(k, I.q ? pick(r, ['让我想想……我觉得可以。', '这个得问主教练。', '我也不太确定。']) : pick(r, ['好的老板。', '收到 👍', '明白。'])); return out;
    }
    if (t.type === 'dm' && t.with.startsWith('s:')) { const s = w.staff[t.with.slice(2)]; if (!s) return out; const k = 's:' + s.id; say(k, I.praise ? '谢谢认可，我会继续努力。' : I.scold ? '收到批评，我会马上调整工作方法。' : I.q ? pick(r, ['我整理一份报告发到邮箱。', '这个需要预算，我先做个方案。', '明天给你答复。']) : '好的，马上处理。'); return out; }
    // 群聊
    if (tid === 'g:coaches' && C.pending && C.pending.kind === 'late' && (I.fine || I.forgive)) { const p = w.players[C.pending.pid]; C.pending = null; if (p) { if (I.fine) { p.morale = clamp((p.morale || 70) - 4, 0, 100); p.professionalism = clamp((p.professionalism || 60) + 3, 1, 99); } else p.morale = clamp((p.morale || 70) + 2, 0, 100); } if (asst) say('s:' + asst.id, I.fine ? `明白，按队规罚款一周工资的 5%。我会告诉 ${p ? p.short || p.name : '他'}。` : '好的，这次口头警告。'); return out; }
    if (tid === 'g:team') { const c = uc(w); const ps = c.squad.map(id => w.players[id]).filter(Boolean); const dd = I.praise ? 3 : I.scold ? -3 : I.joke ? 2 : 0; if (dd) for (const p of ps) p.morale = clamp((p.morale || 70) + (p.personality === 'fragile' && dd < 0 ? dd * 2 : dd), 0, 100);
      const a = pick(r, ps), b = pick(r, ps.filter(x => x !== a)); say('p:' + a.id, I.praise ? pick(r, ['谢谢老板！🔥', '一起加油！', '老板请客！']) : I.scold ? pick(r, ['收到。', '我们会改正。', '……']) : I.joke ? pick(r, ['哈哈哈哈', '老板也开始玩梗了', '😂']) : pick(r, ['收到', '👍', '明白老板'])); if (b && r() < 0.6) say('p:' + b.id, I.scold ? '大家都别说话了，训练场上见。' : pick(r, ['+1', '冲！', '下一场拿下'])); if (I.scold && head) say('s:' + head.id, '老板说得对。明天训练强度加倍。'); return out; }
    if (tid === 'g:board') { say('board:chair', I.raise || /预算|钱|资金/.test(text) ? '预算申请请走正式邮件流程，CFO 会评估。' : I.praise ? '董事会对你的工作很满意。' : '收到，下次董事会会议讨论。'); return out; }
    const C2 = t.members.filter(m => m !== 'me'); if (C2.length) say(pick(r, C2), I.q ? '我去确认一下。' : '收到。');
    return out;
  }
  function threads(w) { ensureGroups(w); return Object.values(chatState(w).threads).filter(t => t.type === 'group' || t.msgs.length).sort((a, b) => { const la = a.msgs[a.msgs.length - 1], lb = b.msgs[b.msgs.length - 1]; return ((lb ? lb.y * 1e5 + lb.wk * 1440 + lb.min : 0) - (la ? la.y * 1e5 + la.wk * 1440 + la.min : 0)); }); }
  NX.Chat = { chatState, ensureGroups, weekly, reply, threads, who, dm, post, intent };
})(globalThis.NX = globalThis.NX || {});
