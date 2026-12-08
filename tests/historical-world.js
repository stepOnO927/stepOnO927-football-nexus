const assert=require('node:assert/strict');
const NX=require('./load');
function career(key,year){return NX.World.create({seed:'historical-world-'+key,year,settings:{mode:'real',classic:true,realClub:key,realEra:year}});}
const w=career('SHS',2018), all=Object.values(w.clubs), by=Object.fromEntries(all.filter(c=>c.realKey).map(c=>[c.realKey,c]));
assert.equal(Object.keys(by).length,NX.ClubArchive.stats.identities);
assert.equal(all.filter(c=>c.realKey).length,NX.ClubArchive.stats.identities);
assert.equal(all.filter(c=>c.mixedHistory).length,70);
for(const c of all.filter(c=>c.mixedHistory)){assert.ok(c.squad.filter(id=>w.players[id].real).length>=8,c.realKey+' mixed team lacks real players');assert.ok(NX.ClubArchive.roster(c.realKey,c.era).every(p=>p.source.startsWith('https://')&&p.year>=1995&&p.year-p.birth>=17));}
for(const key of ['SHS','SHP','BGO','SDT','GZE','JSU','DLY','TJT']){
  const c=by[key]; assert.equal(c.country,'CHN');assert.equal(c.league,'CHN1');
  assert.ok(c.squad.filter(id=>w.players[id].real).length>=18,key+' lost historical squad');
}
assert.equal(by.AJA.league,'NED1');assert.equal(by.SCP.league,'POR1');
assert.ok(by.AJA.squad.filter(id=>w.players[id].real).length>=15);
assert.ok(by.SCP.squad.filter(id=>w.players[id].real).length>=15);
assert.equal(w.clubs[w.userClub].realKey,'SHS');assert.equal(by.SHS.era,2018);
assert.equal(w.leagues.find(l=>l.id==='CHN1').clubs.length,16);assert.equal(w.season.fixtures.CHN1.length,30);
assert.ok(w.leagues.find(l=>l.id==='CHN2').clubs.length>=8);
assert.equal(new Set(w.leagues.flatMap(l=>l.clubs)).size,all.length);
assert.equal(w.leagues.flatMap(l=>l.clubs).length,all.length);
const persons=Object.values(w.players).filter(p=>p.real).map(p=>p.person);
assert.equal(new Set(persons).size,persons.length);
assert.ok(w.season.europe.domestic.every(id=>w.clubs[id].country!=='CHN'));
assert.ok(w.season.domestic.CHN,'Chinese cup missing');
const c=by.SHS, before=c.squad.slice();
for(const id of [...c.squad,...c.youth])w.players[id].injury=12;
const spec=NX.Club.teamSpec(w,c,'ai');
assert.equal(spec.players.length,11);assert.equal(new Set(spec.players.map(p=>p.id)).size,11);
assert.ok(spec.players.every(p=>p&&!p.injury));assert.ok(spec.players.some(p=>p.pos==='GK'));
assert.equal(spec.emergency.length,11);assert.deepEqual(c.squad,before);
const again=NX.Club.teamSpec(w,c,'ai');assert.deepEqual(again.players.map(p=>p.id),spec.players.map(p=>p.id));
const match=NX.Match.create({home:spec,away:NX.Club.teamSpec(w,by.SHP,'ai'),seed:'injury-cover'});match.fast=true;NX.Match.simulate(match);assert.ok(match.ended&&!match.forced);
assert.ok(Number.isFinite(NX.Club.strength(w,c)));
console.log('Expanded real clubs, Chinese league and cup, unique identities, emergency academy match passed.');
const p=career('SHP',2018); const port=p.clubs[p.userClub];assert.equal(port.era,2018);assert.equal(port.league,'CHN1');
assert.ok(port.squad.map(id=>p.players[id]).some(x=>x.latin==='Wu Lei'));
assert.ok(port.squad.map(id=>p.players[id]).some(x=>/Oscar/i.test(x.latin)));
const restored=NX.Save.restore(NX.Save.makeRecord(p,'port','Port')).w;assert.equal(restored.clubs[restored.userClub].realKey,'SHP');
console.log('Shanghai Port 2018 players and save restoration passed.');
