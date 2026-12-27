// UI 基础设施：DOM 工具、路由、提示、模态框、设置、背景粒子、音效、雷达图、球员卡、数据表
(function (NX) {
  'use strict';
  const U = NX.U;
  // 原生 append 会把 null 渲染成文字，这里统一过滤空值
  if (typeof Element !== 'undefined' && !Element.prototype.__nxAppend) { const o = Element.prototype.append; Element.prototype.append = function (...a) { return o.apply(this, a.flat(Infinity).filter(x => x != null && x !== false)); }; Element.prototype.__nxAppend = true; }
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'html') el.innerHTML = v;
      else if (k === 'disabled') el.disabled = !!v; else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; el.appendChild(c instanceof Node ? c : document.createTextNode(String(c))); }
    return el;
  }
  const $ = (s, r = document) => r.querySelector(s);
  const App = { w: null, saveId: null, screen: null, params: null, dirty: false };
  const Screens = {};
  function go(name, params) {
    if (name !== 'account' && ((location.protocol === 'file:' && !NX.localFile) || (NX.Account?.configured && !NX.Account.current()))) name = 'account';
    App.screen = name; App.params = params || {};
    const root = $('#app'); root.innerHTML = '';
    try { root.appendChild(Screens[name](App.params)); }
    catch (e) { console.error(e); root.appendChild(h('div', { class: 'panel', style: { margin: '40px' } }, h('h3', null, '界面错误'), String(e && e.stack || e), h('div', null, h('button', { class: 'btn', onclick: () => go('menu') }, '返回主菜单')))); }
    sfx('nav');
  }
  // 处理完一件事后刷新：当前页面 + 仍然打开着的详情弹窗（例如球员详情里的“挂牌 / 撤销挂牌”按钮状态）
  function refresh() {
    const st = $('.content') ? $('.content').scrollTop : 0; go(App.screen, App.params); if ($('.content')) $('.content').scrollTop = st;
    document.querySelectorAll('.modal-bg').forEach(bg => { if (bg._reopen) { const m = bg.querySelector('.modal'); const y = m ? m.scrollTop : 0; const nx = bg.nextSibling; bg._reopen(); const m2 = nx && nx.previousSibling && nx.previousSibling.querySelector ? nx.previousSibling.querySelector('.modal') : document.querySelector('.modal-bg:last-of-type .modal'); if (m2) m2.scrollTop = y; } });
    if (NX.OS && NX.OS.refreshCurrent) try { NX.OS.refreshCurrent(); } catch (e) { /* 手机未打开 */ }
  }
  function toast(msg, kind = '') { const t = h('div', { class: 'toast ' + kind }, msg); $('#toasts').appendChild(t); setTimeout(() => t.remove(), kind === 'bad' ? 4200 : 2800); if (kind === 'bad') sfx('err'); }
  let modalAnchor = null;
  function modal(content, opts = {}) {
    const close = () => { bg.remove(); if (opts.onClose) opts.onClose(); };
    const bg = h('div', { class: 'modal-bg', onmousedown: e => { if (e.target === bg && !opts.locked) close(); } },
      h('div', { class: 'modal' + (opts.wide ? ' modal-wide' : ''), style: { width: opts.width || (opts.wide ? 'min(1280px, 96vw)' : 'auto') } },
        h('div', { class: 'modal-h' }, h('h2', { style: { fontSize: '18px' } }, opts.title || ''), opts.locked ? null : h('button', { class: 'btn ghost sm', onclick: close }, '✕ 关闭')),
        content));
    if (opts.reopen) bg._reopen = () => { const next = bg.nextSibling; bg.remove(); modalAnchor = next; try { opts.reopen(); } finally { modalAnchor = null; } };
    document.body.insertBefore(bg, modalAnchor && modalAnchor.parentNode === document.body ? modalAnchor : null); return close;
  }
  function confirm(text, okLabel = '确认', danger) {
    return new Promise(res => { let done = false; const close = modal(h('div', { class: 'col', style: { minWidth: 'min(360px, 76vw)' } }, h('div', null, text), h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: () => { done = true; close(); res(false); } }, '取消'), h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => { done = true; close(); res(true); } }, okLabel))), { title: '确认操作', onClose: () => { if (!done) res(false); } }); });
  }
  function prompt(text, dflt = '') {
    return new Promise(res => { let done = false; const inp = h('input', { type: 'text', value: dflt, style: { width: '100%' } }); const close = modal(h('div', { class: 'col', style: { minWidth: 'min(360px, 76vw)' } }, h('div', null, text), inp, h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: () => { done = true; close(); res(null); } }, '取消'), h('button', { class: 'btn primary', onclick: () => { done = true; close(); res(inp.value.trim()); } }, '确定'))), { title: '输入', onClose: () => { if (!done) res(null); } }); setTimeout(() => inp.focus(), 50); });
  }
  function busy(on, text, pct) { const b = $('#busy'); b.classList.toggle('on', !!on); if (text != null) $('#busyText').textContent = text; if (pct != null) $('#busyBar').style.width = Math.round(pct * 100) + '%'; }
  const nextFrame = () => new Promise(r => setTimeout(r, 0));
  async function withBtn(btn, fn) { btn.classList.add('loading'); btn.disabled = true; try { await nextFrame(); return await fn(); } finally { btn.classList.remove('loading'); btn.disabled = false; } }
  // ---- 设置 ----
  const Settings = Object.assign({ lowfx: false, particles: true, sound: true, animSpeed: 1, autosave: true, matchAnim: true }, (() => { try { return JSON.parse(localStorage.getItem('nx_settings') || '{}'); } catch (e) { return {}; } })());
  function saveSettings() { try { localStorage.setItem('nx_settings', JSON.stringify(Settings)); } catch (e) { /* 存储不可用时忽略 */ } applySettings(); }
  function applySettings() { document.body.classList.toggle('lowfx', !!Settings.lowfx); }
  // ---- 音效（WebAudio 合成，无外部资源） ----
  let actx = null;
  function sfx(kind) {
    if (!Settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const seq = { nav: [[880, .03]], click: [[660, .03]], err: [[220, .12]], goal: [[523, .12], [659, .12], [784, .2], [1046, .35]], card: [[300, .2]], whistle: [[1800, .25]], COMMON: [[440, .1]], ELITE: [[523, .1], [659, .15]], MASTER: [[523, .1], [659, .1], [784, .2]], WORLD: [[587, .1], [740, .1], [880, .1], [1175, .3]], LEGEND: [[392, .12], [523, .12], [659, .12], [784, .12], [1046, .4]], MYTHIC: [[330, .1], [440, .1], [554, .1], [659, .1], [880, .15], [1318, .5]], skill: [[740, .06], [988, .12]] }[kind] || [[600, .03]];
      let t = actx.currentTime;
      for (const [f, d] of seq) { const o = actx.createOscillator(), g = actx.createGain(); o.type = kind === 'err' ? 'sawtooth' : 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + .02); t += d * 0.85; }
    } catch (e) { /* 浏览器不支持音频时静默 */ }
  }
  // ---- 背景粒子与数据流 ----
  function bgfx() {
    const c = $('#bgfx'), ctx = c.getContext('2d'); let W, H, parts = [], last = 0;
    const resize = () => { W = c.width = innerWidth; H = c.height = innerHeight; parts = Array.from({ length: Math.round(W * H / 26000) }, () => ({ x: Math.random() * W, y: Math.random() * H, v: .2 + Math.random() * .6, l: 20 + Math.random() * 80, a: Math.random() })); };
    addEventListener('resize', resize); resize();
    const loop = ts => {
      requestAnimationFrame(loop);
      if (App.screen==='menu'||document.hidden || ts - last < 40) return; last = ts;
      ctx.clearRect(0, 0, W, H);
      const g = ctx.createRadialGradient(W * .7, H * .4, 0, W * .7, H * .4, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(20,60,110,.35)'); g.addColorStop(1, 'rgba(4,7,15,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(51,209,255,.05)'; ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      if (!Settings.particles || Settings.lowfx) return;
      for (const p of parts) { p.y -= p.v; if (p.y < -p.l) { p.y = H + p.l; p.x = Math.random() * W; } const gr = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.l); gr.addColorStop(0, `rgba(51,209,255,${.35 * p.a})`); gr.addColorStop(1, 'rgba(51,209,255,0)'); ctx.strokeStyle = gr; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + p.l); ctx.stroke(); }
    };
    requestAnimationFrame(loop);
  }
  // ---- 雷达图（严格读取真实属性） ----
  function radar(vals, labels, opts = {}) {
    const S = opts.size || 220, cx = S / 2, cy = S / 2, R = S * 0.36;
    const pt = (i, v) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [cx + Math.cos(a) * R * v / 99, cy + Math.sin(a) * R * v / 99]; };
    let s = `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" class="radar">`;
    for (const k of [.25, .5, .75, 1]) s += `<polygon points="${[0, 1, 2, 3, 4, 5].map(i => pt(i, 99 * k).join(',')).join(' ')}" fill="none" stroke="rgba(51,209,255,${k === 1 ? .35 : .12})"/>`;
    for (let i = 0; i < 6; i++) { const [x, y] = pt(i, 99); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(51,209,255,.12)"/>`; }
    const poly = (v, col, op) => `<polygon points="${v.map((x, i) => pt(i, x).join(',')).join(' ')}" fill="${col}" fill-opacity="${op}" stroke="${col}" stroke-width="2"/>`;
    if (opts.overlay) s += poly(opts.overlay, opts.color2 || '#ff4d5e', .18);
    s += poly(vals, opts.color || '#33d1ff', .28);
    vals.forEach((v, i) => { const [x, y] = pt(i, v); s += `<circle cx="${x}" cy="${y}" r="3" fill="${opts.color || '#33d1ff'}"/>`; });
    labels.forEach((l, i) => { const [x, y] = pt(i, 125); s += `<text x="${x}" y="${y}" fill="#dce8f7" font-size="${S / 19}" text-anchor="middle" dominant-baseline="middle" data-k="${i}" style="cursor:pointer;font-weight:700">${l} ${vals[i]}</text>`; });
    return s + '</svg>';
  }
  function rarColor(id) { return (NX.M.RARITY.find(r => r.id === id) || NX.M.RARITY[0]).color; }
  function ovrBadge(v) { const r = NX.M.rarityOf(v); return h('span', { class: 'ovr', style: { background: r.color } }, v); }
  function face(p, size = 64, w) {
    const club = w && p.club ? w.clubs[p.club] : null;
    const span = h('span', { style: { display: 'inline-block', width: size + 'px', height: size + 'px', flex: 'none' }, title: p.real ? '真实球员：替代头像（未使用真实照片）' : '原创程序化头像' });
    span.innerHTML = NX.Avatar.face(p.id + (p.realKey || ''), { age: p.age, region: p.nat, c1: club ? club.colors[0] : '#0b2a4a', c2: club ? club.colors[1] : '#33d1ff', size });
    const tier=p.ovr>=98?'mythic':p.ovr>=95?'legend':p.ovr>=90?'world':p.ovr>=80?'master':null;
    span.classList.add('player-avatar');if(tier){span.classList.add('avatar-'+tier);span.style.setProperty('--avatar-color',NX.M.rarityOf(p.ovr).color);}
    if(!p.real&&Number.isInteger(p.aiPortrait)){const pic=NX.Elite.portrait(p.aiPortrait);if(pic){const fallback=span.innerHTML;const clip=h('span',{style:{position:'relative',display:'block',overflow:'hidden',width:'100%',height:'100%',borderRadius:'inherit'}});clip.append(h('img',{src:pic.url,alt:p.name+' · AI生成虚拟球员头像',loading:'lazy',style:{position:'absolute',width:'700%',height:'700%',maxWidth:'none',maxHeight:'none',left:(-pic.col*100)+'%',top:(-pic.row*100)+'%'},onerror:()=>{span.innerHTML=fallback;span.title='原创程序化头像（图片不可用）';}}));span.replaceChildren(clip);span.title='AI生成仿真头像 · 虚构球员';}}
    const ph=NX.Identity.photo(p);
    if(ph){const fallback=span.innerHTML;span.title='真实球员照片（近年影像；授权见资源诊断）';span.replaceChildren(h('img',{src:'assets/img/'+ph,alt:p.name,loading:'lazy',style:{width:'100%',height:'100%',objectFit:'cover',borderRadius:'inherit'},onerror:()=>{span.innerHTML=fallback;span.title='真实球员：替代头像';}}));}

    return span;
  }
  function badge(c, size = 30) { const s = h('span', { style: { display: 'inline-block', width: size + 'px', height: size + 'px', flex: 'none' } }); s.innerHTML = c.eliteAI&&NX.EliteData.by[c.eliteKey]?NX.Elite.crest(c.eliteKey,size):NX.Avatar.badge(c.id + c.name, c.colors[0], c.colors[1], c.short, size);if(c.eliteAI)s.title='高级AI原创俱乐部 · '+c.name; return s; }
  function skillTip(d) {
    return `${d.name}【${NX.Skills.CAT_CN[d.cat]}】\n${d.desc}\n触发：${NX.Skills.TRIG_CN[d.trigger] || d.trigger}${d.active ? `\n消耗：${d.ap} AP / ${d.sta} 体力　冷却：${d.ult ? '每场一次' : d.cd + ' 回合'}` : ''}\n范围：${d.scope === 'team' ? '全队' : d.scope === 'area' ? '半径' + d.radius + '米' : '自身'}\n反制：${NX.Skills.COUNTER_CN[d.counter]}${d.flavor ? '\n设计：' + d.flavor : ''}`;
  }
  // 技能类型短标签：主动 / 被动 / 反应 / 辅助 / 终极 / 羁绊 / 队长 / 条件 / 无球 / 专属 / 特性
  const CAT_SHORT = { passive: '被动', active: '主动', defense: '反应', support: '辅助', ultimate: '终极', bond: '羁绊', captain: '队长', conditional: '条件', trait: '特性' };
  function skillKind(d) { if (d.signature) return '专属·' + (CAT_SHORT[d.cat] || ''); if (d.ult) return '终极'; const k = Object.keys(d.eff || {}); if (!d.active && k.length && k.every(x => ['move', 'oppIntercept', 'evade'].includes(x))) return '无球'; return CAT_SHORT[d.cat] || d.cat; }
  function skillChip(id) { const d = NX.Skills.get(id); if (!d) return null; return h('span', { class: 'skillchip ' + (d.real ? 'real' : d.trait ? 'trait' : d.bond ? 'bond' : ''), title: skillTip(d) }, h('small', { class: 'skind' }, skillKind(d)), ' ', (d.active ? '⚡' : d.trait ? '·' : '◆') + ' ' + d.name); }
  function playerCard(p, w, opts = {}) {
    const r = NX.M.RARITY.find(x => x.id === p.rarity) || NX.M.rarityOf(p.ovr);
    const club = w && p.club ? w.clubs[p.club] : null;
    const keys = NX.M.mains(p), cn = NX.M.isGK(p) ? NX.M.GK_CN : NX.M.MAIN_CN;
    const anim = ['MASTER', 'WORLD', 'LEGEND', 'MYTHIC', 'TRANSCENDENT'].includes(r.id) && !Settings.lowfx;
    const hide = opts.hide || [];
    return h('div', { class: 'pcard' + (anim ? ' anim' : '') + (opts.reveal ? ' reveal' : ''), style: { '--rc': r.color } },
      h('div', { class: 'top' },
        h('div', null, h('div', { class: 'big', style: { color: r.color } }, opts.hideOvr ? '??' : p.ovr), h('div', { class: 'mono', style: { fontSize: '12px' } }, p.pos + (p.alt ? '/' + p.alt : '')), h('div', { style: { fontSize: '20px' } }, p.flag || ''), club ? badge(club, 24) : null),
        h('div', { class: 'grow', style: { textAlign: 'right' } }, face(p, 92, w))),
      h('div', { class: 'nm' }, p.name), h('div', { class: 'row between' }, h('span', { class: 'rar' }, r.cn + ' · ' + r.id), h('span', { class: 'dim', style: { fontSize: '11px' } }, `${p.age}岁${p.real ? ' · ' + p.era + '版' : ''}`)),
      h('div', { class: 'attr6' }, keys.map(k => h('span', null, cn[k] + ' ', h('b', null, hide.includes(k) ? '??' : p.main[k])))),
      opts.mini ? null : h('div', { class: 'row wrap', style: { gap: '4px', marginTop: '8px' } }, p.skills.map(skillChip)),
      opts.mini ? null : h('div', { class: 'row between dim', style: { fontSize: '11px', marginTop: '8px' } }, h('span', null, `体力 ${Math.round(p.fitness || 100)}`), h('span', null, `状态 ${p.injury > 0 ? '伤' + p.injury + '周' : p.ban > 0 ? '停赛' : '正常'}`), h('span', null, U.money(p.value))));
  }
  // ---- 数据表（排序 + 搜索 + 分页） ----
  function dataTable(opts) {
    const st = { sort: opts.sort || null, dir: opts.dir || -1, page: 0, q: '' };
    const per = opts.per || 20;
    const wrap = h('div', { class: 'col' });
    const body = h('div');
    const search = opts.search !== false ? h('input', { type: 'text', placeholder: '搜索…', style: { width: '220px' }, oninput: e => { st.q = e.target.value.toLowerCase(); st.page = 0; render(); } }) : null;
    function render() {
      let rows = opts.rows.slice();
      if (st.q) rows = rows.filter(r => (opts.text ? opts.text(r) : JSON.stringify(r)).toLowerCase().includes(st.q));
      if (st.sort) { const col = opts.columns.find(c => c.key === st.sort); const f = col.val || (r => r[col.key]); rows.sort((a, b) => { const x = f(a), y = f(b); return (x > y ? 1 : x < y ? -1 : 0) * st.dir; }); }
      const pages = Math.max(1, Math.ceil(rows.length / per)); st.page = Math.min(st.page, pages - 1);
      const vis = rows.slice(st.page * per, st.page * per + per);
      body.innerHTML = '';
      const tb = h('table', { class: 't' }, h('thead', null, h('tr', null, opts.columns.map(c => h('th', { class: c.nosort ? 'nosort' : '', onclick: () => { if (c.nosort) return; if (st.sort === c.key) st.dir *= -1; else { st.sort = c.key; st.dir = -1; } render(); } }, c.label + (st.sort === c.key ? (st.dir > 0 ? ' ▲' : ' ▼') : ''))))),
        h('tbody', null, vis.map(r => h('tr', { class: (opts.onRow ? 'click ' : '') + (opts.rowClass ? opts.rowClass(r) : ''), onclick: opts.onRow ? () => opts.onRow(r) : null }, opts.columns.map(c => { const v = c.render ? c.render(r) : r[c.key]; return h('td', null, v); })))));
      body.appendChild(h('div', { class: 'scroll', style: { maxHeight: opts.maxHeight || 'none' } }, tb));
      if (!vis.length) body.appendChild(h('div', { class: 'dim', style: { padding: '14px' } }, '没有符合条件的数据'));
      body.appendChild(h('div', { class: 'pager' }, h('span', { class: 'dim' }, `共 ${rows.length} 条 · 第 ${st.page + 1}/${pages} 页`), h('button', { class: 'btn sm', disabled: st.page <= 0, onclick: () => { st.page--; render(); } }, '上一页'), h('button', { class: 'btn sm', disabled: st.page >= pages - 1, onclick: () => { st.page++; render(); } }, '下一页')));
    }
    if (search || opts.tools) wrap.appendChild(h('div', { class: 'row wrap' }, search, opts.tools || null));
    wrap.appendChild(body); render(); wrap.rerender = render; return wrap;
  }
  function stat(label, value, cls) { return h('div', null, h('div', { class: 'kpi-l' }, label), h('div', { class: 'kpi ' + (cls || '') }, value)); }
  function countryPicker(rows,selected,label,onchange){
    const select=h("select",{size:8,"aria-label":label,class:"country-listbox"});
    const search=h("input",{type:"search","aria-label":"搜索国家",placeholder:"输入国家名称、洲或缩写",class:"country-search"});
    const summary=h("div",{class:"hint",role:"status"});
    let current=String(selected??rows[0]?.[0]??"");
    const normalize=x=>String(x).normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
    function paint(){const q=normalize(search.value.trim());const list=rows.filter(r=>!q||normalize(r.join(" ")).includes(q));select.replaceChildren(...list.map(([k,v])=>h("option",{value:k},v)));if(list.some(r=>String(r[0])===current))select.value=current;else select.selectedIndex=-1;summary.textContent=list.length+" / "+rows.length+" 个国家；当前选择："+(rows.find(r=>String(r[0])===current)?.[1]||"无")+"；可上下滚动";}
    select.addEventListener("change",()=>{if(select.selectedIndex>=0){current=select.value;summary.textContent=select.options.length+" / "+rows.length+" 个国家；当前选择："+select.options[select.selectedIndex].textContent+"；可上下滚动";onchange?.(current);}});search.addEventListener("input",paint);paint();
    return {select,root:h("div",{class:"country-picker col"},search,select,summary),value:()=>current};
  }
  NX.UI = { countryPicker, h, $, App, Screens, go, refresh, toast, modal, confirm, prompt, busy, nextFrame, withBtn, Settings, saveSettings, applySettings, sfx, bgfx, radar, rarColor, ovrBadge, face, badge, skillChip, skillTip, skillKind, playerCard, dataTable, stat };
})(globalThis.NX = globalThis.NX || {});

