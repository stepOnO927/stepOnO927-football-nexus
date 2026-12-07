// In-game football newsroom and the club's local analyst.
(function (NX) {
  'use strict';
  const { h, go } = NX.UI;
  const sections = [['all', '头条'], ['match', '比赛'], ['europe','欧冠'], ['market', '转会'], ['club', '俱乐部'], ['feature', '专栏']];
  const sectionOf = n => n.type === 'europe' ? 'europe' : n.type === 'match' || n.type === 'title' ? 'match'
    : ['transfer', 'contract', 'rumor'].includes(n.type) ? 'market'
    : n.type === 'feature' ? 'feature' : 'club';
  const category = n => n.section || NX.News.TYPE_CN[n.type] || '专题';
  const date = n => n.y == null ? '资料库' : `${n.y} · 第 ${n.wk} 周`;
  const photos = {
    stadium: { url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Stadium_of_Football_Club_FC_Barcelona_-_Camp_Nou.jpg/960px-Stadium_of_Football_Club_FC_Barcelona_-_Camp_Nou.jpg', credit: 'ticketsluxury · CC0', source: 'https://commons.wikimedia.org/wiki/File:Stadium_of_Football_Club_FC_Barcelona_-_Camp_Nou.jpg' },
    balls: { url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Ball_on_the_field_%2816584976247%29.jpg/330px-Ball_on_the_field_%2816584976247%29.jpg', credit: 'samuelrodgers752 · CC BY 2.0', source: 'https://commons.wikimedia.org/wiki/File:Ball_on_the_field_(16584976247).jpg' },
  };
  function photo(key) {
    const item = photos[key];
    return item ? h('img', { class: 'nx-reference-photo', src: item.url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer',
      onerror: e => e.currentTarget.remove() }) : null;
  }
  function credit(key) {
    const item = photos[key];
    return item ? h('a', { href: item.source, target: '_blank', rel: 'noopener noreferrer' }, item.credit) : null;
  }
  const art = n => h('div', { class: 'nxn-art', 'data-section': sectionOf(n), 'aria-hidden': 'true' }, h('span', null, sectionOf(n) === 'match' ? '⚽' : sectionOf(n) === 'market' ? '⇄' : sectionOf(n) === 'feature' ? '◈' : '▤'),
    sectionOf(n) === 'match' || sectionOf(n) === 'club' ? photo('stadium') : sectionOf(n) === 'feature' ? photo('balls') : null);

  function render(w, target) {
    const desk = h('section', { class: 'nxn-desk', 'aria-label': 'Nexus 新闻' });
    const content = h('div', { class: 'nxn-content' });
    const all = NX.News.articles(w);
    let tab = 'all', query = '', article = null, limit = 12;

    function fill() {
      content.replaceChildren();
      if (article) {
        const n = article;
        content.append(h('article', { class: 'nxn-story' },
          h('button', { class: 'nxn-link', type: 'button', onclick: () => { article = null; fill(); } }, '← 返回新闻'),
          h('div', { class: 'nxn-meta' }, category(n), ' · ', date(n)), h('h2', null, n.title),
          h('p', { class: 'nxn-meta' }, n.outlet), art(n), h('p', { class: 'nxn-text' }, n.body),
          n.player && w.players[n.player] ? h('button', { class: 'nxn-link', type: 'button', onclick: () => NX.UI.showPlayer(w.players[n.player], w) }, '查看相关球员') : null));
        return;
      }
      const matches = all.filter(n => (tab === 'all' || sectionOf(n) === tab) && (!query || [n.title, n.body, n.outlet, category(n)].join(' ').toLowerCase().includes(query)));
      const cards = matches.slice(0, limit);
      content.append(h('div', { class: 'nxn-section row between wrap' }, h('h2', null, query ? '搜索结果' : sections.find(x => x[0] === tab)[1]), h('small', null, `${w.year} 赛季 · 第 ${w.week} 周`)));
      if (!cards.length) { content.append(h('p', null, '这个栏目还没有符合条件的报道。')); return; }
      content.append(h('div', { class: 'nxn-grid' }, cards.map((n, i) =>
        h('button', { type: 'button', class: 'nxn-card' + (!i && !query && tab === 'all' ? ' lead' : ''), onclick: () => { article = n; fill(); } },
          art(n), h('div', { class: 'nxn-copy' }, h('small', { class: 'nxn-meta' }, category(n), ' · ', date(n)),
            h('strong', null, n.title), h('p', null, n.body), h('small', null, n.outlet))))));
      if (matches.length > limit) content.append(h('button', { class: 'nxn-link', type: 'button', onclick: () => { limit += 12; fill(); } }, '加载更多'));
    }
    const navigation = h('nav', { class: 'nxn-nav', 'aria-label': '新闻栏目' },
      sections.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(id === tab), onclick: e => {
        tab = id; article = null; limit = 12;
        for (const button of navigation.children) button.setAttribute('aria-pressed', String(button === e.currentTarget));
        fill();
      } }, label)));
    desk.append(h('header', { class: 'nxn-mast' },
      h('div', null, h('h2', null, 'NEXUS 新闻'), h('small', null, '足球世界报道')),
      h('input', { type: 'search', placeholder: '搜索新闻', 'aria-label': '搜索新闻', oninput: e => { query = e.target.value.trim().toLowerCase(); article = null; limit = 12; fill(); } })),
      navigation, content, h('footer', { class: 'nxn-meta nxn-credits' }, '配图（参考照片，经裁切） ', credit('stadium'), ' · ', credit('balls')));
    target.append(desk);
    fill();
  }

  function analyze(w, question) {
    const c = w.clubs[w.userClub];
    const own = c.squad.map(id => w.players[id]).filter(Boolean);
    const next = NX.Life.upcoming(w).find(f => f.week >= w.week);
    const opp = next && w.clubs[next.home === c.id ? next.away : next.home];
    const opponent = Object.values(w.clubs).find(club => club.id !== c.id && question.includes(club.name)) || opp;
    const tableFor = club => { const league = w.leagues.find(l => l.clubs.includes(club.id)); return league ? NX.Season.table(w, league.id) : null; };
    const rank = NX.Deals.strategy(w, c, tableFor(c));
    if (/回信|邮件|报价|谈判/.test(question)) {
      const active = w.negotiations?.offers.find(t => t.status === 'waiting' || t.status === 'accepted' || t.status === 'counter');
      return { text: active ? `${active.name}：${active.status === 'waiting' ? '预计 ' + Math.max(0, active.due - NX.Deals.stamp(w)) + ' 周后回复' : active.reason}` : '当前没有待处理的转会报价。可以从球员资料撰写正式邮件。', tab: 'inbox' };
    }
    if (/伤|恢复|阵容|首发/.test(question)) {
      const missing = own.filter(p => !NX.Club.available(w, p));
      const available = own.length - missing.length;
      return { text: `一线队目前 ${available} 人可用。` + (missing.length ? missing.slice(0, 8).map(p => `${p.name}（${p.injury ? '恢复 ' + p.injury + ' 周' : '暂不可出场'}）`).join('、') : '暂无需要从比赛名单移除的球员。'), tab: 'lineup' };
    }
    if (/预算|花钱|买|引援|补强/.test(question)) {
      const families = { G: '门将', D: '后卫', M: '中场', A: '前锋' };
      const weakest = NX.Market.needs(w, c)[0];
      return { text: `可用资金 ${NX.U.money(c.money)}，新增周薪空间约 ${NX.U.money(NX.Market.wageRoom(w, c))}。 ${weakest ? '应先比较' + families[weakest.fam] + '的人选，现有阵容这一组的下限为 ' + weakest.weakest + '。' : ''}`, tab: 'market' };
    }
    if (/目标|排名|争冠|升级|保级/.test(question)) return { text: `根据当前排名和主帅野心，${c.name}的目标是${rank.target}。${rank.rank >= 0 ? '联赛第 ' + (rank.rank + 1) + ' 名，距榜首 ' + rank.rival + ' 分。' : '联赛数据尚未建立。'}`, tab: 'league' };
    if (opponent) {
      const plan = NX.Deals.strategy(w, opponent, tableFor(opponent));
      return { text: `${opponent.name}常用 ${opponent.formation}，逼抢 ${opponent.tactics.press}/5，当前目标是${plan.target}。` +
       (opponent.tactics.line >= 4 ? '他们防线靠前，可以试试向身后送直塞。' : '他们防线站位较深，先拉宽后再找禁区入口。'), tab: 'home' };
    }
    return { text: '目前没有已排定的对手。你可以问我一线队状态、补强预算、赛季目标或转会回信。', tab: 'home' };
  }

  function assistant(w, target) {
    const history = h('div', { class: 'nxn-agent-history', role: 'log' });
    const input = h('input', { type: 'text', maxlength: 160, placeholder: '问一下下一场、阵容或预算', 'aria-label': '向俱乐部助理提问' });
    function ask(question) {
      if (!question.trim()) return;
      const answer = analyze(w, question);
      history.prepend(h('article', null, h('b', null, question), h('p', null, answer.text),
        w.mode !== 'national' ? h('button', { class: 'nxn-link', type: 'button', onclick: () => {
          target.closest('.modal-bg')?.remove();
          go('career', { tab: answer.tab });
        } }, '打开相关页面') : null));
      input.value = '';
    }
    target.append(h('section', { class: 'nxn-agent' },
      h('h2', null, '俱乐部智能助理'),
      h('div', { class: 'row wrap' }, ['下一场对手', '阵容和伤员', '引援预算', '赛季目标', '转会回信'].map(q =>
        h('button', { class: 'nxn-link', type: 'button', onclick: () => ask(q) }, q))),
      h('form', { class: 'row', onsubmit: e => { e.preventDefault(); ask(input.value); } }, input, h('button', { class: 'nxn-link', type: 'submit' }, '提问')),
      history));
    ask('下一场对手');
  }
  NX.NewsDesk = { render, assistant, analyze, photo, credit };
})(globalThis.NX = globalThis.NX || {});
