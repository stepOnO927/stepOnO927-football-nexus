const assert=require('node:assert/strict');
const NX=require('./load');
const all=Object.values(NX.BootData.build());
const playable=all.filter(p=>!p.displayOnly);
assert.ok(playable.length>=300,'playable catalog must contain at least 300 products');
assert.equal(new Set(all.map(p=>p.id)).size,all.length);
for(const p of all){
  assert.ok(p.price>=0&&p.stats.length===6&&p.stats.every(Number.isFinite),p.id);
  assert.ok(p.soles.length&&p.soles.every(s=>Object.hasOwn(NX.BootData.SOLE_FIT,s)||NX.BootData.SOLES.includes?.(s)),p.id);
}
console.log('Footloop catalog:',all.length,'total,',playable.length,'playable.');
