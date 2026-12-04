// 调试：把指定维基页面中“名单”相关章节的原始 wikitext 保存到 tmp/debug/，用于改进解析器。
import fs from 'node:fs';
const UA = 'FootballNexusDataBot/1.0 (https://github.com/stepOnO927/stepOnO927-football-nexus)';
const titles = JSON.parse(fs.readFileSync('scripts/fetch/dump.json', 'utf8'));
fs.mkdirSync('tmp/debug', { recursive: true });
for (const t of titles) {
  const u = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'parse', page: t, prop: 'wikitext', redirects: '1', format: 'json', formatversion: '2' });
  const j = await (await fetch(u, { headers: { 'User-Agent': UA } })).json();
  const s = j.parse ? j.parse.wikitext : 'MISSING';
  const heads = [...s.matchAll(/^==+[^=\n]+==+/gm)].map(m => m[0]).join('\n');
  const i = s.search(/==\s*(First[- ]team )?[Ss]quad|==\s*Players\s*==|==\s*Squad (information|statistics)/);
  fs.writeFileSync(`tmp/debug/${t.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 60)}.txt`, heads + '\n\n=====\n' + (i >= 0 ? s.slice(i, i + 7000) : s.slice(0, 3000)));
}
