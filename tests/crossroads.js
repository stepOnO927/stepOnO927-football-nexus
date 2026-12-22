const assert=require('node:assert/strict'), NX=require('./load'), X=NX.Crossroads;
const w=NX.World.create({seed:'crossroads-regression',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
const c=w.clubs[w.userClub], all=()=>Object.values(w.players).filter(p=>p.crossroads);
assert.equal(NX.VERSION,NX.CHANGELOG[0].v);
assert.equal(NX.CrossroadsRows.length,500);
const norm=s=>s.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^a-z ]/g,'').split(' ').sort().join('');
const names=new Set([...NX.ArchiveMarket.entries(),...Object.values(NX.REAL.players)].map(e=>norm(e.latin)));
for(const row of NX.CrossroadsRows){
  assert.ok(!names.has(norm(row[2])),row[2]); names.add(norm(row[2]));
  assert.ok(NX.Nation.BY[row[0]]);
}
assert.ok(all().length>0&&all().length<100);
assert.equal(X.intake(w),0);
const f={home:c.id,away:Object.keys(w.clubs).find(id=>id!==c.id),key:'crossroads-analysis',comp:'league'};
const S=NX.Season.simFixture(w,f);
NX.MatchReplay.record(w,f,S);
const trace=w.matchReplays[0].trace;
assert.ok(trace.frames.length>40);
assert.ok(trace.analysis.edges.length>0);
assert.ok(trace.analysis.shots.every(x=>Number.isFinite(x[2])&&Number.isFinite(x[3])));
console.log('Tactics:',trace.frames.length,trace.analysis.edges.length,trace.analysis.shots.length);
const youth=c.youth.slice(),a=X.choices(w,c)[0],cash=c.money;
assert.ok(X.sign(w,a.i));assert.ok(!X.sign(w,a.i));assert.equal(c.money,cash-a.cost);
c.project.progress=a.goal;w.week=c.project.end;X.weekly(w);assert.equal(c.money,cash-a.cost+a.reward);
X.weekly(w);assert.equal(c.money,cash-a.cost+a.reward);
const p={...w.players[c.squad[0]],age:18,nat:'JPN',ovr:62,pot:84,professionalism:87,injury:0,ban:0,morale:75,youth:false,real:true,fluency:{}};
const q={...p,real:false,fluency:{}};
const before=X.level(p,'西班牙语');
for(let i=0;i<30;i++){X.develop(w,p,c,0);X.develop(w,q,c,90);}
assert.equal(p.pot,78);assert.ok(q.pot>84);assert.ok(X.level(p,'西班牙语')>before);
for(let y=2024;y<=2040;y++)for(const k of [0,10,20,30]){
  w.year=y;w.week=k;X.intake(w);assert.equal(X.intake(w),0);
}
const rows=all();assert.equal(rows.length,500);assert.equal(new Set(rows.map(p=>p.person)).size,500);
assert.ok(rows.some(p=>p.youth)&&rows.some(p=>!p.club));
assert.ok(rows.every(p=>p.youth?w.clubs[p.club].youth.includes(p.id):w.freeAgents.includes(p.id)));
assert.ok(youth.every(id=>c.youth.includes(id)));
console.log('Crossroads 500 · academy',rows.filter(p=>p.youth).length,'free',rows.filter(p=>!p.club).length);

for(let i=0;i<8;i++){
 w.week=i*4;
 const d=X.partner(w,c);
 assert.ok(d&&d.choices.length===2);
 const index=d.choices.findIndex(x=>!x.blocked);
 const amount=d.choices[index].cost,prior=c.money;
 assert.ok(X.decide(w,d.key,index));
 assert.equal(c.money,prior+amount);
 assert.equal(X.decide(w,d.key,index),false);
 assert.equal(X.partner(w,c),null);
}
console.log('Commercial choices and idempotency passed.');

const duo=c.squad.map(id=>w.players[id]).filter(p=>p.club===c.id).slice(0,2);
c.rift={senior:duo[0].id,junior:duo[1].id,remaining:3};
assert.ok(X.resolve(w,'junior'));
assert.equal(X.resolve(w,'joint'),false);
X.fixture(w,{home:c.id,away:'other'},{_quick:true,_ps:[{pid:duo[1].id,team:0,st:{mins:51}}]});
assert.equal(c.rift.minutes,51);
const beforeTrust=X.choices(w,c)[0].reward;
c.partnerTrust=5;
assert.ok(X.choices(w,c)[0].reward>beforeTrust);

c.rift.minutes=0;
duo[1].injury=2;w.week=31;X.weekly(w);
assert.equal(c.rift.remaining,3);
duo[1].injury=0;duo[1].ban=1;w.week++;X.weekly(w);
assert.equal(c.rift.remaining,3);
duo[1].ban=0;w.week++;X.weekly(w);
assert.equal(c.rift.remaining,2);
assert.equal(new Set(c.boardTopics).size,8);
const calendar=NX.World.create({seed:'real-birth',year:2024,settings:{archiveAges:'calendar',classic:true,mode:'real',realClub:'BAR'}});
for(let year=2024;year<2033;year++){
 calendar.year=year;
 for(const wk of [0,10,20,30]){
   calendar.week=wk;X.intake(calendar);
   for(const p of Object.values(calendar.players).filter(p=>p.crossroads)){
     assert.equal(p.birthYear,Number(p.crossroads.dob.slice(0,4)));
     assert.ok(p.age>=16&&p.age<=36);
   }
 }
}
assert.ok(Object.values(calendar.players).some(p=>p.crossroads));
console.log("Birth-year, topic history and injury pauses passed");
