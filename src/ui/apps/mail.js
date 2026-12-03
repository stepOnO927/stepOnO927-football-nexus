// NEXUS MAIL：邮件客户端（白底蓝色，经典邮件布局）。系统消息与自由撰写的邮件都是真正的线程。
(function (NX) {
  'use strict';
  const { h } = NX.UI; const K = NX.Kit; const ML = () => NX.Mail;
  const CAT = { transfer: ['转会', '#7b5cff'], sponsor: ['赞助', '#c08a00'], match: ['比赛', '#16a34a'], asset: ['资产', '#0f766e'], staff: ['员工', '#2563eb'], board: ['董事会', '#334155'], media: ['媒体', '#d7191c'], other: ['其他', '#6b7280'] };
  const logo = (C, size = 40) => h('div', { class: 'ml-logo', style: { width: size + 'px', height: size + 'px', background: C.color || '#64748b' } }, (C.org || C.name || '?').replace(/[^A-Za-z一-龥]/g, '').slice(0, 2).toUpperCase());
  function open(ctx) {
    const w = ctx.w; ML().mailState(w);
    const S = { folder: 'inbox', cat: '', q: '' };
    const meta = t => t.sys ? w.mail.linked[t.id] : t;
    function list() {
      const all = ML().threads(w);
      const inF = t => S.folder === 'starred' ? t.star && t.folder !== 'trash' : t.folder === S.folder;
      let L = all.filter(inF).filter(t => !S.cat || t.cat === S.cat).filter(t => !S.q || (t.subject + t.preview + ML().contactFor(w, t.from).name).toLowerCase().includes(S.q.toLowerCase()));
      const F = [['inbox', '收件箱'], ['starred', '星标'], ['sent', '已发送'], ['drafts', '草稿箱'], ['spam', '垃圾邮件'], ['trash', '已删除']];
      const unread = all.filter(t => t.folder === 'inbox' && !t.read).length;
      return [h('div', { class: 'ml' },
        h('div', { class: 'ml-top' }, h('button', { class: 'ml-menu', onclick: () => folders(F, all) }, '☰'), h('div', { class: 'ml-title' }, F.find(x => x[0] === S.folder)[1], S.folder === 'inbox' && unread ? h('span', null, ` ${unread} 封未读`) : null), h('button', { class: 'ml-ic', onclick: () => ctx.push(contactsPage) }, '👥')),
        h('div', { class: 'ml-search' }, h('input', { type: 'search', placeholder: '搜索邮件', value: S.q, oninput: e => { S.q = e.target.value; clearTimeout(S.t); S.t = setTimeout(() => ctx.refresh(), 250); } })),
        h('div', { class: 'ml-cats hscroll' }, [['', '全部']].concat(Object.entries(CAT).map(([k, v]) => [k, v[0]])).map(([k, l]) => K.chip(l, S.cat === k, () => { S.cat = k; ctx.refresh(); }, 'ml-chip'))),
        L.length ? L.slice(0, 80).map(t => row(t)) : K.empty(S.folder === 'drafts' ? '没有草稿' : '这里没有邮件')),
      h('button', { class: 'ml-fab os-fixed-b', onclick: () => ctx.push(() => composePage()) }, '✎ 写邮件')];
    }
    function folders(F, all) { const close = ctx.sheet(h('div', { class: 'ml-folders' }, F.map(([k, l]) => h('button', { class: S.folder === k ? 'on' : '', onclick: () => { S.folder = k; close(); ctx.refresh(); } }, l, h('span', null, k === 'inbox' ? all.filter(t => t.folder === 'inbox' && !t.read).length || '' : k === 'starred' ? all.filter(t => t.star).length || '' : all.filter(t => t.folder === k).length || ''))), h('div', { class: 'ml-fsub' }, `黑名单：${w.mail.blocked.length} 个联系人`)), { title: '邮箱' }); }
    function row(t) {
      const C = ML().contactFor(w, t.from, t); const last = (t.replies || []).filter(r => !r.pending).slice(-1)[0];
      return h('div', { class: 'ml-row' + (t.read ? '' : ' unread'), onclick: () => { const m = meta(t); m.read = true; ctx.push(() => thread(t.id)); } }, h('div', { class: 'ml-dot' }), logo(C),
        h('div', { class: 'ml-rb' }, h('div', { class: 'ml-rh' }, h('b', null, C.name), h('span', null, last ? K.ago(w, last.y, last.wk) : K.ago(w, t.y, t.wk))), h('div', { class: 'ml-subj' }, t.star ? h('span', { class: 'ml-star' }, '★ ') : null, t.subject), h('div', { class: 'ml-prev' }, (last ? last.text.replace(/^.*?\n\n/, '') : t.preview).slice(0, 90)),
          h('div', { class: 'ml-tags' }, h('span', { class: 'ml-cat', style: { color: CAT[t.cat][1], borderColor: CAT[t.cat][1] } }, CAT[t.cat][0]), t.att && t.att.length ? h('span', { class: 'ml-clip' }, '📎 ' + t.att.length) : null, t.awaiting ? h('span', { class: 'ml-wait' }, '等待对方回复') : null, (t.replies || []).length ? h('span', { class: 'ml-n' }, (t.replies.length + (t.sys ? 1 : 0)) + ' 封') : null)));
    }
    function thread(id) {
      const t = ML().threads(w).find(x => x.id === id); if (!t) return K.empty('邮件不存在');
      const C = ML().contactFor(w, t.from, t); const m = meta(t); const sys = t.sys;
      const msgs = [];
      if (sys) msgs.push({ me: false, text: (sys.body || ''), y: sys.y, wk: sys.wk, att: t.att, first: true });
      for (const r of (t.replies || [])) if (!r.pending) msgs.push(r);
      const pend = (t.replies || []).filter(r => r.pending).length;
      const ta = h('textarea', { class: 'ml-reply', rows: 3, placeholder: sys && (sys.type === 'bid' || sys.type === 'offer') && !sys.done ? '自由回复：例如“我们同意”或“最低 3500万，否则免谈”' : '回复…' });
      const quick = sys && !sys.done && (sys.type === 'bid' || sys.type === 'offer') ? [['同意', '我们同意这个条件。'], ['拒绝', '感谢来信，但我们决定拒绝。'], ['还价', `我们希望价格调整为 ${NX.U.money(Math.round((sys.fee || 1e6) * (sys.type === 'bid' ? 1.25 : 0.85) / 1e5) * 1e5)}。`]] : [['好的', '好的，收到。'], ['谢谢', '谢谢您的邮件。'], ['询问', '能否提供更多细节？']];
      return [h('div', { class: 'ml ml-th' },
        h('div', { class: 'ml-thtop' }, h('button', { class: 'ml-back', onclick: () => ctx.pop() }, '‹ ', S.folder === 'inbox' ? '收件箱' : '返回'), h('span', { class: 'grow' }),
          h('button', { class: 'ml-ic' + (m.star ? ' on' : ''), title: '星标', onclick: () => { m.star = !m.star; ctx.refresh(); } }, m.star ? '★' : '☆'),
          h('button', { class: 'ml-ic', title: '移到垃圾邮件', onclick: () => { m.folder = 'spam'; ctx.pop(); } }, '⚠'),
          h('button', { class: 'ml-ic', title: '删除', onclick: () => { m.folder = 'trash'; ctx.toast('已移到“已删除”'); ctx.pop(); } }, '🗑')),
        h('h2', { class: 'ml-h2' }, t.subject), h('div', { class: 'ml-cat big', style: { color: CAT[t.cat][1], borderColor: CAT[t.cat][1] } }, CAT[t.cat][0]),
        msgs.map(r => h('div', { class: 'ml-msg' + (r.me ? ' me' : '') }, h('div', { class: 'ml-mh' }, r.me ? h('div', { class: 'ml-logo', style: { background: '#1b6ef3' } }, '我') : logo(C, 36), h('div', { class: 'grow' }, h('b', null, r.me ? ML().me(w).name : C.name), h('div', { class: 'ml-addr' }, r.me ? `发给 ${C.name} <${C.email}>` + (r.cc ? ` · 抄送 ${r.cc}` : '') : `${C.role} · ${C.org} <${C.email}>`)), h('span', { class: 'ml-time' }, K.ago(w, r.y, r.wk))),
          h('div', { class: 'ml-body' }, r.text), r.att && r.att.length ? h('div', { class: 'ml-atts' }, r.att.map(a => h('button', { class: 'ml-att', onclick: () => attachment(t, a) }, h('i', null, a.name.endsWith('pdf') ? 'PDF' : 'XLS'), a.name))) : null)),
        pend ? h('div', { class: 'ml-pend' }, `已发送，${C.name} 的回复预计在下周送达（推进一周后在这里查看）。`) : null,
        sys && !sys.done && (sys.type === 'bid' || sys.type === 'offer' || sys.type === 'poach') ? h('div', { class: 'ml-acts' }, h('button', { class: 'ml-btn pri', onclick: () => act(t, true) }, sys.type === 'bid' ? `接受 ${NX.U.money(sys.fee)}` : sys.type === 'poach' ? '加薪挽留' : sys.kind === 'loan' ? '接受租借' : `同意签约${sys.fee ? ' ' + NX.U.money(sys.fee) : ''}`), h('button', { class: 'ml-btn', onclick: () => act(t, false) }, sys.type === 'poach' ? '放人' : '拒绝')) : null,
        sys && sys.type === 'event' && !sys.done ? h('div', { class: 'ml-acts col' }, (sys.choices || []).map((ch, i) => h('button', { class: 'ml-btn', onclick: () => { NX.Season.Events.resolve(w, sys.id, i); ctx.toast('已决定：' + ch, 'good'); ctx.refresh(); } }, ch))) : null,
        sys && (sys.pids || (sys.pid ? [sys.pid] : [])).length ? h('div', { class: 'ml-people' }, (sys.pids || [sys.pid]).slice(0, 6).map(pid => w.players[pid] ? h('button', { class: 'ml-person', onclick: () => NX.UI.showPlayer(w.players[pid], w) }, K.avatar(w.players[pid], 26), w.players[pid].short || w.players[pid].name) : null)) : null,
        C.system ? h('div', { class: 'ml-pend' }, '系统邮件，无法回复。') : h('div', { class: 'ml-compose' }, h('div', { class: 'ml-quick hscroll' }, quick.map(([l, v]) => K.chip(l, false, () => { ta.value = v; ta.focus(); }, 'ml-chip'))), ta, h('div', { class: 'row' }, h('button', { class: 'ml-link', onclick: () => ctx.push(() => composePage({ subject: 'Fwd: ' + t.subject, body: `\n\n---------- 转发的邮件 ----------\n发件人：${C.name}\n主题：${t.subject}\n\n${(sys && sys.body) || ''}` })) }, '↪ 转发'), h('button', { class: 'ml-link', onclick: () => { if (!w.mail.blocked.includes(t.from)) w.mail.blocked.push(t.from); ctx.toast(`已将 ${C.name} 加入黑名单`); } }, '⛔ 拉黑'), h('span', { class: 'grow' }), h('button', { class: 'ml-btn pri', onclick: () => { const v = ta.value.trim(); if (!v) return ctx.toast('写点什么再发送', 'bad'); if (w.mail.blocked.includes(t.from)) return ctx.toast('对方在黑名单中', 'bad'); const r = ML().reply(w, t, v); ctx.toast(r.done ? '已处理' : '已发送', 'good'); ctx.refresh(); } }, '发送'))))];
    }
    function act(t, yes) { const r = NX.Market.resolveInbox(w, t.sys.id, yes); ctx.toast(r.ok ? (yes ? '已完成' : '已拒绝') : (r.why || '未能完成'), r.ok ? 'good' : 'bad'); ctx.refresh(); }
    function attachment(t, a) {
      const m = t.sys; const p = m && m.pid ? w.players[m.pid] : null;
      const body = p ? h('div', { class: 'ml-doc' }, h('div', { class: 'ml-doch' }, a.name), h('div', { class: 'row' }, K.avatar(p, 48), h('div', null, h('b', null, `${p.flag || ''} ${p.name}`), h('div', { class: 'dim' }, `${p.pos} · ${p.age} 岁 · 评分 ${p.ovr}`))), h('table', { class: 'ml-doct' }, [['当前俱乐部', w.clubs[p.club] ? w.clubs[p.club].name : '自由球员'], ['报价金额', m.fee ? NX.U.money(m.fee) : '—'], ['期望周薪', NX.U.money(NX.Market.demandWage(w, p, w.clubs[w.userClub]))], ['合同到期', p.contract ? p.contract.until : '—'], ['市场估值', NX.U.money(p.value || 0)]].map(([k, v]) => h('tr', null, h('td', null, k), h('td', null, v)))), h('button', { class: 'ml-btn', onclick: () => NX.UI.showPlayer(p, w) }, '打开完整球员档案')) : h('div', { class: 'ml-doc' }, h('div', { class: 'ml-doch' }, a.name), h('div', { class: 'dim' }, (m && m.body) || '附件内容'));
      ctx.sheet(body, { title: '附件预览' });
    }
    function composePage(pre = {}) {
      const C = ML().contacts(w); let to = pre.to || '';
      const toInp = h('input', { placeholder: '收件人（搜索俱乐部、赞助商、董事会…）', value: to ? C[to] ? C[to].name : to : '' }); const sug = h('div', { class: 'ml-sug' });
      toInp.oninput = () => { const q = toInp.value.trim().toLowerCase(); sug.innerHTML = ''; if (!q) return; Object.values(C).filter(x => (x.name + x.org + x.role).toLowerCase().includes(q)).slice(0, 6).forEach(x => sug.append(h('div', { class: 'ml-sugr', onclick: () => { to = x.id; toInp.value = `${x.name}（${x.org}）`; sug.innerHTML = ''; } }, logo(x, 26), h('span', null, `${x.name} · ${x.role} · ${x.org}`)))); };
      const cc = h('input', { placeholder: '抄送（可选）' }), subj = h('input', { placeholder: '主题', value: pre.subject || '' }), body = h('textarea', { rows: 10, placeholder: '正文。提示：写给其他俱乐部时，写明球员姓名和报价金额（例如“我们愿意为 某某 支付 3000万”）。', value: pre.body || '' });
      return h('div', { class: 'ml ml-cmp' }, h('div', { class: 'ml-thtop' }, h('button', { class: 'ml-back', onclick: () => { if (body.value.trim() || subj.value.trim()) { w.mail.drafts.push({ to, subject: subj.value, body: body.value, y: w.year, wk: w.week }); const M = w.mail; const id = 'm' + (++M.seq); M.threads[id] = { id, from: to || 'datacenter', subject: subj.value || '（草稿）', preview: body.value.slice(0, 80), y: w.year, wk: w.week, cat: 'other', folder: 'drafts', read: true, replies: [], draft: { to, subject: subj.value, body: body.value } }; ctx.toast('已存为草稿'); } ctx.pop(); } }, '取消'), h('div', { class: 'grow', style: { textAlign: 'center', fontWeight: 700 } }, '新邮件'), h('button', { class: 'ml-btn pri', onclick: () => { if (!to) return ctx.toast('请选择收件人', 'bad'); if (!body.value.trim()) return ctx.toast('正文不能为空', 'bad'); const r = ML().compose(w, to, subj.value.trim(), body.value.trim(), { cc: cc.value.trim() }); if (!r.ok) return ctx.toast(r.why, 'bad'); ctx.toast('已发送', 'good'); S.folder = 'sent'; ctx.render(list); } }, '发送')),
        h('div', { class: 'ml-field' }, h('label', null, '收件人'), h('div', { class: 'grow', style: { position: 'relative' } }, toInp, sug)), h('div', { class: 'ml-field' }, h('label', null, '抄送'), cc), h('div', { class: 'ml-field' }, h('label', null, '主题'), subj), body, h('div', { class: 'ml-sig' }, ML().signature(w).trim()));
    }
    function contactsPage() {
      const C = Object.values(ML().contacts(w)); const groups = {}; for (const x of C) (groups[x.role] = groups[x.role] || []).push(x);
      return h('div', { class: 'ml' }, K.navbar('联系人', { back: () => ctx.pop(), cls: 'ml-nav' }), Object.entries(groups).map(([g, L]) => h('div', null, h('div', { class: 'ml-gh' }, `${g}（${L.length}）`), L.slice(0, 40).map(x => h('div', { class: 'ml-crow' }, logo(x, 34), h('div', { class: 'grow' }, h('b', null, x.name), h('div', { class: 'dim' }, `${x.org} · ${x.email} · 风格：${ML().STYLES[x.style].tone}`)), w.mail.blocked.includes(x.id) ? h('span', { class: 'ml-wait' }, '已拉黑') : h('button', { class: 'ml-link', onclick: () => ctx.push(() => composePage({ to: x.id })) }, '写信'))))));
    }
    if (ctx.initThread) ctx.render(() => thread(ctx.initThread)); else ctx.render(list);
  }
  NX.OS.register('mail', { name: '邮件', icon: NX.OSIcons.mail, open, badge: w => NX.Mail ? NX.Mail.threads(w).filter(t => t.folder === 'inbox' && !t.read).length : 0 });
})(globalThis.NX = globalThis.NX || {});
