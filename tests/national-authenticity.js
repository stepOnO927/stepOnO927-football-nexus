const assert = require('node:assert/strict');
const NX = require('./load');
const summaries=[];
for(const year of [1995,2005,2024]){
  const w=NX.World.create({seed:'national-archive-'+year,year,settings:{classic:true,mode:'real',realClub:'BAR'}});
  const globalSquad=new Set();
  const rows=NX.Nation.RAW.map(n=>{
    const ids=NX.Nation.aiSquad(w,n.code);
    assert.equal(ids.length,23,n.code+' roster size');
    assert.equal(new Set(ids).size,23,n.code+' roster duplicates');
    for(const id of ids){assert.ok(!globalSquad.has(id),'same player selected by two countries');globalSquad.add(id);}
    assert.ok(ids.every(id=>NX.Nation.eligible(w,w.players[id],n.code)),n.code+' eligibility');
    const xi=NX.Nation.bestXI(w,ids);
    assert.equal(xi.length,11,n.code+' incomplete XI');
    const real=ids.filter(id=>w.players[id].real).length;
    return {code:n.code,real,strength:NX.Nation.strengthOf(w,ids)};
  });
  const by=Object.fromEntries(rows.map(n=>[n.code,n]));
  const total=rows.reduce((s,n)=>s+n.real,0), fraction=total/(23*rows.length);
  assert.ok(fraction>=.88,'real player share '+fraction);
  assert.ok(rows.every(n=>n.real>=15),'at least one team has too many invented players');
  assert.ok(by.BRA.strength-by.SMR.strength>=35,'elite and minnow too similar');
  assert.ok(by.JPN.strength>by.CHN.strength+4,'regional strength gap');
  assert.ok(by.CHN.strength>by.SMR.strength+10,'middle tier too weak');
  const people=Object.values(w.players).filter(p=>p.real);
  assert.equal(new Set(people.map(p=>p.person)).size,people.length,'duplicate person identity');
  const before=Object.keys(w.players).length;
  const userSquad=w.clubs[w.userClub].squad.slice();
  NX.Nation.ensurePools(w);
  assert.equal(Object.keys(w.players).length,before,'archive seeded twice');
  assert.deepEqual(w.clubs[w.userClub].squad,userSquad,'changed user club without consent');
  const matchRng=new NX.RNG('tier-check-'+year);
  let wins=0, goals=0;
  for(let i=0;i<100;i++){const [a,b]=NX.Nation.quick(w,'BRA','SMR',matchRng);if(a>b)wins++;goals+=a-b;}
  assert.ok(wins>=85,'elite team did not usually win');
  assert.ok(goals>=200,'goal gap too small');
  if(year===2024){
    const r=NX.Classic.appoint(w,'ESP');assert.ok(r.ok);
    assert.ok(w.nation.squad.filter(id=>w.players[id].real).length>=20);
    const copy=NX.Save.restore(NX.Save.makeRecord(w,'national-archive','national archive')).w;
    assert.equal(copy.nationalPoolVersion,1);
    assert.deepEqual(copy.nation.squad,w.nation.squad);
    assert.deepEqual(copy.clubs[w.userClub].squad,userSquad);
    assert.equal(Object.keys(copy.players).length,Object.keys(w.players).length);
    const matchWorld=NX.World.create({seed:'nation-match-engine',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
    assert.ok(NX.Classic.appoint(matchWorld,'BRA').ok);
    let fullWins=0, fullGF=0, fullGA=0;
    for(let i=0;i<20;i++){
      const match=NX.Match.create(NX.Nation.matchSpecFor(matchWorld,{home:'BRA',away:'SMR',key:'national-full-'+i},'ai'));
      match.fast=true;NX.Match.simulate(match);
      const a=match.teams[0].score,b=match.teams[1].score;fullWins+=a>b;fullGF+=a;fullGA+=b;
    }
    assert.ok(fullWins>=15 && fullGF>fullGA+30,'full match engine did not reflect strength gap');
    console.log('Full engine Brazil vs San Marino: '+fullWins+'/20 wins, goals '+fullGF+':'+fullGA);
    copy.year++;
    const gk=Object.values(copy.players).filter(p=>p.nat==='SMR'&&p.pos==='GK');
    for(const p of gk)p.retired=true;
    NX.Nation.ensurePools(copy);
    assert.ok(NX.Nation.aiSquad(copy,'SMR').some(id=>copy.players[id].pos==='GK'),'retired goalkeeper not replaced');
  }
  summaries.push({year,countries:rows.length,real:total,slots:23*rows.length,fraction:+(fraction*100).toFixed(1),minReal:Math.min(...rows.map(n=>n.real)),strong:by.BRA.strength.toFixed(1),middle:by.CHN.strength.toFixed(1),weak:by.SMR.strength.toFixed(1),wins});
}
const standalone=NX.World.create({seed:'standalone-legacy',settings:{mode:'random',era:2005}});
NX.Nation.setup(standalone,new NX.RNG('legacy-setup'),{code:'ISL',role:'full',diff:'standard'});
const archived=Object.values(standalone.players).filter(p=>p.nationalArchive&&p.nat==='ESP');
assert.ok(archived.some(p=>p.nationalArchive.year<=2006),'legacy era selection ignored');
assert.ok(standalone.nation.squad.filter(id=>standalone.players[id].real).length>=17);
// Reproduce the long-season injury/suspension crash: a saved squad may become
// unusable between two international windows. Actual match must still have XI.
const crisis=NX.World.create({seed:'national-injury-crisis',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
assert.ok(NX.Classic.appoint(crisis,'ESP').ok);
const saved=crisis.nation.squad.slice(), before=crisis.clubs[crisis.userClub].squad.slice();
for(const p of NX.Nation.pool(crisis,'ESP')){p.injury=4;}
const spec=NX.Nation.matchSpecFor(crisis,{home:'ESP',away:'FRA',key:'injury-crisis'},'ai');
for(const side of [spec.home,spec.away]){
  assert.equal(side.players.length,11);
  assert.ok(side.players.every(Boolean));
  assert.equal(new Set(side.players.map(p=>p.id)).size,11);
  assert.ok(side.players.some(p=>p.pos==='GK'));
}
assert.deepEqual(crisis.nation.squad,saved);
assert.deepEqual(crisis.clubs[crisis.userClub].squad,before);
const crisisMatch=NX.Match.create(spec);crisisMatch.fast=true;NX.Match.simulate(crisisMatch);
assert.ok(crisisMatch.ended);
console.log(JSON.stringify(summaries,null,2));
console.log('National authenticity, tier balance, duplicate guards, replenishment and save round-trip passed.');
