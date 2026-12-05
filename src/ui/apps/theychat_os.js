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
  // 0.5.7+：York Bank（收购贷款与还款）、商务拓展、智能助理
  const mountUI = fn => ctx => { const c = ctx.w.clubs[ctx.w.userClub]; const draw = () => ctx.render(() => { const root = h('div', { class: 'tb-embed own-embed' }); fn(ctx.w, c, root, draw); return root; }); draw(); };
  NX.OS.register('yorkbank', { name: 'York Bank', icon: NX.OSIcons.yorkbank, badge: w => (NX.Ownership && NX.Ownership.repayment(w.clubs[w.userClub])?.arrears ? 1 : 0), open: mountUI((w, c, el, redraw) => NX.OwnershipUI.bank(w, c, el, redraw)) });
  NX.OS.register('business', { name: '商务拓展', icon: NX.OSIcons.business, open: mountUI((w, c, el, redraw) => NX.OwnershipUI.business(w, c, el, redraw)) });
  NX.OS.register('assistant', { name: '智能助理', icon: NX.OSIcons.assistant, external: w => NX.Universe.browser(w, 'assistant') });
  NX.OS.register('nexusweb', { name: 'Nexus 网站', icon: NX.OSIcons.browser, external: w => NX.Universe.browser(w) }); // 0.5.x：Nexus 新闻、TransferWiki、俱乐部智能助理
  NX.OSTheychat = { openThread(w, id) { pendingThread = id || null; NX.OS.open(w, 'theychat'); } };
})(globalThis.NX = globalThis.NX || {});
