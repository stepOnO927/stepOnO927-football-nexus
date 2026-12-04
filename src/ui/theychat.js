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

  const topics = ['wage', 'injury', 'minutes', 'scout', 'transfer', 'social', 'greeting', 'farewell', 'conflict', 'apology', 'thanks', 'tactics', 'general'];
  const tones = ['direct', 'calm', 'tense'];
  const replySchema = { type: 'object', properties: { topic: { enum: topics }, tone: { enum: tones }, response: { type: 'string', maxLength: 220 } },
    required: ['topic', 'tone', 'response'], additionalProperties: false };

  async function interpret(plan, request = globalThis.fetch) {
    try {
      const result = await request('http://127.0.0.1:11434/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(12000),
        body: JSON.stringify({ model: 'qwen3:4b', stream: false, think: false, format: replySchema,
          messages: [{ role: 'system', content: '你负责理解足球经理游戏中的聊天。按联系人、最近消息和球员状态识别经理问题和角色语气。只返回给定 JSON 格式。wage 是工资与续约，injury 是伤病与恢复，minutes 是首发、上场和质问，scout 是球探推荐，transfer 是报价与转会，social 是散步、吃饭或天气闲聊。根据球员野心、关系和性格判断语气，greeting、farewell、conflict、apology、thanks、tactics 分别表示问候、道别、冒犯、道歉、感谢、战术训练，general 是未确定的话题。response 仅用于非正式聊天，写一句中文角色对白，按关系和近期聊天承接对方，不编造结果、数值、交易或承诺。正式话题的 response 留空。你无权执行操作。' },
            { role: 'user', content: JSON.stringify(plan) }], options: { temperature: 0.1, num_predict: 170 } }),
      });
      if (!result.ok) return null;
      const value = JSON.parse((await result.json()).message.content);
      return topics.includes(value.topic) && tones.includes(value.tone) && typeof value.response === 'string' ? value : null;
    } catch (e) { return null; }
  }

  function open(w, mount, { home, openMail, id }) {
    const chat = NX.Theychat;
    let selected = id || null, mode = 'threads', group = 'all', query = '';
    let modelState = '';
    const pending = new Set();
    const shell = h('section', { class: 'tc-app', 'aria-label': 'Theychat' });
    mount.append(shell);

    function avatar(p, small = false) {
      const club = w.clubs[p.club];
      return h('span', { class: 'tc-avatar' + (small ? ' small' : ''), 'aria-hidden': 'true',
        style: club?.colors?.[0] ? { borderColor: club.colors[0] } : null }, marks[p.group] || '联');
    }

    function openThread(contact) {
      modelState = '';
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
        h('div', null, h('strong', null, 'Theychat'), h('small', null, mode === 'threads' ? '俱乐部会话' : '通讯录')),
        h('button', { class: 'tc-filter', type: 'button', 'aria-pressed': String(!!Settings.theychatAI), title: '使用本机 Ollama qwen3:4b', onclick: () => {
          Settings.theychatAI = !Settings.theychatAI;
          NX.UI.saveSettings(); render();
        } }, '本地 AI')));
      if (Settings.theychatAI) shell.append(h('small', { style: { padding: '4px 12px', color: '#a8c3c8' } }, 'Ollama · qwen3:4b · 本机模型辅助理解消息'));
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
      if (mode === 'threads') {
        const hasUnreadPlayers = threads.some(t => t.contact.group === 'player' && t.unread > 0);
        shell.append(h('div', { class: 'tc-filters' },
          h('button', { class: 'tc-filter', type: 'button', disabled: !hasUnreadPlayers, onclick: () => {
            const count = chat.readAllPlayers(w);
            if (count) {
              persist(w);
              NX.UI.toast(`已将 ${count} 条球员消息标为已读`);
            }
            render();
          } }, '球员消息全部已读')));
      }
      if (mode === 'contacts') shell.append(h('div', { class: 'tc-filters', 'aria-label': '联系人分组' },
        groups.map(([key, label]) => h('button', { type: 'button', class: 'tc-filter', 'aria-pressed': String(group === key), onclick: () => { group = key; render(); } }, label))));
      const tab = (key, label) => h('button', { type: 'button', 'aria-pressed': String(mode === key), onclick: () => { mode = key; query = ''; render(); } },
        label, key === 'threads' && total ? h('b', { class: 'tc-count' }, cap(total)) : null);
      shell.append(body, h('nav', { class: 'tc-tabs', 'aria-label': 'Theychat 导航' }, tab('threads', '会话'), tab('contacts', '通讯录')));
      fill();
    }

    function renderThread(contact, thread) {
      const status = pending.has(contact.id) ? '正在理解消息…' : modelState;
      shell.append(h('header', { class: 'tc-head' },
        h('button', { class: 'tc-back', type: 'button', 'aria-label': '返回会话列表', onclick: () => { selected = null; render(); } }, '‹'),
        avatar(contact, true), h('div', null, h('strong', null, contact.name), h('small', null, [contact.role, status].filter(Boolean).join(' · ')))));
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
      const input = h('input', { type: 'text', maxlength: 280, class: 'tc-input', 'aria-label': '聊天消息', disabled: pending.has(contact.id), placeholder: '发消息给 ' + contact.name });
      const button = h('button', { type: 'submit', class: 'tc-send', disabled: true }, '发送');
      input.addEventListener('input', () => { button.disabled = !input.value.trim(); });
      shell.append(history, h('form', { class: 'tc-composer', onsubmit: async event => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text || text.length > 280 || pending.has(contact.id)) return;
        let decision = null;
        if (Settings.theychatAI) {
          pending.add(contact.id);
          render();
          decision = await interpret(chat.replyPlan(w, contact.id, text));
          pending.delete(contact.id);
          if (selected === contact.id) modelState = decision ? '本地 AI' : '本地模型不可用 · 球员会话';
        }
        if (chat.send(w, contact.id, text, decision)) persist(w);
        if (shell.isConnected) {
          render();
          if (selected === contact.id) shell.querySelector('.tc-input')?.focus();
        }
      } }, input, button));
      history.scrollTop = history.scrollHeight;
    }

    if (selected && chat.read(w, selected)) persist(w);
    render();
  }

  NX.TheychatUI = { open, interpret };
})(globalThis.NX = globalThis.NX || {});
