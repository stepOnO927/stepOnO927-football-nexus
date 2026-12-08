const assert=require('node:assert/strict'),NX=require('./load');
const w=NX.World.create({seed:'real-career090',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}}),c=w.clubs[w.userClub],M=NX.ArchiveMarket;
let players=Object.values(w.players),arr=players.filter(p=>p.realCareerIntake),initial=arr.length;
assert.equal(initial,520);assert.ok(arr.filter(p=>p.club).length>=300);assert.ok(arr.every(p=>p.real&&p.source&&p.archiveBirth&&p.careerArchive?.source));
assert.ok(arr.some(p=>p.age<=21)&&arr.some(p=>p.age>=30));assert.equal(new Set(arr.map(p=>NX.M.FAMILY[p.pos])).size,4);assert.ok(Math.max(...arr.map(p=>p.ovr))-Math.min(...arr.map(p=>p.ovr))>=12);
const active=players.filter(p=>!p.retired&&p.club&&!p.youth&&p.ovr>=85);
assert.ok(active.filter(p=>p.real).length>active.length*.65,'real players must compete at the high end');
assert.ok(players.filter(p=>M.ordinary(w,p)&&!p.retired).every(p=>p.pot<=Math.max(p.ovr,M.potential(w,p))));
const e=w.season.europe;
for(const f of e.schedule.filter(x=>x.stage==='qualifier').slice())NX.Europe.complete(w,f,NX.Season.simFixture(w,f));
for(const f of e.schedule.filter(x=>x.stage==='group'&&x.round<3).slice())NX.Europe.complete(w,f,NX.Classic.quickSim(w,f,new NX.RNG(w.seed+f.key)));
const xi=NX.Europe.bestXI(w,e);assert.equal(xi.length,11);assert.ok(xi.filter(id=>w.players[id].real).length>=6,'simulation must not crowd real players out');console.log('Sample UEFA XI:',xi.filter(id=>w.players[id].real).length+'/11 real players');
const before=c.squad.slice();assert.equal(M.intake(w).added,0);assert.deepEqual(c.squad,before);
const names=new Set(arr.map(p=>p.person)),sample=arr.find(p=>p.club);
for(let i=1;i<=5;i++){w.year++;const r=M.intake(w);assert.equal(r.added,240);const newPlayers=Object.values(w.players).filter(p=>p.realCareerIntake&&p.intakeYear===w.year);for(const p of newPlayers){assert.ok(!names.has(p.person));names.add(p.person);}assert.ok(r.assigned>0);}
assert.equal(w.realCareer.total,1720);assert.deepEqual(c.squad,before);
const rebuilt=NX.Save.restore(NX.Save.makeRecord(w,'real','real')).w;assert.equal(rebuilt.realCareer.total,w.realCareer.total);assert.equal(M.intake(rebuilt).added,0);assert.equal(rebuilt.players[sample.id].person,sample.person);
const ordinary=NX.World.genPlayer(w,new NX.RNG('ordinary-ceiling'),{pos:'ST',ovr:99,age:18,wonderChance:1});assert.ok(ordinary.ovr<=92&&ordinary.pot<=95);
const elite=NX.World.genPlayer(w,new NX.RNG('elite-ceiling'),{pos:'ST',ovr:99,age:24,elite:true});assert.ok(elite.ovr>=95);
// Award uses minutes and actual scores, not a quota.
const real=arr.find(p=>p.pos==='GK'),fiction=players.find(p=>!p.real&&p.pos==='GK'),stats={};
stats[real.id]={apps:3,minutes:270,weightedRating:2160,rating:24};stats[fiction.id]={apps:3,minutes:3,weightedRating:30,rating:30};
assert.equal(NX.Europe.bestXI(w,{stats})[0],real.id);
stats[fiction.id]={apps:3,minutes:270,weightedRating:2430,rating:27};assert.equal(NX.Europe.bestXI(w,{stats})[0],fiction.id);
console.log('Real career archive, 520 initial plus 5 x 240 unique real arrivals, player-owned roster integrity, high rating distribution, ordinary cap, special elite exemption, award eligibility and save persistence passed.');
