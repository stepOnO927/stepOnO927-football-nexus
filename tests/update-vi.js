const assert = require('node:assert/strict');
const { NX, mk } = require('./fixtures.js');

const stage = seed => {
  const s = NX.Match.create({ home: mk(76), away: mk(76), seed, difficulty: 'expert' });
  s.setPiece = null;
  s.kickoff = null;
  return s;
};
const pass = stage('aimed-pass');
const carrier = NX.Match.carrier(pass);
const teammate = NX.MG.onPitch(pass, 0).find(p => p !== carrier && p.ref.pos !== 'GK');
NX.Match._i.setPos(pass, teammate, carrier.x - 4, carrier.y + 2);
const action = { type: 'aimPass', from: carrier.id, to: teammate.id, x: teammate.x + 1, y: teammate.y };
assert.equal(NX.Match.preview(pass, action).ap, 1);
assert.equal(NX.Match.preview(pass, action).ok, true);
assert.equal(NX.Match.act(pass, { ...action, x: Infinity }).ok, false);
assert.equal(NX.Match.act(pass, action).ok, true);
assert.equal(pass.teams[0].stats.passes, 1);

const defending = stage('standing-tackle');
const attacker = NX.Match.carrier(defending);
const defender = NX.MG.onPitch(defending, 1).find(p => p.ref.pos !== 'GK');
defending.phase = 'defense';
defending.teams[1].dp = 3;
NX.Match._i.setPos(defending, defender, attacker.x + 1, attacker.y);
const tackle = { type: 'standTackle', id: defender.id };
const front = NX.Match.defPreview(defending, tackle);
assert.equal(front.ok, true);
NX.Match._i.setPos(defending, defender, attacker.x - 1, attacker.y);
const rear = NX.Match.defPreview(defending, tackle);
assert.ok(front.p > rear.p && front.foulP < rear.foulP);
defending.rng.chance = p => p > 0;
assert.equal(NX.Match.defAct(defending, tackle).won, true);
assert.equal(defending.poss, 1);
assert.equal(defending.teams[1].stats.tackles, 1);

const penalties = NX.Match.create({ home: mk(76), away: mk(76), seed: 'penalties', penaltiesOnly: true });
assert.equal(penalties.phase, 'shootout');
assert.equal(NX.Match.shootoutKick(penalties, 0, 2).gkDir, 2);
for (let i = 0; i < 100 && !penalties.ended; i++) NX.Match.shootoutKick(penalties);
assert.ok(penalties.ended && penalties.result.pens[0] !== penalties.result.pens[1]);
assert.equal(penalties.result.home + penalties.result.away, 0);

const world = NX.World.create({ seed: 'update-vi', settings: { mode: 'real', realClub: 'BAR', realEra: 2015, pyramid: 'spain' } });
const club = world.clubs[world.userClub];
assert.equal(club.era, 2015);
assert.ok(world.leagues[0].name.includes('西甲') && world.leagues[1].name.includes('西乙'));
const roster = club.squad.map(id => world.players[id]);
for (const person of ['Lionel Messi', 'Luis Suárez', 'Neymar']) assert.ok(roster.some(p => p.person === person && p.era === 2015));
const people = Object.values(world.players).filter(p => p.real).map(p => p.person);
assert.equal(new Set(people).size, people.length);
const gk = roster.find(p => p.pos === 'GK'), cb = roster.find(p => p.pos === 'CB'), winger = roster.find(p => p.pos === 'LW');
const best = [gk, cb, winger].map(p => NX.Gear.recommend(world, p, { surface: 'FG' })[0].P.id);
assert.equal(new Set(best).size, best.length);
assert.ok(NX.BootData.ORIG.some(p => p.name === 'Aurora Sweeper'));

const away = NX.Life.upcomingAway(world)[0];
assert.ok(away);
NX.Life.book(world, away.key, 'economy', 'basic');
NX.Life.apply(world, away);
assert.ok(!NX.Life.upcomingAway(world).some(f => f.key === away.key));
assert.equal(NX.Life.book(world, away.key, 'economy', 'basic').ok, false);

