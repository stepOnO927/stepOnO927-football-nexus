// FOOTLOOP 商品库：真实品牌的真实系列与型号（名称、年代为公开资料整理），以及大量原创品牌与奇葩商品。
// 重要：所有价格、装备评分、属性加成、用户评价都是虚构的游戏数据，不代表真实商品的实际效果或官方评价。
// 商品图片：真实品牌商品目前没有可合法使用且已核实型号对应关系的照片，统一使用程序化渲染的“示意图”（不含任何品牌标志），
// 真实型号：有自由许可实物照片（Wikimedia Commons，逐张核对型号）的显示照片并署名，其余使用示意图并标注。
(function (NX) {
  'use strict';
  // 六维：速度 射门 传球 盘带 防守 身体（以 Elite 级别为基准，允许负数）
  const ARCH = {
    speed: { n: '速度型', s: [5, 2, 1, 4, 0, 1], comfort: 70, weight: 175, grip: 78, dur: 62 },
    speedLight: { n: '极致轻量', s: [6, 2, 0, 3, -1, -1], comfort: 64, weight: 155, grip: 74, dur: 52 },
    striker: { n: '射手型', s: [1, 5, 3, 2, 1, 1], comfort: 76, weight: 215, grip: 80, dur: 74 },
    touch: { n: '皮质触感型', s: [-1, 2, 4, 3, 2, 0], comfort: 90, weight: 230, grip: 72, dur: 70 },
    control: { n: '控制型', s: [1, 4, 3, 3, 0, 1], comfort: 78, weight: 205, grip: 80, dur: 70 },
    creator: { n: '创造型', s: [2, 2, 3, 5, 0, 0], comfort: 82, weight: 195, grip: 76, dur: 66 },
    agile: { n: '敏捷型', s: [3, 2, 2, 4, 0, 1], comfort: 80, weight: 185, grip: 77, dur: 64 },
    defender: { n: '防守型', s: [0, 1, 2, 1, 4, 3], comfort: 80, weight: 240, grip: 84, dur: 82 },
    classic: { n: '经典复古', s: [0, 2, 3, 2, 1, 1], comfort: 86, weight: 260, grip: 70, dur: 80 },
    allround: { n: '全能型', s: [2, 2, 2, 2, 2, 2], comfort: 78, weight: 210, grip: 78, dur: 72 },
  };
  // 真实型号：品牌|系列|型号|年份|定位|代表鞋底（多个用/）
  const REAL = `
Nike|Mercurial Superfly|Mercurial Superfly 11 Elite|2025|speed|FG/AG/SG
Nike|Mercurial Superfly|Mercurial Superfly 10 Elite|2024|speed|FG/AG/SG
Nike|Mercurial Superfly|Mercurial Superfly 9 Elite|2022|speed|FG/AG/SG
Nike|Mercurial Superfly|Mercurial Superfly (初代)|2009|speedLight|FG/SG
Nike|Mercurial Vapor|Mercurial Vapor 17 Elite|2025|speedLight|FG/AG
Nike|Mercurial Vapor|Mercurial Vapor 16 Elite|2024|speedLight|FG/AG/SG
Nike|Mercurial Vapor|Mercurial Vapor 15 Elite|2022|speedLight|FG/AG
Nike|Mercurial Vapor|Mercurial Vapor (初代)|2002|speedLight|FG
Nike|Mercurial|Air Mercurial (R9)|1998|speed|FG
Nike|Phantom|Phantom GX 2 Elite|2024|control|FG/AG/SG
Nike|Phantom|Phantom GX Elite|2023|control|FG/AG
Nike|Phantom|Phantom GT Elite|2020|control|FG/AG
Nike|Phantom|Phantom Luna Elite|2023|creator|FG/AG
Nike|Tiempo|Tiempo Legend 10 Elite|2023|touch|FG/AG/SG
Nike|Tiempo|Tiempo Legend 9 Elite|2022|touch|FG/AG
Nike|Tiempo|Tiempo Legend 8 Elite|2020|touch|FG/AG
Nike|Total 90|Total 90 Laser|2004|striker|FG
Adidas|Predator|Predator Elite Fold-Over Tongue|2025|striker|FG/AG/SG
Adidas|Predator|Predator 24 Elite|2024|striker|FG/AG/SG
Adidas|Predator|Predator Accuracy+|2023|striker|FG/AG
Adidas|Predator|Predator 20 Mutator|2020|striker|FG/AG
Adidas|Predator|Predator 18+|2018|striker|FG
Adidas|Predator|Predator X|2010|striker|FG/SG
Adidas|Predator|Predator Absolute|2006|striker|FG/SG
Adidas|Predator|Predator Mania|2002|striker|FG/SG
Adidas|Predator|Predator Accelerator|1998|striker|FG/SG
Adidas|F50|F50 Elite|2024|speed|FG/AG/SG
Adidas|F50|F50 adiZero|2010|speedLight|FG/SG
Adidas|F50|F50 TUNiT|2006|speed|FG/SG
Adidas|Copa|Copa Pure 2 Elite|2024|touch|FG/AG
Adidas|Copa|Copa Mundial|1979|classic|FG/SG
Adidas|X|X Crazyfast Elite|2023|speedLight|FG/AG
Adidas|X|X Speedportal+|2022|speed|FG/AG
Adidas|X|X 15.1|2015|agile|FG
PUMA|Future|Future 8 Ultimate|2025|creator|FG/AG/MG
PUMA|Future|Future 7 Ultimate|2024|creator|FG/AG
PUMA|Future|Future Z 1.1|2020|creator|FG/AG
PUMA|Ultra|Ultra 5 Ultimate|2024|speedLight|FG/AG/MG
PUMA|Ultra|Ultra 5 Carbon|2025|speedLight|FG
PUMA|Ultra|Ultra 1.1|2020|speedLight|FG/AG
PUMA|King|King Ultimate|2025|touch|FG/AG/MG
PUMA|King|King Top|1968|classic|FG
PUMA|evoSPEED|evoSPEED SL|2015|speedLight|FG
Mizuno|Morelia|Morelia Neo IV Beta Made in Japan|2023|touch|FG/AG/SG
Mizuno|Morelia|Morelia II|2015|classic|FG
Mizuno|Morelia|Morelia (初代)|1985|classic|FG
Mizuno|Alpha|Alpha III|2026|speed|FG/AG
Mizuno|Alpha|Alpha II|2025|speed|FG/AG
Mizuno|Alpha|Alpha Made in Japan|2022|speed|FG
New Balance|Furon|Furon v8 Elite|2025|speed|FG/SG
New Balance|Furon|Furon v7+ Pro|2024|speed|FG/SG
New Balance|Furon|Furon v1|2015|speed|FG
New Balance|Tekela|Tekela v5|2026|agile|FG/SG
New Balance|Tekela|Tekela v4+|2024|agile|FG/SG
New Balance|442|442 v2 Pro|2023|touch|FG/AG
Umbro|Speciali|Speciali Pro|2020|classic|FG/SG
Umbro|Velocita|Velocita Elixir Pro|2023|speed|FG/AG
ASICS|DS Light|DS Light X-Fly 5|2022|touch|FG/AG
Diadora|Brasil|Brasil Elite Tech|2021|classic|FG/SG
Lotto|Stadio|Stadio 100|2008|classic|FG/SG
Under Armour|Magnetico|Magnetico Elite 3|2022|agile|FG/AG
Kipsta|Viralto|Viralto IV|2023|allround|FG/AG/MG/TF
Joma|Aguila|Aguila Gol|2021|defender|FG/AG/TF
Nike|Mercurial Superfly|Superfly III|2011|speedLight|FG
Nike|Tiempo|Tiempo Legend IV Elite|2012|touch|FG
Nike|Tiempo|Tiempo Legend V|2014|touch|FG
Adidas|Predator|Predator (初代 1994)|1994|striker|SG
Adidas|Predator|Predator Touch|1996|striker|FG
Adidas|Predator|Predator Pulse|2004|striker|FG
Adidas|Predator|Predator PowerSwerve|2008|striker|FG
Adidas|Predator|adiPower Predator|2011|striker|FG
Adidas|Predator|Predator LZ|2012|striker|FG
Adidas|Predator|Predator 18 博格巴球员版|2018|striker|FG|single
Adidas|F50|F50.9 TUNiT|2009|speed|FG
PUMA|evoSPEED|evoSPEED（2014 款）|2014|speedLight|FG
`.trim().split('\n').map(l => { const [brand, series, model, year, arch, soles, flag] = l.split('|'); return { brand, series, model, year: +year, arch, soles: soles.split('/'), single: flag === 'single' }; });
  // 原创品牌（可随世界时间成长：lv 1 便利店 → lv 5 全球集团）
  const BRANDS = [
    { id: 'bro', name: '兄弟便利店', lv: 1, style: '本店老板亲自参与设计', colors: ['#ffcc00', '#222'] },
    { id: 'jack', name: '老杰克', lv: 2, style: '家族手工作坊', colors: ['#6b3e1d', '#e8d8b0'] },
    { id: 'nexus', name: 'NEXUS', lv: 5, style: '未来科技', colors: ['#00e5ff', '#0b0f1a'] },
    { id: 'aurora', name: 'AURORA 极光', lv: 3, style: '北欧轻量设计', colors: ['#7cf8c4', '#1d2b53'] },
    { id: 'anvil', name: 'ANVIL 铁砧', lv: 3, style: '耐用至上', colors: ['#888', '#c62828'] },
    { id: 'swift', name: 'SWIFT 雨燕', lv: 2, style: '雨战专家', colors: ['#2979ff', '#e3f2fd'] },
    { id: 'panda', name: '熊猫足球', lv: 2, style: '性价比之王', colors: ['#111', '#fafafa'] },
    { id: 'volc', name: 'VOLCANO 火山', lv: 3, style: '爆发力', colors: ['#ff5722', '#212121'] },
    { id: 'sakura', name: 'SAKURA KICK', lv: 3, style: '日式匠心', colors: ['#f8bbd0', '#ad1457'] },
    { id: 'dune', name: 'DUNE 沙丘', lv: 1, style: '沙地与硬地', colors: ['#d7b77a', '#5d4037'] },
    { id: 'qlab', name: 'Q-LAB 量子实验室', lv: 4, style: '实验性科技', colors: ['#b388ff', '#1a0033'] },
    { id: 'goldenboot', name: '金靴工坊', lv: 4, style: '射手定制', colors: ['#ffd700', '#3e2723'] },
  ];
  // 原创商品：品牌|名称|定位|评分（显式）|价格|六维(可空=按定位)|特殊效果|简介
  const ORIG = `
bro|超级钉鞋|odd|12|4.99|-2,-1,-2,-3,1,-2||本店老板亲自参与设计，采用不知名材料制作。
bro|雨战之王|odd|35|12|-1,0,0,1,0,0|rainGrip|雨天防滑性能优秀。其他天气……也能穿。
bro|拖鞋改装版|odd|8|2.5|-4,-2,-1,-2,-1,-3||夏天限定。鞋钉是用胶水粘的。
bro|左右不同码特惠装|odd|15|6|-1,0,1,0,0,-1||左脚 42 码，右脚 44 码。店主说“踢球不用太对称”。
jack|老杰克祖传战靴|odd|38|19.95|-2,2,1,0,2,3|heavyDuty|重量较大，舒适度较低，耐久度意外不错。
jack|杰克手缝皮靴|touch|66|149|||手工缝制的袋鼠皮，越穿越合脚。
nexus|NEXUS X-99 量子战靴|nexus|99|12999|4,3,3,6,1,2|trickSave|有限降低部分盘带技能的体力消耗。
nexus|NEXUS Pulse 7|speed|88|420|||脉冲缓震中底，适合反复冲刺。
nexus|NEXUS Phantom Grid|control|86|390|||网格触球区，提升射门旋转。
aurora|Aurora Glide|speedLight|80|210|||仅重 150 克。
aurora|Aurora Fjord SG|speed|76|190||rainGrip|为湿滑草地设计的可换钉。
anvil|Anvil Bastion|defender|78|170||heavyDuty|“铁砧穿不坏”——官方口号。
anvil|Anvil Wall|defender|70|99|||中后卫的老朋友。
swift|Swift Monsoon|agile|74|140||rainGrip|雨燕在暴雨里飞得最快。
panda|熊猫 Bamboo 1|allround|62|39|||39 欧元的全能鞋，学生党最爱。
panda|熊猫 Bamboo Pro|allround|70|69|||把省下的钱拿去买冰淇淋。
volc|Volcano Eruption|striker|82|260||longShot|远射时鞋面“像岩浆一样炽热”。
volc|Volcano Magma Speed|speed|79|230|||
sakura|Sakura Hanami|touch|81|280|||春季限定配色，触球如花瓣。
sakura|Sakura Ronin|creator|83|300|||
dune|Dune Strider TF|allround|48|29|1,0,1,1,0,0||碎钉，适合训练场和沙地。
dune|Dune Indoor Ace IC|agile|50|35|||室内五人制专用。
qlab|Q-Lab Prototype 0|speedLight|84|560||sprintSave|实验品，偶尔会发出奇怪的声音。
qlab|Q-Lab Mirror|creator|85|610|||镜面鞋面，据说能让防守球员看到自己。
goldenboot|金靴工坊 Striker One|striker|87|480||longShot|为门前终结者定制。
goldenboot|金靴工坊 Keeper Grip|defender|75|190|||门将也需要好鞋：出击时更稳。
aurora|Aurora Touchline|speedLight|84|195|6,0,1,4,-1,-1|sprintSave|为边路反复冲刺。
swift|Swift Crosswind AG|speed|79|145|4,0,4,2,1,0||适合人造草上的边路传中。
dune|Dune Quickstep TF|agile|61|52|3,0,1,3,0,0||碎钉场地的轻量选择。
goldenboot|金靴工坊 禁区猎手|striker|89|310|1,6,0,2,-1,2||适合抢点和近门终结。
volc|Volcano Long Range SG|striker|84|245|0,4,2,0,0,2|longShot|适合软草上的远射手。
panda|熊猫 Finisher|striker|65|59|0,3,1,1,0,1||低预算前锋首选。
sakura|Sakura Tempo|touch|86|235|0,1,6,3,1,0||适合控制节奏和组织出球。
qlab|Q-Lab Switchboard|control|88|290|0,1,6,2,2,-1||适合转移与后场调度。
panda|熊猫 Passmaster|control|69|70|0,0,4,1,1,0||给预算有限的组织核心。
nexus|NEXUS Close Control|creator|89|340|2,1,2,6,-1,0|trickSave|给需要在密集区域盘带的十号位。
sakura|Sakura First Touch IC|touch|72|112|0,1,3,4,0,0||室内脚下控制。
swift|Swift Drizzle SG|agile|77|130|2,0,2,4,0,0|rainGrip|湿地盘带时保住触球节奏。
anvil|Anvil Intercept|defender|86|220|1,-1,1,0,6,2|heavyDuty|适合正面抢断和拦截。
anvil|Anvil Anchor SG|defender|82|175|-1,0,1,0,4,5|rainGrip|湿地站稳并完成身体对抗。
jack|老杰克 铁头后卫|defender|67|82|0,0,0,0,3,4|heavyDuty|给经常争顶的中后卫。
aurora|Aurora Sweeper|speed|87|218|6,0,3,0,0,0|rainGrip|门将出击与回追。
anvil|Anvil Keeper Distribution|control|83|188|2,0,6,0,0,0|heavyDuty|门将开球和后场出球。
panda|熊猫 Keeper Sprint|allround|66|64|4,0,2,0,0,0||低价门将出击款。
bro|兄弟便利店 夜场碎钉 TF|agile|57|24|2,0,1,2,0,0||踢完球还能穿去买关东煮。
panda|熊猫 锁边 AG|defender|70|79|2,0,1,0,4,1||适合人造草边后卫。
dune|Dune Hard Court IC|touch|67|66|1,0,3,3,0,0||室内传控和快速转身。
swift|Swift Mud Runner SG|speed|74|119|4,0,1,2,1,0|rainGrip|给雨夜里还得回追的边路球员。
jack|老杰克 传球皮鞋|touch|77|155|0,0,5,3,1,0||为中场短传和停球设计。
volc|Volcano Box Crash|striker|80|169|0,4,0,1,0,4||适合在禁区内顶住后卫抢点。
anvil|Anvil Long Service|control|79|175|1,0,5,0,2,0|heavyDuty|后场长传和门将开球。
sakura|Sakura Pivot|creator|83|235|1,1,3,5,0,0||擅长在人堆里半转身接球。
aurora|Aurora Polar Shift AG|speedLight|86|248|6,0,2,4,-1,0|sprintSave|为人造草上的边路加速与回撤设计。
swift|Swift Switchback TF|agile|73|89|3,0,2,4,0,0||碎钉场地的变向和快速短传。
anvil|Anvil Half-Space Lock|defender|85|218|1,0,2,0,6,2|heavyDuty|帮助边中卫封堵肋部空间和身体对抗。
sakura|Sakura Regista SG|control|88|275|0,1,7,2,1,0|rainGrip|偏向湿地后腰的远距离转移。
volc|Volcano One Touch|striker|84|196|2,5,1,2,-1,2||强调禁区内不停球终结。
goldenboot|金靴工坊 后点飞翼|striker|87|289|3,5,0,1,-1,3||面向边锋后点包抄与争顶。
panda|熊猫 Campus IC|touch|58|39|0,1,3,2,0,0||为学生室内训练提供低成本球鞋。
dune|Dune Quiet Court IC|creator|70|78|1,0,3,4,0,0||室内狭小区域转身和接球。
jack|老杰克 泥地守门 SG|defender|71|96|0,0,1,0,3,4|rainGrip|稳定软草站位与门前横移。
qlab|Q-Lab Tempo Relay|creator|89|330|2,1,4,5,0,-1|trickSave|短距离摆脱压迫后快速出球。
nexus|NEXUS Overlap Engine|speed|91|490|7,0,3,1,1,-1|sprintSave|服务高频套边与反复往返的边后卫。
bro|兄弟便利店 下班联赛 TF|allround|54|26|2,1,1,1,1,1||工作日下班后碎钉球场的平价选择。
anvil|Anvil Last Line AG|defender|88|265|2,-1,1,0,7,3|heavyDuty|给高位防线留下最后一道拦截。
sakura|Sakura Passing Lane|control|82|185|1,0,6,2,1,0||适合中场一脚出球与控制球权。
`.trim().split('\n').map(l => { const [brand, name, arch, rating, price, stats, special, desc] = l.split('|'); return { brand, name, arch, rating: +rating, price: +price, stats: stats ? stats.split(',').map(Number) : null, special: special || null, desc: desc || '' }; });
  // 精品发售：每个存档有独立库存。属性仍用常规装备计算。
  const VAULT = `
aurora|北极星 01|speed|92|15000|24|7,0,0,4,-1,0|sprintSave|FG/AG|白金纤维鞋面，留给靠第一步甩开边后卫的球员。
swift|季风王冠 SG|agile|91|24000|18|4,0,3,4,1,0|rainGrip|SG|为暴雨中的接球转身和冲刺设计。
sakura|千樱 Timekeeper|touch|93|39000|12|0,0,7,4,1,0||FG/MG|提供给中场组织者的手缝限量版。
anvil|要塞钛合金|defender|92|68000|10|0,-1,0,0,7,4|heavyDuty|FG/SG|给抢断和身体对抗优先的中卫。
goldenboot|金靴工坊 禁区国王|striker|94|95000|8|1,7,0,0,-1,3||FG|射门和卡位专用的窄版鞋楦。
qlab|Q-Lab 零重力 AG|creator|94|150000|7|3,0,1,7,-1,0|trickSave|AG|人造草上的狭小空间盘带款。
aurora|北境门卫|speed|93|225000|6|7,0,3,0,0,0|rainGrip|FG/SG|偏向出击和清道夫打法。
anvil|Anvil 四十米开球|control|93|360000|5|2,0,7,0,1,0|heavyDuty|FG/MG|强化门将开球和中卫向前出球。
volc|火山口 远射实验版|striker|95|650000|4|0,6,2,0,0,1|longShot|FG|禁区外射门专用，鞋面刻有试射数据。
nexus|NEXUS 黑曜石 1/3|speedLight|95|1250000|3|7,1,0,4,-1,-1|sprintSave|FG|三双发售，轻量缓震适合反击短跑。
qlab|Q-Lab 时差 1/2|creator|96|2800000|2|2,1,3,7,0,0|trickSave|FG/AG|两双测试样品，面向高频变向的十号位。
nexus|NEXUS 轨道原型 001|control|96|7500000|1|2,0,7,3,0,0||FG|市售唯一一双，设计重心放在传球和停球。
jack|老杰克 初代纸样原鞋|classic|0|520000|3|0,0,0,0,0,0||FG|手稿和未完成鞋体一起装入展柜，建议保存原样。
goldenboot|金靴工坊 纯金冠军鞋|classic|0|4800000|2|0,0,0,0,0,0||FG|整双铸造，连鞋带环也是金属。
bro|兄弟便利店 老板亲签失误款|classic|0|8888888|1|0,0,0,0,0,0||FG|老板把左脚签成了右脚，随后宣布这是全球孤品。
nexus|NEXUS 创世陨石 001|classic|0|99999999|1|0,0,0,0,0,0||FG|装在带编号的防震展箱里，藏品证书也只有一份。
`.trim().split('\n').map(line => {
    const [brand, name, arch, rating, price, limited, stats, special, soles, desc] = line.split('|');
    return { brand, name, arch, rating: Number(rating), price: Number(price), limited: Number(limited),
      stats: stats.split(',').map(Number), special: special || null, soles: soles.split('/'), desc, vault: true, displayOnly: Number(rating) === 0 };
  });
  const SPECIAL = {
    rainGrip: { n: '雨战防滑', d: '雨雪天气下几乎不受湿滑影响（传球/盘带/带球的天气惩罚减少 80%）' },
    heavyDuty: { n: '超耐磨', d: '耐久度消耗减半' },
    trickSave: { n: '量子缓震', d: '花式动作与盘带类主动技能的体力消耗降低 30%' },
    longShot: { n: '炽热鞋面', d: '远射 +3（与射门加成叠加）' },
    sprintSave: { n: '节能冲刺', d: '加速带球的体力消耗降低 30%' },
  };
  const SOLES = { FG: '天然硬草场', AG: '人工草场', SG: '湿软天然草场', TF: '碎钉训练场', IC: '室内平底', MG: '多场地' };
  // 鞋底与场地匹配系数（场地 FG/AG/SG(雨天天然草)/TF/IC）
  const SOLE_FIT = { FG: { FG: 1, AG: 0.8, SG: 0.85 }, AG: { FG: 0.9, AG: 1, SG: 0.7 }, SG: { FG: 0.8, AG: 0.6, SG: 1 }, MG: { FG: 0.92, AG: 0.95, SG: 0.8 }, TF: { FG: 0.5, AG: 0.75, SG: 0.35 }, IC: { FG: 0.3, AG: 0.4, SG: 0.2 } };
  const TIERS = [['Elite', 1, 1], ['Pro', 0.7, 0.55], ['Academy', 0.45, 0.28], ['Club', 0.25, 0.17]];
  const COLORS = [['黑/荧光绿', '#111', '#b6ff00'], ['白/金', '#f5f5f5', '#d4af37'], ['红/黑', '#d50000', '#111'], ['蓝/白', '#1565c0', '#fff'], ['粉/紫', '#ff4fa3', '#6a1b9a'], ['橙/黑', '#ff6d00', '#111'], ['银/青', '#c0c7d0', '#00bcd4'], ['全黑', '#0d0d0d', '#333'], ['全白', '#fafafa', '#ddd'], ['青柠/蓝', '#c6ff00', '#2962ff'], ['金/黑', '#c9a227', '#111'], ['冰蓝/白', '#a8e6ff', '#fff']];
  const hs = s => NX.hashStr(s);
  function rating(stats, tier) { const pos = stats.reduce((a, b) => a + Math.max(0, b), 0), neg = stats.reduce((a, b) => a + Math.min(0, b), 0); return Math.max(5, Math.min(97, Math.round(40 + pos * 2.8 + neg * 2 + (tier === 'Elite' ? 6 : 0)))); }
  // 游戏虚构型号。照片借用注明型号的 Nike 实鞋，只作外观参考。
  const FLY3PRO = [
    { slug: 'shortcut', name: 'Shortcut（捷径）', arch: 'speedLight', price: 2499, stats: [8, 1, 1, 2, 0, 0], special: 'sprintSave', photo: 'Superfly III', actual: 'Nike Superfly III', color: 0, desc: '边路第一步爆发与连续冲刺，其他维度保持基础水准。' },
    { slug: 'fortress', name: 'Fortress（堡垒）', arch: 'defender', price: 2199, stats: [0, 0, 1, 1, 8, 3], special: 'heavyDuty', photo: 'Tiempo Legend IV Elite', actual: 'Nike Tiempo Legend IV Elite', color: 1, desc: '为站立抢断和身体对抗做的耐磨重型款。' },
    { slug: 'western-front', name: 'Western Front（西线）', arch: 'striker', price: 2299, stats: [1, 8, 1, 1, 0, 1], special: 'longShot', photo: 'Phantom GX Elite', actual: 'Nike Phantom GX Elite', color: 2, desc: '主打终结，附带远射加成，适合禁区前沿起脚。' },
    { slug: 'balance', name: 'Balance（平衡）', arch: 'allround', price: 1799, stats: [3, 3, 3, 3, 3, 3], special: null, photo: 'Mercurial Superfly (初代)', actual: 'Nike Mercurial Vapor Superfly I', color: 5, desc: '六维均衡，给需要跑动、出球和回防的球员。' },
    {"slug":"switchboard","name":"Switchboard（调度台）","arch":"control","price":2099,"stats":[1,0,8,2,1,1],"special":null,"photo":"Phantom GX Elite","actual":"Nike Phantom GX Elite","color":0,"desc":"给出球中场的大幅传球加成。"},
    {"slug":"velvet","name":"Velvet（丝绒）","arch":"creator","price":2399,"stats":[2,1,2,8,0,0],"special":"trickSave","photo":"Superfly III","actual":"Nike Superfly III","color":4,"desc":"主打小空间盘带与低体力消耗的花式动作。"},
    {"slug":"anchor","name":"Anchor（船锚）","arch":"defender","price":2299,"stats":[0,0,1,0,3,8],"special":"heavyDuty","photo":"Tiempo Legend IV Elite","actual":"Nike Tiempo Legend IV Elite","color":1,"desc":"加强身体与争顶，适合中卫对抗。"},
    {"slug":"sweeper","name":"Sweeper（清道夫）","arch":"speed","price":2199,"stats":[6,0,5,0,0,0],"special":null,"photo":"Mercurial Superfly (初代)","actual":"Nike Mercurial Vapor Superfly I","color":5,"desc":"强化门将出击与开球，给高位防线做保险。"},
    {"slug":"rainline","name":"Rainline（雨线）","arch":"agile","price":1999,"stats":[4,1,4,3,1,0],"special":"rainGrip","photo":"Tiempo Legend IV Elite","actual":"Nike Tiempo Legend IV Elite","color":8,"desc":"湿地控球和边路接应，提供 SG 鞋底。","soles":["SG","FG","AG"]},
    {"slug":"relay","name":"Relay（接力）","arch":"agile","price":1899,"stats":[5,1,4,4,0,1],"special":"sprintSave","photo":"Superfly III","actual":"Nike Superfly III","color":9,"desc":"比纯速度款多一些传球和盘带，适合套边。"},
    {"slug":"interceptor","name":"Interceptor（截击）","arch":"defender","price":2499,"stats":[3,0,2,0,7,2],"special":"heavyDuty","photo":"Tiempo Legend IV Elite","actual":"Nike Tiempo Legend IV Elite","color":7,"desc":"补回追速度和防守，适合前顶拦截。"},
    {"slug":"box-to-box","name":"Box-to-Box（全场）","arch":"allround","price":2099,"stats":[3,2,4,2,3,4],"special":null,"photo":"Phantom GX Elite","actual":"Nike Phantom GX Elite","color":10,"desc":"中场兼顾出球、协防和身体对抗。"},
  ];
  function build() {
    const out = {};
    for (const r of REAL) {
      const A = ARCH[r.arch]; const retro = r.year < 2016; const single = retro || r.single;
      const tiers = single ? [[retro ? '复刻版' : '球员版', 0.85, 0.75]] : TIERS;
      for (const [tier, k, pk] of tiers) {
        const id = 'r_' + (r.model + '_' + tier).toLowerCase().replace(/[^a-z0-9]+/g, '_');
        const jitter = (hs(id) % 3) - 1;
        const s = A.s.map((v, i) => Math.round(v * k + (i === (hs(id) % 6) && tier === 'Elite' ? jitter : 0)));
        const elitePrice = 230 + (hs(r.model) % 7) * 10 + Math.max(0, r.year - 2020) * 6;
        const name = tier === '复刻版' ? `${r.model} 复刻版` : tier === '球员版' ? r.model : (r.model.includes('Elite') || r.model.includes('Ultimate') || r.model.includes('+') || r.model.includes('Made in Japan') ? (tier === 'Elite' ? r.model : r.model.replace(/ Elite| Ultimate|\+| Made in Japan| Pro$/, '') + ' ' + tier) : `${r.model} ${tier}`);
        out[id] = { id, real: true, fam: r.model, brand: r.brand, series: r.series, model: name, year: tier === '复刻版' ? r.year : r.year, released: r.year, retro, arch: r.arch, tier, stats: s, rating: rating(s, tier), price: Math.round(elitePrice * pk), comfort: Math.round(A.comfort * (0.85 + 0.15 * k)), weight: Math.round(A.weight * (1.12 - 0.12 * k)), grip: Math.round(A.grip * (0.9 + 0.1 * k)), dur: Math.round(A.dur * (0.9 + 0.2 * (1 - k)) + 10), soles: tier === 'Club' ? Array.from(new Set(r.soles.concat(['MG', 'TF']))) : r.soles, colors: [0, 1, 2].map(i => COLORS[(hs(id) + i * 5) % COLORS.length]), rarity: retro ? 'retro' : tier === 'Elite' ? 'epic' : tier === 'Pro' ? 'rare' : 'common', special: null, desc: `${r.brand} ${r.series} 系列（${r.year}）${A.n}。` };
      }
    }
    for (const P of Object.values(out)) { const ph = photoFor(P); if (ph) P.photo = ph; }
    for (const o of ORIG.concat(VAULT)) {
      const A = ARCH[o.arch] || ARCH.allround; const id = 'o_' + o.brand + '_' + hs(o.name).toString(36);
      const s = o.stats || A.s.map(v => Math.round(v * (o.rating / 90)));
      const odd = o.arch === 'odd';
      out[id] = { id, real: false, brand: o.brand, series: BRANDS.find(b => b.id === o.brand).name, model: o.name, year: 2026, arch: odd ? 'allround' : o.arch, tier: odd ? '奇葩' : o.rating >= 85 ? 'Elite' : 'Pro', stats: s, rating: o.rating, price: o.price, comfort: odd ? 25 + hs(id) % 30 : A.comfort, weight: odd ? 260 + hs(id) % 120 : A.weight, grip: o.special === 'rainGrip' ? 95 : odd ? 40 : A.grip, dur: o.special === 'heavyDuty' ? 98 : odd ? 30 + hs(id) % 30 : A.dur, soles: o.name.includes('TF') ? ['TF', 'MG'] : o.name.includes('IC') ? ['IC'] : o.name.includes('SG') ? ['SG', 'FG'] : ['FG', 'AG', 'MG'].slice(0, odd ? 1 : 3), colors: [[BRANDS.find(b => b.id === o.brand).name + '经典', ...BRANDS.find(b => b.id === o.brand).colors], COLORS[hs(id) % COLORS.length]], rarity: o.brand === 'nexus' && o.rating >= 99 ? 'legend' : odd ? 'odd' : o.rating >= 85 ? 'epic' : 'common', special: o.special, desc: o.desc, odd };
      if (o.vault) Object.assign(out[id], { vault: true, displayOnly: o.displayOnly, limited: o.limited, soles: o.soles, rarity: 'limited', tier: o.displayOnly ? '藏品' : '限定球员版' });
    }
    for (const F of FLY3PRO) {
      const a = ARCH[F.arch], id = 'f_nike_fly3pro_' + F.slug;
      const photos = PHOTOS[F.photo];
      const photo = (photos.any || photos.Elite).map(p => ({ ...p, note: '参考实鞋：' + F.actual + (p.note ? ' · ' + p.note : '') }));
      out[id] = { id, real: false, fictional: true, brand: 'Nike', series: 'Fly3Pro', model: 'Nike Fly3Pro ' + F.name, year: 2026,
        arch: F.arch, tier: 'Elite', stats: F.stats, rating: rating(F.stats, 'Elite'), price: F.price, comfort: a.comfort, weight: a.weight,
        grip: a.grip, dur: a.dur, soles: F.soles || ['FG', 'AG', 'MG'], colors: [COLORS[F.color], COLORS[7]], rarity: 'epic', special: F.special, desc: F.desc, photo };
    }
    return out;
  }
  // 固定评论（规格示例）+ 模板评论
  const FIXED_REVIEWS = {
    '超级钉鞋': [['LeoMessy', 1, '踢了半场，鞋底已经先下班了。'], ['Mrobama', 2, '穿它跑步的时候，足球比我先到终点。']],
    '老杰克祖传战靴': [['Grandpa_Jack', 5, '我爷爷穿它赢过三次镇冠军。'], ['奔跑的土豆', 3, '很重，但下雨天踢烂了对手的球门柱，鞋还好好的。']],
    '雨战之王': [['雨夜后卫', 5, '暴雨里只有我站得住。'], ['晴天娃娃', 2, '晴天穿……就是普通的 12 欧元鞋。']],
    'NEXUS X-99 量子战靴': [['未来十号', 5, '连续踩单车三次都不喘。'], ['钱包很痛', 4, '好是真好，就是要卖一个肾。']],
  };
  const NICKS = ['左脚魔术师', 'Bench_Warmer_99', '周日联赛之王', 'TikiTaka妈妈', '门将老王', '射门全靠运气', 'Ultra_Fan', '中场清道夫', '小区C罗', 'FootLoop官方客服', '绿茵铁粉', '边路快马', '穿错鞋的人', '球鞋收藏家', 'SundayLeague', 'Keeper_Kim', '雨天必上', '学生党'];
  const T_POS = ['上脚很舒服，第一场就进了两个球。', '轻得像没穿，冲刺很爽。', '触球细腻，传球手感好。', '性价比很高，推荐！', '包裹性一流。', '配色在球场上特别显眼。'];
  const T_MID = ['需要磨合几场。', '鞋码偏大半码。', '还行，没有宣传的那么神。', '在人工草上一般般。'];
  const T_NEG = ['穿了三周鞋面开胶。', '太硬了，脚后跟磨破。', '下雨天打滑。'];
  function reviewsOf(p, n = 5) {
    const fixed = FIXED_REVIEWS[p.model] || [];
    const out = fixed.map(([u, s, t]) => ({ user: u, stars: s, text: t }));
    let h = hs(p.id);
    const base = p.odd ? 2 : Math.min(5, 3 + (p.rating - 60) / 20);
    while (out.length < n) { h = (h * 1103515245 + 12345) >>> 0; const st = Math.max(1, Math.min(5, Math.round(base + ((h % 100) / 100 - 0.4) * 2))); const pool = st >= 4 ? T_POS : st === 3 ? T_MID : T_NEG; out.push({ user: NICKS[h % NICKS.length], stars: st, text: pool[(h >> 8) % pool.length] }); }
    return out;
  }
  function userScore(p) { const r = reviewsOf(p, 8); return Math.round(r.reduce((a, x) => a + x.stars, 0) / r.length * 10) / 10; }
  // 真实商品照片：全部来自 Wikimedia Commons 的自由许可照片（CC BY / CC BY-SA / 公有领域）。
  // 每一张都核对过文件标题与描述中的型号，并逐张看过图片；只挂在对应的型号（和对应档次）上。
  // 没有可用照片的型号继续使用示意图并标注。按许可证要求，界面显示作者、许可证与来源链接。
  const PH = (file, artist, lic, note) => ({ file, artist, lic, note: note || '', url: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(file.replace(/ /g, '_')) + '?width=640', page: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replace(/ /g, '_')) });
  const PHOTOS = {
    'Mercurial Superfly (初代)': { any: [PH('Nike Mercurial Vapor Superfly I Black and Orange.jpg', 'Photo from CLF', 'CC BY 2.0', '照片为玩家定制配色，原版配色为 Black/Bolt')] },
    'Superfly III': { any: [PH('Nike Superfly III.jpg', 'Erin Corey', 'CC BY-SA 3.0', 'Volt/Retro 配色')] },
    'Phantom GX Elite': { Elite: [PH('Nike Phantom GX Elite Firm Ground (Andrew Robertson).jpg', 'Pangalau', 'CC BY-SA 4.0', '罗伯逊球员版，FG')] },
    'Tiempo Legend IV Elite': { any: [PH('Nike Tiempo Legend IV Elite.jpg', 'Erin Corey', 'CC BY-SA 3.0', 'White/Gold/Volt 配色')] },
    'Tiempo Legend V': { any: [PH('Nike tiempo legend v.jpg', 'Gaffy 3', 'CC BY-SA 4.0', '上脚实拍')] },
    'Predator 24 Elite': { Elite: [PH('Predator Elite Firm Ground.jpg', 'Pangalau', 'CC BY-SA 4.0', 'Predator Elite FG（2024）门店实拍')], Pro: [PH('Predator 24 Pro Firm Ground.jpg', 'Pangalau', 'CC BY-SA 4.0', 'Predator 24 Pro FG 门店实拍')] },
    'Predator 18 博格巴球员版': { any: [PH('Adidas Predator 18 Firm Ground (Paul Pogba) 01.jpg', 'Pangalau', 'CC BY-SA 4.0', '博格巴的 Predator 18 FG（展柜）'), PH('Adidas Predator 18 Firm Ground (Paul Pogba) 02.jpg', 'Pangalau', 'CC BY-SA 4.0')] },
    'Predator X': { any: [PH('Adidas Predator X.jpg', 'Riverarvi', 'CC BY-SA 3.0')] },
    'Predator Absolute': { any: [PH('Adidas Predator Absolute Soft Ground (Kaká) 02.jpg', 'Pangalau', 'CC BY-SA 4.0', '卡卡的 Predator Absolute SG')] },
    'Predator Mania': { any: [PH('Adidas Predator Mania Firm Ground (Zinedine Zidane) 01.jpg', 'Pangalau', 'CC BY-SA 4.0', '齐达内的 Predator Mania FG'), PH('Adidas Predator Mania Firm Ground (Zinedine Zidane) 02.jpg', 'Pangalau', 'CC BY-SA 4.0')] },
    'Predator Accelerator': { any: [PH('Adidas Predator Accelerator "Electricity" Firm Ground (Zinedine Zidane) 02.jpg', 'Pangalau', 'CC BY-SA 4.0', '齐达内的 “Electricity” 配色')] },
    'Predator (初代 1994)': { any: [PH('Adidas Predator OG 1994 Soft Ground (John Collins) 01.jpg', 'Pangalau', 'CC BY-SA 4.0', '约翰·柯林斯的 1994 初代 SG'), PH('Adidas Predator OG 1994 Soft Ground (John Collins) 02.jpg', 'Pangalau', 'CC BY-SA 4.0')] },
    'Predator Touch': { any: [PH('Adidas Predator Touch 96 (David Beckham) 02.jpg', 'Pangalau', 'CC BY-SA 4.0', '贝克汉姆的 Predator Touch 96')] },
    'Predator Pulse': { any: [PH('Adidas Predator Pulse Firm Ground (Zinedine Zidane) 01.jpg', 'Pangalau', 'CC BY-SA 4.0', '齐达内的 Predator Pulse FG'), PH('Adidas Predator Pulse Firm Ground (Zinedine Zidane) 02.jpg', 'Pangalau', 'CC BY-SA 4.0')] },
    'Predator PowerSwerve': { any: [PH('Adidas Predator PowerSwerve TRXFG.JPG', 'syazchill', 'Public domain', 'TRX FG')] },
    'adiPower Predator': { any: [PH('Adidas adiPower Predator.jpg', 'Erin Corey', 'CC BY-SA 3.0', 'White/Lilac 配色'), PH('Adidas Predator AdiPower Firm Ground (Robin van Persie) 01.jpg', 'Pangalau', 'CC BY-SA 4.0', '范佩西球员版')] },
    'Predator LZ': { any: [PH('Adidas Predator LZ (Edin Džeko) 01.jpg', 'Pangalau', 'CC BY-SA 4.0', '哲科的 Predator LZ')] },
    'F50.9 TUNiT': { any: [PH('F50 2009 in yellow black.jpg', 'Designez', 'Public domain', '2009 黄/黑配色')] },
    'Copa Mundial': { any: [PH('Adidas Copa Mundial.jpg', 'Niek Beck', 'CC BY 2.0')] },
    'X Crazyfast Elite': { Elite: [PH('Adidas x CrazyFast Elite Firm Ground 01.jpg', 'Pangalau', 'CC BY-SA 4.0', 'X Crazyfast Elite FG 门店实拍'), PH('Adidas x CrazyFast Elite Firm Ground 02.jpg', 'Pangalau', 'CC BY-SA 4.0')] },
    'evoSPEED（2014 款）': { any: [PH('Puma Evospeed.JPG', '34 super héros', 'CC BY-SA 4.0', '2014 款')] },
  };
  // 型号 → 照片：只有完全对应的型号（和档次）才显示照片；Academy / Club 等低档次与原款外观不同，不借用 Elite 的照片
  function photoFor(P) {
    const e = P.fam && PHOTOS[P.fam]; if (!e) return null;
    return e.any || e[P.tier] || null;
  }
  NX.BootImages = { PHOTOS, photoFor, sources: Object.values(PHOTOS).flatMap(e => Object.values(e).flat()), note: '真实照片来自 Wikimedia Commons（自由许可，逐张核对型号）；没有可用照片的型号使用示意图。旧说明：新增照片需登记：url、作者、许可证、来源页、核实的型号与年份、verified:true。' };
  NX.BootData = { ARCH, REAL, BRANDS, ORIG, SPECIAL, SOLES, SOLE_FIT, COLORS, build, reviewsOf, userScore };
})(globalThis.NX = globalThis.NX || {});

