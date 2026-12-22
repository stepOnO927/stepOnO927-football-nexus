// NATIONAL LEGACY：国家队生涯（独立存档）。玩家领导一个国家/地区足球协会：征召（不能购买球员）、国际赛事、协会财政与支持机构任务、
// 国家足球发展科技树、青年国家队、双重国籍、国家队专属事件。俱乐部世界照常运转，球员平时在俱乐部效力。
// 赛制说明：所有国际赛事均为“架空简化赛制”（在界面上明确标注），不是对应赛事真实规则的复刻；AI 之间的国际比赛使用统计快速模拟，玩家的比赛使用完整比赛引擎。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const M = NX.M;
  // code|名称|旗帜|洲|足球人口|文化|青训|联赛|设施|实力|声望|政府预算|球迷|管理|历史荣誉
  const RAW = `
ESP|西班牙|🇪🇸|UEFA|9|9|9|9|9|88|92|8|9|8|世界杯冠军 1 次、欧洲杯冠军 4 次
FRA|法国|🇫🇷|UEFA|9|8|10|8|9|88|92|8|8|8|世界杯冠军 2 次、欧洲杯冠军 2 次
ENG|英格兰|🏴|UEFA|10|10|8|10|9|86|90|8|10|7|世界杯冠军 1 次
GER|德国|🇩🇪|UEFA|10|9|9|9|10|86|91|9|9|9|世界杯冠军 4 次、欧洲杯冠军 3 次
ITA|意大利|🇮🇹|UEFA|9|10|8|8|8|84|90|7|9|7|世界杯冠军 4 次、欧洲杯冠军 2 次
POR|葡萄牙|🇵🇹|UEFA|7|9|9|7|8|85|86|6|8|7|欧洲杯冠军 1 次
NED|荷兰|🇳🇱|UEFA|7|9|9|7|8|84|85|7|8|8|欧洲杯冠军 1 次
BEL|比利时|🇧🇪|UEFA|6|7|8|6|7|81|80|6|7|7|世界杯季军 1 次
CRO|克罗地亚|🇭🇷|UEFA|5|8|8|5|6|81|80|5|7|6|世界杯亚军 1 次
SRB|塞尔维亚|🇷🇸|UEFA|5|8|7|5|5|76|70|4|7|5|—
SUI|瑞士|🇨🇭|UEFA|6|6|7|6|8|78|72|7|6|8|—
DEN|丹麦|🇩🇰|UEFA|6|7|7|6|7|79|74|7|7|8|欧洲杯冠军 1 次
SWE|瑞典|🇸🇪|UEFA|6|7|7|6|7|75|72|7|7|7|世界杯亚军 1 次
NOR|挪威|🇳🇴|UEFA|6|6|7|6|7|76|68|8|7|7|—
AUT|奥地利|🇦🇹|UEFA|6|6|7|6|7|77|68|6|6|7|—
POL|波兰|🇵🇱|UEFA|7|7|6|6|6|75|70|5|7|6|—
TUR|土耳其|🇹🇷|UEFA|8|9|6|7|6|77|72|5|9|5|世界杯季军 1 次
SCO|苏格兰|🏴|UEFA|6|8|6|6|6|73|66|5|8|6|—
WAL|威尔士|🏴|UEFA|4|7|6|4|6|72|62|5|7|6|—
IRL|爱尔兰|🇮🇪|UEFA|5|7|6|4|6|70|60|5|7|6|—
UKR|乌克兰|🇺🇦|UEFA|6|7|7|5|5|75|66|4|7|5|—
CZE|捷克|🇨🇿|UEFA|5|7|7|5|6|74|66|5|6|6|—
ISL|冰岛|🇮🇸|UEFA|2|7|6|3|7|66|58|6|8|8|欧洲杯八强（2016）
SMR|圣马力诺|🇸🇲|UEFA|1|4|2|1|3|42|20|3|3|5|—
AND|安道尔|🇦🇩|UEFA|1|4|2|1|4|45|22|4|3|5|—
LIE|列支敦士登|🇱🇮|UEFA|1|4|3|1|5|46|22|6|3|6|—
BRA|巴西|🇧🇷|CONMEBOL|10|10|10|8|7|88|96|6|10|6|世界杯冠军 5 次
ARG|阿根廷|🇦🇷|CONMEBOL|9|10|9|7|6|88|94|5|10|6|世界杯冠军 3 次、美洲杯冠军 16 次
URU|乌拉圭|🇺🇾|CONMEBOL|5|10|8|5|5|80|82|4|9|5|世界杯冠军 2 次
COL|哥伦比亚|🇨🇴|CONMEBOL|8|9|7|6|5|79|74|4|9|5|美洲杯冠军 1 次
CHI|智利|🇨🇱|CONMEBOL|6|8|6|5|5|73|70|4|8|5|美洲杯冠军 2 次
ECU|厄瓜多尔|🇪🇨|CONMEBOL|6|8|7|5|4|75|64|3|8|5|—
PAR|巴拉圭|🇵🇾|CONMEBOL|5|8|6|4|4|72|62|3|8|5|美洲杯冠军 2 次
PER|秘鲁|🇵🇪|CONMEBOL|6|8|5|5|4|70|62|3|8|5|美洲杯冠军 2 次
USA|美国|🇺🇸|CONCACAF|9|6|8|7|10|77|74|9|7|8|—
MEX|墨西哥|🇲🇽|CONCACAF|9|9|7|7|7|76|76|6|10|6|金杯赛冠军多次
CAN|加拿大|🇨🇦|CONCACAF|6|5|7|5|8|74|62|8|6|7|—
CRC|哥斯达黎加|🇨🇷|CONCACAF|4|8|6|4|5|68|60|4|8|6|世界杯八强（2014）
JAM|牙买加|🇯🇲|CONCACAF|4|7|5|3|4|66|52|3|7|5|—
PAN|巴拿马|🇵🇦|CONCACAF|4|7|5|3|4|66|52|3|7|5|—
JPN|日本|🇯🇵|AFC|8|7|9|7|9|78|74|8|7|9|亚洲杯冠军 4 次
KOR|韩国|🇰🇷|AFC|7|8|8|6|8|76|72|7|8|7|世界杯第四名（2002）
CHN|中国|🇨🇳|AFC|10|6|5|6|8|64|58|9|9|5|亚洲杯亚军 2 次
AUS|澳大利亚|🇦🇺|AFC|6|6|7|5|8|73|64|7|6|7|亚洲杯冠军 1 次
IRN|伊朗|🇮🇷|AFC|7|9|6|5|5|74|66|4|9|5|亚洲杯冠军 3 次
KSA|沙特阿拉伯|🇸🇦|AFC|6|8|6|7|8|70|62|10|8|5|亚洲杯冠军 3 次
QAT|卡塔尔|🇶🇦|AFC|3|6|7|5|10|68|58|10|5|6|亚洲杯冠军 2 次
MAR|摩洛哥|🇲🇦|CAF|7|9|8|5|7|81|78|6|9|7|世界杯第四名（2022）
SEN|塞内加尔|🇸🇳|CAF|6|9|7|4|4|79|72|3|9|5|非洲杯冠军 1 次
EGY|埃及|🇪🇬|CAF|8|9|6|6|5|74|72|4|9|5|非洲杯冠军 7 次
NGA|尼日利亚|🇳🇬|CAF|9|9|7|4|4|76|72|3|9|4|非洲杯冠军 3 次
GHA|加纳|🇬🇭|CAF|7|9|7|4|4|73|66|3|9|5|非洲杯冠军 4 次
CIV|科特迪瓦|🇨🇮|CAF|6|9|7|4|4|77|70|3|9|5|非洲杯冠军 3 次
CMR|喀麦隆|🇨🇲|CAF|6|9|7|4|4|74|68|3|9|4|非洲杯冠军 5 次
ALG|阿尔及利亚|🇩🇿|CAF|6|8|6|5|5|75|66|5|9|5|非洲杯冠军 2 次
TUN|突尼斯|🇹🇳|CAF|5|8|6|5|5|71|60|4|8|5|非洲杯冠军 1 次
MLI|马里|🇲🇱|CAF|5|8|7|3|3|72|58|2|8|4|—
NZL|新西兰|🇳🇿|OFC|4|4|6|3|7|62|50|7|4|7|大洋洲国家杯冠军多次
FIJ|斐济|🇫🇯|OFC|3|5|3|2|3|48|30|3|6|4|—
TAH|塔希提|🇵🇫|OFC|1|5|3|2|3|46|28|3|6|4|大洋洲国家杯冠军 1 次
SOL|所罗门群岛|🇸🇧|OFC|2|6|3|2|2|47|28|2|6|4|—
`.trim().split('\n').map(l => { const a = l.split('|'); return { code: a[0], name: a[1], flag: a[2], conf: a[3], pop: +a[4], culture: +a[5], youth: +a[6], league: +a[7], facilities: +a[8], strength: +a[9], rep: +a[10], budget: +a[11], fans: +a[12], admin: +a[13], honours: a[14] }; });
  const BY = Object.fromEntries(RAW.map(n => [n.code, n]));
  const CONF_CN = { UEFA: '欧洲足联', CONMEBOL: '南美足联', CONCACAF: '中北美及加勒比足联', AFC: '亚足联', CAF: '非足联', OFC: '大洋洲足联' };
  // 原创球员的“地区”编码 → 具体国家（只在国家队存档中细分）
  const REGION_SPLIT = { SCA: ['SWE', 'NOR', 'DEN'], CRO: ['CRO', 'SRB'], GHA: ['GHA', 'CIV'] };
  const ROLES = { president: '国家足球协会主席', coach: '国家队主教练', director: '国家足球发展总监', full: '全权管理' };
  const PROJECTS = [
    ['school', '校园足球', 'grow'], ['region', '地区青训中心', 'grow'], ['academy', '国家足球学院', 'pot'], ['stadium', '国家体育场', 'home'], ['coach', '教练培养', 'pot'], ['gk', '门将专项训练', 'gk'],
    ['abroad', '海外青训合作', 'pot'], ['league', '国内联赛改革', 'dev'], ['data', '足球数据分析', 'scout'], ['grass', '草根足球项目', 'grow'], ['exchange', '青年国际交流', 'pot'], ['referee', '国内裁判培养', 'rank'],
    ['pitches', '基层球场建设', 'grow'], ['medical', '足球医疗体系', 'med'],
  ];
  const PROJ_DESC = { grow: '增加每赛季新出现的本国青年球员数量', pot: '提高本国青年球员的潜力与培养效率', home: '主场门票收入与主场优势', gk: '本国门将的潜力', dev: '本国球员每周成长速度', scout: '征召建议更准确、能看到青年球员真实潜力', rank: '国际声望与排名积分', med: '国家队集训期间的伤病概率' };
  const wk = w => w.year * 100 + w.week;
  // ---------- 资格 ----------
  function natsOf(p) { const a = [p.nat]; if (p.nat2) a.push(p.nat2); return a; }
  function eligible(w, p, code) {
    if (!p || p.retired) return false;
    if (!natsOf(p).includes(code)) return false;
    // 简化资格规则：已代表另一国家队出战过正式比赛的球员不能改投（沙盒规则可关闭）
    const caps = p.capsComp || {};
    const other = Object.keys(caps).find(k => k !== code && caps[k] > 0);
    if (other && (w.classic || w.nation) && w.nation?.rules !== 'sandbox') return false;
    return true;
  }
  function pool(w, code, opts = {}) {
    return Object.values(w.players).filter(p => eligible(w, p, code) && (!opts.maxAge || p.age <= opts.maxAge) && (opts.youth || !p.youth || p.age >= 17));
  }
  // ---------- 创建国家队存档 ----------
  function setup(w, rng, opt) {
    ensurePools(w, rng);
    const me = BY[opt.code];
    const diffK = { casual: 1.6, standard: 1.25, challenge: 1, hardcore: 0.8, sandbox: 3 }[opt.diff || 'standard'] || 1.25;
    if(!opt.combined)w.mode = 'national';
    w.nation = {
      v: 1, code: me.code, role: opt.role || 'full', rules: opt.rules || 'modern', diff: opt.diff || 'standard', diffK,
      staffAuto: { callup: opt.role === 'president', dev: opt.role === 'coach', finance: opt.role === 'coach' },
      money: Math.round((2e6 + me.budget * 1.5e6 + me.rep * 8e4) * diffK), fin: { income: {}, expense: {} }, finHist: [],
      rep: me.rep, elo: Object.fromEntries(RAW.map(n => [n.code, 1000 + n.strength * 12])),
      proj: Object.fromEntries(PROJECTS.map(([id]) => [id, { lv: 0, building: 0 }])),
      squad: [], u23: [], u20: [], u17: [], captain: null, refused: {}, retiredNT: {},
      tasks: [], tasksDone: 0, results: [], trophies: [], history: [], events: [], comps: {}, fixtures: [], youthGen: [],
      stats: { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0 },
      started: w.year,
    };
    newTasks(w, rng);
    autoCallup(w);
    scheduleSeason(w, rng);
    w.inbox.unshift({ id: 'nat0', type: 'info', y: w.year, wk: w.week, title: `欢迎就任 ${me.flag} ${me.name} ${ROLES[w.nation.role]}`, body: `协会预算 ${NX.U.money(w.nation.money)}。员工已按你的职责自动负责其他部门，可在“职责与员工”中调整。所有国际赛事均为架空简化赛制。` });
    return w.nation;
  }
  // Archive identities are distinct from generated players. Source roster ages
  // follow the existing cross-era career convention, not the fictional calendar.
  const cleanName = s => String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const clubKey = s => cleanName(String(s||'').replace(/^(?:fc|afc|cf)\.?\s+|\s+(?:fc|afc|cf)\.?$/gi,''));
  const archivePos = { G: ['GK'], D: ['CB','LB','RB','CB'], M: ['CM','CDM','CAM','CM'], A: ['ST','LW','RW','ST'] };
  const roleShape = { GK:[0,2,-2,1,-3,-4], CB:[-5,-26,-7,-12,5,4], LB:[7,-22,0,0,4,0], RB:[7,-22,0,0,4,0],
    CM:[-3,-4,6,3,-8,0], CDM:[-4,-11,5,-2,5,4], CAM:[4,4,7,6,-22,-5], ST:[5,9,-8,1,-25,4],
    LW:[9,3,0,8,-26,-5], RW:[9,3,0,8,-26,-5] };
  function ensurePools(w, rng = new NX.RNG(w.seed+':national-archive')) {
    if(w.nationalPoolVersion===1){
      if(w.nationalDepthYear!==w.year)refreshDepth(w,rng);
      return;
    }
    if(!w.nationalRegionsNormalized){
      for(const p of Object.values(w.players))if(!p.real&&p.origin!=='national'&&REGION_SPLIT[p.nat]){
        p.nat=REGION_SPLIT[p.nat][NX.hashStr(p.id+'nat')%REGION_SPLIT[p.nat].length];
        p.natCn=BY[p.nat].name;p.flag=BY[p.nat].flag;
      }
      for(const p of Object.values(w.players))if(!p.real&&!p.nat2&&p.origin!=='national'&&NX.hashStr(p.id+'dual')%100<6){
        const n=RAW[NX.hashStr(p.id+'n2')%RAW.length];if(n.code!==p.nat)p.nat2=n.code;
      }
      w.nationalRegionsNormalized=true;
    }
    const clubs=Object.values(w.clubs), existing=new Map(), realDB=new Map(NX.REAL.players.map(p=>[p.key,p]));
    const keys=(name,birth)=>[cleanName(name)+':'+birth];
    for(const p of Object.values(w.players).filter(p=>p.real)){
      const e=realDB.get(p.realKey), birth=p.archiveBirth||e?.birth||(p.era-p.age);
      for(const name of [p.latin,p.person,p.name,e?.latin])if(name)for(const key of keys(name,birth))existing.set(key,p);
    }
    for(const n of RAW){
      const era=w.settings?.era||w.year;
      const rosters=(NX.NationalArchive?.[n.code]||[]).slice().sort((a,b)=>Math.abs(a[0]-era)-Math.abs(b[0]-era)||b[0]-a[0]);
      const positionCounts={G:0,D:0,M:0,A:0};
      const primary=rosters[0];
      if(primary){
        const [year,source,rows]=primary;
        for(const [latin,cn,birth,family,posHint,caps,club,article] of rows){
          const known=[latin,cn,article].map(name=>existing.get(cleanName(name)+':'+birth)).find(Boolean);
          const index=positionCounts[family]++;
          if(known)continue;
          const pos=M.FAMILY[posHint]===family?posHint:archivePos[family][index%archivePos[family].length];
          const r=new NX.RNG('archive:'+cleanName(latin)+':'+birth+':'+year), age=year-birth;
          const target=clamp(Math.round(n.strength-6+Math.min(7,caps/10)+r.normal(0,3.6)-(age<21?2:0)-(age>33?3:0)),28,94);
          const attrs=(roleShape[pos]||roleShape.CM).map(v=>clamp(target+v+r.int(-3,3),15,99));
          // Two different real people may share a name (e.g. Emiliano Martínez).
          const person='archive:'+cleanName(article||latin)+':'+birth, key='nt-'+n.code+'-'+NX.hashStr(cleanName(latin)+':'+birth).toString(36);
          const p=NX.World.makeReal(w,r,{key,person,latin,cn,nat:n.code,birth,year,club:club||n.name,pos,alt:null,attrs,verified:true,source});
          for(let i=0;i<6&&p.ovr!==target;i++){const diff=target-p.ovr;for(const k in p.sub)p.sub[k]=clamp(p.sub[k]+diff,10,99);M.recompute(p);}
          p.pot=clamp(p.ovr+Math.max(0,25-age),p.ovr,99);p.rarity=M.rarityOf(p.ovr).id;p.maxRarity=p.rarity;p.value=M.value(p);p.wage=M.wageFor(p);
          p.archiveBirth=birth;p.nationalArchive={year,source,positionFamily:family,club:club||null};
          p.history[0].note='国家队大赛名单来源年份（跨年代存档）';
          p.natCn=n.name;p.flag=n.flag;p.origin='national-archive';p.natChoice=n.code;
          for(const name of [latin,cn,article])if(name)existing.set(cleanName(name)+':'+birth,p);
          w.realUsed ||= {};w.realUsed[person]=key;
          // Keep the user's existing squad intact. Only a known source club may
          // receive this player; unmatched historical clubs use the shared free market.
          const c=club&&clubs.find(c=>c.id!==w.userClub&&c.squad.length<30&&[c.name,c.latin,NX.REAL.CLUBS[c.realKey]?.latin].some(name=>name&&clubKey(name)===clubKey(club)));
          if(c){NX.World.signPlayer(w,p,c,rng);NX.Club.autoLineup(w,c);}
          else {p.club=null;p.contractEnd=null;w.freeAgents.push(p.id);}
        }
      }
    }
    // No mass youth generation: regens continue through normal club and national development.
    w.nationalPoolVersion=1;
    refreshDepth(w,rng);
  }
  // Select a factual tournament roster without duplicating existing people or modifying club contracts.
  function historicVersions(code){
    const own=(NX.NationalArchive?.[code]||[]).map(([year,source,rows])=>({year,source,rows}));
    const legacy=(NX.LegacyData?.versions||[]).filter(v=>v.code===code).map(v=>({year:v.year,source:v.source,rows:v.rows.map(r=>[r[0],r[1],r[2],({GK:'G',DF:'D',MF:'M',FW:'A'})[r[3]]||'M','',r[6]||0,r[4],r[5]||r[0]])}));
    return [...new Map([...legacy,...own].map(v=>[v.year+':'+v.source,v])).values()].sort((a,b)=>b.year-a.year||a.source.localeCompare(b.source));
  }
  function selectHistoric(w,year,source){
    const N=w.nation,n=N&&BY[N.code];if(!n)return {ok:false,why:'尚未执教国家队'};
    const v=historicVersions(N.code).find(x=>x.year===year&&x.source===source);if(!v||v.rows.length<11)return {ok:false,why:'档案没有足够的有效球员'};
    const known=new Map(),ids=[],counts={G:0,D:0,M:0,A:0};for(const p of Object.values(w.players).filter(p=>p.real)){const b=p.archiveBirth||(p.era-p.age);for(const k of [p.latin,p.name,p.person])if(k)known.set(cleanName(k)+':'+b,p);}
    const rng=new NX.RNG(w.seed+':historical-selection:'+N.code+':'+year);
    for(const [latin,cn,birth,family,hint,caps,club,article] of v.rows){
      if(ids.length>=26||!latin||!birth||year-birth<17||year-birth>40||!archivePos[family])continue;
      let p=[latin,cn,article].filter(Boolean).map(k=>known.get(cleanName(k)+':'+birth)).find(Boolean);
      if(p){if(!eligible(w,p,N.code)||N.retiredNT[p.id]||p.age<17||ids.includes(p.id))continue;}
      else{
        const pos=M.FAMILY[hint]===family?hint:archivePos[family][counts[family]++%archivePos[family].length];
        const age=year-birth,target=clamp(Math.round(n.strength-6+Math.min(7,(caps||0)/10)+rng.normal(0,3)-(age<21?2:0)-(age>33?3:0)),28,94);
        const attrs=(roleShape[pos]||roleShape.CM).map(v=>clamp(target+v+rng.int(-3,3),15,99));
        const person='archive:'+cleanName(article||latin)+':'+birth;
        if(w.realUsed?.[person])continue;
        p=NX.World.makeReal(w,rng,{key:'nt-hist-'+N.code+'-'+NX.hashStr(person).toString(36),person,cn:cn||latin,latin,nat:N.code,birth,year,club:club||n.name,pos,attrs,verified:true,source:v.source});
        for(let i=0;i<6&&p.ovr!==target;i++){const d=target-p.ovr;for(const k in p.sub)p.sub[k]=clamp(p.sub[k]+d,10,99);M.recompute(p);}
        p.pot=clamp(p.ovr+Math.max(0,25-age),p.ovr,99);p.value=M.value(p);p.wage=M.wageFor(p);p.archiveBirth=birth;p.nationalArchive={year,source:v.source,positionFamily:family,club:club||null};p.origin='national-archive';p.natChoice=N.code;p.natCn=n.name;p.flag=n.flag;p.contractEnd=null;w.freeAgents.push(p.id);(w.realUsed||={})[person]=p.realKey;
        for(const k of [latin,cn,article].filter(Boolean))known.set(cleanName(k)+':'+birth,p);
      }
      ids.push(p.id);
    }
    const matched=ids.length;
    for(const id of suggest(w,26))if(ids.length<26&&!ids.includes(id))ids.push(id);
    if(ids.length<11)return {ok:false,why:'现有赛季可用球员不足'};
    N.squad=ids;N.historicSelection={year,source:v.source,matched,total:ids.length};delete N.lineup;
    N.captain=bestXI(w,ids).sort((a,b)=>b.age+b.ovr/5-a.age-a.ovr/5)[0]?.id||null;
    youthAuto(w);return {ok:true,matched,total:ids.length};
  }
  function refreshDepth(w,rng){
    if(w.nationalDepthYear===w.year)return;
    const clubs=Object.values(w.clubs).filter(c=>c.id!==w.userClub);
    for(const n of RAW){
      const senior=()=>pool(w,n.code).filter(p=>p.age>=17&&!p.youth&&(p.natChoice||p.nat)===n.code);
      const required={G:2,D:5,M:4,A:4};
      for(const [family,min] of Object.entries(required)){
        const count=senior().filter(p=>M.FAMILY[p.pos]===family).length;
        for(let i=count;i<min;i++)spawnNational(w,rng,n,rng.int(19,25),false,clubs,archivePos[family][i%archivePos[family].length]);
      }
      for(let i=senior().length;i<23;i++)spawnNational(w,rng,n,rng.int(19,25),false,clubs);
    }
    w.nationalDepthYear=w.year;
    delete w._names;
  }
  function spawnNational(w, rng, n, age, youth, clubs, forcedPos) {
    const mean = clamp(n.strength - 8 - (youth ? 18 : 0) + (age >= 24 && age <= 30 ? 4 : 0), 32, 86);
    const pos = forcedPos || rng.pick(M.POS);
    const p = NX.World.genPlayer(w, rng, { pos, ovr: clamp(Math.round(rng.normal ? rng.normal(mean, 6) : mean + rng.int(-6, 6)), 30, 90), age, wonderChance: 0 });
    p.nat = n.code; p.natCn=n.name; p.flag = n.flag; p.origin = 'national';
    if (youth) { const c = rng.pick(clubs); p.club = c.id; p.youth = true; c.youth.push(p.id); p.pot = Math.max(p.pot, clamp(p.ovr + rng.int(8, 25), 40, 92)); }
    else { const lowTier = clubs.filter(c => c.squad.length < 32 && NX.Club.tierOf(w, c) >= (n.strength > 70 ? 0 : 2)); const any = clubs.filter(c => c.squad.length < 32); const c = rng.pick(lowTier.length ? lowTier : any.length ? any : [null]);
      if (c) { p.club = c.id; c.squad.push(p.id); p.contractEnd = w.year + rng.int(1, 3); p.joined = w.year; } else { p.club = null; p.contractEnd = null; w.freeAgents.push(p.id); } } // 业余/半职业球员（没有职业合同）
    return p;
  }
  // ---------- 球队实力与名单 ----------
  function bestXI(w, ids) {
    const ps = ids.map(id => w.players[id]).filter(p => p && !p.retired && !(p.injury > 0));
    const need = { G: 1, D: 4, M: 3, A: 3 }; const out = [];
    for (const f of ['G', 'D', 'M', 'A']) out.push(...ps.filter(p => M.FAMILY[p.pos] === f).sort((a, b) => b.ovr - a.ovr).slice(0, need[f]));
    return out;
  }
  function strengthOf(w, ids) { const xi = bestXI(w, ids); return xi.length ? xi.reduce((a, p) => a + p.ovr, 0) / 11 - (11 - xi.length) * 3 : 40; }
  // 按具体位置挑选（左右后卫、边锋、后腰都有人），不足时用同一位置族群补位
  const POS_NEED = [['GK', 3], ['CB', 4], ['LB', 2], ['RB', 2], ['CDM', 2], ['CM', 3], ['CAM', 2], ['LW', 2], ['RW', 2], ['ST', 3]];
  const ALT = { LB: ['LM', 'LWB', 'CB'], RB: ['RM', 'RWB', 'CB'], LW: ['LM', 'RW', 'CAM'], RW: ['RM', 'LW', 'CAM'], ST: ['CF', 'LW', 'RW'], CAM: ['CM', 'CF'], CDM: ['CM', 'CB'], CM: ['CDM', 'CAM'], CB: ['CDM'], GK: [] };
  function pickBalanced(ps, score, n) {
    const out = [];
    for (const [pos, k] of POS_NEED) {
      let got = ps.filter(p => p.pos === pos && !out.includes(p)).sort((a, b) => score(b) - score(a)).slice(0, k);
      for (const alt of ALT[pos]) { if (got.length >= k) break; got = got.concat(ps.filter(p => p.pos === alt && !out.includes(p) && !got.includes(p)).sort((a, b) => score(b) - score(a)).slice(0, k - got.length)); }
      out.push(...got);
    }
    for (const p of ps.slice().sort((a, b) => score(b) - score(a))) { if (out.length >= n) break; if (!out.includes(p)) out.push(p); }
    // 超出人数时，从“位置人数富余”的球员中去掉评分最低的（至少保留 2 名门将）
    while (out.length > n) {
      const cnt = {}; out.forEach(p => { cnt[p.pos] = (cnt[p.pos] || 0) + 1; });
      const cand = out.filter(p => (p.pos === 'GK' ? cnt.GK > 2 : cnt[p.pos] > 1)).sort((a, b) => score(a) - score(b))[0] || out.slice().sort((a, b) => score(a) - score(b))[0];
      out.splice(out.indexOf(cand), 1);
    }
    return out;
  }
  function aiSquad(w, code, n = 23) {
    if((w.classic||w.nation)&&(!w.nationalPoolVersion||w.nationalDepthYear!==w.year))ensurePools(w,new NX.RNG(w.seed+':national-depth:'+w.year));
    const ps = pool(w, code).filter(p => p.age >= 17 && NX.Club.available(w,p) && !(w.nation && w.nation.retiredNT[p.id])
      && (p.natChoice || Object.keys(p.capsComp || {}).find(k=>p.capsComp[k]>0) || p.nat) === code
      && (!w.nation || w.nation.code===code || !w.nation.squad.includes(p.id)));
    return pickBalanced(ps, p => rosterScore(p,code), n).map(p => p.id);
  }
  function rosterScore(p,code) {
    const base=BY[code]?.strength||65;
    return p.ovr+(p.real?25:0)-(p.real?0:Math.max(0,p.ovr-base)*0.65);
  }
  // 征召建议（数据分析项目越高越准确：低等级时会受“名气”干扰）
  function suggest(w, n = 26) {
    const N = w.nation; const dataLv = N.proj.data.lv;
    const ps = pool(w, N.code).filter(p => p.age >= 17 && !N.retiredNT[p.id]);
    const score = p => rosterScore(p,N.code) + (dataLv >= 2 ? 0 : (p.real ? 3 : 0)) + (p.form ? (p.form - 6.5) : 0) - (p.injury > 0 ? 100 : 0);
    return pickBalanced(ps, score, n).map(p => p.id);
  }
  function autoCallup(w) { const N = w.nation; delete N.historicSelection; N.squad = suggest(w, 26); N.captain = bestXI(w, N.squad).sort((a, b) => (b.age + b.ovr / 5) - (a.age + a.ovr / 5))[0]?.id || null; youthAuto(w); }
  function youthAuto(w) { const N = w.nation; for (const [k, a] of [['u23', 23], ['u20', 20], ['u17', 17]]) N[k] = pool(w, N.code, { youth: true, maxAge: a }).sort((x, y) => (y.pot + y.ovr) - (x.pot + x.ovr)).slice(0, 23).map(p => p.id); }
  // 征召单名球员：球员可能拒绝；受伤球员会引发俱乐部交涉；不改变俱乐部所有权
  function callUp(w, pid, rng, options={}) {
    const N = w.nation; const p = w.players[pid];
    if (!eligible(w, p, N.code)) return { ok: false, why: '该球员不具备本国国家队参赛资格' };
    if (N.squad.includes(pid)) return { ok: false, why: '已在名单中' };
    if (N.squad.length >= 26) return { ok: false, why: '大名单最多 26 人' };
    if (N.retiredNT[pid]) return { ok: false, why: '该球员已从国家队退役（可以尝试劝说复出）' };
    const r = options.approved?null:refusal(w, p, rng);
    if (r) { N.refused[pid] = { reason: r, at: wk(w) }; return { ok: false, refused: true, why: `${p.name} 拒绝了征召：${r}` }; }
    N.squad.push(pid);
    if (p.injury > 0) { const c = w.clubs[p.club]; return { ok: true, warn: `${c ? c.name : '俱乐部'} 表示 ${p.name} 有伤在身（${p.injury} 周），希望他留在俱乐部休息。强行征召会损害与该俱乐部的关系。` }; }
    return { ok: true };
  }
  const REFUSE = ['已经订好了度假酒店', '想专心在俱乐部争取首发', '和主教练理念不合', '家里正在装修，要盯着工人', '担心长途飞行影响状态', '刚刚当了爸爸'];
  function refusal(w, p, rng) {
    if (p.real || p.ovr < 60) return null;
    const N = w.nation; const n = BY[N.code];
    let pr = 0.04 + (p.ambition > 75 && N.rep < 60 ? 0.08 : 0) + (p.age >= 33 ? 0.05 : 0) - (N.rep / 1000);
    if (p.personality === 'loyal') pr -= 0.03;
    void n;
    return rng.chance(Math.max(0, pr)) ? rng.pick(REFUSE) : null;
  }
  function drop(w, pid) { const N = w.nation; N.squad = N.squad.filter(x => x !== pid); if (N.captain === pid) N.captain = null; delete N.lineup; return { ok: true }; }
  // 双重国籍：正式邮件 + 面谈介绍国家队计划（不能花钱买球员）
  function persuade(w, pid, rng, pitch = 'plan') {
    const N = w.nation; const p = w.players[pid];
    if (!p || !p.nat2 || ![p.nat, p.nat2].includes(N.code)) return { ok: false, why: '该球员没有本国参赛资格' };
    const caps = p.capsComp || {}; const other = Object.keys(caps).find(k => k !== N.code && caps[k] > 0);
    if (other && N.rules !== 'sandbox') return { ok: false, why: `已代表 ${BY[other] ? BY[other].name : other} 出战正式比赛，按简化资格规则不能改投` };
    const otherCode = p.nat === N.code ? p.nat2 : p.nat; const O = BY[otherCode] || { rep: 50, name: otherCode };
    let s = 0.45 + (N.rep - O.rep) / 120 + (pitch === 'starter' && strengthOf(w, N.squad) < p.ovr + 3 ? 0.2 : 0) + (pitch === 'family' && p.nat === N.code ? 0.15 : 0) + (p.age <= 21 ? 0.05 : 0);
    s = clamp(s, 0.05, 0.92);
    const ok = rng.chance(s);
    if (ok) { p.natChoice = N.code; return { ok: true, msg: `${p.name} 被你的国家队计划打动，决定代表 ${BY[N.code].name}！`, p: s }; }
    p.natChoice = otherCode; return { ok: false, why: `${p.name} 更倾向于代表 ${O.name}（成功率约 ${Math.round(s * 100)}%）`, p: s };
  }
  // ---------- 赛程与赛事（架空简化赛制） ----------
  const COMP = {
    wc: { name: '世界杯（架空简化：32 队，8 组，小组前二进 16 强）', short: '世界杯', prize: [30e6, 18e6, 10e6, 6e6, 3e6], rep: 10 },
    wcq: { name: '世界杯预选赛（简化：各洲单循环小组，按名额晋级）', short: '世预赛', prize: [0], rep: 3 },
    euro: { name: '欧洲杯（简化：16 队）', short: '欧洲杯', conf: 'UEFA', prize: [20e6, 12e6, 7e6, 4e6, 2e6], rep: 7 },
    copa: { name: '美洲杯（简化：8 队）', short: '美洲杯', conf: 'CONMEBOL', prize: [12e6, 7e6, 4e6, 2e6, 1e6], rep: 6 },
    asia: { name: '亚洲杯（简化：8 队）', short: '亚洲杯', conf: 'AFC', prize: [8e6, 5e6, 3e6, 1.5e6, 8e5], rep: 5 },
    afcon: { name: '非洲国家杯（简化：8 队）', short: '非洲杯', conf: 'CAF', prize: [8e6, 5e6, 3e6, 1.5e6, 8e5], rep: 5 },
    gold: { name: '中北美洲及加勒比海金杯赛（简化：6 队）', short: '金杯赛', conf: 'CONCACAF', prize: [6e6, 4e6, 2e6, 1e6, 5e5], rep: 4 },
    ofc: { name: '大洋洲国家杯（简化：4 队）', short: '大洋洲杯', conf: 'OFC', prize: [2e6, 1e6, 6e5, 3e5, 2e5], rep: 3 },
    nl: { name: '欧洲国家联赛（简化：按排名分级小组）', short: '欧国联', conf: 'UEFA', prize: [2e6], rep: 2 },
    friendly: { name: '国际友谊赛', short: '友谊赛', prize: [0], rep: 0 },
    invit: { name: 'NEXUS 国际邀请赛（原创赛事）', short: '邀请赛', prize: [3e6, 1.5e6, 8e5, 4e5], rep: 2 },
    u20: { name: 'U20 世界杯（简化快速模拟）', short: 'U20 世界杯', youth: 'u20', prize: [1e6, 5e5, 3e5, 1e5], rep: 2 },
    oly: { name: '奥运会男足（U23，简化快速模拟）', short: '奥运会', youth: 'u23', prize: [2e6, 1e6, 5e5, 2e5], rep: 3 },
  };
  const CONT = { UEFA: 'euro', CONMEBOL: 'copa', AFC: 'asia', CAF: 'afcon', CONCACAF: 'gold', OFC: 'ofc' };
  const WC_SLOTS = { UEFA: 13, CONMEBOL: 5, CAF: 5, AFC: 5, CONCACAF: 3, OFC: 1 };
  const WINDOWS = [4, 9, 14, 19, 23];
  const confOf = c => BY[c].conf;
  const isWC = y => y % 4 === 2, isCont = y => y % 4 === 0;
  function rankList(w) { const N = w.nation; return Object.entries(N.elo).filter(([c,v])=>BY[c]&&Number.isFinite(v)).sort((a, b) => b[1] - a[1]).map(([c], i) => ({ code: c, rank: i + 1, elo: Math.round(N.elo[c]) })); }
  function rankOf(w, code) { return rankList(w).find(r => r.code === code)?.rank || RAW.length; }
  // 每个赛季：国际比赛日的对手与比赛类型
  function scheduleSeason(w, rng) {
    const N = w.nation; const me = N.code; const conf = confOf(me);
    const fx = [];
    const nextWC = isWC(w.year + 1) || isWC(w.year + 2); // 预选赛在世界杯前两个赛季
    const confTeams = RAW.filter(n => n.conf === conf && n.code !== me).map(n => n.code);
    // 预选赛小组（含玩家）
    if (nextWC && !N.comps.wcq) {
      const grp = [me].concat(rng.shuffle(confTeams.slice()).slice(0, Math.min(5, confTeams.length)));
      N.comps.wcq = { id: 'wcq', teams: grp, table: Object.fromEntries(grp.map(c => [c, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }])), played: [], target: isWC(w.year + 1) ? w.year + 1 : w.year + 2 };
    }
    let oppQ = N.comps.wcq ? N.comps.wcq.teams.filter(c => c !== me) : [];
    const nl = conf === 'UEFA' && w.year % 2 === 1;
    const nlGroup = nl ? rankList(w).filter(r => confOf(r.code) === 'UEFA' && r.code !== me).sort((a, b) => Math.abs(a.rank - rankOf(w, me)) - Math.abs(b.rank - rankOf(w, me))).slice(0, 3).map(r => r.code) : [];
    if (nl) N.comps.nl = { id: 'nl', teams: [me].concat(nlGroup), table: Object.fromEntries([me].concat(nlGroup).map(c => [c, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }])) };
    let qi = 0, ni = 0;
    for (const wkN of NX.Classic.nationalWeeks(w)) for (let k = 0; k < 2; k++) {
      let comp = 'friendly', opp = null;
      if (N.comps.wcq && qi < oppQ.length * 2 && (k === 0 || wkN !== 14)) { comp = 'wcq'; opp = oppQ[qi % oppQ.length]; qi++; }
      else if (nl && ni < nlGroup.length * 2) { comp = 'nl'; opp = nlGroup[ni % nlGroup.length]; ni++; }
      if (!opp) { const nearby=RAW.filter(n=>n.code!==me&&Math.abs(n.strength-BY[me].strength)<14); opp=rng.pick(nearby.length?nearby:RAW.filter(n=>n.code!==me)).code; }
      fx.push({ key: `NT${w.year}_${wkN}_${k}`, week: wkN, k, comp, home: (qi + ni + k) % 2 === 0 ? me : opp, away: (qi + ni + k) % 2 === 0 ? opp : me, done: false });
    }
    // NEXUS 国际邀请赛：每年第 13 周（4 队单场淘汰）
    if(!w.classic)fx.push({ key: `INV${w.year}`, week: 13, comp: 'invit', home: me, away: rng.pick(RAW.filter(n => n.code !== me)).code, done: false, stage: '半决赛' });
    N.fixtures = fx;N.fixtureYear=w.year;
  }
  // 快速统计模拟（AI 之间）：泊松近似
  function quick(w, a, b, rng, homeAdv = 0.25) {
    const sa = strengthOf(w, aiSquad(w, a, 23)), sb = strengthOf(w, aiSquad(w, b, 23));
    const la = clamp(1.25 + (sa - sb) * 0.06 + homeAdv, 0.15, 4.5), lb = clamp(1.25 + (sb - sa) * 0.06, 0.15, 4.5);
    const pois = l => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= rng.next(); } while (p > L); return k - 1; };
    return [pois(la), pois(lb)];
  }
  function updElo(w, a, b, ga, gb, comp) {
    const N = w.nation; const K = { wc: 60, euro: 50, copa: 50, asia: 45, afcon: 45, gold: 40, ofc: 35, wcq: 40, nl: 30, invit: 25, friendly: 20 }[comp] || 20;
    const ea = 1 / (1 + Math.pow(10, (N.elo[b] - N.elo[a]) / 400)); const s = ga > gb ? 1 : ga === gb ? 0.5 : 0;
    const g = Math.abs(ga - gb) <= 1 ? 1 : Math.abs(ga - gb) === 2 ? 1.5 : 1.75;
    N.elo[a] += K * g * (s - ea); N.elo[b] -= K * g * (s - ea);
  }
  // 国家队“伪俱乐部”：供完整比赛引擎使用（不会写入 w.clubs，不改变任何球员的俱乐部归属）
  function teamClub(w, code, ids) {
    const n = BY[code];
    const c = { id: 'NAT_' + code, teamLanguage:w.nation?.code===code?w.nation.teamLanguage:null, name: n.name + '国家队', short: code, colors: natColors(code), squad: ids.slice(), youth: [], staff: {}, formation: '4-3-3', tactics: NX.Tactics ? NX.Tactics.fromTemplate('balanced') : {}, reputation: n.rep, facilities: { stadium: 3, training: 3, youth: 3, medical: 3, commercial: 3 } };
    const nation=w.nation?.code===code?w.nation:null;
    if(nation?.formation&&(NX.FORMATIONS[nation.formation]||validFormation(nation.customFormations?.[nation.formation])))c.formation=nation.formation;
    if(nation){c.customFormations=JSON.parse(JSON.stringify(nation.customFormations||{}));c.tacticsSaved=JSON.parse(JSON.stringify(nation.tacticsSaved||[]));c.reactPolicy=nation.reactPolicy||'balanced';}
    if(nation?.tactics)c.tactics=JSON.parse(JSON.stringify(nation.tactics));
    NX.Club.autoLineup(w,c,true);
    if(Array.isArray(nation?.lineup?.slots)&&nation.lineup.slots.length===c.lineup.slots.length){
      c.lineup={...c.lineup,...nation.lineup,slots:nation.lineup.slots.slice(),bench:Array.isArray(nation.lineup.bench)?nation.lineup.bench.slice():[]};
      NX.Club.validateLineup(w,c);
    }
    if(nation?.captain&&c.lineup.slots.includes(nation.captain))c.lineup.captain=nation.captain;
    return c;
  }
  function natColors(code) { const h = NX.hashStr(code); const pal = ['#c62828', '#1565c0', '#2e7d32', '#f9a825', '#ffffff', '#212121', '#ef6c00', '#6a1b9a', '#00838f']; return [pal[h % pal.length], pal[(h >> 4) % pal.length] === pal[h % pal.length] ? '#ffffff' : pal[(h >> 4) % pal.length]]; }
  // A national window can start with several long-term injuries and suspensions.
  // Repair the match-day roster, not the player's saved selection or club ownership.
  function matchReady(w,code,requested){
    ensurePools(w,new NX.RNG(w.seed+':national-depth:'+w.year));
    const N=w.nation, own=N?.code===code;
    const valid=p=>NX.Club.available(w,p)&&p.age>=17&&eligible(w,p,code)&&!N?.retiredNT[p.id]&&(own||!N?.squad.includes(p.id))&&
      (own||(p.natChoice||Object.keys(p.capsComp||{}).find(k=>p.capsComp[k]>0)||p.nat)===code);
    const ids=[...new Set(Array.isArray(requested)?requested:[])].filter(id=>valid(w.players[id]));
    const reserves=pool(w,code).filter(p=>valid(p)&&!ids.includes(p.id)).sort((a,b)=>rosterScore(b,code)-rosterScore(a,code));
    const gk=()=>ids.some(id=>w.players[id].pos==='GK');
    if(!gk()){
      if(ids.length>=26)ids.pop();
      const backup=reserves.find(p=>p.pos==='GK');
      if(backup)ids.push(backup.id);
    }
    for(const p of reserves){if(ids.length>=18)break;if(!ids.includes(p.id))ids.push(p.id);}
    // Only if every eligible senior is unavailable do we create emergency depth.
    const rng=new NX.RNG(w.seed+':emergency:'+w.year+':'+w.week+':'+code);
    const clubs=Object.values(w.clubs).filter(c=>c.id!==w.userClub);
    if(!gk())ids.push(spawnNational(w,rng,BY[code],rng.int(19,25),false,clubs,'GK').id);
    while(ids.length<11){
      const pos=['CB','LB','RB','CM','CDM','ST','LW','RW'][ids.length%8];
      ids.push(spawnNational(w,rng,BY[code],rng.int(19,25),false,clubs,pos).id);
    }
    delete w._names;
    return ids.slice(0,26);
  }
  function matchSpecFor(w, f, ctrlMe) {
    const N = w.nation; const me = N.code;
    const ids = c => matchReady(w,c,c === me ? N.squad : aiSquad(w, c, 23));
    const hc = teamClub(w, f.home, ids(f.home)), ac = teamClub(w, f.away, ids(f.away));
    // Default AI exploits open space against much weaker teams; custom user tactics remain authoritative.
    const gap=strengthOf(w,hc.squad)-strengthOf(w,ac.squad);
    if(gap>=20&&(f.home!==me||!N.tactics))hc.tactics=NX.Tactics.fromTemplate('vertical');
    if(gap<=-20&&(f.away!==me||!N.tactics))ac.tactics=NX.Tactics.fromTemplate('vertical');
    const own=f.home===me?hc:ac;
    if(N.training==='technical')own.tactics.tempo=Math.max(1,own.tactics.tempo-1);
    if(N.training==='recovery')own.tactics.press=Math.max(1,own.tactics.press-1);
    return { home: NX.Club.teamSpec(w, hc, 'ai', { gearCtx: { surface: 'FG', weather: 'clear' } }), away: NX.Club.teamSpec(w, ac, 'ai', { gearCtx: { surface: 'FG', weather: 'clear' } }), seed: `${w.seed}:${f.key}`, knockout: !!f.ko, neutral: !!f.neutral, rules: N.rules === 'classic' ? 'classic' : 'modern', difficulty: N.diff === 'hardcore' ? 'expert' : N.diff === 'casual' ? 'casual' : 'normal' };
  }
  // 记录一场有玩家参与的比赛结果
  function recordUser(w, f, S, rng) {
    if(f.done)return null;
    const N = w.nation; const me = N.code; const hs = S.teams[0].score, as = S.teams[1].score;
    f.done = true; f.score = [hs, as]; f.pens = S.result && S.result.pens;
    const myG = f.home === me ? hs : as, opG = f.home === me ? as : hs; const opp = f.home === me ? f.away : f.home;
    N.stats.played++; N.stats.gf += myG; N.stats.ga += opG; if (myG > opG) N.stats.won++; else if (myG === opG) N.stats.drawn++; else N.stats.lost++;
    N.results.unshift({ y: w.year, wk: w.week, comp: f.comp, opp, gf: myG, ga: opG, home: f.home === me, stage: f.stage || null, pens: f.pens || null });
    updElo(w, f.home, f.away, hs, as, f.comp);
    // 出场记录（正式比赛计入资格锁定）
    for (const ps of NX.Match.playerStats(S)) {
      const p = w.players[ps.pid], represented = ps.team === 0 ? f.home : f.away;
      if (!p || (!w.classic && represented !== me) || !(ps.st.mins > 0)) continue;
      p.caps = (p.caps || 0) + 1; p.natGoals = (p.natGoals || 0) + ps.st.goals;
      if (f.comp !== 'friendly') { p.capsComp = p.capsComp || {}; p.capsComp[represented] = (p.capsComp[represented] || 0) + 1; }
      p.fitness = clamp(Math.round(ps.stamina), 30, 100);
      p.morale = clamp((p.morale||70)+(ps.st.rating-6.5)*2,10,100);
      if(ps.st.rating>=8){p.internationalForm=Math.min(10,(p.internationalForm||0)+1);p.value=NX.M.value(p);}
      // 国家英雄：低评分球员在正式比赛中打进制胜球
      if (represented === me && ps.st.goals && p.ovr <= 55 && myG === opG + 1 && f.comp !== 'friendly') event(w, 'hero', { p });
      if (ps.injured && !(p.injury > 0)) {
        const med = represented === me ? N.proj.medical.lv : 0;
        p.injury = Math.max(1, rng.int(1, 5) - Math.floor(med / 2));
        if (represented === me || p.club === w.userClub) w.inbox.unshift({ id: 'ntinj' + f.key + p.id, type: 'info', y: w.year, wk: w.week, title: `${p.name} 在国家队比赛中受伤`, body: `预计缺席 ${p.injury} 周。所属俱乐部 ${w.clubs[p.club] ? w.clubs[p.club].name : ''} 对此表示关切。` });
      }
    }
    if (N.comps[f.comp] && N.comps[f.comp].table) tableAdd(N.comps[f.comp].table, f.home, f.away, hs, as);
    // 门票收入（主场）
    if (f.home === me) { const inc = Math.round((300000 + BY[me].fans * 80000) * (1 + N.proj.stadium.lv * 0.15) * (N.rep / 70)); fin(w, 'income', 'tickets', inc); }
    return { myG, opG, opp };
  }
  function tableAdd(T, h, a, hs, as) { for (const [c, gf, ga] of [[h, hs, as], [a, as, hs]]) { const r = T[c]; if (!r) continue; r.p++; r.gf += gf; r.ga += ga; if (gf > ga) { r.w++; r.pts += 3; } else if (gf === ga) { r.d++; r.pts++; } else r.l++; } }
  function fin(w, kind, key, amt) { const N = w.nation; N.fin[kind][key] = (N.fin[kind][key] || 0) + amt; N.money += kind === 'income' ? amt : -amt; }
  // 同小组其他 AI 比赛快速模拟
  function simGroupOthers(w, comp, rng) {
    const N = w.nation; const C = N.comps[comp]; if (!C) return;
    const others = C.teams.filter(c => c !== N.code);
    for (let i = 0; i < others.length; i++) for (let j = i + 1; j < others.length; j++) {
      const key = others[i] + '-' + others[j] + ':' + w.week; if ((C.played || (C.played = [])).includes(key)) continue;
      if (rng.chance(0.25)) { const [a, b] = quick(w, others[i], others[j], rng); tableAdd(C.table, others[i], others[j], a, b); updElo(w, others[i], others[j], a, b, comp); C.played.push(key); }
    }
  }
  // ---------- 正赛（赛季结束后进行） ----------
  function standings(T) { return Object.entries(T).sort((a, b) => b[1].pts - a[1].pts || (b[1].gf - b[1].ga) - (a[1].gf - a[1].ga) || b[1].gf - a[1].gf).map(([c, r]) => Object.assign({ code: c }, r)); }
  function qualifiedForWC(w) {
    const N = w.nation; const out = [];
    for (const [conf, k] of Object.entries(WC_SLOTS)) {
      let teams = RAW.filter(n => n.conf === conf).map(n => n.code);
      let ranked = teams.sort((a, b) => N.elo[b] - N.elo[a]);
      if (conf === confOf(N.code) && N.comps.wcq) {
        // 玩家所在小组按积分；其余名额按排名（简化）
        const st = standings(N.comps.wcq.table); const grpQ = Math.max(1, Math.round(k * st.length / teams.length));
        const fromGroup = st.slice(0, grpQ).map(r => r.code);
        ranked = fromGroup.concat(ranked.filter(c => !N.comps.wcq.teams.includes(c)));
        out.push(...ranked.slice(0, k));
      } else out.push(...ranked.slice(0, k));
    }
    return out;
  }
  function startTournament(w, id, rng) {
    const N = w.nation; const C = COMP[id];
    let teams;
    if (id === 'wc') teams = (w.year === N.started && !N.comps.wcq) ? RAW.slice().sort((a, b) => N.elo[b.code] - N.elo[a.code]).filter((n, i, arr) => arr.filter(x => x.conf === n.conf).indexOf(n) < WC_SLOTS[n.conf]).map(n => n.code) : qualifiedForWC(w);
    else { const size = { euro: 16, copa: 8, asia: 8, afcon: 8, gold: 6, ofc: 4 }[id]; teams = RAW.filter(n => n.conf === C.conf).map(n => n.code).sort((a, b) => N.elo[b] - N.elo[a]).slice(0, size); }
    const inIt = teams.includes(N.code);
    const nG = teams.length >= 16 ? teams.length / 4 : teams.length >= 8 ? 2 : 1;
    const pots = teams.slice().sort((a, b) => N.elo[b] - N.elo[a]);
    const groups = Array.from({ length: nG }, () => []); pots.forEach((c, i) => groups[Math.floor(i / nG) % 2 === 0 ? i % nG : nG - 1 - (i % nG)].push(c));
    const T = { id, name: C.name, short: C.short, teams, groups, tables: groups.map(g => Object.fromEntries(g.map(c => [c, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]))), stage: 'group', md: 0, ko: [], koRound: null, done: false, inIt, placing: null, log: [] };
    N.tournament = T;
    if (!inIt) { while (!T.done) tourStep(w, rng, null); }
    return T;
  }
  // 推进正赛一步：返回玩家需要踢的比赛（或 null 表示本步全部模拟）
  function tourNextUserMatch(w) {
    const N = w.nation, T = N.tournament; if (!T || T.done) return null;
    if (T.stage === 'group') { const gi = T.groups.findIndex(g => g.includes(N.code)); if (gi < 0) return null; const g = T.groups[gi]; const opp = roundRobin(g, T.md).find(([a, b]) => a === N.code || b === N.code); if (!opp) return null; return { key: `${T.id}${w.year}_g${T.md}`, comp: T.id, home: opp[0], away: opp[1], neutral: true, stage: `小组赛第 ${T.md + 1} 轮`, tour: true }; }
    const m = T.ko.find(([a, b]) => a === N.code || b === N.code); if (!m) return null;
    return { key: `${T.id}${w.year}_${T.koRound}`, comp: T.id, home: m[0], away: m[1], neutral: true, ko: true, stage: T.koRound, tour: true };
  }
  function roundRobin(g, md) { const n = g.length; if (n < 2) return []; const arr = g.slice(); if (n % 2) arr.push(null); const r = []; const m = arr.length; const rot = arr.slice(1); for (let k = 0; k < md % (m - 1); k++) rot.unshift(rot.pop()); const L = [arr[0]].concat(rot); for (let i = 0; i < m / 2; i++) { const a = L[i], b = L[m - 1 - i]; if (a && b) r.push([a, b]); } return r; }
  function tourStep(w, rng, userResult) {
    const N = w.nation, T = N.tournament; if (!T || T.done) return;
    if (T.stage === 'group') {
      T.groups.forEach((g, gi) => { for (const [a, b] of roundRobin(g, T.md)) { if (userResult && [a, b].includes(N.code)) { tableAdd(T.tables[gi], a, b, userResult[0], userResult[1]); continue; } const [x, y] = quick(w, a, b, rng, 0); tableAdd(T.tables[gi], a, b, x, y); updElo(w, a, b, x, y, T.id); T.log.push(`${BY[a].name} ${x}-${y} ${BY[b].name}`); } });
      T.md++;
      if (T.md >= Math.max(...T.groups.map(g => g.length - (g.length % 2 ? 0 : 1)))) {
        T.stage = 'ko';
        const adv = []; T.tables.forEach(t => adv.push(...standings(t).slice(0, T.groups.length === 1 ? Math.min(4, T.teams.length) : 2).map(r => r.code)));
        if (T.groups.length === 1 && adv.length === 3) adv.length = 2;
        if (!adv.includes(N.code) && T.inIt && !T.placing) T.placing = '小组赛出局';
        T.ko = pairKO(adv); T.koRound = koName(adv.length);
      }
      return;
    }
    const next = [];
    for (const [a, b] of T.ko) {
      let x, y, win;
      if (userResult && [a, b].includes(N.code)) { [x, y] = userResult; win = x > y ? a : x < y ? b : (userResult.pens === 0 ? a : userResult.pens === 1 ? b : (rng.chance(0.5) ? a : b)); }
      else { [x, y] = quick(w, a, b, rng, 0); win = x > y ? a : x < y ? b : (rng.chance(0.5) ? a : b); updElo(w, a, b, x, y, T.id); }
      T.log.push(`${T.koRound}：${BY[a].name} ${x}-${y} ${BY[b].name}${x === y ? '（点球）' : ''}`);
      if (T.inIt && [a, b].includes(N.code) && win !== N.code) T.placing = T.koRound === '决赛' ? '亚军' : T.koRound === '半决赛' ? '四强' : T.koRound === '四分之一决赛' ? '八强' : T.koRound + '出局';
      next.push(win);
    }
    if (next.length === 1) { T.done = true; T.champion = next[0]; if (T.inIt && next[0] === N.code) T.placing = '冠军'; finishTournament(w, T); return; }
    T.ko = pairKO(next); T.koRound = koName(next.length);
  }
  const pairKO = arr => { const o = []; for (let i = 0; i < arr.length / 2; i++) o.push([arr[i], arr[arr.length - 1 - i]]); return o; };
  const koName = n => ({ 2: '决赛', 4: '半决赛', 8: '四分之一决赛', 16: '十六强' }[n] || `${n} 强`);
  function finishTournament(w, T) {
    const N = w.nation; const C = COMP[T.id];
    const idx = { 冠军: 0, 亚军: 1, 四强: 2, 八强: 3 }[T.placing]; const prize = idx != null ? C.prize[idx] || 0 : T.inIt ? (C.prize[4] || 0) : 0;
    if (prize) fin(w, 'income', 'prize', Math.round(prize));
    if (T.inIt) { N.rep = clamp(N.rep + (T.placing === '冠军' ? C.rep : T.placing === '亚军' ? C.rep * 0.6 : T.placing === '小组赛出局' ? -1 : C.rep * 0.25), 5, 100); N.history.push({ y: w.year, comp: T.short, placing: T.placing }); if (T.placing === '冠军') N.trophies.push({ y: w.year, comp: T.short }); }
    NX.News.add(w, 'league', `${T.short} 冠军：${BY[T.champion].flag} ${BY[T.champion].name}`, T.inIt ? `${BY[N.code].name} 本届成绩：${T.placing}。` : '', {});
    if (T.inIt && T.id === 'wc' && BY[N.code].strength < 70) event(w, 'firstWC', {});
  }
  // ---------- 青年赛事（快速模拟） ----------
  function youthTournament(w, id, rng) {
    const N = w.nation; const key = COMP[id].youth;
    const mine = strengthOf(w, N[key]);
    const field = RAW.slice().sort((a, b) => N.elo[b.code] - N.elo[a.code]).slice(0, 16).map(n => n.code);
    const inIt = field.includes(N.code) || mine > 58;
    if (!inIt) return null;
    let s = mine, alive = true, round = 0; const names = ['小组赛', '十六强', '八强', '四强', '决赛'];
    while (alive && round < 5) { const opp = 55 + round * 4 + rng.int(-6, 6); alive = rng.chance(clamp(0.5 + (s - opp) * 0.04, 0.08, 0.92)); if (alive) round++; }
    const placing = round >= 5 ? '冠军' : names[round] + '出局';
    N.history.push({ y: w.year, comp: COMP[id].short, placing }); if (placing === '冠军') { N.trophies.push({ y: w.year, comp: COMP[id].short }); fin(w, 'income', 'prize', COMP[id].prize[0]); }
    return placing;
  }
  // ---------- 发展科技树 ----------
  function projCost(id, lv) { return Math.round((800000 + lv * 1200000) * (id === 'stadium' ? 3 : id === 'academy' ? 1.8 : 1)); }
  function invest(w, id) {
    const N = w.nation; const P = N.proj[id]; if (!P) return { ok: false, why: '未知项目' };
    if (P.building > 0) return { ok: false, why: '正在建设中' };
    if (P.lv >= 5) return { ok: false, why: '已达最高等级' };
    const cost = projCost(id, P.lv); if (N.money < cost) return { ok: false, why: `需要 ${NX.U.money(cost)}` };
    fin(w, 'expense', 'projects', cost);
    P.building = Math.max(1, Math.round((6 + P.lv * 4) / (N.diffK || 1)));
    return { ok: true, cost, weeks: P.building };
  }
  function devLevel(N, kind) { return PROJECTS.filter(p => p[2] === kind).reduce((a, [id]) => a + N.proj[id].lv, 0); }
  // 赛季末：本国新一代青年球员（数量与潜力由发展项目决定，没有一次性“全员 99”）
  function generateYouth(w, rng) {
    const N = w.nation; const n = BY[N.code];
    const grow = devLevel(N, 'grow'), pot = devLevel(N, 'pot'), gk = N.proj.gk.lv;
    const count = Math.round((2 + n.pop * 0.8) * (1 + grow * 0.12) * (N.diffK > 1.2 ? 1.2 : 1));
    const clubs = Object.values(w.clubs);
    const potMean = clamp(48 + n.youth * 2.5 + 18 * (1 - Math.exp(-pot / 12)) * Math.sqrt(N.diffK || 1), 45, 86); // 边际递减：持续投入有效，但不会一步到位
    const made = [];
    for (let i = 0; i < count; i++) {
      const p = spawnNational(w, rng, n, rng.int(15, 17), true, clubs);
      p.pot = clamp(Math.round(potMean + rng.int(-8, 10) + (M.FAMILY[p.pos] === 'G' ? gk * 2 : 0)), 40, 98);
      if (rng.chance(0.02 + pot * 0.004)) p.pot = Math.max(p.pot, rng.int(90, 98)); // 天才
      made.push(p.id);
    }
    N.youthGen.push({ y: w.year, n: count, potMean: Math.round(potMean), top: Math.max(...made.map(id => w.players[id].pot)) });
    return made;
  }
  // 联赛改革等：本国球员每周额外成长
  function devWeekly(w) {
    const N = w.nation; const lv = N.proj.league.lv + N.proj.coach.lv * 0.5; if (!lv) return;
    for (const p of pool(w, N.code, { youth: true })) if (p.age <= 23 && p.ovr < p.pot && NX.hashStr(p.id + w.week) % 100 < lv * 3) { const k = NX.M.mains(p)[NX.hashStr(p.id + w.year) % 6]; for (const [s] of M.SUB[k] || []) p.sub[s] = Math.min(99, p.sub[s] + 1); M.recompute(p); }
  }
  // ---------- 支持机构（1–6 星任务） ----------
  const TASKS = [
    [1, '赢得 2 场国际比赛', w => w.nation.stats.won >= (w.nation._t0w || 0) + 2, 6e5],
    [1, '举办一次社区足球活动', w => w.nation._community, 4e5],
    [2, '建设地区青训中心到 1 级', w => w.nation.proj.region.lv >= 1, 1.2e6],
    [2, '完成一次青年国际交流项目', w => w.nation.proj.exchange.lv >= 1, 1e6],
    [3, '国际排名提升 5 位', w => rankOf(w, w.nation.code) <= (w.nation._t0r || 99) - 5, 2.5e6],
    [3, '培养 3 名评分 65 以上的 U21 本国球员', w => pool(w, w.nation.code, { youth: true }).filter(p => p.age <= 21 && p.ovr >= 65).length >= 3, 2e6],
    [4, '赢得 6 场国际比赛', w => w.nation.stats.won >= (w.nation._t0w || 0) + 6, 4e6],
    [5, '进入世界杯正赛', w => w.nation.history.some(h => h.comp === '世界杯' && h.y >= (w.nation._t0y || 0)), 8e6],
    [6, '进入洲际大赛或世界杯四强', w => w.nation.history.some(h => ['冠军', '亚军', '四强'].includes(h.placing) && h.y >= (w.nation._t0y || 0) && !/U20|奥运/.test(h.comp)), 15e6],
  ];
  function newTasks(w, rng) {
    const N = w.nation; N._t0w = N.stats.won; N._t0r = rankOf(w, N.code); N._t0y = w.year;
    const lvl = clamp(Math.round(BY[N.code].strength / 18), 1, 5);
    const pool0 = TASKS.map((t, i) => i).filter(i => TASKS[i][0] <= lvl + 1);
    N.tasks = rng.shuffle(pool0).slice(0, 4).map(i => ({ i, stars: TASKS[i][0], name: TASKS[i][1], reward: Math.round(TASKS[i][3] * (N.diffK || 1)), org: ['国家体育总局', '奥林匹克委员会', '国家电力集团（赞助）', '全国彩票基金', '国际足球发展基金'][i % 5], until: w.year + 1, done: false }));
  }
  function checkTasks(w) {
    const N = w.nation; const done = [];
    for (const t of N.tasks) if (!t.done && TASKS[t.i][2](w)) { t.done = true; N.tasksDone++; fin(w, 'income', 'support', t.reward); N.rep = clamp(N.rep + t.stars * 0.5, 0, 100); done.push(t); }
    return done;
  }
  function community(w) { const N = w.nation; const cost = 150000; if (N.money < cost) return { ok: false, why: '资金不足' }; fin(w, 'expense', 'community', cost); N._community = true; return { ok: true }; }
  // ---------- 国家队专属事件（正面、幽默为主） ----------
  function event(w, kind, ctx = {}) {
    const N = w.nation; const n = BY[N.code]; let title, body;
    if (kind === 'hero') { title = `${ctx.p.name} 成为国家英雄！`; body = `评分只有 ${ctx.p.ovr} 的他在正式比赛中打进制胜球，全国社交媒体被他的名字刷屏。`; ctx.p.morale = 100; ctx.p.fame = (ctx.p.fame || 0) + 30; }
    else if (kind === 'firstWC') { title = `${n.name} 历史性闯入世界杯！`; body = '全国出现大规模庆祝活动，政府宣布增加足球发展预算。'; fin(w, 'income', 'grant', 3e6); }
    else if (kind === 'jersey') { title = '采购部门买了大量错误尺寸的球衣'; body = '所有球衣都小了两个码。队长表示“看起来更有肌肉了”。损失 €60k。'; fin(w, 'expense', 'equipment', 60000); }
    else if (kind === 'petition') { const p = ctx.p; title = `球迷请愿：征召网络红人 ${p.name}`; body = `${p.name}（评分 ${p.ovr}）的颠球视频播放量破亿，球迷发起请愿希望他入选国家队。`; }
    else if (kind === 'camp') { title = '旅行部门订错了集训地点'; body = '球队抵达后发现是一座滑雪场。好消息是球员们说这是他们最团结的一次集训。士气 +3。'; for (const id of N.squad) { const p = w.players[id]; if (p) p.morale = clamp((p.morale || 70) + 3, 0, 100); } }
    else if (kind === 'budget') { title = '国家体育机构宣布增加足球发展预算'; body = `额外拨款 ${NX.U.money(1.5e6 * N.diffK)}。`; fin(w, 'income', 'grant', 1.5e6 * N.diffK); }
    else if (kind === 'gear') { title = '国家队球员集体抱怨训练装备太差'; body = '可以在 FOOTLOOP 为国家队采购装备，或者假装没听见。'; }
    else if (kind === 'bigmove') { const p = ctx.p; title = `本国小将 ${p.name} 获得豪门合同！`; body = `${p.age} 岁的他被 ${ctx.club} 签下，全国媒体称之为“足球发展计划的成果”。`; }
    else if (kind === 'dualFight') { const p = ctx.p; title = `两国教练争夺双重国籍天才 ${p.name}`; body = `${BY[p.nat] ? BY[p.nat].name : p.nat} 与 ${BY[p.nat2] ? BY[p.nat2].name : p.nat2} 都在争取他。可以在“征召”页面向他介绍你的国家队计划。`; }
    else return;
    N.events.unshift({ y: w.year, wk: w.week, kind, title }); if (N.events.length > 60) N.events.length = 60;
    w.inbox.unshift({ id: 'ntev' + wk(w) + kind + (ctx.p ? ctx.p.id : ''), type: 'info', y: w.year, wk: w.week, title, body, pids: ctx.p ? [ctx.p.id] : [] });
  }
  function randomEvent(w, rng) {
    const N = w.nation; if (!rng.chance(0.18)) return;
    const k = rng.weighted(['jersey', 'petition', 'camp', 'budget', 'gear', 'dualFight', 'bigmove'], x => ({ jersey: 1, petition: 2, camp: 2, budget: 2, gear: 1, dualFight: 2, bigmove: 2 })[x]);
    if (k === 'petition') { const p = rng.pick(pool(w, N.code).filter(p => p.ovr < 65 && !N.squad.includes(p.id))); if (p) event(w, k, { p }); return; }
    if (k === 'dualFight') { const p = rng.pick(Object.values(w.players).filter(p => p.nat2 && [p.nat, p.nat2].includes(N.code) && p.ovr >= 65 && !p.natChoice)); if (p) event(w, k, { p }); return; }
    if (k === 'bigmove') { const p = rng.pick(pool(w, N.code).filter(p => p.age <= 21 && p.club && w.clubs[p.club] && w.clubs[p.club].reputation >= 85)); if (p) event(w, k, { p, club: w.clubs[p.club].name }); return; }
    event(w, k);
  }
  // ---------- 每周 ----------
  function weekly(w, rng) {
    const N = w.nation; if (!N) return;
    const n = BY[N.code];
    if(N.training==='language'){
      const lang=N.teamLanguage||NX.Crossroads.target({id:'NAT_'+N.code});
      for(const id of new Set(N.squad||[])){
        const p=w.players[id];if(p&&!p.retired)(p.fluency||={})[lang]=Math.min(100,NX.Crossroads.level(p,lang)+3);
      }
    }
    // 财政：政府拨款、赞助、转播（每周） / 员工、日常运营
    fin(w, 'income', 'grant', Math.round((60000 + n.budget * 30000) * N.diffK));
    fin(w, 'income', 'sponsor', Math.round(N.rep * N.rep * 6));
    fin(w, 'expense', 'staff', Math.round(40000 + n.admin * 4000));
    for (const [id, P] of Object.entries(N.proj)) if (P.building > 0) { P.building--; if (P.building === 0) { P.lv++; w.inbox.unshift({ id: 'ntproj' + id + P.lv, type: 'info', y: w.year, wk: w.week, title: `发展项目完成：${PROJECTS.find(x => x[0] === id)[1]} Lv${P.lv}`, body: PROJ_DESC[PROJECTS.find(x => x[0] === id)[2]] }); } }
    // 员工自动处理玩家不负责的部门
    if (N.staffAuto.dev) { const order = ['region', 'academy', 'school', 'coach', 'grass', 'data', 'medical', 'gk', 'league', 'exchange', 'pitches', 'abroad', 'referee', 'stadium']; for (const id of order) { if (N.money > projCost(id, N.proj[id].lv) * 2.5 && invest(w, id).ok) break; } }
    if (N.staffAuto.callup && NX.Classic.nationalWeeks(w).includes(w.week + 1)) autoCallup(w);
    // 国际比赛日：集训与差旅支出
    if (NX.Classic.nationalWeeks(w).includes(w.week)) { fin(w, 'expense', 'camp', 180000 + n.facilities * 10000); if (N.fixtures.some(f => f.week === w.week && f.away === N.code)) fin(w, 'expense', 'travel', 220000); }
    devWeekly(w);
    // 退役/复出
    for (const id of N.squad) { const p = w.players[id]; if (p && p.age >= 34 && !N.retiredNT[id] && NX.hashStr(id + w.year + w.week) % 400 === 0) { N.retiredNT[id] = w.year; N.squad = N.squad.filter(x => x !== id); w.inbox.unshift({ id: 'ntret' + id, type: 'info', y: w.year, wk: w.week, title: `${p.name} 宣布退出国家队`, body: '可以在征召页面尝试劝说他复出。' }); } }
    checkTasks(w);
    randomEvent(w, rng);
  }
  function comeback(w, pid, rng) { const N = w.nation; const p = w.players[pid]; if (!N.retiredNT[pid]) return { ok: false, why: '该球员没有退出国家队' }; if (rng.chance(0.45)) { delete N.retiredNT[pid]; return { ok: true, msg: `${p.name} 同意复出！` }; } return { ok: false, why: `${p.name} 婉拒了复出邀请` }; }
  // 赛季结束：正赛、青年赛事、青训新人、新赛程与任务
  function seasonEnd(w, rng) {
    const N = w.nation; const y = w.year;
    const res = { youth: [], tours: [] };
    if (isWC(y) && !N.tournament) res.tours.push('wc');
    if (isCont(y) && !N.tournament) res.tours.push(CONT[confOf(N.code)]);
    if (y % 2 === 1) res.u20 = youthTournament(w, 'u20', rng);
    if (y % 4 === 0) res.oly = youthTournament(w, 'oly', rng);
    res.youth = generateYouth(w, rng);
    N.finHist.push({ y, income: Object.assign({}, N.fin.income), expense: Object.assign({}, N.fin.expense), money: N.money }); N.fin = { income: {}, expense: {} };
    if (N.comps.wcq && N.comps.wcq.target <= y) delete N.comps.wcq;
    delete N.comps.nl;
    return res;
  }
  const validFormation=slots=>Array.isArray(slots)&&slots.length===11&&slots.every(s=>Array.isArray(s)&&M.POS.includes(s[0])&&Number.isFinite(s[1])&&Number.isFinite(s[2]));
  // Save recovery is idempotent; preserve valid custom lineups, intentionally empty
  // rosters, historical results, club ownership and the manager's current week.
  function repair(w, N=w.nation, active=true){
    if(!N||!BY[N.code])return;
    const array=k=>{if(!Array.isArray(N[k]))N[k]=[];};
    for(const k of ['squad','u23','u20','u17','fixtures','results','trophies','history','events','tasks','youthGen','finHist'])array(k);
    for(const k of ['elo','retiredNT','refused','comps','staffAuto','proj','stats','fin','customFormations'])if(!N[k]||typeof N[k]!=='object'||Array.isArray(N[k]))N[k]={};
    for(const n of RAW)if(!Number.isFinite(N.elo[n.code]))N.elo[n.code]=1000+n.strength*12;
    for(const [id] of PROJECTS)N.proj[id] ||= {lv:0,building:0};
    for(const k of ['played','won','drawn','lost','gf','ga'])if(!Number.isFinite(N.stats[k]))N.stats[k]=0;
    N.fin.income ||= {};N.fin.expense ||= {};
    const valid=id=>eligible(w,w.players[id],N.code)&&!N.retiredNT[id];
    const previous=N.squad.length;
    N.squad=[...new Set(N.squad)].filter(valid).slice(0,26);
    if(active&&previous>=11&&N.squad.length<11)N.squad=[...new Set([...N.squad,...suggest(w,26)])].filter(valid).slice(0,26);
    for(const k of ['u23','u20','u17'])N[k]=[...new Set(N[k])].filter(valid);
    if(!N.squad.includes(N.captain))N.captain=bestXI(w,N.squad)[0]?.id||null;
    for(const [name,slots] of Object.entries(N.customFormations))if(!validFormation(slots))delete N.customFormations[name];
    if(N.formation&&!NX.FORMATIONS[N.formation]&&!N.customFormations[N.formation])N.formation='4-3-3';
    if(N.lineup){
      if(!Array.isArray(N.lineup.slots)||N.lineup.slots.length!==11)delete N.lineup;
      else {const used=new Set();N.lineup.slots=N.lineup.slots.map(id=>N.squad.includes(id)&&!used.has(id)?(used.add(id),id):null);
        N.lineup.bench=[...new Set(Array.isArray(N.lineup.bench)?N.lineup.bench:[])].filter(id=>N.squad.includes(id)&&!used.has(id)).slice(0,9);}
    }
    if(active){
      const validFixture=f=>f&&BY[f.home]&&BY[f.away]&&f.home!==f.away&&(f.home===N.code||f.away===N.code)&&Number.isInteger(f.week)&&typeof f.key==='string';
      N.fixtures=N.fixtures.filter(validFixture);
      if((!N.fixtures.length&&(N.fixtureYear!==w.year||NX.Classic.nationalWeeks(w).some(week=>week>=w.week)))||(N.fixtures.length&&!N.fixtures.some(f=>f.key.startsWith('NT'+w.year+'_')||f.key.startsWith('INV'+w.year)))){
        if(N.comps.wcq?.target<w.year)delete N.comps.wcq;
        scheduleSeason(w,new NX.RNG(w.seed+':national-repair:'+w.year));
        // On calendar rebuild, never invent historical games before the current week.
        N.fixtures=N.fixtures.filter(f=>f.week>=w.week);
      }
    }
  }
  function newSeason(w, rng) { const N = w.nation; N.tournament = null; ensurePools(w, rng); if(N.comps.wcq?.target<w.year)delete N.comps.wcq; newTasks(w, rng); youthAuto(w); scheduleSeason(w, rng); repair(w,N); }
  NX.Nation = { repair, historicVersions, selectHistoric, RAW, BY, CONF_CN, ROLES, PROJECTS, PROJ_DESC, COMP, WINDOWS, setup, ensurePools, eligible, pool, suggest, autoCallup, youthAuto, callUp, drop, persuade, comeback, strengthOf, bestXI, aiSquad, teamClub, matchSpecFor, recordUser, quick, rankList, rankOf, scheduleSeason, simGroupOthers, standings, startTournament, tourNextUserMatch, tourStep, youthTournament, invest, projCost, devLevel, generateYouth, newTasks, checkTasks, community, event, weekly, seasonEnd, newSeason, isWC, isCont, CONT };
})(globalThis.NX = globalThis.NX || {});

