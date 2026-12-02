// NEXUS NEWS：所有新闻都由存档内真实发生的事件触发
(function (NX) {
  'use strict';
  const OUTLETS = [
    { name: 'NEXUS NEWS', tone: '' }, { name: '数据前线', tone: '数据显示，' }, { name: '看台快报', tone: '球迷沸腾！' },
    { name: '战术板周刊', tone: '从战术角度看，' }, { name: '霓虹体育', tone: '据本台消息，' },
  ];
  function add(w, type, title, body, extra) {
    const key = NX.hashStr(title + w.year + w.week + (w.news.length));
    const o = OUTLETS[key % OUTLETS.length];
    w.news.unshift(Object.assign({ id: 'n' + (w.nextNews = (w.nextNews || 0) + 1), y: w.year, wk: w.week, type, title, body: (o.tone && type !== 'world' ? o.tone : '') + body, outlet: o.name }, extra || {}));
    if (w.news.length > 400) w.news.length = 400;
  }
  const TYPE_CN = { world: '世界', transfer: '转会', rumor: '传闻', contract: '合同', youth: '青训', injury: '伤病', staff: '人事', finance: '财政', retire: '退役', title: '冠军', record: '纪录', match: '赛果', player: '球员', club: '俱乐部', event: '事件', discipline: '纪律' };
  NX.News = { add, TYPE_CN };
})(globalThis.NX = globalThis.NX || {});
