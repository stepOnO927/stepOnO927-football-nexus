// 在 Node 中按顺序加载游戏逻辑模块（不含 UI）
const fs = require('fs'), path = require('path');
const ORDER = require('../build-order.json').logic;
for (const f of ORDER) { const code = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); (0, eval)(code); }
module.exports = globalThis.NX;
