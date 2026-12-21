(function(NX){'use strict';
function record(w,f,S){
 if(f.home!==w.userClub&&f.away!==w.userClub&&!f.final)return;
 const types=new Set(['goal','save','card','red','yellow','foul','sub','injury','offside','penalty']);
 const events=(S.events||[]).filter(e=>types.has(e.type)).map(e=>({min:Math.max(0,Math.min(130,Number(e.min)||0)),type:e.type,text:String(e.text||w.players[e.scorer]?.name||e.type).slice(0,180),team:e.team??e.side??null,scorer:e.scorer||null})).slice(-90);
 const replays=w.matchReplays||=[];if(replays.some(r=>r.key===f.key&&r.year===w.year))return;
 replays.unshift({key:f.key,year:w.year,week:w.week,home:f.home,away:f.away,homeScore:S.teams[0].score,awayScore:S.teams[1].score,events,quick:!!S._quick,trace:S.trace?.frames?.length>1?S.trace:null});while(replays.length>40)replays.pop();let full=0;for(const r of replays)if(r.trace&&++full>12)delete r.trace;
}
NX.MatchReplay={record};
})(globalThis.NX=globalThis.NX||{});
