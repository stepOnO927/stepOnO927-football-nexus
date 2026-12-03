// 人物类 App：NEXUS MARKET（全球球员市场，数据平台风格）、NEXUS STAFF（人才招聘平台）、通讯录。
(function (NX) {
  'use strict';
  const { h } = NX.UI; const K = NX.Kit; const U = NX.U; const M = NX.M;
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const SV = { home: ic('<path d="M3 11l9-7 9 7v9H3z"/>'), list: ic('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'), star: ic('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'), search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'), brief: ic('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2"/>'), people: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.5-4 3.5-6 7-6s6.5 2 7 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c3 0 5 2 6 5"/>'), task: ic('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2h9"/>'), post: ic('<path d="M12 5v14M5 12h14"/>') };
  const POS = p => (M.POS_CN && M.POS_CN[p.pos]) || p.pos;
  const ovrCls = v => v >= 90 ? 'g5' : v >= 84 ? 'g4' : v >= 76 ? 'g3' : v >= 66 ? 'g2' : 'g1';
  function hexMini(p, size = 64) { const keys = M.mains(p); return NX.UI.radar(keys.map(k => p.main[k]), keys.map(() => ''), { size }); }

  // ======================= NEXUS MARKET =======================
  const ZONES = [['picks', '为你推荐', '按阵容缺口与预算'], ['stars', '高级球员专区', '评分 88+'], ['free', '自由球员', '零转会费'], ['legends', '传奇专区', '真实球员'], ['loan', '租借专区', '只付租借费'], ['castoff', '豪门弃将', '急于出售'], ['young', '青年天才', '21 岁以下 · 高潜力'], ['bargain', '今日神价', '低于身价']];
  function market(ctx) {
    const w = ctx.w; const uc = w.clubs[w.userClub]; const Mk = NX.Market; const T = { tab: 'home', zone: 'picks', pos: '', q: '', viable: false, budget: 0 };
    const short = () => (w.shortlist = w.shortlist || []);
    const price = p => p.club ? (p.mkt && p.mkt.kind === 'loan' ? Mk.loanFee(w, p) : Mk.askingPrice(w, p, uc)) : 0;
    const row = p => { const v = NX.Talent.viable(w, p, uc); const c = p.club ? w.clubs[p.club] : null; const f = (p.stats && p.stats.recent) || [];
      return h('div', { class: 'mk-row', onclick: () => ctx.push(() => profile(p.id)) }, h('div', { class: 'mk-avw' }, K.avatar(p, 46), h('span', { class: 'mk-ovr ' + ovrCls(p.ovr) }, p.ovr)),
        h('div', { class: 'grow mk-mid' }, h('div', { class: 'mk-name' }, K.flag(p.nat, 11), h('b', null, p.name), p.real && p.era ? h('span', { class: 'mk-era' }, p.era) : null),
          h('div', { class: 'mk-sub' }, c ? h('span', { class: 'mk-crest', html: crest(c, 14) }) : null, `${c ? c.name : '自由球员'} · ${POS(p)} · ${p.age} 岁`),
          h('div', { class: 'mk-tags' }, h('span', { class: 'mk-val' }, U.money(price(p)) || '免费'), h('span', { class: 'mk-will ' + (v.ok ? 'ok' : 'no') }, v.ok ? '愿意加盟' : '难度较高'), p.skills.some(s => String(s).startsWith('sig_')) ? h('span', { class: 'mk-sig' }, '独家技能') : null)),
        h('div', { class: 'mk-hex', html: hexMini(p, 54) })); };
    function crest(c, s) { return NX.UI.badge(c, s).outerHTML; }
    function home() {
      const top = Mk.query(w, { scope: 'picks', viable: false }).items || Mk.query(w, { scope: 'picks' });
      const deals = (Mk.query(w, { scope: 'bargain', excludeMine: true, sort: 'ovr' }).items || []).slice(0, 5);
      return h('div', { class: 'mk' }, h('div', { class: 'mk-top' }, h('div', { class: 'mk-logo' }, 'NEXUS', h('b', null, 'MARKET')), h('div', { class: 'mk-wallet' }, h('span', null, '转会预算'), h('b', null, U.money(uc.money)), h('span', null, `周薪空间 ${U.money(Mk.wageRoom(w, uc))}`))),
        h('div', { class: 'mk-zones' }, ZONES.map(([k, l, d]) => h('button', { onclick: () => { T.zone = k; T.tab = 'list'; ctx.render(root); } }, h('b', null, l), h('span', null, d)))),
        h('div', { class: 'mk-sec' }, '今日神价'), deals.length ? deals.map(row) : K.empty('今天没有特价球员'),
        h('div', { class: 'mk-sec' }, '为你推荐'), (Array.isArray(top) ? top : []).slice(0, 6).map(row));
    }
    function list() {
      const f = { scope: T.zone, excludeMine: true, pos: T.pos || undefined, text: T.q || undefined, viable: T.viable, sort: 'ovr', per: 60 };
      const r = Mk.query(w, f); const L = (r.items || r || []).slice(0, 60);
      const z = ZONES.find(x => x[0] === T.zone);
      return h('div', { class: 'mk' }, h('div', { class: 'mk-top sm' }, h('div', { class: 'mk-h' }, z ? z[1] : '球员'), h('div', { class: 'mk-search' }, h('input', { type: 'search', placeholder: '搜索球员', value: T.q, oninput: e => { T.q = e.target.value; clearTimeout(ctx.tq); ctx.tq = setTimeout(() => ctx.refresh(), 350); } }))),
        h('div', { class: 'mk-chips hscroll' }, ZONES.map(([k, l]) => h('button', { class: T.zone === k ? 'on' : '', onclick: () => { T.zone = k; ctx.refresh(); } }, l))),
        h('div', { class: 'mk-chips hscroll' }, [['', '全部位置'], ['GK', '门将'], ['CB', '中后卫'], ['LB', '左后卫'], ['RB', '右后卫'], ['DM', '后腰'], ['CM', '中场'], ['AM', '前腰'], ['LW', '左边锋'], ['RW', '右边锋'], ['ST', '前锋']].map(([k, l]) => h('button', { class: T.pos === k ? 'on' : '', onclick: () => { T.pos = k; ctx.refresh(); } }, l)), h('button', { class: T.viable ? 'on' : '', onclick: () => { T.viable = !T.viable; ctx.refresh(); } }, '只看预算内且愿意')),
        h('div', { class: 'mk-count' }, `${r.total || L.length} 名球员`), L.length ? L.map(row) : K.empty('没有符合条件的球员'));
    }
    function profile(id) {
      const p = w.players[id]; if (!p) return K.empty('球员不存在'); const c = p.club ? w.clubs[p.club] : null; const v = NX.Talent.viable(w, p, uc); const keys = M.mains(p); const cn = M.isGK(p) ? M.GK_CN : M.MAIN_CN;
      const inList = short().includes(id); const st = p.stats || {}; const own = p.club === uc.id;
      return [h('div', { class: 'mk mk-prof' }, h('div', { class: 'mk-phero', style: { background: c ? `linear-gradient(150deg, ${c.colors[0]}, #0b1530 70%)` : 'linear-gradient(150deg,#334155,#0b1530)' } }, h('button', { class: 'mk-back', onclick: () => ctx.pop() }, '‹'),
          h('div', { class: 'mk-pav' }, K.avatar(p, 96)), h('div', { class: 'mk-pinfo' }, h('div', { class: 'mk-povr ' + ovrCls(p.ovr) }, p.ovr, h('small', null, '游戏评分')), h('h2', null, p.name), h('div', null, K.flag(p.nat, 12), ` ${p.natCn || p.nat} · ${POS(p)}${p.alt ? ' / ' + p.alt : ''} · ${p.age} 岁`), h('div', null, c ? `${c.name}` : '自由球员', p.real && p.era ? ` · 年代版本 ${p.era}` : ''))),
        p.real && NX.History && NX.History.photoFor && NX.History.photoFor(p.person, p.era - p.age) ? h('div', { class: 'mk-phcap' }, '头像：Wikimedia Commons 自由许可照片（作者与许可见 设置 › 资源诊断），拍摄时间与年代版本无关；评分为本作游戏数值，不是官方评分。') : null,
        h('div', { class: 'mk-card' }, h('div', { class: 'mk-radar', html: NX.UI.radar(keys.map(k => p.main[k]), keys.map(k => cn[k]), { size: 210 }) }), h('div', { class: 'mk-attrs' }, keys.map(k => h('div', null, h('span', null, cn[k]), h('b', { class: ovrCls(p.main[k]) }, p.main[k]))))),
        h('div', { class: 'mk-card' }, h('div', { class: 'mk-kv' }, [['市场估值', U.money(p.value)], ['要价', p.club ? U.money(price(p)) : '自由身'], ['周薪', U.money(p.wage)], ['合同到期', p.contractEnd || '—'], ['潜力', p.pot], ['性格', NX.Talent.KIND ? (p.personality || '—') : p.personality]].map(([k, val]) => h('div', null, h('span', null, k), h('b', null, String(val)))))),
        h('div', { class: 'mk-card' }, h('div', { class: 'mk-h3' }, '独家技能'), p.skills.length ? h('div', { class: 'mk-skills' }, p.skills.slice(0, 8).map(s => NX.UI.skillChip ? NX.UI.skillChip(s) : h('span', null, s))) : h('div', { class: 'dim' }, '无')),
        h('div', { class: 'mk-card' }, h('div', { class: 'mk-h3' }, '本赛季表现'), h('div', { class: 'mk-kv' }, [['出场', st.apps || 0], ['进球', st.goals || 0], ['助攻', st.assists || 0], ['平均评分', st.apps ? (st.rating / st.apps || 0).toFixed(2) : '—']].map(([k, val]) => h('div', null, h('span', null, k), h('b', null, String(val)))))),
        own ? null : h('div', { class: 'mk-card' }, h('div', { class: 'mk-h3' }, '加盟意愿与转会可行性'), h('div', { class: 'mk-feas ' + (v.ok ? 'ok' : 'no') }, v.ok ? '在当前预算与条件下可以签下' : `主要障碍：${v.why || '条件不足'}`), v.pulls && v.pulls.length ? h('div', { class: 'dim' }, '吸引他的因素：' + v.pulls.join('、')) : null),
        p.real && p.source ? h('div', { class: 'mk-src' }, `资料来源：${p.source}。游戏评分为本作根据历史表现设计，不是任何官方评分。`) : null),
        own ? null : h('div', { class: 'os-fixed-b mk-buy' }, h('button', { class: 'ghost', onclick: () => { const L = short(); const i = L.indexOf(id); if (i >= 0) L.splice(i, 1); else L.push(id); ctx.refresh(); } }, inList ? '★ 已关注' : '☆ 关注'), h('button', { onclick: () => offer(p) }, p.club ? '发起报价' : '谈合同'))];
    }
    function offer(p) {
      const ask = Mk.askingPrice(w, p, uc), need = Mk.demandWage(w, p, uc);
      const num = (v, step) => h('input', { type: 'number', value: v, step: step || 10000, min: 0 });
      const fee = num(p.club ? ask : 0), wage = num(need, 1000), years = num(3, 1), sign = num(Mk.signOnNeed(w, p), 10000);
      const play = h('select', null, h('option', { value: 'key' }, '核心主力'), h('option', { value: 'rotation', selected: true }, '轮换'), h('option', { value: 'backup' }, '替补'));
      const out = h('div', { class: 'mk-out' }, `对方要价约 ${p.club ? U.money(ask) : '0'} · 期望周薪约 ${U.money(need)}`);
      const fld = (l, el) => h('label', { class: 'mk-fld' }, h('span', null, l), el);
      ctx.sheet(h('div', { class: 'mk-offer' }, h('div', { class: 'row' }, K.avatar(p, 40), h('b', null, p.name)), p.club ? fld('转会费 €', fee) : null, fld('周薪 €', wage), fld('合同年限', years), fld('签约奖金 €', sign), fld('出场承诺', play), out,
        h('button', { class: 'mk-submit', onclick: () => { const r = Mk.negotiate(w, p, uc, { fee: p.club ? +fee.value : 0, wage: +wage.value, years: +years.value, signOn: +sign.value, playtime: play.value });
          out.innerHTML = ''; if (r.ok) { out.append(h('div', { class: 'good' }, `签约成功！${p.name} 加盟 ${uc.name}`)); ctx.toast(`签下 ${p.name}`, 'good'); }
          else if (r.stage === 'club') out.append(h('div', { class: 'bad' }, `俱乐部拒绝：${r.why}${r.counter ? `（对方希望 ${U.money(r.counter)}）` : ''}`));
          else if (r.stage === 'player') out.append(h('div', { class: 'bad' }, '球员拒绝：' + r.reasons.join('；')));
          else out.append(h('div', { class: 'bad' }, r.why || '报价失败')); } }, '提交报价')), { title: p.club ? '转会报价' : '合同谈判' });
    }
    function watch() { const L = short().map(id => w.players[id]).filter(Boolean); return h('div', { class: 'mk' }, h('div', { class: 'mk-top sm' }, h('div', { class: 'mk-h' }, `关注名单（${L.length}）`)), L.length ? L.map(row) : K.empty('还没有关注的球员', '在球员档案里点“关注”')); }
    const tabs = () => K.tabbar([['home', SV.home, '市场'], ['list', SV.list, '球员库'], ['watch', SV.star, '关注', short().length]], T.tab, k => { T.tab = k; ctx.render(root); }, 'mk-tabs');
    const root = () => [T.tab === 'home' ? home() : T.tab === 'list' ? list() : watch(), tabs()];
    NX.OS.marketProfile = id => ctx.push(() => profile(id));
    ctx.render(root);
  }

  // ======================= NEXUS STAFF =======================
  function staffApp(ctx) {
    const w = ctx.w; const c = w.clubs[w.userClub]; const SW = NX.StaffWork; const S = SW.st(w); const ROLES = NX.Club.STAFF_ROLES; const T = { tab: 'team', role: '' };
    const rcn = r => (NX.Club.ROLE[r] || {}).cn || r;
    const hexS = s => NX.UI.radar(NX.Club.ATTR_KEYS.map(k => s.attrs[k]), NX.Club.ATTR_KEYS.map(() => ''), { size: 56 });
    const card = (s, extra) => h('div', { class: 'stf-card', onclick: () => ctx.push(() => cv(s.id)) }, K.avatar({ id: s.id, name: s.name, age: s.age, nat: s.nat }, 50), h('div', { class: 'grow' }, h('div', { class: 'stf-name' }, h('b', null, s.name), s.real ? h('span', { class: 'stf-real' }, '真实') : null), h('div', { class: 'stf-role' }, `${rcn(s.role)} · ${s.age} 岁 · ${s.club ? (w.clubs[s.club] || {}).name || '' : '求职中'}`), h('div', { class: 'stf-meta' }, h('span', { class: 'stf-rt' }, `能力 ${s.rating}`), h('span', null, `${U.money(s.wage)}/周`), s.skill ? h('span', { class: 'stf-sk' }, '职业技能') : null), extra || null), h('div', { class: 'stf-hex', html: hexS(s) }));
    function team() {
      const mine = ROLES.map(r => ({ r, s: NX.Club.staffOf(w, c, r.id) }));
      return h('div', { class: 'stf' }, h('div', { class: 'stf-top' }, h('div', { class: 'stf-logo' }, 'NEXUS', h('b', null, 'STAFF')), h('div', { class: 'stf-sub' }, `${c.name} · ${mine.filter(x => x.s).length}/${ROLES.length} 个岗位已到岗 · 每周员工工资 ${U.money(mine.reduce((a, x) => a + (x.s ? x.s.wage : 0), 0))}`)),
        mine.map(({ r, s }) => s ? card(s, (() => { const t = S.tasks.find(x => x.sid === s.id && !x.done); return t ? h('div', { class: 'stf-busy' }, `进行中：${t.title}（第 ${t.due} 周完成）`) : null; })()) : h('div', { class: 'stf-vac', onclick: () => { T.tab = 'find'; T.role = r.id; ctx.render(root); } }, h('b', null, r.cn), h('span', null, '岗位空缺 · 去招聘 ›'))));
    }
    function find() {
      let L = (w.staffFree || []).map(id => w.staff[id]).filter(s => s && !s.club);
      const poach = Object.values(w.staff).filter(s => s.club && s.club !== c.id && s.rating >= 70);
      if (T.role) { L = L.filter(s => s.role === T.role); }
      L.sort((a, b) => b.rating - a.rating);
      return h('div', { class: 'stf' }, h('div', { class: 'stf-top' }, h('div', { class: 'stf-h' }, '人才库'), h('div', { class: 'stf-sub' }, `${L.length} 份求职简历`)),
        h('div', { class: 'stf-chips hscroll' }, [['', '全部']].concat(ROLES.map(r => [r.id, r.cn])).map(([k, l]) => h('button', { class: T.role === k ? 'on' : '', onclick: () => { T.role = k; ctx.refresh(); } }, l))),
        L.slice(0, 40).map(s => card(s)), h('div', { class: 'stf-h2' }, '可以挖角的在职人才（需支付对方补偿）'), poach.filter(s => !T.role || s.role === T.role).sort((a, b) => b.rating - a.rating).slice(0, 10).map(s => card(s)));
    }
    function cv(sid) {
      const s = w.staff[sid]; if (!s) return K.empty('简历不存在'); const R0 = SW.resume(w, s); const mine = s.club === c.id; const ask = NX.Market.staffAsk(w, s, c); const comp = SW.poachCost(w, s); const revs = S.reviews[sid] || [];
      return [h('div', { class: 'stf stf-cv' }, h('div', { class: 'stf-cvtop' }, h('button', { class: 'stf-back', onclick: () => ctx.pop() }, '‹'), K.avatar({ id: s.id, name: s.name, age: s.age, nat: s.nat }, 84), h('h2', null, s.name), h('div', null, `${rcn(s.role)}${s.title ? ' · 高级' : ''} · ${s.age} 岁 · `, K.flag(s.nat, 11)), h('div', { class: 'stf-cvrt' }, `综合能力 ${s.rating}`)),
        h('div', { class: 'stf-box' }, h('div', { class: 'stf-h3' }, '能力'), h('div', { class: 'row', style: { gap: '10px', alignItems: 'center' } }, h('div', { html: NX.UI.radar(NX.Club.ATTR_KEYS.map(k => s.attrs[k]), NX.Club.ATTR_KEYS.map(k => NX.Club.ATTR_CN[k].slice(0, 2)), { size: 170 }) }), h('div', { class: 'grow' }, NX.Club.ATTR_KEYS.map(k => h('div', { class: 'stf-attr' }, h('span', null, NX.Club.ATTR_CN[k]), h('b', null, s.attrs[k])))))),
        s.skill ? h('div', { class: 'stf-box' }, h('div', { class: 'stf-h3' }, '职业技能'), h('div', null, (NX.MGR_SKILLS && NX.MGR_SKILLS[s.skill] ? NX.MGR_SKILLS[s.skill].name + '：' + NX.MGR_SKILLS[s.skill].desc : s.skill))) : null,
        h('div', { class: 'stf-box' }, h('div', { class: 'stf-h3' }, '职业履历'), R0.hist.map(x => h('div', { class: 'stf-job' }, h('i'), h('div', null, h('b', null, x.title), h('div', null, x.org), h('span', null, `${x.from} – ${x.to}`))))),
        h('div', { class: 'stf-box' }, h('div', { class: 'stf-h3' }, '个人信息'), h('div', { class: 'stf-kv' }, [['教育 / 证书', R0.edu], ['语言', R0.langs.join('、')], ['性格', R0.traits.join('；')], ['野心', s.ambition], ['忠诚', s.loyalty], ['合同到期', s.contractEnd || '—']].map(([k, v]) => h('div', null, h('span', null, k), h('b', null, String(v)))))),
        h('div', { class: 'stf-box' }, h('div', { class: 'stf-h3' }, '推荐语'), R0.refs.map(r => h('blockquote', null, `“${r.text}” —— ${r.by}`)), revs.map(r => h('blockquote', null, `${'★'.repeat(r.stars)} ${r.text} —— 你（${r.y} 第 ${r.wk} 周）`))),
        mine ? h('div', { class: 'stf-box' }, h('div', { class: 'stf-h3' }, '分配任务'), SW.tasksFor(s.role).length ? SW.tasksFor(s.role).map(t => h('button', { class: 'stf-task', onclick: () => { const r = SW.assign(w, s.id, t.k); ctx.toast(r.ok ? `已分配：${t.t}` : r.why, r.ok ? 'good' : 'bad'); ctx.refresh(); } }, h('b', null, t.t), h('span', null, `约 ${t.weeks} 周 · 完成后在 NEXUS CHAT 汇报`))) : h('div', { class: 'dim' }, '这个岗位的工作会自动进行（效果见岗位说明）。'), h('div', { class: 'dim', style: { marginTop: '6px' } }, '岗位效果：' + NX.Club.ROLE[s.role].effect)) : null),
        h('div', { class: 'os-fixed-b stf-buy' }, mine ? [h('button', { class: 'ghost', onclick: () => { SW.promote(w, sid); ctx.toast('已晋升（周薪 +15%，满意度提升）', 'good'); ctx.refresh(); } }, '晋升'), h('button', { class: 'ghost', onclick: () => review(s) }, '员工评价'), h('button', { class: 'ghost', onclick: () => { ctx.open('chat'); } }, '发消息')]
          : [h('button', { class: 'ghost', onclick: () => interviewSheet(s) }, '面试'), h('button', { onclick: () => hireSheet(s, ask, comp) }, comp ? '挖角' : '发出录用')])];
    }
    function interviewSheet(s) { const I = SW.interview(w, s); ctx.sheet(h('div', { class: 'stf-iv' }, I.qa.map(([q, a]) => h('div', null, h('div', { class: 'q' }, '你：' + q), h('div', { class: 'a' }, `${s.name}：${a}`))), h('div', { class: 'stf-ivv' }, `${I.verdict}（面试评分 ${I.score}）`)), { title: `面试 · ${s.name}` }); }
    function hireSheet(s, ask, comp) { const wage = h('input', { type: 'number', value: ask, step: 100 }); const yrs = h('input', { type: 'number', value: 2, min: 1, max: 5 }); const out = h('div', { class: 'dim' }, `期望周薪约 ${U.money(ask)}${comp ? ` · 需支付 ${(w.clubs[s.club] || {}).name} 补偿 ${U.money(comp)}` : ''}`);
      ctx.sheet(h('div', { class: 'stf-hire' }, h('label', null, '周薪 €', wage), h('label', null, '合同年限', yrs), out, h('button', { onclick: () => { const r = SW.hire(w, s, +wage.value, +yrs.value); if (r.ok) { ctx.toast(`${s.name} 已入职`, 'good'); T.tab = 'team'; ctx.render(root); } else out.textContent = r.why; } }, '确认录用')), { title: '合同谈判' }); }
    function review(s) { let stars = 4; const ta = h('textarea', { rows: 3, placeholder: '写下对这位员工的评价（会显示在简历上）' }); const st = h('div', { class: 'stf-stars' }, [1, 2, 3, 4, 5].map(n => h('button', { onclick: e => { stars = n; st.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i < n)); } }, '★'))); const close = ctx.sheet(h('div', { class: 'stf-hire' }, st, ta, h('button', { onclick: () => { SW.review(w, s.id, stars, ta.value.trim() || '没有留言'); close(); ctx.refresh(); } }, '提交评价')), { title: '员工评价' }); }
    function jobs() {
      const role = h('select', null, ROLES.map(r => h('option', { value: r.id }, r.cn))); const lvl = h('select', null, [[45, '普通'], [60, '有经验'], [72, '资深'], [82, '顶尖']].map(([v, l]) => h('option', { value: v }, l)));
      return h('div', { class: 'stf' }, h('div', { class: 'stf-top' }, h('div', { class: 'stf-h' }, '招聘职位')), h('div', { class: 'stf-box' }, h('div', { class: 'stf-h3' }, '发布新职位'), h('div', { class: 'row' }, role, lvl), h('button', { class: 'stf-post', onclick: () => { SW.postJob(w, role.value, +lvl.value); ctx.toast('职位已发布，之后每周会收到新简历', 'good'); ctx.refresh(); } }, '发布')),
        S.posts.map(p => h('div', { class: 'stf-box' }, h('div', { class: 'row between' }, h('b', null, `${rcn(p.role)} · ${p.y} 第 ${p.wk} 周发布`), p.open ? h('button', { class: 'stf-mini', onclick: () => { SW.closeJob(w, p.id); ctx.refresh(); } }, '关闭') : h('span', { class: 'dim' }, '已关闭')), h('div', { class: 'dim' }, `${p.applicants.length} 份简历`), p.applicants.map(id => w.staff[id]).filter(Boolean).map(s => card(s)))),
        h('div', { class: 'stf-h2' }, '工作记录'), S.history.slice(0, 20).map(x => h('div', { class: 'stf-log' }, h('b', null, `${x.who} · ${x.title}`), h('div', null, x.result), h('span', null, `${x.y} 第 ${x.wk} 周`))));
    }
    const tabs = () => K.tabbar([['team', SV.people, '我的团队'], ['find', SV.search, '人才库'], ['jobs', SV.brief, '职位与记录', S.tasks.filter(t => !t.done).length]], T.tab, k => { T.tab = k; ctx.render(root); }, 'stf-tabs');
    const root = () => [T.tab === 'team' ? team() : T.tab === 'find' ? find() : jobs(), tabs()];
    ctx.render(root);
  }

  // ======================= 通讯录 =======================
  function contacts(ctx) {
    const w = ctx.w; const c = w.clubs[w.userClub]; let q = '';
    const draw = () => { const ppl = [];
      for (const id of c.squad) { const p = w.players[id]; if (p) ppl.push({ k: 'p:' + id, name: p.name, sub: `${POS(p)} · 球员`, p }); }
      for (const r of NX.Club.STAFF_ROLES) { const s = NX.Club.staffOf(w, c, r.id); if (s) ppl.push({ k: 's:' + s.id, name: s.name, sub: r.cn, s }); }
      const L = ppl.filter(x => !q || x.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name, 'zh'));
      const inp = h('input', { type: 'search', placeholder: '搜索', value: q, oninput: e => { q = e.target.value; clearTimeout(ctx.tq); ctx.tq = setTimeout(() => ctx.refresh(), 250); } });
      return h('div', { class: 'pb' }, h('div', { class: 'pb-h' }, '通讯录'), h('div', { class: 'pb-s' }, inp), h('div', { class: 'pb-me' }, h('div', { class: 'pb-mav' }, '我'), h('div', null, h('b', null, (w.profile && w.profile.name) || '主教练'), h('div', { class: 'dim' }, `${c.name} · 我的名片`))),
        L.map(x => h('div', { class: 'pb-row' }, x.p ? K.avatar(x.p, 36) : K.avatar({ id: x.s.id, name: x.s.name, age: x.s.age, nat: x.s.nat }, 36), h('div', { class: 'grow' }, h('b', null, x.name), h('div', { class: 'dim' }, x.sub)), h('button', { onclick: () => { ctx.open('chat'); } }, '消息'), h('button', { onclick: () => { ctx.open('mail'); } }, '邮件')))); };
    ctx.render(draw);
  }

  NX.OS.register('market', { name: 'NEXUS MARKET', icon: NX.OSIcons.market, open: market, darkStatus: true });
  NX.OS.register('staff', { name: 'NEXUS STAFF', icon: NX.OSIcons.staff, open: staffApp, badge: w => (w.staffWork && w.staffWork.tasks || []).filter(t => t.done && t.y === w.year && w.week - t.due < 1).length });
  NX.OS.register('phonebook', { name: '通讯录', icon: NX.OSIcons.phonebook, open: contacts });
})(globalThis.NX = globalThis.NX || {});
