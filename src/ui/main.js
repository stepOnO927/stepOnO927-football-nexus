// 启动入口
(function (NX) {
  'use strict';
  const reportedErrors=new Map();
  window.addEventListener('error', e => {const message=String(e.message||'未知错误'),now=Date.now();if(now-(reportedErrors.get(message)||0)<8000)return;reportedErrors.set(message,now);if(reportedErrors.size>30)reportedErrors.delete(reportedErrors.keys().next().value);try { NX.UI.toast('运行错误：' + message, 'bad'); } catch (_) { /* ignore only toast failures */ } });
  window.addEventListener('DOMContentLoaded', () => {
    NX.UI.applySettings();
    NX.UI.bgfx();
    NX.AccountUI.init();
    NX.Offline.init();
    if (NX.Update) NX.Update.start();
  });
})(globalThis.NX = globalThis.NX || {});
