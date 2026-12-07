const assert=require('node:assert/strict'),NX=require('./load');
const w=NX.World.create({seed:'all-staff-roles',settings:{mode:'real',realClub:'BAR'}});
const c=w.clubs[w.userClub], roles=NX.Club.STAFF_ROLES.map(r=>r.id);
const office=NX.StaffWork;
function setRating(n){for(const role of roles){const id='test-office-'+role;w.staff[id]={id,role,name:'Test '+role,club:c.id,rating:n,attrs:{pro:n,mgmt:n,comm:n,judge:n,exp:n,ethic:n},wage:100,age:42,contractEnd:w.year+2};c.staff[role]=id;}}
for(const role of roles)assert.ok(office.tasksFor(role).length,role+' lacks work');
const target=Object.values(w.players).find(p=>p.club&&p.club!==c.id&&p.ovr>=70);
const sponsor=NX.SponsorCatalog.list.find(p=>p.stars===1);
setRating(40);
const low=NX.Club.staffImpact(w,c),lowMgr=NX.Club.mgrMods(w,c),basePrice=NX.Market.priceInfo(w,target,c),baseScore=NX.Boss.score(w,sponsor,c),baseBank=NX.Ownership.profile(w,c);
setRating(95);
const high=NX.Club.staffImpact(w,c),highMgr=NX.Club.mgrMods(w,c),highPrice=NX.Market.priceInfo(w,target,c),highScore=NX.Boss.score(w,sponsor,c),highBank=NX.Ownership.profile(w,c);
assert.ok(high.credit>low.credit&&high.funding>low.funding);
assert.ok(high.business>low.business&&highScore>baseScore);
assert.ok(highMgr.pass>lowMgr.pass&&highMgr.intercept>lowMgr.intercept&&highMgr.react>=(lowMgr.react||0)+1);
assert.ok(high.scouting>low.scouting&&high.lossShield>low.lossShield);
assert.ok(highPrice.fee<basePrice.fee&&highPrice.factors.some(([k])=>k==='法律顾问条款谈判'));
assert.ok(highBank.rate<=baseBank.rate&&highBank.limit>=baseBank.limit);
assert.ok(roles.every(r=>NX.Club.staffEffectText(w,c,r).length>4));
for(const role of roles){
 const task=office.tasksFor(role)[0];
 assert.ok(office.assign(w,c.staff[role],task.k).ok,role);
}
w.week+=3;office.weekly(w);
assert.equal(office.st(w).history.length,roles.length);
assert.ok(NX.Club.staffProject(w,c,'chair')>0);
const project=NX.Club.staffImpact(w,c);
assert.ok(project.business>high.business&&project.credit>high.credit&&project.legalDiscount>high.legalDiscount);
const sid=c.staff.legal;delete c.staff.legal;
assert.equal(NX.Club.staffProject(w,c,'legal'),0);
c.staff.legal=sid;w.week+=5;
assert.equal(NX.Club.staffProject(w,c,'legal'),0);
console.log('All '+roles.length+' roles have work; leadership, scouting, legal, commercial, coaching and project lifetime tested.');
