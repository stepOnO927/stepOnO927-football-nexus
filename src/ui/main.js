// 启动入口
(function (NX) {
  'use strict';
  window.addEventListener('error', e => { try { NX.UI.toast('运行错误：' + e.message, 'bad'); } catch (_) { /* 忽略 */ } });
  window.addEventListener('DOMContentLoaded', () => {
    NX.UI.applySettings();
    NX.UI.bgfx();
    NX.UI.go('menu');
    NX.Offline.init();
    if (NX.Update) NX.Update.start();
  });
})(globalThis.NX = globalThis.NX || {});
