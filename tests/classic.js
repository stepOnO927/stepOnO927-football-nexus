const assert=require('node:assert/strict');
const NX=require('./load');
const w=NX.World.create({seed:'two-benches-regression',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
const c=w.clubs[w.userClub];
const sizes={ENG:20,ESP:20,GER:18,ITA:20,FRA:18,CHN:16};
for(const [country,size] of Object.entries(sizes)){
  const L=w.leagues.find(l=>l.tier===0&&l.country===country);
  assert.equal(L.clubs.length,size);
  assert.ok(L.clubs.every(id=>w.clubs[id].country===country));
  assert.equal(w.season.fixtures[L.id].length,2*(size-1));
}
assert.equal(new Set(w.leagues.flatMap(l=>l.clubs)).size,Object.keys(w.clubs).length);
assert.ok(NX.Classic.appoint(w,'ESP').ok);
assert.notEqual(w.mode,'national');
const N=w.nation;
const linked=N.squad[0];
assert.equal(w.players[linked].id,linked);
const template=c.formation;
N.formation='5-3-2';
assert.equal(NX.Nation.teamClub(w,N.code,N.squad).formation,'5-3-2');
assert.equal(c.formation,template);
for(const week of NX.Classic.intl)assert.equal(NX.Season.weekFixtures(w,week).length,0);
assert.equal(Object.keys(w.livingWorld.clubs).length,Object.keys(w.clubs).length-1);
const finalWeek=NX.Classic.lastWeek(w);
const oldClock=NX.LivingWorld.stamp({...w,week:finalWeek});
assert.equal(NX.Deals.stamp({...w,year:w.year+1,week:0}),oldClock+1);
const qualifierDay={...w,week:2,weekDay:2};
assert.equal(NX.Season.dayFixtures(qualifierDay).filter(f=>f.comp==='europe').length,7);
assert.ok(NX.Season.dayFixtures(qualifierDay).every(f=>f.comp==='europe'));
const start=w.year, seasons=Number(process.env.CLASSIC_SEASONS||1);
for(let n=0;n<seasons;n++){
  const year=w.year;let expected, advanced=0;
  while(w.year===year){
    assert.ok(++advanced <= finalWeek+2, "season advancement exceeded its calendar");
    if(w.week===44){
      const e=w.season.europe;
      assert.equal(e.entrants.length,32);
      assert.ok(NX.Europe.realCount(w,e.entrants)>=20);
      assert.ok(e.groups.every(g=>g.length===4));
      assert.ok(e.entrants.every(id=>e.table[id].p===6));
      assert.deepEqual(e.rounds.map(t=>t.length),[8,4,2,1]);
      assert.equal(e.rounds[3][0].winner,null);
      for(const x of e.rounds[2])assert.ok(x.winner&&x.aggregate);
    }
    if(w.week===NX.Classic.lastWeek(w)){
      assert.ok(w.season.europe.winner);
      assert.equal(Object.keys(w.season.domestic).length,NX.Classic.domestic.length);
      assert.ok(Object.values(w.season.domestic).every(cup=>cup.winner));
      assert.equal(Object.keys(w.season.europe.results).length,132);
      expected=NX.Classic.top.flatMap(([country])=>{
        const l=w.leagues.find(l=>l.country===country&&l.tier===0);
        const table=NX.Season.table(w,l.id);
        assert.ok(table.every(r=>r.p===2*(sizes[country]-1)));
        return table.slice(0,5).map(r=>r.id);
      });
    }
    NX.Season.advanceWeek(w);
    if (w.year===year && w.week%10===0) console.log(year+" week "+w.week+" reached.");
  }
  if(NX.Europe.realCount(w,expected)>=20)assert.deepEqual(w.season.europe.domestic,expected);
  else {assert.equal(w.season.europe.domestic.length,25);assert.ok(NX.Europe.realCount(w,w.season.europe.domestic)>=20);if(expected.includes(w.userClub))assert.ok(w.season.europe.domestic.includes(w.userClub));}
  assert.ok(w.history.seasons.at(-1).europe.winner);
  assert.ok(Object.values(w.classic.internationalResults).some(rows=>rows.length>1));
  console.log(year+' season: all leagues, 132 European matches, champions and next-season qualification verified.');
}
assert.equal(w.year,start+seasons);
const copy=NX.Save.restore(NX.Save.makeRecord(w,'classic','Classic')).w;
assert.deepEqual(copy.season.europe,w.season.europe);
assert.deepEqual(copy.history.seasons,w.history.seasons);
assert.equal(copy.userClub,w.userClub);
console.log('Classic save round-trip and shared player identity passed.');

