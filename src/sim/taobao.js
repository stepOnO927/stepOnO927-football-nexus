// 俱乐部采购。扣款、订单和已安装物品都保存在所属俱乐部。
(function (NX) {
  'use strict';
  const GROUPS = { launcher: '发球机', analyst: 'AI 判断助手', target: '训练靶', balls: '足球', kit: '赞助商队服', stadium: '球场' };
  const TIERS = ['入门', '进阶', '专业', '精英', '顶级', '世界级', '典藏'];
  const STORES = ['街角体育', '周末球场', '训练工场', '竞技设备局', '冠军供应站', '洲际球场公司', '巅峰运动集团']
    .map((name, index) => ({ name, tier: index + 1 }));
  const TRAINING = {
    launcher: ['shoot', 'keeper', 'freekick'],
    target: ['shoot', 'passnet', 'penalty', 'freekick'],
    balls: ['shoot', 'passnet', 'keeper', 'dribble', 'penalty', 'freekick'],
  };
  const PRODUCTS = [
    ['launcher', '定点训练发球机', 18000, 1, 0.02, '稳定重复送球，适合扑救、停球与射门训练。'],
    ['launcher', '变速弧线发球机', 85000, 2, 0.05, '速度、送球间隔与弧线可调，支持高球和地滚球。'],
    ['launcher', '全自动多点发球机', 260000, 3, 0.09, '可组合多种送球轨迹，适合门将和终结手专项。'],
    ['analyst', '边线 AI 基础台', 45000, 1, null, '比赛中给持球人挑一条安全传球线路。'],
    ['analyst', '战术 AI 双机位', 290000, 2, null, '额外比较推进路线和射门机会，显示预估成功率。'],
    ['analyst', '全景 AI 指挥台', 1250000, 3, null, '进攻分析之外，防守回合可评估上抢人选。'],
    ['target', '四角网袋靶', 2100, 1, 0.02, '为对角射门和短传精度练习提供固定落点。'],
    ['target', '反弹墙与六区球门靶', 17000, 2, 0.04, '练习一脚传回和移动接应后瞄准。'],
    ['target', '感应灯训练靶组', 75000, 2, 0.07, '交替亮起的靶区用于终结、定位球和快速决策。'],
    ['balls', '5 号训练球箱', 1700, 1, 0.01, '日常训练批次，适合五人以上的重复触球练习。'],
    ['balls', '热粘合比赛用球箱', 13500, 1, 0.03, '统一比赛球规格，方便专项训练和门前练习。'],
    ['balls', '比赛球与高可视冬训球套装', 52000, 2, 0.05, '含普通场和低能见度训练用球。'],
    ['kit', '赞助商常规队服套装', 35000, 1, 0.01, '按当前主赞助商的配色供应主客场队服。'],
    ['kit', '赞助商比赛版队服', 140000, 2, 0.025, '比赛版球衣与配套周边，增加周边收入。'],
    ['kit', '赞助商限量赛季套装', 480000, 2, 0.045, '主客场球衣与球迷限量套装，增加周边收入。'],
    ['stadium', '银杉社区球场', 10500000, 4, { capacity: 22000, surface: 'AG', upkeep: 16000 }, '22,000 座人造草主场。'],
    ['stadium', '港湾竞技场', 82000000, 7, { capacity: 54000, surface: 'FG', upkeep: 56000 }, '54,000 座天然草主场，增加可售门票。'],
    ['stadium', '城市穹顶球场', 235000000, 10, { capacity: 94000, surface: 'FG', upkeep: 125000 }, '94,000 座旗舰天然草主场，维护开支最高。'],
  ].map(([group, name, price, weeks, effect, desc], i) => {
    const tier = (i % 3) + 1;
    return { id: group + '-' + tier, group, name, price, weeks, effect, desc, tier };
  });
  const upgrades = {
    launcher: [['追踪发球工作站', 480000, 4, .13], ['高压射门模拟器', 850000, 5, .18], ['多点围攻模拟系统', 1600000, 6, .24], ['全场自适应发球阵列', 3200000, 8, .32]],
    analyst: [['对手分析台', 2400000, 4, null], ['比赛数据实验室', 5400000, 5, null], ['洲际实时分析台', 12000000, 6, null], ['巅峰场边决策中心', 29500000, 7, null]],
    target: [['十二区反馈靶', 140000, 3, .10], ['自适应射门靶墙', 300000, 4, .14], ['动态盲区靶网', 660000, 5, .19], ['球门全景反应靶', 1400000, 7, .25]],
    balls: [['全季联赛用球包', 89000, 2, .07], ['高灵敏触球训练包', 180000, 3, .10], ['气候适应比赛球组', 355000, 4, .14], ['巅峰比赛球与反馈球组', 750000, 5, .19]],
    kit: [['赞助商特别客场套装', 830000, 3, .065], ['赞助商冠军纪念套装', 1650000, 4, .09], ['赞助商洲际套装', 3600000, 5, .125], ['赞助商典藏球衣项目', 8000000, 6, .17]],
    stadium: [['北岸超级体育场', 365000000, 12, { capacity: 108000, surface: 'FG', upkeep: 180000 }], ['群岛国家体育场', 570000000, 15, { capacity: 124000, surface: 'FG', upkeep: 255000 }], ['日冕洲际球场', 890000000, 18, { capacity: 143000, surface: 'FG', upkeep: 380000 }], ['地平线足球城', 1450000000, 22, { capacity: 168000, surface: 'FG', upkeep: 550000 }]],
  };
  const descriptions = { launcher: '多轨迹训练设备，提升射门、定位球与门将专项收益。', analyst: '比较更多传球和防守方案，并给出场边分析。', target: '用于短传、终结和定位球的多区域反应训练。', balls: '涵盖比赛、恶劣天气与专项练习的俱乐部球组。', kit: '根据现任主赞助商定制主客场队服及球迷周边。', stadium: '扩大主场座位与票务容量，需要更高周维护费。' };
  for (const [group, list] of Object.entries(upgrades)) list.forEach(([name, price, weeks, effect], i) => {
    const tier = i + 4;
    PRODUCTS.push({ id: group + '-' + tier, group, name, price, weeks, effect, desc: descriptions[group], tier });
  });
  const catalogue = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
  const date = w => w.year * 100 + w.week;
  const inventory = c => c.taobao ||= { next: 0, orders: [], active: {} };

  function sponsor(w, c) {
    return c.sponsor && c.sponsor.until >= w.year ? c.sponsor.name : null;
  }

  function active(c, group) {
    return c.taobao?.active[group] || null;
  }

  function quote(w, c, id) {
    const product = Object.hasOwn(catalogue, id) ? catalogue[id] : null;
    if (!product || c?.id !== w.userClub || w.mode === 'national') return { why: '商品或俱乐部不可用' };
    const sponsorName = product.group === 'kit' ? sponsor(w, c) : null;
    if (product.group === 'kit' && !sponsorName) return { why: '当前没有有效的主赞助商' };
    if (c.taobao?.orders.some(o => o.status === 'shipping' && o.group === product.group)) return { why: '同类订单正在交付' };
    const installed = active(c, product.group);
    if (installed && installed.tier >= product.tier && (product.group !== 'kit' || installed.sponsor === sponsorName)) return { why: '已安装同级或更高档商品' };
    if (product.group === 'stadium' && c.capacity >= product.effect.capacity) return { why: '当前主场容量已达到该球场规格' };
    if (c.money < product.price) return { why: '俱乐部资金不足' };
    return { product, sponsor: sponsorName, ok: true };
  }

  function buy(w, c, id) {
    const q = quote(w, c, id);
    if (!q.ok) return q;
    const tb = inventory(c), p = q.product;
    const order = { id: 'TB-' + (++tb.next), sku: p.id, group: p.group, paid: p.price,
      left: p.weeks, step: date(w), status: 'shipping', sponsor: q.sponsor };
    c.money -= order.paid;
    NX.Club.book(c, 'expense', 'clubShop', order.paid);
    tb.orders.unshift(order);
    return { ok: true, order };
  }

  function tick(w, c) {
    if (!c.taobao) return;
    for (const order of c.taobao.orders) {
      if (order.status !== 'shipping' || order.step >= date(w)) continue;
      order.step = date(w);
      if (--order.left > 0) continue;
      const p = catalogue[order.sku];
      if (p.group === 'kit' && order.sponsor !== sponsor(w, c) || p.group === 'stadium' && c.capacity >= p.effect.capacity) {
        order.status = 'refunded';
        c.money += order.paid;
        NX.Club.book(c, 'income', 'clubShopRefund', order.paid);
        continue;
      }
      c.taobao.active[p.group] = { sku: p.id, tier: p.tier, sponsor: order.sponsor };
      if (p.group === 'stadium') {
        c.stadium = p.name;
        c.capacity = p.effect.capacity;
        c.pitch = p.effect.surface;
      }
      order.status = 'delivered';
      if (c.id === w.userClub) w.inbox.unshift({ id: 'taobao:' + c.id + ':' + order.id, type: 'info',
        title: 'TaoBao 已交付：' + p.name, body: '已为俱乐部启用。可在手机 TaoBao 查看订单和设备。', y: w.year, wk: w.week });
    }
  }

  function training(c, game) {
    return Object.entries(TRAINING).reduce((sum, [group, list]) => sum + (list.includes(game) ? (catalogue[active(c, group)?.sku]?.effect || 0) : 0), 0);
  }

  function kit(w, c) {
    const installed = active(c, 'kit');
    if (!installed || installed.sponsor !== sponsor(w, c)) return null;
    const colors = [['#102942', '#c6e2ff'], ['#7a2736', '#fff0d6'], ['#144737', '#bbf5d2'], ['#593174', '#eee1f8'], ['#a35818', '#fbe8ba']];
    const home = colors[NX.hashStr(installed.sponsor) % colors.length];
    return { sponsor: installed.sponsor, home, away: [home[1], home[0]], merch: catalogue[installed.sku].effect };
  }

  const upkeep = c => catalogue[active(c, 'stadium')?.sku]?.effect.upkeep || 0;
  const analyst = c => active(c, 'analyst')?.tier || 0;

  NX.TaoBao = { GROUPS, TIERS, STORES, PRODUCTS, catalogue, quote, buy, tick, active, training, kit, upkeep, analyst };
})(globalThis.NX = globalThis.NX || {});
