const assert = require('node:assert/strict');
const NX = require('./load.js');

const w = NX.World.create({ seed: 'theychat' });
const chat = NX.Theychat;
const own = w.clubs[w.userClub];
const opponent = Object.values(w.clubs).find(c => c.id !== own.id);
const book = chat.contacts(w);
assert.ok(own.squad.every(id => book.some(c => c.id === 'player:' + id)));
assert.ok(own.youth.every(id => book.some(c => c.id === 'player:' + id)));
assert.ok(Object.values(own.staff).filter(Boolean).every(id => book.some(c => c.id === 'staff:' + id)));
assert.ok(book.some(c => c.id === 'owner:' + opponent.id));
assert.ok(book.some(c => c.id === 'rep:' + opponent.id));

const scout = 'staff:' + own.staff.scout;
const p = w.players[own.squad[0]];
w.inbox = [
  { id: 'bid-unique', type: 'bid', club: opponent.id, pid: p.id, title: '球员报价', body: '考虑一下这份报价。', y: w.year, wk: 1 },
  { id: 'scout-unique', type: 'info', title: '球探周报：1 名推荐人选', body: '推荐球员 A。', y: w.year, wk: 1 },
];
assert.equal(chat.sync(w).length, 2);
assert.equal(chat.sync(w).length, 0);
assert.equal(chat.unread(w), 2);
assert.equal(chat.read(w, scout), true);
assert.equal(chat.unread(w), 1);
assert.equal(w.inbox[1].done, undefined);
assert.equal(chat.threads(w).find(t => t.contact.id === scout).messages[0].mailId, 'scout-unique');
assert.equal(chat.threads(w).find(t => t.contact.id === 'rep:' + opponent.id).messages[0].mailId, 'bid-unique');

assert.equal(chat.send(w, scout, '   '), false);
assert.equal(chat.send(w, scout, 'x'.repeat(281)), false);
assert.equal(chat.send(w, scout, '  帮我关注一个边锋  '), true);
const scoutThread = () => chat.threads(w).find(t => t.contact.id === scout);
assert.equal(scoutThread().messages.at(-2).text, '帮我关注一个边锋');
assert.ok(scoutThread().messages.at(-1).text.includes('球探周报'));
w.inbox = w.inbox.filter(m => m.id !== 'scout-unique');
assert.ok(scoutThread().messages.some(m => m.mailId === 'scout-unique'));

w.week = 1;
chat.weekly(w);
const firstSeq = w.theychat.seq;
chat.weekly(w);
assert.equal(w.theychat.seq, firstSeq);
assert.ok(chat.threads(w).some(t => t.contact.group === 'player'));
w.week = 2;
chat.weekly(w);
assert.ok(chat.threads(w).some(t => t.contact.group === 'owner'));
w.week = 5;
chat.weekly(w);
assert.ok(chat.threads(w).some(t => t.contact.group === 'rep' && t.messages.some(m => m.text.includes('比赛日安排'))));
const playerRequest = { id: 'player-request', type: 'event', pid: p.id, title: '希望讨论续约', body: '教练，我想谈谈合同。', done: false };
w.inbox.unshift(playerRequest);
const before = chat.threads(w);
const playerUnread = before.filter(t => t.contact.group === 'player').reduce((n, t) => n + t.unread, 0);
const otherUnread = before.filter(t => t.contact.group !== 'player').reduce((n, t) => n + t.unread, 0);
assert.ok(playerUnread > 0 && otherUnread > 0);
assert.equal(chat.readAll(w), playerUnread + otherUnread);
assert.equal(chat.readAll(w), 0);
assert.equal(chat.unread(w), 0);
assert.equal(playerRequest.read, true);
assert.equal(playerRequest.done, false);
assert.ok(chat.threads(w).find(t => t.contact.id === 'player:' + p.id).messages.some(m => m.mailId === playerRequest.id && m.read));
const restored = NX.Save.restore(NX.Save.makeRecord(w, 'theychat', 'Theychat')).w;
assert.equal(chat.unread(restored), chat.unread(w));
assert.equal(chat.threads(restored).find(t => t.contact.id === scout).messages[1].text, '帮我关注一个边锋');
console.log('Theychat：通讯录、邮件去重、未读、回复、周消息、原邮件与存档回读通过');

const looseMail = { id: 'needs-decision', type: 'bid', club: opponent.id, pid: p.id, title: '须确认的报价', body: '报价二十万元。' };
w.inbox.unshift(looseMail);
chat.sync(w);
assert.ok(chat.markMail(w, looseMail.id));
assert.equal(looseMail.done, undefined);
assert.ok(chat.threads(w).find(t => t.contact.id === 'rep:' + opponent.id).messages.find(m => m.mailId === looseMail.id).read);
assert.equal(chat.markMail(w, looseMail.id), false);
const unreadBefore = chat.mailUnread(w);
assert.equal(chat.markAllMail(w), unreadBefore);
assert.equal(chat.mailUnread(w), 0);
assert.equal(chat.markAllMail(w), 0);
const notice = { id: 'ordinary-notice', type: 'info', title: '俱乐部通知', body: '请查阅。' };
w.inbox.unshift(notice);
assert.ok(chat.markMail(w, notice.id));
assert.equal(notice.done, undefined);
assert.ok(chat.acknowledgeMail(w, notice.id));
assert.equal(notice.done, true);
assert.equal(chat.acknowledgeMail(w, notice.id), false);
assert.equal(chat.acknowledgeMail(w, looseMail.id), false);
assert.equal(looseMail.done, undefined);

const id = 'player:' + p.id;
chat.recordSend(w, id, '复出前先听队医的意见。');
const plan = chat.replyPlan(w, id, '那是不是应该再缓缓？');
assert.ok(plan.recent.length && plan.player && 'startsNext' in plan.player);
const sent = chat.recordSend(w, id, '那是不是应该再缓缓？');
assert.ok(sent && sent.mine);
assert.ok(chat.completeReply(w, id, sent, { topic: 'injury', tone: 'calm', response: '教练，我想先试试轻量训练，等状态稳定了再谈首发。' }, { read: false }));
assert.equal(chat.completeReply(w, id, sent, null), false);
const generated = chat.threads(w).find(t => t.contact.id === id).messages.at(-1);
assert.equal(generated.generated, true);
assert.equal(generated.read, false);

const replay = '我最近在准备对曼联的比赛。如果你指的是「你接入模型了吗」，能说一下你希望我怎么做吗？';
const previous = chat.recordSend(w, id, '你接入模型了吗');
assert.equal(chat.completeReply(w, id, previous, { topic: 'general', tone: 'calm', response: replay }), true);
const copied = chat.recordSend(w, id, '哎，你今天怎么样');
assert.ok(chat.repeatsReply([replay], replay.replace('？', '。')));
assert.equal(chat.completeReply(w, id, copied, { topic: 'general', tone: 'calm', response: replay }), true);
assert.equal(copied.replyGenerated, false);
assert.doesNotMatch(chat.threads(w).find(t => t.contact.id === id).messages.at(-1).text, /接入模型了吗/);
const repair = chat.replyPlan(w, id, '你别重复');
assert.equal(repair.lastAnswer, null);
assert.ok(repair.previousReplies.includes(replay));
assert.ok(repair.recent.every(m => m.speaker === '老板'));

