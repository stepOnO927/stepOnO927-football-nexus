// NEXUS OS 会话、通讯录及聊天页面。
(function (NX) {
  'use strict';

  const { h, Settings, App } = NX.UI;
  const groups = [['all', '全部'], ['staff', '员工'], ['scout', '球探'], ['player', '球员'], ['owner', '老板'], ['rep', '代表']];
  const marks = { staff: '员', scout: '探', player: '球', owner: '主', rep: '代' };
  const cap = n => n > 99 ? '99+' : String(n);
  let saves = Promise.resolve();

  function persist(w) {
    if (App.w !== w || !Settings.autosave) return;
    saves = saves.then(() => {
      if (App.w === w) return NX.UI.saveNow?.(true);
    }).catch(() => {});
  }

  function open(w, mount, { home, openMail, id }) {
    const chat = NX.Theychat;
    let selected = id || null, mode = 'threads', group = 'all', query = '';
    const shell = h('section', { class: 'tc-app', 'aria-label': 'Theychat' });
    mount.append(shell);

    function avatar(p, small = false) {
      const club = w.clubs[p.club];
      return h('span', { class: 'tc-avatar' + (small ? ' small' : ''), 'aria-hidden': 'true',
        style: club?.colors?.[0] ? { borderColor: club.colors[0] } : null }, marks[p.group] || '联');
    }

    function openThread(contact) {
      selected = contact.id;
      if (chat.read(w, selected)) persist(w);
      render();
    }

    function render() {
      shell.innerHTML = '';
      const threads = chat.threads(w);
      const contacts = chat.contacts(w);
      const contact = contacts.find(p => p.id === selected);
      if (contact) renderThread(contact, threads.find(t => t.contact.id === selected));
      else renderList(threads, contacts);
    }

    function renderList(threads, contacts) {
      const total = threads.reduce((n, t) => n + t.unread, 0);
      shell.append(h('header', { class: 'tc-head' },
        h('button', { class: 'tc-back', type: 'button', onclick: home, 'aria-label': '返回手机主屏幕' }, '‹'),
        h('div', null, h('strong', null, 'Theychat'), h('small', null, mode === 'threads' ? '俱乐部会话' : '通讯录'))));
      const search = h('input', { class: 'tc-search', type: 'search', placeholder: '搜索姓名、球队或消息', 'aria-label': '搜索 Theychat', value: query });
      const list = h('div', { class: 'tc-list' });
      const body = h('div', { class: 'tc-body' }, list);
      function fill() {
        list.innerHTML = '';
        const term = query.trim().toLocaleLowerCase();
        const matches = (p, more = '') => [p.name, p.role, w.clubs[p.club]?.name || '', more].join(' ').toLocaleLowerCase().includes(term);
        const rows = mode === 'threads'
          ? threads.filter(t => matches(t.contact, term ? t.messages.map(m => (m.title || '') + ' ' + m.text).join(' ') : '')).map(t => ({ contact: t.contact, latest: t.messages.at(-1), unread: t.unread }))
          : contacts.filter(p => (group === 'all' || p.group === group) && matches(p)).map(contact => ({ contact }));
        for (const row of rows) {
          const { contact, latest, unread } = row;
          list.append(h('button', { class: 'tc-row', type: 'button', onclick: () => openThread(contact) },
            avatar(contact),
            h('span', { class: 'tc-row-text' }, h('strong', null, contact.name),
              h('small', null, latest ? (latest.mine ? '你：' : '') + (latest.title || latest.text) : [contact.role, w.clubs[contact.club]?.name].filter(Boolean).join(' · '))),
            latest ? h('span', { class: 'tc-row-meta' }, h('small', null, 'W' + latest.week), unread ? h('b', { class: 'tc-count' }, cap(unread)) : null) : null));
        }
        if (!rows.length) list.append(h('p', { class: 'tc-empty' }, term ? '没有匹配结果' : mode === 'threads' ? '还没有会话。去通讯录找个人聊聊。' : '这一组没有联系人。'));
      }
      search.addEventListener('input', e => { query = e.target.value; fill(); });
      shell.append(search);
      if (mode === 'contacts') shell.append(h('div', { class: 'tc-filters', 'aria-label': '联系人分组' },
        groups.map(([key, label]) => h('button', { type: 'button', class: 'tc-filter', 'aria-pressed': String(group === key), onclick: () => { group = key; render(); } }, label))));
      const tab = (key, label) => h('button', { type: 'button', 'aria-pressed': String(mode === key), onclick: () => { mode = key; query = ''; render(); } },
        label, key === 'threads' && total ? h('b', { class: 'tc-count' }, cap(total)) : null);
      shell.append(body, h('nav', { class: 'tc-tabs', 'aria-label': 'Theychat 导航' }, tab('threads', '会话'), tab('contacts', '通讯录')));
      fill();
    }

    function renderThread(contact, thread) {
      shell.append(h('header', { class: 'tc-head' },
        h('button', { class: 'tc-back', type: 'button', 'aria-label': '返回会话列表', onclick: () => { selected = null; render(); } }, '‹'),
        avatar(contact, true), h('div', null, h('strong', null, contact.name), h('small', null, contact.role))));
      const history = h('div', { class: 'tc-body tc-history', role: 'log', 'aria-label': '聊天记录' });
      let last = '';
      for (const message of thread?.messages || []) {
        const date = message.year + ' · 第 ' + message.week + ' 周';
        if (date !== last) history.append(h('div', { class: 'tc-time' }, date));
        last = date;
        const mail = (w.inbox || []).find(m => m.id === message.mailId);
        history.append(h('div', { class: 'tc-line' + (message.mine ? ' mine' : '') },
          message.mine ? null : avatar(contact, true),
          h('div', { class: 'tc-bubble' }, message.title ? h('strong', null, message.title) : null,
            message.text ? h('div', null, message.text) : null,
            mail ? h('button', { class: 'tc-mail', type: 'button', onclick: () => openMail(mail.id) }, mail.done ? '查看已处理邮件 ›' : '打开原邮件 ›') : null)));
      }
      if (!thread?.messages.length) history.append(h('p', { class: 'tc-empty' }, '发条消息打个招呼。'));
      const input = h('input', { type: 'text', maxlength: 280, class: 'tc-input', 'aria-label': '聊天消息', placeholder: '发消息给 ' + contact.name });
      const button = h('button', { type: 'submit', class: 'tc-send', disabled: true }, '发送');
      input.addEventListener('input', () => { button.disabled = !input.value.trim(); });
      shell.append(history, h('form', { class: 'tc-composer', onsubmit: event => {
        event.preventDefault();
        if (chat.send(w, contact.id, input.value)) {
          persist(w);
          render();
          shell.querySelector('.tc-input')?.focus();
        }
      } }, input, button));
      history.scrollTop = history.scrollHeight;
    }

    if (selected && chat.read(w, selected)) persist(w);
    render();
  }

  NX.TheychatUI = { open };
})(globalThis.NX = globalThis.NX || {});
