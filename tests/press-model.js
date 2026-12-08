const assert=require('node:assert/strict'),fs=require('node:fs'),NX=require('./load');
const w=NX.World.create({seed:'press-model080',year:2024,settings:{classic:true,mode:'real',realClub:'BAR'}}),c=w.clubs[w.userClub],p=w.players[c.squad[0]];
NX.Diff.setKey(w,'matchAI','expert');p.morale=22;const s=NX.Dressing.beginPress(w,'assist').session,f=s.items.find(x=>x.target==='player:'+p.id);assert.ok(f);
NX.UI={Settings:{theychatAI:true},h:()=>{},toast:()=>{}};
let calls=0;NX.TheychatUI={generate:async(data,instruction,request,plain,opts)=>{calls++;assert.ok(opts.mail&&opts.schema);if(calls===1){assert.ok(data.游戏内事实.includes(p.name));return {response:JSON.stringify({action:'question',message:'请问'+p.name+'为何不满，您如何回应？',terms:{choices:['我们会倾听他的反馈。','我承担管理责任并重新评估。','细节属于内部事务。']}})};}assert.ok(data.记者问题.includes(p.name));return {response:JSON.stringify({action:'support',message:'维护球员关系'})};}};
(0,eval)(fs.readFileSync('src/ui/dressing.js','utf8'));
(async()=>{await NX.DressingUI.question(w,s,f);assert.ok(f.model);assert.equal(f.choices.length,3);assert.match(f.choices[0].text,/倾听/);assert.equal(await NX.DressingUI.evaluate(w,s,f,'我会和他沟通'), 'support');assert.equal(calls,2);console.log('Press real model request structure, grounded question, distinct choices and stance evaluation passed (mock transport).');})().catch(e=>{console.error(e);process.exitCode=1});
