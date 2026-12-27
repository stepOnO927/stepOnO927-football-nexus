// From repo root: node tests/theychat-local.js (Ollama on 127.0.0.1:11434).
// Optional NEXUS_LOCAL_MODEL=qwen3:4b. --fixture checks the harness without inference.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const game = require('./load');
const fixture = process.argv.includes('--fixture');
const model = process.env.NEXUS_LOCAL_MODEL?.trim() || 'qwen3:4b';
const mode = fixture ? 'FIXTURE (no inference)' : 'LIVE';
game.UI = { Settings: { theychatAI: true, theychatModel: model } };
(0, eval)(fs.readFileSync('src/ui/theychat.js', 'utf8'));
const ui = game.TheychatUI, chat = game.Theychat;
const prompts = [
  '队医说你还要恢复多久？请用几周来回答。',
  '这段时间你愿意做轻量训练吗？说说原因。',
  '作为主教练，你打算怎样安排下周的战术训练？'
];
const answers = ['队医说我还需要两周才能康复。', '我愿意先做些拉伸，避免肌肉僵硬。', '我会安排分组对抗，重点练高位逼抢。'];

async function main() {
  console.log(mode, model);
  if (!fixture) {
    assert.doesNotMatch(model, /(?:[:\-]cloud$|\.com\/)/i, 'Choose a local model');
    const installed = await ui.listModels();
    assert.ok(installed.includes(model), 'Model not installed. Check ollama list and NEXUS_LOCAL_MODEL');
    const info = await fetch('http://127.0.0.1:11434/api/show', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }), signal: AbortSignal.timeout(10000)
    });
    assert.ok(info.ok, 'Ollama /api/show HTTP ' + info.status);
    const metadata = await info.json();
    assert.ok(!metadata.remote_host && !metadata.remote_model, 'Remote model excluded');
  }
  const w = game.World.create({ seed: 'theychat-local', year: 2024,
    settings: { classic: true, mode: 'real', realClub: 'BAR' } });
  const club = w.clubs[w.userClub];
  const player = w.players[club.squad.find(id => w.players[id].pos !== 'GK')];
  player.injury = 2;
  const ids = ['player:' + player.id, 'player:' + player.id, 'staff:' + club.staff.head];
  const replies = [];
  for (const [i, text] of prompts.entries()) {
    const start = Date.now(), id = ids[i], plan = chat.replyPlan(w, id, text);
    assert.ok(plan, 'Missing contact ' + id);
    const sent = chat.recordSend(w, id, text);
    assert.ok(sent, 'Send blocked');
    const thread = chat.threads(w).find(t => t.contact.id === id);
    assert.ok(!game.Social.boundaryReply(w, thread.contact, sent.social));
    let attempts = 0, problem;
    // generate() catches transport errors. Retain them for the test report.
    const request = async (url, init) => {
      try {
        attempts++;
        assert.equal(url, 'http://127.0.0.1:11434/api/chat');
        const body = JSON.parse(init.body);
        assert.equal(body.model, model);
        assert.equal(body.stream, false);
        assert.equal(body.think, false);
        const messages = body.messages;
        assert.equal(messages.at(-1).content.split('\n/no_think')[0], text);
        if (i === 1) {
          assert.equal(messages.at(-3).content, prompts[0]);
          assert.equal(messages.at(-2).role, 'assistant');
          assert.equal(messages.at(-2).content, replies[0]);
        }
        if (i === 2) assert.ok(!JSON.stringify(messages).includes(prompts[0]), 'Player history leaked');
        if (fixture) {
          const content = JSON.stringify({ topic: 'general', tone: 'calm', response: answers[i] });
          return Response.json({ message: { content } });
        }
        const result = await fetch(url, { ...init, redirect: 'error' });
        assert.ok(result.ok, 'Ollama HTTP ' + result.status);
        const data = await result.clone().json();
        assert.equal(data.model, model);
        assert.equal(data.done, true);
        assert.ok(data.eval_count > 0 && data.message?.content?.trim(), 'No generated tokens');
        return result;
      } catch (err) { problem = err; throw err; }
    };
    const decision = await ui.interpret(plan, request);
    if (problem) throw problem;
    assert.ok(attempts && decision?.engine === 'Ollama · ' + model, ui.connectionStatus() || 'No Ollama decision');
    assert.ok(chat.completeReply(w, id, sent, decision, { read: true }));
    const received = thread.messages.at(-1);
    assert.equal(thread.messages.at(-2), sent);
    assert.ok(sent.answered && sent.replyGenerated && received.generated && !received.mine, 'Reply replaced by rules');
    assert.equal(received.text, decision.response);
    assert.equal(chat.cleanDialogue(received.text), received.text);
    assert.equal(chat.completeReply(w, id, sent, decision), false, 'Duplicate delivery');
    if (!i) assert.match(received.text, /(?:2|两|二)\s*个?\s*(?:周|星期)|(?:14|十四)\s*天/);
    assert.ok(!replies.includes(received.text));
    replies.push(received.text);
    console.log(mode, plan.contact, Date.now() - start + 'ms', attempts + ' request(s)', received.text);
  }
  console.log(mode, 'PASS: player, follow-up, head coach delivered');
}
main().catch(err => {
  console.error(mode, 'FAIL', err, fixture ? '' : 'Check ollama list, 127.0.0.1:11434 and NEXUS_LOCAL_MODEL.');
  process.exitCode = 1;
});
