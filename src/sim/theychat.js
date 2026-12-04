// Theychat 将职业生涯消息归入人物会话。收件箱仍负责交易与事件结算。
(function (NX) {
  'use strict';

  const HISTORY_LIMIT = 200;
  const timestamp = w => w.year * 100 + w.week;
  const state = w => w.theychat ||= { seq: 0, threads: {}, seen: {}, week: null };

  function staffContact(w, id) {
    const s = w.staff[id];
    if (!s) return null;
    return { id: 'staff:' + id, name: s.name, role: NX.Club.ROLE[s.role]?.cn || '俱乐部员工', group: s.role === 'scout' ? 'scout' : 'staff', club: s.club };
  }

  function playerContact(w, id) {
    const p = w.players[id];
    if (!p) return null;
    return { id: 'player:' + id, name: p.name, role: p.youth ? '青训球员' : (NX.M.POS_CN[p.pos] || '球员'), group: 'player', club: p.club };
  }

  function clubContact(c, owner = false) {
    const role = owner ? '俱乐部老板' : '俱乐部代表';
    return { id: (owner ? 'owner:' : 'rep:') + c.id, name: c.name + (owner ? ' · 老板' : ' · 代表'), role, group: owner ? 'owner' : 'rep', club: c.id };
  }

  function sender(w, mail) {
    const own = w.clubs[w.userClub];
    const p = w.players[mail.pid || mail.pids?.[0]];
    const other = w.clubs[mail.club || p?.club];
    const role = key => staffContact(w, own.staff?.[key]) || clubContact(own);
    if (mail.type === 'bid' && other && other.id !== own.id) return clubContact(other);
    if (mail.type === 'poach') return staffContact(w, mail.sid) || (other ? clubContact(other) : role('director'));
    if (mail.type === 'offer' && mail.kind === 'loan' && other) return clubContact(other);
    if (p && /经纪人/.test(mail.title || '')) return { id: 'agent:' + p.id, name: p.name + ' · 经纪人', role: '球员经纪人', group: 'rep', club: p.club };
    if (mail.type === 'offer' && other && other.id !== own.id) return clubContact(other);
    if (/球探周报/.test(mail.title || '')) return role('scout');
    if (mail.type === 'event' && p?.club === own.id) return playerContact(w, p.id);
    if (p?.club === own.id && /^evo/.test(mail.id)) return playerContact(w, p.id);
    if (/续约|合同|转会|挂牌|租借|清仓/.test(mail.title || '')) return role('director');
    if (/装备|球鞋|赞助/.test(mail.title || '')) return role('commercial');
    return clubContact(own);
  }

  function append(w, contact, data) {
    const chat = state(w);
    const thread = chat.threads[contact.id] ||= { contact, messages: [], unread: 0, latest: 0 };
    thread.contact = contact;
    const message = { id: ++chat.seq, year: w.year, week: w.week, ...data };
    thread.messages.push(message);
    if (thread.messages.length > HISTORY_LIMIT) {
      const removed = thread.messages.shift();
      if (!removed.mine && !removed.read) thread.unread--;
    }
    if (!message.mine && !message.read) thread.unread++;
    thread.latest = message.id;
    return message;
  }

  function sync(w) {
    const chat = state(w);
    const inbox = w.inbox || [];
    const present = new Set(inbox.map(m => m.id));
    for (const id of Object.keys(chat.seen)) if (!present.has(id)) delete chat.seen[id];
    const incoming = [];
    for (const mail of inbox.slice().reverse()) {
      if (!mail.id || Object.hasOwn(chat.seen, mail.id)) continue;
      chat.seen[mail.id] = true;
      if (!mail.title && !mail.body) continue;
      const contact = sender(w, mail);
      const message = append(w, contact, { mailId: mail.id, title: mail.title, text: mail.body || '',
        year: mail.y ?? w.year, week: mail.wk ?? w.week, read: !!mail.done });
      if (!mail.done) incoming.push({ contact, message });
    }
    return incoming;
  }

  function contacts(w) {
    const own = w.clubs[w.userClub];
    const book = new Map(Object.values(state(w).threads).map(t => [t.contact.id, t.contact]));
    const people = Object.values(own.staff || {}).map(id => staffContact(w, id))
      .concat([...new Set([...own.squad, ...(own.youth || [])])].map(id => playerContact(w, id)));
    for (const club of Object.values(w.clubs)) {
      people.push(clubContact(club));
      if (club.id !== own.id) people.push(clubContact(club, true));
    }
    for (const p of people) if (p) book.set(p.id, p);
    return [...book.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  }

  function weekly(w) {
    const chat = state(w), week = timestamp(w);
    sync(w);
    if (chat.week === week || w.week === 0) return;
    chat.week = week;
    const club = w.clubs[w.userClub];
    const staff = Object.values(club.staff || {}).filter(id => w.staff[id]);
    const players = club.squad.map(id => w.players[id]).filter(Boolean);
    const next = NX.Life.upcoming(w).find(f => f.week > w.week);
    const opponent = next && w.clubs[next.home === club.id ? next.away : next.home];
    if (staff.length) {
      const s = w.staff[staff[(w.year + w.week) % staff.length]];
      const injured = players.filter(p => p.injury > 0).length;
      const updates = {
        scout: '我会把合适的人选整理进球探周报。下个窗口想优先补哪个位置？',
        physio: injured ? `目前一线队有 ${injured} 名伤员，排阵前记得看一下恢复进度。` : '目前一线队没有伤员。这周可以按原计划安排训练。',
        fitness: injured ? `一线队还有 ${injured} 名伤员，这周建议留意轮换。` : '我建议赛前再看一次首发体能，连续出场的人可以多休息。',
        finance: `目前可用资金是 ${NX.U.money(club.money)}。如果有大额引援，记得把周薪也算进去。`,
        youthHead: `青训名单现在有 ${(club.youth || []).length} 人。有兴趣的话可以来看看这一批球员。`,
      };
      append(w, staffContact(w, s.id), { text: updates[s.role] || (opponent ? `下一场对 ${opponent.name}。赛前有想讨论的阵容安排，可以发给我。` : '我在整理这段时间的球队情况，有想讨论的安排随时找我。') });
    }
    if (w.week % 3 === 1 && players.length) {
      const p = players[NX.hashStr(w.seed + ':theychat:' + week) % players.length];
      append(w, playerContact(w, p.id), { text: p.injury > 0 ? '教练，我还在恢复。等队医那边确认以后，我想尽快回训练场。' : '教练，这周训练我想多练一下自己踢的位置。有什么要特别注意的吗？' });
    }
    if (opponent && w.week % 3 === 2) {
      const owner = w.week % 2 === 0;
      append(w, clubContact(opponent, owner), { text: owner ? `你好，我看到两队即将交手。预祝 ${club.name} 和我们踢出一场好比赛。` : `你好，我负责 ${opponent.name} 的赛前联络。如果有比赛日安排的问题，可以在这里留言。` });
    }
  }

  function threads(w) {
    sync(w);
    return Object.values(state(w).threads).sort((a, b) => b.latest - a.latest);
  }

  function unread(w) {
    return threads(w).reduce((n, t) => n + t.unread, 0);
  }

  function read(w, id) {
    const thread = state(w).threads[id];
    if (!thread || !thread.unread) return false;
    thread.unread = 0;
    for (const m of thread.messages) if (!m.mine) m.read = true;
    return true;
  }

  const REPLIES = {
    staff: '收到。我会把你的意见记下来，具体调整你可以在俱乐部页面安排。',
    scout: '收到。我会留意你的要求，现有的人选和报价可以在球探周报里查看。',
    player: '收到，教练。谢谢你告诉我，我会在训练里多注意。',
    owner: '收到。涉及俱乐部的正式决定，会通过对应的业务流程处理。',
    rep: '收到，谢谢联系。有正式报价或通知时，可以在收件箱查看。',
  };

  function send(w, id, raw) {
    const text = String(raw || '').trim();
    if (!text || text.length > 280) return false;
    const contact = contacts(w).find(p => p.id === id);
    if (!contact) return false;
    append(w, contact, { mine: true, text });
    append(w, contact, { read: true, text: REPLIES[contact.group] });
    return true;
  }

  NX.Theychat = { sync, contacts, weekly, threads, unread, read, send };
})(globalThis.NX = globalThis.NX || {});
