// 球员详情、雷达图子属性展开、球员对比、合同谈判
(function (NX) {
  'use strict';
  const { h, modal, toast, radar, playerCard, face, skillChip, ovrBadge, App } = NX.UI;
  const U = NX.U, M = NX.M;
  function radarEl(p, overlay, size = 240) {
    const keys = M.mains(p), cn = M.isGK(p) ? M.GK_CN : M.MAIN_CN;
    const box = h('div', { class: 'col', style: { alignItems: 'center' } });
    // 装备层：绿色 = 穿上当前球鞋后的属性；蓝色 = 基础属性（基础属性不会被装备永久改变）
    const W0 = NX.UI.App.w; let gearNote = null, gearVals = null;
    if (!overlay && NX.Gear && W0 && W0.gear && p.club && !M.isGK(p)) {
      const b = NX.Gear.bonus(W0, p, { surface: 'FG' });
      if (b.name) { gearVals = keys.map((k, i) => Math.min(99, p.main[k] + (b.stats[i] || 0))); gearNote = h('div', { class: 'hint', style: { textAlign: 'center' } }, h('span', { style: { color: '#b6ff00' } }, '■ 装备后'), ' ', h('span', { class: 'cyan' }, '■ 基础'), `　球鞋：${b.name}　` + NX.Gear.MAINS.map((k, i) => b.stats[i] ? `${NX.Gear.MAIN_CN[k]}${b.stats[i] > 0 ? '+' : ''}${b.stats[i]}` : '').filter(Boolean).join(' ') + (b.notes.length ? '（' + b.notes.join('；') + '）' : '')); }
    }
    const svgWrap = h('div', { html: radar(keys.map(k => p.main[k]), keys.map(k => cn[k]), { size, overlay: overlay ? M.mains(overlay).map(k => overlay.main[k]) : gearVals, color2: gearVals ? '#b6ff00' : undefined }) });
    const detail = h('div', { class: 'hint', style: { minHeight: '40px', textAlign: 'center' } }, '点击雷达图上的属性名展开子属性');
    svgWrap.addEventListener('click', e => {
      const t = e.target.closest('text'); if (!t) return;
      const k = keys[+t.dataset.k];
      detail.innerHTML = '';
      detail.appendChild(h('div', { class: 'row wrap', style: { justifyContent: 'center', gap: '6px' } }, M.SUB[k].map(([s, n]) => h('span', { class: 'tag' }, `${n} ${p.sub[s]}`))));
    });
    box.appendChild(svgWrap); if (gearNote) box.appendChild(gearNote); box.appendChild(detail);
    return box;
  }
  function info(label, v) { return h('div', { class: 'row between', style: { padding: '3px 0', borderBottom: '1px solid rgba(51,209,255,.07)' } }, h('span', { class: 'dim' }, label), h('span', null, v == null ? '—' : v)); }
  function showPlayer(p, w, opts = {}) {
    w = w || App.w;
    const club = p.club && w && w.clubs ? w.clubs[p.club] : null;
    const mine = w && w.userClub && p.club === w.userClub;
    const pers = NX.PERSONALITIES.find(x => x.id === p.personality);
    const pot = p.youth && p.potScout ? `${p.potScout[0]}-${p.potScout[1]}（球探评估）` : p.real || p.age >= 24 ? p.pot : `约 ${Math.max(p.ovr, p.pot - 3)}-${Math.min(99, p.pot + 3)}`;
    const left = h('div', { class: 'col' }, playerCard(p, w), opts.noActions ? null : actions(p, w));
    const mid = h('div', { class: 'col', style: { minWidth: '280px' } }, h('div', { class: 'panel' }, h('h3', null, '六边形属性'), radarEl(p), NX.Universe && w ? NX.Universe.evoPanel(w, p) : null),
      h('div', { class: 'panel' }, h('h3', null, '技能（全部接入比赛引擎）'), p.skills.length ? h('div', { class: 'col' }, p.skills.map(id => { const d = NX.Skills.get(id); return h('div', { class: 'hint', style: { whiteSpace: 'pre-line', borderLeft: '2px solid var(--purple)', paddingLeft: '8px' } }, NX.UI.skillTip(d)); })) : h('div', { class: 'dim' }, '暂无技能'), p.hiddenSkill && !p.hiddenAwake ? h('div', { class: 'tag warn', style: { marginTop: '8px' } }, '❓ 疑似拥有隐藏天赋（评分达到72时觉醒）') : null));
    const right = h('div', { class: 'col', style: { minWidth: '260px' } },
      h('div', { class: 'panel' }, h('h3', null, '档案'),
        info('姓名', p.name + (p.latin && p.latin !== p.name ? ` (${p.latin})` : '')), info('国籍', `${p.flag || ''} ${p.natCn || p.nat}`), info('出生地', p.birthCity), info('年龄', p.age), info('身高/体重', p.height ? `${p.height}cm / ${p.weight}kg` : '—（真实球员未录入）'), info('惯用脚/弱脚', p.foot ? `${p.foot}脚 / ${'★'.repeat(p.weak)}` : '—'),
        info('位置', `${M.POS_CN[p.pos]}${p.alt ? ' / ' + M.POS_CN[p.alt] : ''}`), info('潜力', pot), info('稀有度', (M.RARITY.find(r => r.id === p.rarity) || {}).cn), info('性格', pers ? pers.cn : '—'),
        info('忠诚/野心', `${p.loyalty} / ${p.ambition}`), info('职业精神/抗压', `${p.professionalism} / ${p.pressure}`), info('领导力/伤病倾向', `${p.leadership} / ${p.injuryProne}`), info('成长曲线', { normal: '标准', early: '早熟', late: '晚熟', steady: '稳定' }[p.growth] || '—'),
        p.real ? info('年代版本', `${p.era} 赛季 · ${(NX.REAL.CLUBS[p.eraClub] || {}).name || NX.REAL.OTHER[p.eraClub] || p.eraClub}`) : null,
        p.real ? (p.verified ? h('div', { class: 'tag good', style: { marginTop: '6px' }, title: p.source }, '已核对：该赛季阵容归属已与维基百科赛季页面核对；数值为游戏设计值') : h('div', { class: 'tag warn', style: { marginTop: '6px' } }, '资料待核对：身份信息依据开发者知识整理，数值为游戏设计值')) : null),
      h('div', { class: 'panel' }, h('h3', null, '合同与价值'), info('俱乐部', club ? club.name : '自由球员'), info('周薪', U.money(p.wage)), info('合同到期', p.contractEnd || '—'), info('身价', U.money(p.value)), info('解约金', p.releaseClause ? U.money(p.releaseClause) : '无'), info('经纪人', p.agent), p.loan ? info('租借', `来自 ${(w.clubs[p.loan.from] || {}).name}`) : null),
      h('div', { class: 'panel' }, h('h3', null, '本赛季 / 生涯'), info('出场/进球/助攻', `${p.stats.apps} / ${p.stats.goals} / ${p.stats.assists}`), info('平均评分', p.stats.apps ? (p.stats.rsum / p.stats.apps).toFixed(2) : '—'), info('生涯出场/进球', `${p.career.apps} / ${p.career.goals}`), info('荣誉', p.honors.length ? p.honors.slice(-6).join('、') : '—')),
      p.history.length ? h('div', { class: 'panel' }, h('h3', null, '履历'), h('div', { class: 'col', style: { gap: '2px' } }, p.history.slice(-8).reverse().map(x => h('div', { class: 'hint' }, `${x.year} · ${x.club}${x.apps != null ? ` · ${x.apps}场 ${x.goals}球 ${x.assists}助 均分${x.avg}` : ''}${x.note ? ' · ' + x.note : ''}`)))) : null);
    return modal(h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '14px' } }, left, mid, right), { title: `${p.name}　${M.POS_CN[p.pos]}`, reopen: () => showPlayer(p, w, opts) });
  }
  function actions(p, w) {
    if (!w || !w.userClub) return null;
    const uc = w.clubs[w.userClub];
    const mine = p.club === uc.id;
    const box = h('div', { class: 'col', style: { gap: '6px' } });
    box.appendChild(h('button', { class: 'btn', onclick: () => pickCompare(p, w) }, '⇄ 与其他球员对比'));
    if (mine && !p.youth) {
      box.appendChild(h('button', { class: 'btn', onclick: () => { p.listed = !p.listed; toast(p.listed ? '已挂牌出售' : '已撤销挂牌'); NX.UI.refresh(); } }, p.listed ? '撤销挂牌' : '挂牌出售'));
      box.appendChild(h('button', { class: 'btn', onclick: () => renewModal(p, w) }, '续约谈判'));
      box.appendChild(h('button', { class: 'btn', onclick: () => { document.querySelectorAll('.modal-bg').forEach(x => x.remove()); NX.UI.go('career', { tab: 'training', pid: p.id }); } }, '前往训练'));
      box.appendChild(h('button', { class: 'btn danger', onclick: async () => { const yrs = Math.max(0, (p.contractEnd || w.year) - w.year); if (!await NX.UI.confirm(`解约 ${p.name}？需支付补偿约 ${U.money(Math.round(p.wage * 26 * Math.max(0.5, yrs)))}`, '解约', true)) return; const r = NX.Market.release(w, uc, p); toast(r.ok ? '已解约' : r.why, r.ok ? 'good' : 'bad'); document.querySelectorAll('.modal-bg').forEach(x => x.remove()); NX.UI.refresh(); } }, '解约'));
    } else if (!mine && !p.retired) {
      box.appendChild(h('button', { class: 'btn primary', onclick: () => offerModal(p, w) }, p.club ? '提交转会报价' : '签约自由球员'));
      if (p.club) box.appendChild(h('button', { class: 'btn', title: p.mkt && p.mkt.kind === 'loan' ? `租借费 ${U.money(NX.Market.loanFee(w, p))}，原俱乐部承担 ${Math.round((p.mkt.share || 0) * 100)}% 工资` : '', onclick: () => { const r = NX.Market.loanIn(w, uc, p); toast(r.ok ? `租借成功，费用 ${U.money(r.fee)}` : r.why, r.ok ? 'good' : 'bad'); if (r.ok) { document.querySelectorAll('.modal-bg').forEach(x => x.remove()); NX.UI.refresh(); } } }, '申请租借（至赛季末）'));
    }
    return box;
  }
  function field(label, input, hint) { return h('label', { class: 'col', style: { gap: '3px' } }, h('span', { class: 'dim', style: { fontSize: '12px' } }, label), input, hint ? h('span', { class: 'hint' }, hint) : null); }
  function offerModal(p, w) {
    const uc = w.clubs[w.userClub];
    const ask = NX.Market.askingPrice(w, p, uc), need = NX.Market.demandWage(w, p, uc);
    const num = v => h('input', { type: 'number', value: v, step: 10000, min: 0 });
    const fee = num(ask), wage = num(need), years = h('input', { type: 'number', value: 3, min: 1, max: 5 }), sign = num(NX.Market.signOnNeed(w, p)), clause = num(0), gb = num(0), tb = num(0), sell = h('input', { type: 'number', value: 0, min: 0, max: 30, step: 5 });
    const play = h('select', null, h('option', { value: 'key' }, '核心主力'), h('option', { value: 'rotation', selected: true }, '轮换球员'), h('option', { value: 'backup' }, '替补'));
    const pi = NX.Market.priceInfo(w, p, uc), v = NX.Talent.viable(w, p, uc);
    const out = h('div', { class: 'preview' }, h('div', null, `资金：${U.money(uc.money)}　对方要价约 ${p.club ? U.money(ask) : '自由身（无转会费）'}　球员期望周薪约 ${U.money(need)}（可承受约 ${U.money(NX.Market.wageRoom(w, uc))}）`),
      p.club && pi.factors.length ? h('div', { class: 'hint' }, '要价构成：身价 ' + U.money(pi.base) + ' × ' + pi.factors.map(([l, k]) => `${l} ${k.toFixed(2)}`).join(' × ')) : null,
      v.pulls && v.pulls.length ? h('div', { class: 'good' }, '吸引他的因素：' + v.pulls.join('、')) : null,
      !v.ok && v.why ? h('div', { class: 'warn' }, '当前条件下的主要障碍：' + v.why) : null);
    const btn = h('button', { class: 'btn primary', onclick: () => {
      const offer = { fee: p.club ? +fee.value : 0, wage: +wage.value, years: +years.value, signOn: +sign.value, releaseClause: +clause.value || null, playtime: play.value, goalBonus: +gb.value, titleBonus: +tb.value, sellOn: (+sell.value || 0) / 100 };
      const r = NX.Market.negotiate(w, p, uc, offer);
      out.innerHTML = '';
      if (r.ok) { out.appendChild(h('div', { class: 'good' }, `✔ 签约成功！${p.name} 加盟 ${uc.name}`)); toast(`签下 ${p.name}`, 'good'); NX.UI.sfx(p.rarity); setTimeout(() => { document.querySelectorAll('.modal-bg').forEach(x => x.remove()); NX.UI.refresh(); }, 900); }
      else if (r.stage === 'club') out.appendChild(h('div', { class: 'bad' }, `俱乐部拒绝：${r.why}`));
      else if (r.stage === 'player') out.appendChild(h('div', null, h('div', { class: 'bad' }, '球员拒绝签约：'), h('ul', null, r.reasons.map(x => h('li', null, x)))));
      else out.appendChild(h('div', { class: 'bad' }, r.why));
    } }, '提交报价');
    modal(h('div', { class: 'col', style: { width: '560px' } },
      h('div', { class: 'row' }, face(p, 56, w), h('div', null, h('b', null, p.name), h('div', { class: 'dim' }, `${M.POS_CN[p.pos]} · ${p.age}岁 · 评分 ${p.ovr}`))),
      h('div', { class: 'grid g3' }, p.club ? field('转会费 €', fee) : null, field('周薪 €', wage), field('合同年限', years), field('签约奖金 €', sign), field('解约金 €（0=无）', clause), field('出场时间承诺', play), field('进球奖金 €/球', gb), field('冠军奖金 €', tb), p.club ? field('二次转会分成 %', sell) : null),
      out, h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, btn)), { title: '合同谈判' });
  }
  function renewModal(p, w) {
    const uc = w.clubs[w.userClub]; const need = NX.Market.demandWage(w, p, uc);
    const wage = h('input', { type: 'number', value: Math.max(p.wage, need), step: 1000 }), years = h('input', { type: 'number', value: 3, min: 1, max: 5 }), clause = h('input', { type: 'number', value: 0, step: 100000 });
    const out = h('div', { class: 'preview' }, `当前周薪 ${U.money(p.wage)}，合同至 ${p.contractEnd}。球员期望约 ${U.money(need)}。`);
    modal(h('div', { class: 'col', style: { width: '460px' } }, h('div', { class: 'grid g3' }, field('新周薪 €', wage), field('年限', years), field('解约金 €', clause)), out,
      h('button', { class: 'btn primary', onclick: () => { const r = NX.Market.renew(w, uc, p, { wage: +wage.value, years: +years.value, releaseClause: +clause.value || null }); out.innerHTML = ''; out.appendChild(r.ok ? h('div', { class: 'good' }, '✔ 续约成功') : h('div', null, h('div', { class: 'bad' }, '球员拒绝：'), h('ul', null, r.reasons.map(x => h('li', null, x))))); } }, '提交续约')), { title: `续约：${p.name}` });
  }
  function pickCompare(p, w) {
    const list = h('div');
    const inp = h('input', { type: 'text', placeholder: '输入球员姓名搜索…', style: { width: '100%' }, oninput: () => {
      const q = inp.value.trim().toLowerCase(); list.innerHTML = ''; if (q.length < 1) return;
      Object.values(w.players).filter(x => !x.retired && x.id !== p.id && (x.name + (x.latin || '')).toLowerCase().includes(q)).slice(0, 12).forEach(x => list.appendChild(h('div', { class: 'benchp', onclick: () => { close(); compare([p, x], w); } }, ovrBadge(x.ovr), x.name, h('span', { class: 'dim' }, `${x.pos} · ${x.age}岁`))));
    } });
    const close = modal(h('div', { class: 'col', style: { width: '420px' } }, inp, list), { title: '选择对比球员' });
    setTimeout(() => inp.focus(), 50);
  }
  function compare(ps, w) {
    const [a, b] = ps;
    const sameType = M.isGK(a) === M.isGK(b);
    const keys = M.mains(a), cn = M.isGK(a) ? M.GK_CN : M.MAIN_CN;
    const rows = keys.map(k => h('tr', null, h('td', null, cn[k]), h('td', { class: a.main[k] >= (b.main[k] || 0) ? 'good' : '' }, a.main[k]), h('td', { class: (b.main[k] || 0) > a.main[k] ? 'good' : '' }, sameType ? b.main[k] : '—')));
    modal(h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '16px' } },
      playerCard(a, w, { mini: true }),
      h('div', { class: 'col', style: { alignItems: 'center' } }, h('div', { html: radar(keys.map(k => a.main[k]), keys.map(k => cn[k]), { size: 300, overlay: sameType ? keys.map(k => b.main[k]) : null }) }), h('div', { class: 'row' }, h('span', { class: 'tag' }, '■ ' + a.name), h('span', { class: 'tag bad' }, '■ ' + b.name)), !sameType ? h('div', { class: 'warn hint' }, '门将与场上球员属性体系不同，无法叠加') : null,
        h('table', { class: 't', style: { width: '320px' } }, h('thead', null, h('tr', null, h('th', null, '属性'), h('th', null, a.short), h('th', null, b.short))), h('tbody', null, rows, h('tr', null, h('td', null, '总评'), h('td', null, a.ovr), h('td', null, b.ovr)), h('tr', null, h('td', null, '年龄'), h('td', null, a.age), h('td', null, b.age)), h('tr', null, h('td', null, '身价'), h('td', null, U.money(a.value)), h('td', null, U.money(b.value)))))),
      playerCard(b, w, { mini: true })), { title: '球员对比' });
  }
  NX.UI.showPlayer = showPlayer; NX.UI.compare = compare; NX.UI.offerModal = offerModal; NX.UI.radarEl = radarEl; NX.UI.field = field;
})(globalThis.NX = globalThis.NX || {});
