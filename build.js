// 构建：将模块化源码打包为单文件 dist/index.html（无需任何外部依赖）
const fs = require('fs'), path = require('path');
const order = require('./build-order.json');
const css = fs.readFileSync('src/ui/style.css', 'utf8');
const js = order.logic.concat(order.ui).map(f => `/* ==== ${f} ==== */\n` + fs.readFileSync(f, 'utf8')).join('\n');
for (const f of order.logic.concat(order.ui)) { try { new Function(fs.readFileSync(f, 'utf8')); } catch (e) { console.error('语法错误', f, e.message); process.exit(1); } }
const legacy=JSON.stringify(require('./scripts/legacy-data.cjs').load());
const tpl = fs.readFileSync('src/index.template.html', 'utf8');
const crypto = require('crypto');
const cloudEnabled = process.env.NEXUS_REQUIRE_AUTH !== '0';
// Never turn a configured website into a downloadable guest session.
// A portable build is deliberately separate from dist and the Pages upload.
const portable = process.argv.includes('--portable');
if (portable && (cloudEnabled || process.env.NEXUS_SUPABASE_URL || process.env.NEXUS_SUPABASE_PUBLISHABLE_KEY)) {
  throw new Error('单文件版只支持独立本机存档。请使用无云端配置的环境并指定 NEXUS_REQUIRE_AUTH=0。');
}
const cloudUrl = cloudEnabled ? process.env.NEXUS_SUPABASE_URL || '' : '';
const cloudKey = cloudEnabled ? process.env.NEXUS_SUPABASE_PUBLISHABLE_KEY || '' : '';
if (cloudUrl || cloudKey || process.env.NEXUS_REQUIRE_AUTH === '1') {
  const url = URL.canParse(cloudUrl) ? new URL(cloudUrl) : null;
  if (url?.protocol !== 'https:' || url.origin !== cloudUrl || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(cloudKey)) {
    throw new Error('请填写 HTTPS Supabase URL（无尾部斜杠）和 publishable key');
  }
}
const publicAuth = JSON.stringify({ url: cloudUrl, key: cloudKey });
const worker = fs.readFileSync('src/offline-worker.js', 'utf8');
const simWorker=fs.readFileSync('src/sim/season-worker.js','utf8');
let embedded = '', portraitData = '';
if (portable) {
  const atlases = [...'ABCDEFG'].map(name =>
    fs.readFileSync(path.join('assets', 'elite', 'portraits-' + name + '.png'), 'base64'));
  // Keep large base64 strings out of the JS parser. atob accepts line breaks.
  portraitData = atlases.map(data =>
    '<script type="application/octet-stream" class="nx-atlas">' +
    data.match(/.{1,8192}/g).join('\n') + '</script>').join('\n');
  embedded = 'NX.localFile = location.protocol === "file:";\n' +
    '(' + installPortraits.toString() + ')(NX, Array.from(document.querySelectorAll("script.nx-atlas")));\n';
}
// Allocate each original atlas on first use. Blob URLs last for this page only.
function installPortraits(NX, images) {
  const urls = [];
  NX.localPortraits = i => {
    if (!urls[i] && images[i]) {
      const raw = atob(images[i].textContent), bytes = new Uint8Array(raw.length);
      for (let j = 0; j < raw.length; j++) bytes[j] = raw.charCodeAt(j);
      urls[i] = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      images[i].remove();
      images[i] = null;
    }
    return urls[i];
  };
}
const BUILD = crypto.createHash('sha1').update(css).update(js).update(tpl).update(worker).update(simWorker).update(publicAuth).update(portraitData).update(embedded).update(legacy).digest('hex').slice(0, 10);
const jsB = `globalThis.NX = globalThis.NX || {}; NX.BUILD = '${BUILD}'; NX.PUBLIC_AUTH = ${publicAuth}; NX.LegacyData = ${legacy};\n` + embedded + js;
const template = portable ? tpl.replace('<script>/*JS*/', () => portraitData + '\n<script>/*JS*/') : tpl;
const out = template.replace('/*CSS*/', () => css).replace('/*JS*/', () => jsB.replace(/<\/script/gi, '<\\/script'));
if (portable) {
  fs.mkdirSync('local-build', { recursive: true });
  fs.writeFileSync('local-build/football-nexus.html', out);
  console.log('local-build/football-nexus.html', BUILD);
  return;
}
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', out);
fs.writeFileSync('dist/sw.js', worker.replace('__NEXUS_OFFLINE_BUILD__', BUILD));
const workerBody = order.logic.map(f=>fs.readFileSync(f,'utf8')).join('\n');
new Function(simWorker);
fs.writeFileSync('dist/season-worker.js',`globalThis.NX = {}; NX.BUILD = '${BUILD}'; NX.LegacyData = ${legacy};\n`+workerBody+'\n'+simWorker);
// The licensed photos are copied from the exact reviewed legacy commit by CI.
if(fs.existsSync('assets/img/credits.json'))fs.cpSync('assets/img','dist/assets/img',{recursive:true});
if(fs.existsSync('assets/elite'))fs.cpSync('assets/elite','dist/assets/elite',{recursive:true});
// 版本清单：线上页面定期读取它来发现新版本
const ver = (fs.readFileSync('src/core/rng.js', 'utf8').match(/NX\.VERSION = '([^']+)'/) || [])[1];
const sv = +((fs.readFileSync('src/core/rng.js', 'utf8').match(/NX\.SAVE_VERSION = (\d+)/) || [])[1]);
global.NX = {}; eval(fs.readFileSync('src/data/changelog.js', 'utf8')); const last = (global.NX.CHANGELOG || [])[0] || {};
if (last.v !== ver || last.save !== sv) { console.error(`发布检查失败：更新公告第一条（${last.v} / 存档 v${last.save}）与 NX.VERSION（${ver}）/ SAVE_VERSION（${sv}）不一致`); process.exit(1); }
fs.writeFileSync('dist/version.json', JSON.stringify({ version: ver, build: BUILD, saveVersion: sv, date: last.date, title: last.title, notes: last.items || [] }, null, 1));
console.log('dist/index.html', (out.length / 1024).toFixed(0) + 'KB', 'modules', order.logic.length + order.ui.length);

