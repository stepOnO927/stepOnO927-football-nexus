// 自动生成（scripts/build_pics.js），请勿手改。图片均为 Wikimedia Commons 自由许可图片，作者与许可证见 assets/img/credits.json。
(function (NX) {
  const IDX = {};
  const PEOPLE = new Set([]);
  function pick(cat, k) { const L = IDX[cat]; if (!L || !L.length) return null; return L[Math.abs(k | 0) % L.length]; }
  const FLAGS = new Set([]); const BOOTS = new Set([]);
  NX.Pics = { IDX, pick, flags: FLAGS, boots: BOOTS, count: 0, people: PEOPLE, hasPerson: id => PEOPLE.has(id), creditCount: 0 };
})(globalThis.NX = globalThis.NX || {});
