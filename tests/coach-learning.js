'use strict';
const assert=require('node:assert/strict');
const {NX:N,mk}=require('./fixtures'),Y=N.Dynasty;
const w={year:2027,week:1,staff:{one:{id:'one'},two:{id:'two'}},clubs:{},players:{}};
const a=w.clubs.a={id:'a',staff:{head:'one'},tactics:N.Tactics.fromTemplate('balanced')};
const b=w.clubs.b={id:'b',staff:{head:'two'},tactics:N.Tactics.fromTemplate('highpress')};
const intel=t=>Array.from({length:6},()=>({opening:t,conceded:1,tendency:{}}));
b.matchScouting=intel(b.tactics);
const spec=mk(77,'4-3-3',{tactics:a.tactics});
const prep=()=>Y.prepare(w,a,b,spec,a.tactics);
const opening=prep(),r=Y.record(w,a,true);
assert.equal(opening.scout.lesson,null);
// A comeback must not rescue a repeatedly failed opening.
const failed={teams:[{...opening,score:4,stats:{xg:2,passes:100,passOk:65,possTurns:50},
 openingReview:{created:0,against:1,margin:-1},halfTime:{created:0,against:1},
 shotMap:{shots:6,inside:3,insideXg:1.5,xg:2},
 finishes:{near:{normal:{n:3,residual:-1},finesse:{n:2,residual:.5}}}},
 {score:1,openingPlan:b.tactics,stats:{xg:1},shotMap:{central:1,xg:1}}]};
const record=(k,S=failed)=>Y.recordMatch(w,{key:'test-'+k,home:'a',away:'b'},S);
record(1);
assert.equal(prep().scout.lesson,null);
for(let i=2;i<=12;i++)record(i);
assert.notEqual(prep().scout.plan,opening.scout.plan);
const lesson=prep().scout.lesson;
assert(lesson.screen>0 && lesson.finish>0 && lesson.penetration>0);
assert(lesson.finishing.near.finesse>lesson.finishing.near.normal);
assert(lesson.lateRisk<0 && r.plans.advanced.break.sum<0);
const before=JSON.stringify(r);
record(12);
assert.equal(JSON.stringify(r),before);
const saved=JSON.parse(JSON.stringify(w));
assert.deepEqual(Y.prepare(saved,saved.clubs.a,saved.clubs.b,spec,a.tactics),prep());
const memory=JSON.stringify(r.plans.advanced);
b.matchScouting=intel(N.Tactics.fromTemplate('lowblock'));
const low=prep();
for(let i=0;i<50;i++){
 const S=structuredClone(failed);
 S.teams[0].scout=low.scout;
 S.teams[0].openingReview={created:1,against:0,margin:1};
 record(20+i,S);
}
assert.equal(JSON.stringify(r.plans.advanced),memory);
assert.equal(prep().scout.context,'block');
assert(r.plans.block.width.sum>0);
const history=JSON.stringify([r.plans,r.lessons,r.finishes]);
record(91,{...failed,forced:true});
record(92,{...failed,forfeit:1});
assert.equal(JSON.stringify([r.plans,r.lessons,r.finishes]),history);
const old=JSON.parse(JSON.stringify(w));
delete old.dynasty.coaches.one.lessons;delete old.dynasty.coaches.one.finishes;
assert.equal(Y.prepare(old,a,b,spec,a.tactics).scout.lesson,null);
assert.equal(Y.record(old,a).matches,r.matches);
const frozen=JSON.stringify(r);
b.matchScouting=intel(b.tactics);
for(const fast of [false,true]){
 const play=()=>{
  const S=N.Match.create({seed:'lesson-'+fast,home:{...spec,...prep()},away:opponent});
  const kick=N.Keeper.penalty;
  let penalties=0;
  N.Keeper.penalty=(state,taker,...args)=>{
   if(taker.team===0 && state.phase!=='shootout')penalties++;
   return kick(state,taker,...args);
  };
  S.fast=fast;
  try{N.Match.simulate(S);}finally{N.Keeper.penalty=kick;}
  assert(S.ended&&!S.forced);
  const [T,O]=S.teams;
  assert(T.openingReview && T.halfTime);
  assert(T.openingReview.created<=T.halfTime.created && T.halfTime.created<=T.stats.xg);
  assert(T.openingReview.against<=T.halfTime.against && T.halfTime.against<=O.stats.xg);
  assert.equal((T.shotMap?.shots||0)+penalties,T.stats.shots);
  assert(Math.abs((T.shotMap?.xg||0)-T.stats.xg)<1e-8);
  return [T.score,O.score,T.openingReview,T.halfTime,T.finishes];
 };
 const opponent=mk(77,'4-3-3',{tactics:b.tactics});
 assert.deepEqual(play(),play());
}
assert.equal(JSON.stringify(r),frozen);
console.log('Coach learning, attribution, history isolation and replay determinism PASS');

// Opponent-specific observations must be recorded once, from the other
// side, and must not change when the same fixture is opened again.
const phases=[
 {games:1,press:1,high:1,long:0,counter:0,short:1},
 {games:1,press:0,high:0,long:1,counter:1,short:0}
];
const quick={_quick:true,teams:[{...failed.teams[0],phases:phases.slice().reverse()},
 {...failed.teams[1],phases}]};
record(100,quick);record(100,quick);
assert.deepEqual(r.rivals.b.phases,phases);
record(101,quick);
assert.equal(r.rivals.b.phases[1].games,1.8);
assert.equal(r.rivals.b.phases[0].long,0);
assert.equal(r.rivals.b.phases[1].long,1.8);
assert.equal(phases[1].games,1);
console.log('Half-by-half rematch profiles PASS');
