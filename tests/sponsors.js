const assert=require('node:assert/strict');
const NX=require('./load.js');
const {list,byId}=NX.SponsorCatalog, B=NX.Boss;
const w=NX.World.create({seed:'commercial-market-integration',startYear:1995});
const c=w.clubs[w.userClub];
assert.ok(list.filter(p=>!p.country).length>=100);
assert.equal(new Set(list.map(p=>p.id)).size,list.length);
assert.equal(list.filter(p=>p.country).length,17);
const spotify=list.find(p=>p.name==='Spotify');
w.year=1995;
assert.equal(B.openProject(w,spotify),false);
assert.equal(B.eligible(w,spotify,c),false);
assert.ok(list.some(p=>p.stars===1&&B.openProject(w,p)&&B.eligible(w,p,c)));

function advance() {
  for(const club of Object.values(w.clubs)) B.finance(w,club);
  B.tick(w);
  w.week++;
}
function open(p) {
  while(!B.openProject(w,p)) {
    w.week+=4;
    if(w.week>26){w.year++;w.week=5;}
  }
}
function seconds(deal) {
  for(let i=0;i<5&&['review','counter'].includes(deal.status);i++)advance();
}
function bid(p,right=p.right,annual) {
  const t={...B.defaults(w,p,c),right};
  return B.apply(w,p.id,{...t,annual:annual??B.annualRange(w,p,c)[0]});
}
const p=list.find(x=>x.name==='兄弟便利店');
const first=bid(p).deal;
assert.ok(first);
assert.ok(bid(p).why);
assert.equal(first.status,'review');
seconds(first);
assert.equal(first.status,'offer',JSON.stringify(first.messages));
assert.ok(B.capacity(w,p).available<B.capacity(w,p).total);
assert.ok(B.note(w,first.id,'能说明报价与广告权益的对应关系吗？').ok);
advance();
assert.ok(first.messages.some(m=>m.question&&m.text.includes(NX.SponsorCatalog.rights[first.offer.right])));
assert.ok(B.read(w,first));
assert.ok(w.inbox.filter(m=>m.bossDeal===first.id).every(NX.Theychat.mailRead));
assert.ok(B.counter(w,first.id,{...first.offer,annual:first.offer.annual+1000},'希望小幅提高年度合作金额。').ok);
seconds(first);
assert.equal(first.status,'offer',JSON.stringify(first.messages));
const cash=c.money,r=B.accept(w,first.id);
assert.ok(r.ok);
assert.equal(c.money,cash);
const contract=B.state(w).contracts[r.id];
const beforePaid=contract.paid;
B.finance(w,c);B.finance(w,c);
assert.ok(contract.paid>beforePaid);
assert.equal(contract.paidWeeks,1);
assert.equal(c.money,cash+contract.paid);
const same=list.find(q=>q.id!==p.id&&q.right===p.right&&q.stars===1);
assert.ok(bid(same).why);
const m=contract.missions.find(m=>m.key==='community');
assert.ok(m);
const balance=c.money;
assert.ok(B.project(w,'community').ok);
assert.equal(m.status,'open');
B.tick(w);B.tick(w);w.week++;
assert.equal(m.status,'complete');
assert.ok(c.fin.season.income.bossMission>0);
assert.notEqual(c.money,balance);
const rec=NX.Save.makeRecord(w,'boss','owner');
const copy=NX.Save.restore(rec).w;
assert.equal(copy.sponsorship.contracts[r.id].paid,contract.paid);
assert.equal(copy.sponsorship.contracts[r.id].missions[m.id].status,'complete');

w.year=2022;w.week=6;
c.reputation=98;c.fans=3000000;c.money=400e6;c.capacity=68000;
c.facilities={...c.facilities,training:5,youth:5,commercial:4,medical:4};
c.continentalTitles=3;c.seasons.push({year:2021,pos:1});
c.bossBusiness.completed=12;
c.league=w.leagues.find(l=>l.tier===0).id;
const sponsor=list.find(p=>p.name==='NVIDIA');
const country=byId.nCN;
open(sponsor);
assert.ok(B.eligible(w,sponsor,c));
const nvidia=bid(sponsor).deal;
assert.ok(nvidia);
seconds(nvidia);
assert.equal(nvidia.status,'offer',JSON.stringify(nvidia.messages));
assert.ok(B.accept(w,nvidia.id).ok);
open(country);
const china=bid(country,'academy').deal;
assert.ok(china);
seconds(china);
assert.equal(china.status,'offer',JSON.stringify(china.messages));
const result=B.accept(w,china.id);
assert.ok(result.ok);
advance();
const alliance=w.sponsorship.contracts[result.id];
assert.ok(alliance.restricted>0);
assert.equal(B.funds(w,c,'medical'),0);
assert.ok(B.funds(w,c,'stadium')>0);
const funds=B.funds(w,c,'stadium');
assert.equal(B.restricted(w,c,'stadium',1000),1000);
assert.equal(B.funds(w,c,'stadium'),funds-1000);
for(let i=0;i<16;i++)advance();
assert.ok(Object.values(w.sponsorship.deals).some(d=>d.club!==c.id));
assert.ok(Object.values(w.sponsorship.contracts).some(x=>x.club!==c.id&&x.paid>0));
assert.ok(Object.values(w.sponsorship.deals).some(d=>d.club===c.id&&d.origin==='invitation'));
assert.ok(Object.values(w.sponsorship.contracts).some(x=>x.club===c.id&&x.status==='expired'));
console.log('Sponsor catalogue, era gates, applications, negotiation, mail, payment, missions, expiry, national funds, invitations, AI signing and save round-trip passed.');
