const assert=require('node:assert/strict'),NX=require('./load');
const w=NX.World.create({seed:'pitch-lab',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
const away=Object.keys(w.clubs).find(id=>id!==w.userClub&&w.clubs[id].squad.length>=15);
const orig=NX.AI.chooseAttack;
for(const fast of [true,false]){
 const q={fast,passes:0,returns:0,forward:0,shots:0,goals:0,xg:0,box:0,complete:0};
 NX.AI.chooseAttack=(s,t)=>{
  const a=orig(s,t),c=s.P[s.ball.owner],m=s.P[a?.to];
  if(c&&m&&['pass','through','cross','headPass'].includes(a.type)){
   const g=NX.MG.prog(t,m.x)-NX.MG.prog(t,c.x);
   q.passes++; if(g>6)q.forward++;
   if(m.id===s.assistCand&&g<=2&&NX.MG.nearestOpp(s,c).d>3.5)q.returns++;
   if(NX.MG.inBox(t,m.x,m.y))q.box++;
  }
  return a;
 };
 for(let i=0;i<6;i++){
  const spec=NX.Season.matchSpec(w,{home:w.userClub,away,key:'lab'+i,comp:'league'});
  spec.seed='pitch'+i;
  const s=NX.Match.create(spec);s.fast=fast;NX.Match.simulate(s);
  assert.ok(s.ended&&!s.forced);
  for(const t of s.teams){q.goals+=t.score;q.shots+=t.stats.shots;q.xg+=t.stats.xg;q.complete+=t.stats.passOk}
 }
 console.log(q);
 assert.ok(q.shots>=30 && q.forward>q.passes*.34 && q.box>=10 && Number.isFinite(q.xg));
 assert.ok(q.returns<=q.passes*.012,'Too many unpressured return passes');
}
NX.AI.chooseAttack=orig;