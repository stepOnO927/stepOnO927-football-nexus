// 版本检测与更新：发现新版本时提示“保存并立即更新 / 稍后更新”；更新时带版本参数重新加载，避免浏览器继续使用旧缓存
(function (NX) {
  'use strict';
  const release = NX.VERSION + '/' + NX.SAVE_VERSION;
  const { h, modal, toast, App } = NX.UI;
  const CHECK_MS = 5 * 60 * 1000;
  let shownFor = null, laterUntil = 0, latest = null;
  async function check(manual) {
    if (typeof fetch === 'undefined' || location.protocol === 'file:') return null;
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return null;
      const v = await r.json(); latest = v;
      if (v.build && NX.BUILD && v.build !== NX.BUILD) {
        if (manual || (shownFor !== v.build && Date.now() > laterUntil)) prompt(v);
        badge(true);
      } else if (manual) toast('已是最新版本 ' + NX.VERSION, 'good');
      return v;
    } catch (e) { if (manual) toast('无法检查更新：' + e.message, 'bad'); return null; }
  }
  function badge(on) { document.body.classList.toggle('has-update', !!on); }
  function reloadTo(build) { const u = new URL(location.href); u.searchParams.set('v', build); location.replace(u.toString()); }
  function prompt(v) {
    shownFor = v.build;
    const inCareer = !!App.w;
    const close = modal(h('div', { class: 'col', style: { width: '480px' } },
      h('div', null, `当前版本 ${NX.VERSION} → 新版本 `, h('b', { class: 'cyan' }, v.version)),
      v.title ? h('div', null, h('b', null, v.title)) : null,
      h('ul', { style: { margin: '4px 0 0 18px', maxHeight: '220px', overflow: 'auto' } }, (v.notes || []).slice(0, 8).map(x => h('li', { class: 'hint' }, x))),
      h('div', { class: 'hint' }, '更新会自动备份并迁移你的存档，资金、阵容、合同和赛季进度都会保留。' + (inCareer ? '建议先保存当前进度。' : '')),
      h('div', { class: 'row', style: { justifyContent: 'flex-end', gap: '8px' } },
        h('button', { class: 'btn ghost', onclick: () => { laterUntil = Date.now() + 30 * 60 * 1000; close(); toast('稍后提醒你更新；也可以在主菜单“更新公告”中立即更新'); } }, '稍后更新'),
        h('button', { class: 'btn primary', onclick: async () => {
          try { if (inCareer && NX.UI.saveNow) await NX.UI.saveNow(true); } catch (e) { if (!confirm('保存失败：' + e.message + '\n仍要更新吗？（不会删除任何已有存档）')) return; }
          reloadTo(v.build);
        } }, inCareer ? '保存并立即更新' : '立即更新'))), { title: '🆕 发现新版本' });
  }
  function changelogModal() {
    const seen = (() => { try { return localStorage.getItem('nx_seen_release'); } catch (e) { return null; } })();
    modal(h('div', { class: 'col', style: { width: '560px', maxHeight: '72vh', overflow: 'auto' } },
      h('div', { class: 'row between' }, h('span', { class: 'hint' }, `当前版本 ${NX.VERSION} · 构建 ${NX.BUILD || '本地'} · 存档格式 v${NX.SAVE_VERSION}`), h('button', { class: 'btn sm', onclick: () => check(true) }, '检查更新')),
      latest && latest.build !== NX.BUILD ? h('div', { class: 'warn' }, `有新版本 ${latest.version} 可用`, ' ', h('button', { class: 'btn sm primary', onclick: () => prompt(latest) }, '查看')) : null,
      (NX.CHANGELOG || []).map(e => h('div', { class: 'panel' }, h('div', { class: 'row between' }, h('b', null, `${e.v} · ${e.title}`), h('span', { class: 'dim' }, e.date + (e.v === NX.VERSION ? ' · 当前' : ''))), h('div', { class: 'hint' }, `存档格式 v${e.save}`), h('ul', { style: { margin: '4px 0 0 18px' } }, e.items.map(x => h('li', { class: 'hint' }, x)))))), { title: '更新公告与版本历史' });
    try { localStorage.setItem('nx_seen_release', release); } catch (e) { /* 忽略 */ }
    void seen;
  }
  function start() {
    // 首次运行新版本：自动展示更新公告
    try {
      const seen = localStorage.getItem('nx_seen_release') || localStorage.getItem('nx_seen_version');
      if (seen && seen !== release) setTimeout(changelogModal, 600);
      else if (!seen) localStorage.setItem('nx_seen_release', release);
    } catch (e) { /* 忽略 */ }
    setTimeout(() => check(false), 3000);
    setInterval(() => check(false), CHECK_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(false); });
  }
  NX.Update = { check, start, prompt, changelogModal, reloadTo };
})(globalThis.NX = globalThis.NX || {});
