// 球员数据模型：位置、子属性、评分公式、稀有度、身价
(function (NX) {
  'use strict';
  const { clamp, round } = NX.U;
  const MAIN = ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];
  const MAIN_CN = { PAC: '速度', SHO: '射门', PAS: '传球', DRI: '盘带', DEF: '防守', PHY: '身体' };
  const GK_MAIN = ['DIV', 'REF', 'HAN', 'POS', 'OUT', 'KIC'];
  const GK_CN = { DIV: '扑救', REF: '反应', HAN: '手控球', POS: '站位', OUT: '出击', KIC: '开球' };
  const SUB = {
    PAC: [['acc', '加速度'], ['spd', '最高速度']],
    SHO: [['fin', '射门精度'], ['pow', '射门力量'], ['lsh', '远射'], ['pen', '点球']],
    PAS: [['spa', '短传'], ['lpa', '长传'], ['vis', '视野'], ['crs', '传中']],
    DRI: [['dri', '盘带'], ['ctl', '控球'], ['agi', '敏捷'], ['cmp', '冷静']],
    DEF: [['tkl', '抢断'], ['mrk', '盯人'], ['int', '拦截'], ['awr', '防守意识']],
    PHY: [['str', '力量'], ['sta', '耐力'], ['hea', '头球'], ['bal', '平衡']],
    DIV: [['div', '扑救']], REF: [['ref', '反应']], HAN: [['han', '手控球']], POS: [['gpo', '站位']], OUT: [['out', '出击']], KIC: [['kic', '开球']],
  };
  const POS = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'];
  const POS_CN = { GK: '门将', CB: '中后卫', LB: '左后卫', RB: '右后卫', CDM: '后腰', CM: '中前卫', CAM: '前腰', LM: '左前卫', RM: '右前卫', LW: '左边锋', RW: '右边锋', ST: '中锋', CF: '影锋' };
  const W = {
    ST: [.2, .4, .08, .2, 0, .12], CF: [.15, .32, .18, .25, 0, .1], LW: [.27, .2, .15, .3, 0, .08], RW: [.27, .2, .15, .3, 0, .08],
    LM: [.22, .12, .25, .25, .06, .1], RM: [.22, .12, .25, .25, .06, .1], CAM: [.1, .2, .33, .3, 0, .07], CM: [.07, .12, .35, .22, .14, .1],
    CDM: [.06, .04, .25, .1, .38, .17], CB: [.1, 0, .08, .04, .55, .23], LB: [.2, 0, .16, .12, .37, .15], RB: [.2, 0, .16, .12, .37, .15],
    GK: [.22, .22, .18, .22, .1, .06],
  };
  // 位置族群：用于位置适应性
  const FAMILY = { GK: 'G', CB: 'D', LB: 'D', RB: 'D', CDM: 'M', CM: 'M', CAM: 'M', LM: 'M', RM: 'M', LW: 'A', RW: 'A', ST: 'A', CF: 'A' };
  const RARITY = [
    { id: 'COMMON', cn: '普通', min: 0, color: '#8a96a8' },
    { id: 'ELITE', cn: '精英', min: 65, color: '#33d1ff' },
    { id: 'MASTER', cn: '大师', min: 80, color: '#a66bff' },
    { id: 'WORLD', cn: '世界级', min: 90, color: '#ffc845' },
    { id: 'LEGEND', cn: '传奇', min: 95, color: '#ff4d5e' },
    { id: 'MYTHIC', cn: '神话', min: 98, color: '#ff7ae0' },
    { id: 'TRANSCENDENT', cn: '超越', min: 100, color: '#ffffff' },
  ];
  function rarityOf(ovr) { let r = RARITY[0]; for (const x of RARITY) if (ovr >= x.min) r = x; return r; }

  function isGK(p) { return p.pos === 'GK'; }
  function mains(p) { return isGK(p) ? GK_MAIN : MAIN; }
  // 主属性 = 子属性平均值（雷达图严格读取此值）
  function recompute(p) {
    const keys = mains(p);
    p.main = {};
    for (const k of keys) { const subs = SUB[k]; p.main[k] = Math.round(subs.reduce((a, [s]) => a + p.sub[s], 0) / subs.length); }
    p.ovr = ratingAt(p, p.pos);
    return p;
  }
  // Match-only projection: player identity and saved attributes remain unchanged.
  function roleFactor(p, pos) {
    if (pos===p.pos) return 1;
    if ((pos==='GK') !== isGK(p)) return 0.40;
    if (pos===p.alt || (Array.isArray(p.alt) && p.alt.includes(pos))) return 1;
    return FAMILY[pos]===FAMILY[p.pos] ? 0.86 : 0.69;
  }
  function matchRole(p, pos) {
    if (!p || !W[pos]) return p;
    const required=(pos==='GK'?GK_MAIN:MAIN).flatMap(k=>SUB[k].map(s=>s[0]));
    if(pos===p.pos&&Number.isFinite(p.ovr)&&p.main&&required.every(k=>Number.isFinite(p.sub?.[k])))return p;
    const factor=roleFactor(p,pos), cross=(pos==='GK')!==isGK(p);
    const sub={};
    const src=p.sub||{};
    const base=Number.isFinite(p.ovr)?p.ovr:50;
    const mean=(...ks)=>ks.reduce((n,k)=>n+(Number.isFinite(src[k])?src[k]:p.ovr||50),0)/ks.length;
    const emergency=pos==='GK'?{div:mean('agi','bal'),ref:mean('agi','cmp'),han:mean('ctl','bal'),gpo:mean('awr','cmp'),out:mean('acc','str'),kic:mean('lpa','pow')}:{acc:mean('out','ref'),spd:mean('out','ref'),sta:mean('out','gpo'),str:mean('div','han'),bal:mean('ref','han'),spa:mean('kic'),lpa:mean('kic'),awr:mean('gpo'),cmp:mean('ref','gpo')};
    for (const k of new Set([...Object.values(SUB).flat().map(a=>a[0]),...Object.keys(src)])) {
      if (!cross && !Number.isFinite(src[k])&&!required.includes(k)) continue;
      const source=Number.isFinite(src[k])?src[k]:base;
      const v=cross?(emergency[k]??source):source;
      sub[k]=clamp(Math.round(v*factor),1,p.cap||99);
    }
    const projected={};for(const k in p)projected[k]=p[k]; // tolerate historical prototype-backed gear snapshots
    return recompute({...projected,pos,sub,naturalPos:p.pos});
  }
  const roleRatings = new WeakMap();
  function ratingAt(p, pos) {
    if (!p || !W[pos]) return 0;
    if (pos!==p.pos) {
      let cache=roleRatings.get(p);
      if(!cache||cache.main!==p.main||cache.pos!==p.pos||cache.alt!==p.alt||cache.cap!==p.cap){
        cache={main:p.main,pos:p.pos,alt:p.alt,cap:p.cap,ratings:{}};roleRatings.set(p,cache);
      }
      return cache.ratings[pos]??(cache.ratings[pos]=matchRole(p,pos).ovr);
    }
    const keys=isGK(p)?GK_MAIN:MAIN;
    const wavg=keys.reduce((a,k,i)=>a+(p.main?.[k]||0)*W[pos][i],0);
    return clamp(Math.round(wavg+Math.max(0,wavg-60)*0.15),1,p.cap||99);
  }
  // 设置主属性并生成子属性（带位置风格的随机偏差）
  function setMains(p, vals, rng) {
    const keys = mains(p);
    p.sub = p.sub || {};
    keys.forEach((k, i) => {
      const subs = SUB[k];
      const offs = subs.map(() => (rng ? rng.normal(0, subs.length > 1 ? 4 : 0) : 0));
      const mean = offs.reduce((a, b) => a + b, 0) / offs.length;
      subs.forEach(([s], j) => { p.sub[s] = clamp(Math.round(vals[i] + offs[j] - mean), 10, p.cap || 99); });
    });
    // 门将保留少量场上属性用于脚下处理
    if (isGK(p)) { p.sub.spa = p.sub.spa || Math.round(vals[5] * 0.7); }
    return recompute(p);
  }
  function value(p, year) {
    const age = p.age;
    let v = 20000 * Math.pow(1.17, p.ovr - 40);
    if (age <= 21) v *= 1 + Math.max(0, (p.pot || p.ovr) - p.ovr) * 0.04;
    else if (age >= 31) v *= Math.max(0.15, 1 - (age - 30) * 0.15);
    if (p.real) v *= 1.25;
    v *= 1 + Math.min(15,(p.euroForm||0)+(p.internationalForm||0))*.006;
    return Math.round(v / 1000) * 1000;
  }
  function wageFor(p) { return Math.max(500, Math.round(value(p) * 0.0015 / 100) * 100); }
  const displayName=p=>String(p?.short||p?.name||p?.latin||p?.id||'球员');
  NX.M = { displayName, MAIN, MAIN_CN, GK_MAIN, GK_CN, SUB, POS, POS_CN, W, FAMILY, RARITY, rarityOf, isGK, mains, recompute, ratingAt, matchRole, roleFactor, setMains, value, wageFor };
  NX.PERSONALITIES = [
    { id: 'leader', cn: '天生领袖', mods: { leadership: 25, pressure: 10 } },
    { id: 'model', cn: '职业典范', mods: { professionalism: 25, injury: -5 } },
    { id: 'ambitious', cn: '野心家', mods: { ambition: 25, loyalty: -15 } },
    { id: 'loyal', cn: '忠诚者', mods: { loyalty: 25, ambition: -10 } },
    { id: 'casual', cn: '随性派', mods: { professionalism: -20, pressure: 5 } },
    { id: 'fragile', cn: '玻璃心', mods: { pressure: -25 } },
    { id: 'bigheart', cn: '大心脏', mods: { pressure: 25 } },
    { id: 'lone', cn: '独行侠', mods: { leadership: -15, ambition: 10 } },
    { id: 'balanced', cn: '稳健型', mods: {} },
  ];
})(globalThis.NX = globalThis.NX || {});

