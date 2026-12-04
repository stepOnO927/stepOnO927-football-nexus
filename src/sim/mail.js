// NEXUS MAIL 的邮件系统：邮件线程、联系人、自由撰写、对方回复。
// 系统消息（w.inbox：报价、球探周报、董事会事件……）以邮件线程的形式出现，可以按按钮处理，也可以自由打字回复。
// 回复由规则引擎生成：识别意图（接受 / 拒绝 / 还价金额 / 询价 / 合作 / 投诉 / 邀请）、读取对方性格与俱乐部利益、历史关系。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const H = s => NX.hashStr(String(s));
  // ---------- 联系人性格与语言风格 ----------
  const STYLES = {
    formal: { hi: n => `尊敬的${n}：`, bye: '此致\n敬礼', tone: '正式' },
    warm: { hi: n => `${n}您好！`, bye: '祝一切顺利，', tone: '热情' },
    blunt: { hi: n => `${n}，`, bye: '', tone: '直接' },
    shark: { hi: n => `${n}：`, bye: '时间就是金钱。', tone: '强势' },
    funny: { hi: n => `嗨嗨 ${n}！`, bye: '爱你的，', tone: '幽默' },
  };
  function mailState(w) { const M = w.mail = w.mail || {}; M.threads = M.threads || {}; M.contacts = M.contacts || {}; M.blocked = M.blocked || []; M.drafts = M.drafts || []; M.seq = M.seq || 0; M.linked = M.linked || {}; return M; }
  function me(w) { const c = w.clubs[w.userClub]; const P = w.profile || {}; return { name: P.name || '主教练', title: w.mode === 'national' ? '国家队主教练' : '俱乐部主席兼主教练', org: c ? c.name : '' }; }
  function signature(w) { const m = me(w); return `\n\n——\n${m.name}\n${m.title}\n${m.org}`; }
  // ---------- 联系人目录：其他俱乐部体育总监、经纪人、赞助商、董事会、媒体、客服 ----------
  function contacts(w) {
    const M = mailState(w); const out = {};
    const uc = w.clubs[w.userClub];
    const sur = ['Rossi', 'Müller', 'García', 'Smith', 'Dubois', 'Silva', 'Novak', 'Jansen', 'Kowalski', 'Andersen', 'Moreau', 'Costa'];
    for (const c of Object.values(w.clubs)) { if (c.id === w.userClub) continue; const k = H(c.id); out['dir:' + c.id] = { id: 'dir:' + c.id, name: `${['Marco', 'Lukas', 'Javier', 'James', 'Pierre', 'Tiago', 'Jan', 'Erik'][k % 8]} ${sur[(k >>> 3) % sur.length]}`, role: '体育总监', org: c.name, club: c.id, style: ['formal', 'warm', 'blunt', 'shark'][k % 4], email: `director@${c.name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 12) || 'club'}.fc`, cat: 'transfer', color: c.colors[0] }; }
    out['board'] = { id: 'board', name: '董事会秘书处', role: '董事会', org: uc ? uc.name : '', style: 'formal', email: 'board@club.fc', cat: 'board', color: '#334155' };
    out['media'] = { id: 'media', name: 'NEXUS NEWS 编辑部', role: '记者', org: 'NEXUS NEWS', style: 'warm', email: 'desk@nexusnews.fc', cat: 'media', color: '#d7191c' };
    out['bro'] = { id: 'bro', name: '兄弟便利店客服', role: '客服', org: '兄弟便利店集团', style: 'funny', email: 'service@brother.shop', cat: 'other', color: '#d97706' };
    out['s747'] = { id: 's747', name: '747 航空客户关系部', role: '客户投诉专员', org: '747 Airlines', style: 'formal', email: 'complaints@747air.fc', cat: 'other', color: '#c2410c' };
    out['nexusair'] = { id: 'nexusair', name: 'NEXUS Airways 团队包机部', role: '销售经理', org: 'NEXUS Airways', style: 'warm', email: 'charter@nexusair.fc', cat: 'other', color: '#0a5bd8' };
    for (const sp of ((w.sponsorHub && w.sponsorHub.brands) || [])) out['sp:' + sp.id] = { id: 'sp:' + sp.id, name: `${sp.name} 合作部`, role: '商务合作经理', org: sp.name, style: sp.tier >= 4 ? 'formal' : 'warm', email: `partners@${sp.id}.biz`, cat: 'sponsor', color: sp.color || '#999', sponsor: sp.id };
    return Object.assign(out, M.contacts);
  }
  // ---------- 系统消息 → 邮件线程（只读引用，不复制正文以节省存档） ----------
  const SENDER = { offer: m => m.kind === 'loan' ? 'dir:' + m.club : 'agent:' + m.pid, bid: m => 'dir:' + m.club, event: () => 'board', poach: m => 'dir:' + m.club, info: m => /周报|球探/.test(m.title || '') ? 'scout' : /董事|预算|目标/.test(m.title || '') ? 'board' : 'datacenter' };
  function threadFromInbox(w, m) {
    const M = mailState(w); const id = 'in:' + m.id; const k = (SENDER[m.type] || SENDER.info)(m);
    const meta = M.linked[id] || (M.linked[id] = { star: false, read: !!m.done, folder: 'inbox', replies: [] });
    const cat = m.type === 'offer' || m.type === 'bid' || /转会|经纪人|租借|挂牌/.test(m.title || '') ? 'transfer' : m.type === 'event' ? 'board' : /赞助/.test(m.title || '') ? 'sponsor' : /比赛|赛程|邀请/.test(m.title || '') ? 'match' : /球场|资产|地产/.test(m.title || '') ? 'asset' : /员工|教练|跳槽/.test(m.title || '') ? 'staff' : 'other';
    return { id, sys: m, from: k, subject: m.title, preview: (m.body || '').slice(0, 80), y: m.y, wk: m.wk, cat, star: meta.star, read: meta.read, folder: meta.folder, replies: meta.replies, awaiting: meta.awaiting, att: m.type === 'offer' || m.type === 'bid' ? [{ name: m.type === 'bid' ? '转会报价书.pdf' : '球员资料与合同草案.pdf' }] : m.type === 'info' && /周报/.test(m.title || '') ? [{ name: '球探周报.xlsx' }] : [] };
  }
  function threads(w) {
    const M = mailState(w); const out = [];
    for (const m of (w.inbox || []).slice(0, 120)) out.push(threadFromInbox(w, m));
    for (const t of Object.values(M.threads)) out.push(t);
    return out.sort((a, b) => (b.y * 60 + b.wk) - (a.y * 60 + a.wk) || String(b.id).localeCompare(String(a.id)));
  }
  function contactFor(w, key, t) {
    const C = contacts(w); if (C[key]) return C[key];
    if (key && key.startsWith('agent:')) { const p = w.players[key.slice(6)]; const k = H(key); return { id: key, name: `${['Mino', 'Jorge', 'Pini', 'Rafa', 'Volker', 'Fali'][k % 6]} ${['R.', 'M.', 'Z.', 'L.', 'S.'][k % 5]}`, role: '球员经纪人', org: p ? `${p.name} 的经纪公司` : '经纪公司', style: ['shark', 'warm', 'blunt'][k % 3], email: 'agent@nexusagency.fc', cat: 'transfer', color: '#7b5cff' }; }
    if (key === 'scout') return { id: 'scout', name: '首席球探', role: '球探部', org: w.clubs[w.userClub] ? w.clubs[w.userClub].name : '', style: 'blunt', email: 'scouting@club.fc', cat: 'transfer', color: '#0f766e' };
    return { id: key || 'datacenter', name: 'NEXUS 足球数据中心', role: '系统', org: 'NEXUS', style: 'formal', email: 'noreply@nexus.fc', cat: 'other', color: '#1e293b', system: true };
  }
  // ---------- 撰写新邮件 ----------
  function compose(w, to, subject, body, opts = {}) {
    const M = mailState(w); const C = contactFor(w, to); if (!C) return { ok: false, why: '找不到联系人' };
    if (M.blocked.includes(to)) return { ok: false, why: '对方已在黑名单中' };
    const id = 'm' + (++M.seq);
    const t = M.threads[id] = { id, from: to, subject: subject || '（无主题）', preview: body.slice(0, 80), y: w.year, wk: w.week, cat: C.cat || 'other', star: false, read: true, folder: 'sent', replies: [{ me: true, text: body + signature(w), y: w.year, wk: w.week, cc: opts.cc || '' }], awaiting: true, mine: true };
    respond(w, t, body, true);
    return { ok: true, thread: t };
  }
  function reply(w, t, body, opts = {}) {
    const M = mailState(w);
    const list = t.sys ? (M.linked[t.id].replies) : t.replies;
    list.push({ me: true, text: body + signature(w), y: w.year, wk: w.week, cc: opts.cc || '' });
    if (t.sys) { M.linked[t.id].read = true; } else { t.preview = body.slice(0, 80); }
    return respond(w, t, body, false);
  }
  // ---------- 意图识别 ----------
  function parseMoney(s) {
    const t = s.replace(/,/g, ''); let m = t.match(/(\d+(?:\.\d+)?)\s*(亿|千万|百万|万|m|M|k|K|€|欧)/);
    if (!m) { m = t.match(/€\s*(\d+(?:\.\d+)?)\s*(m|M|k|K)?/); if (m) m = [m[0], m[1], m[2] || '']; }
    if (!m) return null; const v = parseFloat(m[1]); const u = m[2];
    return Math.round(v * ({ 亿: 1e8, 千万: 1e7, 百万: 1e6, 万: 1e4, m: 1e6, M: 1e6, k: 1e3, K: 1e3 }[u] || 1));
  }
  function intent(text) {
    const s = text.toLowerCase();
    return {
      accept: /同意|接受|成交|没问题|可以|好的|deal|accept|ok\b|签吧/.test(s) && !/不同意|不接受|不可以|不行/.test(s),
      reject: /拒绝|不同意|不接受|不卖|不行|不考虑|算了|no\b|reject/.test(s),
      money: parseMoney(text),
      rude: /滚|垃圾|白痴|蠢|废物|shit|idiot|闭嘴/.test(s),
      polite: /请|谢谢|感谢|您|麻烦|thank|please/.test(s),
      ask: /多少|价格|报价|要价|估值|how much|price/.test(s),
      loan: /租借|loan/.test(s),
      sponsor: /赞助|合作|品牌|广告|sponsor/.test(s),
      friendly: /友谊赛|热身赛|比赛邀请|约一场|friendly/.test(s),
      complain: /投诉|退款|太差|糟糕|延误|老鼠|赔偿|complain/.test(s),
      buyAsset: /球场|训练基地|地产|房产|stadium/.test(s),
    };
  }
  function findPlayer(w, text, clubId) {
    const c = clubId ? w.clubs[clubId] : null; const pool = c ? c.squad.map(id => w.players[id]).filter(Boolean) : [];
    let best = null; for (const p of pool) { const names = [p.name, p.short, p.latin].filter(Boolean); if (names.some(n => n.length >= 2 && text.includes(n))) { if (!best || p.ovr > best.ovr) best = p; } }
    return best;
  }
  // ---------- 生成回复（大多数在下周到达；简单的自动回复立即到达） ----------
  function respond(w, t, body, isNew) {
    const C = contactFor(w, t.from, t); const st = STYLES[C.style] || STYLES.formal; const I = intent(body); const M = mailState(w);
    const rel = (M.rel = M.rel || {})[C.id] = clamp(((M.rel || {})[C.id] || 50) + (I.rude ? -15 : I.polite ? 3 : 0), 0, 100);
    const myName = me(w).name;
    const push = (text, extra = {}) => { const msg = Object.assign({ me: false, text: `${st.hi(myName)}\n\n${text}${st.bye ? '\n\n' + st.bye : ''}\n${C.name}\n${C.role} · ${C.org}`, y: w.year, wk: extra.instant ? w.week : w.week + 1, pending: !extra.instant }, extra); delete msg.instant; (t.sys ? M.linked[t.id].replies : t.replies).push(msg); if (t.sys) M.linked[t.id].awaiting = !extra.instant; else t.awaiting = !extra.instant; return msg; };
    if (C.system) return push('这是一封系统自动发送的邮件，请勿直接回复。', { instant: true }), { ok: true };
    if (I.rude) { push(C.style === 'shark' ? '你的语气让我很失望。我们以后只通过律师沟通。' : '请注意你的措辞。我们会把这封邮件转给贵俱乐部董事会。'); return { ok: true }; }
    const m = t.sys;
    // 1) 对方给我队球员的报价（bid）：还价 / 接受 / 拒绝
    if (m && m.type === 'bid' && !m.done) {
      const p = w.players[m.pid]; const buyer = w.clubs[m.club];
      if (I.accept && !I.money) { const r = NX.Market.resolveInbox(w, m.id, true); push(r.ok ? `很高兴达成一致。${p ? p.name : '球员'} 的转会手续我们会在今天完成，转会费 ${NX.U.money(m.fee)} 已安排支付。` : `很遗憾，交易无法完成：${r.why || ''}`, { instant: true }); return { ok: true, done: true }; }
      if (I.reject && !I.money) { NX.Market.resolveInbox(w, m.id, false); push('明白了。如果以后情况有变化，我们的大门一直敞开。', { instant: true }); return { ok: true, done: true }; }
      if (I.money) {
        const max = Math.round(m.fee * (1.08 + (H(m.id) % 30) / 100) * (rel > 60 ? 1.04 : 1));
        if (I.money <= max) { m.fee = I.money; push(`经过内部讨论，我们接受 ${NX.U.money(I.money)} 的价格。如果你确认，请直接回复“同意”。`); M.linked[t.id].counter = I.money; }
        else if (I.money <= max * 1.25) { const mid = Math.round((I.money + max) / 2 / 1e4) * 1e4; m.fee = mid; push(`${NX.U.money(I.money)} 超出了我们的预算。我们最多可以给到 ${NX.U.money(mid)}，这是最终报价。回复“同意”即可成交。`); }
        else push(`${NX.U.money(I.money)}？恕我直言，这个价格不现实。我们维持原报价 ${NX.U.money(m.fee)}。`);
        return { ok: true };
      }
    }
    // 2) 对方向我推荐球员 / 租借（offer）：讨价还价
    if (m && m.type === 'offer' && !m.done) {
      if (I.accept && !I.money) { const r = NX.Market.resolveInbox(w, m.id, true); push(r.ok ? '太好了！合同已经寄出，欢迎他加入你们。' : `交易没能完成：${r.why || '条件不满足'}`, { instant: true }); return { ok: true, done: true }; }
      if (I.reject && !I.money) { NX.Market.resolveInbox(w, m.id, false); push('好吧，我们会联系其他俱乐部。', { instant: true }); return { ok: true, done: true }; }
      if (I.money && m.fee) { const min = Math.round(m.fee * (0.82 + (H(m.id) % 12) / 100) * (C.style === 'shark' ? 1.08 : 1)); if (I.money >= min) { m.fee = I.money; push(`可以，${NX.U.money(I.money)} 我们接受。回复“同意”即可签字。`); } else push(`低于 ${NX.U.money(min)} 我们不会考虑。我的客户还有其他选择。`); return { ok: true }; }
    }
    // 3) 主动写给其他俱乐部：询问球员价格 / 租借 / 友谊赛
    if (C.club) {
      const p = findPlayer(w, body, C.club); const club = w.clubs[C.club];
      if (p) {
        if (p.untouchable) { push(`${p.name} 是我们的非卖品，无论报价多少我们都不会出售。`); return { ok: true }; }
        const ask = NX.Market.askingPrice(w, p, w.clubs[w.userClub]);
        if (I.money) { if (I.money >= ask * 0.97) { const id = 'mailbid' + w.year + w.week + p.id; w.inbox.unshift({ id, type: 'offer', kind: 'buy', pid: p.id, club: club.id, fee: I.money, y: w.year, wk: w.week + 1, title: `${club.name} 接受了你对 ${p.name} 的报价`, body: `转会费 ${NX.U.money(I.money)}。确认后即可完成签约（仍需球员同意个人条款）。` }); push(`我们接受 ${NX.U.money(I.money)}。正式的报价确认邮件已经发出，请在收件箱中确认。`); } else push(`${NX.U.money(I.money)} 太低了。${p.name} 的价格是 ${NX.U.money(ask)}，可以小幅商量。`); return { ok: true }; }
        if (I.loan) { push(p.ovr >= 82 ? `${p.name} 是主力，我们不考虑租借。` : `可以考虑租借 ${p.name}，条件是你们承担大部分工资。请在转会市场的“租借专区”提交正式申请。`); return { ok: true }; }
        push(`关于 ${p.name}：我们对他的估值大约是 ${NX.U.money(ask)}。如果你们是认真的，请直接在邮件里报出具体金额。`); return { ok: true };
      }
      if (I.friendly) { const ok = rel >= 45 && H(t.id) % 3 !== 0; push(ok ? '我们很乐意踢一场友谊赛。具体日期请与我们的赛事部门确认，我们会把邀请记录在日历上。' : '本赛季赛程太满了，很抱歉，暂时无法安排友谊赛。'); if (ok) { (w.calendarEvents = w.calendarEvents || []).push({ id: 'fr' + t.id, week: w.week + 3, title: `友谊赛邀请：vs ${club.name}（待确认）`, kind: 'match' }); } return { ok: true }; }
      push(isNew ? '谢谢你的邮件。我们已经收到，会在内部讨论后尽快回复你。如果是转会事宜，请写明球员姓名和报价金额。' : '收到。'); return { ok: true };
    }
    if (C.sponsor) { push(I.sponsor || isNew ? '感谢您对合作的兴趣！我们已将贵俱乐部列入评估名单，请在 NEXUS SPONSOR 中查看具体的合作要求与任务。' : '已收到，我们会继续跟进。'); return { ok: true }; }
    if (C.id === 'bro') { push(I.complain ? '非常抱歉给您带来不便！作为补偿，我们为您准备了一张“免费泡面券”（仅限凌晨 3 点至 3 点 05 分使用）。' : '亲，兄弟便利店 24 小时为您服务！本周特价：超级钉鞋第二双半价。', { instant: true }); return { ok: true }; }
    if (C.id === 's747') { const c = w.clubs[w.userClub]; if (I.complain && !(M.s747Comp)) { M.s747Comp = true; const amt = 2500; c.money += amt; NX.Club.book(c, 'income', 'refund', amt, '747 航空投诉补偿'); push(`我们对您的不愉快经历深表歉意。经核实，我们决定向贵俱乐部支付 €${amt} 补偿，款项已到账。另附赠 747 纪念钥匙扣一个（需自行到机场领取）。`); } else push('您的意见已记录。747 航空始终坚持只使用 747，这是我们的信仰。'); return { ok: true }; }
    if (C.id === 'board') { const c = w.clubs[w.userClub]; push(I.money ? `董事会已收到追加预算 ${NX.U.money(I.money)} 的申请。根据目前的财务状况（俱乐部余额 ${NX.U.money(c.money)}），我们需要看到更好的联赛成绩后才会考虑。` : '董事会已知悉，将在下次会议上讨论。'); return { ok: true }; }
    if (C.id === 'media') { push('谢谢你的回应！我们会在下一期报道中引用你的说法。'); (w.mediaQuotes = w.mediaQuotes || []).unshift({ y: w.year, wk: w.week, text: body.slice(0, 120) }); return { ok: true }; }
    push('邮件已收到，我们会尽快回复。');
    return { ok: true };
  }
  // 每周：把“下周到达”的回复标记为已送达，产生通知
  function weekly(w) {
    const M = mailState(w); let n = 0;
    const each = (list, t) => { for (const r of list) if (r.pending && r.wk <= w.week) { r.pending = false; n++; if (t.sys) M.linked[t.id].read = false, M.linked[t.id].awaiting = false; else t.read = false, t.awaiting = false, t.folder = t.folder === 'sent' ? 'inbox' : t.folder; if (NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'mail', title: `回复：${t.subject}`, body: r.text.split('\n').slice(2, 4).join(' ').slice(0, 80) }); } };
    for (const t of Object.values(M.threads)) each(t.replies, t);
    for (const [id, meta] of Object.entries(M.linked)) { const m = (w.inbox || []).find(x => 'in:' + x.id === id); if (m) each(meta.replies, { id, sys: m, subject: m.title }); }
    // 偶尔来一封垃圾邮件（幽默）
    if (H('spam' + w.year + w.week) % 4 === 0) { const id = 'm' + (++M.seq); const S = [['兄弟便利店会员积分即将过期！', 'bro', '您的 3 积分将于今晚过期，可兑换半根火腿肠。'], ['恭喜您获得 747 航空终身免费升舱资格*', 's747', '*仅限从经济舱升级到经济舱靠窗座位。'], ['您的球队被评为“最适合养老的俱乐部”', 'media', '点击领取您的荣誉证书（需支付手续费 €99）。']][H(id) % 3]; M.threads[id] = { id, from: S[1], subject: S[0], preview: S[2], y: w.year, wk: w.week, cat: 'other', star: false, read: false, folder: 'spam', replies: [{ me: false, text: S[2], y: w.year, wk: w.week }] }; }
    const keys = Object.keys(M.threads); if (keys.length > 300) for (const k of keys.slice(0, keys.length - 300)) delete M.threads[k];
    return n;
  }
  NX.Mail = { mailState, threads, contacts, contactFor, compose, reply, weekly, intent, parseMoney, signature, STYLES, me };
})(globalThis.NX = globalThis.NX || {});
