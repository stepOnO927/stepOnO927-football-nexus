const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./load.js');
NX.UI = { Settings: { theychatAI: true } };
(0, eval)(fs.readFileSync('src/ui/theychat.js', 'utf8'));

async function test() {
  const input = '还愿意和我们谈半年租借吗？';
  const plan = { text: input, contact: '对方代表', role: '俱乐部代表', identity: { type: 'rep', pride: 91, confidence: 87 }, player: { injuredWeeks: 2 }, previousReplies: [], recent: [] };
  const message = { role: 'assistant', content: '我会先参加恢复训练，再考虑出场。' };
  const runLocal = data => NX.TheychatUI.generate(plan, '简短回答', async () => ({ok:true,json:async()=>data}), true);
  for (const data of [{done:false}, {done_reason:'length'}, {model:'wrong:7b'}, {error:'incomplete'}, {message:{...message,role:'user'}}]) {
    assert.deepEqual(await runLocal({message,...data}), {invalid:true});
  }
  assert.equal((await runLocal({model:'qwen3:4b',done:true,message})).response,message.content);
  const example = NX.ChatCoaching.roles.rep.lesson[0][1];
  for (const bad of [input, example, 'I do not know.']) {
    const requests = [];
    const fetch = async (_, init) => {
      requests.push(JSON.parse(init.body));
      const content = requests.length === 1 ? JSON.stringify({ topic: 'transfer', tone: 'direct', response: bad }) : '半年可以进入评估，先确认主队是否需要提前召回。';
      return { ok: true, json: async () => ({ message: { content } }) };
    };
    const result = await NX.TheychatUI.interpret(plan, fetch);
    assert.equal(requests.length, 2);
    assert.equal(requests[0].messages.at(-1).content, input);
    assert.ok(!requests[0].messages[0].content.includes('多轮示范'), '不得重新塞入长篇训练示例');
    for(const req of requests) {
      assert.match(req.messages[0].content, /"pride":91/);
      assert.match(req.messages[0].content, /"confidence":87/);
      assert.match(req.messages[0].content, /"injuredWeeks":2/);
      assert.ok(!req.messages[0].content.includes(example));
    }
    assert.equal(requests[1].format, undefined);
    assert.equal(result.engine, 'Ollama · ' + (NX.UI.Settings.theychatModel || 'qwen3:4b'));
    assert.equal(requests[0].model, NX.UI.Settings.theychatModel || 'qwen3:4b');
    assert.equal(requests[1].model, requests[0].model);
    assert.match(result.response, /提前召回/);
  }
  for(const invalid of ['not JSON', '{}', '{"response":null}']) {
    let calls=0;
    const result=await NX.TheychatUI.interpret(plan,async()=>({ok:true,json:async()=>({message:{content:++calls===1?invalid:'我们会评估半年租借以及召回条款。'}})}));
    assert.equal(calls,2,'无效格式也必须触发重试');
    assert.match(result.response,/召回/);
  }
  NX.UI.Settings.theychatModel = 'custom-model:latest';
  const switched = await NX.TheychatUI.interpret(plan, async (_, init) => {
    assert.equal(JSON.parse(init.body).model, 'custom-model:latest');
    return { ok: true, json: async () => ({ message: { content: JSON.stringify({ topic: 'transfer', tone: 'calm', response: '我们愿意评估租借条件。' }) } }) };
  });
  assert.equal(switched.engine, 'Ollama · custom-model:latest');
  assert.deepEqual(await NX.TheychatUI.listModels(async (url) => {
    assert.ok(url.endsWith('/api/tags'));
    return { ok: true, json: async () => ({ models: [{ name: 'z:latest' }, { model: 'a:4b' }, { name: 'z:latest' }] }) };
  }), ['a:4b', 'z:latest']);
  await assert.rejects(NX.TheychatUI.listModels(async () => ({ ok: false, status: 403 })));
  const schema={type:'object',properties:{action:{enum:['respond','counter']},message:{type:'string'},terms:{type:'object'}},required:['action','message','terms']};
  let seen;
  const structured=await NX.TheychatUI.generate({text:'我现在想知道你的下一步安排',history:[{body:'你的伤多久恢复？',response:'还需要两周。'}],prior:[{body:'duplicate context'}],本人:{姓名:'球员'}},'以本人身份回复',async(_,init)=>{
    seen=JSON.parse(init.body);return {ok:true,json:async()=>({message:{content:JSON.stringify({action:'respond',message:'先康复，再恢复训练。',terms:{}})}})};
  },false,{schema,mail:true,history:true});
  assert.deepEqual(seen.format,schema);assert.equal(seen.messages.at(-1).content,'我现在想知道你的下一步安排');
  assert.equal(seen.messages[1].role,'user');assert.equal(seen.messages[2].role,'assistant');assert.ok(!seen.messages[0].content.includes('duplicate context'));
  assert.equal(JSON.parse(structured.response).action,'respond');
  console.log('Theychat rejects echo, copied rehearsal and untranslated responses, then retries the latest turn.');
}
test().catch(error => { console.error(error); process.exitCode = 1; });

