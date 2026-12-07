// Club cards and suspensions (save v4 additive). Club competitions do not share yellow-card counts.
(function(NX){'use strict';
 const threshold={league:8,cup:5,europe:5,continental:5};
 function serve(w,f){for(const cid of [f.home,f.away])for(const id of [...new Set([...(w.clubs[cid]?.squad||[]),...(w.clubs[cid]?.youth||[])])]){const p=w.players[id];if(p?.ban>0)p.ban--;}}
 function record(p,f,ps,year){
  p.stats ||= {};
  if(ps.yellow)p.stats.yel=(p.stats.yel||0)+Number(ps.yellow);
  if(ps.red){p.stats.red=(p.stats.red||0)+1;p.ban=Math.max(p.ban||0,1);return;}
  if(!ps.yellow)return;
  const comp=f.comp||'league';
  if(p.cardLedger?.year!==year)p.cardLedger={year,counts:{}};
  let counts=p.cardLedger.counts;counts[comp]=(counts[comp]||0)+Number(ps.yellow);
  const limit=threshold[comp]||8;
  if(counts[comp]>=limit){counts[comp]-=limit;p.ban=Math.max(p.ban||0,1);}
 }
 NX.Suspensions={threshold,serve,record};
})(globalThis.NX=globalThis.NX||{});