const cup = world.season.continental;
assert.equal(cup.groups.flat().length, 8);
const scheduled = round => NX.Season.weekFixtures(world, NX.Season.CONTINENTAL_WEEKS[round]).filter(f => f.comp === 'continental');
for (let round = 0; round < 5; round++) {
  world.week = NX.Season.CONTINENTAL_WEEKS[round];
  const games = scheduled(round);
  assert.equal(games.length, round < 3 ? 4 : round === 3 ? 2 : 1);
  for (const f of games) {
    const s = NX.Match.create(NX.Season.matchSpec(world, f));
    assert.equal(s.knockout, round >= 3);
    const a = round === 1 ? 1 : 0;
    s.teams[0].score = 1;
    s.teams[1].score = a;
    s.result = { home: 1, away: a, winner: a ? -1 : 0, pens: null };
    NX.Season.playFixture(world, f, s);
    assert.equal(NX.Season.playFixture(world, f, s), null);
  }
  NX.Season.finishWeek(world);
}
assert.equal(cup.results.length, 15);
assert.equal(Object.values(cup.table).reduce((sum, t) => sum + t.pts, 0), 32);
assert.ok(cup.winner && world.clubs[cup.winner].continentalTitles === 1);
assert.ok(NX.Season.continentalTable(cup, 0).every(t => t.p === 3));

for (let n = 0; n < 3; n++) world.season.results.push({ comp: 'league', h: club.id, a: 'visitor', hs: 1, as: 0 });
const money = club.money;
assert.ok(NX.Club.claimSponsorGoal(world, club, 3));
assert.equal(NX.Club.claimSponsorGoal(world, club, 3), false);
assert.equal(club.money - money, club.sponsor.weekly);

// PR #7 shipped as 0.5.0 with schema v3. Exercise the upgrade with
// an active competition, a booked away trip and an already claimed bonus.
const { readFileSync } = require('node:fs');
const legacy = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : (() => {
  const w = NX.Save.restore(NX.Save.makeRecord(world, 'update-vi')).w;
  w.saveVersion = 3;
  w.version = '0.5.0';
  delete w.os;
  return { ...NX.Save.makeRecord(w, 'update-vi'), saveVersion: 3 };
})();
const original = JSON.parse(legacy.data);
const upgraded = NX.Save.restore(legacy);
const migrated = upgraded.w;
assert.equal(original.version, '0.5.0');
assert.equal(original.saveVersion, 3);
assert.deepEqual(upgraded.log, ['v3→v4']);
assert.equal(migrated.saveVersion, 4);
assert.deepEqual(migrated.leagues, original.leagues);
assert.deepEqual(migrated.season, original.season);
assert.deepEqual(migrated.travel, original.travel);
assert.deepEqual(migrated.gear, original.gear);
assert.deepEqual(migrated.history, original.history);
assert.deepEqual(migrated.clubs[migrated.userClub], original.clubs[original.userClub]);
assert.equal(NX.Club.claimSponsorGoal(migrated, migrated.clubs[migrated.userClub], 3), false);
const booked = Object.entries(migrated.travel)[0];
const balance = migrated.clubs[migrated.userClub].money;
assert.equal(NX.Travel.bookFlight(migrated, null, null, null, { fixture: booked[0] }).ok, false);
assert.equal(NX.Travel.bookHotel(migrated, null, null, null, null, null, { fixture: booked[0] }).ok, false);
assert.equal(migrated.clubs[migrated.userClub].money, balance);
assert.deepEqual(migrated.travel[booked[0]], booked[1]);
const current = NX.Save.restore(NX.Save.makeRecord(migrated, 'update-vi-v4'));
assert.deepEqual(current.log, []);
assert.deepEqual(current.w.season, original.season);
assert.deepEqual(current.w.freeAgents, migrated.freeAgents);
console.log('UPDATE VI: 画线传球、站立抢断、点球、年代阵容、分位置球鞋、洲际赛事、赞助奖励与 0.5.0 存档迁移通过');
