// Worker entry — emitted after the same production logic modules by build.js.
'use strict';
self.onmessage=event=>{
 const {id,kind,world,build}=event.data||{};
 if(build!==NX.BUILD){self.postMessage({id,error:'worker build mismatch'});return;}
 try{
  NX.World2?.rehydrateEvo(world);
  let result;
  if(kind==='day')result=NX.Season.advanceDay(world);
  else if(kind==='week')result=NX.Season.advanceWeek(world,{},(done,total,label,closing)=>{
    self.postMessage({id,build,progress:{done,total,label,closing}});
  });
  else throw Error('unknown simulation command');
  self.postMessage({id,world,result,build:NX.BUILD});
 }catch(e){self.postMessage({id,error:String(e?.message||e),build:NX.BUILD});}
};
