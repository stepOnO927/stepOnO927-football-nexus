const assert = require('node:assert/strict');
const fs = require('node:fs');
const NX = require('./load.js');

const w = NX.World.create({ seed: 'club-office-057', settings: { transferLimit: false } });
const buyer = w.clubs[w.userClub];
buyer.money = 1e10;
const shop = NX.TaoBao;
assert.equal(shop.STORES.length, 7);
assert.equal(shop.PRODUCTS.length, 42);
for (const [group] of Object.entries(shop.GROUPS)) {
  const list = shop.PRODUCTS.filter(p => p.group === group);
  assert.equal(list.length, 7);
  for (let i = 1; i < list.length; i++) assert.ok(list[i].price > list[i - 1].price);
  if (group === 'stadium') assert.ok(list[6].effect.capacity > list[2].effect.capacity);
  if (typeof list[0].effect === 'number') assert.ok(list[6].effect > list[2].effect);
}

const player = w.players[buyer.squad[0]], contact = 'player:' + player.id;
const latest = () => NX.Theychat.threads(w).find(t => t.contact.id === contact).messages.at(-1);
const replies = ['你好啊', '再见', '你妈的', '聊个冷笑话'].map(message => {
  assert.ok(NX.Theychat.send(w, contact, message));
  return latest().text;
});
assert.equal(new Set(replies).size, 4);
player.injury = 3;
NX.Theychat.send(w, contact, '什么时候复出？');
NX.Theychat.send(w, contact, '那还要多久？');
assert.match(latest().text, /3 周/);

const firstIssue = NX.News.articles(w);
assert.ok(firstIssue.length >= 12);
assert.equal(new Set(NX.News.articles(w).map(a => a.id)).size, firstIssue.length);
NX.Season.finishWeek(w);
assert.ok(w.news.some(n => n.wk === w.week));
assert.ok(Object.values(w.clubs).filter(c => c !== buyer).every(c => c.marketGoal));

const target = w.freeAgents.map(id => w.players[id]).find(p => p?.ovr < 80 && !p.retired && !p.injury);
assert.ok(target);
const terms = { fee: 0, wage: NX.Market.demandWage(w, target, buyer) * 3, signOn: NX.Market.signOnNeed(w, target) * 2, years: 3, sellOn: 0, playtime: 'key' };
const send = NX.Deals.send(w, target.id, 'buy', terms, '预计给予轮换出场时间。');
assert.ok(send.ok && send.wait >= 1 && send.wait <= 5);
assert.equal(NX.Deals.send(w, target.id, 'buy', terms).ok, undefined);
assert.ok(!buyer.squad.includes(target.id));
const reloaded = NX.Save.restore(NX.Save.makeRecord(w, 'mail-test-057', 'Mail test')).w;
assert.equal(reloaded.negotiations.offers[0].note, '预计给予轮换出场时间。');
const tick = letter => {
  while (NX.Deals.stamp(w) < letter.due - 1) { w.week++; NX.Deals.tick(w); }
  assert.equal(letter.status, 'waiting');
  w.week++;
  NX.Deals.tick(w);
  assert.ok(w.inbox.some(m => m.id === letter.id));
};
tick(send.letter);
assert.equal(send.letter.status, 'accepted');
assert.ok(NX.Deals.finalize(w, send.letter.id).ok);
assert.ok(!NX.Deals.finalize(w, send.letter.id).ok);
assert.ok(buyer.squad.includes(target.id) && buyer.recruits.includes(target.id));
assert.ok(NX.Club.available(w, target));
assert.ok(buyer.lineup.bench.includes(target.id) || buyer.lineup.slots.includes(target.id));

const seller = Object.values(w.clubs).find(c => c !== buyer && c.squad.length > 18);
const loaned = seller.squad.map(id => w.players[id]).find(p => p && p.pos !== 'GK' && !p.untouchable && !p.injury && !p.ban);
loaned.mkt = { kind: 'loan', since: w.year * 100 + w.week };
const rejected = NX.Deals.send(w, loaned.id, 'loan', { fee: 0, share: 0 });
tick(rejected.letter);
assert.equal(rejected.letter.status, 'counter');
const agreedFee = rejected.letter.counter * 3;
const loan = NX.Deals.send(w, loaned.id, 'loan', { fee: agreedFee, share: .4 }, '租借至赛季结束。');
tick(loan.letter);
assert.equal(loan.letter.status, 'accepted');
const cash = buyer.money;
assert.ok(NX.Deals.finalize(w, loan.letter.id).ok);
assert.equal(cash - buyer.money, agreedFee);
assert.equal(loaned.loan.share, .4);
assert.ok(buyer.squad.includes(loaned.id) && !seller.squad.includes(loaned.id));

const standings = NX.Deals.tables(w);
const before = NX.Deals.strategy(w, seller, standings.get(seller.id));
NX.Diff.setKey(w, 'matchAI', 'expert');
const expert = NX.Deals.strategy(w, seller, standings.get(seller.id));
assert.ok(expert.depth > before.depth);

// Mimic native append's DOMString conversion to catch the reported [object HTMLElement] issue.
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.attributes = {}; this.style = {}; this.events = {}; }
  append(...values) { this.children.push(...values.map(v => v instanceof Element ? v : String(v))); }
  appendChild(value) { this.children.push(value); return value; }
  replaceChildren(...children) { this.children = children; }
  addEventListener(type, handler) { this.events[type] = handler; }
  setAttribute(key, value) { this.attributes[key] = value; }
  get textContent() { return this.children.map(v => v instanceof Element ? v.textContent : v).join(''); }
  set textContent(value) { this.children = [String(value)]; }
}
const document = { createElement: tag => new Element(tag), createTextNode: value => String(value) };
for (const path of ['src/ui/core.js', 'src/ui/newsdesk.js', 'src/ui/taobao.js']) {
  new Function('Element', 'Node', 'document', fs.readFileSync(path, 'utf8'))(Element, Element, document);
}
const mount = new Element('main');
NX.TaoBaoUI.open(w, mount);
assert.match(mount.textContent, /街角体育/);
assert.match(mount.textContent, /地平线足球城/);
assert.doesNotMatch(mount.textContent, /\[object Object\]|\[object HTMLElement\]/);
function find(node, fn) {
  if (!(node instanceof Element)) return;
  if (fn(node)) return node;
  for (const child of node.children) { const result = find(child, fn); if (result) return result; }
}
find(mount, e => e.tag === 'button' && e.textContent.includes('巅峰运动集团')).events.click();
assert.match(mount.textContent, /地平线足球城/);
assert.doesNotMatch(mount.textContent, /定点训练发球机/);
let browser;
NX.UI.modal = mount => { browser = mount; };
new Function('Element', 'Node', 'document', fs.readFileSync('src/ui/universe.js', 'utf8'))(Element, Element, document);
NX.Universe.browser(w, 'wiki');
const wiki = find(browser, e => e.attributes['aria-label'] === '搜索球员');
assert.ok(wiki);
wiki.value = player.name;
wiki.events.input({ target: wiki });
assert.match(browser.textContent, new RegExp(player.name));
const news = new Element('main');
NX.NewsDesk.render(w, news);
assert.match(news.textContent, /NEXUS 新闻/);
assert.match(NX.NewsDesk.analyze(w, '引援预算').text, /新增周薪空间/);
console.log('Club office: seven storefronts, real DOM children, varied chat, weekly news, AI plans, delayed signing/loan and roster updates passed.');
