// NEXUS CHAT：即时通讯（绿色气泡风格）。群聊、私聊、正在输入、已读、表情、图片、搜索。
(function (NX) {
  'use strict';
  const { h } = NX.UI; const K = NX.Kit; const CH = () => NX.Chat;
  const EMO = ['👍', '💪', '🔥', '😂', '🙏', '⚽', '🏆', '😤', '😴', '🍜', '👏', '❤️'];
  const online = (w, k) => NX.hashStr(k + w.week + new Date().getHours()) % 3 !== 0;
  function avatarOf(w, k, size) { const W = CH().who(w, k); if (W.p) return K.avatar(W.p, size); if (W.s) return K.avatar({ id: W.s.id, name: W.s.name, age: W.s.age || 45, nat: W.s.nat }, size); return h('div', { class: 'ch-av0', style: { width: size + 'px', height: size + 'px' } }, W.me ? '我' : (W.name || '?').slice(0, 1)); }
  function groupAv(w, t, size = 48) { return h('div', { class: 'ch-gav', style: { width: size + 'px', height: size + 'px', background: t.color } }, h('span', null, (t.name || '').replace(/[^A-Za-z一-龥]/g, '').slice(0, 2))); }
  const tstr = m => `${String(Math.floor(m.min / 60) % 24).padStart(2, '0')}:${String(m.min % 60).padStart(2, '0')}`;
  function open(ctx) {
    const w = ctx.w; CH().ensureGroups(w); let q = '';
    function list() {
      const L = CH().threads(w).filter(t => !q || (t.name || CH().who(w, t.with).name).includes(q) || t.msgs.some(m => m.text.includes(q)));
      return h('div', { class: 'ch' }, h('div', { class: 'ch-top' }, h('div', { class: 'ch-title' }, '聊天'), h('button', { class: 'ch-new', onclick: () => ctx.push(newChat) }, '✎')),
        h('div', { class: 'ch-search' }, h('input', { type: 'search', placeholder: '搜索聊天和消息', value: q, oninput: e => { q = e.target.value; clearTimeout(ctx.tq); ctx.tq = setTimeout(() => ctx.refresh(), 250); } })),
        L.map(t => { const last = t.msgs[t.msgs.length - 1]; const W = t.type === 'dm' ? CH().who(w, t.with) : null; return h('div', { class: 'ch-row', onclick: () => ctx.push(() => convo(t.id)) }, h('div', { class: 'ch-avw' }, t.type === 'group' ? groupAv(w, t) : avatarOf(w, t.with, 48), t.type === 'dm' && online(w, t.with) ? h('i', { class: 'ch-on' }) : null), h('div', { class: 'ch-rb' }, h('div', { class: 'ch-rh' }, h('b', null, t.type === 'group' ? t.name : W.name), h('span', null, last ? (last.wk === w.week && last.y === w.year ? tstr(last) : K.ago(w, last.y, last.wk)) : '')), h('div', { class: 'ch-rp' }, h('span', null, last ? `${t.type === 'group' && last.from !== 'me' ? CH().who(w, last.from).short + '：' : last.from === 'me' ? '我：' : ''}${last.img ? '[图片] ' : ''}${last.text}` : t.type === 'group' ? `${t.members.length} 位成员` : '开始聊天'), t.unread ? h('b', { class: 'ch-badge' }, t.unread > 99 ? '99+' : t.unread) : null))); }));
    }
    function convo(id) {
      const C = CH().chatState(w); const t = C.threads[id] || (id.startsWith('d:') ? CH().dm(w, id.slice(2)) : null); if (!t) return K.empty('聊天不存在');
      t.unread = 0;
      const W = t.type === 'dm' ? CH().who(w, t.with) : null;
      const feed = h('div', { class: 'ch-feed' }); let lastKey = '';
      const draw = () => { feed.innerHTML = ''; lastKey = ''; for (const m of t.msgs) { const day = m.y + '-' + m.wk; if (day !== lastKey) { feed.append(h('div', { class: 'ch-day' }, `${m.y} 赛季 · 第 ${m.wk} 周`)); lastKey = day; } const mine = m.from === 'me'; const Wm = CH().who(w, m.from);
        feed.append(h('div', { class: 'ch-msg' + (mine ? ' me' : '') }, !mine && t.type === 'group' ? avatarOf(w, m.from, 30) : null, h('div', { class: 'ch-bw' }, !mine && t.type === 'group' ? h('div', { class: 'ch-name' }, `${Wm.short} · ${Wm.role}`) : null, h('div', { class: 'ch-bub' }, m.img ? K.img(m.img, '图片', 'ch-img') : null, h('span', null, m.text), h('em', null, tstr(m), mine ? h('i', { class: 'ch-read' }, ' ✓✓') : null))))); } };
      draw();
      const inp = h('input', { class: 'ch-inp', placeholder: t.type === 'group' ? `发消息到 ${t.name}` : '输入消息', onkeydown: e => { if (e.key === 'Enter') send(); } });
      const emo = h('div', { class: 'ch-emo hide' }, EMO.map(e => h('button', { onclick: () => { inp.value += e; inp.focus(); } }, e)));
      const send = (img) => { const v = inp.value.trim(); if (!v && !img) return; inp.value = ''; emo.classList.add('hide');
        const C2 = CH().chatState(w); const before = t.msgs.length; const responders = CH().reply(w, t.id, v || '[图片]'); if (img) t.msgs[before].img = img;
        const added = t.msgs.slice(before + 1); t.msgs.length = before + 1; draw(); scroll();
        // 模拟“正在输入…”，然后逐条显示回复
        let i = 0; const next = () => { if (i >= added.length) return; const m = added[i++]; const typing = h('div', { class: 'ch-typing' }, `${CH().who(w, m.from).short} 正在输入`, h('i'), h('i'), h('i')); feed.append(typing); scroll(); setTimeout(() => { typing.remove(); t.msgs.push(m); draw(); scroll(); next(); }, 700 + Math.min(1600, m.text.length * 25)); };
        setTimeout(next, 350); t.unread = 0; };
      const scroll = () => requestAnimationFrame(() => { ctx.body.scrollTop = ctx.body.scrollHeight; });
      const head = h('div', { class: 'ch-head os-fixed-t' }, h('button', { class: 'ch-back', onclick: () => ctx.pop() }, '‹'), t.type === 'group' ? groupAv(w, t, 34) : avatarOf(w, t.with, 34), h('div', { class: 'grow', onclick: () => info(t) }, h('b', null, t.type === 'group' ? t.name : W.name), h('div', { class: 'ch-sub' }, t.type === 'group' ? `${t.members.length} 位成员` : online(w, t.with) ? '在线' : '最近在线')), h('button', { class: 'ch-ic', onclick: () => searchIn(t) }, '⌕'));
      const bar = h('div', { class: 'ch-bar os-fixed-b' }, emo, h('div', { class: 'ch-barrow' }, h('button', { class: 'ch-ic', title: '图片', onclick: () => pickImg(img => send(img)) }, '🖼'), inp, h('button', { class: 'ch-ic', onclick: () => emo.classList.toggle('hide') }, '☺'), h('button', { class: 'ch-send', onclick: () => send() }, '➤')));
      setTimeout(scroll, 30);
      return [head, h('div', { class: 'ch ch-conv' }, feed), bar];
    }
    function pickImg(cb) { const L = Object.values(NX.Pics ? NX.Pics.IDX : {}).flat().filter(p => /news|wall|sp_|es_/.test(p)).slice(0, 18); ctx.sheet(h('div', { class: 'ch-pick' }, L.length ? L.map(p => h('button', { onclick: () => { document.querySelector('.k-sheet-bg') && document.querySelector('.k-sheet-bg').remove(); cb(p); } }, K.img(p, '', 'ch-pimg'))) : K.empty('相册里还没有照片')), { title: '选择图片' }); }
    function info(t) { if (t.type !== 'group') return; ctx.sheet(h('div', { class: 'ch-members' }, t.members.map(k => { const W = CH().who(w, k); return h('div', { class: 'ch-mem', onclick: () => { if (k === 'me' || k.startsWith('board')) return; document.querySelector('.k-sheet-bg') && document.querySelector('.k-sheet-bg').remove(); ctx.push(() => convo('d:' + k)); } }, avatarOf(w, k, 34), h('div', null, h('b', null, W.name), h('div', { class: 'dim' }, W.role))); })), { title: `${t.name} · 成员` }); }
    function searchIn(t) { const inp = h('input', { type: 'search', placeholder: '搜索聊天记录' }); const res = h('div'); inp.oninput = () => { res.innerHTML = ''; const v = inp.value.trim(); if (!v) return; t.msgs.filter(m => m.text.includes(v)).slice(-30).reverse().forEach(m => res.append(h('div', { class: 'ch-sr' }, h('b', null, CH().who(w, m.from).short), ` · 第 ${m.wk} 周`, h('div', null, m.text)))); }; ctx.sheet(h('div', null, inp, res), { title: '搜索' }); setTimeout(() => inp.focus(), 50); }
    function newChat() {
      const c = w.clubs[w.userClub]; const P = c.squad.map(id => w.players[id]).filter(Boolean); const S = Object.values(c.staff || {}).map(id => w.staff[id]).filter(Boolean);
      return h('div', { class: 'ch' }, K.navbar('新聊天', { back: () => ctx.pop(), cls: 'ch-nav' }), h('div', { class: 'ch-gh' }, '员工'), S.map(s => h('div', { class: 'ch-mem', onclick: () => ctx.push(() => convo('d:s:' + s.id)) }, avatarOf(w, 's:' + s.id, 36), h('div', null, h('b', null, s.name), h('div', { class: 'dim' }, (NX.Club.ROLE[s.role] || {}).cn))))
        , h('div', { class: 'ch-gh' }, '球员'), P.map(p => h('div', { class: 'ch-mem', onclick: () => ctx.push(() => convo('d:p:' + p.id)) }, K.avatar(p, 36), h('div', null, h('b', null, p.name), h('div', { class: 'dim' }, `${p.pos} · 士气 ${Math.round(p.morale || 70)}`)))));
    }
    ctx.render(list);
  }
  NX.OS.register('chat', { name: '聊天', icon: NX.OSIcons.chat, open, badge: w => NX.Chat ? Object.values(NX.Chat.chatState(w).threads).reduce((a, t) => a + (t.unread || 0), 0) : 0 });
})(globalThis.NX = globalThis.NX || {});
