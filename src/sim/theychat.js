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
    if(mail.personContact){const c=NX.PersonMail?.contact(w,mail.personContact);if(c){const {entity,kind,...contact}=c;return contact;}}
    const own = w.clubs[w.userClub];
    const p = w.players[mail.pid || mail.pids?.[0]];
    const other = w.clubs[mail.club || p?.club];
    const role = key => staffContact(w, own.staff?.[key]) || clubContact(own);
    if ((mail.type === 'bid' || mail.type === 'deal') && other && other.id !== own.id) return clubContact(other);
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

  const mailRead = mail => !!(mail.read || mail.done);
  const mailUnread = w => (w.inbox || []).filter(mail => !mailRead(mail)).length;

  function markMail(w, id) {
    const mail = (w.inbox || []).find(m => m.id === id);
    if (!mail || mailRead(mail)) return false;
    mail.read = true;
    sync(w);
    return true;
  }

  function acknowledgeMail(w, id) {
    const mail = (w.inbox || []).find(m => m.id === id);
    if (mail?.type !== 'info' || mail.done) return false;
    markMail(w, id);
    mail.done = true;
    return true;
  }

  function markAllMail(w) {
    let count = 0;
    for (const mail of w.inbox || []) {
      if (mailRead(mail)) continue;
      mail.read = true;
      count++;
    }
    if (count) sync(w);
    return count;
  }

  function sync(w) {
    const chat = state(w);
    const inbox = w.inbox || [];
    const indexed = new Map(inbox.map(m => [m.id, m]));
    for (const id of Object.keys(chat.seen)) if (!indexed.has(id)) delete chat.seen[id];
    for (const thread of Object.values(chat.threads)) {
      if (!thread.unread) continue;
      for (const msg of thread.messages) {
        const mail = indexed.get(msg.mailId);
        if (!msg.mine && !msg.read && mail && (msg.mirroredMail || msg.title) && mailRead(mail)) {
          msg.read = true;
          thread.unread--;
        }
      }
    }
    const incoming = [];
    for (const mail of inbox.slice().reverse()) {
      if (!mail.id || Object.hasOwn(chat.seen, mail.id)) continue;
      chat.seen[mail.id] = true;
      if (!mail.title && !mail.body) continue;
      const contact = sender(w, mail);
      const message = append(w, contact, { mailId: mail.id, title: mail.title, text: mail.body || '',
        year: mail.y ?? w.year, week: mail.wk ?? w.week, read: mailRead(mail), mirroredMail: true });
      if (!mailRead(mail)) incoming.push({ contact, message });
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

  function playerMood(w, p) {
    const relationship = NX.World2.edge(w, 'ME', p.id)?.v ?? 0;
    const ambition = p.ambition ?? 50;
    const starts = p.chatStarts?.club === p.club ? p.chatStarts.games : [];
    let withoutStart = 0;
    for (let i = starts.length - 1; i >= 0 && !starts[i]; i--) withoutStart++;
    const style = relationship >= 55 ? 'friendly' : relationship <= -15 || ambition >= 78 ? 'direct' : 'respectful';
    return { relationship, ambition, withoutStart, style, personality: p.personality || null };
  }

  function recordMatch(w, starters, weather) {
    if (w.mode === 'national' || !Array.isArray(starters)) return;
    const club = w.clubs[w.userClub], xi = new Set(starters);
    if (weather?.id) state(w).lastWeather = { week: timestamp(w), id: weather.id };
    for (const id of club.squad) {
      const p = w.players[id];
      if (!p || (!xi.has(id) && (p.injury > 0 || p.ban > 0))) continue;
      if (p.chatStarts?.club !== club.id) p.chatStarts = { club: club.id, games: [] };
      p.chatStarts.games.push(xi.has(id));
      if (p.chatStarts.games.length > 8) p.chatStarts.games.shift();
    }
  }

  function playerMessages(w, players) {
    const week = timestamp(w), chat = state(w);
    const cooling = p => w.year * 100 + w.week < (p.chatLastRequest || 0) + 4;
    const candidates = players.filter(p => !p.injury && !p.ban && !cooling(p))
      .map(p => ({ p, ...playerMood(w, p) })).filter(x => x.withoutStart >= 3)
      .sort((a, b) => b.withoutStart * 10 + b.ambition - b.relationship / 2 - (a.withoutStart * 10 + a.ambition - a.relationship / 2));
    const candidate = candidates.find(x => !x.p.listed && x.withoutStart >= 5 &&
      (x.ambition >= 68 || x.relationship <= -20) &&
      !w.inbox.some(m => m.def === 'transferRequest' && !m.done && m.pid === x.p.id));
    if (candidate) {
      const { p, style, withoutStart } = candidate;
      const text = style === 'friendly' ? `老板，想跟你私下聊聊。我有 ${withoutStart} 场没首发了，要是这儿没位置，能帮我找下一站吗？` :
        style === 'direct' ? `老板，我已经连续 ${withoutStart} 场没首发了。我现在需要比赛，请让我走吧。` :
          `经理，我连续 ${withoutStart} 场没有首发。如果短期内很难安排出场，希望俱乐部考虑让我转会。`;
      p.chatLastRequest = week;
      w.inbox.unshift({ id: 'playtime:' + p.id + ':' + week, type: 'event', def: 'transferRequest', pid: p.id,
        title: p.name + ' 请求转会', body: text, choices: ['同意挂牌', '暂时留队'], y: w.year, wk: w.week });
      return;
    }
    const frustrated = candidates.find(x => (x.p.morale ?? 70) < 58 || x.ambition >= 75);
    if (frustrated && w.week % 2 === 1) {
      const { p, style, withoutStart } = frustrated;
      p.chatLastRequest = week;
      const text = style === 'direct' ? `老板，我都 ${withoutStart} 场没首发了。给我个准话，我到底哪里没达到要求？` :
        style === 'friendly' ? `老板，能聊两句吗？我最近 ${withoutStart} 场没首发，想知道怎么把位置抢回来。` :
          `老板，我想请教一下。我已经 ${withoutStart} 场没首发了，您希望我重点改进什么？`;
      append(w, playerContact(w, p.id), { text });
      return;
    }
    if (w.week % 3 !== 1 || !players.length) return;
    const social = players.filter(p => !p.injury && playerMood(w, p).style === 'friendly');
    const pool = social.length ? social : players;
    const p = pool[NX.hashStr(w.seed + ':theychat:' + week) % pool.length];
    const sunny = chat.lastWeather?.week === week && chat.lastWeather.id === 'clear';
    const text = p.injury > 0 ? '老板，我还在恢复，队医说先别急着加量。' : social.length ?
      (sunny ? '老头儿，今天天气真好，要不要出去走走？' : '老板，今天训练完有空吗？要不要出去走两圈？') :
      (p.ambition >= 70 ? '老板，这周我想加练，有没有什么能让我离首发更近一点？' : '老板，我训练结束了。下次训练见！');
    append(w, playerContact(w, p.id), { text });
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
    playerMessages(w, players);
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
    const inbox = new Map((w.inbox || []).map(m => [m.id, m]));
    for (const m of thread.messages) {
      if (m.mine) continue;
      m.read = true;
      const source = (m.mirroredMail || m.title) && inbox.get(m.mailId);
      if (source) source.read = true;
    }
    return true;
  }

  function readAll(w) {
    let count = 0;
    for (const thread of threads(w)) {
      if (!thread.unread) continue;
      count += thread.unread;
      read(w, thread.contact.id);
    }
    return count;
  }

  const TOPICS = {
    repair: /别(?:再)?重复|别(?:老)?复读|别(?:老)?说一样|换个说法|换句话|答非所问|没回答我|你在重复/i,
    checkIn: /(?:今天|最近|这几天)?(?:你|感觉)(?:今天|最近|现在)?(?:怎么样|还好吗|如何)|^今天怎么样[？?。！!]*$/i,
    farewell: /再见|回头见|晚安|拜拜|先走|明天见|bye|good night/i,
    conflict: /你妈的|他妈的|傻[逼比]|滚开|闭嘴|idiot|fuck/i,
    greeting: /^(?:你好|您好|嗨|哈喽|早上好|早安|晚上好|在吗|老板好|hey|hello|hi)(?:啊|呀|啦|嘛|哥|教练|老板|[\s！!？?。])*$/i,
    apology: /对不起|道歉|抱歉|我的错|sorry/i,
    thanks: /谢谢|感谢|辛苦了|干得好|thank|well done/i,
    wage: /加薪|涨薪|薪水|薪资|工资|周薪|续约|合同|salary|wage|renew/i,
    injury: /受伤|伤病|伤势|复出|恢复|康复|队医|能.{0,3}上场|injur|recover/i,
    minutes: /为什么|凭什么|质问|首发|替补|上场|出场|轮换|板凳|minutes|lineup|bench/i,
    scout: /球探|人选|球员推荐|补强|签谁|签下|帮我关注|找(?:个|一名|一位)|scout|recruit/i,
    transfer: /转会|租借|报价|买入|卖掉|挂牌|让我走|离队|transfer|loan|bid/i,
    social: /走走|散步|走两圈|喝咖啡|吃饭|天气|出去|walk|coffee/i,
    tactics: /训练|战术|怎么踢|逼抢|对手|下一场|比赛|定位球|压迫|tactic|training/i,
  };
  const STYLES = ['direct', 'calm', 'tense'];
  const pendingRaise = (w, pid) => (w.inbox || []).find(m => m.type === 'event' && m.def === 'raise' && m.pid === pid && !m.done);
  const lower = x => String(x || '').toLowerCase();

  function context(w, contact, text, excludeId) {
    const club = w.clubs[w.userClub];
    const ownPlayers = club.squad.map(id => w.players[id]).filter(Boolean);
    const player = contact.group === 'player' ? w.players[contact.id.slice(7)] :
      ownPlayers.find(p => [p.name, p.short, p.latin].some(name => name && lower(text).includes(lower(name))));
    const sameClub = player?.club === club.id && contact.club === club.id &&
      (contact.group === 'player' || contact.group === 'staff' || contact.group === 'scout');
    const thread = state(w).threads[contact.id];
    const recent = (thread?.messages || []).filter(m => m.id !== excludeId).slice(-10).map(m => ({ speaker: m.mine ? '老板' : contact.name, text: [m.title, m.text].filter(Boolean).join('：').slice(0, 280) }));
    const direct = Object.keys(TOPICS).find(key => TOPICS[key].test(text));
    const previous = recent.slice().reverse().filter(item => item.speaker === '老板')
      .map(item => Object.keys(TOPICS).find(key => TOPICS[key].test(item.text)))
      .find(key => key && !['greeting', 'farewell', 'thanks', 'apology', 'conflict'].includes(key));
    const topic = direct || (/那|呢|可以吗|行吗|怎么样|怎么说|多久|然后|为什么/.test(text) ? previous : null) || 'general';
    const repeated = recent.filter(item => item.speaker === '老板' && lower(item.text) === lower(text)).length;
    return { club, ownPlayers, player, sameClub, recent, topic, repeated };
  }

  const cleanReply = text => String(text || '').normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]/gu, '');
  function repeatsReply(history, text) {
    const next = cleanReply(text);
    if (!next) return false;
    const pairs = line => new Set(Array.from({ length: line.length - 1 }, (_, i) => line.slice(i, i + 2)));
    return history.some(line => {
      const prior = cleanReply(line);
      if (prior === next) return true;
      if (Math.min(prior.length, next.length) < 14) return false;
      const a = pairs(prior), b = pairs(next);
      let shared = 0;
      for (const pair of a) if (b.has(pair)) shared++;
      return (2 * shared) / (a.size + b.size) >= .85;
    });
  }
  function lastReplies(w, id) {
    return (state(w).threads[id]?.messages || []).filter(m => !m.mine && !m.title).slice(-5).map(m => m.text);
  }

  function replyPlan(w, id, text) {
    const contact = contacts(w).find(p => p.id === id);
    if (!contact) return null;
    const { club, player, sameClub, recent, topic } = context(w, contact, text);
    const identity = NX.Social.contactProfile(w, contact);
    const intent = NX.Social.classify(text, recent.filter(m => m.speaker === '老板'));
    const previousReplies = lastReplies(w, id);
    const coachHistory = recent.filter(m => m.speaker === '老板').slice(-4);
    const lastMessage = state(w).threads[id]?.messages.at(-1);
    const lastAnswer = lastMessage?.generated && !lastMessage.title && !repeatsReply(previousReplies.slice(0, -1), lastMessage.text) ? lastMessage.text : null;
    const related = sameClub ? (w.inbox || []).find(m => m.pid === player.id && !m.done) : null;
    const fixture = NX.Life.upcoming(w).find(f => f.week >= w.week);
    return { contact: contact.name, role: contact.role, team: w.clubs[contact.club]?.name, managerTeam: club.name,
      matchWeek: w.week, nextOpponent: fixture ? w.clubs[fixture.home === club.id ? fixture.away : fixture.home]?.name : null,
      identity, intent, recent: intent === 'language' ? coachHistory.slice(-1) : coachHistory,
      lastAnswer: topic === 'repair' || intent === 'language' ? null : lastAnswer, text, previousReplies,
      mail: related ? { subject: related.title, body: related.body?.slice(0, 450) } : null,
      player: sameClub ? { name: player.name, position: NX.M.POS_CN[player.pos], injuredWeeks: player.injury || 0, suspension: player.ban || 0,
        morale: player.morale ?? 70, appearances: player.stats?.apps ?? 0, startsNext: club.lineup?.slots?.includes(player.id) ?? false,
        weeklyWage: player.wage, ...playerMood(w, player), wageDiscussion: !!pendingRaise(w, player.id) } : null };
  }

  function writeReply(w, contact, text, decision, excludeId) {
    const { club, ownPlayers, player: p, sameClub, topic, repeated } = context(w, contact, text, excludeId);
    const selected = topic === 'general' && Object.hasOwn(TOPICS, decision?.topic) ? decision.topic : topic;
    const mood = sameClub ? playerMood(w, p) : null;
    const tone = STYLES.includes(decision?.tone) ? decision.tone : mood?.style === 'friendly' ? 'calm' : mood?.style === 'direct' ? 'tense' : 'direct';
    const isPlayer = contact.group === 'player';
    const subject = isPlayer ? '我' : p?.name;
    const mail = sameClub ? pendingRaise(w, p.id) : null;
    const friendly = mood?.style === 'friendly';
    const direct = mood?.style === 'direct';
    const next = NX.Life.upcoming(w).find(f => f.week >= w.week);
    const opponent = next && w.clubs[next.home === club.id ? next.away : next.home];
    const pick = (...options) => options[(NX.hashStr(w.seed + contact.id + text + w.week) + repeated) % options.length];
    if (selected === 'repair') return { text: pick('刚才绕回老话了。你可以问我具体的训练安排，我会直接回答。', '明白，刚才我答偏了。我们接着聊，你最想问我哪件事？') };
    if (selected === 'checkIn' && sameClub && isPlayer) return { text: p.injury > 0
      ? `我还在康复，队医预计还需要 ${p.injury} 周。谢谢你来问。`
      : (p.morale ?? 70) < 55 ? '坦白说我最近有点低落。和你聊一聊会有帮助。' : pick('我今天状态不错，谢谢你问。你那边怎么样？', '挺好的，老板。刚歇了一会儿，现在精神多了。') };
    if (selected === 'greeting') return { text: isPlayer
      ? friendly ? pick('嗨老板，我刚到训练场。今天找我是聊比赛，还是随便聊聊？', '在呢，老头儿。你也刚到？')
        : direct ? '在。老板，你想聊训练还是我的位置？' : pick('老板好，我在。找我有什么事？', '你好老板，我刚结束训练。怎么了？')
      : `你好，我是${contact.name}。${contact.group === 'scout' ? '要我看哪个位置？' : '今天想谈哪件事？'}` };
    if (selected === 'farewell') return { text: friendly ? pick('好嘞，下次训练见！', '回头见，老板。') : direct ? '行。训练场见。' : '好的，教练。回头见。' };
    if (selected === 'conflict') return { text: direct ? '这种说法我不接受。对我的表现有意见，请说是哪场、哪件事。'
      : friendly ? '等一下，你听起来很生气。先停一停，告诉我到底出什么事了？' : '我们好好说。你是在说我的出场、训练，还是别的事？' };
    if (selected === 'apology') return { text: direct ? '我听到了。事情说清楚就行，接下来把决定讲明白。' : '好，我们从头说。你最想解决什么？' };
    if (selected === 'thanks') return { text: friendly ? '小事，老板。我也想把这赛季踢好。' : '谢谢。接下来我会准备好训练和比赛。' };
    if (selected === 'tactics' && sameClub) return { text: p.injury > 0 ? `我还要恢复 ${p.injury} 周，这段时间适合先做低强度项目。`
      : `${opponent ? '下一场对' + opponent.name + '。' : '赛程还没排定。'}${({'G':'我会先练出击和接高球。','D':'我会练防线站位和第一脚出球。','M':'我想多练接球转身和向前找人。','A':'我会练无球前插和最后一脚。'})[NX.M.FAMILY[p.pos]] || '我会按我的位置来练。'}` };
    let body;
    if (selected === 'tactics' && contact.group === 'staff' && contact.club === club.id) {
      const role = w.staff[contact.id.slice(6)]?.role;
      const message = {
        head: '我建议先做低强度恢复，再把主力和替补分组练转身出球。伤员单独安排。',
        fitness: '先看今天的负荷。上场时间长的先恢复，没踢够时间的补一组强度。',
        doctor: '我先复查伤员，能否回到合练由恢复状态决定。',
        analyst: '我会先把训练里丢球的几个场景标出来，明天可以对着看。',
      };
      if (message[role]) return { text: message[role] };
    }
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
    } else if (selected === 'social' && sameClub && isPlayer) {
      return { text: mood.style === 'friendly' ? '好啊老板，训练结束叫我，我先去换鞋。' : mood.style === 'direct' ? '我先把训练练完。真有空的话再约。' : '谢谢老板，等训练结束有空的话我们聊聊。' };
    } else if (selected === 'transfer') {
      const request = sameClub && (w.inbox || []).find(m => !m.done && m.def === 'transferRequest' && m.pid === p.id);
      if (request) return { text: mood.style === 'direct' ? '我的想法很明确，还是希望你考虑挂牌。' : '谢谢你愿意谈这件事，我的请求还在收件箱。', mailId: request.id };
      const proposal = (w.inbox || []).find(m => !m.done && (m.type === 'bid' || m.type === 'offer') &&
        (m.club === contact.club || sameClub && m.pid === p.id));
      if (proposal) return { text: `这笔交易还在等待处理：${proposal.title}。可以看原邮件里的条件。`, mailId: proposal.id };
    }
    if (!body) {
      if (sameClub && isPlayer) {
        if (repeated) return { text: `你又提到「${text.slice(0, 24)}」。${mood.withoutStart >= 3 ? '你是在问我最近为什么没首发吗？' : '你能告诉我指的是哪场比赛或训练吗？'}` };
        const moodLine = p.injury > 0 ? `我这周主要在康复，还要 ${p.injury} 周。`
          : mood.withoutStart >= 3 ? `我更在意的是已经 ${mood.withoutStart} 场没首发了。`
          : opponent ? `我最近在准备对${opponent.name}的比赛。` : '我这几天主要在做赛季准备。';
        return { text: pick(
          `你说的「${text.slice(0, 24)}」具体指什么？${moodLine}`,
          `${moodLine}如果你指的是「${text.slice(0, 24)}」，能说一下你希望我怎么做吗？`) };
      }
      if (contact.group === 'scout') return { text: '我得先知道你要补的具体位置、预算和阵容角色。边锋、后腰还是中卫？' };
      if (contact.club !== club.id) return { text: selected === 'transfer' ? '如果要谈具体转会或租借，请从球员资料发正式邮件。转会部门会按条款回复。'
        : `${w.clubs[contact.club]?.name || contact.name}这边想确认一下：你是来谈球员、下场比赛，还是其他事务？` };
      return { text: opponent ? `我可以先整理对${opponent.name}的赛前报告。你想了解对手、球员状态还是训练安排？`
        : '你想先处理阵容、伤员还是俱乐部预算？告诉我重点，我可以从球队现状分析。' };
    }
    const prefix = tone === 'calm' ? '我明白你的意思。' : tone === 'tense' && isPlayer ? '老板，我想把这件事说清楚。' : '';
    return { text: prefix + body, mailId: selected === 'wage' ? mail?.id : undefined };
  }

  function notifyInjury(w, p) {
    if (w.mode === 'national' || p.club !== w.userClub || !p.injury) return;
    append(w, playerContact(w, p.id), { title: '赛后伤情', text: `老板，我刚收到队医的评估，预计要缺阵 ${p.injury} 周。我会按安排恢复。` });
  }

  function recordSend(w, id, raw) {
    const text = String(raw || '').trim();
    if (!text || text.length > 280) return null;
    const contact = contacts(w).find(p => p.id === id);
    if (!contact || !NX.Social.canSend(w, contact, text)) return null;
    const recent = context(w, contact, text).recent.filter(m => m.speaker === '老板');
    const social = NX.Social.interact(w, contact, text, recent);
    return append(w, contact, { mine: true, text, social });
  }

  function completeReply(w, id, sent, decision, options = {}) {
    const thread = state(w).threads[id];
    if (!thread || !sent || !thread.messages.includes(sent) || sent.answered) return false;
    const boundary = NX.Social.boundaryReply(w, thread.contact, sent.social);
    const reply = boundary ? { text: boundary } : writeReply(w, thread.contact, sent.text, decision, sent.id);
    const original = typeof decision?.response === 'string' ? decision.response.trim() : '';
    const previous = lastReplies(w, id);
    if (!boundary && original.length >= 4 && original.length <= 360 && /[\p{Script=Han}]/u.test(original) && !repeatsReply([sent.text, ...previous], original) && !/(?:我已|已经).{0,8}(签约|交易|续约|批准)|操作已完成/.test(original)) {
      reply.text = original;
      reply.generated = true;
    }
    sent.answered = true;
    sent.replyGenerated = !!reply.generated;
    append(w, thread.contact, { read: options.read !== false, ...reply });
    return true;
  }

  function send(w, id, raw, decision) {
    return completeReply(w, id, recordSend(w, id, raw), decision);
  }

  function notifyStaff(w,sid,text){const c=staffContact(w,sid);if(c&&c.club===w.userClub)append(w,c,{mine:false,text:String(text),read:false});}
  function notifyPlayer(w,pid,text){const c=playerContact(w,pid);if(c&&c.club===w.userClub)append(w,c,{mine:false,text:String(text),read:false});}
  NX.Theychat = { sender, notifyPlayer, notifyStaff, sync, contacts, weekly, threads, unread, read, readAll, mailRead, mailUnread, markMail, markAllMail, acknowledgeMail, recordSend, completeReply, send, replyPlan, repeatsReply, notifyInjury, recordMatch, playerMood };
})(globalThis.NX = globalThis.NX || {});

