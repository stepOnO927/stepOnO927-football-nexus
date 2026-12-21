(function(NX){'use strict';
function state(w){return w.webCommunity||={threads:{},reviews:{},seq:0};}
function thread(w,key){return state(w).threads[key]||={vote:0,comments:[]};}
function vote(w,key,value){if(!key||![-1,1].includes(value))return false;const t=thread(w,key);t.vote=t.vote===value?0:value;return true;}
function comment(w,key,text){text=String(text||'').trim();if(!key||!text||text.length>280)return false;const t=thread(w,key);t.comments.push({id:++state(w).seq,text,year:w.year,week:w.week});if(t.comments.length>40)t.comments.shift();return true;}
function review(w,id,stars,text){text=String(text||'').trim();if(!w.staff[id]||!Number.isInteger(stars)||stars<1||stars>5||!text||text.length>280)return false;state(w).reviews[id]={stars,text,year:w.year,week:w.week};return true;}
// Simulated fan community uses current actual match results and standings.
// NPC posts are game-generated, not real accounts or external messages.
function topics(w){
 const c=w.clubs[w.userClub],S=state(w),out=[];
 const last=(w.season.results||[]).filter(r=>r.h===c.id||r.a===c.id).slice(-3).reverse();
 const sentiment=(match,id)=>{const our=match.h===id?match.hs:match.as,opp=match.h===id?match.as:match.hs;return our>opp?'胜利':our<opp?'失利':'平局';};
 for(const m of last){const opp=w.clubs[m.h===c.id?m.a:m.h];if(!opp)continue;const result=sentiment(m,c.id),goals=m.hs+m.as,key='match:'+w.year+':'+m.key,base=8+goals*4+Math.round(Math.min(70,c.fans/20000));out.push({key,title:c.name+' '+(m.h===c.id?m.hs:m.as)+'–'+(m.h===c.id?m.as:m.hs)+' '+opp.name+' · '+result,votes:base,npc:[{who:'主场看台',text:result==='胜利'?'这场赢下来了，希望保持现在的表现。':result==='失利'?'这场没拿到想要的结果，下轮阵容需要调整。':'平局也有价值，但还需要提高效率。'},{who:'比赛数据观察员',text:'本场双方共打进 '+goals+' 球。'}]});}
 for(const L of w.leagues){const leader=NX.Season.table(w,L.id)[0];if(!leader)continue;const team=w.clubs[leader.id];out.push({key:'league:'+w.year+':'+L.id,title:L.name+' · '+team.name+' 领跑',votes:Math.max(1,leader.p*2+leader.pts),npc:[{who:'联赛观察员',text:team.name+' 当前 '+leader.p+' 场 '+leader.pts+' 分，净胜球 '+leader.gd+'。'}]});}
 if(!last.length)out.unshift({key:'club:'+w.year+':'+c.id,title:c.name+'：本赛季你最期待什么？',votes:Math.max(1,Math.round(c.fans/20000)),npc:[{who:'球迷社区',text:'新赛季即将开始，欢迎讨论青训、转会和联赛目标。'}]});
 // Preserve access to existing bookmarked/commented threads even after match topics roll off.
 for(const [key,t] of Object.entries(S.threads))if(t.comments.length&&!out.some(x=>x.key===key)&&t.title)out.push({key,title:t.title,votes:t.base||0,npc:[]});
 return out.slice(0,60);
}
function rememberTopic(w,t){const r=thread(w,t.key);r.title=t.title;r.base=t.votes;return r;}
NX.WebCommunity={state,thread,vote,comment,review,topics,rememberTopic};
})(globalThis.NX=globalThis.NX||{});
