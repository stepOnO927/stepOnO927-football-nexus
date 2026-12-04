// 把 0.5.x 加入的 Theychat（与员工 / 球员 / 老板的会话）和 TaoBao（俱乐部采购）接入 NEXUS OS。
// 两个 App 的界面本身在 src/ui/theychat.js、src/ui/taobao.js；这里只负责在手机里挂载。
(function (NX) {
  'use strict';
  const { h } = NX.UI;
  let pendingThread = null;
  NX.OS.register('theychat', {
    name: 'Theychat', icon: NX.OSIcons.theychat,
    badge: w => (NX.Theychat ? NX.Theychat.unread(w) : 0),
    open(ctx) {
      const w = ctx.w, id = pendingThread; pendingThread = null;
      ctx.render(() => {
        const root = h('div', { class: 'tc-embed' });
        NX.TheychatUI.open(w, root, { id, home: () => ctx.close(), openMail: mailId => { NX.OS.close(); NX.UI.go('career', { tab: 'inbox', mailId }); } });
        return root;
      });
    },
  });
  NX.OS.register('taobao', {
    name: 'TaoBao', icon: NX.OSIcons.taobao,
    badge: w => { const c = w.clubs[w.userClub]; return (c && c.taobao && c.taobao.orders.filter(o => o.status === 'shipping').length) || 0; },
    open(ctx) { ctx.render(() => { const root = h('div', { class: 'tb-embed' }); NX.TaoBaoUI.open(ctx.w, root); return root; }); },
  });
  NX.OSTheychat = { openThread(w, id) { pendingThread = id || null; NX.OS.open(w, 'theychat'); } };
})(globalThis.NX = globalThis.NX || {});
