// 互联网与系统类 App：浏览器（地址栏 / 标签页 / 书签 / 历史）、NexusTube、FootReddit、TransferWiki、CareerLink、游戏中心、荣誉殿堂、设置、资源诊断。
// 网站都是游戏内原创网站，内容来自当前存档（比赛记录、新闻、转会、员工、荣誉）。视频为“模拟集锦”，明确标注。
(function (NX) {
  'use strict';
  const { h } = NX.UI; const K = NX.Kit; const U = NX.U; const M = NX.M;
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const SV = { home: ic('<path d="M3 11l9-7 9 7v9H3z"/>'), sub: ic('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>'), lib: ic('<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 6l4 1-3 13-4-1z"/>'), hot: ic('<path d="M12 3c2 4 6 5 6 10a6 6 0 01-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-2-1-4 0-6z"/>'), new: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'), search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'), job: ic('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2"/>') };
  const R = seed => { let x = NX.hashStr(String(seed)) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; };
  const nf = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n);
  const clubName = (w, id) => (w.clubs[id] || {}).name || '?';

  // ---------- 内容生成：视频（来自比赛记录）、帖子（来自新闻/转会/积分榜） ----------
  function videos(w) {
    const out = []; const res = (w.season && w.season.results) || []; const hl = (w.season && w.season.hl) || {};
    for (const r of res.slice(-60).reverse()) { if (r.hs + r.as < 2 && !(r.h === w.userClub || r.a === w.userClub)) continue; const k = `${r.h}${r.a}${r.wk}`; const rr = R(k);
      out.push({ id: 'v' + k, kind: 'match', title: `${clubName(w, r.h)} ${r.hs}-${r.as} ${clubName(w, r.a)} | 全场集锦`, ch: (w.clubs[r.h] || {}).name || 'NEXUS SPORTS', h: r.h, a: r.a, hs: r.hs, as: r.as, wk: r.wk, y: w.year, views: Math.round((20 + rr() * 900) * 1000 * ((w.clubs[r.h] || {}).reputation || 50) / 60), mins: 4 + Math.floor(rr() * 9), sim: true }); if (out.length > 30) break; }
    for (const g of (hl.goals || []).slice(0, 6)) { const p = w.players[g.pid]; if (p) out.push({ id: 'g' + g.pid + g.min, kind: 'goal', title: `${p.name} ${g.dist} 米${g.header ? '头球' : '世界波'}！第 ${g.min} 分钟`, ch: 'NexusTube 精彩进球', pid: g.pid, views: 200000 + (NX.hashStr(g.pid) % 4e6), mins: 1, sim: true, wk: g.wk || w.week, y: w.year }); }
    for (const s of (hl.saves || []).slice(0, 4)) { const p = w.players[s.pid]; if (p) out.push({ id: 's' + s.pid + s.min, kind: 'save', title: `神扑！${p.name} 扑出 xG ${s.xg.toFixed(2)} 的必进球`, ch: 'NexusTube 门将时刻', pid: s.pid, views: 90000 + (NX.hashStr(s.pid) % 1e6), mins: 1, sim: true, wk: w.week, y: w.year }); }
    const viral = Object.values(w.players).filter(p => !p.retired && p.fame > 20).sort((a, b) => b.fame - a.fame).slice(0, 4);
    for (const p of viral) out.push({ id: 'f' + p.id, kind: 'fun', title: `${p.name} 的颠球挑战（原创模拟内容）`, ch: p.name, pid: p.id, views: Math.round(p.fame * 15000), mins: 2, sim: true, wk: w.week, y: w.year });
    return out;
  }
  function thumbSVG(v, w) {
    const c1 = v.h && w.clubs[v.h] ? w.clubs[v.h].colors[0] : '#1f2937', c2 = v.a && w.clubs[v.a] ? w.clubs[v.a].colors[0] : '#e11d48';
    const pitch = `<rect width="320" height="180" fill="#1f7a3b"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${i * 54}" width="27" height="180" fill="#228443"/>`).join('')}<rect x="10" y="10" width="300" height="160" fill="none" stroke="#e8f5ec" stroke-width="2" opacity=".7"/><line x1="160" y1="10" x2="160" y2="170" stroke="#e8f5ec" stroke-width="2" opacity=".7"/><circle cx="160" cy="90" r="26" fill="none" stroke="#e8f5ec" stroke-width="2" opacity=".7"/>`;
    const r = R(v.id); const dots = Array.from({ length: 10 }, (_, i) => `<circle cx="${30 + r() * 260}" cy="${25 + r() * 130}" r="5" fill="${i % 2 ? c1 : c2}" stroke="#fff" stroke-width="1.5"/>`).join('');
    const txt = v.kind === 'match' ? `<rect x="0" y="120" width="320" height="60" fill="rgba(0,0,0,.55)"/><text x="160" y="160" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="34" fill="#fff">${v.hs} - ${v.as}</text>` : `<rect x="0" y="130" width="320" height="50" fill="rgba(0,0,0,.55)"/><text x="160" y="163" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="20" fill="#ffde59">${v.kind === 'goal' ? 'GOAL!' : v.kind === 'save' ? 'SAVE!' : 'CHALLENGE'}</text>`;
    return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">${pitch}${dots}${txt}<rect x="262" y="8" width="50" height="18" rx="4" fill="rgba(0,0,0,.7)"/><text x="287" y="21" text-anchor="middle" font-size="11" fill="#fff" font-family="Arial">${v.mins}:${String(10 + (NX.hashStr(v.id) % 49)).padStart(2, '0')}</text></svg>`;
  }
  function vcomments(v) { const r = R('vc' + v.id); const U2 = ['GOAT404', 'FootballEnjoyer88', 'DefinitelyNotARef', 'LeoMessy', 'Mrobama', 'TacticalTom', 'ultra_1899', 'BrotherHotelOfficial']; const T = v.kind === 'match' ? ['第二个球的配合太漂亮了', '裁判那个判罚我到现在还没想明白', '这场比赛我在现场，气氛炸裂', '中场被打穿了，教练得背锅', '集锦比比赛本身好看'] : ['重复看了二十遍', '这球必须进年度最佳', '物理学家已经在路上了', '门将：我做错了什么', '这个角度怎么踢进去的']; return Array.from({ length: 5 }, (_, i) => ({ u: U2[Math.floor(r() * U2.length)], t: T[Math.floor(r() * T.length)], likes: Math.floor(r() * 3000) })); }

  // ======================= NexusTube =======================
  function tube(ctx, embed) {
    const w = ctx.w; const T = { tab: 'home', q: '' }; const S = w.tube = w.tube || { subs: [], liked: {}, later: [], watched: [] };
    const card = v => h('div', { class: 'yt-card', onclick: () => ctx.push(() => watch(v.id)) }, h('div', { class: 'yt-th', html: thumbSVG(v, w) }), h('div', { class: 'yt-meta' }, h('div', { class: 'yt-chav' }, v.ch.slice(0, 1)), h('div', null, h('div', { class: 'yt-t' }, v.title), h('div', { class: 'yt-s' }, `${v.ch} · ${nf(v.views)} 次观看 · ${K.ago(w, v.y, v.wk)}`))));
    function home() { const L = videos(w).filter(v => !T.q || v.title.includes(T.q)); return h('div', { class: 'yt' }, h('div', { class: 'yt-top' }, h('div', { class: 'yt-logo', html: '<svg viewBox="0 0 28 20"><rect width="28" height="20" rx="5" fill="#e8222b"/><path d="M11 5.5l8 4.5-8 4.5z" fill="#fff"/></svg>' }), h('b', null, 'NexusTube'), h('input', { type: 'search', placeholder: '搜索', value: T.q, oninput: e => { T.q = e.target.value; clearTimeout(ctx.tq); ctx.tq = setTimeout(() => ctx.refresh(), 300); } })), h('div', { class: 'yt-note' }, '所有视频均为根据本存档比赛记录生成的模拟集锦或原创模拟内容。'), L.length ? L.map(card) : K.empty('还没有视频', '比赛开始后会自动生成集锦')); }
    function watch(id) {
      const v = videos(w).find(x => x.id === id); if (!v) return K.empty('视频不存在'); if (!S.watched.includes(id)) S.watched.unshift(id); const liked = !!S.liked[id]; const sub = S.subs.includes(v.ch);
      const player = h('div', { class: 'yt-player', html: thumbSVG(v, w) }); const bar = h('div', { class: 'yt-prog' }, h('i'));
      let t = 0; const iv = setInterval(() => { if (!player.isConnected) return clearInterval(iv); t = (t + 1) % 101; bar.firstChild.style.width = t + '%'; }, 120);
      const res = (w.season.results || []).find(r => `v${r.h}${r.a}${r.wk}` === id); const evs = res && res.ev ? res.ev : [];
      return h('div', { class: 'yt yt-watch' }, h('div', { class: 'yt-wbar' }, h('button', { onclick: () => ctx.pop() }, '‹')), player, bar,
        h('div', { class: 'yt-wbody' }, h('div', { class: 'yt-wt' }, v.title), h('div', { class: 'yt-s' }, `${nf(v.views)} 次观看 · 模拟集锦`), h('div', { class: 'yt-acts' }, h('button', { class: liked ? 'on' : '', onclick: () => { S.liked[id] = !liked; ctx.refresh(); } }, `👍 ${nf(Math.round(v.views / 40) + (liked ? 1 : 0))}`), h('button', { onclick: () => { S.later.includes(id) || S.later.push(id); ctx.toast('已加入稍后观看', 'good'); } }, '稍后观看'), h('button', { onclick: () => ctx.toast('链接已复制（游戏内）', 'good') }, '分享')),
          h('div', { class: 'yt-chan' }, h('div', { class: 'yt-chav big' }, v.ch.slice(0, 1)), h('div', { class: 'grow' }, h('b', null, v.ch), h('div', { class: 'yt-s' }, `${nf(10000 + NX.hashStr(v.ch) % 2e6)} 位订阅者`)), h('button', { class: 'yt-subb' + (sub ? ' on' : ''), onclick: () => { const i = S.subs.indexOf(v.ch); if (i >= 0) S.subs.splice(i, 1); else S.subs.push(v.ch); ctx.refresh(); } }, sub ? '已订阅' : '订阅')),
          evs.length ? h('div', { class: 'yt-ch' }, h('b', null, '比赛时间线'), evs.slice(0, 12).map(e => h('div', null, `${e.min}' ${e.type === 'goal' ? '⚽' : e.type === 'card' ? '🟨' : '•'} ${e.text || ''}`))) : null,
          h('div', { class: 'yt-ch' }, h('b', null, '评论'), vcomments(v).map(c => h('div', { class: 'yt-cm' }, h('div', { class: 'yt-chav sm' }, c.u.slice(0, 1)), h('div', null, h('span', null, '@' + c.u), h('div', null, c.t), h('small', null, `👍 ${c.likes}`))))),
          h('div', { class: 'yt-ch' }, h('b', null, '接下来播放'), videos(w).filter(x => x.id !== id).slice(0, 4).map(card))));
    }
    function subs() { const L = videos(w).filter(v => S.subs.includes(v.ch)); return h('div', { class: 'yt' }, h('div', { class: 'yt-top' }, h('b', null, '订阅')), L.length ? L.map(card) : K.empty('还没有订阅频道')); }
    function lib() { const V = videos(w); const L = S.later.map(id => V.find(v => v.id === id)).filter(Boolean); const H = S.watched.map(id => V.find(v => v.id === id)).filter(Boolean).slice(0, 10); return h('div', { class: 'yt' }, h('div', { class: 'yt-top' }, h('b', null, '媒体库')), h('div', { class: 'yt-sec' }, '稍后观看（播放列表）'), L.length ? L.map(card) : h('div', { class: 'yt-s pad' }, '空'), h('div', { class: 'yt-sec' }, '观看记录'), H.length ? H.map(card) : h('div', { class: 'yt-s pad' }, '空')); }
    const tabs = () => K.tabbar([['home', SV.home, '首页'], ['subs', SV.sub, '订阅'], ['lib', SV.lib, '媒体库']], T.tab, k => { T.tab = k; ctx.render(root); }, 'yt-tabs');
    const root = () => [T.tab === 'home' ? home() : T.tab === 'subs' ? subs() : lib(), embed ? null : tabs()];
    ctx.render(root);
  }

  // ======================= FootReddit =======================
  function threadsOf(w) {
    const out = []; const uc = w.clubs[w.userClub]; const r0 = R('rd' + w.year + w.week);
    for (const L of (w.leagues || []).slice(0, 4)) { const t = NX.Season.table(w, L.id); if (t && t[0]) out.push({ id: 'lg' + L.id + w.week, sub: L.name.replace(/\s/g, ''), title: `${clubName(w, t[0].id)} 领跑 ${L.name}，有人能阻止他们吗？`, by: 'TacticalTom', score: 200 + NX.hashStr(t[0].id) % 900, body: `目前积分榜：${t.slice(0, 4).map((r, i) => `${i + 1}. ${clubName(w, r.id)} ${r.pts} 分`).join('；')}。你们怎么看？`, flair: '讨论' }); }
    for (const n of (w.news || []).slice(0, 14)) out.push({ id: 'n' + n.id, sub: n.type === 'transfer' ? 'transfers' : 'football', title: n.title, by: ['GOAT404', 'FootballEnjoyer88', 'ultra_1899', 'xG_Believer', 'BenchWarmer9'][NX.hashStr(n.id) % 5], score: 30 + NX.hashStr(n.id) % 1500, body: (n.body || '').slice(0, 260), flair: n.type === 'transfer' ? '转会' : '新闻', news: n.id });
    for (const x of ((w.history && w.history.transfers) || []).slice(-6)) { const p = w.players[x.pid]; if (p) out.push({ id: 'tr' + x.pid + x.y, sub: 'transfers', title: `${p.name} 以 ${U.money(x.fee || 0)} 加盟 ${clubName(w, x.to)}，这笔交易值吗？`, by: 'MoneyballMaria', score: 80 + NX.hashStr(x.pid) % 600, body: `${p.age} 岁，${(M.POS_CN || {})[p.pos] || p.pos}，游戏评分 ${p.ovr}。`, flair: '转会' }); }
    if (uc && w.mode !== 'national') out.push({ id: 'uc' + w.week, sub: uc.name.replace(/\s/g, ''), title: `[${uc.name}] 球迷讨论帖：本赛季目标到底是什么？`, by: 'ultra_1899', score: 88 + w.week, body: '主教练（就是你）最近的换人我有点看不懂。', flair: '球迷' });
    for (const p of Object.values(w.players).filter(p => !p.retired && p.fame > 30).slice(0, 2)) out.push({ id: 'meme' + p.id, sub: 'footballmemes', title: `${p.name} 的颠球视频已经被做成了表情包`, by: 'DefinitelyNotARef', score: 999 + NX.hashStr(p.id) % 4000, body: '我宣布这是本赛季最佳表情包。', flair: '梗图' });
    return out;
  }
  function reddit(ctx) {
    const w = ctx.w; const S = w.reddit = w.reddit || { votes: {}, mine: [], replies: {} }; const T = { tab: 'hot', sub: '' };
    const score = t => t.score + (S.votes[t.id] || 0);
    const post = t => h('div', { class: 'rd-post', onclick: () => ctx.push(() => thread(t.id)) }, h('div', { class: 'rd-ph' }, h('span', { class: 'rd-sub', onclick: e => { e.stopPropagation(); T.sub = t.sub; ctx.refresh(); } }, 'r/' + t.sub), h('span', null, ` · u/${t.by}`)), h('div', { class: 'rd-t' }, t.flair ? h('span', { class: 'rd-flair' }, t.flair) : null, t.title), t.body ? h('div', { class: 'rd-b' }, t.body.slice(0, 140)) : null,
      h('div', { class: 'rd-acts' }, h('span', { class: 'rd-vote' }, h('button', { class: S.votes[t.id] > 0 ? 'up' : '', onclick: e => { e.stopPropagation(); S.votes[t.id] = S.votes[t.id] > 0 ? 0 : 1; ctx.refresh(); } }, '▲'), h('b', null, nf(score(t))), h('button', { class: S.votes[t.id] < 0 ? 'dn' : '', onclick: e => { e.stopPropagation(); S.votes[t.id] = S.votes[t.id] < 0 ? 0 : -1; ctx.refresh(); } }, '▼')), h('span', null, `💬 ${8 + NX.hashStr(t.id) % 300 + ((S.replies[t.id] || []).length)}`)));
    const all = () => S.mine.concat(threadsOf(w));
    function list() { let L = all().filter(t => !T.sub || t.sub === T.sub); L = T.tab === 'new' ? L : L.slice().sort((a, b) => score(b) - score(a)); const subs = [...new Set(all().map(t => t.sub))];
      return h('div', { class: 'rd' }, h('div', { class: 'rd-top' }, h('div', { class: 'rd-logo', html: NX.OSIcons.reddit }), h('b', null, T.sub ? 'r/' + T.sub : 'FootReddit'), h('button', { class: 'rd-new', onclick: compose }, '+ 发帖')), h('div', { class: 'rd-subs hscroll' }, [''].concat(subs).map(s => h('button', { class: T.sub === s ? 'on' : '', onclick: () => { T.sub = s; ctx.refresh(); } }, s ? 'r/' + s : '首页'))), L.map(post)); }
    function thread(id) { const t = all().find(x => x.id === id); if (!t) return K.empty('帖子已删除'); const r = R('rp' + id); const NAMES = ['GOAT404', 'xG_Believer', 'BenchWarmer9', 'Mrobama', 'LeoMessy', 'Trump1234', 'FootballEnjoyer88']; const TX = ['同意，但我觉得还要再看几场。', '又是这种标题党。', '这就是足球。', '我早就说过了。', '数据不会说谎。', '你这是在侮辱我的球队。', '已截图，赛季末见。', '楼上说得对，但我不认同。'];
      const replies = Array.from({ length: 5 }, (_, i) => ({ u: NAMES[Math.floor(r() * NAMES.length)], t: TX[Math.floor(r() * TX.length)], s: Math.floor(r() * 400) })).concat(S.replies[id] || []); const ta = h('textarea', { rows: 2, placeholder: '写下你的回复' });
      return h('div', { class: 'rd rd-thread' }, h('div', { class: 'rd-top' }, h('button', { class: 'rd-back', onclick: () => ctx.pop() }, '‹'), h('b', null, 'r/' + t.sub)), h('div', { class: 'rd-post open' }, h('div', { class: 'rd-ph' }, `u/${t.by}`), h('div', { class: 'rd-t big' }, t.title), h('div', { class: 'rd-b' }, t.body), t.news ? h('button', { class: 'rd-link', onclick: () => { ctx.open('news'); setTimeout(() => NX.OS.newsArticle && NX.OS.newsArticle(t.news), 60); } }, '📰 NEXUS NEWS 原文') : null),
        h('div', { class: 'rd-reply' }, ta, h('button', { onclick: () => { const v = ta.value.trim(); if (!v) return; (S.replies[id] = S.replies[id] || []).push({ u: '我', t: v.slice(0, 300), s: 1, me: true }); ctx.refresh(); } }, '回复')), replies.map(c => h('div', { class: 'rd-cm' + (c.me ? ' me' : '') }, h('div', { class: 'rd-ph' }, `u/${c.u} · ▲ ${c.s}`), h('div', null, c.t)))); }
    function compose() { const sub = h('input', { placeholder: '社区（例如 transfers）', value: T.sub || 'football' }); const ti = h('input', { placeholder: '标题' }); const bd = h('textarea', { rows: 4, placeholder: '正文' }); const close = ctx.sheet(h('div', { class: 'rd-comp' }, sub, ti, bd, h('button', { onclick: () => { if (!ti.value.trim()) return; S.mine.unshift({ id: 'me' + Date.now(), sub: sub.value.trim() || 'football', title: ti.value.trim().slice(0, 120), body: bd.value.trim().slice(0, 600), by: '我', score: 1, flair: '原创' }); close(); ctx.refresh(); } }, '发布')), { title: '发帖' }); }
    function me() { return h('div', { class: 'rd' }, h('div', { class: 'rd-top' }, h('b', null, 'u/我的主页')), h('div', { class: 'rd-prof' }, h('div', null, h('b', null, S.mine.length), ' 帖子'), h('div', null, h('b', null, Object.values(S.replies).flat().filter(x => x.me).length), ' 回复'), h('div', null, h('b', null, Object.values(S.votes).filter(v => v > 0).length), ' 赞')), S.mine.length ? S.mine.map(post) : K.empty('还没有发帖')); }
    const tabs = () => K.tabbar([['hot', SV.hot, '热门'], ['new', SV.new, '最新'], ['me', SV.user, '我']], T.tab, k => { T.tab = k; ctx.render(root); }, 'rd-tabs');
    const root = () => [T.tab === 'me' ? me() : list(), tabs()];
    ctx.render(root);
  }

  // ======================= TransferWiki =======================
  function wiki(ctx) {
    const w = ctx.w; const T = { q: '' };
    const ps = () => Object.values(w.players).filter(p => !p.retired);
    function home() {
      const inp = h('input', { type: 'search', placeholder: '搜索球员、球队', value: T.q, oninput: e => { T.q = e.target.value; clearTimeout(ctx.tq); ctx.tq = setTimeout(() => ctx.refresh(), 300); } });
      const q = T.q.trim().toLowerCase(); const P = q ? ps().filter(p => (p.name + ' ' + (p.latin || '')).toLowerCase().includes(q)).slice(0, 20) : []; const C = q ? Object.values(w.clubs).filter(c => c.name.toLowerCase().includes(q)).slice(0, 8) : [];
      const feat = ps().filter(p => p.real).sort((a, b) => NX.hashStr(a.id + w.week) - NX.hashStr(b.id + w.week))[0];
      return h('div', { class: 'wk' }, h('div', { class: 'wk-top' }, h('div', { class: 'wk-logo' }, 'TransferWiki'), h('div', { class: 'wk-tag' }, '自由的足球百科全书（游戏世界）')), h('div', { class: 'wk-search' }, inp),
        q ? h('div', null, C.map(c => h('div', { class: 'wk-res', onclick: () => ctx.push(() => clubPage(c.id)) }, h('b', null, c.name), h('span', null, '俱乐部'))), P.map(p => h('div', { class: 'wk-res', onclick: () => ctx.push(() => playerPage(p.id)) }, h('b', null, p.name), h('span', null, `${p.age} 岁 · ${(M.POS_CN || {})[p.pos] || p.pos}${p.real ? ' · 真实球员' : ''}`)))) :
          h('div', null, feat ? h('div', { class: 'wk-feat', onclick: () => ctx.push(() => playerPage(feat.id)) }, h('div', { class: 'wk-h2' }, '今日特色条目'), h('b', null, feat.name), h('p', null, `${feat.name}（${feat.latin || ''}）是一名${feat.natCn || feat.nat}足球运动员，司职${(M.POS_CN || {})[feat.pos] || feat.pos}${feat.era ? '，本条目为其 ' + feat.era + ' 年代版本' : ''}。`)) : null,
            h('div', { class: 'wk-h2' }, '浏览'), h('div', { class: 'wk-links' }, Object.values(w.leagues || []).slice(0, 8).map(L => h('a', { onclick: () => ctx.push(() => leaguePage(L.id)) }, L.name)))));
    }
    function playerPage(id) {
      const p = w.players[id]; if (!p) return K.empty('条目不存在'); const c = p.club ? w.clubs[p.club] : null; const hist = p.history || []; const car = p.career || {};
      return h('div', { class: 'wk wk-art' }, h('div', { class: 'wk-bar' }, h('button', { onclick: () => ctx.pop() }, '‹'), h('span', null, 'TransferWiki')), h('h1', null, p.name), h('div', { class: 'wk-from' }, '条目 · 球员'),
        h('table', { class: 'wk-info' }, h('tbody', null, h('tr', null, h('td', { colspan: 2, class: 'wk-iph' }, K.avatar(p, 110))), [['全名', p.latin || p.name], ['国籍', p.natCn || p.nat], ['年龄', p.age + ' 岁'], ['身高', p.height ? p.height + ' cm' : '—'], ['位置', (M.POS_CN || {})[p.pos] || p.pos], ['惯用脚', p.foot === 'L' ? '左脚' : '右脚'], ['现效力', c ? c.name : '自由球员'], ['年代版本', p.era || '—'], ['游戏评分', p.ovr + '（本作设计，非官方）']].map(([k, v]) => h('tr', null, h('th', null, k), h('td', null, String(v)))))),
        h('h2', null, '职业生涯'), h('p', null, `生涯 ${car.apps || 0} 场 ${car.goals || 0} 球 ${car.assists || 0} 助攻（游戏内记录）。`), hist.length ? h('table', { class: 'wk-tbl' }, h('thead', null, h('tr', null, h('th', null, '赛季'), h('th', null, '球队'), h('th', null, '出场'), h('th', null, '进球'))), h('tbody', null, hist.slice(-12).map(x => h('tr', null, h('td', null, x.y || x.season || ''), h('td', null, x.club ? clubName(w, x.club) : (x.clubName || '')), h('td', null, x.apps || 0), h('td', null, x.goals || 0))))) : h('p', { class: 'dim' }, '暂无记录。'),
        (p.honors || []).length ? [h('h2', null, '荣誉'), h('ul', null, p.honors.slice(0, 20).map(x => h('li', null, typeof x === 'string' ? x : `${x.y || ''} ${x.name || x.t || ''}`)))] : null,
        p.source ? h('div', { class: 'wk-ref' }, h('b', null, '参考资料'), h('div', null, p.source)) : null);
    }
    function clubPage(id) { const c = w.clubs[id]; if (!c) return K.empty('条目不存在'); const sq = c.squad.map(x => w.players[x]).filter(Boolean).sort((a, b) => b.ovr - a.ovr);
      return h('div', { class: 'wk wk-art' }, h('div', { class: 'wk-bar' }, h('button', { onclick: () => ctx.pop() }, '‹'), h('span', null, 'TransferWiki')), h('h1', null, c.name), h('div', { class: 'wk-from' }, '条目 · 足球俱乐部'),
        h('table', { class: 'wk-info' }, h('tbody', null, h('tr', null, h('td', { colspan: 2, class: 'wk-iph', html: NX.UI.badge(c, 80).outerHTML })), [['城市', c.city || '—'], ['主场', c.stadium || '—'], ['容量', (c.capacity || 0).toLocaleString()], ['联赛', ((w.leagues || []).find(L => L.id === c.league) || {}).name || '—'], ['声望', c.reputation], ['历史版本', c.era || '—']].map(([k, v]) => h('tr', null, h('th', null, k), h('td', null, String(v)))))),
        h('h2', null, '现役阵容'), h('table', { class: 'wk-tbl' }, h('tbody', null, sq.map(p => h('tr', { onclick: () => ctx.push(() => playerPage(p.id)) }, h('td', null, p.pos), h('td', null, h('a', null, p.name)), h('td', null, p.age), h('td', null, p.ovr))))),
        (c.honours || c.honors || []).length ? [h('h2', null, '荣誉'), h('ul', null, (c.honours || c.honors).slice(0, 20).map(x => h('li', null, typeof x === 'string' ? x : `${x.y || ''} ${x.name || x.t || ''}`)))] : null);
    }
    function leaguePage(id) { const L = (w.leagues || []).find(x => x.id === id); const t = NX.Season.table(w, id) || []; return h('div', { class: 'wk wk-art' }, h('div', { class: 'wk-bar' }, h('button', { onclick: () => ctx.pop() }, '‹'), h('span', null, 'TransferWiki')), h('h1', null, L ? L.name : '联赛'), h('h2', null, `${w.year} 赛季积分榜`), h('table', { class: 'wk-tbl' }, h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, '球队'), h('th', null, '场'), h('th', null, '分'))), h('tbody', null, t.map((r, i) => h('tr', { onclick: () => ctx.push(() => clubPage(r.id)) }, h('td', null, i + 1), h('td', null, h('a', null, clubName(w, r.id))), h('td', null, r.p || r.played || 0), h('td', null, r.pts)))))); }
    NX.OS.wikiPlayer = id => ctx.push(() => playerPage(id));
    ctx.render(home);
  }

  // ======================= CareerLink =======================
  function careerlink(ctx) {
    const w = ctx.w; const T = { tab: 'feed' }; const P = NX.Empire ? NX.Empire.initProfile(w) : { name: '我' };
    function feed() {
      const S = (w.staffWork && w.staffWork.history) || []; const posts = S.slice(0, 10).map(x => ({ who: x.who, t: `完成了工作：${x.title}`, d: x.result, y: x.y, wk: x.wk }));
      const heads = Object.values(w.clubs).map(c => ({ c, s: NX.Club.staffOf(w, c, 'head') })).filter(x => x.s).slice(0, 4).map(({ c, s }) => ({ who: s.name, t: `${c.name} 主教练 · 分享了动态`, d: ['很荣幸带领这支球队。', '本周训练重点：转换速度。', '感谢所有工作人员的付出。'][NX.hashStr(s.id) % 3], y: w.year, wk: w.week }));
      return h('div', { class: 'cl' }, h('div', { class: 'cl-top' }, h('div', { class: 'cl-logo' }, 'Career', h('b', null, 'Link')), h('input', { type: 'search', placeholder: '搜索人才、职位、俱乐部' })), h('div', { class: 'cl-me', onclick: () => { T.tab = 'me'; ctx.render(root); } }, h('div', { class: 'cl-mav' }, (P.name || '我').slice(0, 1)), h('div', null, h('b', null, P.name || '我'), h('div', { class: 'dim' }, `主教练 · ${clubName(w, w.userClub)}`))),
        posts.concat(heads).map(x => h('div', { class: 'cl-post' }, h('div', { class: 'cl-ph' }, h('div', { class: 'cl-av' }, x.who.slice(0, 1)), h('div', null, h('b', null, x.who), h('div', { class: 'dim' }, `${x.t} · ${K.ago(w, x.y, x.wk)}`))), h('div', null, x.d), h('div', { class: 'cl-acts' }, h('span', null, '👍 赞'), h('span', null, '💬 评论'), h('span', null, '↗ 转发')))));
    }
    function jobs() {
      const vac = []; for (const c of Object.values(w.clubs)) for (const r of NX.Club.STAFF_ROLES) if (!c.staff || !c.staff[r.id]) vac.push({ c, r });
      const offers = (P.offers || []);
      return h('div', { class: 'cl' }, h('div', { class: 'cl-top' }, h('div', { class: 'cl-h' }, '职位')), offers.length ? [h('div', { class: 'cl-sec' }, '邀请你的职位'), offers.map(o => h('div', { class: 'cl-job hot' }, h('b', null, o.title || `${clubName(w, o.club)} 主教练`), h('div', { class: 'dim' }, o.note || '赛季末收到的正式邀请'), h('button', { onclick: () => { ctx.close(); NX.Universe && NX.Universe.career(w); } }, '在个人生涯中处理')))] : null,
        h('div', { class: 'cl-sec' }, `足球圈招聘（${vac.length}）`), vac.slice(0, 30).map(({ c, r }) => h('div', { class: 'cl-job' }, h('div', { class: 'row' }, h('span', { html: NX.UI.badge(c, 34).outerHTML }), h('div', { class: 'grow' }, h('b', null, r.cn), h('div', null, c.name), h('div', { class: 'dim' }, `${c.city || ''} · 声望 ${c.reputation}`))))));
    }
    function me() { const hist = P.history || []; return h('div', { class: 'cl' }, h('div', { class: 'cl-cover' }), h('div', { class: 'cl-prof' }, h('div', { class: 'cl-mav big' }, (P.name || '我').slice(0, 1)), h('h2', null, P.name || '我'), h('div', null, `主教练 · ${clubName(w, w.userClub)}`), h('div', { class: 'dim' }, `足球声望 ${P.footRep || '—'} · 商业声望 ${P.bizRep || '—'}`)), h('div', { class: 'cl-sec' }, '工作经历'), hist.length ? hist.map(x => h('div', { class: 'cl-job' }, h('b', null, x.title || x.role || '主教练'), h('div', null, x.club ? clubName(w, x.club) : x.org || ''), h('div', { class: 'dim' }, `${x.from || ''} – ${x.to || '至今'}`))) : h('div', { class: 'cl-job' }, h('b', null, '主教练'), h('div', null, clubName(w, w.userClub)), h('div', { class: 'dim' }, `${w.year} – 至今`)), h('div', { class: 'cl-sec' }, '荣誉'), (P.honours || []).length ? P.honours.map(x => h('div', { class: 'cl-job' }, typeof x === 'string' ? x : `${x.y || ''} ${x.name || ''}`)) : h('div', { class: 'cl-job dim' }, '还没有荣誉')); }
    const tabs = () => K.tabbar([['feed', SV.home, '动态'], ['jobs', SV.job, '职位'], ['me', SV.user, '我']], T.tab, k => { T.tab = k; ctx.render(root); }, 'cl-tabs');
    const root = () => [T.tab === 'feed' ? feed() : T.tab === 'jobs' ? jobs() : me(), tabs()];
    ctx.render(root);
  }

  // ======================= 浏览器 =======================
  const SITES = [['tube.nexus', 'NexusTube', 'tube'], ['footreddit.nexus', 'FootReddit', 'reddit'], ['transferwiki.nexus', 'TransferWiki', 'wiki'], ['careerlink.nexus', 'CareerLink', 'careerlink'], ['news.nexus', 'NEXUS NEWS', 'news'], ['footloop.nexus', 'FOOTLOOP', 'footloop'], ['ratemycoach.nexus', 'RateMyCoach', 'rmc'], ['rankings.nexus', 'Global Rankings', 'rank'], ['stocks.nexus', 'Football Stocks', 'stocks'], ['footbay.nexus', 'FootBay', 'bay'], ['games.nexus', 'Nexus Games', 'games']];
  function browser(ctx) {
    const w = ctx.w; const B = w.browser = w.browser || { tabs: [{ url: 'nexus://start' }], cur: 0, marks: ['tube.nexus', 'transferwiki.nexus', 'footreddit.nexus'], hist: [] };
    const tab = () => B.tabs[B.cur] || (B.tabs[0] = { url: 'nexus://start' });
    function nav(url) { url = url.trim().replace(/^https?:\/\//, ''); const site = SITES.find(s => url.startsWith(s[0]) || url.toLowerCase() === s[1].toLowerCase()); tab().url = site ? site[0] : url || 'nexus://start'; B.hist.unshift({ url: tab().url, y: w.year, wk: w.week }); if (B.hist.length > 40) B.hist.length = 40; ctx.refresh(); }
    function page() {
      const u = tab().url; const site = SITES.find(s => u.startsWith(s[0]));
      if (!site) return h('div', { class: 'br-start' }, h('div', { class: 'br-sh' }, '个人收藏'), h('div', { class: 'br-tiles' }, B.marks.map(m => { const s = SITES.find(x => x[0] === m); return s ? h('button', { onclick: () => nav(m) }, h('div', { class: 'br-ti', html: NX.OSIcons[s[2]] || NX.OSIcons.browser }), h('span', null, s[1])) : null; })),
        h('div', { class: 'br-sh' }, '游戏内网站'), SITES.map(s => h('div', { class: 'br-row', onclick: () => nav(s[0]) }, h('div', { class: 'br-ti sm', html: NX.OSIcons[s[2]] || NX.OSIcons.browser }), h('div', null, h('b', null, s[1]), h('div', { class: 'dim' }, 'https://' + s[0])))), h('div', { class: 'br-sh' }, '浏览历史'), B.hist.slice(0, 8).map(x => h('div', { class: 'br-row', onclick: () => nav(x.url) }, h('div', null, h('b', null, x.url), h('div', { class: 'dim' }, `${x.y} 第 ${x.wk} 周`)))));
      if (['tube', 'reddit', 'wiki', 'careerlink', 'news', 'footloop', 'games'].includes(site[2])) return h('div', { class: 'br-open' }, h('div', { class: 'br-ti big', html: NX.OSIcons[site[2]] }), h('h2', null, site[1]), h('p', null, '这个网站有独立的 App 版本，体验更完整。'), h('button', { onclick: () => ctx.open(site[2]) }, `打开 ${site[1]}`));
      return h('div', { class: 'br-site' }, sitePage(w, site[2]));
    }
    const addr = h('input', { class: 'br-addr', value: tab().url === 'nexus://start' ? '' : 'https://' + tab().url, placeholder: '搜索或输入网址', onkeydown: e => { if (e.key === 'Enter') nav(e.target.value); } });
    const draw = () => [h('div', { class: 'br' }, h('div', { class: 'br-page' }, page())), h('div', { class: 'os-fixed-b br-bar' }, h('div', { class: 'br-addrw' }, h('i', { html: SV.search }), addr, B.marks.includes(tab().url) ? h('button', { onclick: () => { B.marks.splice(B.marks.indexOf(tab().url), 1); ctx.refresh(); } }, '★') : h('button', { onclick: () => { if (tab().url !== 'nexus://start') B.marks.push(tab().url); ctx.refresh(); } }, '☆')),
      h('div', { class: 'br-tools' }, h('button', { onclick: () => { tab().url = 'nexus://start'; ctx.refresh(); } }, '⌂'), h('button', { onclick: () => { const L = B.hist.filter(x => x.url !== tab().url); if (L[0]) nav(L[0].url); } }, '‹'), h('button', { onclick: () => { B.tabs.push({ url: 'nexus://start' }); B.cur = B.tabs.length - 1; ctx.refresh(); } }, '+'), h('button', { class: 'br-tabs', onclick: tabsSheet }, String(B.tabs.length))))];
    function tabsSheet() { const close = ctx.sheet(h('div', { class: 'br-tablist' }, B.tabs.map((t, i) => h('div', { class: 'br-tab' + (i === B.cur ? ' on' : '') }, h('span', { onclick: () => { B.cur = i; close(); ctx.refresh(); } }, t.url), h('button', { onclick: () => { B.tabs.splice(i, 1); if (!B.tabs.length) B.tabs.push({ url: 'nexus://start' }); B.cur = Math.min(B.cur, B.tabs.length - 1); close(); ctx.refresh(); } }, '×')))), { title: `标签页（${B.tabs.length}）` }); }
    ctx.render(draw);
  }
  function sitePage(w, k) {
    if (k === 'rmc') { const heads = Object.values(w.clubs).map(c => ({ c, s: NX.Club.staffOf(w, c, 'head') })).filter(x => x.s).sort((a, b) => b.s.rating - a.s.rating).slice(0, 20); return h('div', { class: 'site-rmc' }, h('h1', null, 'RateMyCoach'), h('p', null, '匿名球员与员工对主教练的评价（游戏内虚构）'), heads.map(({ c, s }) => h('div', { class: 'site-card' }, h('b', null, s.name), h('div', null, c.name), h('div', { class: 'site-st' }, '★'.repeat(Math.max(1, Math.round(s.rating / 20))) + '☆'.repeat(5 - Math.max(1, Math.round(s.rating / 20)))), h('i', null, `“${['战术很清楚', '更衣室氛围很好', '换人太保守', '训练强度太大了', '喜欢年轻人', '赛后发言很长'][NX.hashStr(s.name) % 6]}”`)))); }
    if (k === 'rank') { const ps = Object.values(w.players).filter(p => !p.retired && !p.youth).sort((a, b) => b.ovr - a.ovr).slice(0, 40); return h('div', { class: 'site-rank' }, h('h1', null, 'Global Rankings'), h('p', null, '游戏评分排行榜（本作设计的评分，非官方）'), h('table', null, h('tbody', null, ps.map((p, i) => h('tr', null, h('td', null, i + 1), h('td', null, K.flag(p.nat, 10)), h('td', null, p.name), h('td', null, clubName(w, p.club)), h('td', null, h('b', null, p.ovr))))))); }
    if (k === 'stocks') { const E = NX.Empire; E.initProfile(w); E.initGroup(w); const list = Object.values(w.clubs).sort((a, b) => b.reputation - a.reputation).slice(0, 20); return h('div', { class: 'site-stk' }, h('h1', null, 'Football Stocks'), h('p', null, '仅使用游戏内资产 · 每 1% 股份价格'), list.map(c => { const px = Math.round(E.valuation(w, c) / 100); const up = NX.hashStr(c.id + w.week) % 2; return h('div', { class: 'site-tk' }, h('b', null, c.name), h('span', null, U.money(px)), h('em', { class: up ? 'up' : 'dn' }, (up ? '▲ ' : '▼ ') + (1 + NX.hashStr(c.id + w.week) % 40) / 10 + '%')); })); }
    if (k === 'bay') { const g = w.gear; return h('div', { class: 'site-bay' }, h('h1', null, 'FootBay'), h('p', null, '二手球鞋与收藏品（与 FOOTLOOP 二手区同步）'), (g && g.used ? g.used.slice(0, 16) : []).map(u => { const P = NX.Gear.prod(w, u.sku); return P ? h('div', { class: 'site-card' }, h('b', null, P.model), h('div', null, `耐久 ${u.dur}% · 卖家 ${u.seller}`), h('div', { class: 'site-st' }, U.money(u.price))) : null; })); }
    return h('div', null, '页面不存在');
  }

  // ======================= 游戏中心 =======================
  function gameCover(g, i) { const hue = (i * 47) % 360; const r = R(g[0]); return `<svg viewBox="0 0 160 100"><defs><linearGradient id="gc${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},75%,55%)"/><stop offset="1" stop-color="hsl(${(hue + 50) % 360},70%,30%)"/></linearGradient></defs><rect width="160" height="100" fill="url(#gc${i})"/>${Array.from({ length: 6 }, () => `<circle cx="${r() * 160}" cy="${r() * 100}" r="${6 + r() * 22}" fill="#fff" opacity="${0.06 + r() * 0.1}"/>`).join('')}<circle cx="128" cy="70" r="16" fill="#fff"/><path d="M128 56l6 6-2 8h-8l-2-8z" fill="#111"/><text x="12" y="34" font-family="Arial Black,Arial" font-weight="900" font-size="17" fill="#fff">${g[1].slice(0, 6)}</text></svg>`; }
  function games(ctx) {
    const w = ctx.w; const G = NX.Games; const S = w.gameStats = w.gameStats || {};
    const LB = g => { const r = R('lb' + g[0] + w.year); return ['GOAT404', 'FootballEnjoyer88', 'LeoMessy', 'Mrobama', 'BenchWarmer9'].map((u, i) => ({ u, s: Math.round((5 - i) * (80 + r() * 60)) })); };
    function home() { return h('div', { class: 'gm' }, h('div', { class: 'gm-top' }, h('b', null, 'Nexus Games'), h('span', null, '纯娱乐 · 不是每日任务')), h('div', { class: 'gm-grid' }, G.GAMES.map((g, i) => h('div', { class: 'gm-card', onclick: () => ctx.push(() => detail(i)) }, h('div', { class: 'gm-cov', html: gameCover(g, i) }), h('b', null, g[1]), h('span', null, `${(S[g[0]] || 0)} 次游玩`))))); }
    function detail(i) { const g = G.GAMES[i]; return h('div', { class: 'gm gm-det' }, h('div', { class: 'gm-hero', html: gameCover(g, i) }), h('button', { class: 'gm-back', onclick: () => ctx.pop() }, '‹'), h('div', { class: 'gm-body' }, h('h2', null, g[1]), h('p', null, g[2]), h('div', { class: 'gm-sec' }, '动态教学'), G.tutorial(g[3]), h('button', { class: 'gm-play', onclick: () => ctx.push(() => play(i)) }, '开始游戏'), h('div', { class: 'gm-sec' }, '排行榜'), LB(g).concat([{ u: '你', s: (S[g[0] + '_best'] || 0), me: true }]).sort((a, b) => b.s - a.s).map((x, k) => h('div', { class: 'gm-lb' + (x.me ? ' me' : '') }, h('b', null, k + 1), h('span', null, x.u), h('em', null, x.me ? `已玩 ${S[g[0]] || 0} 次` : x.s))))); }
    function play(i) { const g = G.GAMES[i]; S[g[0]] = (S[g[0]] || 0) + 1; S[g[0] + '_best'] = Math.max(S[g[0] + '_best'] || 0, S[g[0]] * 10); const area = h('div', { class: 'col gm-area' }); setTimeout(() => { try { G.IMPL[g[0]](w, area); } catch (e) { area.append(K.empty('游戏加载失败', String(e.message || e))); } }, 0); return h('div', { class: 'gm gm-playing' }, h('div', { class: 'gm-pbar' }, h('button', { onclick: () => ctx.pop() }, '‹ 返回'), h('b', null, g[1])), area); }
    ctx.render(home);
  }

  // ======================= 荣誉殿堂 =======================
  function trophySVG(kind, i) { const gold = kind === 'gold' ? ['#ffe08a', '#c99a1a'] : kind === 'silver' ? ['#f1f5f9', '#94a3b8'] : ['#f7c58f', '#a0582b']; return `<svg viewBox="0 0 80 100"><defs><linearGradient id="tr${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${gold[0]}"/><stop offset="1" stop-color="${gold[1]}"/></linearGradient></defs><path d="M22 10h36v20c0 14-8 24-18 24S22 44 22 30z" fill="url(#tr${i})"/><path d="M22 16H12c0 12 6 18 12 18M58 16h10c0 12-6 18-12 18" stroke="url(#tr${i})" stroke-width="4" fill="none"/><rect x="36" y="54" width="8" height="16" fill="url(#tr${i})"/><rect x="24" y="70" width="32" height="8" rx="2" fill="url(#tr${i})"/><rect x="18" y="78" width="44" height="12" rx="2" fill="#3b2a12"/></svg>`; }
  function hall(ctx) { ctx.render(() => hallPage(ctx)); }
  function hallPage(ctx) {
    const w = ctx.w; const c = w.clubs[w.userClub]; const P = NX.Empire ? NX.Empire.initProfile(w) : {};
    const clubHon = (c && (c.honours || c.honors)) || []; const myAw = Object.entries(w.awards || {}).flatMap(([y, L]) => (L || []).map(a => Object.assign({ y }, a)));
    const museum = (w.gear && w.gear.museum || []).map(id => w.gear.inv[id]).filter(Boolean);
    return h('div', { class: 'hf' }, h('div', { class: 'hf-top' }, h('div', { class: 'hf-t' }, 'HALL OF FAME'), h('div', { class: 'hf-s' }, `${c ? c.name : ''} 荣誉殿堂`)),
      h('div', { class: 'hf-sec' }, '奖杯陈列'), clubHon.length ? h('div', { class: 'hf-shelf' }, clubHon.slice(0, 24).map((x, i) => h('div', { class: 'hf-tro' }, h('div', { html: trophySVG(/冠军|Winners|Champions|1st/.test(JSON.stringify(x)) ? 'gold' : 'silver', i) }), h('span', null, typeof x === 'string' ? x : `${x.y || ''} ${x.name || x.t || ''}`)))) : h('div', { class: 'hf-empty' }, '展柜还空着。赢下第一座奖杯吧。'),
      h('div', { class: 'hf-sec' }, '个人荣誉'), (P.honours || []).length ? h('div', { class: 'hf-shelf' }, P.honours.map((x, i) => h('div', { class: 'hf-tro' }, h('div', { html: trophySVG('gold', 100 + i) }), h('span', null, typeof x === 'string' ? x : `${x.y || ''} ${x.name || ''}`)))) : h('div', { class: 'hf-empty' }, '暂无'),
      h('div', { class: 'hf-sec' }, '年度颁奖典礼'), myAw.length ? myAw.slice(-24).reverse().map(a => h('div', { class: 'hf-aw' }, h('b', null, `${a.y} · ${a.name}`), h('span', null, a.winner ? a.winner.label : ''), a.real === false ? h('em', null, '原创奖项') : null)) : h('div', { class: 'hf-empty' }, '第一个赛季结束后会举办颁奖典礼'),
      h('div', { class: 'hf-sec' }, '纪念球鞋'), museum.length ? h('div', { class: 'hf-shelf' }, museum.map(it => { const Pd = NX.Gear.prod(w, it.sku); return h('div', { class: 'hf-tro' }, h('div', { class: 'hf-boot', html: NX.Footloop.pic(Pd, 0, 'side', 120) }), h('span', null, Pd.model)); })) : h('div', { class: 'hf-empty' }, '在 FOOTLOOP 装备仓库里可以把球鞋放进博物馆'),
      h('div', { class: 'hf-note' }, '奖杯为原创三维风格模型，不复制任何真实赛事奖杯的外观。'));
  }

  // ======================= 设置 / 资源诊断 =======================
  function settings(ctx) {
    const w = ctx.w; const o = NX.OS.osState(w); const walls = Object.keys((NX.Pics && NX.Pics.IDX) || {}).filter(k => k.startsWith('wall_'));
    return ctx.render(() => h('div', { class: 'set' }, h('div', { class: 'set-h' }, '设置'),
      h('div', { class: 'set-g' }, h('div', { class: 'set-r' }, h('span', null, '外观'), h('div', { class: 'k-seg' }, [['dark', '深色'], ['light', '浅色']].map(([k, l]) => h('button', { class: o.theme === k ? 'on' : '', onclick: () => { o.theme = k; NX.OS.applyTheme && NX.OS.applyTheme(); ctx.refresh(); } }, l))))),
      h('div', { class: 'set-g' }, h('div', { class: 'set-r col' }, h('span', null, '壁纸'), h('div', { class: 'set-walls' }, (walls.length ? walls : ['wall_city']).map(k => h('button', { class: o.wall === k ? 'on' : '', onclick: () => { o.wall = k; ctx.refresh(); } }, K.img(NX.Pics ? NX.Pics.pick(k, 0) : null, k.replace('wall_', ''), 'set-wimg')))))),
      h('div', { class: 'set-g' }, h('div', { class: 'set-r' }, h('span', null, '游戏版本'), h('b', null, NX.VERSION)), h('div', { class: 'set-r' }, h('span', null, '存档格式'), h('b', null, 'v' + NX.SAVE_VERSION)), h('div', { class: 'set-r', onclick: () => ctx.open('assets') }, h('span', null, '图片资源与授权'), h('b', null, '›')))));
  }
  function assets(ctx) {
    const P = NX.Pics || { count: 0, IDX: {} }; const miss = [...((NX.Assets && NX.Assets.missing) || [])];
    return ctx.render(() => h('div', { class: 'set' }, h('div', { class: 'set-h' }, '资源诊断'), h('div', { class: 'set-g' }, h('div', { class: 'set-r' }, h('span', null, '本地图片'), h('b', null, P.count)), h('div', { class: 'set-r' }, h('span', null, '图片类别'), h('b', null, Object.keys(P.IDX).length)), h('div', { class: 'set-r' }, h('span', null, '球员照片'), h('b', null, P.people ? P.people.size : 0)), h('div', { class: 'set-r' }, h('span', null, '国旗'), h('b', null, P.flags ? P.flags.size : 0)), h('div', { class: 'set-r' }, h('span', null, '球鞋实物照片'), h('b', null, P.boots ? P.boots.size : 0)), h('div', { class: 'set-r' }, h('span', null, '本次运行加载失败'), h('b', { style: { color: miss.length ? '#ff3b30' : '' } }, miss.length))),
      miss.length ? h('div', { class: 'set-g' }, miss.slice(0, 30).map(m => h('div', { class: 'set-r' }, h('span', null, m)))) : null,
      h('div', { class: 'set-note' }, '所有真实照片均来自 Wikimedia Commons 的自由许可文件（CC BY / CC BY-SA / CC0 / 公有领域），随游戏一起发布在 assets/img 目录，作者与许可证记录在 assets/img/credits.json。原创人物、品牌和商品使用程序化渲染，不冒充真实照片。'),
      h('div', { class: 'set-g' }, Object.entries(P.IDX).map(([k, L]) => h('div', { class: 'set-r' }, h('span', null, k), h('b', null, L.length))))));
  }

  const ext = f => w => f(w);
  NX.OS.register('browser', { name: '浏览器', icon: NX.OSIcons.browser, open: browser });
  NX.OS.register('tube', { name: 'NexusTube', icon: NX.OSIcons.tube, open: c => tube(c) });
  NX.OS.register('reddit', { name: 'FootReddit', icon: NX.OSIcons.reddit, open: reddit });
  NX.OS.register('wiki', { name: 'TransferWiki', icon: NX.OSIcons.wiki, open: wiki });
  NX.OS.register('careerlink', { name: 'CareerLink', icon: NX.OSIcons.careerlink, open: careerlink });
  NX.OS.register('games', { name: '游戏中心', icon: NX.OSIcons.games, open: games, darkStatus: true });
  NX.OS.register('awards', { name: '荣誉殿堂', icon: NX.OSIcons.awards, open: hall, darkStatus: true });
  NX.OS.register('settings', { name: '设置', icon: NX.OSIcons.settings, open: settings });
  NX.OS.register('assets', { name: '资源诊断', icon: NX.OSIcons.assets, open: assets });
  // 以下三项沿用已有的完整界面（较大的桌面窗口），不是手机原生 App
  NX.OS.register('auction', { name: '特殊拍卖', icon: NX.OSIcons.auction, external: ext(w => NX.Universe.auction(w)) });
  NX.OS.register('relations', { name: '关系网', icon: NX.OSIcons.relations, external: ext(w => NX.Universe.relations(w)) });
  NX.OS.register('career', { name: '个人生涯', icon: NX.OSIcons.career, external: ext(w => NX.Universe.career(w)) });
})(globalThis.NX = globalThis.NX || {});
