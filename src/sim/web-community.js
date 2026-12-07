(function(NX){'use strict';
function state(w){return w.webCommunity||={threads:{},reviews:{},seq:0};}
function thread(w,key){return state(w).threads[key]||={vote:0,comments:[]};}
function vote(w,key,value){if(!key||![-1,1].includes(value))return false;const t=thread(w,key);t.vote=t.vote===value?0:value;return true;}
function comment(w,key,text){text=String(text||'').trim();if(!key||!text||text.length>280)return false;const t=thread(w,key);t.comments.push({id:++state(w).seq,text,year:w.year,week:w.week});if(t.comments.length>40)t.comments.shift();return true;}
function review(w,id,stars,text){text=String(text||'').trim();if(!w.staff[id]||!Number.isInteger(stars)||stars<1||stars>5||!text||text.length>280)return false;state(w).reviews[id]={stars,text,year:w.year,week:w.week};return true;}
NX.WebCommunity={state,thread,vote,comment,review};
})(globalThis.NX=globalThis.NX||{});
