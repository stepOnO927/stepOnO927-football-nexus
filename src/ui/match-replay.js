(function(NX){'use strict';
const {h}=NX.UI;
function open(w,r){
 const root=h('div',{class:'col',style:{width:'min(680px,85vw)'}}),events=r.events.slice().sort((a,b)=>a.min-b.min);
 const title=h('h2',null,(w.clubs[r.home]?.name||'主队')+' '+r.homeScore+'–'+r.awayScore+' '+(w.clubs[r.away]?.name||'客队'));
 const slider=h('input',{type:'range',min:0,max:Math.max(1,events.length),value:0,'aria-label':'比赛事件进度'});
 const clock=h('strong',{class:'mono'},'开场'),feed=h('div',{class:'col',style:{minHeight:'140px',maxHeight:'320px',overflow:'auto'}}),current=h('div',{class:'panel',style:{padding:'25px',textAlign:'center'}},'等待事件');
 let i=0,timer=null;const stop=()=>{if(timer!==null)clearInterval(timer);timer=null;play.textContent='播放'};
 const paint=()=>{slider.value=String(i);const e=events[i-1];clock.textContent=e?e.min+'′':'开场';current.textContent=e?e.text:'等待事件';feed.replaceChildren(...events.slice(0,i).reverse().map(x=>h('div',{class:'panel'},x.min+'′ · '+x.text)));if(i>=events.length)stop();};
 const play=h('button',{class:'btn primary',onclick:()=>{if(timer!==null){stop();return;}if(!events.length)return;if(i>=events.length)i=0;play.textContent='暂停';timer=setInterval(()=>{i=Math.min(events.length,i+1);paint()},750);paint();}},'播放');
 slider.addEventListener('input',()=>{stop();i=Math.min(events.length,+slider.value);paint();});
 root.append(title,h('p',{class:'hint'},'真实存档事件回放 · 非完整比赛录像 · '+r.year+'年第'+r.week+'周'),clock,current,h('div',{class:'row'},play,slider,h('button',{class:'btn',onclick:()=>{stop();i=Math.min(i+1,events.length);paint();}},'下一事件')),events.length?feed:h('p',{class:'hint'},'本场没有保存关键事件。'));
 NX.UI.modal(root,{title:'NexusTube · 比赛事件回放',onClose:stop});
}
function section(w,body){const replays=w.matchReplays||[];body.append(h('h3',null,'可播放的真实比赛事件'),replays.length?replays.slice(0,12).map(r=>h('article',{class:'panel row between'},h('div',null,(w.clubs[r.home]?.name||'主队')+' '+r.homeScore+'–'+r.awayScore+' '+(w.clubs[r.away]?.name||'客队'),h('div',{class:'hint'},r.events.length+' 个真实事件')),h('button',{class:'btn',onclick:()=>open(w,r)},'播放回放'))):h('p',{class:'hint'},'完成新比赛后自动记录关键事件；旧存档没有录像，以下保留文字简报。'));}
NX.ReplayUI={open,section};
})(globalThis.NX=globalThis.NX||{});
