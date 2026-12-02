// 构建：将模块化源码打包为单文件 dist/index.html（无需任何外部依赖）
const fs = require('fs'), path = require('path');
const order = require('./build-order.json');
const css = fs.readFileSync('src/ui/style.css', 'utf8');
const js = order.logic.concat(order.ui).map(f => `/* ==== ${f} ==== */\n` + fs.readFileSync(f, 'utf8')).join('\n');
for (const f of order.logic.concat(order.ui)) { try { new Function(fs.readFileSync(f, 'utf8')); } catch (e) { console.error('语法错误', f, e.message); process.exit(1); } }
const tpl = fs.readFileSync('src/index.template.html', 'utf8');
const out = tpl.replace('/*CSS*/', () => css).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', out);
console.log('dist/index.html', (out.length / 1024).toFixed(0) + 'KB', 'modules', order.logic.length + order.ui.length);
