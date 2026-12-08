const assert=require('node:assert/strict');
const {NX,mk}=require('./fixtures');
const M=NX.Match;
for(let n=0;n<16;n++){
  const a=mk(76),b=mk(74);
  // Legacy malformed formation and bench entries must not break initialization.
  if(n===0){a.slots=[null];a.bench.push(a.players[0],null);a.players[0].sub={};a.players[0].main={};}
  const S=M.create({home:a,away:b,seed:'roster-regression-'+n,knockout:n%2===0});
  const T=S.teams[0],out=T.on[9],incoming=T.bench[0];
  M.startSetPiece(S,0,'penalty',94,34);
  assert.ok(M.changeTaker(S,out).ok);
  S.P[T.on[1]].mark=out;
  const originalScore=S.P[incoming].naturalRef.ovr, natural=S.P[incoming].naturalRef.pos;
  assert.ok(M.substitute(S,0,out,incoming).ok);
  assert.equal(S.setPiece.taker,incoming);assert.equal(S.ball.owner,incoming);
  assert.equal(S.P[T.on[1]].mark,null);
  assert.equal(S.P[incoming].naturalRef.ovr,originalScore);
  assert.equal(S.P[incoming].naturalRef.pos,natural);
  assert.equal(T.subsLeft,4);assert.ok(!T.bench.includes(incoming));
  assert.ok(!M.substitute(S,0,out,T.bench[0]).ok);
  const goalkeeper=T.on.find(id=>S.P[id].ref.pos==='GK');
  assert.ok(M.swapRoles(S,0,goalkeeper,incoming).ok);
  assert.equal(S.P[incoming].ref.pos,'GK');assert.equal(S.P[incoming].ref.id,S.P[incoming].naturalRef.id);
  assert.equal(T.subsLeft,4);assert.ok(S.P[incoming].ref.ovr<S.P[incoming].naturalRef.ovr);
  assert.ok(M.swapRoles(S,0,goalkeeper,incoming).ok);
  assert.equal(S.P[incoming].ref.ovr,NX.M.ratingAt(S.P[incoming].naturalRef,S.P[incoming].ref.pos));
  assert.ok(!M.swapRoles(S,0,incoming,S.teams[1].on[0]).ok);
  for(let k=0;k<4;k++){const id=T.on.find(id=>S.P[id].slot===k+1);assert.ok(M.substitute(S,0,id,T.bench[0]).ok);}
  assert.equal(T.subsLeft,0);assert.equal(new Set(T.on).size,11);
  S.fast=true;M.simulate(S);
  assert.ok(S.ended&&!S.forced,'match must end normally');
  assert.ok(S.teams.every(t=>Number.isFinite(t.score)));
  assert.ok(!M.substitute(S,0,T.on[0],out).ok);
  assert.ok(M.playerStats(S).every(p=>Number.isFinite(p.st.mins)&&Number.isFinite(p.st.rating)));
}
const red=M.create({home:mk(78),away:mk(76),seed:'red-keeper'});
const redT=red.teams[0],oldGK=redT.on.find(id=>red.P[id].ref.pos==='GK');
M._i.giveCard(red,red.P[oldGK],'red');
assert.equal(redT.on.length,10);assert.ok(M.gkOf(red,0));assert.ok(!redT.on.includes(oldGK));
red.fast=true;M.simulate(red);assert.ok(red.ended&&!red.forced);
const w=NX.World.create({seed:'manual-bench',settings:{mode:'real',realClub:'BAR'}});
const c=w.clubs[w.userClub];const bench=c.lineup.bench.slice(0,3);c.lineup.bench=bench.slice();c.lineup.benchManual=true;
NX.Club.validateLineup(w,c);assert.deepEqual(c.lineup.bench,bench);
assert.equal(NX.Club.teamSpec(w,c,'human').bench.length,3);
c.customFormations={broken:[null]};c.formation='broken';assert.equal(NX.Club.formationSlots(c).length,11);
c.lineup.bench={invalid:true};NX.Club.validateLineup(w,c);assert.ok(Array.isArray(c.lineup.bench));
// A verified historical request remains the same after the player returns to
// the starting XI. Loading is not an event that changes a current-version save.
const player=w.players[c.lineup.slots[0]],mail={id:'playtime:'+player.id+':202610',type:'event',def:'transferRequest',pid:player.id,title:'Request',body:'Six matches without starting',choices:['Agree','Decline'],y:w.year,wk:w.week};
player.chatStarts={v:2,club:c.id,games:[{key:'last',started:true,minutes:90}]};
w.inbox.unshift(mail);
const record=NX.Save.makeRecord(w,'current','current'),copy=NX.Save.restore(record).w;
assert.deepEqual(copy.inbox.find(m=>m.id===mail.id),mail);
const old=JSON.parse(record.data);old.version='0.8.7';const oldRecord=NX.Save.makeRecord(old,'old','old');
assert.ok(NX.Save.restore(oldRecord).w.inbox.find(m=>m.id===mail.id).done);
console.log('16 full matches after 80 substitutions and 32 role swaps, invalid lineups, set pieces and manually registered bench passed.');
