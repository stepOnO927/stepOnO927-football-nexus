const assert=require('node:assert/strict'),NX=require('./load');
(async()=>{
const w=NX.World.create({seed:'player-contract-starts088',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}}),c=w.clubs[w.userClub],M=NX.PersonMail,C=NX.Theychat;
const p=Object.values(w.players).find(p=>!p.retired&&p.club&&p.club!==c.id&&p.ovr>70),id='player:'+p.id,need=NX.Market.demandWage(w,p,c);
NX.UI={h:()=>{},toast:()=>{}};let modelCalls=0;NX.TheychatUI={generate:async()=>{modelCalls++;throw Error('offline')},persist:()=>{}};
(0,eval)(require('node:fs').readFileSync('src/ui/person-mail.js','utf8'));
for(const offer of [{wage:1,years:1},{wage:need,years:1,playtime:'backup'},{wage:need*2,years:4,playtime:'key'}]){
 const x=M.send(w,id,{kind:'recruit',...offer});assert.ok(x.ok);const l=await NX.PersonMailUI.process(w,x.letter);
 assert.ok(['accept','refuse','counter'].includes(l.status));assert.ok(w.inbox.some(m=>m.personMail===l.id));assert.equal(l.replyCount,1);
 if(l.status==='counter'){assert.ok(M.changes(l).length);assert.ok(l.response.includes('修改条款：'));}
}
assert.equal(modelCalls,0);
const candidate=Object.values(w.players).find(x=>!x.retired&&!x.club&&!x.youth&&!x.loan&&NX.Market.demandWage(w,x,c)<NX.Market.wageRoom(w,c)/4&&NX.Market.signOnNeed(w,x)<c.money/4);
assert.ok(candidate,'free-agent test fixture');if(candidate){const deal=NX.LivingWorld.playerBid(w,candidate,c,{fee:0,wage:Math.max(1,NX.Market.demandWage(w,candidate,c)),signOn:NX.Market.signOnNeed(w,candidate),years:2,playtime:'rotation'},true);assert.ok(deal.ok,deal.why);assert.ok(['accept','counter','refuse'].includes(deal.response.status));assert.ok(w.inbox.some(m=>m.deal===deal.deal.id&&['confirmation','counter','rejected'].includes(m.dealKind)));if(deal.response.status==='counter')assert.ok(deal.response.changes.length);}
const player=w.players[c.lineup.slots[0]], bench=c.squad.find(x=>!c.lineup.slots.includes(x)&&!w.players[x].injury&&!w.players[x].ban);
player.chatStarts={club:c.id,games:[false,false,false]};assert.equal(C.playerMood(w,player).withoutStart,0);
for(let n=0;n<3;n++)C.recordMatch(w,c.lineup.slots.map(x=>({id:x})),null,{key:'match'+n,stats:[{pid:player.id,st:{mins:90}}]});
assert.equal(C.playerMood(w,player).withoutStart,0);assert.equal(C.playerMood(w,player).recentStarts,3);assert.equal(C.playerMood(w,player).recentMinutes,270);
assert.equal(C.playerMood(w,w.players[bench]).withoutStart,3);assert.equal(C.groundedPlaytime(w,player,'老板，我已经连续3场没打首发了。'),false);
assert.equal(C.groundedPlaytime(w,w.players[bench],'老板，我已经连续3场没打首发了。'),true);
const mail=M.send(w,'player:'+player.id,{kind:'message',body:'最近出场怎么样？'}).letter;
const r=M.reply(w,mail.id,{response:'RESPOND: 老板，我已经连续三场没首发了。',engine:'mock'});assert.equal(r.engine,'游戏内人物决策');
C.recordMatch(w,[],null,{key:'unknown',stats:[{pid:player.id,st:{mins:90}}]});assert.equal(C.playerMood(w,player).withoutStart,0);assert.equal(C.playerMood(w,w.players[bench]).withoutStart,0);
const recover=M.send(w,id,{kind:'recruit',wage:need*2,years:4}).letter;recover.status='defer';const restored=NX.Save.restore(NX.Save.makeRecord(w,'old','old')).w;assert.ok(['accept','counter','refuse'].includes(M.st(restored).letters.find(l=>l.id===recover.id).status));
// Exercise the actual season result integration, not just direct recordMatch calls.
const fw=NX.World.create({seed:'live-fixture-start',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}});
let fx;for(let i=0;i<8&&!fx;i++){fw.week=i;fx=NX.Season.userFixtures(fw).find(x=>x.comp==='league');}assert.ok(fx);
const side=fx.home===fw.userClub?0:1,S=NX.Classic.quickSim(fw,fx,new NX.RNG('fixture-start'));
NX.Season.applyResult(fw,fx,S,new NX.RNG('fixture-result'));
for(const pid of S.teams[side].startingPlayers){const mood=C.playerMood(fw,fw.players[pid]);assert.equal(mood.recentStarts,1);assert.equal(mood.withoutStart,0);assert.equal(mood.recentMinutes,S._ps.find(x=>x.pid===pid&&x.team===side).st.mins);}
for(const ps of S._ps.filter(x=>x.team===side&&!S.teams[side].startingPlayers.includes(x.pid))){const mood=C.playerMood(fw,fw.players[ps.pid]);assert.equal(mood.recentStarts,0);assert.equal(mood.recentMinutes,ps.st.mins);assert.ok(ps.st.mins>0&&ps.st.mins<90);}
console.log('Immediate three-way recruitment reply, changed clauses, offline delivery, verified lineup, minutes, unknown data, false model claims and old save recovery passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
