const assert=require('node:assert/strict'),NX=require('./load');
const w=NX.World.create({seed:'identity-upgrade',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}}),c=w.clubs[w.userClub],p=Object.values(w.players).find(p=>p.real&&NX.REAL.players.some(e=>e.key===p.realKey));
const e=NX.REAL.players.find(e=>e.key===p.realKey),key=NX.Identity.norm(e.latin)+':'+e.birth;
NX.LegacyData={photos:{[key]:'people/h-test.jpg'},photoAliases:{}};
delete p.archiveBirth;p.age+=4;assert.notEqual(p.era-p.age,e.birth);assert.equal(NX.Identity.photo(p),'people/h-test.jpg');
const squad=c.squad.slice(),bank=c.money,year=w.year,week=w.week;w.version='0.6.2';delete w.archiveMarketVersion;const old=NX.Save.makeRecord(w,'old','old');const after=NX.Save.restore(old),r=after.w;
assert.equal(r.players[p.id].archiveBirth,e.birth);assert.deepEqual(r.clubs[r.userClub].squad,squad);assert.equal(r.clubs[r.userClub].money,bank);assert.equal(r.year,year);assert.equal(r.week,week);assert.ok(r.archiveMarketAdded>=100);assert.equal(NX.Save.restore(NX.Save.makeRecord(r,'new','new')).identityUpgrade,null);
const counts=[];for(const rating of [65,80,90,97]){let count=0;for(let i=0;i<1000;i++){const z={id:'p'+i,ovr:rating,ambition:58,professionalism:55,morale:75};if(NX.Temperament.profile(w,z).arrogant)count++;}counts.push(count);}assert.ok(counts.every((n,i)=>!i||n>counts[i-1]),counts.join(','));console.log('Aged legacy identity resolution, save data intact, real market migration and tiered pride',counts);
