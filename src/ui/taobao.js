// 游戏内采购商城。
(function (NX) {
  'use strict';
  const { h, confirm, toast, App, Settings } = NX.UI;
  const icon = { launcher: '◉', analyst: '⌁', target: '◎', balls: '⚽', kit: '◈', stadium: '▤' };

  function open(w, root) {
    const c = w.clubs[w.userClub], shop = NX.TaoBao;
    const money = NX.U.money;
    const box = h('section', { class: 'tb-shop', 'aria-label': 'TaoBao' });
    root.append(box);
    let page = 'all';

    function card(p) {
      const q = shop.quote(w, c, p.id);
      const installed = shop.active(c, p.group);
      const kit = shop.kit(w, c);
      return h('article', { class: 'tb-card' },
        h('div', { class: 'tb-tag' }, icon[p.group] + ' ', shop.GROUPS[p.group], ' · ', shop.TIERS[p.tier - 1]),
        h('b', null, p.name), h('div', { class: 'hint' }, p.desc),
        p.group === 'kit' ? h('div', { class: 'hint' }, c.sponsor?.until >= w.year ? '供应商 · ' + c.sponsor.name : '暂无有效主赞助商',
          kit ? h('span', { class: 'tb-swatch', style: { background: kit.home[0], borderColor: kit.home[1] } }) : null) : null,
        typeof p.effect === 'number' && p.group !== 'kit' ? h('div', { class: 'hint' }, `对应训练经验 +${Math.round(p.effect * 100)}%`) : null,
        p.group === 'kit' ? h('div', { class: 'hint' }, `周边收入 +${(p.effect * 100).toLocaleString()}%`) : null,
        p.group === 'stadium' ? h('div', { class: 'hint' }, '每周维护 ' + money(p.effect.upkeep)) : null,
        installed?.sku === p.id && (p.group !== 'kit' || kit) ? h('div', { class: 'good' }, '已启用') : null,
        h('div', { class: 'row between wrap' }, h('strong', { class: 'tb-price' }, money(p.price)), h('small', null, p.weeks + ' 周交付')),
        h('button', { class: 'btn sm tb-buy', type: 'button', disabled: !q.ok, onclick: async () => {
          const yes = await confirm(`用俱乐部资金 ${money(p.price)} 订购「${p.name}」？预计 ${p.weeks} 周交付。`, '确认下单');
          if (!yes) return;
          const result = shop.buy(w, c, p.id);
          toast(result.ok ? '已下单 · ' + result.order.id : result.why, result.ok ? 'good' : 'bad');
          if (result.ok && App.w === w && Settings.autosave) await NX.UI.saveNow?.(true);
          render();
        } }, q.ok ? '下单' : q.why));
    }

    function render() {
      box.innerHTML = '';
      box.append(h('header', { class: 'tb-head' }, h('div', null, h('h3', null, 'TaoBao'), h('small', null, '俱乐部采购')), h('b', null, money(c.money))));
      const tabs = [['all', '全部'], ...Object.entries(shop.GROUPS), ['orders', '订单']];
      box.append(h('nav', { class: 'tb-tabs', 'aria-label': '商品分类' }, tabs.map(([key, title]) =>
        h('button', { class: 'btn sm', type: 'button', 'aria-pressed': String(page === key), onclick: () => { page = key; render(); } }, title))));
      if (page === 'orders') {
        const orders = c.taobao?.orders || [];
        const labels = { shipping: o => `交付中 · 剩 ${o.left} 周`, delivered: () => '已交付', refunded: () => '订单已退款' };
        box.append(...[].concat(orders.length ? orders.map(o => h('article', { class: 'tb-card' },
          h('div', { class: 'row between' }, h('b', null, shop.catalogue[o.sku].name), h('small', null, o.id)),
          h('div', { class: 'hint' }, money(o.paid) + ' · ' + labels[o.status](o)))) : h('p', { class: 'hint' }, '暂无采购订单。')));
      } else box.append(...shop.PRODUCTS.filter(p => page === 'all' || p.group === page).map(card));
    }
    render();
  }
  NX.TaoBaoUI = { open };
})(globalThis.NX = globalThis.NX || {});
