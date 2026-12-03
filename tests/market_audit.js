// 转会市场有效供给审计：只统计“玩家买得起 + 对方俱乐部肯卖 + 球员愿意来”的球员（不实际执行转会）
const NX = require('./load.js');
const BANDS = [[98, 99], [95, 97], [90, 94], [80, 89], [65, 79], [40, 64]];
function audit(w, label) {
  const me = w.clubs[w.userClub]; const money = me.money;
  const all = Object.values(w.players).filter(p => !p.retired && !p.youth && p.club !== me.id);
  const res = { label, club: me.name, tier: NX.Club.tierOf(w, me), rep: me.reputation, money: Math.round(money / 1e6), strength: Math.round(NX.Club.strength(w, me)), bands: {}, why: {}, pos: {}, budget: {} };
  const eff = [];
  for (const p of all) {
    const band = BANDS.find(b => p.ovr >= b[0] && p.ovr <= b[1]); const bk = band ? band.join('-') : '<40';
    const B = res.bands[bk] = res.bands[bk] || { total: 0, untouch: 0, cantAfford: 0, clubNo: 0, playerNo: 0, ok: 0 };
    B.total++;
    const fee = p.club ? NX.Market.askingPrice(w, p, me) : 0;
    const need = NX.Market.demandWage(w, p, me);
    if (p.untouchable) { B.untouch++; continue; }
    const v = NX.Talent ? NX.Talent.viable(w, p, me) : null;
    if (v) { if (!v.ok) { const r = (v.why || '').replace(/（.*）/, ''); if (r === '资金不足' || r.startsWith('工资超出')) B.cantAfford++; else B.playerNo++; res.why[r] = (res.why[r] || 0) + 1; continue; } eff.push({ p, fee: v.fee }); B.ok++; continue; }
    if (fee > money) { B.cantAfford++; continue; }
    const offer = { fee, wage: need, years: 3, playtime: 'key' };
    const pv = NX.Market.playerVerdict(w, p, me, offer);
    if (!pv.ok) { B.playerNo++; for (const r of pv.reasons) res.why[r.replace(/（.*）/, '')] = (res.why[r.replace(/（.*）/, '')] || 0) + 1; continue; }
    B.ok++; eff.push({ p, fee });
  }
  for (const { p, fee } of eff) if (p.ovr >= 75) { const f = NX.M.FAMILY[p.pos]; res.pos[f] = (res.pos[f] || 0) + 1; }
  for (const lim of [1e6, 5e6, 20e6, 60e6]) res.budget['≤' + lim / 1e6 + 'M & ovr≥78'] = eff.filter(e => e.fee <= lim && e.p.ovr >= 78).length;
  return res;
}
module.exports = { audit };
if (require.main === module) {
  const cases = [['real', 'BAR', null], ['random', null, 1], ['random', null, 3]];
  for (const [mode, realClub, startTier] of cases) {
    const w = NX.World.create({ seed: 'mkt-' + (realClub || startTier), settings: { mode, realClub, startTier } });
    const r = audit(w, mode + ' ' + (realClub || 'tier' + startTier));
    console.log(JSON.stringify(r, null, 0));
  }
}
