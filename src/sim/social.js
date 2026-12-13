// Conversation outcomes are game rules. Model text cannot approve transactions or modify saves.
(function (NX) {
  'use strict';
  const clamp = NX.U.clamp;
  const clock = w => NX.Deals.stamp(w);
  const fresh = () => ({ trust: 0, pressure: 0, blockedUntil: 0, last: -1, repeated: 0, staff: [] });
  const state = w => w.social ||= { people: {}, diplomacy: {}, room: null };
  const profileFor = (w, id) => state(w).people[id] ||= fresh();
  const isDelegate = (w, person) => person.club && person.club !== w.userClub && /^(rep|owner):/.test(person.id);

  // Labeled short exchanges used to fit a character n-gram intent classifier.
  const labels = {
    apology: ['刚才我说重了', '是我误会你了', '抱歉 我收回那句话', '我刚才的态度不好', '对不起给你添麻烦了', '我向你道歉', '是我太冲动了'],
    support: ['辛苦你了我看得见', '今天发挥得不错', '我相信你能做好', '好好恢复我们会支持你', '谢谢你的努力', '谢谢你为球队付出', '你最近进步很大'],
    demand: ['你必须给我一个解释', '你到底在干嘛', '别再找借口了', '我对你的表现很不满意', '这个结果我接受不了', '你给我认真点'],
    negotiate: ['可以谈谈转会费吗', '租借条款是什么', '报价能低一点吗', '我们愿意谈工资', '合同还有几年', '想了解转会条件'],
    smalltalk: ['你好今天怎么样', '最近还好吗', '今天过得怎么样', '周末休息得好吗', '你在忙什么', '晚上好'],
  };
  const normalize = text => String(text || '').normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu, '');
  function grams(value) {
    const chars = Array.from(normalize(value));
    return new Set(chars.slice(1).map((ch, i) => chars[i] + ch));
  }

  function train(examples) {
    return Object.entries(examples).map(([name, samples]) => {
      const features = new Map();
      for (const sample of samples) for (const token of grams(sample)) features.set(token, (features.get(token) || 0) + 1);
      return { name, features };
    });
  }
  const cues = train(labels);
  function classify(raw, history = []) {
    const text = normalize(raw);
    const previous = normalize(history.at(-1)?.text);
    if (/^(?:能|可以|会)?(?:说|讲|用|改用|换成)?(?:普通话|中文|汉语|chinese)(?:回复|回答|说话)?(?:吗|嘛|吧|行吗)?$|能.{0,3}(?:说|讲|用)中文/.test(text) ||
      /^(?:能吗|可以吗|会吗|行吗|能不能)$/.test(text) && /中文|汉语|普通话/.test(previous)) return 'language';
    if (/去你妈|你妈的|他妈的|傻[逼比]|滚蛋|滚开|废物|fuckyou|idiot/.test(text)) return 'insult';
    if (/^别(?:老|再)?(?:重复|复读)|答非所问|换个说法/.test(text)) return 'repair';
    if (/对不起|抱歉|道歉|我说重了|我收回/.test(text)) return 'apology';
    const tokens = grams(text);
    const scores = cues.map(row => ({ name: row.name, score: [...tokens].reduce((sum, token) => sum + Math.sqrt(row.features.get(token) || 0), 0) }))
      .sort((a, b) => b.score - a.score);
    const [first, second] = scores;
    return first.score >= 2.5 && first.score >= second.score * 1.45 ? first.name : 'neutral';
  }

  function contactProfile(w, person) {
    const linked = isDelegate(w, person);
    const existing = linked ? w.social?.diplomacy[person.club] : w.social?.people[person.id];
    const pid = person.id.startsWith('player:') ? person.id.slice(7) : null;
    const p = w.players[pid];
    const npc = person.id.startsWith('staff:') ? w.staff[person.id.slice(6)] : null;
    const hash = NX.hashStr(w.seed + ':personality:' + person.id);
    const ambition = p?.ambition ?? npc?.ambition ?? 35 + hash % 52;
    const patience = npc?.loyalty ?? 28 + (hash >>> 7) % 59;
    const influence = p ? Math.round((p.leadership ?? 50) * .55 + ambition * .30 + Math.min(30, p.age || 20) * .5) : npc?.rating ?? 52;
    const type = person.id.startsWith('agent:') ? 'agent' : person.group || 'staff';const ego=p?NX.Temperament.profile(w,p):null;
    return { name: person.name, title: person.role, type, staffRole: npc?.role || null, ambition, patience, influence, pride:ego?.pride??Math.round((ambition+influence)/2), confidence:ego?.confidence??Math.round(((p?.ovr??npc?.rating??influence)+(p?.morale??npc?.satisfaction??70))/2), arrogant:ego?.arrogant??false, loyalty:p?.loyalty??npc?.loyalty??patience, professionalism:p?.professionalism??npc?.professionalism??55,
      temperament: ego?.arrogant?'骄傲强势':patience > 67 ? '克制耐心' : patience < 44 ? '直率强硬' : '务实',
      trust: p?.club === w.userClub ? NX.World2.edge(w, 'ME', pid)?.v ?? 0 : existing?.trust ?? 0,
      pressure: existing?.pressure ?? 0, blockedWeeks: Math.max(0, (existing?.blockedUntil || 0) - clock(w)) };
  }

  const diplomacy = (w, cid) => w.social?.diplomacy[cid];
  function terms(w, seller, buyer) {
    if (!seller || buyer?.id !== w.userClub || seller.id === buyer.id) return { multiplier: 1 };
    const entry = diplomacy(w, seller.id);
    if (!entry) return { multiplier: 1 };
    const left = entry.blockedUntil - clock(w);
    const multiplier = 1 + clamp((-entry.trust - 10) / 145, 0, .45);
    return { multiplier, refusal: left > 0 ? `因双方近期沟通冲突，${seller.name}暂停商务谈判（剩 ${left} 周）。`
      : entry.trust <= -72 ? `${seller.name}因双方信任破裂拒绝新的转会谈判。可先通过 Theychat 修复关系。` : null };
  }

  function canSend(w, person, text) {
    const entry = isDelegate(w, person) ? diplomacy(w, person.club) : null;
    return !entry || entry.blockedUntil <= clock(w) || classify(text) === 'apology';
  }

  function interact(w, person, text, recent = []) {
    const intent = classify(text, recent);
    if (intent === 'language' || intent === 'repair') return { intent };
    const abroad = isDelegate(w, person);
    const profile = contactProfile(w, person);
    const negative = intent === 'insult' || intent === 'demand';
    const positive = intent === 'support' || intent === 'apology';
    if ((!negative && !positive) || person.club !== w.userClub && !abroad) return { intent };
    const entry = abroad ? state(w).diplomacy[person.club] ||= fresh() : profileFor(w, person.id);
    const key = normalize(text).slice(0, 120);
    const at = clock(w);
    if (entry.last !== at) { entry.last = at; entry.repeated = 0; }
    if (entry.lastText === key && entry.lastIntent === intent && !negative && entry.lastPositive === at) return { intent };
    entry.lastText = key;
    entry.lastIntent = intent;
    let delta = 0;
    if (intent === 'insult') delta = -(abroad ? 20 : 13) - (profile.patience < 45 ? 4 : 0) - (profile.arrogant?4:0) - Math.min(3, entry.repeated++);
    if (intent === 'demand') delta = profile.trust >= 35 && profile.patience > 45 ? 1 : -4;
    if (intent === 'support') delta = entry.lastPositive === at ? 0 : 3;
    if (intent === 'apology') {
      delta = entry.lastPositive === at ? 0 : entry.pressure > 0 ? 10 : 2;
      if (delta && abroad && entry.blockedUntil > at) entry.blockedUntil = Math.max(at, entry.blockedUntil - 1);
    }
    if (positive && delta) entry.lastPositive = at;
    const difficulty=NX.Diff.get(w).relation??1;
    if(delta<0)delta=Math.round(delta*difficulty);else if(delta>0)delta=Math.round(delta/Math.max(.5,difficulty));
    const old = abroad ? entry.trust : profile.trust;
    const trust = clamp(old + delta, -100, 100);
    entry.trust = trust;
    entry.pressure = clamp(entry.pressure + (delta < 0 ? -delta : -2 * delta), 0, 100);
    if (person.id.startsWith('player:')) {
      const p = w.players[person.id.slice(7)];
      if (p?.club === w.userClub && delta) {
        NX.World2.setEdge(w, 'ME', p.id, 'coach', trust, 'Theychat · ' + (negative ? '沟通冲突' : '修复关系'));
        p.morale = clamp((p.morale ?? 70) + clamp(delta / 2, -8, 5), 5, 100);
      }
    }
    if (person.id.startsWith('staff:')) {
      const staff = w.staff[person.id.slice(6)];
      if (staff?.club === w.userClub) staff.satisfaction = clamp((staff.satisfaction ?? 75) + clamp(delta / 2, -8, 5), 0, 100);
    }
    let blocked = false;
    if (abroad && intent === 'insult' && (trust <= -52 || entry.repeated >= 3)) {
      entry.blockedUntil = Math.max(entry.blockedUntil, at + (trust < -72 ? 6 : 3));
      blocked = true;
    }
    return { intent, delta: trust - old, blocked, price: abroad ? terms(w, w.clubs[person.club], w.clubs[w.userClub]).multiplier : 1 };
  }

  function boundaryReply(w, person, result) {
    if (!result) return null;
    const p = contactProfile(w, person);
    if (result.intent === 'language') return p.type === 'rep' || p.type === 'owner' ? '可以，我们用中文谈。' : '能啊，我们用中文聊。';
    if (result.blocked) return '省省吧，这种话我不奉陪。我会暂停联系，俱乐部也先不受理你的新报价。';
    if (result.intent === 'insult') return p.type === 'rep' || p.type === 'owner' ? '说话客气点。要谈就谈条款，这样说只会把双方谈判搞僵。'
      : p.type === 'player' ? '我听得懂你的意思，但别用这种方式跟我说话。你要是对我踢球有意见，我们具体谈。'
      : '我愿意讨论工作。人身攻击到此为止。';
    return null;
  }

  function report(w, key, title, body) {
    const id = 'social:' + key + ':' + clock(w);
    if (!w.inbox.some(m => m.id === id)) w.inbox.unshift({ id, type: 'info', title, body, y: w.year, wk: w.week });
  }

  function weekly(w) {
    if (!w.social || w.mode === 'national') return;
    const c = w.clubs[w.userClub], S = state(w), at = clock(w);
    if (!c || S.lastWeek === at) return;
    S.lastWeek = at;
    const squad = c.squad.map(id => w.players[id]).filter(p => p && !p.retired);
    const dissidents = squad.filter(p => (S.people['player:' + p.id]?.pressure || 0) >= 22 && (NX.World2.edge(w, 'ME', p.id)?.v ?? 0) <= -12)
      .sort((a,b) => (b.leadership ?? 50) + (b.ambition ?? 50) - (a.leadership ?? 50) - (a.ambition ?? 50));
    const claimed = new Set();
    const factions = [];
    for (const leader of dissidents) {
      if (claimed.has(leader.id)) continue;
      const members = NX.World2.friendsAt(w, leader, c.id).filter(id => !claimed.has(id) && (NX.World2.edge(w, 'ME', id)?.v ?? 0) < 35).slice(0, 3);
      if (!members.length) continue;
      for (const id of [leader.id, ...members]) claimed.add(id);
      factions.push({ leader: leader.id, members, influence: Math.min(100, (leader.leadership ?? 50) + members.length * 9) });
    }
    const captain = w.players[c.lineup?.captain];
    const challengers = factions.filter(group => group.leader !== captain?.id && group.influence >= 62);
    const previous = S.room;
    const contested = challengers.length >= 2 || challengers.some(g => g.influence >= (captain?.leadership ?? 50) + 8);
    S.room = { factions, contested, captain: captain?.id || null };
    if (contested && !previous?.contested) report(w, 'power', '更衣室权力受到挑战', challengers.map(f => w.players[f.leader].name + '获得' + f.members.length + '名队友支持').join('；') + '。教练组建议与核心球员私下沟通。');

    for (const p of dissidents) {
      const entry = S.people['player:' + p.id];
      const drag = entry.pressure >= 50 && claimed.has(p.id) ? 2 : 1;
      p.morale = clamp((p.morale ?? 70) - drag, 5, 100);
      if (entry.pressure >= 45) p.form = clamp((p.form ?? 7) - .2 * drag, 3, 10);
      if (entry.pressure >= 55 && claimed.has(p.id) && (entry.lastIncident ?? -10) + 3 <= at) {
        entry.lastIncident = at;
        p.fitness = clamp((p.fitness ?? 100) - 5, 0, 100);
        report(w, 'refusal:' + p.id, p.name + '拒绝参加额外训练', '更衣室消息称他在私下争取队友支持。教练组记录了本周训练配合下降。');
        if (entry.pressure >= 72 && (p.ambition ?? 50) >= 67) {
          NX.News.add(w, 'player', c.name + '更衣室出现分歧', '媒体收到内部消息称部分球员不满训练安排。俱乐部尚未正式回应。', { club: c.id });
        }
      }
    }
    for (const id of Object.values(c.staff || {})) {
      const staff = w.staff[id], entry = S.people['staff:' + id];
      if (!staff || !entry || entry.trust > -25 || entry.pressure < 36 || (entry.lastIncident ?? -10) + 3 > at) continue;
      entry.lastIncident = at;
      staff.satisfaction = clamp((staff.satisfaction ?? 75) - 3, 0, 100);
      const leader = squad.find(p => p.id === captain?.id) || squad[0];
      if (leader) leader.morale = clamp((leader.morale ?? 70) - 2, 5, 100);
      report(w, 'staff:' + id, staff.name + '拒绝配合额外安排', '管理层与教练组出现分歧。本周的内部协调受阻。');
    }
    for (const entry of Object.values(S.people)) entry.pressure = Math.max(0, entry.pressure - 3);
    for (const entry of Object.values(S.diplomacy)) {
      if (entry.trust < 0 && entry.blockedUntil <= at) entry.trust = Math.min(0, entry.trust + 2);
      entry.pressure = Math.max(0, entry.pressure - 4);
    }
  }

  function staffFriction(w, club, staff) {
    if (club.id !== w.userClub || !staff) return 0;
    const entry = w.social?.people?.['staff:' + staff.id];
    return (entry && entry.trust <= -25 ? Math.min(8, Math.floor(entry.pressure / 10)) : 0)+(NX.Dressing?.boardFriction(w,club,staff)||0);
  }

  NX.Social = { staffFriction, classify, contactProfile, terms, canSend, interact, boundaryReply, weekly };
})(globalThis.NX = globalThis.NX || {});

