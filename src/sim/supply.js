// NEXUS SUPPLY：综合采购（原创品牌与型号；照片为同类商品的示意实拍）。
// 每件商品都有具体名称、型号、价格、评分、评论、供应商、物流时间、耐久度和真实的游戏作用：
// 训练收益、伤病恢复、体能恢复、比赛分析、客场交通、草皮质量（主场优势）、球员士气、球场容量。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const H = s => NX.hashStr(String(s));
  // 类别：显示名、照片类别、效果类型
  const CATS = {
    ball: ['足球', 'sp_ball', 'train'], goal: ['球门与球网', 'sp_goal', 'train'], launcher: ['发球器', 'sp_ballmachine', 'train'], dummy: ['训练假人', 'sp_dummy', 'train'], agility: ['障碍与敏捷', 'sp_hurdle', 'train'], gk: ['门将训练设备', 'sp_gkgloves', 'train'],
    medical: ['医疗设备', 'sp_medical', 'med'], recovery: ['康复与恢复', 'sp_icebath', 'fit'], apparel: ['运动服装', 'sp_kit', 'morale'], office: ['办公设备', 'sp_laptop', 'office'], computer: ['计算机与数据', 'sp_laptop', 'analysis'], camera: ['摄影与分析', 'sp_camera', 'analysis'],
    pitch: ['球场设施', 'sp_mower', 'pitch'], light: ['照明与看台', 'sp_floodlight', 'stadium'], vehicle: ['交通工具', 'sp_bus', 'transport'], furniture: ['家具', 'sp_bench', 'morale'], clean: ['清洁设备', 'sp_mower', 'pitch'], kitchen: ['厨房设备', 'sp_kitchen', 'fit'], fun: ['娱乐设备', 'sp_arcade', 'morale'],
  };
  // [类别, 品牌, 型号, 价格, 效果值, 评分, 耐久(周), 物流(周), 简介, 特点]
  const RAW = [
    ['ball', 'Strikeline', 'Pro Match 5 赛事用球', 160, 0.4, 4.6, 40, 1, '热粘合无缝球面，飞行轨迹稳定，适合正式比赛与定位球训练。'], ['ball', 'Strikeline', 'Training 5 训练球（10 只装）', 240, 0.6, 4.3, 30, 1, '耐磨 TPU 外皮，适合日常大运动量训练。'], ['ball', 'Volta', 'Hybrid 4 青训用球（20 只）', 300, 0.5, 4.2, 30, 1, '4 号球，为 U12–U14 设计。'], ['ball', 'Nexus Gear', 'Quantum Ball 智能芯片足球', 1800, 1.2, 4.7, 52, 2, '内置传感器，记录球速、旋转和触球次数。'], ['ball', '兄弟便利店', '经典黑白足球（印刷版）', 9, 0.05, 2.1, 6, 1, '球面印着黑白五边形，但其实是一整块皮。', 'funny'], ['ball', 'Futsal Lab', 'Low Bounce 室内球', 70, 0.2, 4.0, 30, 1, '低弹设计，适合室内与小场地。'],
    ['goal', 'GoalTech', 'Stadium 7.32×2.44 铝合金球门', 3800, 0.6, 4.8, 200, 3, '标准尺寸，带可调节网架。'], ['goal', 'GoalTech', 'Pop-Up 便携小球门（2 个）', 180, 0.3, 4.1, 40, 1, '30 秒展开，小场对抗训练必备。'], ['goal', 'NetMaster', '6mm 加厚球网', 220, 0.15, 4.4, 80, 1, '耐晒防水，减少门框反弹。'], ['goal', 'Rebound Pro', '反弹网训练墙', 950, 0.5, 4.5, 90, 2, '第一脚触球与快速反应训练。'], ['goal', '兄弟便利店', '迷你球门（适合仓鼠）', 15, 0, 1.8, 10, 1, '尺寸 30×20 厘米。用户评论：门将完全挡住了整个球门。', 'funny'],
    ['launcher', 'JUGS', 'Sports Soccer Machine 发球机', 3200, 1.0, 4.6, 120, 2, '可发高球、平球和旋转球，最高时速 110 公里。'], ['launcher', 'Strikeline', 'AutoFeed 自动喂球器', 2400, 0.8, 4.3, 100, 2, '可编程的传球节奏，适合射门训练。'], ['launcher', 'Nexus Gear', 'Hydra 360 全向发球系统', 14500, 2.2, 4.9, 200, 4, '6 个出球口，模拟比赛中的随机来球。'], ['launcher', 'Volta', 'Mini Kicker 青训发球器', 900, 0.4, 3.9, 60, 1, '轻便、低速，适合青训。'], ['launcher', '兄弟便利店', '全自动发球器 青春版', 49, 0.05, 1.6, 8, 1, '所谓全自动，就是需要一个人站在后面不断往里面放球。', 'funny'], ['launcher', '老杰克', '手摇式祖传发球器', 120, 0.2, 3.4, 300, 2, '纯机械结构，永远不会坏，但需要强壮的助理教练。', 'funny'],
    ['dummy', 'WallKick', '任意球人墙假人（4 人组）', 680, 0.5, 4.5, 120, 2, '高度可调 1.6–1.9 米，模拟真实人墙跳起高度。'], ['dummy', 'WallKick', '弹簧式防守假人', 420, 0.35, 4.2, 90, 1, '底座注水，被撞后自动回正。'], ['dummy', 'Nexus Gear', 'Ghost Defender 机器人后卫', 9800, 1.6, 4.6, 150, 4, '会主动移动、封堵传球线路的训练机器人。'], ['dummy', '兄弟便利店', '充气假人（塑料袋材质）', 12, 0.02, 1.5, 3, 1, '风一吹就会飘到隔壁球场。', 'funny'],
    ['agility', 'SpeedLab', '敏捷梯 8 米', 45, 0.15, 4.4, 60, 1, '提升步频与脚下协调。'], ['agility', 'SpeedLab', '可调跨栏（6 个）', 160, 0.25, 4.3, 80, 1, '15–30 厘米高度可调。'], ['agility', 'SpeedLab', '标志桶套装（50 个）', 30, 0.1, 4.5, 50, 1, '四种颜色，叠放收纳。'], ['agility', 'Reflexa', 'Blaze 反应灯训练系统', 2600, 0.9, 4.7, 150, 2, '随机亮灯，训练反应与变向。'], ['agility', 'Nexus Gear', 'Sprint Sled 阻力雪橇', 380, 0.3, 4.2, 120, 1, '爆发力与加速训练。'],
    ['gk', 'SafeHands', 'Pro Grip 门将手套（10 副）', 650, 0.3, 4.4, 20, 1, '4mm 德国乳胶，湿地抓握出色。'], ['gk', 'ReboundX', '门将反应板', 520, 0.4, 4.3, 80, 1, '不规则弹跳，训练扑救反应。'], ['gk', 'SafeHands', '扑救训练垫', 380, 0.2, 4.1, 100, 1, '减少扑救落地冲击。'], ['gk', 'Nexus Gear', 'KeeperVision 视觉训练眼镜', 1900, 0.6, 4.5, 100, 2, '频闪镜片，提升动态视觉。'],
    ['medical', 'MediCore', '理疗床（电动升降）', 2200, 0.5, 4.6, 200, 2, '三段电动升降，理疗与按摩通用。'], ['medical', 'MediCore', 'Ultrasound U3 超声波理疗仪', 4800, 0.8, 4.5, 200, 3, '加速软组织恢复。'], ['medical', 'HyperCare', '高压氧舱', 38000, 1.6, 4.8, 300, 5, '促进伤病恢复，顶级俱乐部标配。'], ['medical', 'MediCore', '冲击波治疗仪', 9200, 1.0, 4.4, 250, 3, '针对慢性肌腱问题。'], ['medical', '兄弟便利店', '万能红药水（家庭装）', 6, 0.02, 2.4, 10, 1, '包治百病。评论：抹在膝盖上，膝盖变红了，伤没好。', 'funny'], ['medical', 'PhysioPro', '运动绷带与肌贴（200 卷）', 260, 0.15, 4.3, 12, 1, '预防扭伤。'],
    ['recovery', 'ColdTub', '双人冰浴池', 6200, 0.8, 4.6, 200, 3, '赛后 10 分钟冰浴，加速肌肉恢复。'], ['recovery', 'Normatec', '气压恢复靴（4 套）', 3600, 0.6, 4.5, 150, 2, '循环气压按摩腿部。'], ['recovery', 'Theragun', '筋膜枪（10 把）', 2400, 0.4, 4.4, 100, 1, '球员最爱的赛后放松工具。'], ['recovery', 'CryoPeak', '全身冷冻舱', 42000, 1.4, 4.7, 300, 5, '-110°C 三分钟。'], ['recovery', '老杰克', '祖传热水桶', 25, 0.05, 3.7, 400, 1, '老杰克说：泡脚就是最好的冰浴。', 'funny'],
    ['apparel', 'Kinetic', '训练服套装（30 套）', 2700, 0.4, 4.3, 52, 2, '速干面料，印有俱乐部队徽。'], ['apparel', 'Kinetic', '冬季保暖外套（30 件）', 3600, 0.5, 4.4, 80, 2, '防风防水，冬季训练必备。'], ['apparel', 'Nexus Gear', '温控智能训练背心（GPS）', 7800, 0.7, 4.6, 100, 3, '同时记录跑动距离与心率。'], ['apparel', '兄弟便利店', '“兄弟”牌雨衣（一次性）', 4, 0.01, 2.0, 1, 1, '穿一次就碎。', 'funny'],
    ['office', 'Workline', '人体工学办公椅（10 把）', 2900, 0.3, 4.4, 300, 2, '员工满意度提升。'], ['office', 'Workline', '战术会议室白板墙', 1200, 0.3, 4.5, 400, 2, '磁性白板，可贴战术棋子。'], ['office', 'PrintBox', '激光打印复印一体机', 650, 0.1, 4.0, 150, 1, '合同、报告、战术图都靠它。'], ['office', '兄弟便利店', '圆珠笔（50 支，其中 30 支能写）', 3, 0, 2.6, 20, 1, '性价比之王（如果你运气好）。', 'funny'],
    ['computer', 'Nimbus', 'Analyst Pro 工作站', 3800, 0.6, 4.6, 200, 2, '跑比赛录像剪辑和数据模型。'], ['computer', 'Nimbus', '轻薄笔记本（教练组 5 台）', 6500, 0.5, 4.4, 150, 2, '随时查看对手数据。'], ['computer', 'DataKick', '球探数据库年度订阅', 12000, 1.0, 4.7, 52, 1, '覆盖全球 8 万名球员的数据。'], ['computer', 'Nexus Gear', 'TacticAI 战术分析服务器', 48000, 1.8, 4.8, 260, 4, '比赛中实时生成对手倾向报告。'],
    ['camera', 'Panorama', '战术高位摄像机（双机位）', 7200, 0.7, 4.5, 200, 3, '俯拍全场，适合战术复盘。'], ['camera', 'Panorama', '无人机航拍套装', 2600, 0.4, 4.3, 100, 2, '训练场空中视角。'], ['camera', 'TrackOne', '球员追踪系统（光学）', 29000, 1.5, 4.7, 260, 4, '每名球员的跑动热图与冲刺数据。'], ['camera', '兄弟便利店', '二手手机支架', 7, 0.02, 2.2, 10, 1, '可以把手机绑在角旗杆上拍训练。', 'funny'],
    ['pitch', 'TurfKing', '乘坐式剪草机', 14000, 0.6, 4.5, 260, 3, '保持草皮 24mm 标准高度。'], ['pitch', 'TurfKing', '草皮补光灯（移动式）', 32000, 1.2, 4.7, 260, 4, '冬季草皮依然保持翠绿。'], ['pitch', 'GreenFlow', '自动喷灌系统', 18000, 0.8, 4.6, 400, 4, '赛前喷水，加快传球速度。'], ['pitch', 'LineMark', '划线机', 1300, 0.2, 4.2, 200, 1, '笔直的边线是专业的开始。'], ['pitch', '老杰克', '祖传扫把', 18, 0.02, 4.1, 500, 1, '老杰克用它扫了 40 年的球场。', 'funny'],
    ['light', 'Lumina', 'LED 泛光灯组（4 座）', 120000, 1.2, 4.7, 520, 6, '符合电视转播标准的照明。'], ['light', 'SeatPro', '可折叠看台座椅（1000 个）', 45000, 1.0, 4.4, 400, 5, '增加 1000 个座位。'], ['light', 'SeatPro', 'VIP 包厢升级', 160000, 1.4, 4.6, 520, 8, '提升比赛日收入。'], ['light', 'Lumina', '巨型 LED 大屏', 260000, 1.2, 4.8, 520, 8, '回放进球、显示比分与广告。'],
    ['vehicle', 'RoadStar', 'Tourliner 豪华球队大巴', 420000, 1.0, 4.7, 520, 6, '近距离客场可免费乘坐，减少旅途疲劳。'], ['vehicle', 'RoadStar', '12 座商务车', 68000, 0.3, 4.3, 400, 3, '员工与青训外出比赛。'], ['vehicle', 'E-Motion', '电动场地车（2 辆）', 16000, 0.2, 4.2, 300, 2, '训练基地内运送器材与伤员。'], ['vehicle', '兄弟便利店', '兄弟牌三轮车（载客版）', 380, 0.02, 2.3, 60, 1, '最多可载 3 名球员，前提是他们愿意坐。', 'funny'],
    ['furniture', 'Lockr', '更衣室实木储物柜（30 个）', 9600, 0.5, 4.6, 520, 3, '每名球员拥有自己的名牌柜子。'], ['furniture', 'Lockr', '更衣室按摩沙发', 4200, 0.4, 4.5, 300, 2, '赛前放松。'], ['furniture', 'BenchPro', '加热替补席座椅', 7800, 0.3, 4.4, 400, 3, '冬季也能保持肌肉温度。'], ['furniture', '老杰克', '祖传长板凳', 60, 0.05, 4.0, 900, 1, '整支替补席可以坐在同一条板凳上。', 'funny'],
    ['clean', 'ShinePro', '更衣室洗衣机组（工业级）', 8800, 0.2, 4.4, 300, 3, '一次洗 40 套球衣。'], ['clean', 'ShinePro', '看台清洗机', 5600, 0.2, 4.2, 300, 2, '赛后两小时清洁全场。'], ['clean', '兄弟便利店', '万能清洁剂（可饮用？请勿饮用）', 5, 0.01, 2.5, 4, 1, '标签上的问号让人不安。', 'funny'],
    ['kitchen', 'ChefLine', '运动员营养厨房（整套）', 26000, 0.6, 4.6, 400, 4, '为球员定制低脂高蛋白餐。'], ['kitchen', 'ChefLine', '商用咖啡机', 2800, 0.25, 4.7, 300, 2, '教练组的生命线。'], ['kitchen', 'BlendFit', '蛋白奶昔吧', 4200, 0.3, 4.3, 200, 2, '训练后 30 分钟补充。'], ['kitchen', '兄弟便利店', '泡面自动售货机', 900, 0.15, 3.9, 200, 1, '全队最受欢迎的设备，营养师强烈反对。', 'funny'],
    ['fun', 'PlayZone', '更衣室游戏机套装', 1800, 0.4, 4.6, 150, 1, '客场酒店也能带上。'], ['fun', 'PlayZone', '乒乓球台', 900, 0.3, 4.5, 300, 1, '训练间隙的团队活动。'], ['fun', 'PlayZone', '复古街机（足球游戏）', 3200, 0.35, 4.4, 300, 2, '球员可以在游戏里选自己。'], ['fun', 'SoundWave', '更衣室音响系统', 2400, 0.35, 4.5, 300, 1, '赛前歌单由队长决定。'], ['fun', '兄弟便利店', '卡拉 OK 麦克风（只有一首歌）', 25, 0.05, 2.9, 30, 1, '唯一的曲目是《兄弟便利店之歌》。', 'funny'],
  ];
  const SUPPLIERS = { '兄弟便利店': '兄弟便利店 · 自营', '老杰克': '老杰克杂货铺', 'Nexus Gear': 'NEXUS 官方旗舰店' };
  let CAT_CACHE = null;
  function catalog() {
    if (CAT_CACHE) return CAT_CACHE;
    const out = {};
    for (const [cat, brand, model, price, v, rating, dur, ship, desc, flag] of RAW) {
      const id = 'sp_' + (H(brand + model) >>> 0).toString(36);
      out[id] = { id, cat, catName: CATS[cat][0], photo: CATS[cat][1], eff: CATS[cat][2], brand, model, name: `${brand} ${model}`, price, v, rating, dur, ship, desc, funny: flag === 'funny', supplier: SUPPLIERS[brand] || `${brand} 官方店`, reviews: 12 + (H(model) % 1800), stock: flag === 'funny' ? 999 : 3 + (H(id) % 40) };
    }
    return (CAT_CACHE = out);
  }
  const EFF = { train: '训练收益', med: '伤病恢复', fit: '赛后体能恢复', analysis: '比赛分析（对手倾向 / 拦截）', pitch: '主场草皮质量', stadium: '比赛日收入 / 容量', transport: '客场交通', morale: '球员士气', office: '员工效率' };
  function st(w) { const S = w.supply = w.supply || {}; S.owned = S.owned || []; S.orders = S.orders || []; S.cart = S.cart || []; S.favs = S.favs || []; S.seq = S.seq || 0; S.myReviews = S.myReviews || {}; return S; }
  function reviews(w, P) {
    const r = (() => { let x = H('sr' + P.id) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; })();
    const out = [];
    const F = { '全自动发球器 青春版': [['器材管理员小王', 1, '所谓全自动，就是需要一个人站在后面不断往里面放球。'], ['BrotherShopOfficial', 5, '本店认为非常自动。', true]], '迷你球门（适合仓鼠）': [['门将老王', 1, '我一个人就挡住了整个球门。']], '手摇式祖传发球器': [['助理教练Kai', 4, '摇了一个小时，我的手臂比球员练得还好。']], '泡面自动售货机': [['营养师Anna', 1, '我辞职了。'], ['替补前锋', 5, '这是我加盟这家俱乐部的唯一理由。']] }[P.model] || [];
    for (const [u, s, t, off] of F) out.push({ user: u, stars: s, text: t, official: !!off });
    const pos = ['做工扎实，球员很喜欢。', '物流很快，第二天就用上了。', '性价比很高。', '比宣传的还好用。'], neg = ['用了两周就坏了。', '说明书只有外文。', '和图片差别有点大。'];
    while (out.length < 5) { const s = clamp(Math.round(P.rating + (r() - 0.5) * 2), 1, 5); out.push({ user: ['器材管理员', '体能教练Mike', '青训教练', '采购部Lisa', '队医老张', '装备主管'][Math.floor(r() * 6)], stars: s, text: (s >= 4 ? pos : neg)[Math.floor(r() * (s >= 4 ? 4 : 3))] }); }
    return ((st(w).myReviews[P.id]) || []).concat(out);
  }
  function add(w, id, qty = 1) { const S = st(w); const l = S.cart.find(x => x.id === id); if (l) l.qty += qty; else S.cart.push({ id, qty }); return { ok: true }; }
  function cartTotal(w) { const C = catalog(); return st(w).cart.reduce((a, l) => a + (C[l.id] ? C[l.id].price * l.qty : 0), 0); }
  function checkout(w) {
    const S = st(w), C = catalog(), c = w.clubs[w.userClub]; if (!S.cart.length) return { ok: false, why: '购物车是空的' };
    const total = cartTotal(w); if (c.money < total) return { ok: false, why: '俱乐部资金不足' };
    c.money -= total; NX.Club.book(c, 'expense', 'equipment', total, `NEXUS SUPPLY 订单（${S.cart.length} 种商品）`);
    const id = 'SP' + (++S.seq) + '-' + w.year; const ship = Math.max(...S.cart.map(l => C[l.id].ship));
    const o = { id, items: S.cart.map(l => ({ ...l })), total, y: w.year, wk: w.week, left: ship, status: 'paid', track: [{ wk: w.week, msg: '订单已支付，供应商正在备货' }] };
    S.orders.unshift(o); S.cart = []; if (S.orders.length > 60) S.orders.length = 60;
    if (ship <= 0) deliver(w, o);
    return { ok: true, order: o };
  }
  function deliver(w, o) { const S = st(w), C = catalog(); for (const l of o.items) for (let i = 0; i < l.qty; i++) S.owned.push({ iid: 'si' + (++S.seq), id: l.id, dur: 100, since: w.year * 60 + w.week }); o.status = 'delivered'; o.track.push({ wk: w.week, msg: '已送达训练基地，器材管理员已签收' }); if (NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'supply', title: `订单 ${o.id} 已送达`, body: o.items.map(l => C[l.id] ? C[l.id].model : '').join('、').slice(0, 80) }); }
  // 效果：同类效果递减叠加（防止无限堆叠），坏掉（耐久 0）的设备不再生效
  function effect(w, kind) { const S = w.supply; if (!S) return 0; const C = catalog(); const vals = S.owned.filter(o => o.dur > 0 && C[o.id] && C[o.id].eff === kind).map(o => C[o.id].v * (o.dur < 30 ? 0.5 : 1)).sort((a, b) => b - a); let s = 0; vals.forEach((v, i) => { s += v * Math.pow(0.6, i); }); return Math.min(s, { train: 6, med: 4, fit: 4, analysis: 4, pitch: 3, stadium: 4, transport: 1, morale: 3, office: 2 }[kind] || 3); }
  function weekly(w) {
    const S = w.supply; if (!S) return; const C = catalog(); const c = w.clubs[w.userClub];
    for (const o of S.orders) if (o.status !== 'delivered') { o.left--; if (o.left === 1) { o.status = 'shipping'; o.track.push({ wk: w.week, msg: '已发货，正在运输中' }); } if (o.left <= 0) deliver(w, o); }
    for (const it of S.owned) { const P = C[it.id]; if (!P || it.dur <= 0) continue; it.dur = Math.max(0, it.dur - 100 / P.dur); if (it.dur === 0 && NX.OS && NX.OS.notify) NX.OS.notify(w, { app: 'supply', title: `${P.model} 已损坏`, body: '可以在“我的设备”里维修或重新购买。' }); }
    if (!c) return;
    const med = effect(w, 'med'), fit = effect(w, 'fit'), mor = effect(w, 'morale');
    const r = (() => { let x = H('sw' + w.year + w.week) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; })();
    for (const id of c.squad) { const p = w.players[id]; if (!p) continue; if (p.injury > 1 && r() < med * 0.12) p.injury -= 1; if (fit) p.fitness = clamp((p.fitness || 100) + fit * 0.8, 0, 100); if (mor) p.morale = clamp((p.morale || 70) + mor * 0.15, 0, 100); }
    const stad = effect(w, 'stadium'); if (stad > 0 && w.week % 2 === 0) { const inc = Math.round(stad * 6000 * (c.reputation / 60)); c.money += inc; NX.Club.book(c, 'income', 'matchday', inc, '采购设施带来的比赛日收入（大屏 / 包厢 / 看台）'); }
  }
  function repair(w, iid) { const S = st(w), C = catalog(), c = w.clubs[w.userClub]; const it = S.owned.find(x => x.iid === iid); if (!it) return { ok: false }; const P = C[it.id]; const cost = Math.round(P.price * 0.25); if (c.money < cost) return { ok: false, why: '资金不足' }; c.money -= cost; NX.Club.book(c, 'expense', 'equipment', cost, `维修 ${P.model}`); it.dur = Math.min(100, it.dur + 60); return { ok: true, cost }; }
  function sell(w, iid) { const S = st(w), C = catalog(), c = w.clubs[w.userClub]; const i = S.owned.findIndex(x => x.iid === iid); if (i < 0) return { ok: false }; const it = S.owned[i], P = C[it.id]; const v = Math.round(P.price * 0.4 * it.dur / 100); S.owned.splice(i, 1); c.money += v; NX.Club.book(c, 'income', 'sales', v, `二手出售 ${P.model}`); return { ok: true, v }; }
  NX.Supply = { CATS, catalog, EFF, st, reviews, add, cartTotal, checkout, weekly, effect, repair, sell };
})(globalThis.NX = globalThis.NX || {});
