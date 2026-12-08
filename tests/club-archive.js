const assert=require('node:assert/strict');
const NX=require('./load');
assert.equal(NX.ClubArchive.stats.clubs,150);assert.equal(NX.ClubArchive.stats.identities,227);
assert.equal(NX.ClubArchive.stats.seasons,335);assert.equal(NX.ClubArchive.stats.mixedClubs,70);
for(const [id,e] of Object.entries(NX.ClubArchive.eras)){
  const rows=NX.ClubArchive.roster(e.club,e.era);
  assert.ok(rows.length>=11,id+' incomplete historical roster');
  assert.ok(rows.every(p=>NX.M.POS.includes(p.pos)&&p.attrs.length===6&&p.attrs.every(Number.isFinite)),id+' invalid player');
  const active=NX.ClubArchive.activeRoster(e.club,e.era);
  assert.ok(active.length<=30,id+' too many starters');
  assert.equal(new Set(active.map(p=>p.person)).size,active.length,id+' duplicate person');
}
for(const [key,year] of [['BAR',2011],['AJA',2019],['LEI',2016],['B04',2024]]){
  const w=NX.World.create({seed:'history-'+key,year,settings:{mode:'real',classic:true,realClub:key,realEra:year}});
  const c=w.clubs[w.userClub];
  assert.equal(c.realKey,key);
  assert.equal(c.era,year);
  assert.ok(c.squad.length<=34&&c.squad.filter(id=>w.players[id].real).length>=11);
  assert.ok(Object.values(w.clubs).filter(c=>c.realKey===key).length===1);
  assert.ok(c.lineup.slots.every(id=>w.players[id]));
  assert.equal(w.leagues.find(l=>l.id===c.league).country,c.country);
  const p=Object.values(w.players).filter(p=>p.real);
  assert.equal(new Set(p.map(x=>x.person)).size,p.length,'duplicate players '+key);
  const record=NX.Save.makeRecord(w,'history-test',key);
  const restored=NX.Save.restore(record).w;
  assert.equal(restored.clubs[restored.userClub].era,year);
  console.log(key,year,c.name,c.league,c.squad.filter(id=>w.players[id].real).length,'real players');
}
console.log('Club archive: all 335 historical source squads and four real career starts verified.');
