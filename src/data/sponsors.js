// All commercial projects and representatives are fictional game content.
(function (NX) {
  'use strict';
  const bands = [[5000, 50000], [50000, 500000], [500000, 5000000], [5000000, 30000000],
    [30000000, 120000000], [100000000, 500000000]];
  const rights = {
    chest: '球衣胸前', back: '球衣背部', sleeve: '球衣袖口', shorts: '球裤', stadium: '球场冠名',
    training: '训练基地冠名', led: '球场 LED', screen: '球场大屏', air: '官方航空', car: '官方汽车',
    tech: '官方科技', boots: '球鞋供应', academy: '青训学院冠名', app: '手机广告位',
  };
  // [sector, default right, priority metrics, operating benefit, mission metrics]
  const sectors = {
    food: ['餐饮', 'led', ['local', 'form', 'trust'], 'operations', ['homeWins', 'attendance', 'community']],
    retail: ['零售', 'back', ['fans', 'local', 'tier'], 'merch', ['attendance', 'community', 'fanGain']],
    services: ['社区服务', 'shorts', ['local', 'form', 'history'], 'operations', ['community', 'homeWins', 'exposure']],
    hotel: ['酒店', 'screen', ['international', 'fans', 'tier'], 'hotel', ['tours', 'attendance', 'wins']],
    travel: ['航空旅行', 'air', ['international', 'tier', 'stars'], 'air', ['tours', 'continental', 'exposure']],
    finance: ['金融投资', 'chest', ['solvency', 'trust', 'income'], 'operations', ['sales', 'wins', 'commercial']],
    gear: ['运动装备', 'boots', ['youth', 'stars', 'form'], 'gear', ['youthApps', 'wins', 'training']],
    tech: ['科技', 'tech', ['science', 'solvency', 'tier'], 'scout', ['scouted', 'analysis', 'training']],
    media: ['娱乐传媒', 'app', ['fans', 'stars', 'international'], 'media', ['exposure', 'fanGain', 'continental']],
    music: ['音乐文化', 'stadium', ['culture', 'fans', 'local'], 'events', ['music', 'eventAttendance', 'fanGain']],
    mobility: ['汽车交通', 'car', ['international', 'income', 'solvency'], 'ground', ['tours', 'training', 'wins']],
    infra: ['基础设施', 'training', ['science', 'trust', 'income'], 'build', ['stadium', 'training', 'sales']],
    youth: ['青训发展', 'academy', ['youth', 'trust', 'science'], 'academy', ['youthApps', 'scouted', 'academy']],
    luxury: ['高端消费', 'sleeve', ['stars', 'trust', 'international'], 'merch', ['exposure', 'continental', 'sales']],
    health: ['医疗康复', 'training', ['science', 'youth', 'trust'], 'medical', ['medical', 'analysis', 'youthApps']],
  };
  // The date is the opening year of this fictional football project, not the incorporation date.
  const entries = [
    [1,'food','老王牛肉面|幸运披萨|青桥烘焙坊|红砖咖啡馆|绿港冰淇淋|皇家码头炸鱼店|北门烧烤铺|松林早餐铺'],
    [1,'retail','兄弟便利店|北岸杂货铺|银桥球迷商店|河畔唱片铺|灯塔水果摊'],
    [1,'services','马德里社区理发店|快乐自行车维修铺|老约翰汽车修理厂|社区洗衣店|东门印刷社|绿巷花店|星火驾校|铁桥裁缝铺|石街摄影室|蓝门图书铺'],
    [1,'health','橡树理疗室|晨光运动诊所|社区护具工坊'],
    [2,'retail','7-Eleven|FamilyMart|Lawson|南湾百货|北河超市'],
    [2,'food','Tim Hortons|朝阳食品|蓝码头饮料|金桥茶饮'],
    [2,'finance','北港区域银行|松湾储蓄银行|河湾房地产|铁轨地产'],
    [2,'hotel','滨河连锁酒店|绿岭商务酒店|海角旅馆集团|橡木酒店'],
    [2,'travel','北星支线航空|山湾航空|云岛客运'],
    [2,'health','河谷康复|北岸运动诊疗中心'],
    [3,'gear','New Balance|Under Armour@1998|ASICS|Kappa|Decathlon|Umbro|Mizuno|Joma|Macron|Hummel'],
    [3,'tech','Lenovo|Xiaomi@2011|TCL|Hisense|Logitech|Acer|MSI|Epson|Canon|Panasonic'],
    [3,'retail','IKEA|家乐福|MUJI|Tesco|Costco'],
    [3,'food',"Domino’s|Subway|Danone|Barilla"],
    [3,'media','Eurosport|Sky Sports|VIZ Media'],
    [3,'health','Technogym|Polar|Garmin'],
    [4,'gear','Nike|Adidas|PUMA'],
    [4,'tech','Samsung|Huawei|Philips|Cisco|Dell'],
    [4,'media','Sony|Amazon@1998|Netflix@2007'],
    [4,'mobility','Toyota|Mercedes-Benz|BMW|BYD@2003|Porsche|Volvo|Honda'],
    [4,'travel','Emirates|Qatar Airways@1997|Turkish Airlines|DHL|Singapore Airlines'],
    [4,'finance','Mastercard|Visa|HSBC'],
    [4,'food','Coca-Cola|Pepsi|Nestlé'],
    [4,'youth','Red Bull@2005'],
    [5,'tech','NVIDIA@2000|Microsoft|Intel|Samsung · 智能球场@2012'],
    [5,'media','Apple · 数字生态@2007|Google@2001|Amazon · 全球战略@2012|Disney'],
    [5,'music','Spotify@2008'],
    [5,'luxury','LVMH'],
    [5,'mobility','Toyota · 全球战略@2000'],
    [5,'travel','Emirates · 全球战略@2000'],
    [5,'infra','Aramco · 设施战略@2000'],
  ];
  const nations = [
    ['ES','Spain 西班牙','academy','青年技术训练与西班牙青训基地',150,300,'Flag of Spain.svg','training','youth'],
    ['PT','Portugal 葡萄牙','scout','葡语地区球探与青年巡回选拔',100,250,'Flag of Portugal.svg','training','youth'],
    ['CN','China 中国','build','中国市场、球场投资与海外青训学院',200,450,"Flag of the People's Republic of China.svg",'stadium','youth'],
    ['SA','Saudi Arabia 沙特阿拉伯','build','球场与国际赛事建设',170,450,'Flag of Saudi Arabia.svg','stadium','commercial'],
    ['AE','UAE 阿联酋','air','豪华设施、全球航线与国际巡回',150,375,'Flag of the United Arab Emirates.svg','stadium','commercial'],
    ['QA','Qatar 卡塔尔','medical','体育科研与训练基地',160,390,'Flag of Qatar.svg','medical','training'],
    ['JP','Japan 日本','scout','体育科技与东亚青训网络',130,320,'Flag of Japan.svg','training','youth'],
    ['DE','Germany 德国','build','训练设施与体育工程',150,340,'Flag of Germany.svg','training','medical'],
    ['FR','France 法国','academy','青训网络和商业时尚',140,330,'Flag of France.svg','youth','commercial'],
    ['BR','Brazil 巴西','academy','南美球探与技术型球员培养',105,240,'Flag of Brazil.svg','youth','training'],
    ['AR','Argentina 阿根廷','scout','南美青年人才与国际学院',100,220,'Flag of Argentina.svg','youth','training'],
    ['US','USA 美国','media','体育媒体版权与娱乐市场',180,440,'Flag of the United States.svg','commercial','stadium'],
    ['GB','UK 英国','media','全球媒体与品牌合作',160,385,'Flag of the United Kingdom.svg','commercial','stadium'],
    ['KR','South Korea 韩国','scout','电子科技和东亚球探',120,280,'Flag of South Korea.svg','training','commercial'],
    ['IT','Italy 意大利','academy','教练交流与战术研究',120,275,'Flag of Italy.svg','training','youth'],
    ['NO','Norway 挪威','build','可持续球场及北欧青训',100,220,'Flag of Norway.svg','stadium','youth'],
    ['CH','Switzerland 瑞士','operations','财务管理与国际活动',120,260,'Flag of Switzerland.svg','commercial','training'],
  ];
  const benefits = { operations:'日常运营减免', merch:'商品销售渠道', hotel:'客场酒店补贴', air:'航班补贴',
    gear:'装备采购优惠', scout:'球探覆盖及分析', media:'媒体商业收入', events:'活动制作补贴', ground:'陆路交通补贴',
    build:'设施建设优惠', academy:'青训投资优惠', medical:'康复设施补贴' };
  const special = {
    'NVIDIA': { range:[45e6,100e6], focus:'NVIDIA Football Intelligence Lab', metrics:['training','analysis','scouted','continental'], weight:{science:6,youth:2}, since:2000, image:'Nvidia logo.svg', imageSince:2016 },
    'Apple · 数字生态': { range:[60e6,120e6], focus:'数字球场与俱乐部纪录片', metrics:['fanGain','exposure','continental','commercial'], weight:{trust:6,international:5,stars:3}, image:'Apple Logo.svg', imageSince:2010 },
    'Spotify': { range:[40e6,95e6], focus:'欧洲音乐足球节', metrics:['music','eventAttendance','fanGain','tours'], weight:{culture:7,fans:4}, image:'Spotify logo with text.svg', imageSince:2015 },
    'Red Bull': { focus:'高强度青训发展计划', metrics:['youthApps','academy','scouted','wins'], weight:{youth:7,form:3} },
    'Lenovo': { focus:'青训与计算实验室', metrics:['training','scouted','academy','analysis'] },
    'Emirates': { focus:'国际航线与俱乐部季前巡回' },
    'Sony': { focus:'媒体中心、数字娱乐与俱乐部纪录片' },
    '兄弟便利店': { focus:'升级后队长剪彩 · 兄弟便利店泡面计划', metrics:['homeWins','community','promotion'] },
  };
  const reps = ['Sam Rivera','陈予安','Eva Martín','João Reis','Amina Costa','梁楚','Iris König','Noah Silva'];
  const list = [];
  for (const [stars, sector, names] of entries) for (const item of names.split('|')) {
    const [name, year] = item.split('@'), [industry, right, priorities, benefit, metrics] = sectors[sector];
    const number = list.length, extra = special[name] || {};
    list.push({ id:'b'+number, name, stars, sector, industry, right, benefit, group:name.split(' · ')[0],
      representative:reps[number % reps.length], since:+year || 1995, range:bands[stars-1],
      region:['本地','欧洲','亚洲','全球','全球'][stars-1],
      weights:Object.fromEntries(priorities.map((k,i)=>[k, 2 + (number + i * 3) % 4])),
      metrics:[...metrics.slice(number % metrics.length),...metrics.slice(0, number % metrics.length)],
      focus:industry+'合作 · '+rights[right], ...extra });
  }
  for (const [country,name,benefit,focus,min,max,image,...facilities] of nations) {
    const metrics = country === 'ES' ? ['nativeYouth','youthApps','continental','training'] : country === 'PT'
      ? ['scouted','youthApps','tours','academy'] : country === 'CN' ? ['tours','academy','nativeYouth','stadium'] : ['tours','nativeYouth',facilities[0],'continental'];
    list.push({id:'n'+country, country, name, stars:6, sector:'national', industry:'国家战略', right:'academy', group:country,
      representative:'体育合作办公室 · '+reps[list.length % reps.length], since:1995, range:[min*1e6,max*1e6],
      region:country, benefits, benefit, focus, image, facilities, metrics,
      weights:{ international:4,trust:4,youth:benefit==='academy'?6:3,science:benefit==='build'?6:3,history:3 }});
  }
  const byId = Object.fromEntries(list.map(p=>[p.id,p]));
  NX.SponsorCatalog = { list, byId, rights, benefits };
})(globalThis.NX = globalThis.NX || {});
