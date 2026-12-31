'use strict';
// Opt-in long regression. node tests/season-learning.cjs [seed] [seasons]
// Same match conditions, swap the side using the trained coach.
// cold: no coach history or opponent reports. fresh: keep scouting only.
const assert=require('node:assert/strict'),N=require('./load');
const [seed='seasonB',count='5']=process.argv.slice(2);
assert(Number.isInteger(+count)&&+count>0);
function* snapshots(){
let w=N.World.create({seed,settings:{mode:'random',difficulty:'expert'}});
let year,data,sample,seen;const create=N.Match.create;
const key=t=>[t.press,t.tempo,+!!t.counter,t.passing,t.line].join('/');
N.Match.create=function(spec){
 const S=create(spec);
 if(spec.userClub && S.teams.every(t=>t.ctrl==='ai'&&t.id!==w.userClub&&w.clubs[t.id])){
 const open=S.teams.map(t=>key(t.tactics));
 if(!data.weeks[w.week])data.weeks[w.week]=0;
 if(data.weeks[w.week]++<2 && sample.length<52){
 const clone=structuredClone(spec);
 for(const [k,o] of [['home','away'],['away','home']]){
 const team=clone[k],c=w.clubs[team.id],opp=w.clubs[clone[o].id];
 const input={...team,tactics:c.tactics};
 const raw=N.LivingWorld.prepareMatch({...w,dynasty:undefined},c,{...opp,matchScouting:[]},input);
 team.cold={tactics:raw.tactics,scout:raw.scout};
 const untrained=N.LivingWorld.prepareMatch({...w,dynasty:undefined},c,opp,input);
 team.fresh={tactics:untrained.tactics,scout:untrained.scout};
 }
 sample.push(clone);
}
 seen.push({S,open,mode:S.teams.map(t=>t.strat?.mode),base:[key(spec.home.tactics),key(spec.away.tactics)]});
 }
 return S;
};
function tally(obj,k){obj[k]=(obj[k]||0)+1}
for(let s=1;s<=+count;s++){
 year=w.year;sample=[];data={year,weeks:{},matches:0,base:{},open:{},end:{},mode:{},clubs:{},goals:0};let n=0;
 while(w.year===year){
  assert(++n<65);seen=[];N.Season.advanceWeek(w);
  for(const {S,open,mode,base} of seen){
   assert(S.ended&&!S.forced);data.matches++;
   S.teams.forEach((t,i)=>{tally(data.base,base[i]);tally(data.open,open[i]);tally(data.mode,mode[i]);tally(data.end,key(t.tactics));tally(data.clubs[t.id]||={},open[i]);data.goals+=t.score});
  }
  if(n%7===0)console.log(year,n,data.matches);
 }
 
 assert(data.matches>100);
 assert(Object.keys(data.mode).length>=3,'team styles collapsed');
 const alwaysHot=Object.values(data.clubs).filter(r=>Object.keys(r).every(k=>Number(k[0])>=4&&k[4]==='1')).length;
 assert(alwaysHot<Object.keys(data.clubs).length/2,'high press with counter dominates');
 console.log('Season',year,data.matches,alwaysHot,data.mode);
 if(s===2)w=N.Save.restore(N.Save.makeRecord(w,'test','test','manual')).w;
 yield {s,specs:sample};
 }
}

for(const {s,specs} of snapshots()){
const results=[];
 for(let i=0;i<specs.length;i++){
 const src=specs[i];
 for(const type of ['cold','fresh']){
 const identical=type==='fresh'&&['home','away'].every(k=>JSON.stringify(src[k].tactics)===JSON.stringify(src[k].fresh.tactics));
 for(let j=0;j<4;j++){
 const seed='independent-'+s+'-'+i+'-'+j;
 const row={s,i,type,seed,fast:j!==3,identical,points:0,gd:0,xgd:0,results:[]};
 for(let side=0;side<2;side++){
  const p=structuredClone(src),key=side?'home':'away';p.seed=seed;
  if(type!=='fresh')p.reports[1-side]={};
  if(type!=='reports')Object.assign(p[key],p[key][type]);
  const S=N.Match.create(p);S.fast=row.fast;N.Match.simulate(S);assert(S.ended&&!S.forced);
  const a=S.teams[side],b=S.teams[1-side];
  row.results.push([a.score,b.score]);row.points+=1.5*Math.sign(a.score-b.score);
  row.gd+=(a.score-b.score)/2;row.xgd+=(a.stats.xg-b.stats.xg)/2;
 }
 results.push(row);
 }
 }}

 for(const kind of ['cold','fresh']){
  const rows=results.filter(r=>r.type===kind);
  console.log(kind, 'games',rows.length*2,'PPG difference',rows.reduce((sum,r)=>sum+r.points,0)/rows.length);
 }
}
