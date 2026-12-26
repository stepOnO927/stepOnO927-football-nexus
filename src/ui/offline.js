// 同站点离线缓存。
(function (NX) {
  'use strict';

  const labels = {
    file: NX.localFile ? '单文件版 · 仅本机存档' : '请使用游戏网址',
    checking: '正在检查离线缓存…',
    ready: '离线缓存已就绪',
    offline: '尚未准备 · 联网打开一次即可缓存',
    unavailable: '当前浏览器无法缓存游戏页面',
    failed: '缓存未完成 · 可以重试',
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
    modal(h('div', { class: 'col', style: { maxWidth: '430px' } },
      h('div', { class: 'panel', role: 'status' }, badge()),
      h('p', { class: 'hint' }, NX.localFile ? '进度只保存在当前浏览器中。此版本无法读取或同步官网存档。请保留本文件，避免使用隐私浏览。' : NX.Account.configured ? '先联网登录并读取一次生涯存档。当前账号可在同一浏览器断网继续玩，进度将在恢复联网后同步。首次登录和从其他设备读取需要联网。' : '看到缓存已就绪后，可在同一浏览器断网打开原网址继续游戏。进度保留在当前浏览器。'),
      NX.localFile ? null : h('button', { class: 'btn', type: 'button', onclick: start }, '检查离线缓存')
    ), { title: '离线游玩' });
  }

  NX.Offline = { init, badge, open };
})(globalThis.NX = globalThis.NX || {});
