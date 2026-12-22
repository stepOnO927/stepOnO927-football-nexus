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
        info('姓名', p.name + (p.latin && p.latin !== p.name ? ` (${p.latin})` : '')), info('国籍', `${p.flag || ''} ${p.natCn || p.nat}`), p.rolePromise?info('出场承诺',p.rolePromise.minutes+'/'+p.rolePromise.target+' 分钟 · '+p.rolePromise.weeks+'/8 周'):null,p.mentor&&w?info('导师',w.players[p.mentor]?.name||'—'):null,p.mate&&w?info('训练搭档',w.players[p.mate]?.name||'—'):null,p.clubMemories?.length?info('生涯记忆',p.clubMemories.slice(0,4).map(x=>x.year+' · '+x.msg).join(' / ')):null,info('常用语言（模拟）',[NX.Crossroads.native(p),NX.Crossroads.family(p)].filter(Boolean).join(' / ')),p.languageHistory?.length?info('留洋积累',p.languageHistory.map(l=>l+' '+Math.floor(NX.Crossroads.level(p,l))).join(' · ')):null,p.crossroads?info('档案年龄规则',p.crossroads.strict?'按出生年份':'年轻重现'):null, p.pathway?info('成长观察',p.pathway.weeks+' / 10 周 · '+p.pathway.minutes+' 分钟'+(p.pathway.trend<0?' · 缺少实战':p.pathway.trend>0?' · 上升中':'')):null,info('出生地', p.birthCity), info('年龄', p.age), info('身高/体重', p.height ? `${p.height}cm / ${p.weight}kg` : '—（真实球员未录入）'), info('惯用脚/弱脚', p.foot ? `${p.foot}脚 / ${'★'.repeat(p.weak)}` : '—'),
        info('位置', `${M.POS_CN[p.pos]}${p.alt ? ' / ' + M.POS_CN[p.alt] : ''}`), info('潜力', pot), info('稀有度', (M.RARITY.find(r => r.id === p.rarity) || {}).cn), info('性格', (pers ? pers.cn : '—')+' · '+NX.Temperament.profile(w,p).label),info('傲气（模拟）',NX.Temperament.profile(w,p).pride),info('自信（模拟）',NX.Temperament.profile(w,p).confidence),
        info('忠诚/野心（球探）',NX.Dressing.traits(w,p,'loyalty','ambition')), info('职业精神/抗压（球探）',NX.Dressing.traits(w,p,'professionalism','pressure')), info('领导力（球探）',NX.Dressing.traits(w,p,'leadership','leadership').split(' / ')[0]), info('伤病倾向',p.injuryProne), h('button',{class:'btn sm',onclick:()=>{const r=NX.Dressing.scout(w,p.id);toast(r.ok?'球探观察已安排，下一周后生成报告':r.why,r.ok?'good':'bad');NX.TheychatUI.persist(w);}},'安排球探观察'), info('成长曲线', { normal: '标准', early: '早熟', late: '晚熟', steady: '稳定' }[p.growth] || '—'),
        p.real ? info('年代版本', p.crossroads ? p.crossroads.year+' 世界杯 · '+p.natCn+'（生涯重现）' : p.nationalArchive ? `${p.nationalArchive.year} 国家队赛事名单 · ${p.nationalArchive.club || p.natCn}` : `${p.era} 赛季 · ${NX.ClubArchive.club(p.eraClub,p.era)?.name || (NX.REAL.CLUBS[p.eraClub] || {}).name || NX.REAL.OTHER[p.eraClub] || p.eraClub}`) : null,
        p.nationalArchive ? h('div',{class:'col'},h('div',{class:'tag good'},'真实大赛名单 · 具体位置与评分为游戏设计值'),h('a',{href:p.nationalArchive.source,target:'_blank',rel:'noopener noreferrer'},'查看名单来源')) :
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
    for (const report of NX.LivingWorld.intel(w, p)) {
      box.appendChild(h('div', { class: 'hint' }, `${report.club} · ${report.state} · ${report.source} · ${report.date}`));
    }
    box.appendChild(h('button', { class: 'btn', onclick: () => pickCompare(p, w) }, '⇄ 与其他球员对比'));
    if (mine && !p.youth) {
      box.appendChild(h('button', { class: 'btn', onclick: () => { p.listed = !p.listed; toast(p.listed ? '已挂牌出售' : '已撤销挂牌'); NX.UI.refresh(); } }, p.listed ? '撤销挂牌' : '挂牌出售'));
      box.appendChild(h('button', { class: 'btn', onclick: () => renewModal(p, w) }, '续约谈判'));
      box.appendChild(h('button', { class: 'btn', onclick: () => { document.querySelectorAll('.modal-bg').forEach(x => x.remove()); NX.UI.go('career', { tab: 'training', pid: p.id }); } }, '前往训练'));
      box.appendChild(h('button', { class: 'btn danger', onclick: async () => { const yrs = Math.max(0, (p.contractEnd || w.year) - w.year); if (!await NX.UI.confirm(`解约 ${p.name}？需支付补偿约 ${U.money(Math.round(p.wage * 26 * Math.max(0.5, yrs)))}`, '解约', true)) return; const r = NX.Market.release(w, uc, p); toast(r.ok ? '已解约' : r.why, r.ok ? 'good' : 'bad'); document.querySelectorAll('.modal-bg').forEach(x => x.remove()); NX.UI.refresh(); } }, '解约'));
    } else if (!mine && !p.retired) {
      box.append(h('button',{class:'btn primary',onclick:()=>NX.PersonMailUI.compose(w,'player:'+p.id)},'直接发加盟合同'),h('button', { class: 'btn', onclick: () => NX.DealsUI.compose(w, p, 'buy') }, p.club ? '写转会报价邮件' : '写签约邮件'),
        p.club && !p.loan ? h('button', { class: 'btn', onclick: () => NX.DealsUI.compose(w, p, 'loan') }, '写租借邮件') : null);
    }
    return box;
  }
  function field(label, input, hint) { return h('label', { class: 'col', style: { gap: '3px' } }, h('span', { class: 'dim', style: { fontSize: '12px' } }, label), input, hint ? h('span', { class: 'hint' }, hint) : null); }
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
  NX.UI.showPlayer = showPlayer; NX.UI.compare = compare; NX.UI.offerModal = (p, w) => NX.DealsUI.compose(w, p, 'buy'); NX.UI.radarEl = radarEl; NX.UI.field = field;
})(globalThis.NX = globalThis.NX || {});

