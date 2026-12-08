const assert=require('node:assert/strict'),N=require('./load');
const w=N.World.create({seed:'elite083',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
const cs=Object.values(w.clubs).filter(c=>c.eliteAI),players=cs.flatMap(c=>[...c.squad,...c.youth].map(id=>w.players[id]));
assert.equal(cs.length,9);assert.equal(players.length,252);assert.equal(new Set(players.map(p=>p.aiPortrait)).size,252);
assert.ok(players.every(p=>!p.real&&N.Elite.portrait(p.aiPortrait)&&p.eliteGenerated));
assert.ok(cs.every(c=>c.squad.length===23&&c.youth.length===5&&N.Club.strength(w,c)>=75&&w.livingWorld.clubs[c.id]&&w.leagues.find(l=>l.id===c.league).clubs.includes(c.id)));
assert.equal(new Set(cs.map(c=>N.Elite.crest(c.eliteKey))).size,9);
assert.equal(new Set(cs.map(c=>JSON.stringify(w.livingWorld.clubs[c.id].strategy))).size,9);
assert.ok(N.HeritageData.entries.every(d=>Object.values(w.clubs).some(c=>c.realKey===d.key)));
assert.equal(new Set(w.leagues.flatMap(l=>l.clubs)).size,Object.keys(w.clubs).length);
assert.ok(w.leagues.every(l=>l.clubs.length<=20));
const arc=cs.find(c=>c.eliteKey==='arcadia'),troy=w.staff[arc.staff.head],hannibal=w.staff[arc.staff.scout],odysseus=arc.squad.map(id=>w.players[id]).find(p=>p.elitePersonKey==='odysseus');
assert.equal(troy.name,'特洛伊');assert.equal(troy.rating,97);assert.equal(troy.loyalty,99);assert.equal(N.Club.staffRating(troy),97);assert.equal(hannibal.name,'拔卡汉尼拔');assert.equal(hannibal.rating,96);assert.ok(hannibal.scoutSkills.ability>=95);assert.equal(odysseus.name,'奥德修斯');assert.equal(odysseus.pos,'ST');assert.ok(odysseus.ovr>=92);assert.ok(!arc.rosterSimulated);
const real=Object.values(w.players).find(p=>p.real);assert.ok(!N.LivingWorld.eligible(cs[0],real));
const synthetic=Object.values(w.players).find(p=>!p.real&&!Number.isInteger(p.aiPortrait)&&!p.club);assert.ok(N.LivingWorld.eligible(cs[0],synthetic));N.Elite.tag(w,synthetic,cs[0]);const portrait=synthetic.aiPortrait;N.Elite.tag(w,synthetic,cs[0]);assert.equal(synthetic.aiPortrait,portrait);
const copy=N.Save.restore(N.Save.makeRecord(w,'elite','Elite')).w;assert.equal(Object.values(copy.clubs).filter(c=>c.eliteAI).length,9);assert.deepEqual(players.map(p=>[p.id,p.aiPortrait]),players.map(p=>[p.id,copy.players[p.id].aiPortrait]));
assert.equal(N.Elite.ensure(copy),0);assert.ok(N.Elite.nameTaken(w,'Manchester Werewolves'));assert.ok(N.Elite.nameTaken(w,'Liverpool'));
console.log('Nine elite clubs, 252 fictional players, unique portraits, original crests, independent AI policy, real-team retention, name reservations and save persistence passed.');

const allDefs=N.EliteData.defs;N.EliteData.defs=allDefs.slice(0,6);const legacy=N.World.create({seed:'arcadia-083-upgrade',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});N.EliteData.defs=allDefs;
const oldArc=Object.values(legacy.clubs).find(c=>c.eliteKey==='arcadia'),oldCoach=legacy.staff[oldArc.staff.head],oldScout=legacy.staff[oldArc.staff.scout],oldForward=oldArc.squad.map(id=>legacy.players[id]).find(p=>p.elitePersonKey==='odysseus');
for(const [p,n] of [[oldCoach,'Legacy Coach'],[oldScout,'Legacy Scout'],[oldForward,'Legacy Striker']]){delete p.elitePersonKey;p.name=n;}
oldArc.rosterSimulated=true;delete legacy.classic.elite084;legacy.version='0.8.3';const oldIds=Object.keys(legacy.clubs),money=legacy.clubs[legacy.userClub].money;
const upgraded=N.Save.restore(N.Save.makeRecord(legacy,'old-elite','Old elite')).w;assert.equal(Object.values(upgraded.clubs).filter(c=>c.eliteAI).length,9);assert.ok(oldIds.every(id=>upgraded.clubs[id]));assert.equal(upgraded.clubs[upgraded.userClub].money,money);
const ac=upgraded.clubs[oldArc.id];assert.equal(upgraded.staff[ac.staff.head].name,'特洛伊');assert.equal(upgraded.staff[ac.staff.scout].name,'拔卡汉尼拔');assert.ok(upgraded.staffFree.includes(oldCoach.id)&&upgraded.staffFree.includes(oldScout.id));assert.ok(ac.squad.includes(oldForward.id));assert.ok(!ac.rosterSimulated);assert.equal(N.Elite.ensure(upgraded),0);
console.log('0.8.3 save migration preserves clubs, money and original personnel while installing 3 teams and Arcadian legends.');
