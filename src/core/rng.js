// FOOTBALL NEXUS — 可复现随机数与通用工具
(function (NX) {
  'use strict';
  function hashStr(s) {
    let h = 1779033703 ^ s.length;
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  }
  // mulberry32: 状态可序列化，便于存档后继续保持确定性
  class RNG {
    constructor(seed) { this.s = (typeof seed === 'string' ? hashStr(seed) : seed >>> 0) || 1; }
    next() {
      let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
    float(a, b) { return a + this.next() * (b - a); }
    chance(p) { return this.next() < p; }
    pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
    weighted(items, wf) {
      let tot = 0; const w = items.map(i => { const v = Math.max(0, wf(i)); tot += v; return v; });
      let r = this.next() * tot;
      for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; }
      return items[items.length - 1];
    }
    normal(mean = 0, sd = 1) {
      const u = 1 - this.next(), v = this.next();
      return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
      return arr;
    }
    fork(label) { return new RNG(hashStr(label + ':' + this.s)); }
  }
  const U = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    sigmoid: x => 1 / (1 + Math.exp(-x)),
    round: (v, d = 0) => { const m = Math.pow(10, d); return Math.round(v * m) / m; },
    sum: arr => arr.reduce((a, b) => a + b, 0),
    avg: arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0),
    money(v) {
      const s = v < 0 ? '-' : ''; v = Math.abs(v);
      if (v >= 1e9) return s + '€' + (v / 1e9).toFixed(2) + 'B';
      if (v >= 1e6) return s + '€' + (v / 1e6).toFixed(1) + 'M';
      if (v >= 1e3) return s + '€' + Math.round(v / 1e3) + 'K';
      return s + '€' + Math.round(v);
    },
    // 点到线段距离（传球路线判定）
    segDist(p, a, b) {
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
      if (!l2) return { d: Math.sqrt((p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y)), t: 0 };
      let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2; t = Math.max(0, Math.min(1, t));
      return { d: Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)), t };
    },
    uid: (() => { let n = 0; return (p = 'id') => p + '_' + (++n).toString(36) + Math.random().toString(36).slice(2, 6); })(),
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  };
  NX.RNG = RNG; NX.hashStr = hashStr; NX.U = U;
  NX.VERSION = '0.5.11';          // 游戏版本（更新公告见 src/data/changelog.js）
  NX.SAVE_VERSION = 3;           // 存档格式版本：每次改变存档结构或需要把新内容融入旧世界时 +1，并在 save.js 增加迁移脚本
})(globalThis.NX = globalThis.NX || {});
