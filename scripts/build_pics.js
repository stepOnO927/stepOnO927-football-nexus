// 扫描 assets/img/ 生成图片索引 src/data/pics.js：NX.Pics.pick(类别, 序号) 返回该类别中的一张图片路径。
// 类别 = 文件名去掉末尾 _数字（例如 cabin_biz_2.jpg → cabin_biz）；目录名作为前缀路径。
const fs = require('fs'), path = require('path');
const root = 'assets/img'; const idx = {}; let n = 0;
if (fs.existsSync(root)) for (const dir of fs.readdirSync(root)) {
  const d = path.join(root, dir); if (!fs.statSync(d).isDirectory() || dir === 'people' || dir === 'flags' || dir === 'boots') continue;
  for (const f of fs.readdirSync(d).filter(x => /\.jpe?g$/i.test(x)).sort()) { const cat = f.replace(/\.jpe?g$/i, '').replace(/_\d+$/, ''); (idx[cat] = idx[cat] || []).push(`${dir}/${f}`); n++; }
}
const people = fs.existsSync(path.join(root, 'people')) ? fs.readdirSync(path.join(root, 'people')).filter(x => /\.jpg$/.test(x)).map(x => x.slice(0, -4)) : [];
const flags = fs.existsSync(path.join(root, 'flags')) ? fs.readdirSync(path.join(root, 'flags')).filter(x => /\.png$/.test(x)).map(x => x.slice(0, -4)) : [];
const boots = fs.existsSync(path.join(root, 'boots')) ? fs.readdirSync(path.join(root, 'boots')).filter(x => /\.jpg$/.test(x)).map(x => x.slice(0, -4)) : [];
const credits = fs.existsSync(path.join(root, 'credits.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'credits.json'), 'utf8')) : {};
const out = `// 自动生成（scripts/build_pics.js），请勿手改。图片均为 Wikimedia Commons 自由许可图片，作者与许可证见 assets/img/credits.json。
(function (NX) {
  const IDX = ${JSON.stringify(idx)};
  const PEOPLE = new Set(${JSON.stringify(people)});
  function pick(cat, k) { const L = IDX[cat]; if (!L || !L.length) return null; return L[Math.abs(k | 0) % L.length]; }
  const FLAGS = new Set(${JSON.stringify(flags)}); const BOOTS = new Set(${JSON.stringify(boots)});
  NX.Pics = { IDX, pick, flags: FLAGS, boots: BOOTS, count: ${n}, people: PEOPLE, hasPerson: id => PEOPLE.has(id), creditCount: ${Object.keys(credits).length} };
})(globalThis.NX = globalThis.NX || {});
`;
fs.writeFileSync('src/data/pics.js', out);
