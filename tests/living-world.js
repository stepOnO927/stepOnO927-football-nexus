const assert = require('node:assert/strict');
const NX = require('./load');
const LW = NX.LivingWorld;

function roundtrip(w) {
  return NX.Save.restore(NX.Save.makeRecord(w, 'living-world')).w;
}

const initial = NX.World.create({ seed: 'living-world', difficulty: 'normal' });
const old = JSON.parse(NX.Save.serialize(initial).data);
delete old.livingWorld;
old.saveVersion = NX.SAVE_VERSION - 1;
const rec = NX.Save.makeRecord(old, 'legacy');
const migrated = NX.Save.restore(rec);
assert.deepEqual(migrated.log, ['v3→v4']);
assert.deepEqual(migrated.w.clubs[old.userClub], old.clubs[old.userClub]);
assert.deepEqual(migrated.w.livingWorld, NX.Save.restore(rec).w.livingWorld);

const w = migrated.w;
const user = w.clubs[w.userClub];
assert.ok(Object.values(w.livingWorld.clubs).length > 20);
const sample = Object.values(w.livingWorld.clubs)[0];
assert.ok(sample);

// Initial windows operate independently of user offers.
for (let i = 0; i < 8; i++) NX.Season.finishWeek(w);
const events = w.livingWorld.events;
assert.ok(events.some(e => e.kind === 'quote' && e.buyer !== user.id && e.seller !== user.id));
assert.ok(events.some(e => e.kind === 'signed' && e.buyer !== user.id && e.seller !== user.id));
assert.ok(Object.values(w.livingWorld.clubs).some(d => d.assignments.length > 0 && Object.values(d.targets).some(t => t.reports >= 2)));
assert.ok(Object.values(w.sponsorship.contracts).some(c => c.club !== user.id));
assert.equal(w.week, 8);

// The same simulation inputs after a save produce the same club decisions.
let resumed = roundtrip(w);
NX.Season.finishWeek(w);
NX.Season.finishWeek(resumed);
assert.ok(JSON.stringify(w.livingWorld) === JSON.stringify(resumed.livingWorld), 'club decisions diverged after reloading');
assert.ok(JSON.stringify(w.history.transfers) === JSON.stringify(resumed.history.transfers), 'transfer history diverged after reloading');

// A real club with a first-team target accepts an affordable structured offer.
resumed.week = 13;
const buyer = resumed.clubs[resumed.userClub];
buyer.money = 500e6;
const target = Object.values(resumed.players).find(p => p.club && p.club !== buyer.id && !p.untouchable
  && !p.retired && !p.youth && !p.loan && p.pos !== 'GK' && p.ovr >= 55 && p.ovr <= 68 && resumed.clubs[p.club].squad.length > 20);
assert.ok(target);
const seller = resumed.clubs[target.club];
const fixed = Math.max(1e6, Math.round(NX.Market.askingPrice(resumed, target, buyer) * 1.35));
const terms = { fee: fixed, wage: Math.ceil(NX.Market.demandWage(resumed, target, buyer) * 1.32), years: 3, playtime: 'key', upfront: 0.6, installments: 2, bonus: 1e5 };
const sent = LW.playerBid(resumed, target, buyer, terms);
assert.ok(sent.ok, sent.why);
const first = resumed.inbox.find(x => x.deal === sent.deal.id);
const preview = LW.previewReply(resumed, first, '总价保持不变，首付从60%降到40%，剩余部分分两年付清，二次转会分成提高到12%。');
assert.deepEqual(LW.parseRevision('首付从60%降到40%，剩余部分分两年付清，二次转会分成提高到12%。'), { upfront: 0.4, sellOn: 0.12, installments: 2 });
assert.ok(preview.proposal, preview.reply);
assert.equal(preview.proposal.terms.fee, fixed);
assert.ok(LW.confirmReply(resumed, preview.proposal).ok);
assert.equal(resumed.livingWorld.offers[sent.deal.id].version, 2);
assert.equal(LW.confirmReply(resumed, preview.proposal).ok, false);
assert.ok(LW.reserve(resumed, buyer.id).cash >= fixed + 1e5);

// Isolated settlement checks the actual shared market and scheduled accounting.
const active = resumed.livingWorld.offers[sent.deal.id];
const before = buyer.money;
const sellerBefore = seller.money;
assert.ok(LW.settle(resumed, active).ok);
assert.equal(buyer.money, before - Math.round(fixed * 0.4));
assert.equal(seller.money, sellerBefore + Math.round(fixed * 0.4));
assert.equal(target.club, buyer.id);
assert.equal(resumed.livingWorld.liabilities.filter(x => x.deal === active.id).length, 3);
assert.equal(LW.settle(resumed, active).ok, false);
assert.deepEqual(roundtrip(resumed).livingWorld.liabilities, JSON.parse(NX.Save.serialize(resumed).data).livingWorld.liabilities);

const ai = Object.values(w.clubs).find(c => c.id !== user.id);
const head = NX.Club.staffOf(w, ai, 'head');
const analyst = NX.Club.staffOf(w, ai, 'analyst');
head.rating = 88;
analyst.rating = 88;
user.matchScouting = Array.from({ length: 6 }, () => ({ formation: '4-2-3-1', press: 5, tendency: { left: 20, right: 2 } }));
const spec = LW.prepareMatch(w, ai, user, NX.Club.teamSpec(w, ai, 'ai'));
assert.equal(spec.tactics.coverFlank, 'right');
assert.equal(spec.tactics.passing, 'long');
assert.deepEqual(spec.mgr, {});

// A seven-day advance executes the same fixtures, RNG and economic updates as a week.
const whole = roundtrip(initial);
const daily = roundtrip(initial);
NX.Season.advanceWeek(whole);
for (let day = 0; day < 7; day++) NX.Season.advanceDay(daily);
assert.ok(NX.Save.serialize(whole).data === NX.Save.serialize(daily).data, 'week zero differs after daily progression');
NX.Season.advanceWeek(whole);
for (let day = 0; day < 7; day++) NX.Season.advanceDay(daily);
assert.ok(NX.Save.serialize(whole).data === NX.Save.serialize(daily).data, 'fixtures or club decisions diverge when advancing daily');

console.log('Living World: v3 migration, eight weeks of autonomous trading and sponsorship, deterministic reload, versioned negotiation, single settlement, and tactical scouting');
