// Read only the JSON payload in the reviewed legacy database. No legacy runtime code is executed.
const fs=require('node:fs');
function extract(source,photoExists=()=>false){
 const prefix='NX.HistoryDB = ', begin=source.indexOf(prefix),end=source.lastIndexOf('}; })');
 if(begin<0||end<begin)throw Error('Legacy history database has an unexpected format');
 const db=JSON.parse(source.slice(begin+prefix.length,end+1));
 const normalize=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 function hash(s){let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19}h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return (h^h>>>16)>>>0}
 const photos={},ambiguous=new Set();
 for(const p of db.people){if(!p[7]||!p[3])continue;const file='people/h'+hash(p[0]).toString(36)+'.jpg';if(!photoExists(file))continue;const key=normalize(p[2])+':'+Math.floor(p[3]/10000);if(!key.startsWith(':')&&photos[key]&&photos[key]!==file)ambiguous.add(key);else photos[key]=file;}
 for(const k of ambiguous)delete photos[k];
 const photoAliases={},aliasAmbiguous=new Set();for(const p of db.people){if(!p[7]||!p[3])continue;const birth=Math.floor(p[3]/10000),file='people/h'+hash(p[0]).toString(36)+'.jpg';if(!photoExists(file))continue;for(const n of [p[0],p[0].replace(/ \(.*\)$/,''),p[1]]){const key=normalize(n)+':'+birth;if(!normalize(n))continue;if(ambiguous.has(key)||photos[key]&&photos[key]!==file||photoAliases[key]&&photoAliases[key]!==file)aliasAmbiguous.add(key);else photoAliases[key]=file;}}for(const k of aliasAmbiguous)delete photoAliases[k];
 const versions=[];
 for(const t of db.tours)for(const tm of t.t){const rows=tm.p.map(r=>{const p=db.people[r[0]];if(!p)return null;return [p[2],p[1]||p[2],Math.floor(p[3]/10000),r[1],r[4]||'',p[0],r[2]||0];}).filter(r=>r&&r[2]&&t.y-r[2]>=15&&t.y-r[2]<=45);if(rows.length)versions.push({code:tm.code,name:tm.n,year:t.y,competition:t.c,coach:tm.coach||'',source:'https://en.wikipedia.org/wiki/'+encodeURIComponent(t.src.replaceAll(' ','_')),rows});}
 return {photos,photoAliases,versions,people:db.people.length,clubSeasons:db.seasons.length};
}
function load(path='legacy-source/src/data/history_db.js'){
 if(!fs.existsSync(path))return {photos:{},photoAliases:{},versions:[],people:0,clubSeasons:0};
 return extract(fs.readFileSync(path,'utf8'),p=>fs.existsSync('assets/img/'+p));
}
module.exports={extract,load};
