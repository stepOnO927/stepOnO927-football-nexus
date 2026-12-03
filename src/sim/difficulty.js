// FUN FIRST：全局难度（休闲 / 标准 / 挑战 / 硬核模拟 / 自定义 / 无限资源沙盒），每项参数可在生涯中随时独立调整
// 只改变经营压力、成长门槛与操作负担；比赛 AI 的智商不因低难度变笨（AI 难度单独设置，且只影响决策质量）
(function (NX) {
  'use strict';
  const KEYS = {
    matchAI: '比赛 AI 难度', transfer: '转会难度（要价倍率）', growth: '球员成长速度', train: '训练收益倍率', sponsor: '赞助任务难度',
    costs: '俱乐部经营成本', startFunds: '初始资金倍率', income: '奖金与收入倍率', injury: '伤病概率', unrest: '球员不满频率',
    staffAuto: '员工自主能力', mailSpeed: '邮件回复速度', relation: '人际关系难度', events: '随机事件频率', ffp: '财政监管严格程度',
  };
  const PRESETS = {
    casual: { name: '休闲模式', matchAI: 'casual', transfer: 0.8, growth: 1.35, train: 1.25, sponsor: 0.7, costs: 0.75, startFunds: 1.8, income: 1.35, injury: 0.5, unrest: 0.4, staffAuto: 1.3, mailSpeed: 2, relation: 0.6, events: 0.7, ffp: 0.5 },
    standard: { name: '标准模式', matchAI: 'normal', transfer: 0.9, growth: 1.15, train: 1.1, sponsor: 0.85, costs: 0.88, startFunds: 1.35, income: 1.15, injury: 0.8, unrest: 0.7, staffAuto: 1.1, mailSpeed: 1.4, relation: 0.85, events: 0.9, ffp: 0.8 },
    challenge: { name: '挑战模式', matchAI: 'hard', transfer: 1, growth: 1, train: 1, sponsor: 1, costs: 1, startFunds: 1, income: 1, injury: 1, unrest: 1, staffAuto: 1, mailSpeed: 1, relation: 1, events: 1, ffp: 1 },
    hardcore: { name: '硬核模拟模式', matchAI: 'expert', transfer: 1.15, growth: 0.9, train: 0.9, sponsor: 1.2, costs: 1.12, startFunds: 0.85, income: 0.9, injury: 1.15, unrest: 1.2, staffAuto: 0.9, mailSpeed: 0.8, relation: 1.2, events: 1.15, ffp: 1.3 },
    sandbox: { name: '无限资源沙盒', matchAI: 'normal', transfer: 0.5, growth: 1.5, train: 1.5, sponsor: 0.5, costs: 0, startFunds: 1, income: 2, injury: 0.3, unrest: 0.2, staffAuto: 1.5, mailSpeed: 3, relation: 0.5, events: 0.6, ffp: 0, infinite: true },
  };
  function get(w) {
    const s = (w && w.settings) || {};
    const preset = s.diffPreset || 'standard';
    const d = Object.assign({ preset }, PRESETS.standard, PRESETS[preset] || {}, s.diff || {});
    if (s.difficulty) d.matchAI = s.difficulty; // 旧存档：保留原来选择的比赛 AI 难度
    return d;
  }
  function setPreset(w, id) { w.settings.diffPreset = id; w.settings.diff = {}; w.settings.difficulty = PRESETS[id].matchAI; apply(w); }
  function setKey(w, k, v) { w.settings.diff = Object.assign({}, w.settings.diff, { [k]: v }); if (k === 'matchAI') w.settings.difficulty = v; w.settings.diffPreset = w.settings.diffPreset === 'sandbox' ? 'sandbox' : (w.settings.diffPreset || 'standard'); apply(w); }
  function apply(w) { const d = get(w); if (d.infinite && w.userClub) { const c = w.clubs[w.userClub]; if (c && c.money < 5e11) c.money = 9e11; } }
  NX.Diff = { KEYS, PRESETS, get, setPreset, setKey, apply };
})(globalThis.NX = globalThis.NX || {});
