// NEXUS NEWS 正文与 NEXUS SOCIAL 动态：全部来自存档中真实发生的事件（转会、赛果、伤病、人事、财政、奇葩事件……）。
// 正文由模板 + 真实数据扩写；配图使用资源库中的示意照片（新闻图注会标明“示意图”），不使用真实人物照片冒充虚构事件证据。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const H = s => NX.hashStr(String(s));
  const R = seed => { let x = H(seed) || 5; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; };
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
  const AUTHORS = { 'NEXUS NEWS': ['林子豪', 'Emma Clarke', '周以宁'], '数据前线': ['Opta 小王', '数据侠'], '看台快报': ['老球迷阿强', 'Ultra 记者团'], '战术板周刊': ['Marco Bianchi', '战术板主编'], '霓虹体育': ['夜班记者', '霓虹体育特约'] };
  const IMG = { transfer: 'news_press', rumor: 'news_press', contract: 'news_press', match: 'news_fans', title: 'news_trophy', record: 'news_trophy', youth: 'news_training', injury: 'news_training', staff: 'news_press', finance: 'news_press', club: 'news_fans', player: 'news_training', league: 'news_fans', world: 'wall_stadium', discipline: 'news_press', event: 'news_fans', retire: 'news_trophy' };
  // ---------- 文章 ----------
  function article(w, n) {
    const r = R('art' + n.id); const au = pick(r, AUTHORS[n.outlet] || AUTHORS['NEXUS NEWS']);
    const club = n.club ? w.clubs[n.club] : null; const p = n.player ? w.players[n.player] : null;
    const paras = [n.body];
    const T = n.type;
    if (p) paras.push(`${p.name} 今年 ${p.age} 岁，司职${NX.M.POS_CN[p.pos] || p.pos}，在 NEXUS 的球员评分为 ${p.ovr}（游戏评分）。${p.career && p.career.apps ? `职业生涯至今出场 ${p.career.apps} 次，打进 ${p.career.goals} 球。` : ''}`);
    if (T === 'transfer' || T === 'rumor') paras.push(pick(r, ['据接近交易的人士透露，双方在最后一刻才就附加条款达成一致。', '这笔交易在球迷中引发了激烈讨论，社交媒体上的话题阅读量迅速破百万。', '转会市场分析人士认为，这一价格在当前市场环境下“合理但不便宜”。']));
    if (T === 'match' || T === 'league' || T === 'title') { const tb = club ? NX.Season.table && NX.Season.table(w, club.league) : null; paras.push(club ? `${club.name} 目前在联赛中的表现备受关注。` : '本轮比赛结束后，积分榜形势发生了变化。'); paras.push(pick(r, ['主教练在赛后发布会上表示：“我们还有很多需要改进的地方。”', '更衣室里传来了球员们的歌声。', '数据显示，本场比赛的控球率与射门数呈现明显差距。'])); }
    if (T === 'injury') paras.push('队医表示，球员将接受进一步检查，具体缺阵时间将视康复情况而定。');
    if (T === 'finance') paras.push('财务专家提醒，持续的高额支出可能会对俱乐部的长期运营造成压力。');
    if (T === 'staff') paras.push('业内人士认为，这一人事变动将对球队的战术体系产生直接影响。');
    const q = (w.mediaQuotes || []).find(x => x.y === n.y && Math.abs(x.wk - n.wk) <= 1); if (q && club && club.id === w.userClub) paras.push(`俱乐部方面在给本报的邮件回复中写道：“${q.text}”`);
    paras.push(pick(r, ['本报将持续关注事件进展。', '更多后续报道，请关注 NEXUS NEWS。', '（本文所有人物言论与事件均发生在本游戏存档中。）']));
    const related = (w.news || []).filter(x => x.id !== n.id && (x.club && x.club === n.club || x.type === n.type)).slice(0, 4);
    return { title: n.title, sub: subtitle(n, r), author: au, outlet: n.outlet || 'NEXUS NEWS', paras, img: NX.Pics ? NX.Pics.pick(IMG[T] || 'news_fans', H(n.id)) : null, imgCap: '示意图（资料照片，与报道人物无关）', related, comments: comments(w, n, r) };
  }
  function subtitle(n, r) { return { transfer: '转会市场再起波澜', rumor: '消息人士：谈判仍在继续', match: '赛后全面解读', title: '冠军之夜全记录', injury: '伤情最新进展', finance: '账本背后的故事', staff: '人事地震', youth: '新星诞生', record: '历史时刻', discipline: '调查进行中' }[n.type] || pick(r, ['深度报道', '本周焦点', '独家']); }
  const HANDLES = ['LeoMessy', 'Trump1234', 'Mrobama', 'GOAT404', 'DefinitelyNotARef', 'BrotherHotelOfficial', 'FootballEnjoyer88', 'TikiTakaMum', 'xG_Prophet', 'BenchWarmer99', '看台老张', '战术板狂人', '假球迷鉴定师'];
  function comments(w, n, r) {
    const pos = ['这才是足球！', '这个价格我觉得值。', '终于等到了！', '数据不会说谎。'], neg = ['离谱。', '董事会又在瞎搞。', '我赌五毛下赛季就后悔。', '这个转会费可以买 300 万盒泡面。'], meme = ['他来了他来了，他带着球走来了', '我不懂足球，但我大受震撼', '建议直接颁金球奖', '我奶奶都能踢进那个球', 'xG 2.7，进球 0，这就是足球'];
    const out = []; const n0 = 3 + Math.floor(r() * 4);
    for (let i = 0; i < n0; i++) { const u = pick(r, HANDLES); out.push({ user: u, text: pick(r, r() < 0.4 ? meme : r() < 0.5 ? pos : neg), likes: Math.floor(r() * 900), official: u === 'BrotherHotelOfficial' }); }
    return out.concat(((w.newsComments || {})[n.id] || []));
  }
  function comment(w, id, text) { w.newsComments = w.newsComments || {}; (w.newsComments[id] = w.newsComments[id] || []).push({ user: (w.profile && w.profile.name) || '我', text, likes: 0, mine: true }); }
  // ---------- 社交媒体 ----------
  function socialState(w) { const S = w.feed = w.feed || {}; /* NEXUS SOCIAL 动态；w.social 是 0.5.11 的人物关系与更衣室系统 */ S.posts = S.posts || []; S.seq = S.seq || 0; S.follow = S.follow || {}; S.likes = S.likes || {}; S.reposts = S.reposts || {}; S.saved = S.saved || {}; S.done = S.done || {}; return S; }
  function account(w, k) {
    if (k.startsWith('p:')) { const p = w.players[k.slice(2)]; if (!p) return null; return { id: k, name: p.name, handle: (p.latin || p.name).replace(/[^A-Za-z0-9]/g, '').slice(0, 14) || 'player' + H(p.id) % 999, verified: p.ovr >= 80, kind: '球员', p, followers: Math.round(Math.pow(Math.max(40, p.ovr) - 30, 3) * 40 + (p.fame || 0) * 500) }; }
    if (k.startsWith('c:')) { const c = w.clubs[k.slice(2)]; if (!c) return null; return { id: k, name: c.name, handle: (c.short || c.name).replace(/[^A-Za-z0-9]/g, '') || 'club', verified: true, kind: '俱乐部', club: c, followers: Math.round(c.reputation * c.reputation * 900) }; }
    if (k.startsWith('u:')) { const u = k.slice(2); return { id: k, name: u, handle: u, verified: u === 'BrotherHotelOfficial', kind: u === 'BrotherHotelOfficial' ? '商家' : u === 'DefinitelyNotARef' ? '“绝对不是裁判”' : '球迷', followers: 100 + H(u) % 90000 }; }
    if (k === 'media') return { id: k, name: 'NEXUS NEWS', handle: 'NexusNews', verified: true, kind: '媒体', followers: 8800000 };
    if (k === 'me') return { id: k, name: (w.profile && w.profile.name) || '我', handle: 'me', verified: true, kind: '主教练', followers: 12000 + ((w.profile && w.profile.footRep) || 0) * 3000 };
    return null;
  }
  function post(w, from, text, opts = {}) { const S = socialState(w); S.posts.unshift(Object.assign({ id: 's' + (++S.seq), from, text, y: w.year, wk: w.week, likes: opts.likes || 0, reposts: opts.reposts || 0, replies: [], tags: (text.match(/#[^\s#，。！？]+/g) || []) }, opts)); if (S.posts.length > 400) S.posts.length = 400; return S.posts[0]; }
  function weeklySocial(w) {
    const S = socialState(w); const c = w.clubs[w.userClub]; if (!c) return; const r = R('soc' + w.year + w.week); const once = k => S.done[k] ? false : (S.done[k] = 1, true);
    const squad = c.squad.map(id => w.players[id]).filter(Boolean);
    const res = (w.season.results || []).filter(x => x.wk === w.week - 1 && (x.h === c.id || x.a === c.id)).slice(-1)[0];
    const tag = '#' + (c.short || c.name).replace(/\s/g, '');
    if (res && once('r' + res.key)) { const mine = res.h === c.id ? res.hs : res.as, opp = res.h === c.id ? res.as : res.hs; const oppC = w.clubs[res.h === c.id ? res.a : res.h];
      post(w, 'c:' + c.id, `${mine > opp ? '全场结束！胜利！' : mine < opp ? '全场结束。我们会回来的。' : '全场结束，握手言和。'} ${c.short || c.name} ${mine}-${opp} ${oppC ? oppC.short || oppC.name : ''} ${tag}`, { likes: 800 + Math.floor(r() * 9000), reposts: 50 + Math.floor(r() * 900), img: NX.Pics ? NX.Pics.pick('news_fans', H(res.key)) : null });
      const p = pick(r, squad.filter(x => x.pos !== 'GK')); if (p) post(w, 'p:' + p.id, mine > opp ? pick(r, ['三分！感谢球迷的支持 ❤️', '这就是我们的主场！', '下一场继续 💪']) : mine < opp ? pick(r, ['不是我们想要的结果，抱歉。', '低头一天，明天继续训练。']) : '至少没输。', { likes: 300 + Math.floor(r() * 5000) });
      post(w, 'u:' + pick(r, ['DefinitelyNotARef', 'xG_Prophet', 'GOAT404', 'Trump1234', 'LeoMessy']), mine > opp ? pick(r, ['xG 0.8 赢了 xG 2.4，足球就是这么不讲道理', '这场的裁判我觉得没问题（我绝对不是裁判）', '赢得太丑了，但我喜欢']) : pick(r, ['主教练下课！（第 37 次喊）', '这防线是用奶酪做的吗', '非常糟糕的比赛，可能是史上最糟糕的比赛。']), { likes: Math.floor(r() * 4000), reposts: Math.floor(r() * 400) });
    }
    for (const n of (w.news || []).filter(x => x.y === w.year && x.wk === w.week).slice(0, 3)) if (once('n' + n.id)) { const s = post(w, 'media', `${n.title} ${n.type === 'transfer' ? '#转会' : n.type === 'match' ? '#赛果' : '#NEXUS'}`, { likes: Math.floor(r() * 12000), reposts: Math.floor(r() * 2000), news: n.id }); s.replies.push({ from: 'u:' + pick(r, HANDLES), text: pick(r, ['真的假的？', '求后续', '我早就说过了', '这新闻标题谁起的哈哈哈']) }); }
    // 训练与日常
    if (r() < 0.6) { const p = pick(r, squad); if (p) post(w, 'p:' + p.id, pick(r, ['训练日 ☀️ #grind', '今天的冰浴太冷了 🥶', '新球鞋到了，周末试试 👟 #FOOTLOOP', '客场飞行中 ✈️', '谁偷了我的护腿板？', '和兄弟们吃饭 🍝']), { likes: Math.floor(r() * 6000) }); }
    // 网红低评分球员（与 World2 网络知名度联动）
    const viral = squad.find(p => (p.fame || 0) > 5 && p.ovr < 60); if (viral && once('v' + viral.id + w.year)) post(w, 'p:' + viral.id, '谢谢大家的关注！评分不重要，快乐最重要 😎 #网红替补', { likes: 50000 + Math.floor(r() * 90000), reposts: 9000 });
    if (r() < 0.3) post(w, 'u:BrotherHotelOfficial', pick(r, ['兄弟旅馆本周特价：入住即送泡面一包！#兄弟旅馆', '有球队投诉我们的老鼠跑得太快。我们认为这是健身房设施。', '本店已通过“兄弟便利店五星认证”（本人颁发）。']), { likes: Math.floor(r() * 3000), reposts: Math.floor(r() * 600) });
  }
  function trending(w) { const S = socialState(w); const cnt = {}; for (const p of S.posts.slice(0, 120)) for (const t of p.tags) cnt[t] = (cnt[t] || 0) + 1 + p.likes / 5000; return Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8); }
  NX.Media = { article, comment, socialState, account, post, weeklySocial, trending, HANDLES };
})(globalThis.NX = globalThis.NX || {});
