const assert=require('node:assert/strict');
const {NX,gen,mk}=require('./fixtures');
const kane=gen('ST',90),ramos=gen('CB',88),pepe=gen('CB',85),keeper=gen('GK',89);
kane.name='Harry Kane';ramos.name='Sergio Ramos';pepe.name='Pepe';
const original=JSON.stringify([kane,ramos,pepe,keeper]);
const a=mk(75),b=mk(75);
a.players[0]=kane;
a.players[1]=keeper;
a.players[5]=pepe;
a.players[9]=ramos;
const S=NX.Match.create({home:a,away:b,seed:'free-roles',noLevelNorm:true});
const on=S.teams[0].on.map(id=>S.P[id]);
assert.equal(on[0].ref.pos,'GK');
assert.equal(on[0].ref.id,kane.id);
assert.equal(on[1].ref.pos,a.players[1]===keeper?NX.FORMATIONS[a.formation][1][0]:'CB');
for(const m of [on[0],on[1],on[5],on[9]]) {
 assert.equal(m.ref.ovr,NX.M.ratingAt(m.naturalRef,m.ref.pos));
 assert.ok(m.ref.ovr<m.naturalRef.ovr);
 assert.ok(Object.values(m.ref.sub).every(Number.isFinite));
}
assert.ok(on[0].ref.sub.div<50);
assert.equal(JSON.stringify([kane,ramos,pepe,keeper]),original);
const incoming=S.teams[0].bench.find(id=>S.P[id].ref.pos==='ST');
assert.ok(NX.Match.substitute(S,0,on[0].id,incoming).ok);
assert.equal(S.P[incoming].ref.pos,'GK');
assert.equal(S.P[incoming].naturalRef.pos,'ST');
S.fast=true;NX.Match.simulate(S);assert.ok(S.ended);assert.ok(S.teams.every(t=>Number.isFinite(t.score)));
const w=NX.World.create({seed:'staff-regression',year:2024,settings:{mode:'real',realClub:'BAR'}});
const c=w.clubs[w.userClub];
const L=NX.Club.autoLineup(w,c);
const tmp=L.slots[0];L.slots[0]=L.slots[9];L.slots[9]=tmp;
const fixed=L.slots.slice();const victim=w.players[fixed[2]];victim.injury=2;
NX.Club.validateLineup(w,c);
assert.equal(L.slots[0],fixed[0]);assert.equal(L.slots[9],fixed[9]);assert.notEqual(L.slots[2],victim.id);
assert.equal(new Set(L.slots).size,11);
function level(n){for(const role of ['fitness','physio']){const id='staff-test-'+role;w.staff[id]={id,role,rating:n,attrs:{pro:n,comm:n,mgmt:n,judge:n,exp:n,ethic:n}};c.staff[role]=id;}return NX.Club.staffEffects(w,c);}
const low=level(40), high=level(95);
assert.ok(high.training>low.training&&high.fatigue<low.fatigue&&high.injurySafety<low.injurySafety);
const p={fitness:30,injury:4,morale:50},q={...p};
for(let k=0;k<2;k++){NX.Club.recoverPlayer(w,c,p,low);NX.Club.recoverPlayer(w,c,q,high);}
assert.ok(q.injury<p.injury&&q.fitness>p.fitness&&q.morale>p.morale);
const player=w.players[c.squad.find(id=>w.players[id].pos!=='GK'&&w.players[id].ovr<85)];
const p1=JSON.parse(JSON.stringify(player)),p2=JSON.parse(JSON.stringify(player));
for(const x of [p1,p2]){x.injury=0;x.fitness=100;x.morale=60;x.trainCount=0;x.trainWeek=0;}
level(40);const t1=NX.Club.applyTraining(w,c,p1,'physical',.9);
level(95);const t2=NX.Club.applyTraining(w,c,p2,'physical',.9);
assert.ok(t1.ok&&t2.ok&&t2.gains.str.amt>t1.gains.str.amt&&t2.fatigue<t1.fatigue&&p2.morale>p1.morale);
console.log('Free position + staff effects passed', {goalkeeper:on[0].ref.ovr,low,high});
