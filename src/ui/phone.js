// 旧版“俱乐部手机”入口的兼容层：现在全部交给 NEXUS OS（src/ui/os/）。
// 周推进后把新邮件、新闻、转会机会等推送为系统通知，并刷新灵动岛。
(function (NX) {
  'use strict';
  const MAP = { bank: 'yorkbank', business: 'business', assistant: 'assistant', mail: 'mail', news: 'news', market: 'market', cal: 'calendar', travel: 'air', footloop: 'footloop', web: 'nexusweb', me: 'career', auction: 'auction', rel: 'relations', games: 'games', awards: 'awards', staff: 'staff', spon: 'sponsor', fin: 'bank' };
  function open(w, app, threadId) { if (app === 'theychat' && NX.OSTheychat) return NX.OSTheychat.openThread(w, threadId); NX.OS.open(w, app ? (MAP[app] || app) : null); }
  const MARKET_RE = /球探周报|经纪人|挂牌|清仓|租借|传奇|联系你|窗口/;
  // 周推进后：Theychat 新消息、新邮件、转会机会、新闻推送为系统通知，并刷新灵动岛
  function afterWeek(w, inboxBefore, chatBefore = 0) {
    if (NX.Theychat) {
      const incoming = NX.Theychat.threads(w).flatMap(t => t.messages.filter(m => m.id > chatBefore && !m.mine && !m.read).map(message => ({ contact: t.contact, message }))).sort((a, b) => b.message.id - a.message.id);
      for (const x of incoming.slice(0, 3)) NX.OS.notify(w, { app: 'theychat', title: `Theychat · ${x.contact.name}`, body: String(x.message.text || '').slice(0, 90) });
    }
    const fresh = w.inbox.filter(m => !inboxBefore.has(m.id) && !m.done && !(NX.Theychat && NX.Theychat.mailRead && NX.Theychat.mailRead(m)));
    for (const m of fresh.slice(0, 6)) NX.OS.notify(w, { app: m.type === 'offer' || MARKET_RE.test(m.title || '') ? 'market' : 'mail', title: m.title, body: (m.body || '').slice(0, 90) });
    const nw = (w.news || []).filter(n => n.y === w.year && n.wk === w.week).slice(0, 2);
    for (const n of nw) NX.OS.notify(w, { app: 'news', title: n.title, body: n.outlet || '' });
    if (NX.OS.mountDesktopIsland) NX.OS.mountDesktopIsland();
  }
  function island(text, onclick) { const w = NX.UI.App.w; if (w) NX.OS.notify(w, { app: 'mail', title: String(text) }); if (NX.OS.mountDesktopIsland) NX.OS.mountDesktopIsland(); }
  NX.Phone = { open, island, afterWeek };
})(globalThis.NX = globalThis.NX || {});
