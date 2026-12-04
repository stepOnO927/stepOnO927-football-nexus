// Club procurement storefront.
(function (NX) {
  'use strict';
  const { h, confirm, toast, App, Settings } = NX.UI;
  const icons = { launcher: '◉', analyst: '⌁', target: '◎', balls: '⚽', kit: '◈', stadium: '▤' };

  function open(w, root) {
    const c = w.clubs[w.userClub], shop = NX.TaoBao, money = NX.U.money;
    const box = h('section', { class: 'tb-shop', 'aria-label': 'TaoBao' });
    root.append(box);
    let tier = 0, group = 'all', query = '', page = 'products';
    const content = h('div', { class: 'tb-content' });
    const funds = h('strong', { class: 'tb-price' });
    const search = h('input', { type: 'search', placeholder: '搜索发球机、队服、球场…', 'aria-label': '搜索商品', oninput: e => { query = e.target.value.trim().toLowerCase(); page = 'products'; draw(); } });
    box.append(h('header', { class: 'tb-hero' },
      h('div', { class: 'row between wrap' }, h('h2', null, 'TaoBao'), h('div', { class: 'col' }, h('small', null, '俱乐部预算'), funds)),
      search), content);

    function card(p) {
      const q = shop.quote(w, c, p.id);
      const kit = p.group === 'kit' ? shop.kit(w, c) : null;
      const effect = p.group === 'stadium' ? p.effect.capacity.toLocaleString() + ' 座 · 周维护 ' + money(p.effect.upkeep)
        : p.group === 'analyst' ? '战术分析等级 ' + p.tier + ' / 7'
        : (p.group === 'kit' ? '周边收入 ' : '专项训练经验 ') + '+' + Math.round(p.effect * 1000) / 10 + '%';
      return h('article', { class: 'tb-card' },
        h('div', { class: 'tb-product-art', 'data-category': p.group, 'aria-hidden': 'true' }, icons[p.group], NX.NewsDesk.photo(p.group)),
        h('div', { class: 'tb-tag' }, shop.STORES[p.tier - 1].name, ' · ', shop.GROUPS[p.group]),
        h('h3', null, p.name), h('p', null, p.desc),
        ['stadium', 'balls'].includes(p.group) ? h('small', { class: 'tb-credit' }, '参考图 · ', NX.NewsDesk.credit(p.group)) : null,
        h('small', { class: 'tb-effect' }, effect),
        kit ? h('span', { class: 'tb-swatch', style: { background: kit.home[0], borderColor: kit.home[1] } }) : null,
        h('div', { class: 'row between wrap' }, h('strong', { class: 'tb-price' }, money(p.price)), h('small', null, p.weeks + ' 周交付')),
        h('button', { class: 'tb-buy', type: 'button', disabled: !q.ok, onclick: async () => {
          if (!await confirm(`用俱乐部资金 ${money(p.price)} 订购「${p.name}」？预计 ${p.weeks} 周交付。`, '确认下单')) return;
          const result = shop.buy(w, c, p.id);
          toast(result.ok ? '已下单 · ' + result.order.id : result.why, result.ok ? 'good' : 'bad');
          if (result.ok && App.w === w && Settings.autosave) await NX.UI.saveNow?.(true);
          draw();
        } }, q.ok ? '下单' : q.why));
    }

    function draw() {
      funds.textContent = money(c.money);
      content.replaceChildren();
      const orders = c.taobao?.orders || [];
      content.append(h('nav', { class: 'tb-nav', 'aria-label': '商城导航' },
        h('button', { type: 'button', 'aria-pressed': String(page === 'products'), onclick: () => { page = 'products'; draw(); } }, '商城'),
        h('button', { type: 'button', 'aria-pressed': String(page === 'orders'), onclick: () => { page = 'orders'; draw(); } }, `订单 ${orders.length}`)));
      if (page === 'orders') {
        content.append(h('div', { class: 'tb-orders' }, orders.length ? orders.map(o => h('article', { class: 'tb-card' },
          h('div', { class: 'row between' }, h('b', null, shop.catalogue[o.sku]?.name || o.sku), h('small', null, o.id)),
          h('div', null, money(o.paid), ' · ', o.status === 'shipping' ? `交付中 · 剩 ${o.left} 周` : o.status === 'delivered' ? '已交付' : '已退款')))
          : h('p', null, '暂无采购订单。')));
        return;
      }
      content.append(h('nav', { class: 'tb-stores', 'aria-label': '店铺' },
        h('button', { type: 'button', 'aria-pressed': String(tier === 0), onclick: () => { tier = 0; draw(); } }, '全部店铺'),
        shop.STORES.map(s => h('button', { type: 'button', 'aria-pressed': String(tier === s.tier), onclick: () => { tier = s.tier; draw(); } },
          h('b', null, s.name), h('small', null, shop.TIERS[s.tier - 1])))));
      content.append(h('nav', { class: 'tb-tabs', 'aria-label': '商品分类' },
        [['all', '全部商品'], ...Object.entries(shop.GROUPS)].map(([id, label]) =>
          h('button', { type: 'button', 'aria-pressed': String(group === id), onclick: () => { group = id; draw(); } }, label))));
      const products = shop.PRODUCTS.filter(p => (!tier || tier === p.tier) && (group === 'all' || group === p.group) &&
        (!query || [p.name, p.desc, shop.GROUPS[p.group], shop.STORES[p.tier - 1].name].join(' ').toLowerCase().includes(query)));
      content.append(h('div', { class: 'tb-grid' }, products.length ? products.map(card) : h('p', null, '没有找到对应商品。')));
    }
    draw();
  }
  NX.TaoBaoUI = { open };
})(globalThis.NX = globalThis.NX || {});
