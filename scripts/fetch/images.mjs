// 在 GitHub Actions 上运行：从 Wikimedia Commons 下载自由许可图片，存进仓库（不在游戏里热链）。
// 模式一（下载）：scripts/fetch/images.json 列出 { id, cat, file, w }，下载到 assets/img/<cat>/<id>.jpg，并记录作者与许可证。
// 模式二（候选）：scripts/fetch/queries.json 列出 { key, q }，搜索 Commons，把前 N 张缩略图放进 tmp/candidates/<key>/ 供人工挑选。
// 模式三（人物照片）：data/history/photo_people.json 列出 { id, file }，下载 160px 头像到 assets/img/people/<id>.jpg。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const UA = 'FootballNexusAssetBot/1.0 (https://github.com/stepOnO927/stepOnO927-football-nexus; game assets)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(u, bin) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(u, { headers: { 'User-Agent': UA } }); if (r.ok) return bin ? Buffer.from(await r.arrayBuffer()) : await r.json(); if (r.status === 404) return null; if (r.status === 429) await sleep(8000); } catch (e) { }
    await sleep(1500 * (i + 1));
  }
  return null;
}
const fp = (file, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, '_'))}?width=${w}`;
function toJpg(buf, out, w, q = 78) {
  const tmp = out + '.src'; fs.writeFileSync(tmp, buf);
  try { return conv(); } finally { fs.rmSync(tmp, { force: true }); }
  function conv() {
  try { execFileSync('convert', [tmp + '[0]', '-auto-orient', '-strip', '-resize', `${w}x${w}>`, '-quality', String(q), '-interlace', 'Plane', out]); return true; } catch (e0) { try { execFileSync('magick', [tmp + '[0]', '-auto-orient', '-strip', '-resize', `${w}x${w}>`, '-quality', String(q), out]); return true; } catch (e1) { console.error('convert failed', e0.message.slice(0, 200)); } }
  return false;
  }
}
async function meta(files) {
  const out = {};
  for (let i = 0; i < files.length; i += 40) {
    const j = await get('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'extmetadata|size', titles: files.slice(i, i + 40).map(f => 'File:' + f).join('|') }));
    for (const p of (j && j.query && j.query.pages) || []) {
      const ii = p.imageinfo && p.imageinfo[0]; if (!ii) continue; const m = ii.extmetadata || {}; const s = k => ((m[k] || {}).value || '').replace(/<[^>]+>/g, '').trim();
      out[p.title.slice(5).replace(/_/g, ' ')] = { artist: s('Artist').slice(0, 80), lic: s('LicenseShortName'), licUrl: s('LicenseUrl'), w: ii.width, h: ii.height };
    }
    await sleep(200);
  }
  return out;
}
const OK_LIC = /^(CC0|CC BY|CC-BY|Public domain|PD|Attribution|GFDL|FAL|cc-by)/i;

const mode = process.env.MODE || 'download';
if (mode === 'download' || mode === 'people') {
  const list = mode === 'people' ? JSON.parse(fs.readFileSync('data/history/photo_people.json', 'utf8')).map(x => ({ ...x, cat: 'people', w: 200 })) : JSON.parse(fs.readFileSync('scripts/fetch/images.json', 'utf8'));
  const credPath = 'assets/img/credits.json';
  const credits = fs.existsSync(credPath) ? JSON.parse(fs.readFileSync(credPath, 'utf8')) : {};
  const todo = list.filter(x => !fs.existsSync(`assets/img/${x.cat}/${x.id}.${x.ext || 'jpg'}`));
  const M = await meta([...new Set(todo.map(x => x.file))]);
  let ok = 0, bad = [];
  for (const x of todo) {
    const m = M[x.file.replace(/_/g, ' ')];
    if (!m) { bad.push(`${x.id}: 文件不存在 ${x.file}`); continue; }
    if (!OK_LIC.test(m.lic)) { bad.push(`${x.id}: 许可证不适用 (${m.lic}) ${x.file}`); continue; }
    const buf = await get(fp(x.file, x.w || 640), true); await sleep(150);
    if (!buf) { bad.push(`${x.id}: 下载失败`); continue; }
    fs.mkdirSync(`assets/img/${x.cat}`, { recursive: true });
    if (!toJpg(buf, `assets/img/${x.cat}/${x.id}.${x.ext || 'jpg'}`, x.w || 640, mode === 'people' ? 72 : 78)) { bad.push(`${x.id}: 转换失败`); continue; }
    credits[`${x.cat}/${x.id}`] = { file: x.file, page: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(x.file.replace(/ /g, '_')), ...m };
    ok++;
  }
  fs.mkdirSync('assets/img', { recursive: true });
  fs.writeFileSync(credPath, JSON.stringify(credits, null, 1));
  fs.writeFileSync(`assets/img/fetch_log_${mode}.txt`, `下载 ${ok} / ${todo.length}\n` + bad.join('\n') + '\n');
  console.log(`下载 ${ok} / ${todo.length}`, bad.length ? '\n' + bad.join('\n') : '');
}
if (mode === 'candidates') {
  const RUN = JSON.parse(fs.readFileSync('scripts/fetch/run.json', 'utf8'));
  const Q = JSON.parse(fs.readFileSync('scripts/fetch/queries.json', 'utf8')).filter(x => !RUN.candKeys || RUN.candKeys.includes(x.key));
  const index = fs.existsSync('tmp/candidates/index.json') ? JSON.parse(fs.readFileSync('tmp/candidates/index.json', 'utf8')) : {};
  for (const { key, q, n } of Q) {
    const j = await get('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', list: 'search', srnamespace: '6', srlimit: String(n || 12), srsearch: q + ' filetype:bitmap' }));
    const files = ((j && j.query && j.query.search) || []).map(x => x.title.slice(5)).filter(f => /\.(jpe?g|png|webp)$/i.test(f));
    const M = await meta(files);
    index[key] = [];
    fs.mkdirSync(`tmp/candidates/${key}`, { recursive: true });
    for (const [i, f] of files.entries()) {
      const m = M[f]; if (!m || !OK_LIC.test(m.lic)) continue;
      const buf = await get(fp(f, 240), true); await sleep(120); if (!buf) continue;
      if (toJpg(buf, `tmp/candidates/${key}/${i}.jpg`, 240, 68)) index[key].push({ i, file: f, lic: m.lic, artist: m.artist });
    }
    console.log(key, index[key].length);
  }
  fs.writeFileSync('tmp/candidates/index.json', JSON.stringify(index, null, 1));
}
