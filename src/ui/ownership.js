// York Bank 与俱乐部商务页面。
(function (NX) {
  'use strict';
  const { h, toast } = NX.UI;
  const euros = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const money = n => euros.format(n);
  const card = (...children) => h('div', { class: 'panel col' }, ...children);

  function bank(w, c, mount, redraw) {
    const O = NX.Ownership, rating = O.profile(w, c), loan = O.repayment(c);
    mount.append(card(h('h2', null, 'York Bank'),
      h('div', null, `本次授信上限 ${money(rating.limit)}`),
      h('div', { class: 'hint' }, `阵容 ${rating.strength} · 声望 ${c.reputation} · 联赛级别 ${rating.tier + 1} · 球场 ${c.capacity.toLocaleString()} 座`),
      h('div', { class: 'hint' }, `现金 ${money(c.money)} · 其他债务 ${money(c.debt || 0)}`)));
    if (loan?.balance) {
      mount.append(card(h('h3', null, '贷款合同'),
        h('div', null, `本金 ${money(loan.amount)} · 利息 ${money(loan.interest)} · 总额 ${money(loan.total)}`),
        h('div', null, `已付 ${money(loan.paid)} · 尚欠 ${money(loan.balance)}`),
        h('div', null, loan.remaining ? `距离截止还有 ${loan.remaining} 次推进周 · 下次应还 ${money(loan.next)}` : '已到截止日'),
        loan.arrears ? h('div', { class: 'warn' }, `未按期支付 ${money(loan.arrears)}，推进时继续扣款`) : null,
        h('button', { class: 'btn sm', disabled: c.money < loan.balance, onclick: () => {
          if (O.repay(c, loan.balance)) NX.TheychatUI.persist(w);
          redraw();
        } }, '提前全额还款')));
      return;
    }
    if (loan) mount.append(card(`上一笔贷款已结清 · 已还 ${money(loan.paid)}`));
    const amount = h('input', { type: 'number', min: 10000, max: rating.limit, step: 1, value: Math.min(rating.limit, 1000000), 'aria-label': '贷款金额' });
    const term = h('select', { 'aria-label': '还款期限' }, O.TERMS.map(n => h('option', { value: n }, `${n} 周`)));
    const summary = h('div', { class: 'hint', 'aria-live': 'polite' });
    const current = () => O.quote(w, c, amount.valueAsNumber, Number(term.value));
    const submit = h('button', { class: 'btn primary', onclick: () => {
      const result = O.borrow(w, c, amount.valueAsNumber, Number(term.value));
      if (result.why) { toast(result.why, 'bad'); return; }
      NX.TheychatUI.persist(w);
      redraw();
    } }, '确认借款');
    function preview() {
      const q = current();
      submit.disabled = !!q.why;
      summary.textContent = q.why || `利息 ${money(q.interest)} · 总还款 ${money(q.total)} · 每周最多 ${money(q.installment)} · 第 ${q.weeks} 次推进周到期`;
    }
    amount.addEventListener('input', preview);
    term.addEventListener('change', preview);
    preview();
    mount.append(card(h('h3', null, '申请俱乐部贷款'), amount, term, summary, submit));
  }

  function business(w, c, mount, redraw) {
    const O = NX.Ownership, s = c.ownership;
    const details = {
      sponsor: '对方签约后，每周付款，共 12 周。',
      ads: '出租球场广告位，签约后每周付款，共 12 周。',
      investor: '签约即到账，未来 16 周让出转播、商品和赞助收入的 10%。',
      grant: '每赛季一次。要求青训设施至少 2 级、至少 6 名青训球员且无逾期款。',
    };
    mount.append(h('h2', null, '商务拓展'));
    for (const [kind, label] of Object.entries(O.LABELS)) {
      const record = s?.requests[kind], contract = s?.contracts[kind], clock = s?.clock || 0;
      const blocked = record?.status === 'pending' || record?.retry > clock || contract?.until > clock ||
        kind === 'grant' && s?.grantYear === w.year;
      mount.append(card(h('h3', null, label), h('div', { class: 'hint' }, details[kind]),
        record ? h('div', null, record.status === 'pending' ? '已提交 · 下次推进周收到答复'
          : record.status === 'accepted' ? '对方已签约或批准 · 查看邮件' : '上次申请未通过 · 查看邮件') : null,
        contract?.until > clock ? h('div', null, `${contract.name} · 剩余 ${contract.until - clock} 周${contract.weekly ? ' · 每周 ' + money(contract.weekly) : ''}`) : null,
        record?.retry > clock && record.status !== 'pending' ? h('div', { class: 'hint' }, `距下次可提交还有 ${record.retry - clock} 周`) : null,
        O.offers(w, c, kind).map(firm => h('button', { class: 'btn sm', disabled: blocked, onclick: () => {
          const result = O.pitch(w, c, kind, firm.index);
          if (result.why) { toast(result.why, 'bad'); return; }
          NX.TheychatUI.persist(w);
          redraw();
        } }, `联系 ${firm.name}`))));
    }
  }

  NX.OwnershipUI = { bank, business };
})(globalThis.NX = globalThis.NX || {});
