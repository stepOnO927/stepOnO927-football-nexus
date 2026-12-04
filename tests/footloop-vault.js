const assert = require('node:assert/strict');
const NX = require('./load.js');

const w = NX.World.create({ seed: 'footloop-vault' });
const club = w.clubs[w.userClub];
const player = w.players[club.squad[0]];
const gear = NX.Gear;
const vault = Object.values(gear.catalog(w)).filter(p => p.vault);
assert.equal(vault.length, 16);
assert.equal(vault.filter(p => p.displayOnly).length, 4);
assert.equal(vault.filter(p => !p.displayOnly).length, 12);
assert.ok(vault.filter(p => !p.displayOnly).every(p => Math.max(...p.stats) <= 7));
assert.ok(vault.filter(p => p.displayOnly).every(p => p.stats.every(v => v === 0)));

const collector = vault.find(p => p.model.includes('创世陨石'));
const athlete = vault.find(p => p.model.includes('轨道原型'));
const g = gear.init(w);
assert.equal(collector.price, 99999999);
assert.equal(gear.stockOf(w, collector.id), 1);
assert.equal(gear.addToCart(w, { sku: collector.id, pid: player.id }).ok, false);
assert.equal(gear.addToCart(w, { sku: collector.id, for: 'team' }).ok, false);
g.sponsor = { brand: collector.brand, until: w.year + 1, discount: 0.5 };
assert.equal(gear.priceOf(w, collector.id), collector.price);
const initial = club.money = 150000000;
gear.addToCart(w, { sku: collector.id });
gear.addToCart(w, { sku: collector.id });
assert.equal(gear.checkout(w).ok, false);
assert.equal(club.money, initial);
assert.equal(gear.stockOf(w, collector.id), 1);
g.cart.pop();

const purchase = gear.checkout(w, 'sameday');
assert.equal(purchase.ok, true);
assert.equal(purchase.order.total, collector.price + gear.SHIP.sameday.cost);
assert.equal(club.money, initial - purchase.order.total);
assert.equal(gear.stockOf(w, collector.id), 0);
const item = g.inv[purchase.order.items[0]];
assert.equal(gear.equip(w, player.id, item.iid).ok, false);
assert.ok(gear.sellValue(w, item) < item.price);

const reloaded = NX.Save.restore(NX.Save.makeRecord(w, 'footloop-vault', 'Footloop Vault')).w;
assert.equal(gear.stockOf(reloaded, collector.id), 0);
assert.equal(reloaded.gear.inv[item.iid].sku, collector.id);
const v3 = NX.Save.makeRecord({ ...w, version: '0.5.1', saveVersion: 3 }, 'footloop-vault-v3');
const upgraded = NX.Save.restore({ ...v3, version: '0.5.1', saveVersion: 3 });
assert.deepEqual(upgraded.log, ['v3→v4']);
assert.deepEqual(upgraded.w.gear, JSON.parse(NX.Save.serialize(reloaded).data).gear);
assert.equal(gear.stockOf(upgraded.w, collector.id), 0);
assert.equal(gear.returnItem(w, item.iid).ok, true);
assert.equal(gear.stockOf(w, collector.id), 1);

assert.ok(gear.recommend(w, player, { budget: 240 }).every(row => !row.P.displayOnly && gear.priceOf(w, row.P.id) <= 240));
gear.addToCart(w, { sku: athlete.id, pid: player.id });
assert.equal(gear.checkout(w, 'sameday').ok, true);
assert.equal(gear.itemOf(w, player).sku, athlete.id);
assert.equal(gear.bonus(w, player, { surface: 'FG' }).stats[2], 7);
console.log('Footloop Vault: 商品数量、限量、扣款、存档、退货、预算推荐和装备加成通过');
