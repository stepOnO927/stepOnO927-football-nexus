// Elite fictional clubs participate in normal fixtures, contracts and AI management.
(function(NX){'use strict';
const D=NX.EliteData, norm=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const reserved=new Set(Object.values(NX.ClubArchive.clubs).flatMap(c=>[c.name,c.latin]).concat(D.defs.flatMap(c=>[c.name,c.latin])).map(norm));
function nameTaken(w,name){const n=norm(name);return reserved.has(n)||Object.values(w.clubs||{}).some(c=>norm(c.name)===n||norm(c.latin)===n);}
function portrait(index){if(!Number.isInteger(index)||index<0||index>=D.portraitCount)return null;const within=index%49;return {url:NX.localPortraits ? NX.localPortraits(Math.floor(index/49)) : 'assets/elite/portraits-'+String.fromCharCode(65+Math.floor(index/49))+'.png',row:Math.floor(within/7),col:within%7};}
function nameHogwarts(w,p,c,index){
 if(p.hogwartsKey)return;
 const used=new Set(Object.values(w.players).filter(x=>x!==p&&!x.retired&&x.hogwartsKey).map(x=>x.hogwartsKey));
 let i=Number.isInteger(index)&&!used.has('hg:'+index)?index:D.hogwarts.findIndex((_,n)=>!used.has('hg:'+n));
 let cycle=0;if(i<0){cycle=1;while(D.hogwarts.every((_,n)=>used.has('hg:'+n+':'+cycle)))cycle++;i=D.hogwarts.findIndex((_,n)=>!used.has('hg:'+n+':'+cycle));}
 const [name,latin,gender,age,target]=D.hogwarts[i];
 Object.assign(p,{name:name+(cycle?' · 新生'+(cycle+1):''),short:name,latin,hogwartsKey:'hg:'+i+(cycle?':'+cycle:''),hogwartsGender:gender,hogwartsLatent:target,loyalty:98,ambition:35,untouchable:true});
 if(c.hogwartsPhase!=='awakened'){p.pot=Math.max(p.ovr,Math.min(65,p.ovr+7));p.morale=55;}else p.pot=Math.max(p.ovr,Math.min(99,target+3));p.value=NX.M.value(p);
}
function tag(w,p,c){
 if(!c?.eliteAI||p.real)return;
 if(c.eliteKey==='hogwarts')nameHogwarts(w,p,c);
 if(!Number.isInteger(p.aiPortrait)||!portrait(p.aiPortrait)){
   const claimed=new Set(Object.values(w.players).filter(x=>x!==p&&!x.retired&&Number.isInteger(x.aiPortrait)).map(x=>x.aiPortrait));
   const female=p.hogwartsGender==='f',offset=female?D.malePortraitCount:0,size=female?D.portraitCount-D.malePortraitCount:D.malePortraitCount,key=female?'eliteFemaleNext':'elitePortraitNext';
   let index=(w[key]||0)%size;
   for(let i=0;i<size&&claimed.has(offset+index);i++)index=(index+1)%size;
   p.aiPortrait=offset+index;w[key]=(index+1)%size;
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
  bird:'<path d="M50 53 19 26 14 39 28 56 22 63 44 75 50 83 56 75 78 63 72 56 86 39 81 26Z" fill="currentColor"/><path d="M25 41 46 62M75 41 54 62" stroke="'+base+'" stroke-width="3"/>',
  crown:'<path d="M20 35 34 47 50 23 66 47 80 35 74 70H26Z" fill="currentColor"/><path d="M27 76H73" stroke="currentColor" stroke-width="4"/>',
  compass:'<circle cx="50" cy="48" r="29" fill="none" stroke="currentColor" stroke-width="4"/><path d="M50 18 59 39 80 48 59 57 50 78 41 57 20 48 41 39Z" fill="currentColor"/><circle cx="50" cy="48" r="6" fill="'+base+'"/>',
  aurora:'<path d="M18 58Q38 17 82 33L72 43Q42 26 25 61ZM17 69Q42 46 83 51L76 61Q44 51 19 76Z" fill="currentColor"/><circle cx="64" cy="22" r="4" fill="currentColor"/>',
  bookstar:'<path d="M50 18 54 34 70 38 54 42 50 58 46 42 30 38 46 34Z" fill="currentColor"/><path d="M17 52Q35 47 50 61Q65 47 83 52V74Q65 69 50 81Q35 69 17 74Z" fill="none" stroke="currentColor" stroke-width="4"/><path d="M50 61V80" stroke="currentColor" stroke-width="3"/>'
 };
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 100 100" role="img" aria-label="'+NX.U.esc(d.name)+'"><path d="M50 3 94 22 88 65Q50 97 50 97Q12 65 12 65L6 22Z" fill="'+base+'" stroke="'+ink+'" stroke-width="4"/><path d="M50 10 85 26 80 62 50 86 20 62 15 26Z" fill="none" stroke="'+ink+'" stroke-width="1.5" opacity=".65"/><g style="color:'+ink+'">'+marks[d.mark]+'</g><path d="M20 78H80L75 91H25Z" fill="'+base+'" stroke="'+ink+'" stroke-width="1.5"/><text x="50" y="87" text-anchor="middle" font-size="10" font-weight="bold" fill="'+ink+'">'+d.short+'</text></svg>';
}
function nameOdysseus(p){Object.assign(p,{name:'奥德修斯',short:'奥德修斯',latin:'Odysseus',elitePersonKey:'odysseus',loyalty:90,ambition:74,pot:Math.max(96,p.pot||0)});p.value=NX.M.value(p);}
function installLegends(w,c,r,fresh){
 let changed=0;
 const stars=[{key:'troy',name:'特洛伊',latin:'Troy',role:'head',rating:97,loyalty:99,age:46,nat:'GRE',skill:'mgr_mind'},{key:'hannibal',name:'拔卡汉尼拔',latin:'Barka Hannibal',role:'scout',rating:96,loyalty:93,age:44,nat:'TUN'}];
 for(const d of stars){
  if(Object.values(w.staff).some(s=>s.elitePersonKey===d.key))continue;
  const old=w.staff[c.staff[d.role]],s=fresh&&old?old:NX.World.genStaff(w,r,d.role,d.rating);
  if(old&&old!==s){old.club=null;if(!w.staffFree.includes(old.id))w.staffFree.push(old.id);}
  Object.assign(s,{name:d.name,latin:d.latin,elitePersonKey:d.key,club:c.id,role:d.role,age:d.age,nat:d.nat,flag:NX.Nation.BY[d.nat]?.flag||s.flag,loyalty:d.loyalty,ambition:20,satisfaction:99,contractEnd:w.year+8,skill:d.skill||null,preferences:'本地工作'});
  for(const k of Object.keys(s.attrs))s.attrs[k]=d.rating;
  s.rating=NX.Club.staffRating(s);s.wage=Math.round(800*Math.pow(1.06,s.rating-40)/100)*100;
  if(d.role==='scout')s.scoutSkills={ability:98,potential:97,fit:96,personality:95,value:96,intelligence:97};
  c.staff[d.role]=s.id;changed++;
 }
 if(!Object.values(w.players).some(p=>p.elitePersonKey==='odysseus')){
  const p=NX.World.genPlayer(w,r,{pos:'ST',age:26,ovr:94,region:'GRE',wonderChance:0});nameOdysseus(p);NX.World.signPlayer(w,p,c,r);changed++;
 }
 NX.Club.autoLineup(w,c);
 return changed;
}
function awaken(w){
 const c=Object.values(w.clubs).find(x=>x.eliteKey==='hogwarts');if(!c||c.hogwartsPhase==='awakened'||w.year<c.hogwartsJoined+2)return false;
 const r=new NX.RNG(w.seed+':hogwarts-awakening:'+c.hogwartsJoined);
 c.hogwartsPhase='awakened';c.hogwartsAwakeYear=w.year;c.level=86;c.reputation=Math.max(84,c.reputation);c.style='totalfootball';c.tactics=NX.Tactics.fromTemplate('totalfootball');
 for(const id of [...c.squad,...c.youth]){const p=w.players[id];if(!p||p.retired||!p.hogwartsKey)continue;const target=p.youth?Math.min(76,p.hogwartsLatent-10):p.hogwartsLatent;
  for(let i=0;i<8&&Math.abs(p.ovr-target)>1;i++){const delta=target-p.ovr;for(const k of Object.keys(p.sub))p.sub[k]=NX.U.clamp(p.sub[k]+delta,10,99);NX.M.recompute(p);}
  p.pot=Math.max(p.ovr,Math.min(99,p.hogwartsLatent+3));p.rarity=NX.M.rarityOf(p.ovr).id;p.maxRarity=p.rarity;p.skills=NX.Skills.genFor(p,r);p.value=NX.M.value(p);p.morale=88;
 }
 for(const role of Object.keys(c.staff)){const s=w.staff[c.staff[role]];if(!s||s.retired)continue;const target=role==='head'?88:80;for(const k of Object.keys(s.attrs))s.attrs[k]=Math.max(s.attrs[k],target);s.rating=NX.Club.staffRating(s);}
 const ai=w.livingWorld?.clubs[c.id];if(ai){ai.strategy={...ai.strategy,youth:1.5,data:1.4,stars:1.0,fit:1.5,home:.5};delete ai.plan;}
 NX.Club.autoLineup(w,c);NX.News.add(w,'world','霍格沃茨苏醒','沉睡期结束，球员兑现隐藏潜力，教练组开始全力竞争。',{club:c.id});return true;
}
function ensure(w){
 if(!w.classic)return 0;if(w.classic.elite085){awaken(w);return 0;}
 const r=new NX.RNG(w.seed+':elite083:'+w.year),names=w._clubNames;
 w._clubNames=new Set(Object.values(w.clubs).map(c=>c.name));
 let count=0;const created=new Set();
 function unique(name){let out=name,n=2;const used=s=>Object.values(w.clubs).some(c=>norm(c.name)===norm(s)||norm(c.latin)===norm(s));while(used(out))out=name+' '+n++;return out;}
 function make(d,elite){
   const name=unique(d.name),latin=unique(d.latin),level=d.level;
   let short=d.short,n=2;while(Object.values(w.clubs).some(c=>c.short===short))short=d.short.slice(0,2)+n++;
   const c=NX.World.genClub(w,r,0,{name,short,region:d.country in NX.REGIONS?d.country:'ENG',city:d.city,stadium:d.stadium,colors:d.colors,style:d.style,culture:d.culture});
   Object.assign(c,{country:d.country,latin,level,real:false,reputation:d.rep,money:d.budget,formation:d.formation||'4-3-3',eliteAI:!!elite,flag:NX.Nation.BY[d.country]?.flag||c.flag});
   if(elite){
     c.eliteKey=d.key;c.eliteName=d.name;c.eliteRoster=true;created.add(d.key);if(d.sleeper){c.hogwartsJoined=w.year;c.hogwartsPhase='dormant';}c.facilities={stadium:4,training:4,youth:4,medical:4,commercial:3};
     for(const [i,pos] of NX.World.SQUAD_TEMPLATE.entries()){
       const age=d.sleeper?D.hogwarts[i][3]:i===0?31:i===3?19:i===20?26:i===22?20:r.int(18,35);
       const target=NX.U.clamp(Math.round(level+(i===0||i===20?7:0)+r.normal(0,4)-(i>16&&i!==20?2:0)),68,95);
       const hero=d.key==='arcadia'&&i===20;const p=NX.World.genPlayer(w,r,{pos,age,elite:true,ovr:d.sleeper?r.int(49,61):hero?94:target,region:hero?'GRE':r.chance(.58)?d.country:null,wonderChance:.06});if(hero)nameOdysseus(p);if(d.sleeper)nameHogwarts(w,p,c,i);
       NX.World.signPlayer(w,p,c,r);if(d.sleeper)p.contractEnd=w.year+6;
     }
     for(let i=0;i<5;i++){const p=NX.World.genPlayer(w,r,{pos:['GK','CB','CM','RW','ST'][i],age:18,elite:true,ovr:NX.U.clamp(level-13+r.int(-5,4),56,76),region:d.country,wonderChance:.08});p.club=c.id;p.youth=true;p.level='U19';p.wage=300;p.contractEnd=w.year+3;p.potScout=NX.Youth.scoutRange(p,60,r);if(d.sleeper){nameHogwarts(w,p,c,i+23);p.contractEnd=w.year+5;}c.youth.push(p.id);tag(w,p,c);}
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
 for(const c of Object.values(w.clubs).filter(x=>x.eliteAI)){c.eliteRoster=true;delete c.rosterSimulated;}
 const arcadia=Object.values(w.clubs).find(c=>c.eliteKey==='arcadia');if(arcadia)count+=installLegends(w,arcadia,r,created.has('arcadia'));
 if(names)w._clubNames=names;else delete w._clubNames;
 w.classic.elite083=true;w.classic.elite084=true;w.classic.elite085=true;NX.LivingWorld.init(w,true);awaken(w);
 if(count)NX.News.add(w,'world','精英AI俱乐部加入足球世界','十家精英球队加入竞争；霍格沃茨开启两赛季沉睡期。');
 return count;
}
function upgrade(w){
 if(!w.classic||w.classic.elite085||w.week!==0||w.season?.results?.length||Object.keys(w.season?.played||{}).length||Object.keys(w.season?.europe?.results||{}).length)return false;
 const finances=Object.fromEntries(Object.values(w.clubs).map(c=>[c.id,c.fin.season])),stats=Object.fromEntries(Object.values(w.players).map(p=>[p.id,p.stats]));
 if(!ensure(w))return false;NX.Season.init(w);
 for(const [id,v] of Object.entries(finances))w.clubs[id].fin.season=v;for(const [id,v] of Object.entries(stats))w.players[id].stats=v;return true;
}
NX.Elite={ensure,upgrade,tag,portrait,crest,nameTaken,awaken};
})(globalThis.NX=globalThis.NX||{});
