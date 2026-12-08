// Elite fictional clubs participate in normal fixtures, contracts and AI management.
(function(NX){'use strict';
const D=NX.EliteData, norm=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const reserved=new Set(Object.values(NX.ClubArchive.clubs).flatMap(c=>[c.name,c.latin]).concat(D.defs.flatMap(c=>[c.name,c.latin])).map(norm));
function nameTaken(w,name){const n=norm(name);return reserved.has(n)||Object.values(w.clubs||{}).some(c=>norm(c.name)===n||norm(c.latin)===n);}
function portrait(index){if(!Number.isInteger(index)||index<0||index>=D.portraitCount)return null;const within=index%49;return {url:'assets/elite/portraits-'+String.fromCharCode(65+Math.floor(index/49))+'.png',row:Math.floor(within/7),col:within%7};}
function tag(w,p,c){
 if(!c?.eliteAI||p.real)return;
 if(!Number.isInteger(p.aiPortrait)||!portrait(p.aiPortrait)){
   const claimed=new Set(Object.values(w.players).filter(x=>x!==p&&!x.retired&&Number.isInteger(x.aiPortrait)).map(x=>x.aiPortrait));
   let index=(w.elitePortraitNext||0)%D.portraitCount;
   for(let i=0;i<D.portraitCount&&claimed.has(index);i++)index=(index+1)%D.portraitCount;
   p.aiPortrait=index;w.elitePortraitNext=(index+1)%D.portraitCount;
 }
 p.eliteGenerated=true;
}
function crest(key,size=48){
 const d=D.by[key];if(!d)return '';
 const [base,ink]=d.colors;
 const marks={
  wolf:'<path d="M19 29 34 15 41 32 59 32 67 15 82 29 73 57 50 77 27 57Z" fill="currentColor"/><path d="M29 38 43 45 38 52 28 46M71 38 57 45 62 52 72 46M44 59H56L50 65Z" fill="'+base+'"/>',
  river:'<path d="M17 41Q30 26 44 42T78 41M17 52Q30 37 44 53T78 52M17 63Q30 48 44 64T78 63" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><circle cx="67" cy="26" r="8" fill="currentColor"/>',
  bridge:'<path d="M18 63H82V68H18ZM27 60V27H35V60M65 60V27H73V60M35 35Q50 17 65 35M18 48Q27 42 35 35Q50 47 65 35Q73 42 82 48" stroke="currentColor" stroke-width="4" fill="none"/><path d="M42 63V42M50 63V32M58 63V42" stroke="currentColor" stroke-width="3"/>',
  star:'<path d="M50 19 60 39 83 42 66 57 70 80 50 69 30 80 34 57 17 42 40 39Z" fill="currentColor"/><circle cx="50" cy="52" r="9" fill="'+base+'"/>',
  horse:'<path d="M23 72 35 51 38 28 52 18 65 27 70 38 83 48 65 59 54 53 50 70 71 74 71 80 23 80Z" fill="currentColor"/><circle cx="62" cy="35" r="3.5" fill="'+base+'"/>',
  bird:'<path d="M50 53 19 26 14 39 28 56 22 63 44 75 50 83 56 75 78 63 72 56 86 39 81 26Z" fill="currentColor"/><path d="M25 41 46 62M75 41 54 62" stroke="'+base+'" stroke-width="3"/>'
 };
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 100 100" role="img" aria-label="'+NX.U.esc(d.name)+'"><path d="M50 3 94 22 88 65Q50 97 50 97Q12 65 12 65L6 22Z" fill="'+base+'" stroke="'+ink+'" stroke-width="4"/><path d="M50 10 85 26 80 62 50 86 20 62 15 26Z" fill="none" stroke="'+ink+'" stroke-width="1.5" opacity=".65"/><g style="color:'+ink+'">'+marks[d.mark]+'</g><path d="M20 78H80L75 91H25Z" fill="'+base+'" stroke="'+ink+'" stroke-width="1.5"/><text x="50" y="87" text-anchor="middle" font-size="10" font-weight="bold" fill="'+ink+'">'+d.short+'</text></svg>';
}
function ensure(w){
 if(!w.classic||w.classic.elite083)return 0;
 const r=new NX.RNG(w.seed+':elite083:'+w.year),names=w._clubNames;
 w._clubNames=new Set(Object.values(w.clubs).map(c=>c.name));
 let count=0;
 function unique(name){let out=name,n=2;const used=s=>Object.values(w.clubs).some(c=>norm(c.name)===norm(s)||norm(c.latin)===norm(s));while(used(out))out=name+' '+n++;return out;}
 function make(d,elite){
   const name=unique(d.name),latin=unique(d.latin),level=d.level;
   let short=d.short,n=2;while(Object.values(w.clubs).some(c=>c.short===short))short=d.short.slice(0,2)+n++;
   const c=NX.World.genClub(w,r,0,{name,short,region:d.country in NX.REGIONS?d.country:'ENG',city:d.city,stadium:d.stadium,colors:d.colors,style:d.style,culture:d.culture});
   Object.assign(c,{country:d.country,latin,level,real:false,reputation:d.rep,money:d.budget,formation:d.formation||'4-3-3',eliteAI:!!elite,flag:NX.Nation.BY[d.country]?.flag||c.flag});
   if(elite){
     c.eliteKey=d.key;c.eliteName=d.name;c.rosterSimulated=true;c.facilities={stadium:4,training:4,youth:4,medical:4,commercial:3};
     for(const [i,pos] of NX.World.SQUAD_TEMPLATE.entries()){
       const age=i===0?31:i===3?19:i===20?26:i===22?20:r.int(18,35);
       const target=NX.U.clamp(Math.round(level+(i===0||i===20?7:0)+r.normal(0,4)-(i>16&&i!==20?2:0)),68,95);
       const p=NX.World.genPlayer(w,r,{pos,age,ovr:target,region:r.chance(.58)?d.country:null,wonderChance:.06});
       NX.World.signPlayer(w,p,c,r);
     }
     for(let i=0;i<5;i++){const p=NX.World.genPlayer(w,r,{pos:['GK','CB','CM','RW','ST'][i],age:18,ovr:NX.U.clamp(level-13+r.int(-5,4),56,76),region:d.country,wonderChance:.08});p.club=c.id;p.youth=true;p.level='U19';p.wage=300;p.contractEnd=w.year+3;p.potScout=NX.Youth.scoutRange(p,60,r);c.youth.push(p.id);tag(w,p,c);}
   }else {NX.World.fillSquad(w,r,c,level);NX.World.genYouth(w,r,c,4,level);}
   for(const role of NX.Club.STAFF_ROLES){const s=NX.World.genStaff(w,r,role.id,elite?Math.min(90,level+2):64);s.club=c.id;c.staff[role.id]=s.id;}
   NX.Club.autoLineup(w,c);NX.Club.assignSponsor(w,c,r);return c;
 }
 const league=(id,country,name,tier=0)=>{let l=w.leagues.find(x=>x.id===id);if(!l){l={id,country,name,short:country,tier,clubs:[]};w.leagues.push(l);}return l;};
 function place(c){let l=w.leagues.find(x=>x.country===c.country&&x.tier===0);
   if(c.country==='ENG'&&l?.clubs.length>=20)l=w.leagues.find(x=>x.country==='ENG'&&x.tier===1&&x.clubs.length<20);
   if(!l||l.clubs.length>=20){l=w.leagues.find(x=>x.country===c.country&&x.tier===1&&x.clubs.length<20)||league(c.country==='USA'?'USA1':'EL-'+c.country,c.country,c.country==='USA'?'北美邀请联赛':c.country+' 精英地区联赛',c.country==='ENG'?2:0);}
   l.clubs.push(c.id);c.league=l.id;
 }
 for(const d of D.defs){if(Object.values(w.clubs).some(c=>c.eliteKey===d.key))continue;place(make(d,true));count++;}
 // Two new American elite clubs receive a playable regional competition without displacing real teams.
 const usa=w.leagues.find(l=>l.country==='USA'&&l.tier===0);
 if(usa&&usa.clubs.length<6){
   const fillers=[['卡斯卡迪亚潮汐','Cascadia Tides FC','Seattle'],['阿巴拉契亚铁塔','Appalachian Iron Towers','Pittsburgh'],['大湖极光','Great Lakes Aurora FC','Detroit'],['索诺兰日冕','Sonoran Corona FC','Phoenix']];
   for(const [i,[name,latin,city]] of fillers.entries()){if(usa.clubs.length>=6)break;const c=make({name,latin,city,country:'USA',short:'NA'+i,stadium:city+' Nexus Arena',colors:['#283c52','#abbfd3'],level:63+i,rep:53+i,style:'balanced',budget:18000000},false);usa.clubs.push(c.id);c.league=usa.id;}
 }
 if(names)w._clubNames=names;else delete w._clubNames;
 w.classic.elite083=true;NX.LivingWorld.init(w,true);
 if(count)NX.News.add(w,'world','精英AI俱乐部加入足球世界','六家独立原创球队拥有专属战术、仿真球员和管理团队。');
 return count;
}
function upgrade(w){
 if(!w.classic||w.classic.elite083||w.week!==0||w.season?.results?.length||Object.keys(w.season?.played||{}).length||Object.keys(w.season?.europe?.results||{}).length)return false;
 const finances=Object.fromEntries(Object.values(w.clubs).map(c=>[c.id,c.fin.season])),stats=Object.fromEntries(Object.values(w.players).map(p=>[p.id,p.stats]));
 if(!ensure(w))return false;NX.Season.init(w);
 for(const [id,v] of Object.entries(finances))w.clubs[id].fin.season=v;for(const [id,v] of Object.entries(stats))w.players[id].stats=v;return true;
}
NX.Elite={ensure,upgrade,tag,portrait,crest,nameTaken};
})(globalThis.NX=globalThis.NX||{});
