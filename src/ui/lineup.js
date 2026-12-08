// 阵容编辑器：拖拽站位/首发/替补、阵型、战术滑块、模板、定位球人选、自定义阵型与战术保存
(function (NX) {
  'use strict';
  const { h, App, refresh, toast, prompt, ovrBadge, face, sel } = NX.UI;
  const M = NX.M;
  function lineupEditor(w, c, recruit, options={}) {
    const changed=()=>options.onChange?.(c);
    const redraw=()=>{changed();if(options.onRefresh)options.onRefresh();else refresh();};
    NX.Club.validateLineup(w, c);
    const L = c.lineup;
    let slots = NX.Club.formationSlots(c).map(s => s.slice());
    let editPos = false, swapMode = false;
    const pitch = h('div', { class: 'lpitch' });
    const benchBox = h('div', { class: 'scroll lineup-bench-list' });
    let drag = null, selected = recruit && !L.slots.includes(recruit) && c.squad.includes(recruit) && NX.Club.available(w, w.players[recruit]) ? recruit : null;
    function draw() {
      pitch.innerHTML = '';
      [['10%', '0', '80%', '18%'], ['10%', '82%', '80%', '18%'], ['0', '50%', '100%', '0']].forEach(([l, t, wd, ht]) => pitch.appendChild(h('div', { class: 'ln', style: { left: l, top: t, width: wd, height: ht } })));
      pitch.appendChild(h('div', { class: 'ln', style: { left: '35%', top: '42%', width: '30%', height: '16%', borderRadius: '50%' } }));
      slots.forEach((s, i) => {
        const p = w.players[L.slots[i]];
        const fit = p ? M.ratingAt(p, s[0]) : 0;
        const el = h('div', { class: 'slot' + (selected ? ' lp-pick-slot' : ''), draggable: 'true', style: { left: (s[2] * 100) + '%', top: ((1 - s[1]) * 92 + 4) + '%' } },
          h('div', { class: 'dot', style: { borderColor: p && selected===p.id ? '#fff' : p && fit < p.ovr - 3 ? 'var(--warn)' : 'var(--cyan)' } }, p ? face(p, 44, w) : '+'),
          h('div', { class: 'pos' }, s[0] + (p ? ' · ' + fit + (p.pos!==s[0]?' ('+p.pos+')':'') : '') + (L.captain === L.slots[i] ? ' ©' : '')), h('div', { class: 'lb' }, p ? p.short : '空缺'));
        el.addEventListener('dragstart', e => { drag = { from: 'slot', i }; e.dataTransfer.effectAllowed = 'move'; });
        el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
        el.addEventListener('dragleave', () => el.classList.remove('over'));
        el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('over'); dropOnSlot(i); });
        el.setAttribute('tabindex','0'); el.setAttribute('role','button');
        el.setAttribute('aria-label', (p?p.name+' '+p.pos+' → '+s[0]+' 有效评分 '+fit:s[0]+' 空缺'));
        function activate(){if(editPos)return;if(selected){if(p?.id===selected){selected=null;draw();return;}const j=L.slots.indexOf(selected);drag=j>=0?{from:'slot',i:j}:{from:'bench',id:selected};dropOnSlot(i);}else if(p&&swapMode){selected=p.id;draw();}else if(p)NX.UI.showPlayer(p,w);}
        el.addEventListener('click',activate); el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});
        if (editPos) el.addEventListener('dblclick', async e => { e.stopPropagation(); const r = await prompt('该站位的角色（GK/CB/LB/RB/CDM/CM/CAM/LM/RM/LW/RW/ST/CF）', s[0]); if (r && M.POS.includes(r.toUpperCase())) { s[0] = r.toUpperCase(); draw(); } });
        pitch.appendChild(el);
      });
      const scrollTop=benchBox.scrollTop;
      benchBox.innerHTML = '';
      const intake = c.recruits || [];
      const others = c.squad.filter(id => !L.slots.includes(id)).map(id => w.players[id]).filter(Boolean)
        .sort((a, b) => (intake.includes(b.id) - intake.includes(a.id)) || (L.bench.includes(b.id) - L.bench.includes(a.id)) || b.ovr - a.ovr);
      for (const p of others) {
        const unavailable = !NX.Club.available(w, p);
        const actions=h('div',{class:'lineup-bench-actions'});
        const el=h('div',{class:'benchp lineup-bench-card',draggable:unavailable?null:'true',style:{opacity:unavailable?.45:1}},
          h('div',{class:'lineup-bench-avatar'},face(p,28,w)),ovrBadge(p.ovr),
          h('div',{class:'lineup-bench-info'},
            h('div',{class:'lineup-bench-name',title:p.name||p.short},p.short||p.name),
            h('div',{class:'dim lineup-bench-meta'},p.pos+' · 体能 '+Math.round(p.fitness??100)+(p.injury>0?' · 伤':'')+(p.ban>0?' · 停赛':''))),
          actions);
        actions.append(L.bench.includes(p.id)?h('span',{class:'tag lineup-bench-state'},'替补'):h('button',{class:'btn sm ghost',type:'button',onclick:e=>{e.stopPropagation();if(unavailable)return toast('该球员无法出场','bad');if(L.bench.length>=9)return toast('替补席最多 9 人','bad');L.bench.push(p.id);L.benchManual=true;draw();}},'+替补'));
        if(intake.includes(p.id))el.classList.add('new-recruit');
        actions.append(h('button',{class:'btn sm'+(selected===p.id?' primary':''),type:'button',disabled:unavailable,'aria-pressed':String(selected===p.id),onclick:e=>{
          e.stopPropagation();selected=selected===p.id?null:p.id;draw();
          if(selected)toast('点击球场上的站位，把 '+p.name+' 放进首发。');
        }},selected===p.id?'取消选中':'排入首发'));
        actions.append(h('button',{class:'btn sm ghost lineup-bench-remove',type:'button','aria-label':'移出替补席',disabled:!L.bench.includes(p.id),onclick:e=>{e.stopPropagation();const i=L.bench.indexOf(p.id);if(i>=0)L.bench.splice(i,1);L.benchManual=true;draw();}},'−'));
        el.addEventListener('dragstart', () => { drag = { from: 'bench', id: p.id }; });
        el.addEventListener('click', () => NX.UI.showPlayer(p, w));
        benchBox.appendChild(el);
      }
      benchBox.scrollTop=scrollTop;changed();
    }
    function dropOnSlot(i) {
      if (!drag) return;
      if (drag.from === 'slot') { const t = L.slots[i]; L.slots[i] = L.slots[drag.i]; L.slots[drag.i] = t; }
      else { const p = w.players[drag.id]; if (!NX.Club.available(w, p)) return toast('该球员无法出场', 'bad'); const out = L.slots[i]; L.slots[i] = drag.id; const bi = L.bench.indexOf(drag.id); if (bi >= 0) L.bench.splice(bi, 1); if (out&&NX.Club.available(w,w.players[out])) L.bench.unshift(out);L.benchManual=true; if (L.bench.length > 9) L.bench.length = 9; }
      drag = null; selected = null; draw();
    }
    // 编辑站位模式：拖动改变坐标
    pitch.addEventListener('dragover', e => e.preventDefault());
    pitch.addEventListener('drop', e => {
      if (!editPos || !drag || drag.from !== 'slot') return;
      if (e.target.closest('.slot')) return;
      const r = pitch.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const s = slots[drag.i]; s[2] = NX.U.clamp(x, 0.04, 0.96); s[1] = NX.U.clamp(1 - (y - 0.04) / 0.92, 0.03, 0.95);
      drag = null; draw();
    });
    draw();
    const tac = c.tactics;
    const slider = (k) => h('label', { class: 'col', style: { gap: '2px' } }, h('span', { class: 'row between' }, h('span', { class: 'dim' }, NX.Tactics.LABELS[k]), h('b', { id: 'tv_' + k }, tac[k])), h('input', { type: 'range', min: 1, max: 5, value: tac[k], oninput: e => { tac[k] = +e.target.value; tac.template = 'custom'; document.getElementById('tv_' + k).textContent = tac[k]; changed(); } }));
    const xi = () => L.slots.map(id => w.players[id]).filter(Boolean);
    const taker = (k, label) => h('label', { class: 'col', style: { gap: '2px' } }, h('span', { class: 'dim' }, label), sel(...xi().map(p => [p.id, p.short]))(L[k], v => { L[k] = v; changed(); }));
    const formations = Object.keys(NX.FORMATIONS).concat(Object.keys(c.customFormations || {}));
    return h('div', { class: 'grid lineup-layout' },
      h('div', { class: 'col lineup-pitch-column' }, h('div', { class: 'row wrap lineup-toolbar' }, h('b', null, '阵型'), sel(...formations.map(f => [f, f]))(c.formation, v => { c.formation = v; NX.Club.autoLineup(w, c); redraw(); }), h('button', { class: 'btn sm', onclick: () => { NX.Club.autoLineup(w, c); redraw(); } }, '自动排阵'),
        h('button',{class:'btn sm',type:'button',onclick:e=>{swapMode=!swapMode;selected=null;e.currentTarget.classList.toggle('primary',swapMode);e.currentTarget.textContent=swapMode?'退出自由换位':'自由换位';draw();}},'自由换位'),
        h('button', { class: 'btn sm ' + (editPos ? 'primary' : ''), onclick: e => { editPos = !editPos; e.currentTarget.classList.toggle('primary', editPos); toast(editPos ? '编辑站位：拖动球员到空白处改变位置，双击修改角色' : '已退出站位编辑'); draw(); } }, '编辑站位'),
        h('button', { class: 'btn sm', onclick: async () => { const n = await prompt('自定义阵型名称', '我的阵型'); if (!n) return; if(slots[0][0]!=='GK'||slots.filter(s=>s[0]==='GK').length!==1)return toast('阵型需保留第一个站位为唯一门将，可让任何球员担任。','bad'); c.customFormations = c.customFormations || {}; c.customFormations[n] = slots.map(s => s.slice()); c.formation = n; toast('已保存自定义阵型', 'good'); redraw(); } }, '保存为自定义阵型')),
        pitch, h('div', { class: 'hint' }, '任何球员均可担任任何位置。拖动换位，或打开「自由换位」后依次点击两名首发；替补可直接排入首发。黄色边框表示位置不熟悉，数字为比赛实际有效评分。')),
      h('div', { class: 'panel col lineup-bench-panel' }, h('h3', null, '替补与预备'), benchBox),
      h('div', { class: 'col lineup-tactics-column' },
        h('div', { class: 'panel col' }, h('h3', null, '战术体系'), h('div', { class: 'row wrap' }, Object.entries(NX.Tactics.TEMPLATES).map(([k, t]) => h('button', { class: 'btn sm ' + (tac.template === k ? 'primary' : ''), onclick: () => { c.tactics = NX.Tactics.fromTemplate(k); redraw(); } }, t.name))),
          ['line', 'width', 'defWidth', 'press', 'tempo'].map(slider),
          h('div', { class: 'grid g2' }, h('label', { class: 'col' }, h('span', { class: 'dim' }, '传球倾向'), sel(['short', '短传渗透'], ['mixed', '混合'], ['long', '长传冲吊'])(tac.passing, v => { tac.passing = v; changed(); })), h('label', { class: 'col' }, h('span', { class: 'dim' }, '盯人方式'), sel(['zonal', '区域防守'], ['man', '人盯人'])(tac.marking, v => { tac.marking = v; changed(); }))),
          h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: tac.counter ? true : null, onchange: e => { tac.counter = e.target.checked; changed(); } }), '反击策略（断球后首回合 +2 AP）'),
          h('label', { class: 'col' }, h('span', { class: 'dim' }, '比赛中防守反应策略'), sel(['balanced', '均衡：威胁明显时反应'], ['aggressive', '积极：尽可能反应'], ['conservative', '保守：只在危险区域反应'])(c.reactPolicy || 'balanced', v => { c.reactPolicy = v; changed(); })),
          h('div', { class: 'hint' }, '防线高 → 推进更快但身后空当更大；逼抢 ≥4 获得额外反应点但体能消耗更快；节奏 5 额外 +1 AP，节奏 1 −1 AP 但传球更稳。'),
          h('div', { class: 'row wrap' }, h('button', { class: 'btn sm', onclick: async () => { const n = await prompt('战术名称', '我的战术'); if (!n) return; c.tacticsSaved = (c.tacticsSaved || []).filter(t => t.name !== n).concat([{ name: n, tactics: Object.assign({}, tac), formation: c.formation }]); toast('已保存战术', 'good'); redraw(); } }, '保存当前战术'), ...(c.tacticsSaved || []).map(t => h('button', { class: 'btn sm ghost', onclick: () => { c.tactics = Object.assign({}, t.tactics); if (NX.Club.formationSlots(c, t.formation)) c.formation = t.formation; NX.Club.validateLineup(w, c); redraw(); } }, '载入：' + t.name)))),
        h('div', { class: 'panel grid g2' }, taker('captain', '队长'), taker('pk', '点球手'), taker('fk', '任意球手'), taker('ck', '角球手'))));
  }
  NX.UI.lineupEditor = lineupEditor;
})(globalThis.NX = globalThis.NX || {});

