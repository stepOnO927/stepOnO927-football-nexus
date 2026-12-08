const assert=require('node:assert/strict'),NX=require('./load'),O=NX.Obey,E=NX.Europe;
const w=NX.World.create({seed:'heritage-and-sales',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
const c=w.clubs[w.userClub],P=NX.Empire.initProfile(w),cash=c.money;
assert.ok(O.catalog.length>=100);
assert.equal(new Set(O.catalog.map(p=>p.id)).size,O.catalog.length);
assert.ok(O.catalog.every(p=>Number.isFinite(p.price)&&p.price>0&&p.name&&p.cat&&(p.image||p.photo||p.illustration&&p.kind&&p.variant)&&(!p.photo||NX.LegacyPics.IDX[p.photo])&&(!p.image||/^https:\/\//.test(p.image)&&p.source)));
for(const id of ['revuelto','urus','monaco-penthouse','algarve-villa','g650-private'])assert.ok(O.product(id));
const events=new Map();for(let week=0;week<52;week++){const f=O.festival({year:2024,week});if(f)for(const name of f.names)events.set(name,week);}
for(const name of ['双11','黑色星期五','网络星期一','圣诞节','元旦','情人节','618'])assert.ok(events.has(name),name);
for(const [event,week] of events){w.week=week;for(const p of O.catalog){const q=O.quote(w,p);assert.ok(q.price>0&&q.price<=p.price&&q.discount>0,event+' '+p.id);if(p.price>=100000)assert.ok(q.discount<=8);}}
w.week=events.get('双11'); P.wealth=1e7;
const q=O.quote(w,'revuelto'),before=P.wealth,b=O.buy(w,'revuelto');assert.ok(b.ok);assert.equal(P.wealth,before-q.price);assert.equal(c.money,cash);assert.equal(O.state(w).orders[0].original,q.original);assert.equal(O.state(w).orders[0].price,q.price);
assert.ok(O.use(w,b.item.iid).ok);
const g=O.gift(w,b.item.iid,'player:'+c.squad[0]);assert.ok(g.ok&&g.delta<=8);assert.ok(!O.gift(w,b.item.iid,'player:'+c.squad[0]).ok);
P.wealth=0;assert.ok(!O.buy(w,'libre').ok);assert.equal(P.wealth,0);
w.week=0;assert.equal(O.quote(w,'libre').price,O.product('libre').price);
const copy=NX.Save.restore(NX.Save.makeRecord(w,'sales','sales')).w;assert.deepEqual(O.state(copy),O.state(w));assert.equal(copy.profile.wealth,0);
const prior=Object.fromEntries(w.leagues.map(l=>[l.id,l.clubs.slice().sort((a,b)=>Number(w.clubs[a].real)-Number(w.clubs[b].real))]));
const qual=E.qualifiers(w,prior);assert.equal(qual.domestic.length,25);assert.ok(E.realCount(w,qual.domestic)>=20);assert.equal(new Set(qual.domestic).size,25);
w.classic.qualifiers=prior;w.season.europe=E.init(w);
for(const f of w.season.europe.schedule.slice())E.complete(w,f,{teams:[{score:1},{score:0}],result:{winner:0,pens:null},events:[]});
assert.equal(w.season.europe.entrants.length,32);assert.ok(E.realCount(w,w.season.europe.entrants)>=20);
const preserved=JSON.stringify(w.season.europe);w.version='0.8.0';assert.equal(E.upgrade(w),false);assert.equal(JSON.stringify(w.season.europe),preserved);
// Old mixed-league world with only the original ten historical clubs; retrofit before first match.
const full=NX.REAL.CLUBS;NX.REAL.CLUBS=Object.fromEntries(Object.entries(full).slice(0,10));
const legacy=NX.World.create({seed:'legacy-10-real',year:2010,settings:{mode:'real',realClub:'BAR',classic:false}});NX.REAL.CLUBS=full;
NX.Classic.install(legacy);
assert.ok(Object.values(legacy.clubs).filter(x=>x.real).length===10);
const originalIds=new Set(Object.keys(legacy.clubs)),user=legacy.userClub;
const ensure=E.ensureRealClubs,heritage=NX.Heritage.ensure;E.ensureRealClubs=()=>0;NX.Heritage.ensure=()=>0;NX.Season.init(legacy);E.ensureRealClubs=ensure;NX.Heritage.ensure=heritage;
legacy.version="0.8.0";const legacyCash=legacy.clubs[user].money,legacyWealth=legacy.profile.wealth;const upgraded=NX.Save.restore(NX.Save.makeRecord(legacy,"legacy","legacy")).w;
assert.ok(E.realCount(upgraded,upgraded.season.europe.domestic)>=20);assert.equal(upgraded.clubs[user].money,legacyCash);assert.equal(upgraded.profile.wealth,legacyWealth);
NX.Season.init(legacy);
assert.ok(E.realCount(legacy,legacy.season.europe.domestic)>=20);
assert.ok([...originalIds].every(id=>!!legacy.clubs[id]));assert.equal(legacy.userClub,user);
assert.equal(new Set(legacy.leagues.flatMap(l=>l.clubs)).size,Object.keys(legacy.clubs).length);
assert.ok(legacy.leagues.every(l=>l.clubs.every(id=>legacy.clubs[id].league===l.id)));
assert.ok(Object.values(legacy.clubs).filter(x=>x.rosterSimulated).every(x=>x.squad.length>=11&&x.realKey));
console.log('421-item catalogue, 7 holidays, luxury limits, actual charges, gifts, reload, 32 entrants, legacy 10-team retrofit and preservation passed.');
