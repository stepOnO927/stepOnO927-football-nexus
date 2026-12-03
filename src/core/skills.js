// 技能系统：所有技能都由“触发条件 + 数值效果 + 作用范围 + 反制方式”组成，并真实接入比赛引擎。
// 引擎在每次计算传球/射门/盘带/抢断/扑救等成功率时调用 Skills.mod() 读取加成。
(function (NX) {
  'use strict';
  const L = 105, Wd = 68;
  // ---- 比赛几何工具（引擎与技能共用） ----
  const MG = {
    L, W: Wd,
    goalX: team => (team === 0 ? L : 0),
    prog: (team, x) => (team === 0 ? x : L - x), // 进攻推进距离（0=本方底线, 105=对方底线）
    inBox: (team, x, y) => MG.prog(team, x) >= L - 16.5 && Math.abs(y - Wd / 2) <= 20.16,
    inOwnBox: (team, x, y) => MG.prog(team, x) <= 16.5 && Math.abs(y - Wd / 2) <= 20.16,
    goalDist: (team, x, y) => Math.hypot(MG.goalX(team) - x, Wd / 2 - y),
    // 射门可见角度（弧度）
    goalAngle(team, x, y) {
      const gx = MG.goalX(team);
      const a1 = Math.atan2(Wd / 2 - 3.66 - y, gx - x), a2 = Math.atan2(Wd / 2 + 3.66 - y, gx - x);
      let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d; return d;
    },
    onPitch: (S, team) => S.teams[team].on.map(id => S.P[id]).filter(m => !m.off),
    opps: (S, mp) => MG.onPitch(S, 1 - mp.team),
    near(S, mp, r, team) { return MG.onPitch(S, team).filter(o => o !== mp && Math.hypot(o.x - mp.x, o.y - mp.y) <= r); },
    nearestOpp(S, mp) { let best = null, bd = 1e9; for (const o of MG.opps(S, mp)) { const d = Math.hypot(o.x - mp.x, o.y - mp.y); if (d < bd) { bd = d; best = o; } } return { o: best, d: bd }; },
  };
  NX.MG = MG;

  const TRIG = {
    always: () => true,
    attacking: (S, m) => S.poss === m.team,
    defending: (S, m) => S.poss !== m.team,
    inBox: (S, m) => MG.inBox(m.team, m.x, m.y),
    pressed: (S, m) => MG.nearestOpp(S, m).d <= 4,
    losing: (S, m) => S.teams[m.team].score < S.teams[1 - m.team].score,
    winning: (S, m) => S.teams[m.team].score > S.teams[1 - m.team].score,
    late: S => S.minute >= 75,
    early: S => S.minute <= 20,
    passChain: (S, m) => S.poss === m.team && S.passChain >= 3,
    counter: (S, m) => S.poss === m.team && S.counterTurn,
    wing: (S, m) => m.y < 15 || m.y > Wd - 15,
    longRange: (S, m) => MG.goalDist(m.team, m.x, m.y) > 22,
    lowStamina: (S, m) => m.stamina < 40,
    highStamina: (S, m) => m.stamina > 70,
    defThird: (S, m) => MG.prog(m.team, S.ball.x) < 35,
    tight: S => S.minute >= 70 && Math.abs(S.teams[0].score - S.teams[1].score) <= 1,
    oneOnOne(S, m) {
      if (S.ball.owner !== m.id) return false;
      const gx = MG.goalX(m.team);
      return !MG.opps(S, m).some(o => o.ref.pos !== 'GK' && Math.abs(o.x - m.x) < Math.abs(gx - m.x) && Math.sign(o.x - m.x) === Math.sign(gx - m.x) && Math.abs(o.y - m.y) < 8);
    },
  };
  const TRIG_CN = { always: '常驻', attacking: '本方控球时', defending: '防守时', inBox: '位于对方禁区内', pressed: '被贴身逼抢时(4米内)', losing: '比分落后时', winning: '比分领先时', late: '第75分钟后', early: '开场20分钟内', passChain: '本回合连续传球≥3次', counter: '刚断球后的反击回合', wing: '位于边路时', longRange: '距球门22米以外', lowStamina: '体力低于40', highStamina: '体力高于70', defThird: '球在本方后场三分之一', tight: '70分钟后比分差≤1', oneOnOne: '持球面前无防守球员' };
  const COUNTER = {
    none: () => false,
    tightMark: (S, m) => MG.nearestOpp(S, m).d <= 2.5,
    doubleTeam: (S, m) => MG.near(S, m, 5, 1 - m.team).length >= 2,
    fatigue: (S, m) => m.stamina < 35,
    pressed: (S, m) => MG.nearestOpp(S, m).d <= 4,
    fastOpp: (S, m) => { const n = MG.nearestOpp(S, m); return n.o && n.d < 12 && n.o.ref.main && n.o.ref.main.PAC >= 88; },
  };
  const COUNTER_CN = { none: '无直接反制（只能通过阵型规避）', tightMark: '2.5米内贴身盯防可使效果减半', doubleTeam: '两名以上防守球员包夹可使效果减半', fatigue: '自身体力低于35时效果减半', pressed: '高压逼抢（4米内）可使效果减半', fastOpp: '面对速度≥88的对手时效果减半' };
  const STAT_CN = { pass: '短传', longPass: '长传', through: '直塞', cross: '传中', dribble: '盘带突破', carry: '带球推进距离(米)', move: '无球移动距离(米)', shot: '射门', header: '头球', longShot: '远射', freeKick: '任意球', penalty: '点球', tackle: '抢断', intercept: '拦截', block: '封堵射门', press: '逼抢范围(米)', save: '扑救', sweep: '门将出击', composure: '抗压冷静', oppIntercept: '传球难以被拦截', evade: '难以被抢断', staminaSave: '体力消耗降低(%)', apTeam: '全队额外行动点', reactTeam: '全队额外防守反应点', rebound: '补射抢点概率(%)', offsideSmart: '自动规避越位', foulDraw: '造犯规概率(%)', reflex: '门将反应', reach: '扑救覆盖范围', oneOnOne: '单刀处理', aerial: '高空球处理', kickDist: '门将开球距离', penSave: '点球扑救', gkPos: '门将站位' };
  const CAT_CN = { passive: '被动技能', active: '主动技能', defense: '防守反应技能', support: '团队辅助技能', ultimate: '终极技能', bond: '羁绊技能', captain: '队长技能', conditional: '特殊条件触发', trait: '普通特性' };

  const DEFS = {};
  function parseEff(s) { const o = {}; s.split(',').forEach(kv => { const [k, v] = kv.split(':'); o[k] = +v; }); return o; }
  // name|cat|trigger|effects|scope|ap|cd|counter|roles|desc
  function reg(id, line, extra) {
    const [name, cat, trig, eff, scope, ap, cd, counter, roles, desc] = line.split('|');
    const [sc, rad] = scope.split(':');
    const d = { id, name, cat, trigger: trig, eff: parseEff(eff), scope: sc, radius: +rad || 0, ap: +ap || 0, cd: cd === 'ult' ? 99 : +cd || 0, ult: cd === 'ult', counter: counter || 'none', roles: roles || 'GDMA', flavor: desc || '', active: cat === 'active' || cat === 'ultimate' };
    d.sta = d.active ? (d.ult ? 12 : 4 + d.ap * 2) : 0;
    Object.assign(d, extra || {});
    d.desc = describe(d);
    DEFS[id] = d; return d;
  }
  function describe(d) {
    const effs = Object.entries(d.eff).map(([k, v]) => `${STAT_CN[k] || k} ${v > 0 ? '+' : ''}${v}`).join('，');
    const scope = d.scope === 'team' ? '全队' : d.scope === 'area' ? `半径${d.radius}米内队友` : '自身';
    const when = d.active ? (d.ult ? '每场限一次主动释放，本回合内' : '主动释放后本回合内') : TRIG_CN[d.trigger];
    return `${when}：${scope}${effs}`;
  }
  // ---- 真实球员独家技能（数值即引擎实际使用的加成） ----
  const REAL = {
    messi_god: '上帝视角|active|attacking|dribble:14,evade:10,apTeam:1|self|2|4|doubleTeam|AGM|连续突破并创造额外进攻机会',
    cr_box: '禁区主宰|passive|inBox|shot:10,header:14|self|0|0|tightMark|A|提升射门及头球质量',
    dinho_samba: '桑巴幻术|active|attacking|oppIntercept:12,evade:8,dribble:6|self|1|3|fatigue|AM|降低对手下一次拦截能力',
    r9_alien: '外星人突袭|active|attacking|carry:8,dribble:12|self|2|4|fatigue|A|高速突破防守区域',
    maldini_line: '绝对防线|support|defending|intercept:6,tackle:4|area:12|0|0|fastOpp|D|扩大防守覆盖范围',
    puyol_iron: '钢铁意志|conditional|defThird|tackle:10,block:10,staminaSave:30|self|0|0|none|D|在高压环境下增强防守稳定性',
    xavi_net: '精密传球网络|support|passChain|pass:6|area:20|0|0|pressed|M|提高连续传球质量',
    iniesta_tight: '狭小空间大师|conditional|pressed|composure:14,dribble:6,pass:4|self|0|0|fatigue|M|降低被包夹时的行动惩罚',
    busquets_wall: '无形屏障|defense|defending|intercept:12,reactTeam:1|self|0|0|none|M|提升站位及拦截能力',
    zidane_grace: '优雅掌控|passive|attacking|dribble:7,pass:6,composure:10|self|0|0|fatigue|M|增强中场控球和组织能力',
    kaka_rush: '极速推进|active|attacking|carry:10,evade:10|self|1|3|tightMark|AM|快速带球完成纵向推进',
    pirlo_long: '上帝的长传|passive|always|longPass:14,through:8|self|0|0|pressed|M|提高远距离传球精准度',
    beckham_bend: '圆月弯刀|passive|always|cross:14,freeKick:16|self|0|0|none|M|增强传中及弧线任意球',
    rc_physics: '反物理弧线|passive|always|longShot:12,freeKick:14|self|0|0|none|D|提升远射及特殊任意球能力',
    henry_king: '海布里之王|conditional|wing|dribble:8,shot:10|self|0|0|tightMark|A|增强边路内切后的射门质量',
    suarez_hunter: '禁区猎手|conditional|inBox|shot:8,rebound:30|self|0|0|tightMark|A|提升二点球处理及机会把握',
    neymar_phantom: '幻影突破|active|attacking|dribble:16,foulDraw:15|self|1|2|doubleTeam|A|假动作后获得突破优势',
    neuer_sweep: '禁区之外|passive|always|sweep:16,longPass:8|self|0|0|none|G|主动出击处理身后球',
    cech_wall: '最后一堵墙|conditional|tight|save:12,aerial:4|self|0|0|none|G|增强关键时刻的扑救与高空球处理',
    // 以下门将技能为游戏机制设计，不代表真实球员的官方能力评价
    buffon_calm: '门神定力|passive|always|gkPos:4,save:5|self|0|0|none|G|站位误差更小，射门前的准备更充分',
    casillas_reflex: '圣伊戈尔|passive|always|reflex:9,oneOnOne:2|self|0|0|none|G|极快的反应，擅长近距离扑救与单刀',
    vds_cmd: '后防指挥官|support|defending|gkPos:3,aerial:5,intercept:3|area:18|0|0|none|G|稳定指挥防线，提升禁区内高空球处理',
    courtois_reach: '长臂覆盖|passive|always|reach:4,aerial:5|self|0|0|none|G|扑救覆盖范围更大，擅长处理传中',
    degea_feet: '脚扑本能|passive|always|reflex:10,save:3|self|0|0|none|G|近距离反应极快，常用脚完成扑救',
    oblak_pos: '完美站位|passive|always|gkPos:5,save:4|self|0|0|none|G|几乎没有站位误差，压缩射门角度',
    ederson_kick: '发动机长传|passive|always|kickDist:12,longPass:10|self|0|0|none|G|门将长传可直接发动进攻',
    // 现役球员技能（游戏机制设计，不代表官方能力评价）
    rodri_anchor: '中场锚点|passive|always|pass:6,intercept:8,tackle:4|self|0|0|none|M|节奏控制与中路拦截，持球极少丢失',
    yamal_curl: '左脚内切弧线|conditional|wing|dribble:10,shot:8,cutInside:1|self|0|0|none|A|右路内切后的左脚弧线射门与突破',
    bellingham_surge: '后插上终结|conditional|inBox|shot:12,header:8|self|0|0|none|M|从中场后插进入禁区完成终结',
    vini_burst: '左路爆点|active|attacking|carry:12,dribble:10,evade:8|self|1|3|doubleTeam|A|左路持球加速一对一突破',
    emart_pen: '点球心理战|passive|always|penSave:10,oneOnOne:2|self|0|0|none|G|点球与单刀时更容易读懂射手意图',
    modric_metro: '中场节拍器|active|attacking|apTeam:1,pass:6|self|1|4|pressed|M|优化连续组织进攻效率',
    muller_space: '空间阅读者|passive|attacking|move:5,offsideSmart:1,shot:5|self|0|0|tightMark|AM|提高无球跑位质量',
    kdb_vision: '穿透性视野|passive|always|through:14,longPass:6|self|0|0|pressed|M|增强穿透防线的直塞球',
    gattuso_press: '疯狂逼抢|defense|defending|press:3,tackle:10|self|0|0|fatigue|M|提升短时间逼抢能力',
    cannavaro_read: '空间预判|defense|defending|intercept:10,move:4|self|0|0|none|D|提前识别危险进攻线路',
  };
  for (const k in REAL) reg(k, REAL[k], { real: true });
  // 管理人员技能（作用于俱乐部经营与比赛前置加成，见 club.js）
  NX.MGR_SKILLS = {
    mgr_possession: { name: '传控网络', desc: '本队全场短传 +3，连续传球链额外 +2' },
    mgr_mind: { name: '心理博弈', desc: '对手比赛中射门 -3（心理压力），本队落后时抗压 +6' },
    mgr_youth: { name: '青年导师', desc: '21岁以下球员每周成长速度 +35%' },
    mgr_dressing: { name: '更衣室大师', desc: '球员士气下降速度 -50%，全队抗压 +4' },
    mgr_press: { name: '高压引擎', desc: '全队逼抢范围 +1 米，防守反应点 +1' },
  };
  // ---- 原创技能机制库（66 种不同机制，由触发×效果×范围×反制组合而成） ----
  const ORIG = [
    '量子直塞|active|always|through:16,oppIntercept:6|self|2|3|pressed|M',
    '动能壁垒|defense|defending|block:14,tackle:6|self|0|0|fatigue|D',
    '幻影风暴|active|attacking|dribble:12,evade:10|self|2|4|doubleTeam|AM',
    '极寒领域|support|defending|intercept:6,press:2|area:10|0|0|none|DM',
    '战术幽灵|passive|attacking|move:5,offsideSmart:1,shot:4|self|0|0|tightMark|A',
    '逆境燃烧|conditional|losing|shot:8,dribble:6,pass:4|self|0|0|fatigue|AM',
    '磁力控球|conditional|pressed|composure:12,evade:8|self|0|0|doubleTeam|MA',
    '超频反应|passive|always|save:10|self|0|0|none|G',
    '防线黑洞|conditional|defThird|intercept:12,block:6|self|0|0|fastOpp|D',
    '终点猎杀|conditional|inBox|shot:10,rebound:20|self|0|0|tightMark|A',
    '重力射门|active|longRange|longShot:16,shot:4|self|1|3|pressed|AM',
    '无声潜行|passive|attacking|move:4,oppIntercept:8|self|0|0|tightMark|AM',
    '瞬时加速|active|always|carry:9,move:6|self|1|2|fatigue|AMD',
    '精密预判|defense|defending|intercept:10,tackle:4|self|0|0|none|DM',
    '脉冲指挥|captain|always|pass:3,tackle:3|team|0|0|none|DM',
    '节奏引擎|active|attacking|apTeam:1|self|1|5|pressed|M',
    '钢铁屏障|defense|defending|tackle:12|self|0|0|fatigue|D',
    '反击号角|conditional|counter|carry:6,through:10|self|0|0|none|MA',
    '边路风暴|conditional|wing|dribble:10,cross:8|self|0|0|tightMark|AM',
    '晚场杀手|conditional|late|shot:10,carry:4|self|0|0|none|A',
    '开局冲击|conditional|early|dribble:8,pass:6|self|0|0|none|AM',
    '空中霸主|passive|always|header:16|self|0|0|none|AD',
    '回声传导|support|passChain|pass:6|area:18|0|0|pressed|M',
    '绝境守护|conditional|tight|save:12,sweep:6|self|0|0|none|G',
    '镜像突破|active|pressed|dribble:16|self|2|3|doubleTeam|AM',
    '雷霆远射|conditional|longRange|longShot:12|self|0|0|pressed|AM',
    '织网者|support|defending|intercept:5|team|0|0|fatigue|DM',
    '引力牵制|support|attacking|oppIntercept:4,evade:4|area:10|0|0|tightMark|A',
    '超导长传|passive|always|longPass:14|self|0|0|pressed|MDG',
    '螺旋弧线|passive|always|freeKick:16,cross:6|self|0|0|none|MA',
    '冰点点球|passive|always|penalty:20,composure:8|self|0|0|none|A',
    '全域扫描|support|attacking|through:5,longPass:5|team|0|0|pressed|M',
    '永动机|passive|always|staminaSave:35,press:2|self|0|0|none|MD',
    '深渊铲断|active|defending|tackle:18|self|1|3|fastOpp|D',
    '封锁矩阵|active|defending|reactTeam:2|self|1|5|none|DM',
    '光速回追|defense|defending|move:6,tackle:6|self|0|0|fatigue|D',
    '碎片干扰|support|defending|press:2,tackle:4|area:9|0|0|none|DM',
    '心跳加速|conditional|highStamina|carry:5,dribble:5|self|0|0|none|A',
    '疲劳免疫|conditional|lowStamina|composure:10,staminaSave:20,pass:4|self|0|0|none|MD',
    '刺客本能|conditional|oneOnOne|shot:14|self|0|0|none|A',
    '闪频过人|passive|always|dribble:7,evade:5|self|0|0|doubleTeam|AM',
    '中轴枢纽|support|always|pass:4,intercept:4|area:14|0|0|pressed|M',
    '制空雷达|defense|defending|header:12,block:6|self|0|0|none|D',
    '门线奇迹|ultimate|defending|save:22|self|1|ult|none|G',
    '奇点爆发|ultimate|attacking|shot:20,dribble:12,evade:12|self|2|ult|none|A',
    '维度传送|ultimate|attacking|through:22,apTeam:1|self|2|ult|none|M',
    '绝对零度|ultimate|defending|tackle:18,intercept:18|self|1|ult|none|D',
    '总攻指令|captain|losing|shot:4,carry:3|team|0|0|none|MA',
    '定海神针|captain|winning|tackle:4,intercept:4|team|0|0|none|D',
    '反向思维|passive|attacking|oppIntercept:10|self|0|0|pressed|M',
    '弹射起步|conditional|counter|carry:10,evade:8|self|0|0|fatigue|A',
    '电磁拦截|defense|defending|intercept:14|self|0|0|none|D',
    '黄金左脚|conditional|longRange|longShot:8,freeKick:8|self|0|0|none|AM',
    '数据之眼|support|always|through:4,intercept:3|team|0|0|none|M',
    '守门指挥官|support|defending|block:5,intercept:3|area:20|0|0|none|G',
    '超载冲刺|active|always|carry:12|self|1|3|fatigue|AD',
    '禁区嗅觉|conditional|inBox|shot:6,header:6,rebound:15|self|0|0|tightMark|A',
    '拦截回路|conditional|defThird|tackle:8,intercept:8|self|0|0|fatigue|DM',
    '节拍切换|active|attacking|pass:12,oppIntercept:6|self|1|2|pressed|M',
    '压迫领域|support|defending|press:3|team|0|0|fatigue|MA',
    '诱敌深入|defense|defending|block:8,intercept:6|self|0|0|none|D',
    '滑翔者|conditional|wing|carry:6,cross:6|self|0|0|none|DM',
    '冷血终结|conditional|tight|shot:12,penalty:10|self|0|0|none|A',
    '星轨传中|conditional|wing|cross:14|self|0|0|tightMark|DM',
    '弹簧腿|passive|always|header:10,carry:3|self|0|0|none|AD',
    '黑曜扑救|passive|always|save:8,sweep:8|self|0|0|none|G',
  ];
  ORIG.forEach((l, i) => reg('o' + i, l, { original: true }));
  // ---- 普通特性（65-79 评分球员） ----
  const TRAITS = [
    '远射手|trait|longRange|longShot:5|self|0|0|none|AM', '速度型|trait|always|carry:4|self|0|0|none|AMD',
    '抢断手|trait|defending|tackle:5|self|0|0|none|DM', '头球专家|trait|always|header:6|self|0|0|none|AD',
    '组织者|trait|always|pass:4|self|0|0|none|M', '传中手|trait|wing|cross:5|self|0|0|none|DM',
    '盘带者|trait|always|dribble:4|self|0|0|none|AM', '拦截者|trait|defending|intercept:5|self|0|0|none|DM',
    '体能怪|trait|always|staminaSave:20|self|0|0|none|DMA', '定位球专家|trait|always|freeKick:6|self|0|0|none|MA',
    '点球手|trait|always|penalty:8|self|0|0|none|A', '冷静|trait|pressed|composure:6|self|0|0|none|MA',
    '门线技术|trait|always|save:4|self|0|0|none|G', '出击型门将|trait|always|sweep:6|self|0|0|none|G',
    '大脚|trait|always|longPass:5|self|0|0|none|DG', '跑位|trait|attacking|move:3|self|0|0|none|A',
  ];
  TRAITS.forEach((l, i) => reg('t' + i, l, { trait: true }));
  // ---- 羁绊技能：由羁绊系统在开赛时授予成员 ----
  const BOND = {
    combo_attack: '三叉戟共鸣|bond|attacking|shot:5,through:5,oppIntercept:4|self|0|0|none',
    combo_pass: '中场交响|bond|attacking|pass:7,longPass:4|self|0|0|pressed',
    combo_balance: '攻守轮转|bond|always|pass:4,tackle:4,staminaSave:10|self|0|0|none',
    combo_iron: '铁血防线|bond|defending|tackle:5,intercept:5,block:5|self|0|0|none',
    combo_wing: '双翼齐飞|bond|wing|dribble:6,cross:6,shot:4|self|0|0|tightMark',
    pair: '默契搭档|bond|attacking|pass:5,oppIntercept:5|self|0|0|none',
  };
  for (const k in BOND) reg('b_' + k, BOND[k], { bond: true });

  function roleOf(p) { return NX.M.FAMILY[p.pos]; }
  // 为原创球员生成独家技能（基于角色挑选机制并按评分缩放）
  function genFor(p, rng) {
    const role = roleOf(p);
    const skills = [];
    if (p.ovr >= 80) {
      const pool = ORIG.map((_, i) => DEFS['o' + i]).filter(d => d.roles.includes(role));
      const pick = rng.pick(pool); skills.push(pick.id);
      if (p.ovr >= 90) { const pool2 = pool.filter(d => d.id !== pick.id && d.cat !== pick.cat); skills.push(rng.pick(pool2).id); }
    } else if (p.ovr >= 65 && rng.chance(0.55)) {
      const pool = TRAITS.map((_, i) => DEFS['t' + i]).filter(d => d.roles.includes(role));
      skills.push(rng.pick(pool).id);
    }
    return skills;
  }
  // 对觉醒/成长后的球员补充技能
  function ensureSkills(p, rng) {
    const hasUnique = p.skills.some(s => DEFS[s] && !DEFS[s].trait && !DEFS[s].bond);
    if (p.ovr >= 80 && !hasUnique) {
      const role = roleOf(p);
      const pool = ORIG.map((_, i) => DEFS['o' + i]).filter(d => d.roles.includes(role));
      p.skills = p.skills.filter(s => !DEFS[s] || !DEFS[s].trait);
      p.skills.push(rng.pick(pool).id); return true;
    }
    return false;
  }

  // ---- 引擎接口 ----
  function trigOK(S, m, d) {
    if (d.cat === 'defense' && S.poss === m.team) return false;
    const t = TRIG[d.trigger]; return t ? t(S, m) : true;
  }
  function factor(S, m, d) { return COUNTER[d.counter] && COUNTER[d.counter](S, m) ? 0.5 : 1; }
  function selfIdx(m) {
    if (m._si) return m._si;
    const o = {};
    for (const id of (m.skills || m.ref.skills)) { const d = DEFS[id]; if (!d || d.active || d.scope !== 'self') continue; for (const k in d.eff) (o[k] = o[k] || []).push(d); }
    return (m._si = o);
  }
  function auraIdx(S, T) {
    if (T._aura) return T._aura;
    const o = {};
    for (const id of T.on) { const tm = S.P[id]; for (const sid of (tm.skills || tm.ref.skills)) { const d = DEFS[sid]; if (!d || d.active || d.scope === 'self') continue; for (const k in d.eff) (o[k] = o[k] || []).push({ tm, d }); } }
    return (T._aura = o);
  }
  function mod(S, m, stat) {
    if (S.noSkills) return 0;
    let v = 0;
    const own = selfIdx(m)[stat];
    if (own) for (const d of own) if (trigOK(S, m, d)) v += d.eff[stat] * factor(S, m, d);
    for (const b of m.buffs) if (b.stat === stat && b.until >= S.turnIdx) v += b.value;
    const T = S.teams[m.team];
    const au = auraIdx(S, T)[stat];
    if (au) for (const { tm, d } of au) {
      if (tm.off) continue;
      if (d.cat === 'captain' && T.captain !== tm.id) continue;
      if (d.scope === 'area' && (tm === m || Math.hypot(tm.x - m.x, tm.y - m.y) > d.radius)) continue;
      if (trigOK(S, tm, d)) v += d.eff[stat] * factor(S, tm, d);
    }
    for (const b of T.buffs) if (b.stat === stat && b.until >= S.turnIdx) v += b.value;
    if (T.mgr && T.mgr[stat]) v += T.mgr[stat];
    return v;
  }
  function canUse(S, m, id) {
    const d = DEFS[id]; if (!d || !d.active) return { ok: false, why: '非主动技能' };
    if (S.noSkills) return { ok: false, why: '技能已禁用' };
    if (d.ult && m.ultUsed[id]) return { ok: false, why: '终极技能本场已使用' };
    if ((m.cd[id] || 0) > S.turnIdx) return { ok: false, why: `冷却中（${m.cd[id] - S.turnIdx}回合）` };
    if (d.trigger === 'attacking' && S.poss !== m.team) return { ok: false, why: '仅进攻时可用' };
    if (d.trigger === 'defending' && S.poss === m.team) return { ok: false, why: '仅防守时可用' };
    if (TRIG[d.trigger] && !TRIG[d.trigger](S, m)) return { ok: false, why: '触发条件未满足：' + TRIG_CN[d.trigger] };
    const pool = S.poss === m.team ? S.teams[m.team].ap : S.teams[m.team].dp;
    if (pool < d.ap) return { ok: false, why: '行动点不足' };
    if (m.stamina < d.sta) return { ok: false, why: '体力不足' };
    return { ok: true };
  }
  function use(S, m, id) {
    const d = DEFS[id]; const T = S.teams[m.team];
    if (S.poss === m.team) T.ap -= d.ap; else T.dp -= d.ap;
    m.stamina -= d.sta;
    if (d.ult) m.ultUsed[id] = true; else m.cd[id] = S.turnIdx + d.cd;
    for (const [k, v] of Object.entries(d.eff)) {
      if (k === 'apTeam') T.ap += v;
      else if (k === 'reactTeam') T.react += v;
      else if (d.scope === 'team') T.buffs.push({ stat: k, value: v, until: S.turnIdx });
      else m.buffs.push({ stat: k, value: v, until: S.turnIdx });
    }
    T.stats.skills++;
    return d;
  }
  // 原创球星专属技能：按角色从引擎已读取的效果键中组合，注册为独立定义（随存档保存规格，读档时重新注册）
  const SIG_KEYS = (() => { const o = { G: new Set(), D: new Set(), M: new Set(), A: new Set() }; ORIG.forEach((l, i) => { const d = DEFS['o' + i]; for (const r of d.roles) if (o[r]) for (const k of Object.keys(d.eff)) if (!['reactTeam', 'apTeam'].includes(k)) o[r].add(k); }); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [...v]])); })();
  function regSig(id, spec) { // 总是按当前世界的规格注册（不同存档可能有同名 id）
    const eff = Object.entries(spec.eff).map(([k, v]) => k + ':' + v).join(','); return reg(id, [spec.name, spec.cat || 'passive', spec.trigger || 'always', eff, 'self', 0, 0, spec.counter || 'none', spec.roles, spec.flavor || ''].join('|'), { original: false, signature: true, owner: spec.owner }); }
  NX.Skills = { regSig, SIG_KEYS, DEFS, TRIG, TRIG_CN, COUNTER_CN, STAT_CN, CAT_CN, get: id => DEFS[id], genFor, ensureSkills, mod, canUse, use, ORIG_COUNT: ORIG.length, BOND_IDS: Object.keys(BOND).map(k => 'b_' + k) };
})(globalThis.NX = globalThis.NX || {});
