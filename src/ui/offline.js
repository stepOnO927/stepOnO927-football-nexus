// 同站点离线缓存与单文件下载入口。
(function (NX) {
  'use strict';

  const labels = {
    file: '本地单文件 · 可以离线游玩',
    checking: '正在检查离线缓存…',
    ready: '离线缓存已就绪',
    offline: '尚未准备 · 联网打开一次即可缓存',
    unavailable: '此环境可下载单文件离线游玩',
    failed: '缓存未完成 · 可以重试或下载单文件',
  };
  const isFile = () => location.protocol === 'file:';
  const supported = () => !isFile() && 'serviceWorker' in navigator && typeof caches !== 'undefined' && window.isSecureContext;
  let state = 'checking', starting;

  function setState(next) {
    state = next;
    for (const badge of document.querySelectorAll('[data-offline-status]')) badge.textContent = labels[state];
  }

  function start() {
    if (isFile()) { setState('file'); return Promise.resolve(); }
    if (!supported()) { setState('unavailable'); return Promise.resolve(); }
    if (starting) return starting;
    starting = (async () => {
      try {
        const base = new URL('./', location.href);
        const entry = new URL('index.html', base);
        const cacheName = 'football-nexus-shell:' + base.pathname + ':' + NX.BUILD;
        const cached = () => caches.match(entry.href, { cacheName });
        const status = async () => {
          const ready = navigator.serviceWorker.controller && await cached();
          setState(ready ? 'ready' : navigator.onLine === false ? 'offline' : 'checking');
          return Boolean(ready);
        };
        if (await status() || navigator.onLine === false) return;
        const registration = await navigator.serviceWorker.register(new URL('sw.js', base), { updateViaCache: 'none' });
        const worker = registration.installing || registration.waiting;
        if (worker) {
          worker.addEventListener('statechange', () => {
            if (worker.state === 'redundant') status().then(ready => { if (!ready) setState('failed'); }).catch(() => setState('failed'));
          });
        }
        if (!await status() && !worker && registration.active) {
          // The version in this tab is older than the active worker.
          setState('failed');
        }
      } catch (_) {
        setState(navigator.onLine === false ? 'offline' : 'failed');
      }
    })().finally(() => { starting = null; });
    return starting;
  }

  function init() {
    if (supported()) navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (starting) starting.then(start);
      else start();
    });
    window.addEventListener('online', start);
    window.addEventListener('offline', start);
    start();
  }

  function badge() {
    return NX.UI.h('span', { 'data-offline-status': '' }, labels[state]);
  }

  function open() {
    const { h, modal } = NX.UI;
    const entry = new URL('index.html', new URL('./', location.href));
    modal(h('div', { class: 'col', style: { maxWidth: '430px' } },
      h('div', { class: 'panel', role: 'status' }, badge()),
      h('p', { class: 'hint' }, isFile() ? '本地 HTML 已包含游戏代码和界面。要接着玩网页版的存档，请在存档管理里导入之前导出的 JSON。' :
        '看到缓存已就绪后，即可断网重新打开原网址。用同一个浏览器可以直接继续原来的存档。'),
      h('p', { class: 'hint' }, '比赛、经营、购物和基础聊天可以离线运行。在线鞋款照片会切换到游戏内示意图，直到网络恢复。'),
      isFile() ? null : h('div', { class: 'row wrap' },
        h('button', { class: 'btn', type: 'button', onclick: start }, '检查离线缓存'),
        h('a', { class: 'btn primary', href: entry.href, download: 'Football-Nexus-Offline.html' }, '下载离线版 HTML')),
      isFile() ? null : h('p', { class: 'hint' }, '如果用下载的 HTML 玩，请先在网页版「存档管理」导出，再到本地版导入。')
    ), { title: '离线游玩' });
  }

  NX.Offline = { init, badge, open };
})(globalThis.NX = globalThis.NX || {});
