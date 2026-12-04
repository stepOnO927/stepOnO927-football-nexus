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
    if (w.week % 4 === 3) {
      const starters = new Set(club.lineup?.slots || []);
      const concerned = players.filter(p => !p.injury && !p.ban && !starters.has(p.id) && (p.morale ?? 70) < 55)
        .sort((a, b) => a.morale - b.morale)[0];
      if (concerned) append(w, playerContact(w, concerned.id), {
        text: '教练，我想问一下我为什么没进首发。是训练表现有问题，还是你希望我换个位置？',
      });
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

  const TOPICS = {
    wage: /加薪|涨薪|薪水|薪资|工资|周薪|续约|合同|salary|wage|renew/i,
    injury: /受伤|伤病|伤势|复出|恢复|康复|队医|能.{0,3}上场|injur|recover/i,
    minutes: /为什么|凭什么|质问|首发|替补|上场|出场|轮换|板凳|minutes|lineup|bench/i,
    scout: /球探|人选|球员推荐|补强|签谁|签下|scout|recruit/i,
    transfer: /转会|租借|报价|买入|卖掉|transfer|loan|bid/i,
  };
  const STYLES = ['direct', 'calm', 'tense'];
  const pendingRaise = (w, pid) => (w.inbox || []).find(m => m.type === 'event' && m.def === 'raise' && m.pid === pid && !m.done);
  const lower = x => String(x || '').toLowerCase();

  function context(w, contact, text) {
    const club = w.clubs[w.userClub];
    const ownPlayers = club.squad.map(id => w.players[id]).filter(Boolean);
    const player = contact.group === 'player' ? w.players[contact.id.slice(7)] :
      ownPlayers.find(p => [p.name, p.short, p.latin].some(name => name && lower(text).includes(lower(name))));
    const sameClub = player?.club === club.id && contact.club === club.id &&
      (contact.group === 'player' || contact.group === 'staff' || contact.group === 'scout');
    const thread = state(w).threads[contact.id];
    const recent = (thread?.messages || []).slice(-6).map(m => ({ speaker: m.mine ? '经理' : contact.name, text: (m.title || m.text).slice(0, 220) }));
    const topic = Object.keys(TOPICS).find(key => TOPICS[key].test(text)) ||
      (/呢|那就|可以吗|行吗|怎么样|怎么说/.test(text) ? Object.keys(TOPICS).find(key => TOPICS[key].test(recent.at(-1)?.text || '')) : null) || 'general';
    return { club, ownPlayers, player, sameClub, recent, topic };
  }

  function replyPlan(w, id, text) {
    const contact = contacts(w).find(p => p.id === id);
    if (!contact) return null;
    const { player, sameClub, recent, topic } = context(w, contact, text);
    return { contact: contact.name, role: contact.role, recent, text, fallback: topic,
      player: sameClub ? { name: player.name, injuredWeeks: player.injury || 0, morale: player.morale ?? 70,
        appearances: player.stats?.apps ?? 0, wageDiscussion: !!pendingRaise(w, player.id) } : null };
  }

  function writeReply(w, contact, text, decision) {
    const { club, ownPlayers, player: p, sameClub, topic } = context(w, contact, text);
    const selected = topic === 'general' && Object.hasOwn(TOPICS, decision?.topic) ? decision.topic : topic;
    const tone = STYLES.includes(decision?.tone) ? decision.tone : 'direct';
    const isPlayer = contact.group === 'player';
    const subject = isPlayer ? '我' : p?.name;
    const mail = sameClub ? pendingRaise(w, p.id) : null;
    let body;
    if (selected === 'wage' && sameClub) {
      body = `${subject}的周薪目前是 ${NX.U.money(p.wage || 0)}。${mail ? '加薪请求还在待处理，可以打开原邮件确认决定。' : '如果要谈新条件，可以在球员资料里发起续约。'}`;
    } else if (selected === 'injury') {
      if (sameClub) body = p.injury > 0 ? `${subject}还在恢复，预计缺阵 ${p.injury} 周。到时再确认能否出场。` : `${subject}目前在伤病名单之外。`;
      else if (contact.club === club.id && (contact.group === 'staff' || contact.group === 'scout')) {
        const injured = ownPlayers.filter(x => x.injury > 0);
        body = injured.length ? '这周的伤病名单：' + injured.slice(0, 4).map(x => `${x.name}（${x.injury} 周）`).join('、') + '。' : '一线队目前没有伤员。';
      }
    } else if (selected === 'minutes' && sameClub) {
      const starts = (club.lineup?.slots || []).includes(p.id);
      body = `${subject}本赛季已出场 ${p.stats?.apps ?? 0} 次。${p.injury > 0 ? '现在先等伤病恢复。' : p.ban > 0 ? '现在有停赛，等处罚结束再谈出场。' : starts ? '目前在你的首发方案里。' : '目前没在首发里，我想谈谈接下来的出场安排。'}`;
    } else if (selected === 'scout' && contact.group === 'scout') {
      const shortList = (w.inbox || []).find(m => /球探周报/.test(m.title || ''));
      return { text: shortList ? `现有推荐在最新的球探周报里：${shortList.title}。` : '你说一下优先补哪个位置，我给你留意。', mailId: shortList?.id };
    } else if (selected === 'transfer') {
      const proposal = (w.inbox || []).find(m => !m.done && (m.type === 'bid' || m.type === 'offer') &&
        (m.club === contact.club || sameClub && m.pid === p.id));
      if (proposal) return { text: `这笔交易还在等待处理：${proposal.title}。可以看原邮件里的条件。`, mailId: proposal.id };
    }
    if (!body) return { text: REPLIES[contact.group] };
    const prefix = tone === 'calm' ? '我明白你的意思。' : tone === 'tense' && isPlayer ? '教练，我想把这件事说清楚。' : '';
    return { text: prefix + body, mailId: selected === 'wage' ? mail?.id : undefined };
  }

  function notifyInjury(w, p) {
    if (w.mode === 'national' || p.club !== w.userClub || !p.injury) return;
    append(w, playerContact(w, p.id), { title: '赛后伤情', text: `教练，我刚收到队医的评估，预计要缺阵 ${p.injury} 周。我会按安排恢复。` });
  }

  function send(w, id, raw, decision) {
    const text = String(raw || '').trim();
    if (!text || text.length > 280) return false;
    const contact = contacts(w).find(p => p.id === id);
    if (!contact) return false;
    const reply = writeReply(w, contact, text, decision);
    append(w, contact, { mine: true, text });
    append(w, contact, { read: true, ...reply });
    return true;
  }

  NX.Theychat = { sync, contacts, weekly, threads, unread, read, send, replyPlan, notifyInjury };
})(globalThis.NX = globalThis.NX || {});
