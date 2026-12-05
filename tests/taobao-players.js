const assert = require('node:assert/strict');
const NX = require('./load.js');

const w = NX.World.create({ seed: 'taobao-players' });
const c = w.clubs[w.userClub];
const other = Object.values(w.clubs).find(x => x.id !== c.id);
c.money = 500e6;
const shop = NX.TaoBao;
assert.equal(shop.PRODUCTS.length, 42);
assert.equal(shop.buy(w, other, 'launcher-3').ok, undefined);
const balance = c.money;
const launcher = shop.buy(w, c, 'launcher-3');
assert.equal(c.money, balance - launcher.order.paid);
assert.equal(shop.buy(w, c, 'launcher-1').ok, undefined);
assert.equal(shop.training(c, 'shoot'), 0);
w.week++;
shop.tick(w, c);
shop.tick(w, c);
assert.equal(launcher.order.left, 2);
w.week += 1;
shop.tick(w, c);
w.week += 1;
shop.tick(w, c);
assert.equal(launcher.order.status, 'delivered');
assert.equal(shop.training(c, 'shoot'), 0.09);
assert.equal(shop.training(c, 'tactic'), 0);

const analyst = shop.buy(w, c, 'analyst-3').order;
for (let i = 0; i < 3; i++) { w.week++; shop.tick(w, c); }
assert.equal(analyst.status, 'delivered');
assert.equal(shop.analyst(c), 3);

const kitOrder = shop.buy(w, c, 'kit-1').order;
const newSponsor = 'New Sponsor';
c.sponsor.name = newSponsor;
const afterPurchase = c.money;
w.week++;
shop.tick(w, c);
assert.equal(kitOrder.status, 'refunded');
assert.equal(c.money, afterPurchase + kitOrder.paid);
const kit = shop.buy(w, c, 'kit-2').order;
for (let i = 0; i < 2; i++) { w.week++; shop.tick(w, c); }
assert.equal(kit.status, 'delivered');
assert.equal(shop.kit(w, c).sponsor, newSponsor);
assert.deepEqual(NX.Club.teamSpec(w, c, 'human', { away: true }).colors, shop.kit(w, c).away);

const stadium = shop.buy(w, c, 'stadium-3').order;
for (let i = 0; i < 10; i++) { w.week++; shop.tick(w, c); }
assert.equal(stadium.status, 'delivered');
assert.equal(c.capacity, 94000);
assert.equal(NX.Gear.pitchOf(w, c), 'FG');
assert.equal(shop.upkeep(c), 125000);
assert.equal(shop.buy(w, c, 'stadium-2').ok, undefined);

const p = w.players[c.squad[0]];
for (const id of c.squad) if (id !== p.id) { w.players[id].ambition = 20; NX.World2.setEdge(w, 'ME', id, 'coach', 10); }
p.ambition = 95;
p.injury = 0;
p.ban = 0;
NX.World2.setEdge(w, 'ME', p.id, 'coach', -25);
w.week = 18;
const xi = c.squad.filter(id => id !== p.id).slice(0, 11);
for (let i = 0; i < 5; i++) NX.Theychat.recordMatch(w, xi, { id: 'clear' });
assert.equal(NX.Theychat.playerMood(w, p).withoutStart, 5);
NX.Theychat.weekly(w);
const request = w.inbox.find(m => m.def === 'transferRequest' && m.pid === p.id);
assert.ok(request.body.includes('请让我走吧'));
assert.equal(!!p.listed, false);
assert.ok(NX.Season.Events.resolve(w, request.id, 0));
assert.equal(p.listed, true);
NX.World2.setEdge(w, 'ME', p.id, 'coach', 80);
assert.equal(NX.Theychat.playerMood(w, p).style, 'friendly');

w.week = 19;
NX.Theychat.recordMatch(w, [p.id, ...xi.slice(0, 10)], { id: 'clear' });
NX.Theychat.weekly(w);
const thread = NX.Theychat.threads(w).find(t => t.contact.id === 'player:' + p.id);
assert.ok(thread.messages.at(-1).text.includes('老头儿'));
const save = NX.Save.restore(NX.Save.makeRecord(w, 'tb-chat', 'TaoBao + Theychat')).w;
assert.equal(save.clubs[save.userClub].taobao.active.stadium.sku, 'stadium-3');
assert.equal(NX.Theychat.playerMood(save, save.players[p.id]).withoutStart, 0);
console.log('TaoBao 和球员私信：扣款、重复下单、交付、赞助退款、球场、真实名单、性格、挂牌和存档通过');
