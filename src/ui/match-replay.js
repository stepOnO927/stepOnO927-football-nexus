(function(NX){'use strict';
const {h}=NX.UI;
function openTrace(w,r){
 const trace=r.trace,frames=trace.frames,root=h('div',{class:'col',style:{width:'min(760px,90vw)'}}),pitch=h('canvas',{width:720,height:465,style:{width:'100%',maxWidth:'720px',background:'#215844',borderRadius:'9px'}}),clock=h('b',{class:'mono'}),score=h('h3',null,''),event=h('div',{class:'panel hint'}),slider=h('input',{type:'range',min:0,max:frames.length-1,value:0,'aria-label':'全场轨迹进度'}),speed=h('select',null,['1','2','4'].map(v=>h('option',{value:v},v+'×')));
 let i=0,timer=null;const stop=()=>{if(timer!==null)clearInterval(timer);timer=null;play.textContent='播放'};const paint=()=>{const f=frames[i],ctx=pitch.getContext('2d'),X=x=>18+x/1050*684,Y=y=>15+y/680*435;slider.value=String(i);clock.textContent=Math.floor(f[0]/60)+':'+String(f[0]%60).padStart(2,'0');score.textContent=(w.clubs[r.home]?.name||'主队')+' '+f[1]+'–'+f[2]+' '+(w.clubs[r.away]?.name||'客队');ctx.fillStyle='#215844';ctx.fillRect(0,0,720,465);ctx.strokeStyle='#dbe8db';ctx.lineWidth=2;ctx.strokeRect(X(0),Y(0),684,435);ctx.beginPath();ctx.moveTo(X(525),Y(0));ctx.lineTo(X(525),Y(680));ctx.stroke();ctx.beginPath();ctx.arc(X(525),Y(340),60,0,2*Math.PI);ctx.stroke();ctx.strokeRect(X(0),Y(138),X(165)-X(0),Y(542)-Y(138));ctx.strokeRect(X(885),Y(138),X(1050)-X(885),Y(542)-Y(138));for(const [id,x,y,t] of f[5]){ctx.fillStyle=t?'#f0b06f':'#78d7ff';ctx.beginPath();ctx.arc(X(x),Y(y),7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#142421';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillText(String(id+1),X(x),Y(y)+3);ctx.fillStyle='#fff';ctx.font='10px sans-serif';ctx.fillText(String(trace.names[id]||'').slice(0,9),X(x),Y(y)+19);}ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(X(f[3]),Y(f[4]),4,0,Math.PI*2);ctx.fill();const recent=r.events.filter(e=>e.min<=Math.floor(f[0]/60)).at(-1);event.textContent=recent?recent.min+'′ · '+recent.text:'开场阵型';if(i===frames.length-1)stop();};
 const play=h('button',{class:'btn primary',onclick:()=>{if(timer!==null){stop();return;}if(i===frames.length-1)i=0;play.textContent='暂停';timer=setInterval(()=>{i=Math.min(frames.length-1,i+Number(speed.value));paint()},350);paint();}},'播放');
 slider.addEventListener('input',()=>{stop();i=Number(slider.value);paint();});root.append(score,h('p',{class:'hint'},'全场实际轨迹 · 约30秒采样，非实时录像 · 蓝色主队 / 橙色客队'),pitch,h('div',{class:'row wrap'},clock,play,speed,slider,h('button',{class:'btn',onclick:()=>{stop();i=Math.min(i+1,frames.length-1);paint();}},'下一帧')),event);NX.UI.modal(root,{title:'NexusTube · 全场轨迹回放',onClose:stop});paint();
}
function open(w,r){
 if(r.trace?.frames?.length>1)return openTrace(w,r);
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
function section(w,body){const replays=w.matchReplays||[];body.append(h('h3',null,'可播放的真实比赛事件'),replays.length?replays.slice(0,12).map(r=>h('article',{class:'panel row between'},h('div',null,(w.clubs[r.home]?.name||'主队')+' '+r.homeScore+'–'+r.awayScore+' '+(w.clubs[r.away]?.name||'客队'),h('div',{class:'hint'},r.trace?.frames?.length>1?r.trace.frames.length+' 帧实际轨迹':r.events.length+' 个真实事件')),h('button',{class:'btn',onclick:()=>open(w,r)},'播放回放'))):h('p',{class:'hint'},'完成新比赛后自动记录关键事件；旧存档没有录像，以下保留文字简报。'));}
function board(trace,data,teams){
 if(!trace||!data)return null;
 const pitch=h('canvas',{width:720,height:470,style:{width:'100%',maxWidth:'700px',borderRadius:'10px'},'aria-label':'比赛战术图'});
 const desc=h('div',{class:'hint'}),detail=h('div',{class:'hint'});
 const side=h('select',{'aria-label':'分析球队'},teams.map((n,i)=>h('option',{value:i},n)));
 const mode=h('select',{'aria-label':'分析内容'},['射门与 xG','平均站位与传球','球员热力图','传球丢失位置'].map((n,i)=>h('option',{value:i},n)));
 const player=h('select',{'aria-label':'分析球员'});
 const ctx=pitch.getContext('2d'),X=x=>20+x*6.47,Y=y=>15+y*6.47;
 function paint(reset){
   const t=Number(side.value),m=Number(mode.value),rows=new Map();
   for(const frame of trace.frames)for(const [id,x,y,team] of frame[5]){
     if(team!==t)continue;
     if(!rows.has(id))rows.set(id,[]);
     rows.get(id).push([x/10,y/10]);
   }
   if(reset)player.replaceChildren(...[...rows.keys()].map(i=>h('option',{value:i},trace.names[i])));
   player.hidden=m!==2;
   ctx.fillStyle='#123c35';ctx.fillRect(0,0,720,470);
   ctx.strokeStyle='#7ea79a';ctx.lineWidth=1.4;ctx.strokeRect(20,15,679.35,439.96);
   ctx.strokeRect(X(52.5),15,0,439.96);
   for(const x of [0,88.5])ctx.strokeRect(X(x),Y(13.84),106.75,261);
   ctx.beginPath();ctx.arc(X(52.5),Y(34),59,0,Math.PI*2);ctx.stroke();
   const dot=(x,y,r,color)=>{ctx.beginPath();ctx.arc(X(x),Y(y),r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
   const shots=data.shots.filter(s=>s[0]===t),[n,xg]=data.stats[t];
   desc.textContent=(t?'进攻方向 ←':'进攻方向 →')+' · '+n+' 次射门 · xG '+xg.toFixed(2)+' · '+(!n?'缺少射门，尝试增加前场接应。':xg/n<.09?'单次机会质量较低，试着把球送进禁区再打门。':'平均每脚 xG '+(xg/n).toFixed(2));
   if(m===0){
     for(const [,x,y,xg,goal] of shots)dot(x,y,4+Math.sqrt(Math.max(0,xg))*16,goal?'#ffcf62':'#86e8edb0');
     detail.textContent='金色为进球，点越大机会越好。仅显示有坐标的射门。'+shots.filter(s=>s[4]).map(s=>s[6]+'′ '+s[5]).join(' · ');
   }else if(m===1){
     const means=new Map();
     for(const [id,pts] of rows)means.set(id,[0,1].map(k=>pts.reduce((s,p)=>s+p[k],0)/pts.length));
     const edges=data.edges.filter(([a,b])=>means.has(a)&&means.has(b)).slice(0,15);
     for(const [a,b,n] of edges){
       const [x,y]=means.get(a),[u,v]=means.get(b);
       ctx.strokeStyle='#8fe9d5a0';ctx.lineWidth=Math.min(9,1+n*.6);
       ctx.beginPath();ctx.moveTo(X(x),Y(y));ctx.lineTo(X(u),Y(v));ctx.stroke();
     }
     ctx.textAlign='center';ctx.font='bold 13px sans-serif';
     for(const [id,[x,y]] of means){dot(x,y,6,'#f6c861');ctx.fillStyle='white';ctx.fillText(trace.names[id],Math.min(652,Math.max(68,X(x))),Y(y)-10);}
     detail.textContent='采样平均位置 · 粗线代表双向成功传球较多。'+edges.slice(0,3).map(([a,b,n])=>trace.names[a]+' ↔ '+trace.names[b]+' '+n+' 次').join(' / ');
   }else if(m===2){
     const pts=rows.get(Number(player.value))||[];
     for(const [x,y] of pts){const g=ctx.createRadialGradient(X(x),Y(y),0,X(x),Y(y),43);g.addColorStop(0,'#ffca3d52');g.addColorStop(1,'#ff792000');dot(x,y,43,g);}
     detail.textContent=pts.length+' 个在场位置采样点 · 亮区代表活动密集。';
   }else{
     const losses=(trace.lost||[]).filter(a=>a[0]===t);
     for(const [,x,y] of losses)dot(x,y,6,'#ff8a70cc');
     const own=losses.filter(([,x])=>t?x>70:x<35).length;
     detail.textContent='记录到 '+losses.length+' 次传球丢失，其中后场 '+own+' 次。'+(own>=3?'后场出球风险较高，可让后腰回撤接应。':'');
   }
 }
 side.onchange=()=>paint(true);mode.onchange=player.onchange=()=>paint(false);paint(true);
 return h('div',{class:'col'},h('div',{class:'row wrap'},side,mode,player),desc,pitch,detail);
}
NX.ReplayUI={open,section,board};
})(globalThis.NX=globalThis.NX||{});
