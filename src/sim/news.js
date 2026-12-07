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
  const TYPE_CN = { world: '世界', transfer: '转会', rumor: '传闻', contract: '合同', youth: '青训', injury: '伤病', staff: '人事', finance: '财政', retire: '退役', title: '冠军', record: '纪录', match: '赛果', player: '球员', club: '俱乐部', event: '事件', discipline: '纪律', europe:'欧冠', national:'国家队' };
  const FEATURES = [
    ['战术', '为什么压迫需要第二名防守者', '持球人被压向边线时，最近的防守队员可以封住向前线路。第二人应该关注回传和横传出口。两人一起冲过去抢同一脚球，往往会把中路让出来。'],
    ['数据', '如何读懂预期进球', '预期进球描述的是类似射门得分的概率。六码区的一次空门可能比几次远射危险。要判断进攻是否有效，可以同时看射门位置、机会类型和比分。'],
    ['市场', '永久转会与租借的账怎么算', '转会费之外还要考虑签字费、工资和未来分成。租借可以短期填补空缺，但合约结束后仍需解决同一位置。'],
    ['青训', '怎样给年轻球员一条上场路线', '先明确球员适合的角色，再给他安排能承担的分钟。候补时要跟踪状态和训练进步，避免长期只训练却没有比赛。'],
    ['战术', '三后卫怎样抵御边路反击', '翼卫前插时，外侧中卫要控制身后空间，中场也需要有人能回到这一侧。若两翼同时上压，回追距离会明显增加。'],
    ['财政', '主场扩建要从上座率开始算', '球场规模提高了票务收入上限，也带来持续维护支出。小球场如果没有经常坐满，就应先看票价、赛事和现金储备。'],
    ['数据', '控球率相同，比赛为什么不同', '一队可以在后场安全倒脚，另一队则能靠接球位置把人从防线之间推出来。看控球时，也要看球在哪里、接到以后面向哪里。'],
    ['伤病', '复出首战该怎样安排', '伤停结束意味着球员可以进入名单，但比赛负荷和训练不同。相比立刻踢满，短时间替补出场可以为后续安排提供更多信息。'],
    ['看台', '客场比赛日的一份手册', '先确认开球时间、客队入口和赛后交通。比赛日如果有连场活动，尤其要给离场多留时间。'],
    ['装备', '训练球、比赛球与球场表面', '重复练习需要足够数量和相近规格的球。比赛准备更应关注球场表面、球的反弹，以及球员是否适应当天的装备。'],
    ['战术', '定位球第一落点之后怎么办', '把站位只安排到第一次头球，会忽略解围后的第二点。布置角球时留一名接应者，再考虑谁负责防止对方反击。'],
    ['市场', '为什么领头羊往往不卖主力', '在成绩接近目标时，失去核心的代价不只是补一个球员的价格。还包括磨合时间、位置深度、对手获得补强，以及赛季剩余的关键比赛。'],
  ];

  function issue(w) {
    const key = w.year * 100 + w.week;
    if (w.newsIssue === key) return;
    w.newsIssue = key;
    const club = w.clubs[w.userClub];
    if (!club || !w.season) return;
    const feature = FEATURES[((w.year + w.week) % FEATURES.length + FEATURES.length) % FEATURES.length];
    add(w, 'feature', feature[1], feature[2], { outlet: 'Nexus 编辑部', section: feature[0] });
    const games = (w.season.results || []).filter(f => (f.wk ?? f.week) === w.week - 1);
    const ranked = games.filter(f => w.clubs[f.h] && w.clubs[f.a]).sort((a,b) => Math.abs(b.hs - b.as) - Math.abs(a.hs - a.as));
    if (ranked.length) {
      const match = ranked.find(f => f.h === club.id || f.a === club.id) || ranked[0];
      add(w, 'match', `${w.clubs[match.h].name} ${match.hs}–${match.as} ${w.clubs[match.a].name}`,
        `编辑部回顾第 ${Math.max(0, w.week - 1)} 周，本轮共收录 ${ranked.length} 场比赛。` +
        ranked.filter(f => f !== match).slice(0, 4).map(f => `${w.clubs[f.h].name} ${f.hs}–${f.as} ${w.clubs[f.a].name}`).join('；'), { outlet: 'Nexus 比赛日' });
    }
    const league = w.leagues.find(l => l.clubs.includes(club.id));
    const table = league && NX.Season.table(w, league.id);
    if (table?.length) {
      const leaders = table.slice(0, 3).map((t, i) => `第 ${i + 1} 名 ${w.clubs[t.id].name}（${t.pts} 分）`).join('、');
      add(w, 'club', w.week === 0 ? league.name + '赛季指南' : league.name + '积分榜观察',
        (w.week === 0 ? `本联赛有 ${table.length} 支俱乐部，季前尚无积分。打开赛程可查看各队对阵。` : leaders + '。') +
        ` ${club.name}当前${table.some(t => t.p > 0) ? '列第 ' + (table.findIndex(t => t.id === club.id) + 1) + ' 位' : '尚未进行联赛比赛'}。`, { outlet: 'Nexus 足球周报' });
    }
    const scheduled = NX.Season.weekFixtures(w).filter(f => f.home === club.id || f.away === club.id);
    const injured = club.squad.map(id => w.players[id]).filter(p => p?.injury > 0);
    add(w, 'club', `${club.name}训练基地通讯`,
      (scheduled.length ? `本周对手：${scheduled.map(f => w.clubs[f.home === club.id ? f.away : f.home]?.name).filter(Boolean).join('、')}。 ` : '本周没有已安排的俱乐部比赛。 ') +
      `一线队登记 ${club.squad.length} 人，${injured.length ? injured.map(p => p.name + '（' + p.injury + ' 周）').slice(0, 6).join('、') + '仍在恢复。' : '当前暂无伤停球员。'}`, { outlet: '训练场记者' });
  }
  function articles(w) {
    issue(w);
    return [...(w.news || []), ...FEATURES.map(([section, title, body], i) => ({ id: 'feature-' + i, section, title, body, type: 'feature', outlet: 'Nexus 足球指南' }))];
  }
  NX.News = { add, TYPE_CN, issue, articles };
})(globalThis.NX = globalThis.NX || {});
