// Versioned world expansion. All club identity migrations occur at an unplayed season boundary.
(function(NX){'use strict';
const H=NX.HeritageData,norm=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const regionCountries=new Set([...H.countries,'POR','NED','BEL','SCO']);
const priority=c=>H.priority(c);
function ensure(w){
  if(!w.classic||w.classic.heritage082)return 0;
  const catalog=NX.ClubArchive.clubs;
  const used=new Set(Object.values(w.clubs).filter(c=>c.realKey).map(c=>c.realKey));
  const rng=new NX.RNG(w.seed+':heritage082:'+w.year);
  const names=w._clubNames;w._clubNames=new Set(Object.values(w.clubs).map(c=>c.name));
  const persons=new Set(Object.values(w.players).filter(p=>p.real).map(p=>p.person).filter(Boolean));
  const aliases=new Set(Object.values(w.players).filter(p=>p.real).map(p=>norm(p.latin||p.name)+':'+(p.archiveBirth||p.birthYear)+':'+p.nat));
  w.realUsed ||= {};
  let changed=0;
  const newClub=(key,rc)=>{
    const level=rc.level||77,c=NX.World.genClub(w,rng,0,{name:rc.name,short:key,region:rc.country in NX.REGIONS?rc.country:'ENG',city:rc.city,colors:rc.colors,stadium:rc.stadium,style:rc.template});
    Object.assign(c,{real:true,realKey:key,country:rc.country,latin:rc.latin,era:rc.era,archiveLevel:level,reputation:NX.U.clamp(level+rng.int(-3,3),48,95),formation:rc.formation||'4-3-3',flag:NX.Nation.BY[rc.country]?.flag||'🏳️',mixedHistory:!!rc.mixed});
    for(const e of NX.ClubArchive.activeRoster(key,rc.era)){
      const alias=norm(e.latin||e.cn)+':'+e.birth+':'+e.nat;
      if(persons.has(e.person)||w.realUsed[e.person]||aliases.has(alias))continue;
      const p=NX.World.makeReal(w,rng,e);NX.World.signPlayer(w,p,c,rng);persons.add(e.person);aliases.add(alias);w.realUsed[e.person]=e.key;
    }
    c.rosterSimulated=c.squad.length<11;
    NX.World.fillSquad(w,rng,c,level);NX.World.genYouth(w,rng,c,5,level-4);
    for(const role of NX.Club.STAFF_ROLES){const s=NX.World.genStaff(w,rng,role.id,level);s.club=c.id;c.staff[role.id]=s.id;}
    NX.Club.autoLineup(w,c);NX.Club.assignSponsor(w,c,rng);return c;
  };
  const add=(l,id)=>{if(!l.clubs.includes(id))l.clubs.push(id);w.clubs[id].league=l.id;};
  const newLeague=(id,tier,country,name)=>{let l=w.leagues.find(x=>x.id===id);if(!l){l={id,tier,country,name,short:country,clubs:[]};w.leagues.push(l);}return l;};
  const reserve=(country,id)=>{
    let l=w.leagues.find(x=>x.country===country&&x.tier===1&&x.clubs.length<20);
    if(!l){let i=1;while(w.leagues.some(x=>x.id==='HR-'+country+'-'+i&&x.clubs.length>=20))i++;l=newLeague('HR-'+country+'-'+i,2,country,country+' 历史预备联赛');}
    add(l,id);
  };
  const place=c=>{
    const country=c.country;
    let l=w.leagues.find(x=>x.country===country&&x.tier===0);
    if(!l)l=newLeague('R-'+country,0,country,(NX.Nation.BY[country]?.name||country)+' 地区联赛');
    const cap=NX.Classic.domestic.find(x=>x[0]===country)?.[2]||20;
    if(l.clubs.length<cap){add(l,c.id);return;}
    const choices=l.clubs.filter(id=>id!==w.userClub).map(id=>w.clubs[id]).filter(x=>!x.real||priority(c)>priority(x)&&H.featured.has(c.realKey)).sort((a,b)=>Number(a.real)-Number(b.real)||priority(a)-priority(b));
    if(choices.length){const victim=choices[0];l.clubs[l.clubs.indexOf(victim.id)]=c.id;c.league=l.id;reserve(country,victim.id);}
    else reserve(country,c.id);
  };
  const keys=Object.keys(catalog).filter(key=>regionCountries.has(catalog[key].country)).sort((a,b)=>Number(H.featured.has(b))-Number(H.featured.has(a))||Number(!!H.by[b])-Number(!!H.by[a])||(catalog[b].level||85)-(catalog[a].level||85));
  for(const key of keys){
    if(used.has(key))continue;
    const rc=NX.ClubArchive.nearest(key,w.year)||catalog[key];if(!rc)continue;
    const aka=({PSV:['PSV'],USG:['Union SG'],AZA:['AZ'],SCP:['Sporting CP'],CBG:['Club Brugge']})[key]||[];
    const accepted=new Set([rc.name,rc.latin,...aka].map(norm));
    const existing=Object.values(w.clubs).find(c=>c.id!==w.userClub&&!c.real&&!c.realKey&&c.country===rc.country&&accepted.has(norm(c.name)));
    if(existing){Object.assign(existing,{real:true,realKey:key,latin:rc.latin,era:rc.era,rosterSimulated:true,archiveLevel:rc.level||74});}
    else place(newClub(key,rc));
    used.add(key);changed++;
  }
  // The five explicitly requested sides start in their actual domestic top flight.
  for(const key of H.featured){
    const c=Object.values(w.clubs).find(c=>c.realKey===key);
    const top=c&&w.leagues.find(l=>l.country===c.country&&l.tier===0),old=c&&w.leagues.find(l=>l.id===c.league);
    if(!c||!top||!old||top===old||c.id===w.userClub)continue;
    const victim=top.clubs.filter(id=>id!==w.userClub&&!H.featured.has(w.clubs[id].realKey)).sort((a,b)=>priority(w.clubs[a])-priority(w.clubs[b]))[0];
    if(!victim)continue;
    top.clubs[top.clubs.indexOf(victim)]=c.id;old.clubs[old.clubs.indexOf(c.id)]=victim;c.league=top.id;w.clubs[victim].league=old.id;changed++;
  }
  // Real one-team associations share a regional competition instead of inventing filler clubs.
  const singles=w.leagues.filter(l=>l.id.startsWith('R-')&&l.tier===0&&regionCountries.has(l.country)&&l.clubs.length===1);
  if(singles.length){const regional=newLeague('EU-REG',0,'EUR','欧洲地区联赛');for(const l of singles){add(regional,l.clubs[0]);w.leagues=w.leagues.filter(x=>x!==l);}changed++;}
  if(names)w._clubNames=names;else delete w._clubNames;
  w.classic.heritage082=true;
  if(changed)NX.LivingWorld.init(w,true);
  return changed;
}
function upgrade(w){
  if(!w.classic||w.classic.heritage082||w.week!==0||w.season?.results?.length||Object.keys(w.season?.played||{}).length||Object.keys(w.season?.europe?.results||{}).length)return false;
  const finances=Object.fromEntries(Object.values(w.clubs).map(c=>[c.id,c.fin.season])),stats=Object.fromEntries(Object.values(w.players).map(p=>[p.id,p.stats]));
  if(!ensure(w))return false;
  NX.Season.init(w);
  for(const [id,value] of Object.entries(finances))w.clubs[id].fin.season=value;
  for(const [id,value] of Object.entries(stats))w.players[id].stats=value;
  return true;
}
NX.Heritage={ensure,upgrade};
})(globalThis.NX=globalThis.NX||{});
