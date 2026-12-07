(function(NX){'use strict';
const norm=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
let index;
function entries(){
 if(index)return index;
 const byKey=new Map(),byName=new Map();
 const add=e=>{if(!e?.birth||!e.year||e.year<1995)return;if(e.key)byKey.set(e.key,e);for(const n of [e.person,e.latin,e.cn].filter(Boolean)){const k=norm(n);if(!k)continue;const list=byName.get(k)||[];list.push(e);byName.set(k,list);}};
 for(const e of NX.REAL.players)add(e);
 for(const era of Object.values(NX.ClubArchive.eras))for(const e of NX.ClubArchive.roster(era.club,era.era))add(e);
 for(const [nat,versions] of Object.entries(NX.NationalArchive||{}))for(const [year,source,rows] of versions)for(const [latin,cn,birth,family,pos,caps,club,article] of rows)add({latin,cn,person:article,birth,year,club,nat,source});
 return index={byKey,byName};
}
function resolve(p){
 if(!p?.real)return null;
 const I=entries(),exact=I.byKey.get(p.realKey);
 if(exact)return {birth:exact.birth,names:[p.latin,p.name,p.person,exact.latin,exact.cn,exact.person].filter(Boolean)};
 const names=[p.latin,p.name,p.person].filter(Boolean);
 if(Number.isInteger(p.archiveBirth)&&p.archiveBirth>1900&&p.archiveBirth<=p.era)return {birth:p.archiveBirth,names};
 const candidates=names.flatMap(n=>I.byName.get(norm(n))||[]).filter(e=>e.year===p.era&&(!p.nat||e.nat===p.nat));
 const narrowed=candidates.filter(e=>e.club===p.eraClub);const rows=narrowed.length?narrowed:candidates;
 const births=new Set(rows.map(e=>e.birth));if(births.size!==1)return null;
 return {birth:[...births][0],names:[...new Set([...names,...rows.flatMap(e=>[e.latin,e.cn,e.person]).filter(Boolean)])]};
}
function photo(p){const info=resolve(p);if(!info)return null;const paths=new Set(info.names.flatMap(n=>{const k=norm(n)+':'+info.birth;return [NX.LegacyData?.photos?.[k],NX.LegacyData?.photoAliases?.[k]]}).filter(Boolean));return paths.size===1?[...paths][0]:null;}
function upgrade(w){
 let restored=0;for(const p of Object.values(w.players)){if(!p.real)continue;const info=resolve(p);if(info&&p.archiveBirth!==info.birth){p.archiveBirth=info.birth;restored++;}}
 w.realUsed||={};const added=w.classic&&!w.archiveMarketVersion?NX.ArchiveMarket.seed(w):0;
 return {restored,added};
}
NX.Identity={resolve,photo,upgrade,norm};
})(globalThis.NX=globalThis.NX||{});
