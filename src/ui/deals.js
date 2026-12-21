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
    const upfront = number(Math.round((old.upfront ?? 1) * 100), 100);
    upfront.min = 10;
    const installments = number(old.installments || 2, 3);
    installments.min = 1;
    const bonus = number(old.bonus || 0);
    const buyback = number(old.buyback || 0);
    const loanBack = h('input', { type: 'checkbox', checked: !!old.loanBack });
    const exchange = h('select', null, h('option', { value: '' }, '无'), c.squad.map(id => w.players[id]).filter(x => x && !x.loan)
      .map(x => h('option', { value: x.id, selected: old.exchange === x.id }, x.name)));
    const rivals = NX.LivingWorld.liveFor(w, p.id).filter(o => o.buyer !== c.id).length;
    const playtime = h('select', null, [['rotation', '轮换'], ['key', '核心主力'], ['backup', '替补']].map(([value, label]) =>
      h('option', { value, selected: value === (old.playtime || 'rotation') }, label)));
    const note = h('textarea', { maxlength: 800, rows: 4, placeholder: '说明引援计划、球员角色或租借安排。' }, previous?.note || '');
    const status = h('p', { class: 'bad', role: 'status' }, ban || null);
    let close;
    const form = h('form', { class: 'deal-form col', onsubmit: event => {
      event.preventDefault();
      const offer = loan ? { kind: 'loan', fee: +fee.value, share: +share.value / 100, wage: p.wage, years: 1, playtime: 'key' } :
        { fee: other ? +fee.value : 0, wage: +wage.value, signOn: +signOn.value, years: +years.value, sellOn: +sellOn.value / 100,
          releaseClause: +releaseClause.value, goalBonus: +goalBonus.value, titleBonus: +titleBonus.value, playtime: playtime.value,
          ...(other ? { upfront: +upfront.value / 100, installments: +installments.value, bonus: +bonus.value, buyback: +buyback.value, loanBack: loanBack.checked, exchange: exchange.value || null } : {}) };
      if (note.value.trim()) offer.note = note.value.trim();
      const result = NX.LivingWorld.playerBid(w, p, c, offer, true);
      if (!result.ok) { status.textContent = result.why; return; }
      persist(w);
      close();
      toast('对方已回信：'+({accept:'同意',counter:'表示修改',refuse:'拒绝'}[result.response?.status]||'已提交'),result.response?.status==='refuse'?'bad':'good');
      const reply=w.inbox.find(x=>x.deal===result.deal.id&&x.revision===result.deal.version);if(reply)go('career',{tab:'inbox',mailId:reply.id});
    } },
      h('div', { class: 'deal-to' }, h('div', null, h('b', null, '收件方　'), other ? other.name + ' · 转会部门' : p.name + ' · 球员本人'),
        h('div', null, h('b', null, '主题　'), kinds[kind], ' · ', p.name)),
      h('div', { class: 'grid g2' }, other ? field(loan ? '租借费（€）' : '转会费（€）', fee) : null,
        loan ? [field('原俱乐部承担周薪（%）', share), h('p', null, '租期至赛季结束。')]
          : [field('周薪（€）', wage), field('合同年限', years), field('签字费（€）', signOn), field('出场承诺', playtime),
            other ? field('下次转会分成（%）', sellOn) : null, field('解约金（€，0 为无）', releaseClause), field('进球奖金（€）', goalBonus), field('冠军奖金（€）', titleBonus)]),
      !loan && other ? h('div', { class: 'grid g2' }, field('首付（%）', upfront), field('余款期数', installments), field('满 12 场出场奖金（€）', bonus), field('出售方回购价（€，0 为无）', buyback), field('球员交换', exchange), field('租回原队至赛季末', loanBack)) : null,
      rivals ? h('p', { class: 'warn' }, `已有 ${rivals} 家其他俱乐部提交正式报价。`) : null,
      field('邮件正文（选填）', note), h('small',{class:'dim'},'写入「保证首发」或「保证轮换」会影响竞争报价排序。与合同角色一致时，签约后 8 个可用周需兑现 360 / 160 分钟（回租除外）。'), status,
      h('div', { class: 'row between wrap' }, h('small', null, '可用资金 ' + money(c.money - NX.LivingWorld.reserve(w, c.id).cash)), h('button', { class: 'btn primary', type: 'submit' }, '发送正式报价')));
    close = modal(form, { title: '✉ 转会部 · 写邮件' });
  }

  function reply(w, m) {
    if (m.deal) return livingReply(w, m);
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

  function livingReply(w, m) {
    const o = w.livingWorld?.offers[m.deal];
    if (!o || o.state !== 'open' || o.version !== m.revision) return h('small', { class: 'hint' }, o?.reason || '该版本已关闭');
    const incoming = o.seller === w.userClub;
    const p = w.players[o.pid];
    if(!incoming&&o.directReply?.version===o.version){
      const response=o.directReply,cell={padding:'6px 4px',textAlign:'left',overflowWrap:'anywhere'};
      const rows=response.changes||[];
      return h('div',{class:'col'},h('b',null,{accept:'同意',counter:'表示修改',refuse:'拒绝'}[response.status]),
       rows.length?h('table',{'aria-label':'转会报价修改对比',style:{width:'100%',tableLayout:'fixed'}},
        h('thead',null,h('tr',null,...['修改条款','原报价','对方要求'].map(x=>h('th',{style:cell},x)))),
        h('tbody',null,rows.map(r=>h('tr',null,h('th',{style:cell},r.label),h('td',{style:cell},r.before),h('td',{class:'warn',style:cell},r.after))))):null,
       h('div',{class:'row wrap'},response.status==='accept'&&o.selected?h('button',{class:'btn primary sm',onclick:()=>{const r=NX.LivingWorld.finishPlayerBid(w,m,true);toast(r.ok?'已确认成交':r.why,r.ok?'good':'bad');if(r.ok){persist(w);refresh();}}},'确认成交'):null,
       response.status==='counter'&&p?h('button',{class:'btn primary sm',onclick:()=>compose(w,p,o.terms.kind==='loan'?'loan':'buy',{offer:{...o.terms,...response.patch}})},'按修改条款继续谈'):null,
       h('button',{class:'btn sm',onclick:()=>{const r=NX.LivingWorld.finishPlayerBid(w,m,false);if(r.ok){persist(w);refresh();}}},'拒绝 / 撤回')));
    }
    const text = h('textarea', { rows: 3, maxlength: 800, placeholder: '写回信，例如“总价不变，首付降至 40%，余款分两年付清”。' });
    const status = h('p', { class: 'hint', role: 'status', style: { whiteSpace: 'pre-line' } });
    const preview = h('div', { class: 'col' });
    const apply = (accepted) => {
      const result = incoming ? NX.Market.resolveInbox(w, m.id, accepted) : NX.LivingWorld.finishPlayerBid(w, m, accepted);
      toast(result.ok ? accepted ? '已确认成交' : '报价已关闭' : result.why, result.ok ? 'good' : 'bad');
      if (result.ok) { persist(w); refresh(); }
    };
    return h('div', { class: 'col' },
      h('div', { class: 'row wrap' },
        incoming || o.selected ? h('button', { class: 'btn sm primary', onclick: () => apply(true) }, '确认成交') : null,
        h('button', { class: 'btn sm', onclick: () => apply(false) }, incoming ? '拒绝' : '撤回报价'),
        p ? h('button', { class: 'btn sm', onclick: () => NX.UI.showPlayer(p, w) }, '查看球员') : null),
      text, h('button', { class: 'btn sm', onclick: async () => {
        const content = text.value.trim();
        if (!content) return;
        const result = NX.LivingWorld.previewReply(w, m, content);
        preview.replaceChildren();
        status.textContent = result.reply;
        if (result.proposal) {
          preview.append(h('button', { class: 'btn sm primary', onclick: () => {
            const sent = NX.LivingWorld.confirmReply(w, result.proposal);
            toast(sent.ok ? '新版本已提交' : sent.why, sent.ok ? 'good' : 'bad');
            if (sent.ok) { persist(w); refresh(); }
          } }, '核对并提交新报价'));
        } else if (o.state === 'open') {
          // The existing model can help interpret prose. A draft still passes the
          // same validator and requires the player's confirmation.
          const draft = await NX.TheychatUI?.generate({ message: content, terms: o.terms, history: o.history.slice(-4), subject: m.title },
            '解释足球报价中的明确修改。response 只写玩家明确提出的条款，例如“首付40%，分期2年，固定转会费2500万”，不推测数字，不接受合同。无明确修改时请在 response 中提出一个简短问题。');
          if (!status.isConnected || !draft) return;
          status.append(document.createTextNode('\n\n' + draft.engine + '草稿：' + draft.response));
          const parsed = NX.LivingWorld.previewReply(w, m, draft.response);
          if (parsed.proposal) preview.append(h('button', { class: 'btn sm', onclick: () => { text.value = draft.response; text.focus(); } }, '采用草稿并核对'));
        }
      } }, '预览回信'), status, preview);
  }

  function outbox(w) {
    const list = w.negotiations?.offers || [];
    const living = Object.values(w.livingWorld?.offers || {}).filter(o => o.buyer === w.userClub).slice(-20).reverse();
    return h('details', { class: 'panel deal-outbox', open: Boolean(list.length) },
      h('summary', null, '转会发件箱 ', list.filter(t => t.status === 'waiting').length ? '· ' + list.filter(t => t.status === 'waiting').length + ' 封待回' : ''),
      living.map(o => {
        const m = w.inbox.find(x => x.deal === o.id && x.revision === o.version);
        return h('div', { class: 'row between wrap' }, h('span', null, w.players[o.pid]?.name || o.pid, ' · ', money(o.terms.fee)),
          h('span', { class: 'hint' }, o.state === 'open' ? o.selected ? '待确认成交' : o.directReply?.status==='counter'?'表示修改':'评估中' : o.reason || o.state),
          m ? h('button', { class: 'btn sm ghost', onclick: () => go('career', { tab: 'inbox', mailId: m.id }) }, '打开邮件') : null);
      }),
      list.length ? list.slice(0, 25).map(t => h('div', { class: 'row between wrap' },
        h('span', null, t.name, ' · ', kinds[t.kind], ' · ', money(t.offer.fee)),
        h('span', { class: 'hint' }, t.status === 'waiting' ? '预计 ' + NX.Deals.daysLeft(w,t) + ' 游戏日后回复' : labels[t.status]),
        t.status === 'waiting' ? h('button', { class: 'btn sm ghost', onclick: () => { t.status = 'cancelled'; persist(w); refresh(); } }, '撤回') :
          w.inbox.some(m => m.id === t.id) ? h('button', { class: 'btn sm', onclick: () => go('career', { tab: 'inbox', mailId: t.id }) }, '打开回信') : null))
        : living.length ? null : h('p', { class: 'hint' }, '从球员资料页撰写报价或租借邮件。'));
  }
  NX.DealsUI = { compose, reply, outbox };
})(globalThis.NX = globalThis.NX || {});

