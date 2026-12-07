// Verify legacy archive parser without executing the old script, and exact identity photo matching.
const assert=require('node:assert/strict');const NX=require('./load');const {extract}=require('../scripts/legacy-data.cjs');
const row=['Sample Player','样本','Sample Player',19950101,30,'GK',190,1];const path='people/h'+NX.hashStr(row[0]).toString(36)+'.jpg';
const data={people:[row],seasons:[],tours:[{c:'wc',y:2024,src:'Example squads',t:[{code:'ENG',n:'England',p:[[0,'GK',2,0,'Example Club']]}]}]};
const out=extract('(function (NX) { NX.HistoryDB = '+JSON.stringify(data)+'; })(globalThis.NX = globalThis.NX || {});',s=>s===path);
assert.equal(out.photos['sampleplayer:1995'],path);assert.equal(out.versions[0].rows[0][0],'Sample Player');assert.equal(out.versions[0].source,'https://en.wikipedia.org/wiki/Example_squads');console.log('Legacy JSON parser and photo identity mapping passed.');

if(require('node:fs').existsSync('legacy-source/src/data/history_db.js')){const d=require('../scripts/legacy-data.cjs').load();assert.ok(d.versions.length>=900);assert.ok(require('node:fs').readdirSync('assets/img/people').filter(p=>p.endsWith('.jpg')).length>=3970);assert.ok(Object.keys(d.photos).length>=3300);console.log('Pinned legacy archive',d.versions.length,'national squads',Object.keys(d.photos).length,'verified photo matches');}
