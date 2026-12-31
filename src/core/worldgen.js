// 世界生成器：基于随机种子生成独立的足球世界
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const M = NX.M;
  const SQUAD_TEMPLATE = ['GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'LB', 'LB', 'RB', 'RB', 'CDM', 'CDM', 'CM', 'CM', 'CM', 'CAM', 'LW', 'LM', 'RW', 'RM', 'ST', 'ST', 'CF'];
  const BASE = { // 位置风格偏移：[PAC,SHO,PAS,DRI,DEF,PHY]
    ST: [0, 7, -8, 0, -32, 2], CF: [-2, 4, 2, 4, -30, -4], LW: [6, -2, -3, 6, -34, -8], RW: [6, -2, -3, 6, -34, -8],
    LM: [4, -6, 2, 3, -16, -4], RM: [4, -6, 2, 3, -16, -4], CAM: [-2, 0, 6, 6, -26, -8], CM: [-4, -4, 5, 2, -4, -2],
    CDM: [-6, -14, 0, -6, 6, 4], CB: [-6, -28, -10, -16, 7, 6], LB: [4, -22, -4, -4, 2, -2], RB: [4, -22, -4, -4, 2, -2],
  };
  const AGENTS = ['Nova Sports Group', 'Helix Talent', 'Orbit Management', 'Aegis Football', 'Prime Vector', 'Stellar Agency', 'Ironclad Reps', 'Blue Comet', 'Meridian Global', 'Zenith Partners', '无经纪人'];
  const CULTURES = [['attack', '进攻至上'], ['youth', '青训为本'], ['defense', '铁血防守'], ['commerce', '商业驱动'], ['community', '社区之魂']];
  const TIERS = [
    { name: 'NEXUS 超级联赛', short: 'NPL', ovr: 77, money: 120e6, rep: 80, cap: 55000, fans: 3e6 },
    { name: 'NEXUS 甲级联赛', short: 'ND1', ovr: 69, money: 35e6, rep: 60, cap: 30000, fans: 8e5 },
    { name: 'NEXUS 乙级联赛', short: 'ND2', ovr: 62, money: 12e6, rep: 42, cap: 16000, fans: 2e5 },
    { name: 'NEXUS 丙级联赛', short: 'ND3', ovr: 55, money: 4e6, rep: 28, cap: 8000, fans: 6e4 },
  ];
  const COLORS = [['#0b3d91', '#ffd400'], ['#c8102e', '#ffffff'], ['#111111', '#33d1ff'], ['#00704a', '#ffffff'], ['#5b2c83', '#f2c14e'], ['#e35205', '#111111'], ['#1c1c3c', '#ff2e88'], ['#007a87', '#ffcf00'], ['#7a0019', '#ffcc33'], ['#203864', '#e8e8e8'], ['#0f0f0f', '#c5a572'], ['#2a9d8f', '#264653'], ['#e63946', '#1d3557'], ['#fca311', '#14213d'], ['#3a0ca3', '#4cc9f0'], ['#6a994e', '#f2e8cf']];

  function nid(w, p) { return p + (w.nextId++).toString(36); }

  function genPlayer(w, rng, o) {
    const pos = o.pos;
    const region = Object.hasOwn(NX.REGIONS,o.region) ? o.region : NX.pickRegion(rng);
    const R = NX.REGIONS[region];
    w._names ||= new Set(Object.values(w.players).map(p=>p.name+p.nat));
    let nm, guard = 0;
    do { nm = NX.makeName(rng, region); guard++; } while ((w._names || (w._names = new Set())).has(nm.full + region) && guard < 20);
    w._names.add(nm.full + region);
    const age = o.age != null ? o.age : clamp(Math.round(rng.normal(25, 4.2)), 17, 35);
    const p = {
      id: nid(w, 'p'), name: nm.full, short: nm.short || nm.full, nat: region, natCn: R.name, flag: R.flag,
      birthCity: rng.pick(R.cities), age, birthYear: w.year - age, birthDay: rng.int(1, 28), birthMonth: rng.int(1, 12),
      height: pos === 'GK' ? rng.int(185, 198) : pos === 'CB' ? rng.int(182, 196) : rng.int(168, 191),
      foot: rng.chance(0.24) ? '左' : '右', weak: rng.weighted([1, 2, 3, 4, 5], v => [1, 4, 6, 3, 0.7][v - 1]),
      pos, alt: null, sub: {}, real: false, skills: [], club: null, history: [], honors: [],
      morale: 70, form: 6.5, fitness: 100, injury: 0, contractEnd: w.year + rng.int(1, 5),
      agent: rng.pick(AGENTS), stats: { apps: 0, goals: 0, assists: 0, cs: 0, rsum: 0 }, career: { apps: 0, goals: 0, assists: 0 }, xp: {}, trainWeek: 0,
    };
    p.weight = Math.round(p.height - 105 + rng.normal(0, 5));
    const pers = rng.pick(NX.PERSONALITIES);
    p.personality = pers.id;
    const b = k => clamp(Math.round(rng.normal(55, 15) + (pers.mods[k] || 0)), 5, 99);
    p.loyalty = b('loyalty'); p.ambition = b('ambition'); p.professionalism = b('professionalism'); p.pressure = b('pressure'); p.leadership = b('leadership');
    p.injuryProne = clamp(Math.round(rng.normal(30, 15) + (pers.mods.injury || 0)), 2, 95);
    // 属性：位置风格 + 一项突出 + 一项短板（避免同步拉高）
    const ordinary=!!(w.classic||w.settings?.classic)&&w.settings?.mode!=='sandbox'&&!o.elite;
    const ceiling=ordinary?(NX.ArchiveMarket?.potential(w,p)||90):99;
    const target=clamp(o.ovr,35,ordinary?Math.min(92,ceiling):99);
    let vals;
    if (pos === 'GK') {
      vals = [0, 0, 0, 0, 0, 0].map(() => target + rng.normal(0, 4));
      vals[rng.int(0, 5)] += rng.float(4, 10); vals[rng.int(4, 5)] -= rng.float(4, 12);
    } else {
      vals = BASE[pos].map(off => target + off + rng.normal(0, 5));
      const spike = rng.int(0, 5), dip = rng.int(0, 5);
      vals[spike] += rng.float(5, 14); if (dip !== spike) vals[dip] -= rng.float(5, 14);
    }
    p.cap = 99;
    M.setMains(p, vals.map(v => clamp(v, 15, 99)), rng);
    // 迭代校正至目标评分
    for (let i = 0; i < 8 && Math.abs(p.ovr - target) > 0; i++) {
      const d = target - p.ovr;
      for (const k in p.sub) p.sub[k] = clamp(p.sub[k] + d, 10, 99);
      M.recompute(p);
    }
    const alts = { CB: ['CDM', 'RB', 'LB'], LB: ['LM', 'CB'], RB: ['RM', 'CB'], CDM: ['CM', 'CB'], CM: ['CDM', 'CAM'], CAM: ['CM', 'CF'], LM: ['LW', 'LB'], RM: ['RW', 'RB'], LW: ['LM', 'ST'], RW: ['RM', 'ST'], ST: ['CF'], CF: ['ST', 'CAM'] };
    if (pos !== 'GK' && rng.chance(0.55)) p.alt = rng.pick(alts[pos]);
    // 潜力
    const growRoom = Math.max(0, 27 - age);
    let pot = p.ovr + growRoom * rng.float(0.4, 2.4) + rng.normal(0, 2);
    if (age <= 21 && rng.chance((o.wonderChance ?? 0.025)*(ordinary?.4:1))) pot = rng.int(90, 99);
    p.pot=clamp(Math.round(Math.max(pot,p.ovr)),p.ovr,Math.max(p.ovr,ceiling));if(ordinary)p.originalBalance=1;
    p.rarity = M.rarityOf(p.ovr).id; p.maxRarity = p.rarity;
    p.skills = NX.Skills.genFor(p, rng);
    if (age <= 20 && rng.chance(0.08) && !p.skills.length) p.hiddenSkill = rng.pick(Object.values(NX.Skills.DEFS).filter(d => d.original && d.roles.includes(M.FAMILY[pos]))).id;
    p.growth = rng.weighted(['normal', 'early', 'late', 'steady'], g => ({ normal: 6, early: 2, late: 2, steady: 2 }[g]));
    p.value = M.value(p); p.wage = M.wageFor(p);
    w.players[p.id] = p;
    return p;
  }

  function makeReal(w, rng, e) {
    const age = e.year - e.birth;
    const nat = NX.REAL.NAT[e.nat] || [e.nat, '🏳️'];
    const p = {
      id: nid(w, 'r'), name: e.cn, latin: e.latin, short: e.cn, nat: e.nat, natCn: nat[0], flag: nat[1], birthCity: null,
      age, birthYear: w.year - age, height: null, weight: null, foot: null, weak: null,
      pos: e.pos, alt: e.alt, sub: {}, real: true, realKey: e.key, person: e.person, era: e.year, eraClub: e.club, verified: e.verified, source: e.source,
      skills: [], club: null, history: [{ year: e.year, club: NX.ClubArchive.club(e.club,e.year)?.name || (NX.REAL.CLUBS[e.club] || {}).name || NX.REAL.OTHER[e.club] || e.club, note: '年代版本来源赛季' }], honors: [],
      morale: 75, form: 7, fitness: 100, injury: 0, contractEnd: w.year + rng.int(1, 4), agent: rng.pick(AGENTS),
      stats: { apps: 0, goals: 0, assists: 0, cs: 0, rsum: 0 }, career: { apps: 0, goals: 0, assists: 0 }, xp: {}, trainWeek: 0,
    };
    const pr = new NX.RNG('real:' + e.key);
    const pers = pr.pick(NX.PERSONALITIES); p.personality = pers.id;
    const b = k => clamp(Math.round(pr.normal(65, 12) + (pers.mods[k] || 0)), 10, 99);
    p.loyalty = b('loyalty'); p.ambition = b('ambition'); p.professionalism = b('professionalism'); p.pressure = b('pressure'); p.leadership = b('leadership');
    p.injuryProne = clamp(Math.round(pr.normal(28, 12)), 2, 90);
    p.cap = 99;
    M.setMains(p, e.attrs, pr);
    p.pot = clamp(age < 26 ? p.ovr + Math.round((26 - age) * 1.2) : p.ovr, p.ovr, 99);
    p.rarity = M.rarityOf(p.ovr).id; p.maxRarity = p.rarity;
    if (e.skill) p.skills.push(e.skill);
    else p.skills = NX.Skills.genFor(p, pr);
    p.growth = 'steady';
    p.archiveBirth=e.birth;
    p.value = M.value(p); p.wage = M.wageFor(p);
    w.players[p.id] = p;
    return p;
  }

  function genStaff(w, rng, role, level, real) {
    const region = real ? null : NX.pickRegion(rng);
    const nm = real ? { full: real.cn } : NX.makeName(rng, region);
    const age = real ? 50 : rng.int(32, 66);
    const at = () => clamp(Math.round(rng.normal(level, 9)), 15, 99);
    const s = { id: nid(w, 's'), name: nm.full, latin: real ? real.latin : null, nat: real ? real.nat : region, flag: real ? (NX.REAL.NAT[real.nat] || [0, '🏳️'])[1] : NX.REGIONS[region].flag,
      age, role, attrs: { pro: at(), mgmt: at(), comm: at(), judge: at(), exp: clamp(Math.round((age - 30) * 2 + rng.normal(level - 20, 8)), 10, 99), ethic: at() },
      club: null, real: !!real, skill: real ? real.skill : null, loyalty: rng.int(30, 90), ambition: rng.int(20, 95), satisfaction: 70, contractEnd: w.year + rng.int(1, 4) };
    if (real) { s.attrs = { pro: 92, mgmt: 88, comm: 86, judge: 92, exp: 90, ethic: 86 }; }
    if (!real && level >= 70 && rng.chance(0.12)) s.skill = rng.pick(Object.keys(NX.MGR_SKILLS));
    s.rating = NX.Club.staffRating(s);
    s.wage = Math.round(800 * Math.pow(1.06, s.rating - 40) / 100) * 100;
    w.staff[s.id] = s;
    return s;
  }

  function genClub(w, rng, tierIdx, o = {}) {
    const T = TIERS[tierIdx];
    const region = o.region || NX.pickRegion(rng);
    const R = NX.REGIONS[region];
    const city = o.city || rng.pick(R.cities);
    let name = o.name;
    if (!name) {
      let g = 0;
      do {
        const cityU = city.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        name = rng.chance(0.5) ? `${rng.pick(NX.CLUB_WORDS.prefix)} ${cityU} ${rng.chance(0.5) ? rng.pick(NX.CLUB_WORDS.suffix) : ''}`.trim() : `${cityU} ${rng.pick(NX.CLUB_WORDS.suffix)}`;
        if (/[一-龥]/.test(city)) name = `${city}${rng.pick(['泰坦', '星辰', '雷霆', '巨龙', '量子', '极光'])}${rng.pick(['FC', '俱乐部'])}`;
        g++;
      } while (((w._clubNames || (w._clubNames = new Set())).has(name)||NX.Elite?.nameTaken(w,name)) && g < 64);
      let suffix=2,base=name;while((w._clubNames||new Set()).has(name)||NX.Elite?.nameTaken(w,name))name=base+' '+suffix++;
    }
    w._clubNames.add(name);
    const colors = o.colors || rng.pick(COLORS);
    const words = name.replace(/[^A-Za-z一-龥 ]/g, '').split(' ').filter(Boolean);
    const short = o.short || (words.length >= 2 ? words.slice(0, 3).map(x => x[0]).join('') : name.slice(0, 3)).toUpperCase();
    const c = {
      id: nid(w, 'c'), name, short, real: false, country: region, flag: R.flag, city, colors,
      stadium: o.stadium || `${city} ${rng.pick(['Arena', 'Dome', 'Park', 'Stadium', 'Nexus Field', 'Coliseum'])}`,
      capacity: Math.round(T.cap * rng.float(0.7, 1.3) / 500) * 500, money: Math.round(T.money * rng.float(0.6, 1.4)), debt: 0,
      reputation: clamp(Math.round(T.rep + rng.normal(0, 6)), 5, 99), fans: Math.round(T.fans * rng.float(0.5, 1.5)),
      culture: o.culture || rng.pick(CULTURES)[0], style: o.style || rng.pick(['balanced', 'tikitaka', 'counter', 'highpress', 'lowblock', 'totalfootball']),
      founded: rng.int(1880, 2010), squad: [], youth: [], staff: {}, facilities: { stadium: 1 + (3 - tierIdx > 0 ? 3 - tierIdx : 0), training: 4 - Math.min(3, tierIdx), youth: 3 - Math.min(2, tierIdx), medical: 3 - Math.min(2, tierIdx), commercial: 3 - Math.min(2, tierIdx) },
      league: null, titles: 0, cups: 0, seasons: [], rivals: [], ticketPrice: [60, 35, 22, 14][tierIdx], sponsor: null,
      fin: { week: [], season: { income: {}, expense: {} } }, tacticsSaved: [], level: T.ovr,
    };
    c.formation = rng.pick(['4-3-3', '4-4-2', '4-2-3-1', '4-1-4-1', '3-5-2', '3-4-3', '5-3-2', '4-2-2-2', '4-3-1-2']);
    c.tactics = NX.Tactics.fromTemplate(c.style);
    w.clubs[c.id] = c;
    return c;
  }

  function fillSquad(w, rng, c, level, ageBias = 0) {
    const have = c.squad.map(id => w.players[id].pos);
    const need = SQUAD_TEMPLATE.slice();
    for (const p of have) { const i = need.indexOf(p); if (i >= 0) need.splice(i, 1); }
    const targetSize = 23;
    while (c.squad.length < targetSize && need.length) {
      const pos = need.shift();
      // 年龄结构：小年轻（17–21）、巅峰期（22–29）、经验型（30–33）与老炮（34–37）同时存在
      const u = rng.next() - ageBias * 0.02;
      const age = u < 0.27 ? rng.int(17, 21) : u < 0.74 ? rng.int(22, 29) : u < 0.93 ? rng.int(30, 33) : rng.int(34, 37);
      const ageAdj = age <= 19 ? -6 : age <= 21 ? -3 : age <= 29 ? 1.5 : age <= 33 ? 0 : -2; // 巅峰期能力最高，小年轻潜力高
      const ovr = Math.round(level + ageAdj + rng.normal(0, 4.5) - (c.squad.length > 15 ? 4 : 0));
      const p = genPlayer(w, rng, { pos, ovr, age,elite:!!c.eliteAI, region: rng.chance(0.55) ? c.country : null });
      signPlayer(w, p, c, rng);
    }
  }
  function signPlayer(w, p, c, rng) {
    p.club = c.id; if (!c.squad.includes(p.id)) c.squad.push(p.id);NX.Elite?.tag(w,p,c);
    p.joined = w.year;
    if (rng) p.contractEnd = w.year + rng.int(1, 5);
  }
  function genYouth(w, rng, c, n, quality) {
    for (let i = 0; i < n; i++) {
      const pos = rng.pick(SQUAD_TEMPLATE);
      const age = rng.int(14, 18);
      const ovr = clamp(Math.round(quality - 18 + rng.normal(0, 5) + (age - 14) * 2.5), 30, 70);
      const p = genPlayer(w, rng, { pos, ovr, age,elite:!!c.eliteAI, region: rng.chance(0.7) ? c.country : null, wonderChance: 0.02 + (c.facilities.youth - 1) * 0.012 });
      p.club = c.id; p.youth = true; p.level = age <= 15 ? 'U15' : age <= 16 ? 'U17' : 'U19';
      p.potScout = NX.Youth.scoutRange(p, 40, rng);
      p.wage = 300; p.contractEnd = w.year + 3;
      c.youth.push(p.id);NX.Elite?.tag(w,p,c);
    }
  }

  function create(opts) {
    const seed = String(opts.seed || Date.now());
    const rng = new NX.RNG(seed);
    const year = opts.year || 2026;
    const S = Object.assign({ mode: 'random', difficulty: 'normal', moneyMult: 1, allowMultiEra: false, transferLimit: true, worldScale: 1 }, opts.settings || {});
    const w = { version: NX.VERSION, saveVersion: NX.SAVE_VERSION, seed, name: opts.name || ('NEXUS WORLD ' + seed), created: opts.now || 0, year, week: 0, settings: S, nextId: 1,
      players: {}, clubs: {}, staff: {}, referees: {}, leagues: [], cup: null, freeAgents: [], staffFree: [], userClub: null,
      news: [], history: { seasons: [], records: { biggestWin: null, topScorerSeason: null, mostExpensive: null }, transfers: [], statues: [], retiredShirts: [], legends: [] },
      bonds: {}, fixtures: [], inbox: [], events: [], realUsed: {}, _names: new Set(), _clubNames: new Set() };
    // ---- 真实俱乐部 ----
    const spanish = S.pyramid === 'spain';
    const realCatalog = S.classic && S.mode !== 'sandbox' ? NX.ClubArchive.clubs : NX.REAL.CLUBS;
    const realOrder = Object.keys(realCatalog).filter(key => !spanish || realCatalog[key].country === 'ESP');
    let userRealKey = S.mode === 'real' ? S.realClub : null;
    if (userRealKey && !realOrder.includes(userRealKey)) {
      const requested=NX.ClubArchive.club(userRealKey,S.realEra);
      if(requested&&(!spanish||requested.country==='ESP'))realOrder.push(userRealKey);
      else userRealKey=realOrder[0];
    }
    if (userRealKey) { realOrder.splice(realOrder.indexOf(userRealKey), 1); realOrder.unshift(userRealKey); }
    const realClubs = [];
    const usedNames = new Set();
    const claimReal=e=>{
      const alias=String(e.latin||e.cn).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')+':'+e.birth+':'+e.nat;
      if(!S.allowMultiEra&&(w.realUsed[e.person]||usedNames.has(alias)))return false;
      w.realUsed[e.person]=e.key;usedNames.add(alias);return true;
    };
    for (const key of realOrder) {
      const RC = key === userRealKey ? NX.ClubArchive.club(key,S.realEra) : S.classic ? NX.ClubArchive.nearest(key,year) : NX.REAL.CLUBS[key];
      const c = genClub(w, rng.fork('rc' + key), 0, { name: RC.name, short: key, region: RC.country in NX.REGIONS ? RC.country : 'ESP', city: RC.city, colors: RC.colors, stadium: RC.stadium, style: RC.template });
      c.real = true; c.realKey = key; c.era = RC.era; c.mixedHistory=!!RC.mixed; c.rosterSimulated=!!RC.identityOnly; c.latin = RC.latin; c.formation = RC.formation; c.reputation = 90 + rng.int(0, 8); c.fans = rng.int(8e6, 2e7); c.money = Math.round(rng.float(80e6, 200e6)); c.capacity = rng.int(55, 90) * 1000;
      c.country=RC.country;
      if(RC.archive){c.reputation=clamp(RC.level+rng.int(-3,6),35,95);c.money=Math.round((RC.level-45)*2e6);c.fans=Math.round((RC.level-45)*140000);c.archiveLevel=RC.level;}
      c.flag = NX.Nation.BY[RC.country]?.flag || (NX.REAL.NAT[RC.country] || ['', '🏳️'])[1];
      c.facilities = { stadium: 5, training: 4, youth: 4, medical: 4, commercial: 4 };
      const roster = NX.ClubArchive.activeRoster(key,RC.era);
      for (const e of roster) {
        if (!claimReal(e)) continue;
        signPlayer(w, makeReal(w, rng, e), c, rng);
      }
      realClubs.push(c);
    }
    // ---- 原创俱乐部 ----
    const leagueClubs = [[], [], [], []];
    const tier1Orig = Math.max(S.classic ? 1 : 0, 14 - realClubs.length);
    realClubs.forEach(c => leagueClubs[0].push(c));
    // Classic.install fills domestic leagues itself. Avoid creating dozens of
    // duplicate background clubs before the historical clubs are placed.
    const counts = [tier1Orig, S.classic?6:14, S.classic?6:14, S.classic?6:14];
    for (let t = 0; t < 4; t++) for (let i = 0; i < counts[t]; i++) leagueClubs[t].push(genClub(w, rng, t, spanish ? { region: 'ESP' } : {}));
    // ---- 开局方式 ----
    let user = null;
    if (S.mode === 'real') user = realClubs[0];
    else if (S.mode === 'scratch') {
      const t = clamp(S.startTier != null ? S.startTier : 3, 0, 3);
      const victimIdx = leagueClubs[t].findIndex(c => !c.real);
      const old = leagueClubs[t][victimIdx]; delete w.clubs[old.id];
      const cu = S.custom || {};
      user = genClub(w, rng, t, { name: cu.name || 'NEXUS GENESIS FC', short: cu.short, region: spanish ? 'ESP' : cu.region || 'ENG', city: cu.city, colors: cu.colors, stadium: cu.stadium, culture: cu.culture, style: cu.style });
      if (cu.money) user.money = cu.money;
      leagueClubs[t][victimIdx] = user;
    } else if (S.mode === 'fallen') { user = leagueClubs[1][0]; user.reputation = 82; user.fans = 2.5e6; user.debt = 60e6; user.money = 3e6; user.ageBias = 5; user.capacity = 52000; user.facilities.stadium = 4; }
    else if (S.mode === 'capital') { user = leagueClubs[2][0]; user.money = 320e6; user.reputation = 25; user.fans = 30000; }
    else if (S.mode === 'youth') { user = leagueClubs[2][1]; user.facilities.youth = 5; user.money = 6e6; user.youthBoost = true; }
    else if (S.mode === 'sandbox') { const t = clamp(S.startTier != null ? S.startTier : 1, 0, 3); user = leagueClubs[t][leagueClubs[t].length - 1]; }
    else { const all = leagueClubs.flat(); user = all[rng.int(0, all.length - 1)]; }
    w.userClub = user.id;
    // ---- 额外传奇年代版本：分配给顶级原创俱乐部或进入自由市场 ----
    const activeEras = Object.fromEntries(realClubs.map(c => [c.realKey, c.era]));
    const extras = NX.REAL.players.filter(e => activeEras[e.club] !== e.year);
    if (S.era) extras.sort((a, b) => Math.abs(a.year - S.era) - Math.abs(b.year - S.era)); // 年代偏好：同一人物优先使用最接近该年代的版本
    const homes = leagueClubs[0].filter(c => !c.real).concat(leagueClubs[1].filter(c => !c.real).slice(0, 4));
    for (const e of extras) {
      if (!claimReal(e)) continue;
      const p = makeReal(w, rng, e);
      if (rng.chance(0.6) && homes.length) { const c = rng.pick(homes); if (c.squad.length < 25) { signPlayer(w, p, c, rng); continue; } }
      w.freeAgents.push(p.id); p.contractEnd = null;
    }
    // ---- 填充阵容 ----
    leagueClubs.forEach((arr, t) => arr.forEach(c => {
      let lvl = TIERS[t].ovr * (S.mode === 'sandbox' && S.levelMult ? S.levelMult : 1);
      if (c.real) lvl = c.archiveLevel || 74;
      fillSquad(w, rng, c, lvl, c.ageBias || (S.mode === 'sandbox' ? S.ageShift || 0 : 0));
      genYouth(w, rng, c, c.youthBoost ? 14 : 6, TIERS[t].ovr - (c.youthBoost ? -6 : 0));
      if (c.money) c.money = Math.round(c.money * (c === user ? S.moneyMult * (NX.Diff ? (NX.Diff.PRESETS[S.diffPreset || 'standard'] || NX.Diff.PRESETS.standard).startFunds : 1) : 1));
    }));
    // ---- 自由球员 ----
    const fa = Math.round(520 * (S.worldScale || 1));
    for (let i = 0; i < fa; i++) {
      const pos = rng.pick(SQUAD_TEMPLATE);
      const u = rng.next(), age = u < 0.3 ? rng.int(17, 21) : u < 0.72 ? rng.int(22, 29) : u < 0.92 ? rng.int(30, 33) : rng.int(34, 37);
      const p = genPlayer(w, rng, { pos, ovr: Math.round(rng.normal(58, 9) + (age <= 20 ? -5 : age <= 29 ? 1 : -1)), age });
      p.contractEnd = null; w.freeAgents.push(p.id);
    }
    // ---- 管理人员 ----
    const ROLES = NX.Club.STAFF_ROLES;
    for (const c of Object.values(w.clubs)) {
      const lvl = c.real ? 76 : TIERS[leagueClubs.findIndex(a => a.includes(c))].ovr;
      for (const r of ROLES) {
        let s;
        if (r.id === 'head' && c.real && NX.ClubArchive.club(c.realKey,c.era)?.coach) { const RC = NX.ClubArchive.club(c.realKey,c.era); s = genStaff(w, rng, 'head', 90, { cn: RC.coachCn, latin: RC.coach, nat: RC.country, skill: RC.coachSkill }); }
        else s = genStaff(w, rng, r.id, lvl);
        s.club = c.id; c.staff[r.id] = s.id;
      }
    }
    for (let i = 0; i < 90; i++) { const s = genStaff(w, rng, rng.pick(ROLES).id, rng.int(40, 80)); w.staffFree.push(s.id); }
    // ---- 裁判 ----
    for (let i = 0; i < 40; i++) {
      const region = NX.pickRegion(rng); const nm = NX.makeName(rng, region);
      const r = { id: nid(w, 'f'), name: nm.full, flag: NX.REGIONS[region].flag, strict: rng.int(25, 95), pro: rng.int(40, 95), integrity: rng.int(40, 99), judge: rng.int(40, 95), rules: rng.int(45, 96), obs: rng.int(40, 96), calm: rng.int(35, 96), persona: rng.pick(['冷静', '强势', '宽松', '严苛', '经验派']) };
      w.referees[r.id] = r;
    }
    // ---- 联赛 ----
    leagueClubs.forEach((arr, t) => {
      const names = ['西甲 · NEXUS', '西乙 · NEXUS', '西班牙第三级', '西班牙第四级'];
      const L = { id: 'L' + t, tier: t, name: spanish ? names[t] : TIERS[t].name, short: TIERS[t].short, clubs: arr.map(c => c.id) };
      arr.forEach(c => { c.league = L.id; });
      w.leagues.push(L);
    });
    // 宿敌
    for (const L of w.leagues) {
      const cs = L.clubs.map(id => w.clubs[id]);
      for (const c of cs) {
        const same = cs.filter(o => o !== c && o.city === c.city);
        const rv = same.length ? same[0] : rng.pick(cs.filter(o => o !== c));
        if (!c.rivals.includes(rv.id)) c.rivals.push(rv.id);
        if (!rv.rivals.includes(c.id)) rv.rivals.push(c.id);
      }
    }
    if (NX.Talent) NX.Talent.seed(w, rng); // 全球人才市场初始供给
    if (NX.Gear) { NX.Gear.init(w); NX.Gear.seedStarter(w); } // 开局装备：每名本队球员一双学院级球鞋
    for (const c of Object.values(w.clubs)) { NX.Club.autoLineup(w, c); NX.Club.assignSponsor(w, c, rng); }
    w.rngState = rng.s;
    delete w._names; delete w._clubNames;
    if(S.classic && S.mode!=='sandbox') NX.Classic.install(w);
    if(w.classic) NX.ArchiveMarket.seed(w);
    NX.Season.init(w);
    NX.LivingWorld.init(w);
    if(w.mode!=='national'){NX.Empire.initProfile(w);NX.Empire.initGroup(w);NX.World2.initCollect(w);NX.Boss.state(w);}
    NX.News.add(w, 'world', `新的足球世界诞生：${w.name}`, `随机种子 ${seed}。${w.leagues.length} 个联赛、${Object.keys(w.clubs).length} 家俱乐部已开始运转。你执掌 ${user.name}。`);
    NX.Glory?.seed(w);
    return w;
  }
  function rngOf(w) { const r = new NX.RNG(1); r.s = w.rngState >>> 0; return { r, save: () => { w.rngState = r.s; } }; }
  NX.World = { create, genPlayer, makeReal, genStaff, genClub, genYouth, fillSquad, signPlayer, TIERS, SQUAD_TEMPLATE, AGENTS, CULTURES, rngOf, nid };
})(globalThis.NX = globalThis.NX || {});

