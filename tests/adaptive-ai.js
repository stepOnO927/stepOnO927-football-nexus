'use strict';
const assert=require('node:assert/strict'),{NX:N,mk}=require('./fixtures');
const spec=(ctrl='ai')=>({seed:'tactics-test',home:mk(76,'4-3-3',{ctrl,tactics:{line:4,tempo:2,press:2,counter:false}}),away:mk(75),reports:[{games:6,direct:.6,left:.5},{}]});
function tick(s,min,margin){
 s.minute=min;s.teams[0].score=Math.max(0,margin);s.teams[1].score=Math.max(0,-margin);
 s.phase='defense';s.setPiece=null;N.Match.endDefense(s);
 return s.teams[0];
}
const human=N.Match.create(spec('human'));
const original=structuredClone(human.teams[0].tactics);
tick(human,78,-1);assert.deepEqual(human.teams[0].tactics,original);
const neutral=N.Match.create(spec());
assert.equal(neutral.teams[0].tactics.line,4);
const strong=spec();strong.reports[0]={games:6,direct:.91,left:.86};
const s=N.Match.create(strong),t=s.teams[0];
assert.equal(t.tactics.line,3);assert.equal(t.tactics.coverFlank,'right');
tick(s,51,-1);assert.equal(t.formation,'4-2-2-2');
tick(s,64,0);assert.equal(t.formation,'4-3-3');
tick(s,78,1);assert.equal(t.formation,'4-1-4-1');
assert.equal(new Set(t.on).size,11);
assert.equal(s.P[t.on[0]].ref.pos,'GK');
const red=N.Match.create(spec()),r=red.teams[0];
red.P[r.on.pop()].off=true;tick(red,67,-1);
assert.equal(r.on.length,10);assert.equal(r.formation,'4-3-3');
assert.ok(r.tactics.line<=2);
const agg=N.Match.create({...spec(),aggregate:[3,0]});
tick(agg,78,-1);assert.equal(agg.teams[0].formation,'4-1-4-1');
const response=N.Match.create(spec()),a=response.teams[0],b=response.teams[1];
Object.assign(b.tendency,{long:26,through:15,short:1,right:30});b.stats.xg=.61;
tick(response,17,0);assert.ok(a.reading.beaten&&a.reading.deep);assert.equal(a.tactics.coverFlank,'left');
for(const fast of [true,false]){
 const input=spec(),play=()=>{const game=N.Match.create(input);game.fast=fast;N.Match.simulate(game);assert(game.ended);return game.teams.map(x=>[x.score,x.reviews,x.shapes||0])};
 const result=play();assert.deepEqual(result,play());assert(result.every(x=>x[1]>=6&&x[2]<=4));
}
console.log('Adaptive AI PASS');
// The third opponent metric is persisted alongside the legacy report. Verify
// decay, perspective and a report surviving a JSON round trip.
const world={players:{},userClub:'observer'},fixture={home:'H',away:'A'};
const record=N.Match.create(spec());
record.teams[0].stats.xg=3;
N.Glory.result(world,fixture,record);
record.teams[0].stats.xg=1;
N.Glory.result(world,fixture,record);
const memory=N.Glory.reports(JSON.parse(JSON.stringify(world)),fixture)[1];
assert.equal(memory.games,2);
assert(Math.abs(memory.threat-1.48)<1e-9);
const changed=spec();
changed.reports[0]={games:6,direct:.72,threat:1.8,left:.5};
assert(N.Match.create(changed).teams[0].reading.deep);
changed.reports[0].threat=.8;
assert(!N.Match.create(changed).teams[0].reading.deep);
console.log('Opponent memory PASS');
