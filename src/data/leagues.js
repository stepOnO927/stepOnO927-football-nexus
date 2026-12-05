// 联赛结构 v2（0.6.0 起的新世界）：按国家组织的真实联赛体系 + 国内杯赛 + 欧冠联赛
// 联赛名称是通用叫法；比赛、赛程、结果都是本存档内的模拟，与真实赛事主办方无关。
(function (NX) {
  'use strict';
  const COUNTRIES = [
    { code: 'ENG', cn: '英格兰', flag: '🏴', tiers: ['英超', '英冠', '英甲', '英乙'], cup: '英格兰足总杯', cl: 3 },
    { code: 'ESP', cn: '西班牙', flag: '🇪🇸', tiers: ['西甲', '西乙', '西甲一级联赛', '西甲二级联赛'], cup: '西班牙国王杯', cl: 3 },
    { code: 'ITA', cn: '意大利', flag: '🇮🇹', tiers: ['意甲', '意乙', '意丙', '意丁'], cup: '意大利杯', cl: 3 },
    { code: 'GER', cn: '德国', flag: '🇩🇪', tiers: ['德甲', '德乙', '德丙', '德丁'], cup: '德国杯', cl: 3 },
    { code: 'FRA', cn: '法国', flag: '🇫🇷', tiers: ['法甲', '法乙', '法国全国联赛', '法国全国联赛二级'], cup: '法国杯', cl: 2 },
  ];
  // 其他国家 / 地区的历史名门（葡萄牙、荷兰、苏格兰、土耳其、乌克兰、阿根廷、沙特等）组成一个单级联赛：没有升降级，也没有国内杯赛
  const INTL = { code: 'INT', cn: '国际', flag: '🌍', tiers: ['NEXUS 国际联赛'], cup: null, cl: 2 };
  const CL = { name: '欧冠联赛', short: '欧冠', teams: 16, groupWeeks: [2, 5, 8, 10, 13, 17], koWeeks: [20, 22, 25], koNames: ['1/4 决赛', '半决赛', '决赛'] };
  const CLUBS_PER_LEAGUE = 14;
  const byCode = code => COUNTRIES.find(c => c.code === code) || (code === 'INT' ? INTL : null);
  NX.LeagueDef = { COUNTRIES, INTL, CL, CLUBS_PER_LEAGUE, byCode };
})(globalThis.NX = globalThis.NX || {});
