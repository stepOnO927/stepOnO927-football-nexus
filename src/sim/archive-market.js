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
 NX.ArchiveMarket={seed};
})(globalThis.NX=globalThis.NX||{});
