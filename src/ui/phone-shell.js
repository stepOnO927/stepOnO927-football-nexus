// Original NEXUS shell: searchable apps, status, lock, shortcuts and recent apps.
// App bodies stay in dedicated modules; no legacy phone code takes over new controls.
(function(NX){'use strict';
const {h}=NX.UI;
const state=w=>w.phoneOS||={locked:false,theme:'dark',recent:[]};
function remember(w,id){if(!id)return;const s=state(w);s.recent=[id,...s.recent.filter(x=>x!==id)].slice(0,6);}
function home(w,mount,apps,open){
 const s=state(w);const frame=h('div',{class:'nexus-shell',style:{display:'flex',flexDirection:'column',gap:'8px',padding:'3px',background:s.theme==='light'?'#e7edf4':'',color:s.theme==='light'?'#15263e':''}});
 const button=(label,callback)=>h('button',{class:'btn ghost sm',onclick:callback},label);
 const reload=()=>{mount.replaceChildren();home(w,mount,apps,open);};
 const status=h('div',{class:'row between',style:{fontSize:'11px'}},h('b',null,w.year+' / W'+String(w.week).padStart(2,'0')),h('span',null,apps.reduce((n,x)=>n+(Number(x[3])||0),0)+' 条待处理'));
 frame.append(status);
 if(s.locked){frame.append(h('div',{class:'panel col',style:{minHeight:'350px',justifyContent:'center',alignItems:'center'}},h('h2',null,'NEXUS'),h('div',{class:'mono'},w.year+' · '+w.week+' 周'),h('div',{class:'hint'},'游戏内手机已锁定'),button('解锁',()=>{s.locked=false;reload();})));mount.append(frame);return;}
 frame.append(h('div',{class:'row between'},button('锁屏',()=>{s.locked=true;reload()}),button(s.theme==='dark'?'浅色':'深色',()=>{s.theme=s.theme==='dark'?'light':'dark';reload()}),button('最近使用',()=>{if(s.recent.length){recent.hidden=!recent.hidden;}})));
 const recent=h('div',{class:'row wrap',hidden:true},s.recent.map(id=>{const app=apps.find(a=>a[0]===id);return app?button(app[2],()=>open(id)):null;}));recent.hidden=true;frame.append(recent);
 const input=h('input',{type:'search',placeholder:'搜索 App',style:{width:'100%'},'aria-label':'搜索手机应用'});
 const grid=h('div',{class:'apps'});
 const render=()=>{const q=input.value.trim().toLowerCase();grid.replaceChildren(...apps.filter(([id,ic,label])=>(id+' '+label).toLowerCase().includes(q)).map(([k,ic,l,n])=>h('button',{class:'app',style:{border:'0',background:'transparent',color:'inherit'},onclick:()=>open(k)},h('i',{class:k==='footloop'?'fl-icon':k==='theychat'?'tc-icon':k==='taobao'?'tb-icon':''},ic,n?h('b',null,n):null),l)));};
 input.addEventListener('input',render);render();frame.append(input,grid);mount.append(frame);
}
NX.PhoneShell={home,remember,state};
})(globalThis.NX=globalThis.NX||{});
