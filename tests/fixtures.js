const NX = require('./load.js');
const rng = new NX.RNG('fixtures'); let n = 1;
const BASE = {ST:[0,7,-8,0,-32,2],CF:[-2,4,2,4,-30,-4],CB:[-6,-28,-10,-16,7,6],CM:[-4,-4,5,2,-4,-2],CAM:[-2,0,6,6,-26,-8],LW:[6,-2,-3,6,-34,-8],RW:[6,-2,-3,6,-34,-8],LM:[4,-6,2,3,-16,-4],RM:[4,-6,2,3,-16,-4],LB:[4,-22,-4,-4,2,-2],RB:[4,-22,-4,-4,2,-2],CDM:[-6,-14,0,-6,6,4]};
function gen(pos, ovr, skills) {
  const p = { id:'x'+(n++), name:'P'+n, short:'P'+n, pos, alt:null, sub:{}, skills:[], cap:99, leadership:50, pressure:50, injuryProne:30, fitness:100 };
  const base = pos==='GK'?[ovr,ovr,ovr,ovr,ovr,ovr]:BASE[pos].map(o=>ovr+o);
  NX.M.setMains(p, base, rng); p.skills = skills || NX.Skills.genFor(p, rng); return p;
}
function mk(lvl, formation='4-3-3', opts={}) {
  return Object.assign({ name:'T'+lvl, short:'T'+lvl, players: NX.FORMATIONS[formation].map(s=>gen(s[0], lvl)), bench:[gen('ST',lvl-5),gen('CB',lvl-5),gen('CM',lvl-5),gen('GK',lvl-5),gen('LW',lvl-5)], formation }, opts);
}
module.exports = { NX, gen, mk };
