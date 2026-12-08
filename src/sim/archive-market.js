// Source-linked additional historical talent. The existing national and club pools take priority.
(function(NX){'use strict';
 const normalize=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const sig=(name,birth,nat)=>normalize(name)+':'+birth+':'+nat;
 function seed(w,target=132){
  if(w.archiveMarketVersion)return 0;
  const occupied=new Set(),people=new Set();
  for(const p of Object.values(w.players).filter(p=>p.real)){people.add(p.person);const birth=p.archiveBirth??(p.era-p.age);for(const n of [p.latin,p.name])if(n)occupied.add(sig(n,birth,p.nat));}
  const buckets={}, variants=Object.values(NX.ClubArchive.eras).sort((a,b)=>Math.abs(a.era-w.year)-Math.abs(b.era-w.year)||a.era-b.era);
  const rng=new NX.RNG(w.seed+':archive-market-v1');
  for(const e of variants)for(const p of NX.ClubArchive.roster(e.club,e.era)){
   const age=p.year-p.birth,family=NX.M.FAMILY[p.pos];
   if(!p.verified||!p.source||age<17||age>39||!family||people.has(p.person)||occupied.has(sig(p.latin,p.birth,p.nat))||occupied.has(sig(p.cn,p.birth,p.nat)))continue;
   people.add(p.person);for(const n of [p.latin,p.cn])occupied.add(sig(n,p.birth,p.nat));
   const band=age<=21?'youth':age<=29?'prime':age<=34?'experienced':'veteran';
   (buckets[family+':'+band]||=[]).push(p);
  }
  for(const k in buckets)buckets[k]=rng.shuffle(buckets[k]);
  let added=0;
  while(added<target){let found=false;for(const k of Object.keys(buckets).sort()){if(added>=target)break;const e=buckets[k].pop();if(!e)continue;found=true;const p=NX.World.makeReal(w,rng,e);p.origin='historical-market';p.contractEnd=null;p.archiveMarket=true;w.players[p.id]=p;w.freeAgents.push(p.id);w.realUsed[e.person]=e.key;added++;}if(!found)break;}
  w.archiveMarketVersion=1;w.archiveMarketAdded=added;return added;
 }
 // A persistent cross-era career intake sourced from historical tournament records.
 const shape={GK:[0,2,-2,1,-3,-4],CB:[-5,-26,-7,-12,5,4],LB:[7,-22,0,0,4,0],RB:[7,-22,0,0,4,0],CM:[-3,-4,6,3,-8,0],CDM:[-4,-11,5,-2,5,4],CAM:[4,4,7,6,-22,-5],ST:[5,9,-8,1,-25,4],CF:[4,6,0,3,-24,1],LW:[9,3,0,8,-26,-5],RW:[9,3,0,8,-26,-5],LM:[6,-2,3,5,-15,0],RM:[6,-2,3,5,-15,0]};
 const positions={G:['GK'],D:['CB','LB','RB','CB'],M:['CM','CDM','CAM','CM'],A:['ST','LW','RW','CF']};
 const identity=(name,birth)=>normalize(name)+':'+birth;
 const aliases=e=>[e.latin,e.cn,e.article,e.person].filter(Boolean).map(n=>identity(n,e.birth));
 const clubKey=n=>normalize(String(n||'').replace(/^(?:fc|afc|cf)\.?\s+|\s+(?:fc|afc|cf)\.?$/gi,''));
 let catalog;
 function entries(){
  if(catalog)return catalog;const records=[];
  for(const [nat,versions] of Object.entries(NX.NationalArchive||{}))for(const [year,source,rows] of versions)for(const [latin,cn,birth,family,hint,caps,club,article] of rows){
    const age=year-birth;if(!latin||!birth||!source||!positions[family]||age<17||age>39)continue;
    const identityKey=normalize(article||latin)+':'+birth;
    const pos=NX.M.FAMILY[hint]===family?hint:positions[family][NX.hashStr(identityKey)%positions[family].length];
    records.push({kind:'national',latin,cn:cn||latin,birth,nat,year,source,family,pos,caps:caps||0,club,article,person:'archive:'+identityKey,key:'career-real-'+NX.hashStr(identityKey).toString(36),age});
  }
  for(const era of Object.values(NX.ClubArchive.eras))for(const e of NX.ClubArchive.roster(era.club,era.era)){const age=e.year-e.birth,family=NX.M.FAMILY[e.pos];if(!e.verified||!e.source||age<17||age>39||!positions[family])continue;records.push({...e,kind:'club',age,family,caps:0,clubApps:e.archiveApps||0});}
  return catalog=records;
 }
 function ordinary(w,p){return !!(w.classic||w.settings?.classic)&&w.settings?.mode!=='sandbox'&&!p.real&&!p.eliteGenerated&&!p.elitePersonKey&&!p.hogwartsKey&&!w.clubs[p.club]?.eliteAI;}
 function potential(w,p){const h=NX.hashStr(w.seed+':ordinary-potential:'+p.id)%100;return h<3?95:h<12?92:89;}
 function balance(w){
   for(const p of Object.values(w.players)){
     if(p.retired||!ordinary(w,p)||p.originalBalance===1)continue;
     const limit=potential(w,p),target=Math.min(p.ovr,Math.max(85,limit-1));
     if(p.ovr>=90&&p.ovr>target){for(let i=0;i<5&&p.ovr>target;i++){const d=target-p.ovr;for(const k in p.sub)p.sub[k]=NX.U.clamp(p.sub[k]+d,10,99);NX.M.recompute(p);}}
     p.pot=Math.max(p.ovr,Math.min(p.pot||p.ovr,limit));p.value=NX.M.value(p);
     p.originalBalance=1;
     const sig=w.signatures?.['sig_'+p.id];if(sig){for(const k in sig.eff)sig.eff[k]=Math.max(1,Math.round(sig.eff[k]*.7));NX.Skills.regSig('sig_'+p.id,sig);}
   }
 }
 function intake(w,initial=520,seasonal=240){
  if(!w.classic)return {added:0,assigned:0};
  const S=w.realCareer||={years:{},seen:{},total:0};S.years||={};S.seen||={};w.realUsed||={};
  if(S.years[w.year])return {added:0,assigned:0};
  const existing=new Set(Object.keys(w.realUsed)),usedKeys=new Set(Object.values(w.realUsed));
  for(const p of Object.values(w.players))if(p.real){
   existing.add(p.person);usedKeys.add(p.realKey);
   const birth=p.archiveBirth??p.era-p.age;if(Number.isFinite(birth))for(const name of [p.latin,p.name,p.person])if(name)S.seen[identity(name,birth)]=true;
  }
  const target=S.total?seasonal:initial,rng=new NX.RNG(w.seed+':career-intake:'+w.year);
  const all=entries(),realClubs=Object.values(w.clubs).filter(c=>c.real&&!c.eliteAI&&c.id!==w.userClub);
  const byClub=new Map();for(const c of realClubs)for(const n of [c.realKey,c.latin,c.name,NX.ClubArchive.clubs[c.realKey]?.latin])if(n)byClub.set(clubKey(n),c);
  const tierMap=new Map(w.leagues.map(l=>[l.id,l.tier]));
  const clubs=realClubs.filter(c=>(tierMap.get(c.league)??3)<=1);
  const levels=new Map();const levelOf=(c,fam)=>{const k=c.id+':'+fam;if(levels.has(k))return levels.get(k);const peers=c.squad.map(id=>w.players[id]).filter(x=>x&&NX.M.FAMILY[x.pos]===fam).sort((a,b)=>b.ovr-a.ovr).slice(0,fam==='G'?1:fam==='A'?3:4),v=NX.U.avg(peers.map(x=>x.ovr))||55;levels.set(k,v);return v;};
  const grouped=new Map();
  for(const e of all){
   if(existing.has(e.person)||usedKeys.has(e.key)||aliases(e).some(k=>S.seen[k]))continue;
   const n=NX.Nation.BY[e.nat],historic=byClub.get(clubKey(e.club));
   const strength=n?.strength??58,clubStrength=historic?.archiveLevel||historic?.reputation||strength-5;
   const score=Math.max(strength-7,clubStrength-5)+Math.min(8,e.caps/9)+Math.min(5,(e.clubApps||0)/7)+(e.age<=24?5:0)-Math.max(0,e.age-32)*1.8;
   const rank=score+Math.max(0,12-Math.abs(e.year-Math.min(2024,w.year))*.5)+(NX.hashStr(w.seed+':'+e.key+':'+w.year)%100)/5;
   const k=e.person,old=grouped.get(k);if(!old||rank>old.rank)grouped.set(k,{e,rank,score,historic});
  }
  const ranked=[...grouped.values()].sort((a,b)=>b.rank-a.rank||a.e.key.localeCompare(b.e.key));
  const buckets={G:[],D:[],M:[],A:[]};for(const x of ranked)buckets[x.e.family].push(x);
  const limits={G:Math.round(target*.1),D:Math.round(target*.32),M:Math.round(target*.32),A:Math.round(target*.26)};
  const selected=[];for(const fam of Object.keys(buckets))selected.push(...buckets[fam].slice(0,limits[fam]));
  const selectedSet=new Set(selected);for(const x of ranked)if(!selectedSet.has(x)){selectedSet.add(x);selected.push(x);}
  let added=0,assigned=0;const touched=new Set(),counts=new Map();
  for(const {e,score,historic} of selected){
   if(added>=target||existing.has(e.person)||aliases(e).some(k=>S.seen[k]))continue;
   const age=e.age,r=new NX.RNG(e.key+':'+e.year),rating=NX.U.clamp(Math.round(score+r.normal(0,3.2)-(age<=19?4:0)),42,94);
   const attrs=shape[e.pos].map(v=>NX.U.clamp(rating+v+r.int(-3,3),15,99));
   const p=NX.World.makeReal(w,r,{...e,attrs,verified:true,alt:null});
   for(let i=0;i<7&&p.ovr!==rating;i++){const diff=rating-p.ovr;for(const k in p.sub)p.sub[k]=NX.U.clamp(p.sub[k]+diff,10,99);NX.M.recompute(p);}
   p.pot=NX.U.clamp(p.ovr+Math.round(Math.max(0,27-age)*1.15)+Math.min(3,Math.round(e.caps/30)),p.ovr,99);
   p.rarity=NX.M.rarityOf(p.ovr).id;p.maxRarity=p.rarity;p.value=NX.M.value(p);p.wage=NX.M.wageFor(p);
   p.realCareerIntake=true;p.origin='career-archive';p.intakeYear=w.year;p.careerArchive={kind:e.kind,year:e.year,source:e.source,positionFamily:e.family,club:e.club};if(e.kind==='national')p.nationalArchive={year:e.year,source:e.source,positionFamily:e.family,club:e.club};
   p.history[0].note='真实历史名单来源；游戏中的能力、年龄重现和去向为模拟';
   const boundary=w.week===0||w.week>NX.Classic.lastWeek(w);
   if(historic&&/毕尔巴鄂竞技|Athletic (?:Club|Bilbao)/i.test(historic.name+' '+historic.latin))p.basqueEligible=true;
   const replacements=new Map();const weak=c=>{if(!boundary||c.squad.length<30)return null;const key=c.id+':'+e.family;if(!replacements.has(key)){const starters=new Set(c.lineup?.slots||[]),out=c.squad.map(id=>w.players[id]).filter(q=>q&&!q.real&&!q.eliteGenerated&&!q.loan&&!q.untouchable&&!starters.has(q.id)&&NX.M.FAMILY[q.pos]===e.family&&p.ovr>=q.ovr+4&&(!q.contractEnd||q.contractEnd<=w.year||c.money>=Math.round(q.wage*26*Math.max(.5,q.contractEnd-w.year)))).sort((x,y)=>x.ovr-y.ovr)[0];replacements.set(key,out||null);}return replacements.get(key);};
   const viable=c=>c&&!c.eliteAI&&c.id!==w.userClub&&(counts.get(c.id)||0)<5&&NX.LivingWorld.eligible(c,p)&&(c.squad.length<30||weak(c));
   // Prefer original historical club; other placements are explicitly simulated.
   let c=viable(historic)?historic:null;
   if(!c&&added%4!==3&&p.ovr>=65){
    const options=clubs.filter(viable).map(c=>{const level=levelOf(c,e.family);
     return {c,v:(c.country===e.nat?8:0)+Math.max(-12,Math.min(14,p.ovr-level))+(c.squad.length<23?8:0)-(counts.get(c.id)||0)*5-Math.abs(c.reputation-p.ovr)*.18};}).sort((a,b)=>b.v-a.v||a.c.id.localeCompare(b.c.id));
    c=options[0]?.c;
   }
   if(c&&c.squad.length>=30){const q=weak(c);if(!q)c=null;else if(!q.contractEnd||q.contractEnd<=w.year)NX.Market.releaseToFree(w,q,'合同到期');else if(!NX.Market.release(w,c,q).ok)c=null;}
   if(c){NX.World.signPlayer(w,p,c,rng);p.history.push({year:w.year,club:c.name,note:'生涯档案补充（模拟加盟）'});counts.set(c.id,(counts.get(c.id)||0)+1);touched.add(c.id);levels.delete(c.id+':'+e.family);assigned++;}
   else{p.contractEnd=null;w.freeAgents.push(p.id);}
   w.realUsed[e.person]=e.key;existing.add(e.person);usedKeys.add(e.key);for(const k of aliases(e))S.seen[k]=true;added++;
  }
  for(const id of touched)NX.Club.autoLineup(w,w.clubs[id]);
  S.years[w.year]={added,assigned};S.total+=added;
  if(added)NX.News.add(w,'world','真实球员档案补充','本赛季加入 '+added+' 名历史真实球员，其中 '+assigned+' 名进入AI俱乐部，其他进入自由市场（游戏能力与去向为模拟）。');
  return {added,assigned};
 }
 NX.ArchiveMarket={seed,intake,balance,ordinary,potential,entries};
})(globalThis.NX=globalThis.NX||{});
