'use strict';
const assert=require('node:assert/strict'),N=require('./load'),G=N.Glory;
const w=N.World.create({seed:'glory-26',settings:{mode:'real',realClub:'BAR',classic:true}});
const c=w.clubs[w.userClub],g=G.state(w),R=N.Referee;
assert.equal(R.hawkeye(.110).crossed,false);
assert.equal(R.hawkeye(.111).crossed,true);
assert.throws(()=>R.hawkeye(NaN));
for(const gx of [0,105]){
 const t={setup:{gx,v:20},save:{px:gx===0?1:104},result:'fumble'};
 assert.equal(R.reviewShot(t).crossed,true);
 t.result='parryDanger';assert.equal(R.reviewShot(t).crossed,false);
}
console.log('Archive intake',w.realCareer?.years[w.year]);assert.ok(w.realCareer.total>520);
const pool=Object.values(w.players).filter(p=>p.discovery);
assert.equal(pool.length,240);G.seed(w);assert.equal(w.glory.pool,240);
const p=pool[0],cash=c.money;
for(let i=0;i<4;i++)G.scout(w,p);
assert.equal(cash-c.money,60000);assert.ok(G.report(w,p).includes('潜力'));
const b=G.branch(w,'01');assert.notEqual(b.seed,w.seed);b.glory.trust=10;assert.equal(g.trust,55);
const restored=N.Save.restore(N.Save.makeRecord(b,'g1','copy','manual')).w;
assert.equal(restored.glory.trust,10);assert.equal(restored.glory.scouts[p.id],3);
let signed=false;
for(const player of pool){
 const before=c.money,q=G.quote(w,player);
 const msg=G.bid(w,player,3,5000,0);
 if(player.club===c.id){assert.equal(before-c.money,q.commission+q.fee+q.signOn);assert.equal(player.goalBonus,5000);signed=true;break}
 assert.equal(c.money,before,msg);
}
assert.ok(signed,'no eligible signing');
for(let j=0;j<4;j++)N.Season.advanceWeek(w);
assert.ok(Object.keys(g.reports).length>0);
assert.ok(g.case);G.resolve(w,true);assert.equal(g.case,null);
const f=N.Season.userFixtures(w)[0]||N.Season.weekFixtures(w)[0];
if(f){const spec=N.Season.matchSpec(w,f,'ai','ai');spec.difficulty='expert';
 const S=N.Match.create(spec);
 const original=N.Keeper.resolveShot;let forced=0;
 N.Keeper.resolveShot=(...args)=>{
   const out=original(...args);
   if(out.save&&forced<2){
     out.result='fumble';out.save.px=out.setup.gx+(out.setup.gx? -1:1)*(out.setup.v*.085-.11+(forced===0?.01:-.01));forced++;
   }
   return out;
 };
 try{N.Match.simulate(S)}finally{N.Keeper.resolveShot=original}
 assert.ok(S.ended);assert.equal(forced,2);
 assert.equal(S.lineReviews[0].crossed,false);assert.equal(S.lineReviews[1].crossed,true);
 assert.equal(S.shotLog.filter(s=>s.line)[1].result,'goal');console.log('Shots',S.shotLog?.length,'reviews',S.lineReviews?.length||0)}
const junior=G.academy(w).kids.find(k=>w.year-k.birth===14);
const size=c.youth.length;
assert.equal(G.register(w,junior),'注册成功');assert.equal(c.youth.length,size+1);
G.register(w,junior);assert.equal(c.youth.length,size+1);
console.log('GLORY PASS',w.week,Object.keys(g.reports).length);
require('./adaptive-ai');
require('./tactical-memory');
