'use strict';
// Fixed XI double round robins isolate coach learning from transfer budgets,
// fitness progression, changing schedules and academy intake.
// node tests/coach-duels.cjs [seed] [clubs] [years] [match|classic] [replays] [reset|frozen]
const assert=require('node:assert/strict'),N=require('./load');
// For a baseline, copy only this file into tests/ in a clean 0.15.2 checkout.
const [seed='coach-A',size='6',years='5',engine='match',replays='1',control='reset']=process.argv.slice(2);
assert([size,years,replays].every(n=>Number.isInteger(+n)&&+n>0));
assert(+size>=4 && +size<=16 && ['classic','match'].includes(engine));
assert(control==='reset' || (control==='frozen' && +years>=2));
const quick=engine==='classic';
let w=N.World.create({seed,settings:{mode:'random',difficulty:'expert'}});
const ids=Object.values(w.clubs).filter(c=>c.id!==w.userClub && w.livingWorld.clubs[c.id] && c.staff.head)
  .slice(0,+size).map(c=>c.id);
assert.equal(ids.length,+size);
const samples=[];
// Freeze only the coaches. Both sides still see current scouting reports.
let frozen;
function play(f,key,fast,reset){
 let view=w;
 if(reset){
  const coaches={...w.dynasty?.coaches};
  const id=w.clubs[reset].staff.head;
  if(frozen)coaches[id]=frozen[id];
  else delete coaches[id];
  view={...w,dynasty:{...w.dynasty,coaches}};
 }
 if(quick)return N.Classic.quickSim(view,f,new N.RNG(key));
 const p=N.Season.matchSpec(view,f,'ai','ai');
 p.seed=key;
 const S=N.Match.create(p);
 S.fast=fast;N.Match.simulate(S);
 assert(S.ended && !S.forced);
 return S;
}
function summary(rows){
 if(!rows.length)return null;
 const average=fn=>rows.reduce((s,x)=>s+fn(x),0)/rows.length;
 const points=average(x=>x.points);
 // Approximate within-schedule interval. Use independent world seeds as
 // replicates for inference across careers, not individual replay legs.
 const se=Math.sqrt(average(x=>(x.points-points)**2)/Math.max(1,rows.length-1));
 return {games:rows.length*2,points,interval:[points-1.96*se,points+1.96*se],
   gd:average(x=>x.gd),xgd:average(x=>x.xgd)};
}
for(let season=1;season<=+years;season++){
 const tactics={},modes=new Set(),plans=new Set(),observed=new Set(),start=samples.length;
 let k=0;
 for(let offset=1;offset<ids.length;offset++)for(let i=0;i<ids.length;i++){
  const home=ids[i],away=ids[(i+offset)%ids.length];
  const f={home,away,comp:'league',key:'coach-'+season+'-'+k++};
  const key=seed+'-'+f.key;
  // Swap the side with experience. The same rosters, scout reports, weather
  // and replay seed apply to both legs. Never learn from a replay.
  for(let j=0;(control==='reset'||frozen) && j<+replays;j++){
   const row={season,fast:(k+j)%4!==0,points:0,gd:0,xgd:0};
   for(let side=0;side<2;side++){
    const game=play(f,key+'-holdout-'+j,row.fast,side?home:away);
    const a=game.teams[side],b=game.teams[1-side];
    if(frozen)assert.equal(frozen[w.clubs[b.id].staff.head].matches,2*(ids.length-1));
    else assert(!b.scout?.lesson);
    row.points+=1.5*Math.sign(a.score-b.score);
    row.gd+=(a.score-b.score)/2;
    row.xgd+=(a.stats.xg-b.stats.xg)/2;
   }
   samples.push(row);
  }
  const S=play(f,key+'-train',true);
  for(const t of S.teams){
   const plan=t.openingPlan;
   if(t.scout?.lesson)observed.add(t.id);
   (tactics[t.id]||=[]).push(plan.press>=4 && plan.counter);
   if(t.scout)plans.add(t.scout.plan);
   modes.add([plan.style,plan.passing,plan.tempo,plan.press,plan.line,plan.counter].join('/'));
  }
  N.LivingWorld.recordMatch(w,S);N.Dynasty.recordMatch(w,f,S);N.Glory.result(w,f,S);
 }
 const locked=Object.values(tactics).filter(items=>items.every(Boolean)).length;
 assert(locked<ids.length/2);
 if(season>=2 && N.VERSION!=='0.15.2')assert.equal(observed.size,ids.length);
 console.log(JSON.stringify({seed,engine,control,season,training:k,locked,openings:modes.size,plans:plans.size,
    learned:observed.size,...summary(samples.slice(start))}));
 if(season===1 && control==='frozen')frozen=structuredClone(w.dynasty.coaches);
 if(season===2){
  const record=N.Save.makeRecord(w,'coach-test','coach-test','manual');
  const restored=N.Save.restore(record).w;
  assert.deepEqual(restored.dynasty,w.dynasty);
  w=restored;
 }
 w.year++;
}
const last=samples.filter(x=>x.season>=3);
console.log(JSON.stringify({seed,engine,control,overall:summary(samples),mature:last.length?summary(last):null,
 fast:quick?null:summary(samples.filter(x=>x.fast)),full:quick?null:summary(samples.filter(x=>!x.fast))}));
