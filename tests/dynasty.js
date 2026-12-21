const assert=require('node:assert/strict'), NX=require('./load'),Y=NX.Dynasty,O=NX.Obey;
const w=NX.World.create({seed:'dynasty-010',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}}),c=w.clubs[w.userClub],opp=Object.values(w.clubs).find(x=>x.id!==c.id),p=w.players[c.squad[0]],other=w.players[c.squad[1]],P=NX.Empire.initProfile(w);
assert.equal(NX.ObeyHome.length,500);assert.equal(O.catalog.length,621);assert.equal(new Set(O.catalog.map(x=>x.id)).size,621);assert.equal(new Set(NX.ObeyHome.map(x=>x.kind)).size,300);
const S=Y.state(w),now=NX.Deals.stamp(w);Y.weekly(w);assert.ok(Y.dialogue(w).length>0);const state=JSON.stringify(S);Y.weekly(w);assert.equal(JSON.stringify(S),state);
S.needs[p.id]={club:c.id,type:'laundry',kinds:['滚筒洗衣机'],text:'洗衣机坏了',at:now,until:now+4,fulfilled:false};
S.needs[other.id]={...S.needs[p.id]};
const washer=O.catalog.find(x=>x.kind==='滚筒洗衣机'),soap=O.catalog.find(x=>x.kind==='沐浴露'),basket=O.catalog.find(x=>x.kind==='洗衣篮');
assert.equal(Y.productMatch(w,p.id,washer).level,2);assert.equal(Y.productMatch(w,p.id,basket).level,1);assert.equal(Y.productMatch(w,p.id,soap),null);
P.wealth=10000;const cash=c.money,old=NX.World2.edge(w,'ME',p.id)?.v||0;p.loyalty=50;p.morale=60;
const b=O.buy(w,washer.id),gift=O.gift(w,b.item.iid,'player:'+p.id);assert.ok(gift.ok&&gift.matched&&gift.delta>8);assert.equal(p.loyalty,54);assert.ok(p.morale>63);assert.ok(NX.World2.edge(w,'ME',p.id).v>old);assert.equal(Y.current(w,p.id),null);assert.equal(c.money,cash);
assert.ok(!O.gift(w,b.item.iid,'player:'+p.id).ok);const b2=O.buy(w,washer.id);assert.ok(!O.gift(w,b2.item.iid,'player:'+p.id).ok);
const wrong=O.buy(w,soap.id);assert.ok(O.gift(w,wrong.item.iid,'player:'+other.id).ok);assert.ok(Y.current(w,other.id));assert.equal(c.money,cash);
const coach=w.staff[c.staff.head];assert.ok(coach);const pupil=c.squad.map(id=>w.players[id]).find(x=>x.age<=24);assert.ok(pupil);
const original={...c.tactics};const f={home:c.id,away:opp.id,key:'DYNASTY'};
for(let i=0;i<20;i++){const fixture={...f,key:f.key+i};const result={teams:[{score:2,tactics:{press:4,line:4},startingPlayers:[pupil.id]},{score:1,tactics:{press:2,line:2}}]};Y.recordMatch(w,fixture,result);Y.recordMatch(w,fixture,result);}
const r=Y.record(w,c);assert.equal(r.matches,20);assert.equal(r.wins,20);assert.equal(r.rivals[opp.id].matches,20);assert.equal(r.pupils[pupil.id].trust,40);assert.equal(Y.philosophy(r,c.tactics),'press');
opp.matchScouting=[{press:5,tendency:{through:20,left:15,right:1}},{press:5,tendency:{through:20,left:15,right:1}}];const plan=Y.report(w,c,opp);assert.ok(plan.tactics.counter&&plan.tactics.passing==='long'&&plan.notes.length===3);assert.deepEqual(c.tactics,original);assert.ok(Y.apply(w,c,opp));assert.equal(c.tactics.passing,'long');
const politics=Y.politics(w,c);assert.ok(politics.disciples.some(x=>x.id===pupil.id));assert.equal(Object.values(politics.factions).flat().length,c.squad.length);const candidate=politics.candidates.find(x=>x.id!==c.lineup.captain);assert.ok(Y.appoint(w,candidate.id).ok);assert.equal(c.lineup.captain,candidate.id);assert.ok(!Y.appoint(w,politics.candidates[0].id).ok);
// A coach changing clubs keeps a career, rather than a club-owned record.
const oldHead=opp.staff.head;opp.staff.head=coach.id;assert.equal(Y.record(w,opp),r);opp.staff.head=oldHead;
const forecast=NX.Discipline.predictionFixtures(w)[0];assert.ok(forecast);const odds=Y.probabilities(w,forecast);assert.equal(Object.values(odds).reduce((a,b)=>a+b,0),100);assert.ok(Object.values(odds).every(x=>x>0));
const bg=w.clubs[forecast.home];const beforeMatches=Y.record(w,bg)?.matches||0;const quick=NX.Classic.quickSim(w,forecast,new NX.RNG("dynasty-real-quick"));assert.ok(quick.teams[0].tactics);NX.Season.playFixture(w,forecast,quick);assert.equal(Y.record(w,bg).matches,beforeMatches+1);
const wealth=P.wealth;const next=NX.Discipline.predictionFixtures(w)[0];assert.ok(NX.Discipline.predict(w,next.key,'home').ok);NX.Discipline.settlePrediction(w,next,{teams:[{score:2},{score:1}]});NX.Discipline.settlePrediction(w,next,{teams:[{score:2},{score:1}]});assert.equal(w.predictions.points,3);assert.equal(P.wealth,wealth);assert.equal(c.money,cash);
const restored=NX.Save.restore(NX.Save.makeRecord(w,'dynasty','dynasty')).w;assert.deepEqual(restored.dynasty,w.dynasty);assert.deepEqual(restored.predictions,w.predictions);
delete restored.dynasty;assert.equal(Y.dialogue(restored).length,0);Y.weekly(restored);assert.ok(Y.dialogue(restored).length);
console.log('Dynasty: 500 home SKUs, 300 base types, exact gift, cooldown, loyalty, persistent coaching, rival record, captain, probabilities, save and old-save lazy migration passed.');
