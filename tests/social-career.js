const assert = require('node:assert/strict');
const NX = require('./load.js');
const w = NX.World.create({ seed: 'social-career-0511' });
const own = w.clubs[w.userClub], opponent = Object.values(w.clubs).find(x => x.id !== own.id);
const rep = 'rep:' + opponent.id;
const top = id => NX.Theychat.threads(w).find(t => t.contact.id === id).messages.at(-1);
for (const message of ['能说中文吗', '能吗']) {
  assert.ok(NX.Theychat.send(w, rep, message, { topic: 'transfer', tone: 'direct', response: 'We need to discuss your transfer policy.' }));
  assert.match(top(rep).text, /用中文/);
  assert.doesNotMatch(top(rep).text, /转会|We need/);
}
assert.equal(NX.Social.classify('我刚才的态度不好'), 'apology');
assert.equal(NX.Social.classify('谢谢你为球队付出'), 'support');
const fromOpponent = opponent.squad.map(id => w.players[id]).find(p => p && !p.loan && !p.untouchable);
const base = NX.Market.priceInfo(w, fromOpponent, own).fee;
for (let i = 0; i < 3; i++) assert.ok(NX.Theychat.send(w, rep, '去你妈的'));
assert.match(top(rep).text, /暂停联系/);
assert.ok(NX.Social.terms(w, opponent, own).multiplier > 1);
assert.ok(NX.Market.priceInfo(w, fromOpponent, own).factors.some(([label, mult]) => label === '俱乐部外交信任' && mult > 1));
assert.ok(NX.Market.priceInfo(w, fromOpponent, own).fee >= base);
const offer = { fee: 1, wage: 1, years: 1, signOn: 0, sellOn: 0 };
assert.match(NX.Deals.send(w, fromOpponent.id, 'buy', offer, '转会报价').why, /暂停商务/);
assert.equal(NX.Theychat.send(w, rep, 'hello'), false);
const before = NX.Social.contactProfile(w, NX.Theychat.contacts(w).find(p => p.id === rep));
assert.ok(NX.Theychat.send(w, rep, '对不起，刚才说重了'));
const after = NX.Social.contactProfile(w, NX.Theychat.contacts(w).find(p => p.id === rep));
assert.ok(after.trust > before.trust && after.blockedWeeks < before.blockedWeeks);

const [leaderId, fighterId, captainId] = own.squad;
const player = w.players[leaderId], pid = 'player:' + leaderId;
own.lineup.captain = captainId;
w.players[captainId].leadership = 22;
player.leadership = 90;
NX.World2.setEdge(w, leaderId, fighterId, 'friend', 70);
NX.World2.setEdge(w, 'ME', fighterId, 'coach', 0);
const morale = player.morale;
for (let i = 0; i < 5; i++) assert.ok(NX.Theychat.send(w, pid, '你妈的'));
assert.ok(player.morale < morale);
const form = player.form, beforeFit = player.fitness;
const sid = own.staff.head;
for (let i = 0; i < 4; i++) assert.ok(NX.Theychat.send(w, 'staff:' + sid, '你妈的'));
assert.ok(NX.Social.staffFriction(w, own, w.staff[sid]) > 0);
NX.Social.weekly(w);
assert.ok(player.form < form && player.fitness < beforeFit);
assert.ok(w.social.room.contested && w.social.room.factions.some(f => f.leader === leaderId && f.members.includes(fighterId)));
assert.ok(w.inbox.some(m => m.title.includes('更衣室权力')));
assert.ok(w.inbox.some(m => m.title.includes('拒绝配合额外安排')));
NX.Social.weekly(w);
const restored = NX.Save.restore(NX.Save.makeRecord(w, 'social-test', 'Social test')).w;
assert.equal(restored.social.diplomacy[opponent.id].trust, after.trust);
assert.ok(restored.social.room.contested);

for (const role of ['player', 'rep', 'owner', 'staff', 'scout', 'agent']) {
  const prompt = NX.ChatCoaching.instruction({ type: role });
  assert.match(prompt, /多轮示范/);
  assert.ok(prompt.split('老板：').length >= 4);
}
console.log('Social career: language guard, diplomacy, apologies, save roundtrip, factions, training resistance and six identity rehearsals passed.');

