// Correspondence used by player profiles, market and inbox.
(function (NX) {
  'use strict';
  const { h, modal, go, toast, App, Settings, refresh } = NX.UI;
  const money = NX.U.money;
  const labels = { waiting: '等待回复', accepted: '待确认成交', counter: '对方回报价', rejected: '对方拒绝', completed: '已成交', cancelled: '已撤回' };
  const kinds = { buy: '转会／签约', loan: '租借' };
  const persist = w => { if (App.w === w && Settings.autosave) NX.UI.saveNow?.(true); };
  const field = (label, control) => h('label', { class: 'col' }, h('span', null, label), control);
  const number = (value, max = 1e12) => h('input', { type: 'number', value, min: 0, max, step: 1, required: true });

  function compose(w, p, kind, previous) {
    if (!p || p.retired) return toast('球员已离开市场。', 'bad');
    const c = w.clubs[w.userClub], other = w.clubs[p.club], old = previous?.offer || {};
    const loan = kind === 'loan';
    const ban = !loan && NX.Discipline.transferBanMessage(w);
    const fee = number(previous?.counter ?? old.fee ?? (loan ? NX.Market.loanFee(w, p) : NX.Market.askingPrice(w, p, c)));
    const wage = number(old.wage ?? NX.Market.demandWage(w, p, c));
    const signOn = number(old.signOn ?? NX.Market.signOnNeed(w, p));
    const years = number(old.years ?? 3, 5);
    years.min = 1;
    const share = number(Math.round((old.share ?? p.mkt?.share ?? 0) * 100), 80);
    const sellOn = number(Math.round((old.sellOn || 0) * 100), 30);
    const releaseClause = number(old.releaseClause || 0);
    const goalBonus = number(old.goalBonus || 0);
    const titleBonus = number(old.titleBonus || 0);
    const playtime = h('select', null, [['rotation', '轮换'], ['key', '核心主力'], ['backup', '替补']].map(([value, label]) =>
      h('option', { value, selected: value === (old.playtime || 'rotation') }, label)));
    const note = h('textarea', { maxlength: 800, rows: 4, placeholder: '说明引援计划、球员角色或租借安排。' }, previous?.note || '');
    const status = h('p', { class: 'bad', role: 'status' }, ban || null);
    let close;
    const form = h('form', { class: 'deal-form col', onsubmit: event => {
      event.preventDefault();
      const offer = loan ? { fee: +fee.value, share: +share.value / 100 } :
        { fee: other ? +fee.value : 0, wage: +wage.value, signOn: +signOn.value, years: +years.value, sellOn: +sellOn.value / 100,
          releaseClause: +releaseClause.value, goalBonus: +goalBonus.value, titleBonus: +titleBonus.value, playtime: playtime.value };
      const result = NX.Deals.send(w, p.id, kind, offer, note.value);
      if (!result.ok) { status.textContent = result.why; return; }
      persist(w);
      close();
      toast(`邮件已发送 · 预计 ${result.wait} 个游戏周后回复`, 'good');
    } },
      h('div', { class: 'deal-to' }, h('div', null, h('b', null, '收件方　'), other ? other.name + ' · 转会部门' : p.name + ' · 球员本人'),
        h('div', null, h('b', null, '主题　'), kinds[kind], ' · ', p.name)),
      h('div', { class: 'grid g2' }, other ? field(loan ? '租借费（€）' : '转会费（€）', fee) : null,
        loan ? [field('原俱乐部承担周薪（%）', share), h('p', null, '租期至赛季结束。')]
          : [field('周薪（€）', wage), field('合同年限', years), field('签字费（€）', signOn), field('出场承诺', playtime),
            other ? field('下次转会分成（%）', sellOn) : null, field('解约金（€，0 为无）', releaseClause), field('进球奖金（€）', goalBonus), field('冠军奖金（€）', titleBonus)]),
      field('邮件正文（选填）', note), status,
      h('div', { class: 'row between wrap' }, h('small', null, '预计 1–5 个游戏周回复 · 预算 ' + money(c.money)), h('button', { class: 'btn primary', type: 'submit' }, '发送正式报价')));
    close = modal(form, { title: '✉ 转会部 · 写邮件' });
  }

  function reply(w, m) {
    const t = w.negotiations?.offers.find(x => x.id === m.id);
    if (!t) return null;
    return h('div', { class: 'col' },
      h('small', { class: 'hint' }, t.name, ' · ', kinds[t.kind], ' · ', money(t.offer.fee), ' · ', labels[t.status]),
      h('div', { class: 'row wrap' },
        t.status === 'accepted' ? h('button', { class: 'btn sm primary', onclick: () => {
          const result = NX.Deals.finalize(w, t.id);
          toast(result.ok ? `${t.name} 已登记到一线队` : result.why, result.ok ? 'good' : 'bad');
          if (result.ok) { persist(w); go('career', { tab: 'lineup', recruit: t.pid }); }
        } }, '确认成交并查看阵容') : null,
        ['counter', 'rejected'].includes(t.status) && w.players[t.pid] ? h('button', { class: 'btn sm', onclick: () => compose(w, w.players[t.pid], t.kind, t) }, '回信修改报价') : null));
  }

  function outbox(w) {
    const list = w.negotiations?.offers || [];
    return h('details', { class: 'panel deal-outbox', open: Boolean(list.length) },
      h('summary', null, '转会发件箱 ', list.filter(t => t.status === 'waiting').length ? '· ' + list.filter(t => t.status === 'waiting').length + ' 封待回' : ''),
      list.length ? list.slice(0, 25).map(t => h('div', { class: 'row between wrap' },
        h('span', null, t.name, ' · ', kinds[t.kind], ' · ', money(t.offer.fee)),
        h('span', { class: 'hint' }, t.status === 'waiting' ? '预计 ' + Math.max(0, t.due - NX.Deals.stamp(w)) + ' 周后回复' : labels[t.status]),
        t.status === 'waiting' ? h('button', { class: 'btn sm ghost', onclick: () => { t.status = 'cancelled'; persist(w); refresh(); } }, '撤回') :
          w.inbox.some(m => m.id === t.id) ? h('button', { class: 'btn sm', onclick: () => go('career', { tab: 'inbox', mailId: t.id }) }, '打开回信') : null))
        : h('p', { class: 'hint' }, '从球员资料页撰写报价或租借邮件。'));
  }
  NX.DealsUI = { compose, reply, outbox };
})(globalThis.NX = globalThis.NX || {});
