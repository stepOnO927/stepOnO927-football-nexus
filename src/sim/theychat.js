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
    const starts = p.chatStarts?.club === p.club && p.chatStarts.v===2 && Array.isArray(p.chatStarts.games) ? p.chatStarts.games : [];
    let withoutStart = 0;
    for(let i=starts.length-1;i>=0&&starts[i].started===false&&starts[i].minutes<60;i--)withoutStart++;
    const verifiedGames=starts.filter(x=>typeof x.started==='boolean').length;
    const recentStarts=starts.filter(x=>x.started===true).length,recentMinutes=starts.reduce((n,x)=>n+(x.minutes||0),0);
    const style = relationship >= 55 ? 'friendly' : relationship <= -15 || ambition >= 78 ? 'direct' : 'respectful';
    return { relationship, ambition, withoutStart, verifiedGames, recentStarts, recentMinutes, style, personality: p.personality || null };
  }

  function recordMatch(w, starters, weather, evidence={}) {
    if (w.mode === 'national' || !Array.isArray(starters)) return;
    const club=w.clubs[w.userClub],known=new Set([...club.squad,...(club.youth||[])].map(String));
    const pid=x=>typeof x==='object'&&x!==null?x.pid??x.ref?.id??x.id:x;
    const normalize=x=>{const id=String(pid(x));if(known.has(id))return id;const m=id.match(/^m[01]_(.+)$/);return m&&known.has(m[1])?m[1]:null;};
    const xi=new Set(starters.map(normalize).filter(Boolean)),complete=xi.size===11;
    const played=new Map((evidence.stats||[]).map(ps=>[normalize(ps.pid),Math.max(0,Number(ps.st?.mins)||0)]).filter(([id])=>id));
    if(weather?.id)state(w).lastWeather={week:timestamp(w),id:weather.id};
    for(const id of club.squad){
      const p=w.players[id];if(!p)continue;
      const start=xi.has(String(id)),minutes=played.get(String(id))||0;
      // Do not infer a benching from missing or incomplete match metadata.
      const available=!(p.injury>0||p.ban>0||evidence.unavailable?.includes(id));
      if(!start&&!minutes&&!available)continue;
      if(p.chatStarts?.club!==club.id||p.chatStarts.v!==2)p.chatStarts={v:2,club:club.id,games:[]};
      const games=p.chatStarts.games,key=evidence.key||null;
      if(key&&games.some(g=>g.key===key))continue;
      games.push({key,started:start?true:complete?false:null,minutes});
      if(games.length>8)games.shift();
    }
  }
  function groundedPlaytime(w,p,text){
    if(!p)return true;
    const s=String(text||'');
    if(!/(?:没(?:有|打过|打)?|未(?:能)?|不曾|无法).{0,5}(?:首发|上场|出场)|(?:首发|上场|出场).{0,4}(?:机会|次数).{0,4}(?:很少|不足|太少)/.test(s))return true;
    const mood=playerMood(w,p),n=s.match(/(?:连续|已经|最近|有|都)?\s*([0-9]+|[一二两三四五六七八九十]+)\s*场.{0,8}(?:没|未|不曾)/);
    const cn={一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
    if(n){const count=Number(n[1])||cn[n[1]];return !!count&&count<=mood.withoutStart;}
    // Queries, future plans and genuine injuries are not factual claims of past benching.
    if(/[？?]|希望|想要|接下来|下场|下周|伤|停赛|恢复/.test(s))return true;
    return mood.withoutStart>0;
  }
  function repairPlaytime(w,legacyRequests=true){
    for(const p of Object.values(w.players))if(p.chatStarts&&p.chatStarts.v!==2)delete p.chatStarts;
    if(legacyRequests)for(const m of w.inbox||[])if(!m.done&&m.playtimeEvidence?.v!==2&&m.def==='transferRequest'&&String(m.id).startsWith('playtime:')&&w.players[m.pid]&&playerMood(w,w.players[m.pid]).withoutStart<5){m.done=true;m.read=true;m.body+='（旧版首发记录不足，已撤销此项请求；不影响球员关系。）';m.choice=null;}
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
        playtimeEvidence:{v:2,club:p.club,count:withoutStart,at:week},title: p.name + ' 请求转会', body: text, choices: ['同意挂牌', '暂时留队'], y: w.year, wk: w.week });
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
      (p.ambition >= 70 && playerMood(w,p).withoutStart>0 ? '老板，这周我想加练，有没有什么能让我离首发更近一点？' : '老板，我训练结束了。下次训练见！');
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
    minutes: /首发|替补|上场|出场|轮换|板凳|minutes|lineup|bench/i,
    scout: /球探|人选|球员推荐|补强|签谁|签下|帮我关注|找(?:个|一名|一位)|scout|recruit/i,
    transfer: /转会|租借|报价|买入|卖掉|挂牌|让我走|离队|transfer|loan|bid/i,
    social: /走走|散步|走两圈|喝咖啡|吃饭|出去|walk|coffee/i,
    opinion: /评价|看法|怎么看|你觉得|你认为|怎么看待|欣赏|喜欢谁|偶像|最强|世界最佳|opinion|think of/i,
    personal: /女朋友|男朋友|恋爱|结婚|感情|家庭|父母|对象|隐私|私生活|单身/i,
    hobby: /兴趣|爱好|音乐|歌曲|电影|动漫|游戏|书籍|阅读|休闲|hobby|music|movie/i,
    lifestyle: /天气|旅行|旅游|食物|喜欢吃|睡眠|休息|放假|周末|衣服|香水|汽车|车子|生活|美食/i,
    tactics: /训练|战术|怎么踢|逼抢|对手|下一场|比赛|定位球|压迫|tactic|training/i,
  };
  // Shared final-message boundary for chat, letters, press and saved model output.
  const analysisPattern=/(?:当前(?:游戏|角色|任务|人设)|游戏数据和角色设定|角色设定|角色(?:身份|背景|性格)数据|角色说明|我的角色是|我扮演的是|背景资料|我应该如何回答|根据.{0,18}(?:角色设定|性格数据|当前游戏数据)|(?:我|模型)(?:应该|需要|必须|要)(?:先)?(?:理解|分析|判断|思考|回复|回应|回答).{0,50}(?:用户|玩家|当前角色|设定|问题|这条消息|对话历史)|(?:用户|玩家)(?:问|说|希望|提到|要求|输入)|(?:老板问过|用户的问题|本轮消息|上一轮输出|回答策略|回复思路|分析过程|思考过程|内部推理|角色扮演指令|不能偏离当前话题|以.{0,12}身份回答|需要用.{0,12}口吻|保持简短.{0,8}回应|性格数据都显示)|(?:首先.{0,10}我理解|考虑到.{0,25}对话历史)|\b(?:chain of thought|reasoning process|as an ai|system prompt|the user asked|I need to respond|I should answer)\b)/iu;
  function cleanDialogue(raw,max=360){
    if(typeof raw!=='string')return null;
    let s=raw.replace(/<think\b[^>]*>[\s\S]*?<\/think\s*>/gi,'').replace(/<(?:analysis|reasoning)\b[^>]*>[\s\S]*?<\/(?:analysis|reasoning)\s*>/gi,'').replace(/\[(?:think|analysis|reasoning)\][\s\S]*?\[\/(?:think|analysis|reasoning)\]/gi,'').trim();
    // Only a clearly delimited final part may survive explicit analysis markup.
    if(/^\s*(?:analysis|思考(?:过程)?|推理(?:过程)?)[：:]/i.test(s)){const parts=s.split(/(?:^|\n)\s*(?:final(?: answer)?|最终(?:回复|回答))[：:]\s*/i);if(parts.length<2)return null;s=parts.at(-1).trim();}
    s=s.replace(/^\s*(?:<final>|\[final\])\s*/i,'').replace(/\s*(?:<\/final>|\[\/final\])\s*$/i,'').replace(/^\s*(?:最终回复|最终回答|角色对白|回复)[：:]\s*/,'').trim();
    if(/^["“][\s\S]*["”]$/.test(s))s=s.slice(1,-1).trim();
    if(s.length<2||s.length>max||/<\/?(?:think|analysis|reasoning|final)\b|\[(?:\/?(?:analysis|think|reasoning))\]|<\|(?:im_start|im_end|channel|message|analysis)\|>|^\s*(?:analysis|reasoning|思考过程|分析|推理)[：:]|^\s*[\[{]|^```/i.test(s)||analysisPattern.test(s))return null;
    return s;
  }
  function safeHistoryText(m){if(!m||m.filtered||typeof m.text!=='string')return '';if(m.mine||m.title||!m.generated)return m.text;return cleanDialogue(m.text)||'';}
  function sanitizeExisting(w){
    const placeholder='[旧模型异常回复已隐藏，请重新提问。]';
    let count=0;
    for(const thread of Object.values(w.theychat?.threads||{}))for(const m of thread.messages||[]){if(m.mine||m.title||!m.generated)continue;const clean=cleanDialogue(m.text);if(clean!==m.text){m.text=clean||placeholder;if(!clean){m.generated=false;m.filtered=true;}count++;}}
    for(const l of w.personMail?.letters||[]){if(!l.response||!l.engine||l.engine==='游戏内人物决策'||l.engine==='旧模型回复已过滤')continue;const clean=cleanDialogue(l.response,800);if(clean!==l.response){l.response=clean||placeholder;if(!clean)l.engine='旧模型回复已过滤';for(const mail of w.inbox||[])if(mail.personMail===l.id)mail.body=l.response;for(const thread of Object.values(w.theychat?.threads||{}))for(const m of thread.messages||[])if(m.mailId?.startsWith('person-mail:'+l.id))m.text=l.response;count++;}}
    for(const mail of w.inbox||[])if(mail.aiVoice&&!cleanDialogue(mail.aiVoice.text)){delete mail.aiVoice;count++;}
    return count;
  }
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
    const recent = (thread?.messages || []).filter(m => m.id !== excludeId).slice(-14).map(m => ({ speaker: m.mine ? '老板' : contact.name, text: [m.title, safeHistoryText(m)].filter(Boolean).join('：').slice(0, 280) })).filter(m=>m.text);
    const direct = Object.keys(TOPICS).find(key => TOPICS[key].test(text));
    const previous = recent.slice().reverse().filter(item => item.speaker === '老板')
      .map(item => Object.keys(TOPICS).find(key => TOPICS[key].test(item.text)))
      .find(key => key && !['greeting', 'farewell', 'thanks', 'apology', 'conflict'].includes(key));
    const topic = direct || (/那|呢|可以吗|行吗|怎么样|怎么说|多久|然后|为什么/.test(text) ? previous : null) || 'general';
    const repeated = recent.filter(item => item.speaker === '老板' && lower(item.text) === lower(text)).length;
    return { club, ownPlayers, player, sameClub, recent, topic, repeated };
  }

  function namedFacts(w,text,recent=[]){
    const q=String(text||'').normalize('NFKC').toLowerCase();
    const follow=/^(?:那|他|她|它|还有|然后|为什么|怎么样|如何|呢|是吗|真的吗|还有呢)[^，。！？?]{0,16}[？?。！!]*$/.test(q.trim());
    const lines=follow?[q,...recent.filter(m=>m.speaker==='老板').slice(-2).map(m=>String(m.text).toLowerCase())]:[q];
    const match=(name,line)=>{name=String(name||'').normalize('NFKC').toLowerCase().trim();if(name.length<2)return false;if(/^[a-z][a-z .'-]+$/i.test(name)){const idx=line.indexOf(name);return idx>=0&&!/[a-z]/i.test(line[idx-1]||'')&&!/[a-z]/i.test(line[idx+name.length]||'');}return line.includes(name);};
    const found=[];for(const p of Object.values(w.players||{})){if(p.retired)continue;const aliases=[p.name,p.short,p.latin];if(p.name?.includes('·'))aliases.push(p.name.split('·').at(-1));if(p.latin)aliases.push(p.latin.split(/\s+/).at(-1));if(lines.some(l=>aliases.some(n=>match(n,l))))found.push(p);}
    found.sort((a,b)=>Number(b.real)-Number(a.real)||b.ovr-a.ovr);
    const seen=new Set();return found.filter(p=>{const k=p.person||p.name;if(seen.has(k))return false;seen.add(k);return true;}).slice(0,5).map(p=>({name:p.name,latin:p.latin||null,team:w.clubs[p.club]?.name||'自由身',pos:NX.M.POS_CN[p.pos]||p.pos,rating:p.ovr,age:p.age,appearances:p.stats?.apps||0,goals:p.stats?.goals||0,assists:p.stats?.assists||0}));
  }
  function conversationHistory(w,id){
    const rows=(state(w).threads[id]?.messages||[]).filter(m=>!m.title).slice(-18),turns=[];
    for(const m of rows){if(m.mine)turns.push({body:m.text});else if(turns.length&&!turns.at(-1).response){const safe=safeHistoryText(m);if(safe&&!m.filtered)turns.at(-1).response=safe;}}
    return turns.slice(-6);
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
    return (state(w).threads[id]?.messages || []).filter(m => !m.mine && !m.title&&!m.filtered).slice(-5).map(safeHistoryText).filter(Boolean);
  }

  function leisureProfile(w,contact){
    const choose=(key,options)=>options[NX.hashStr(w.seed+':'+contact.id+':'+key)%options.length];
    return {music:choose('music',['爵士','嘻哈','摇滚','拉丁音乐','古典音乐','电子音乐']),film:choose('film',['悬疑片','喜剧片','科幻片','纪录片','运动电影']),food:choose('food',['意面','烤鱼','牛排','米饭配蔬菜','烤鸡']),activity:choose('activity',['看电影','听音乐','阅读','散步','打游戏']),travel:choose('travel',['海边','山区','历史古城','安静的小镇'])};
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
    const lastAnswer = lastMessage?.generated&&!lastMessage.title&&!repeatsReply(previousReplies.slice(0,-1),lastMessage.text)?cleanDialogue(lastMessage.text):null;
    const related = sameClub ? (w.inbox || []).find(m => m.pid === player.id && !m.done) : null;
    const fixture = NX.Life.upcoming(w).find(f => f.week >= w.week);
    const contactClub=w.clubs[contact.club],selfPlayer=contact.group==='player'?player:null,staff=contact.id.startsWith('staff:')?w.staff[contact.id.slice(6)]:null;
    return { contact: contact.name, role: contact.role, team: w.clubs[contact.club]?.name, managerTeam: club.name,
      matchWeek: w.week, nextOpponent: fixture ? w.clubs[fixture.home === club.id ? fixture.away : fixture.home]?.name : null,
      identity, fictionalLeisurePreferences:leisureProfile(w,contact), intent, history:conversationHistory(w,id), namedFootballFacts:namedFacts(w,text,recent),recent: intent === 'language' ? coachHistory.slice(-1) : coachHistory,
      lastAnswer: topic === 'repair' || intent === 'language' ? null : lastAnswer, text, previousReplies,
      mail: related ? { subject: related.title, body: related.body?.slice(0, 450) } : null,
      player: selfPlayer ? { name: selfPlayer.name, position: NX.M.POS_CN[selfPlayer.pos], age:selfPlayer.age,rating:selfPlayer.ovr,injuredWeeks: selfPlayer.injury || 0, suspension: selfPlayer.ban || 0,
        morale: selfPlayer.morale ?? 70, appearances: selfPlayer.stats?.apps ?? 0, goals:selfPlayer.stats?.goals||0,startsNext: contactClub?.lineup?.slots?.includes(selfPlayer.id) ?? false,
        simulatedLanguage:contactClub?{first:NX.Crossroads.native(selfPlayer),team:NX.Crossroads.target(contactClub),understanding:NX.Crossroads.level(selfPlayer,NX.Crossroads.target(contactClub))}:null,
        clubMemories:selfPlayer.clubMemories?.slice(0,4),trainingPartner:w.players[selfPlayer.mate]?.name,mentor:w.players[selfPlayer.mentor]?.name,development:selfPlayer.pathway,rolePromise:selfPlayer.rolePromise,weeklyWage: selfPlayer.wage, ...playerMood(w, selfPlayer), wageDiscussion: sameClub&&!!pendingRaise(w, selfPlayer.id) } : null,staff:staff?{name:staff.name,role:contact.role,rating:staff.rating,satisfaction:staff.satisfaction}:null };
  }

  function writeReply(w, contact, text, decision, excludeId) {
    const { club, ownPlayers, player: p, sameClub, topic, repeated,recent } = context(w, contact, text, excludeId);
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
    const references=namedFacts(w,text,recent).filter(x=>x.name!==contact.name);
    // Public football references and everyday topics remain conversational, not a training-form questionnaire.
    if(references.length&&['general','opinion','tactics','checkIn'].includes(selected)){
      const x=references[0];return {text: x.rating>=85?pick(x.name+'确实很有实力，踢'+x.pos+'时尤其值得研究。我很尊重这样的球员。',x.name+'是很难对付的球员。如果有机会对阵，我会认真准备。'):pick(x.name+'在'+x.team+'踢'+x.pos+'。我觉得评价球员还是得看实际表现。',x.name+'有自己的特点，单看名气不够，还得看场上发挥。')};
    }
    if(selected==='personal')return {text:pick('这部分我想保留一点私人空间，老板。你是想了解我平时的生活吗？','私生活我暂时不太想公开谈，不过我们可以聊聊别的。')};
    if(selected==='hobby'){const h=leisureProfile(w,contact);if(/音乐|歌曲|music/i.test(text))return {text:'我比较喜欢'+h.music+'，平时听起来挺放松的。你呢？'};if(/电影|movie/i.test(text))return {text:'我比较喜欢'+h.film+'，有空会找一部看看。'};return {text:'休息的时候我喜欢'+h.activity+'，感觉很解压。'};}
    if(selected==='lifestyle'){const h=leisureProfile(w,contact);if(/食物|喜欢吃|美食/i.test(text))return {text:'我挺喜欢'+h.food+'的，休息的时候会吃一些。'};if(/旅行|旅游/i.test(text))return {text:'有假期的话，我挺想去'+h.travel+'放松几天。'};return {text:pick('休息日我喜欢'+h.activity+'，换换心情。','偶尔放松一下也不错。你自己是怎么安排的？')};}
    if(selected==='opinion')return {text:pick('我愿意聊这个，我觉得要看具体情况。你更在意哪一点？','我的看法是先看表现，别只看名声。你怎么看？')};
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
        if(repeated)return {text:'我可能还没抓住你的意思，换个角度说说吧，我会听。'};
        return { text: pick(
          '老板，我愿意聊这个。你说的是哪一方面？',
          '我没完全听懂你的意思，你能再说具体一点吗？') };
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
    const original = cleanDialogue(decision?.response)||'';
    const previous = lastReplies(w, id);
    if (!boundary && original.length >= 2 && original.length <= 360 && /[\p{Script=Han}]/u.test(original) && !repeatsReply([sent.text,...(original.length>=8?previous:[])], original) && !/(?:我已|已经).{0,8}(签约|交易|续约|批准)|操作已完成/.test(original) && (!id.startsWith('player:')||!w.players[id.slice(7)]||groundedPlaytime(w,w.players[id.slice(7)],original))) {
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
  NX.Theychat = { sender, notifyPlayer, notifyStaff, sync, contacts, weekly, threads, unread, read, readAll, mailRead, mailUnread, markMail, markAllMail, acknowledgeMail, recordSend, completeReply, send, replyPlan, repeatsReply, cleanDialogue,sanitizeExisting,namedFacts,fallbackReply:(w,c,text)=>writeReply(w,c,text,null).text, notifyInjury, recordMatch, playerMood, groundedPlaytime, repairPlaytime };
})(globalThis.NX = globalThis.NX || {});

