// 阵型与战术体系
(function (NX) {
  'use strict';
  // 坐标：x 0=本方球门 1=对方球门；y 0=左侧边线（面向进攻方向的左手） 1=右侧
  const F = {
    '4-3-3': [['GK', .04, .5], ['LB', .2, .14], ['CB', .17, .38], ['CB', .17, .62], ['RB', .2, .86], ['CM', .42, .3], ['CDM', .35, .5], ['CM', .42, .7], ['LW', .68, .16], ['ST', .74, .5], ['RW', .68, .84]],
    '4-4-2': [['GK', .04, .5], ['LB', .2, .14], ['CB', .17, .38], ['CB', .17, .62], ['RB', .2, .86], ['LM', .45, .14], ['CM', .4, .4], ['CM', .4, .6], ['RM', .45, .86], ['ST', .72, .4], ['ST', .72, .6]],
    '4-2-3-1': [['GK', .04, .5], ['LB', .2, .14], ['CB', .17, .38], ['CB', .17, .62], ['RB', .2, .86], ['CDM', .34, .4], ['CDM', .34, .6], ['LM', .56, .18], ['CAM', .56, .5], ['RM', .56, .82], ['ST', .76, .5]],
    '4-1-4-1': [['GK', .04, .5], ['LB', .2, .14], ['CB', .17, .38], ['CB', .17, .62], ['RB', .2, .86], ['CDM', .32, .5], ['LM', .5, .14], ['CM', .47, .38], ['CM', .47, .62], ['RM', .5, .86], ['ST', .75, .5]],
    '3-5-2': [['GK', .04, .5], ['CB', .17, .3], ['CB', .15, .5], ['CB', .17, .7], ['LM', .45, .1], ['CM', .4, .34], ['CDM', .33, .5], ['CM', .4, .66], ['RM', .45, .9], ['ST', .72, .4], ['ST', .72, .6]],
    '3-4-3': [['GK', .04, .5], ['CB', .17, .3], ['CB', .15, .5], ['CB', .17, .7], ['LM', .43, .12], ['CM', .4, .4], ['CM', .4, .6], ['RM', .43, .88], ['LW', .68, .2], ['ST', .74, .5], ['RW', .68, .8]],
    '5-3-2': [['GK', .04, .5], ['LB', .22, .1], ['CB', .15, .3], ['CB', .14, .5], ['CB', .15, .7], ['RB', .22, .9], ['CM', .4, .3], ['CDM', .36, .5], ['CM', .4, .7], ['ST', .7, .4], ['ST', .7, .6]],
    '4-2-2-2': [['GK', .04, .5], ['LB', .2, .14], ['CB', .17, .38], ['CB', .17, .62], ['RB', .2, .86], ['CDM', .34, .4], ['CDM', .34, .6], ['CAM', .55, .25], ['CAM', .55, .75], ['ST', .73, .4], ['ST', .73, .6]],
    '4-3-1-2': [['GK', .04, .5], ['LB', .2, .14], ['CB', .17, .38], ['CB', .17, .62], ['RB', .2, .86], ['CM', .4, .3], ['CDM', .35, .5], ['CM', .4, .7], ['CAM', .57, .5], ['ST', .73, .4], ['ST', .73, .6]],
  };
  const TEMPLATES = {
    balanced: { name: '均衡体系', line: 3, width: 3, defWidth: 3, press: 3, tempo: 3, passing: 'mixed', counter: false, marking: 'zonal' },
    tikitaka: { name: 'Tiki-Taka', line: 4, width: 3, defWidth: 3, press: 4, tempo: 2, passing: 'short', counter: false, marking: 'zonal' },
    totalfootball: { name: '全攻全守', line: 5, width: 5, defWidth: 3, press: 5, tempo: 4, passing: 'mixed', counter: false, marking: 'man' },
    lowblock: { name: '低位防守反击', line: 1, width: 2, defWidth: 2, press: 2, tempo: 3, passing: 'long', counter: true, marking: 'zonal' },
    highpress: { name: '高位反抢', line: 4, width: 4, defWidth: 4, press: 5, tempo: 4, passing: 'mixed', counter: false, marking: 'man' },
    counter: { name: '快速反击', line: 2, width: 4, defWidth: 3, press: 3, tempo: 5, passing: 'long', counter: true, marking: 'zonal' },
    zonal: { name: '区域防守', line: 2, width: 3, defWidth: 2, press: 3, tempo: 3, passing: 'mixed', counter: false, marking: 'zonal' },
  };
  function fromTemplate(id) { return Object.assign({ template: id }, TEMPLATES[id] || TEMPLATES.balanced); }
  NX.FORMATIONS = F;
  NX.Tactics = { TEMPLATES, fromTemplate, LABELS: { line: '防线高度', width: '进攻宽度', defWidth: '防守宽度', press: '逼抢强度', tempo: '比赛节奏' } };
})(globalThis.NX = globalThis.NX || {});
