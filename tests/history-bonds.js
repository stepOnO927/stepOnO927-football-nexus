const assert=require('node:assert/strict'),NX=require('./load'),{mk}=require('./fixtures');
const a=mk(78),b=mk(76);
const members=['Jamie Vardy','Riyad Mahrez',"N’Golo Kanté"];
for(let i=0;i<3;i++)Object.assign(a.players[i],{name:members[i],latin:members[i],person:'archive:'+members[i].replace(/[^a-z]/gi,'')+':1990',real:true});
const S=NX.Match.create({home:a,away:b,seed:'historic-bonds-test'});
assert.equal(NX.REAL.BONDS.length,24);
assert.ok(S.activeBonds[0].some(x=>x.name==='莱斯特城奇迹'));
assert.ok(Object.values(S.P).filter(x=>x.team===0&&x.skills.includes('b_combo_attack')).length>=3);
console.log('24 historical bonds; source-linked real identities activate actual match skills.');
