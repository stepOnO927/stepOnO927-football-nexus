const assert=require('node:assert/strict'),NX=require('./load');
const w=NX.World.create({seed:'complete063',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}}),c=w.clubs[w.userClub];
const people=Object.values(w.players).filter(p=>p.archiveMarket);
assert.equal(people.length,132);assert.ok(people.every(p=>p.real&&p.source&&w.freeAgents.includes(p.id)));
assert.equal(new Set(Object.values(w.players).filter(p=>p.real).map(p=>p.person)).size,Object.values(w.players).filter(p=>p.real).length);
assert.ok(people.some(p=>p.age<=21)&&people.some(p=>p.age>=35));assert.equal(new Set(people.map(p=>NX.M.FAMILY[p.pos])).size,4);
assert.ok(Math.max(...people.map(p=>p.ovr))-Math.min(...people.map(p=>p.ovr))>=20);
assert.equal(NX.ArchiveMarket.seed(w),0);console.log('132 real market players',Math.min(...people.map(p=>p.ovr)),Math.max(...people.map(p=>p.ovr)));
const p=w.players[c.squad[0]],f={home:c.id,away:Object.keys(w.clubs).find(id=>id!==c.id),comp:'league'};
for(let i=0;i<7;i++)NX.Suspensions.record(p,f,{yellow:1},w.year);
assert.ok(!p.ban); NX.Suspensions.record(p,{...f,comp:'cup'},{yellow:1},w.year);assert.ok(!p.ban);
NX.Suspensions.record(p,f,{yellow:1},w.year);assert.equal(p.ban,1);
NX.Suspensions.serve(w,f);assert.equal(p.ban,0);NX.Suspensions.record(p,f,{red:true},w.year);assert.equal(p.ban,1);
NX.Suspensions.serve(w,f);assert.equal(p.ban,0);
const supply=NX.Supply, catalog=supply.catalog(),prod=Object.values(catalog).find(x=>x.eff==='train');assert.equal(Object.keys(catalog).length,301);assert.ok(!supply.add(w,prod.id,-1).ok);
const money=c.money;assert.ok(supply.add(w,prod.id).ok);assert.ok(supply.checkout(w).ok);assert.equal(c.money,money-prod.price);for(let i=0;i<prod.ship+1;i++)supply.weekly(w);assert.ok(supply.effect(w,'train')>0);
const E=NX.Estate;E.ensureHome(w);const listing=E.listings(w).find(x=>x.price<c.money/3);assert.ok(listing);assert.ok(E.buy(w,listing).ok);assert.ok(!E.buy(w,listing).ok);assert.ok(E.sell(w,listing.id).ok);
const staff=Object.values(c.staff).map(id=>w.staff[id]).find(s=>NX.StaffWork.tasksFor(s.role).length),task=NX.StaffWork.tasksFor(staff.role)[0];assert.ok(NX.StaffWork.assign(w,staff.id,task.k).ok);assert.ok(!NX.StaffWork.assign(w,staff.id,task.k).ok);w.week+=task.weeks+1;NX.StaffWork.weekly(w);assert.ok(NX.StaffWork.st(w).history.length);assert.ok(NX.Theychat.threads(w).some(t=>t.contact.id==='staff:'+staff.id&&t.messages.length>=2));
const T=NX.Travel, dest=Object.values(w.clubs).find(x=>x.city!==c.city).city,flight=T.flights(w,c.city,dest,w.week,20).find(x=>x.cabins.some(b=>b.seats>=20&&b.perSeat));assert.ok(flight);const cabin=flight.cabins.find(b=>b.seats>=20&&b.perSeat);const trip=T.bookFlight(w,flight,cabin.cabin,20,{fixture:'test'});assert.ok(trip.ok);assert.ok(!T.bookFlight(w,flight,cabin.cabin,20,{fixture:'test'}).ok);assert.ok(T.cancelTrip(w,trip.trip.id).ok);
const hotel=T.hotels(w,dest).find(x=>x.rooms.some(r=>r.left>=10));const room=hotel.rooms.find(r=>r.left>=10),stay=T.bookHotel(w,hotel,room.id,10,1,w.week,{fixture:'test'});assert.ok(stay.ok);assert.ok(T.cancelStay(w,stay.stay.id).ok);
const restored=NX.Save.restore(NX.Save.makeRecord(w,'ops','ops')).w;assert.equal(restored.archiveMarketAdded,132);assert.ok(restored.supply.owned.length);assert.ok(restored.staffWork.history.length);
console.log('Discipline, purchasing, estate, tasks, trips, hotel, save round-trip passed.');

const originalSquad=c.squad.slice();assert.ok(NX.Classic.appoint(w,'ESP').ok);const v=NX.Nation.historicVersions('ESP').find(x=>x.year===2010)||NX.Nation.historicVersions('ESP').at(-1);const historical=NX.Nation.selectHistoric(w,v.year,v.source);assert.ok(historical.ok&&historical.matched>=18);assert.deepEqual(c.squad,originalSquad);assert.ok(w.nation.squad.every(id=>NX.Nation.eligible(w,w.players[id],'ESP')));assert.equal(new Set(Object.values(w.players).filter(p=>p.real).map(p=>p.person)).size,Object.values(w.players).filter(p=>p.real).length);console.log('Historical national roster selection preserves club contracts.');

const fresh=NX.World.create({seed:'new-save-idempotence',settings:{mode:'real',realClub:'BAR'}});const rec=NX.Save.makeRecord(fresh,'id','test');const strip=x=>JSON.stringify(x,(k,v)=>k==='created'||k.startsWith('_')?undefined:v);assert.equal(strip(NX.Save.restore(rec).w),strip(JSON.parse(rec.data)));console.log('Fresh non-classic save restore is idempotent.');
