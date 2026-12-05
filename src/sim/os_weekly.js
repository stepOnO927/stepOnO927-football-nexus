// NEXUS OS 的每周推进：邮件回复送达、聊天消息、社交动态、采购配送与设备损耗、赞助任务、地产租金与维护。
(function (NX) {
  'use strict';
  function weekly(w) {
    if (!w.userClub || !w.clubs[w.userClub]) return;
    const safe = (f, n) => { try { f(); } catch (e) { if (typeof console !== 'undefined') console.error('OS weekly', n, e); } };
    if (NX.Mail) safe(() => NX.Mail.weekly(w), 'mail');
    if (NX.Chat && w.mode !== 'national') safe(() => NX.Chat.weekly(w), 'chat');
    if (NX.Media) safe(() => NX.Media.weeklySocial(w), 'social');
    if (NX.Supply) safe(() => NX.Supply.weekly(w), 'supply');
    if (NX.SponsorHub) safe(() => NX.SponsorHub.weekly(w), 'sponsor');
    if (NX.Estate) safe(() => NX.Estate.weekly(w), 'estate');
    if (NX.StaffWork && w.mode !== 'national') safe(() => NX.StaffWork.weekly(w), 'staffwork');
  }
  NX.Life2 = { weekly };
})(globalThis.NX = globalThis.NX || {});
