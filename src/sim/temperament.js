(function(NX){'use strict';
function profile(w,p){
 const rating=p.ovr??p.rating??50,ambition=p.ambition??55,professionalism=p.professionalism??55;
 const chance=NX.U.clamp((rating>=95?.73:rating>=90?.55:rating>=85?.35:rating>=80?.22:rating>=70?.12:.06)+(ambition-50)*.002-(professionalism-50)*.0015+(p.personality==='ambitious'?.12:p.personality==='lone'?.07:p.personality==='model'?-.08:0),.025,.92);
 const roll=NX.hashStr((w?.seed||'nexus')+':ego:'+p.id)%10000/10000,arrogant=roll<chance;
 const pride=NX.U.clamp(Math.round(35+rating*.28+ambition*.22+(arrogant?20:0)-(professionalism-50)*.09),0,100);
 const confidence=NX.U.clamp(Math.round(rating*.6+(p.morale??p.satisfaction??70)*.23+ambition*.17+(arrogant?7:0)),0,100);
 return {chance,arrogant,pride,confidence,label:arrogant?'骄傲强势':pride>=72?'自信进取':'务实'};
}
NX.Temperament={profile};
})(globalThis.NX=globalThis.NX||{});
