// 把抓取的维基百科 / Wikidata 原始数据（data/history/raw.json.gz）整理成游戏使用的紧凑历史数据库 src/data/history_db.js。
// 只保留 1995 年及以后的赛季版本。记录来源页面标题，供界面显示“资料来源”。
const fs = require('fs'), zlib = require('zlib');
const NX = require('../tests/load.js');
const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('data/history/raw.json.gz')));
const N = NX.Nations;
const ALIAS = { SPA: 'ESP', NGR: 'NGA', FRY: 'YUG', ROM: 'ROU', SLO: 'SVN', JAP: 'JPN', PRC: 'CHN', CHE: 'SUI', SWI: 'SUI', DEU: 'GER', HRV: 'CRO', PRT: 'POR', NLD: 'NED', CHL: 'CHI', PRY: 'PAR', SER: 'SRB', DRC: 'COD', ZAIRE: 'COD', BRASIL: 'BRA', KVX: 'KOS', LAT: 'LVA', BUR: 'BFA', MNE: 'MNE', 'FR YUGOSLAVIA': 'YUG', 'BA\'ATHIST SYRIA': 'SYR' };
const byUpper = {}; for (const n of N.LIST) { byUpper[n.en.toUpperCase()] = n.code; byUpper[n.code] = n.code; }
for (const [k, v] of Object.entries(N.BY_EN)) if (v) byUpper[k.toUpperCase()] = v.code;
const natOf = s => { if (!s) return ''; const u = String(s).trim().toUpperCase(); return ALIAS[u] || byUpper[u] || (u.length === 3 ? u : ''); };
const ROLE = { Q201330: 'GK', Q268258: 'CB', Q90173132: 'FB', Q336286: 'DF', Q18691898: 'DM', Q193592: 'MF', Q11681748: 'AM', Q90326494: 'AM', Q6008848: 'CM', Q8025128: 'W', Q280658: 'FW', Q9731197: 'SS', Q1489923: 'CB' };
const photos = new Set(fs.existsSync('data/history/photo_people.json') ? JSON.parse(fs.readFileSync('data/history/photo_people.json', 'utf8')).map(x => x.id) : []);
const pid = link => 'h' + (NX.hashStr(link) >>> 0).toString(36);
// 维基数据中文标签有时只有繁体 / 港澳译名：把音译常用繁体字转成简体（不改变译名本身）
const T2S = Object.fromEntries('傑杰 簡简 爾尔 羅罗 維维 馬马 亞亚 蘭兰 達达 薩萨 納纳 華华 頓顿 倫伦 衛卫 賓宾 蘇苏 諾诺 遜逊 麗丽 費费 賴赖 區区 鄧邓 騰腾 爾尔 歐欧 斯斯 迪迪 貝贝 爾尔 恩恩 爾尔 雷雷 奧奥 爾尔 伊伊 爾尔 戈戈 爾尔 爾尔 頓顿 爾尔 盧卢 爾尔 爾尔 爾尔 爾尔 哥哥 爾尔 錫锡 鮑鲍 爾尔 爾尔 爾尔 寧宁 爾尔 齊齐 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 澤泽 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 葉叶 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 瓊琼 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 紹绍 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 魯鲁 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔 爾尔'.split(' ').filter(x => x.length === 2).map(x => [x[0], x[1]]));
const T2S_MORE = { '舍': '舍', '濟': '济', '龍': '龙', '鳳': '凤', '黃': '黄', '張': '张', '陳': '陈', '劉': '刘', '楊': '杨', '趙': '赵', '吳': '吴', '鄭': '郑', '謝': '谢', '韓': '韩', '馮': '冯', '鄒': '邹', '蔣': '蒋', '許': '许', '孫': '孙', '錢': '钱', '譚': '谭', '鍾': '钟', '萊': '莱', '蓋': '盖', '條': '条', '餘': '余', '圖': '图', '邁': '迈', '爾': '尔', '揚': '扬', '藍': '蓝', '勞': '劳', '倫': '伦', '迪': '迪', '濱': '滨', '溫': '温', '戴': '戴', '霍': '霍', '殷': '殷', '鷹': '鹰', '帥': '帅', '紐': '纽', '綸': '纶', '緒': '绪', '線': '线', '經': '经', '練': '练', '絲': '丝', '畢': '毕', '奧': '奥', '圖': '图', '麥': '麦', '樂': '乐', '慕': '慕', '舒': '舒', '湯': '汤', '貢': '贡', '賽': '赛', '寶': '宝', '貴': '贵', '鐵': '铁', '銀': '银', '鄉': '乡', '開': '开', '關': '关', '門': '门', '間': '间', '閣': '阁', '頭': '头', '題': '题', '顏': '颜', '風': '风', '飛': '飞', '魏': '魏', '鄂': '鄂', '雲': '云', '電': '电', '聖': '圣', '東': '东', '亞': '亚', '萬': '万', '國': '国', '內': '内', '連': '连', '進': '进', '遠': '远', '遲': '迟', '邊': '边', '過': '过', '運': '运', '還': '还', '禮': '礼', '視': '视', '親': '亲', '觀': '观', '記': '记', '說': '说', '誠': '诚', '請': '请', '讓': '让', '豐': '丰', '貓': '猫', '車': '车', '軍': '军', '輝': '辉', '農': '农', '鈞': '钧', '錦': '锦', '長': '长', '陸': '陆', '陽': '阳', '隊': '队', '際': '际', '雙': '双', '離': '离', '難': '难', '靈': '灵', '韋': '韦', '項': '项', '順': '顺', '預': '预', '領': '领', '頌': '颂', '願': '愿', '飯': '饭', '駿': '骏', '騎': '骑', '驍': '骁', '鬥': '斗', '鬱': '郁', '魯': '鲁', '鮑': '鲍', '鳥': '鸟', '鴻': '鸿', '鵬': '鹏', '麗': '丽', '齊': '齐', '齋': '斋', '戈': '戈', '詹': '詹', '賈': '贾', '鄺': '邝', '盧': '卢', '羅': '罗', '蘇': '苏', '蕭': '萧', '薩': '萨', '藤': '藤', '蘭': '兰', '虛': '虚', '號': '号', '蠻': '蛮', '衛': '卫', '補': '补', '裏': '里', '製': '制', '襲': '袭', '覺': '觉', '詩': '诗', '話': '话', '認': '认', '語': '语', '誰': '谁', '課': '课', '調': '调', '談': '谈', '諸': '诸', '謀': '谋', '講': '讲', '證': '证', '識': '识', '護': '护', '讀': '读', '變': '变', '貝': '贝', '負': '负', '財': '财', '貨': '货', '質': '质', '賓': '宾', '賴': '赖', '贊': '赞', '趕': '赶', '躍': '跃', '輕': '轻', '載': '载', '轉': '转', '辦': '办', '遜': '逊', '選': '选', '鄧': '邓', '醫': '医', '釋': '释', '針': '针', '鋼': '钢', '錄': '录', '鏡': '镜', '鐘': '钟', '閃': '闪', '闊': '阔', '陣': '阵', '陰': '阴', '隨': '随', '隱': '隐', '雞': '鸡', '響': '响', '頂': '顶', '頗': '颇', '館': '馆', '馬': '马', '驗': '验', '體': '体', '鬆': '松', '麼': '么', '傑': '杰', '簡': '简', '維': '维', '達': '达', '納': '纳', '華': '华', '頓': '顿', '賓': '宾', '諾': '诺', '費': '费', '區': '区', '騰': '腾', '歐': '欧', '錫': '锡', '寧': '宁', '澤': '泽', '葉': '叶', '瓊': '琼', '紹': '绍', '爾': '尔' };
const toSimp = s => s ? [...s].map(ch => T2S_MORE[ch] || T2S[ch] || ch).join('') : s;
const P = [], PI = new Map();
function person(link) {
  if (PI.has(link)) return PI.get(link);
  const e = raw.people[link]; if (!e || !e.birth) return -1;
  const b = e.birth.replace(/-/g, ''); const role = (e.pos || []).map(q => ROLE[q]).filter(Boolean);
  // 主位置 = Wikidata 列出的第一个位置；若是笼统的“后卫/中场/前锋”，用同一大类里更具体的位置细化
  const FAM = { CB: 'D', FB: 'D', DF: 'D', DM: 'M', CM: 'M', AM: 'M', MF: 'M', W: 'A', SS: 'A', FW: 'A', GK: 'G' };
  let best = role[0] || ''; if (['DF', 'MF', 'FW'].includes(best)) { const sp = role.find(r => !['DF', 'MF', 'FW'].includes(r) && FAM[r] === FAM[best]); if (sp) best = sp; }
  const i = P.length; P.push([link, toSimp(e.zh || ''), e.en || link.replace(/ \(.*\)$/, ''), +b.slice(0, 8) || 0, e.sl || 0, best, e.height || 0, photos.has(pid(link)) ? 1 : 0]); PI.set(link, i); return i;
}
const seasons = [];
for (const c of raw.clubs) {
  if (!c.players || !c.players.length || c.year < 1996) continue;
  // 只接受真正的赛季页面（标题含赛季年份和 season）；抓取时回退到俱乐部条目的会带来错误的现役阵容，必须排除
  if (!c.title || !/season/i.test(c.title) || !c.title.includes(c.season.slice(0, 4))) { console.log('排除（不是赛季页）', c.key, c.season, c.title); continue; }
  const pl = [];
  for (const x of c.players) { const i = person(x.link); if (i < 0) continue; if (pl.find(y => y[0] === i)) continue; const apps = x.apps != null && x.apps < 80 ? x.apps : -1; pl.push([i, natOf(x.nat), x.pos || '', apps, +x.no || 0]); }
  if (pl.length < 14) continue;
  seasons.push({ k: c.key, y: c.year, s: c.season, m: c.manager ? c.manager.text : '', lg: c.league || '', lr: c.leagueResult || '', cups: (c.cups || []).map(u => [u.cup, u.result]), src: c.title, p: pl });
}
const tours = [];
for (const t of raw.tours) {
  const teams = [];
  for (const tm of t.teams) { const code = (N.BY_EN[tm.name] || {}).code || natOf(tm.name); if (!code) continue; const pl = []; for (const x of tm.players) { const i = person(x.link); if (i < 0) continue; pl.push([i, x.pos || '', x.caps || 0, x.goals || 0, x.club || '']); } if (pl.length >= 15) teams.push({ n: tm.name, code, coach: tm.coach ? tm.coach.text : '', p: pl }); }
  if (teams.length) tours.push({ c: t.comp, y: t.year, src: t.title, t: teams });
}
const out = `// 自动生成（scripts/build_history.js），请勿手改。来源：英文维基百科赛季页 / 赛事大名单页 + Wikidata（出生日期、中文名、位置、知名度）。
// people: [维基条目, 中文名, 英文名, 出生日期YYYYMMDD, 维基语言版本数, 位置细分, 身高, 是否有照片]
// seasons: 俱乐部赛季 { k 俱乐部, y 赛季结束年份, s 赛季, m 主教练, lg 联赛, lr 联赛名次, cups 杯赛, src 来源页, p: [人员序号, 国籍, 位置, 出场(-1未知), 号码] }
// tours: 国家队赛事 { c 赛事, y 年份, src 来源页, t: [{ n 国家, code, coach, p: [人员序号, 位置, 出场次数, 进球, 当时俱乐部] }] }
(function (NX) { NX.HistoryDB = ${JSON.stringify({ people: P, seasons, tours })}; })(globalThis.NX = globalThis.NX || {});
`;
fs.writeFileSync('src/data/history_db.js', out);
const vers = seasons.reduce((a, s) => a + s.p.length, 0) + tours.reduce((a, t) => a + t.t.reduce((b, x) => b + x.p.length, 0), 0);
console.log(`people ${P.length} · club seasons ${seasons.length} (${new Set(seasons.map(s => s.k)).size} clubs) · tournaments ${tours.length} · national versions ${tours.reduce((a, t) => a + t.t.length, 0)} · player-versions ${vers} · ${(out.length / 1e6).toFixed(2)} MB`);
