// Original fictional opponents; no affiliation with real clubs or athletes.
(function(NX){'use strict';
const defs=[
 {key:'wolves',name:'曼彻斯特狼人',latin:'Manchester Werewolves',short:'MWW',country:'ENG',city:'Manchester',stadium:'Moonrise Arena',colors:['#172334','#87b4d1'],mark:'wolf',level:85,rep:84,style:'highpress',formation:'4-3-3',culture:'attack',strategy:[0.8,1.5,0.8,1.5,0.5],budget:180000000},
 {key:'mississippi',name:'密西西比州',latin:'Mississippi State Nexus',short:'MSN',country:'USA',city:'Jackson',stadium:'River Delta Stadium',colors:['#174f63','#d4a550'],mark:'river',level:78,rep:74,style:'counter',formation:'4-4-2',culture:'community',strategy:[1.4,0.7,0.3,1.15,1.4],budget:85000000},
 {key:'baltimore',name:'巴尔的摩联盟',latin:'Baltimore Alliance FC',short:'BAL',country:'USA',city:'Baltimore',stadium:'Alliance Harbor Arena',colors:['#34234f','#e6a35c'],mark:'bridge',level:82,rep:79,style:'totalfootball',formation:'4-2-3-1',culture:'youth',strategy:[1.7,1.4,0.5,1.1,0.6],budget:125000000},
 {key:'sadri',name:'萨德里',latin:'Sadri Sporting',short:'SDR',country:'KSA',city:'Riyadh',stadium:'Oasis Crown Arena',colors:['#174f3c','#efcb69'],mark:'star',level:84,rep:82,style:'tikitaka',formation:'4-2-3-1',culture:'commerce',strategy:[0.5,1.0,1.7,1.0,0.3],budget:240000000},
 {key:'arcadia',name:'阿卡迪亚重骑兵',latin:'Arcadia Heavy Cavaliers',short:'AHC',country:'GRE',city:'Tripoli',stadium:'Arcadian Citadel',colors:['#6c2637','#d5b679'],mark:'horse',level:81,rep:78,style:'lowblock',formation:'3-5-2',culture:'defense',strategy:[0.7,1.2,0.4,1.7,0.9],budget:105000000},
 {key:'liberty',name:'土耳其自由',latin:'Turkish Liberty FC',short:'TLF',country:'TUR',city:'Istanbul',stadium:'Liberty Bosphorus Arena',colors:['#a12943','#eeeeee'],mark:'bird',level:83,rep:81,style:'counter',formation:'4-3-3',culture:'attack',strategy:[1.05,1.25,0.7,1.55,1.0],budget:145000000},
 {key:'roxes',name:'骆克赛斯马赖顿',latin:'Roxes Marighton FC',short:'RMF',country:'ENG',city:'Brighton',stadium:'Marighton Crown Park',colors:['#34285e','#d3b5ff'],mark:'crown',level:86,rep:84,style:'totalfootball',formation:'4-2-3-1',culture:'attack',strategy:[1.0,1.6,1.0,1.2,0.4],budget:200000000},
 {key:'portugal-union',name:'葡萄牙联盟',latin:'Portuguese Alliance FC',short:'PAF',country:'POR',city:'Lisbon',stadium:'Atlantic Union Arena',colors:['#125945','#eba956'],mark:'compass',level:84,rep:82,style:'tikitaka',formation:'4-3-3',culture:'youth',strategy:[1.8,1.3,0.4,1.4,0.8],budget:150000000},
 {key:'stockholm-city',name:'斯德哥尔摩城',latin:'Stockholm City Nexus',short:'SCN',country:'SWE',city:'Stockholm',stadium:'Nordic Light Stadium',colors:['#164f86','#f0d377'],mark:'aurora',level:80,rep:76,style:'highpress',formation:'4-4-2',culture:'community',strategy:[1.25,1.6,0.2,1.3,1.25],budget:95000000}
];
const by=Object.fromEntries(defs.map(d=>[d.key,d]));
NX.EliteData={defs,by,atlasCount:6,cells:7,portraitCount:294};
})(globalThis.NX=globalThis.NX||{});
