(function(NX){'use strict';
let worker=null,seq=0,pending=null;
function reset(){if(worker){worker.terminate();worker=null;}}
function run(w,kind='week'){
 if(!w.classic||typeof Worker==='undefined'||typeof location==='undefined'||!/^https?:$/.test(location.protocol)||pending)return Promise.resolve(null);
 return new Promise(resolve=>{
  const id=++seq,timer=setTimeout(()=>done(null,true),180000);
  const done=(value,dispose=false)=>{if(pending?.id!==id)return;clearTimeout(timer);pending=null;if(dispose)reset();resolve(value);};
  pending={id,done};
  try{
   if(!worker){
    worker=new Worker(new URL('season-worker.js?v='+encodeURIComponent(NX.BUILD),location.href));
    worker.onerror=()=>pending?.done(null,true);worker.onmessageerror=()=>pending?.done(null,true);
    worker.onmessage=e=>{const p=pending,d=e.data;if(!p||d?.id!==p.id)return;if(d.progress&&d.build===NX.BUILD){
      const {done,total,label,closing}=d.progress;
      NX.UI.busy?.(true,closing?label:'第 '+w.week+' 周 · '+done+'/'+total+' 场  '+label,closing?.94:.9*done/Math.max(1,total));
      return;
    }
    if(d.error||d.build!==NX.BUILD||!d.world){p.done(null,true);return;}p.done(d);};
   }
   worker.postMessage({id,kind,world:w,build:NX.BUILD});
  }catch(e){done(null,true);}
 }).then(d=>{
  if(!d||NX.UI.App.w!==w)return null;
  // Commit only after the full simulation succeeds. Errors never mutate live state.
  for(const k of Object.keys(w))delete w[k];Object.assign(w,d.world);NX.World2?.rehydrateEvo(w);
  return d.result||{ok:true};
 });
}
NX.SeasonWorker={run};
})(globalThis.NX=globalThis.NX||{});
