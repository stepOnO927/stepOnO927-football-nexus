const assert=require('node:assert/strict'),NX=require('./load');
const w=NX.World.create({seed:'audit-1213',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
assert.equal(NX.VERSION,NX.CHANGELOG[0].v);const c=w.clubs[w.userClub],L=w.leagues.find(x=>x.id==='L0'),f={home:L.clubs[0],away:L.clubs[1],comp:'league',key:'audit-f'};
let K={goals:0,red:0,injury:0,subs:0};
for(let i=0;i<300;i++){
 const S=NX.Classic.quickSim(w,f,new NX.RNG('qa'+i));
 for(const p of S._ps){if(p.role==='GK')assert.equal(p.st.goals,0);if(p.red){K.red++;assert.ok(p.st.mins<90);}if(p.injured){K.injury++;assert.ok(p.st.mins<90);}assert.ok(p.st.mins>0&&p.st.mins<=90);if(!S.teams[p.team].startingPlayers.includes(p.pid))K.subs++;}
 for(let j=0;j<2;j++){const rows=S._ps.filter(p=>p.team===j);assert.equal(rows.reduce((n,p)=>n+p.st.goals,0),S.teams[j].score);assert.ok(rows.reduce((n,p)=>n+p.st.mins,0)<=990);assert.ok(rows.length<=16);assert.equal(new Set(rows.map(p=>p.pid)).size,rows.length);assert.ok(Object.values(S.teams[j].tendency).some(x=>x>0));K.goals+=S.teams[j].score;}
 assert.ok(S.events.every((x,i)=>!i||S.events[i-1].min<=x.min));
}
assert.ok(K.red>0&&K.injury>0&&K.subs>1000);console.log('300 background matches: no routine GK goals, valid minutes, substitute quota, tactical data',K);
assert.equal(new Set(w.leagues.flatMap(l=>l.clubs)).size,Object.keys(w.clubs).length);
for(const l of w.leagues){const dates=w.season.leagueCalendar[l.id];assert.equal(dates.length,w.season.fixtures[l.id].length);assert.equal(new Set(dates).size,dates.length);assert.ok(dates.every(k=>!NX.Classic.intl.includes(k)));assert.ok(l.clubs.length>=2);if(l.id.startsWith('EU-REG'))assert.ok(l.clubs.length>=8&&l.clubs.length<=20);const games=w.season.fixtures[l.id].flat();assert.ok(games.length>0);for(const id of l.clubs)assert.equal(games.filter(([h])=>h===id).length,games.filter(([,a])=>a===id).length);}
const d=NX.Discipline.state(w);w.week=50;d.cases.push({id:'late',title:'regression',y:w.year,wk:50,due:53,closed:false,sev:3});d.seasonDirty=true;const noRng={chance:()=>false};NX.Discipline.weekly(w,noRng);w.week=51;NX.Discipline.weekly(w,noRng);NX.Discipline.seasonEnd(w);w.year++;w.week=0;NX.Discipline.weekly(w,noRng);assert.equal(d.cases[0].closed,false);w.week=1;NX.Discipline.weekly(w,noRng);assert.equal(d.cases[0].closed,true);
w.year--;w.week=0;const D=NX.Development;let cash=c.money;assert.ok(!D.purchase(w,'data').ok);assert.ok(D.purchase(w,'analysis').ok);assert.equal(c.money,cash-D.TECH.analysis.cost);assert.ok(D.purchase(w,'data').ok);assert.ok(Math.abs(D.benefit(w,c,'growth')-.13)<1e-8);assert.ok(!D.purchase(w,'analysis').ok);assert.ok(D.purchase(w,'network').ok);const code=Object.keys(NX.REGIONS).find(x=>x!==c.country);assert.ok(D.openBranch(w,code).ok);assert.ok(!D.openBranch(w,code).ok);
const prior=c.youth.length;D.branchIntake(w);assert.equal(c.youth.length,prior+2);D.branchIntake(w);assert.equal(c.youth.length,prior+2);
const Y=D.youth(w);w.week=Y.schedule[0].week;D.weekly(w);assert.ok(Y.results.length);const n=Y.results.length;D.weekly(w);assert.equal(Y.results.length,n);assert.ok(Object.values(Y.stats).some(x=>x.minutes===50));
const restored=NX.Save.restore(NX.Save.makeRecord(w,'repair','repair')).w;assert.equal(restored.development.youth.results.length,n);assert.ok(restored.development.tech.data);assert.equal(restored.development.branches[0].recruited,2);
const userFx={home:c.id,away:Object.keys(w.clubs).find(id=>id!==c.id),key:'trace-test',comp:'league'},S=NX.Season.simFixture(w,userFx);
assert.ok(S.trace.frames.length>50);assert.equal(S.trace.frames[0][5].length,22);assert.deepEqual(S.trace.frames.at(-1).slice(1,3),S.teams.map(t=>t.score));NX.MatchReplay.record(w,userFx,S);assert.ok(w.matchReplays[0].trace.frames.length>50);
const dt={dueDay:NX.Deals.dayStamp(w)+4};assert.equal(NX.Deals.daysLeft(w,dt),4);w.weekDay=4;assert.equal(NX.Deals.daysLeft(w,dt),0);delete w.weekDay;
const F={year:2024,week:52,classic:w.classic,settings:w.settings,userClub:c.id,clubs:{[c.id]:{id:c.id,fin:{season:{income:{tickets:1e6,investment:100e6},expense:{wages:30e6,facility:20e6}}}}},development:{finance:{startYear:2024,records:[]}},news:[],newsSeq:0};D.seasonAudit(F);assert.equal(F.development.finance.records[0].action,'财务警告');F.year++;F.development.finance.startYear=F.year;D.seasonAudit(F);assert.ok(NX.Discipline.transferBanned(F));assert.match(NX.Discipline.transferBanMessage(F),/财政/);
console.log('Calendar, rollover discipline, youth, overseas academy, research, replay, mail-day clock, finance and migration passed.');
