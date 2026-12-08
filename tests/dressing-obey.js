const assert=require('node:assert/strict'),NX=require('./load');
const w=NX.World.create({seed:'dressing-obey080',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
const c=w.clubs[w.userClub],D=NX.Dressing,O=NX.Obey,p=w.players[c.squad[0]],id='player:'+p.id;
const P=NX.Empire.initProfile(w);P.wealth=10000;const cash=c.money;
const a=O.buy(w,'kerastase');assert.ok(a.ok);assert.equal(P.wealth,9958);assert.equal(c.money,cash);assert.ok(O.use(w,a.item.iid).ok);O.comment(w);
const before=NX.World2.edge(w,'ME',p.id)?.v||0;
assert.ok(O.gift(w,a.item.iid,id).ok);assert.ok(NX.World2.edge(w,'ME',p.id).v>before);assert.equal(O.state(w).owned.length,0);
assert.ok(!O.gift(w,a.item.iid,id).ok);const s=w.staff[c.staff.head];const b=O.buy(w,'libre');assert.ok(O.gift(w,b.item.iid,'staff:'+s.id).ok);
const other=Object.values(w.players).find(p=>p.club!==c.id&&!p.retired),initial=D.report(w,other)[0];assert.ok(D.scout(w,other.id).ok);w.week++;D.weekly(w);assert.ok(D.report(w,other)[0].high-D.report(w,other)[0].low<initial.high-initial.low);
const r=D.room(w);assert.ok(r.groups.length&&r.board.length);assert.ok(D.mediate(w,r.groups[0].key).ok);assert.ok(!D.mediate(w,r.groups[0].key).ok);
NX.Diff.setKey(w,'matchAI','hard');p.morale=30;
for(const mode of ['manual','assist','auto']){const start=D.beginPress(w,mode);assert.ok(start.ok);const sess=start.session;assert.equal(sess.mode,mode);assert.ok(sess.items.some(x=>x.target===id));assert.ok(sess.items.every(x=>x.choices.length===3));while(!sess.done){const f=sess.items[sess.index];assert.ok(D.answer(w,sess.id,f.choices[0].text,'support').ok);}assert.ok(sess.average>0);w.week++;}
assert.equal(D.state(w).press.history.length,3);const copy=NX.Save.restore(NX.Save.makeRecord(w,'dressing','dressing')).w;assert.deepEqual(copy.dressing,w.dressing);assert.equal(copy.profile.wealth,P.wealth);
console.log('Dressing groups, staff trust, three press modes, scouting progression, Obey personal money/gift/use and save passed.');
