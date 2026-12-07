/* Optional real local-model validation. Requires Ollama running with qwen3:4b. Not a CI mock. */
const assert=require('node:assert/strict'),fs=require('node:fs'),NX=require('./load');
const model=process.env.NEXUS_LOCAL_MODEL||'qwen3:4b';
NX.UI={Settings:{theychatAI:true,theychatModel:model},h:()=>{},toast:()=>{},App:{}};
(0,eval)(fs.readFileSync('src/ui/theychat.js','utf8'));
(0,eval)(fs.readFileSync('src/ui/person-mail.js','utf8'));
NX.TheychatUI.persist=()=>{};
(async()=>{
 assert.ok((await NX.TheychatUI.listModels()).includes(model),'Local model not installed');
 const w=NX.World.create({seed:'local-ai-acceptance',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}}),c=w.clubs[w.userClub];
 const p=w.players[c.squad.find(id=>w.players[id].pos!=='GK')];p.injury=2;p.fitness=58;p.morale=63;
 const id='player:'+p.id,sid='staff:'+c.staff.head,engine='Ollama · '+model;
 const tasks=[
 [id,{kind:'message',body:'你好，你的伤还有几周可以恢复？我想知道你的真实状态。'}],
 [id,{kind:'message',body:'那你是否愿意先做轻量训练，还是需要完全休息？解释原因。'}],
 [id,{kind:'renew',wage:NX.Market.demandWage(w,p,c)*1.4,years:2,playtime:'backup',body:'我给你加薪，但是打替补，两年合同。你觉得什么条件才能接受？'}],
 [sid,{kind:'message',body:'你作为主教练，请谈谈下周的战术备战重点，不要只答同意或拒绝。'}]
 ];
 let prev;const results=[];
 for(const [to,offer] of tasks){if(prev?.to===to)offer.parentId=prev.id;const sent=NX.PersonMail.send(w,to,offer);assert.ok(sent.ok,sent.why);const ts=Date.now(),l=await NX.PersonMailUI.process(w,sent.letter);
 console.log(l.name,l.status,l.engine,(Date.now()-ts)+'ms',l.response);assert.equal(l.engine,engine,'Not a real model response');assert.ok(l.response);if(l.status==='counter')assert.ok(Object.keys(l.counterTerms||{}).length);results.push(l);prev=l;}
 assert.match(results[0].response,/2\s*周|两周|二周/);assert.notEqual(results[0].response,results[1].response);
 const chat=await NX.TheychatUI.interpret(NX.Theychat.replyPlan(w,id,'你此前受伤了，现在还需要多久康复？'));
 assert.equal(chat?.engine,engine);assert.ok(chat.response);assert.equal(w.inbox.filter(m=>m.personMail).length,4);
 console.log('Real local Ollama: 4 emails plus TheyChat, all model-generated, inbox delivery passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
