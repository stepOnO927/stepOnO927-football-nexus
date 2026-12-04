// 生成第 6 次抓取清单：国旗、球鞋实物照片、补充候选图片、球员头像
const fs = require('fs'), zlib = require('zlib');
const NX = require('../tests/load.js');
const idx = JSON.parse(fs.readFileSync('tmp/candidates/index.json', 'utf8'));
const L = JSON.parse(fs.readFileSync('scripts/fetch/images.json', 'utf8'));
const have = new Set(L.map(x => x.cat + '/' + x.id));
const add = x => { if (!have.has(x.cat + '/' + x.id)) { L.push(x); have.add(x.cat + '/' + x.id); } };
const PICK = { ht_inn: [1, 2, 3, 6, 7], ht_lobby: [0, 4, 6, 8, 10], ht_room_lux: [0, 2, 4, 7], sp_cones: [1], sp_drone: [0, 7, 10], sp_goal: [2, 9], es_stadium_big: [8, 9, 11], news_stadium: [6, 11], ht_lobby2: [4, 7] };
const DIR = { ht: 'stay', sp: 'supply', es: 'estate', news: 'news' };
for (const [k, ns] of Object.entries(PICK)) { const by = Object.fromEntries((idx[k] || []).map(e => [e.i, e])); const key = k === 'ht_lobby2' ? 'ht_lobby' : k; const off = k === 'ht_lobby2' ? 5 : 0; ns.forEach((n, j) => { const e = by[n]; if (e) add({ id: `${key}_${j + off}`, cat: DIR[k.split('_')[0]], file: e.file, w: 720 }); }); }
for (const n of NX.Nations.LIST) if (n.flag) add({ id: n.code, cat: 'flags', file: n.flag, w: 120, ext: 'png' });
const P = NX.BootImages.PHOTOS; for (const [fam, e] of Object.entries(P)) for (const [tier, arr] of Object.entries(e)) arr.forEach((ph, k) => add({ id: (fam + '_' + tier + '_' + k).toLowerCase().replace(/[^a-z0-9]+/g, '_'), cat: 'boots', file: ph.file, w: 640 }));
fs.writeFileSync('scripts/fetch/images.json', JSON.stringify(L, null, 0));
const j = JSON.parse(zlib.gunzipSync(fs.readFileSync('data/history/raw.json.gz')));
const pid = link => 'h' + (NX.hashStr(link) >>> 0).toString(36);
const people = Object.entries(j.people).filter(([, p]) => p.img && p.sl >= 30).map(([link, p]) => ({ id: pid(link), file: p.img }));
fs.writeFileSync('data/history/photo_people.json', JSON.stringify(people));
console.log('images', L.length, 'people', people.length);
