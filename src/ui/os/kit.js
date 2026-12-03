// NEXUS OS 组件库：图片（本地资源 + 缺失报告）、头像、星级、导航栏、底部标签栏、分段控件、底部弹层等。
// 每个 App 用这些积木自己拼出不同的品牌界面；颜色、字体层级由各 App 的 CSS 决定。
(function (NX) {
  'use strict';
  const { h } = NX.UI;
  const U = NX.U;
  // ---------- 图片资源 ----------
  // 资源都存放在仓库 assets/img/ 下，随游戏一起发布（不热链外站）。加载失败会显示占位图并记录到“资源诊断”。
  const Assets = NX.Assets = NX.Assets || { missing: new Set(), index: null };
  function asset(path) { return 'assets/img/' + path; }
  function img(path, alt, cls, opts = {}) {
    const box = h('div', { class: 'k-img ' + (cls || ''), style: opts.style || null });
    if (!path) { box.classList.add('k-ph'); box.append(placeholder(alt, opts.tone)); return box; }
    const im = h('img', { src: path.startsWith('http') || path.startsWith('data:') ? path : asset(path), alt: alt || '', loading: 'lazy', decoding: 'async', draggable: 'false' });
    im.onerror = () => { Assets.missing.add(path); im.remove(); box.classList.add('k-ph'); box.append(placeholder(alt, opts.tone, true)); };
    box.append(im); return box;
  }
  function placeholder(label, tone, broken) {
    const t = tone || (NX.hashStr(label || 'x') % 360);
    return h('div', { class: 'k-phin', style: { background: `linear-gradient(135deg,hsl(${t},45%,78%),hsl(${(t + 40) % 360},50%,62%))` } }, h('span', null, broken ? '图片缺失 · ' + (label || '') : (label || '')));
  }
  // 头像：真实人物用资源库照片（有则用），否则用程序化头像（每个人不同）
  function avatar(p, size = 40, cls = '') {
    const photo = p && (p.photo || (p.real && NX.History && NX.History.photoFor ? NX.History.photoFor(p.person, (p.era && p.age != null ? p.era - p.age : 0)) : null));
    const box = h('div', { class: 'k-av ' + cls, style: { width: size + 'px', height: size + 'px' } });
    if (photo) { const im = h('img', { src: asset(photo), alt: p.name || '', loading: 'lazy' }); im.onerror = () => { Assets.missing.add(photo); im.remove(); box.innerHTML = faceSVG(p); }; box.append(im); }
    else box.innerHTML = faceSVG(p);
    return box;
  }
  function faceSVG(p) {
    if (NX.Avatar && p && p.id && p.age != null) { try { const w = NX.UI.App.w; const c = w && p.club ? w.clubs[p.club] : null; return NX.Avatar.face(p.id + (p.realKey || ''), { age: p.age, region: p.nat, c1: c ? c.colors[0] : '#334', c2: c ? c.colors[1] : '#9ab', size: 64 }); } catch (e) { } }
    const s = NX.hashStr((p && (p.id || p.name)) || 'x'); const hue = s % 360, skin = ['#f1c7a8', '#d9a07b', '#a86b45', '#6e4127', '#f6d6bd'][s % 5], hair = ['#1b1b1b', '#4a2d16', '#8a5a2b', '#d8b26a', '#6b6b6b'][(s >> 3) % 5];
    const ini = ((p && p.name) || '?').replace(/[^A-Za-z一-龥]/g, '').slice(0, 1);
    return `<svg viewBox="0 0 64 64"><rect width="64" height="64" fill="hsl(${hue},40%,86%)"/><circle cx="32" cy="70" r="26" fill="hsl(${hue},45%,45%)"/><circle cx="32" cy="28" r="14" fill="${skin}"/><path d="M18 26c0-10 7-15 14-15s14 5 14 15c-3-5-8-7-14-7s-11 2-14 7z" fill="${hair}"/><text x="58" y="60" font-size="10" text-anchor="end" fill="rgba(0,0,0,.25)">${ini}</text></svg>`;
  }
  function stars(v, max = 5) { const f = Math.round(v * 2) / 2; let s = ''; for (let i = 1; i <= max; i++) s += i <= f ? '★' : (i - 0.5 === f ? '⯪' : '☆'); return h('span', { class: 'k-stars', title: v.toFixed(1) }, s); }
  function navbar(title, o = {}) {
    return h('div', { class: 'k-nav ' + (o.cls || '') }, o.back ? h('button', { class: 'k-back', onclick: o.back }, '‹', h('span', null, o.backLabel || '返回')) : h('span', { class: 'k-nav-sp' }),
      h('div', { class: 'k-nav-t' }, title), o.right || h('span', { class: 'k-nav-sp' }));
  }
  function tabbar(items, cur, onPick, cls = '') {
    return h('div', { class: 'k-tabbar ' + cls }, items.map(([k, ic, l, badge]) => h('button', { class: 'k-tab' + (k === cur ? ' on' : ''), onclick: () => onPick(k) }, h('i', { html: ic }), h('span', null, l), badge ? h('b', null, badge > 99 ? '99+' : badge) : null)));
  }
  function seg(items, cur, onPick, cls = '') { return h('div', { class: 'k-seg ' + cls }, items.map(([k, l]) => h('button', { class: k === cur ? 'on' : '', onclick: () => onPick(k) }, l))); }
  function chip(label, on, onclick, cls = '') { return h('button', { class: 'k-chip ' + (on ? 'on ' : '') + cls, onclick }, label); }
  function empty(text, sub) { return h('div', { class: 'k-empty' }, h('div', { class: 'k-empty-t' }, text), sub ? h('div', { class: 'k-empty-s' }, sub) : null); }
  function sheet(host, content, o = {}) {
    const bg = h('div', { class: 'k-sheet-bg', onclick: e => { if (e.target === bg) close(); } }, h('div', { class: 'k-sheet ' + (o.cls || '') }, h('div', { class: 'k-grab' }), o.title ? h('div', { class: 'k-sheet-t' }, o.title) : null, h('div', { class: 'k-sheet-b' }, content)));
    const close = () => { bg.classList.add('out'); setTimeout(() => bg.remove(), 220); if (o.onClose) o.onClose(); };
    host.append(bg); return close;
  }
  function money(x) { return U.money(x); }
  function ago(w, y, wk) { const d = (w.year - y) * 52 + (w.week - wk); return d <= 0 ? '本周' : d === 1 ? '上周' : d < 8 ? d + ' 周前' : `${y} · 第 ${wk} 周`; }
  // 游戏内日期：赛季第 N 周 → 月日（赛季从 8 月第 1 周开始）
  function gameDate(w, week, dayOffset = 0) {
    const y = w.year - 1, start = new Date(Date.UTC(y, 7, 4)); // 8 月 4 日左右开赛
    const d = new Date(start.getTime() + ((Math.max(0, week) * 7) + dayOffset) * 864e5);
    return d;
  }
  const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  function fmtDate(d, withWd) { return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日` + (withWd ? ' ' + WD[d.getUTCDay()] : ''); }
  // 可复现的伪随机（基于字符串），所有生成内容都稳定
  function rnd(seed) { let x = NX.hashStr(String(seed)) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; }; }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  // 国旗：assets/img/flags/<代码>.png（Wikimedia Commons 公有领域旗帜）；缺图时显示国家代码牌，不用 Emoji
  function flag(code, h0 = 14) {
    const box = NX.UI.h('span', { class: 'k-flag', style: { height: h0 + 'px', width: Math.round(h0 * 1.5) + 'px' }, title: code || '' });
    if (!code) return box;
    if (NX.Pics && NX.Pics.flags && NX.Pics.flags.has(code)) { const im = NX.UI.h('img', { src: asset('flags/' + code + '.png'), alt: code, loading: 'lazy' }); im.onerror = () => { Assets.missing.add('flags/' + code); im.remove(); box.textContent = code; box.classList.add('txt'); }; box.append(im); }
    else { box.textContent = String(code).slice(0, 3); box.classList.add('txt'); }
    return box;
  }
  NX.Kit = { flag, img, asset, avatar, faceSVG, placeholder, stars, navbar, tabbar, seg, chip, empty, sheet, money, ago, gameDate, fmtDate, WD, rnd, pick };
})(globalThis.NX = globalThis.NX || {});
