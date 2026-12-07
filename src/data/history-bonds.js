// 历史羁绊（第二批）：成员按“人物”计，同时在场达到人数即可在比赛引擎中激活（见 engine/match.js applyBonds）。
// 成员关系依据：这些球员确实在同一时期同队效力（羁绊效果是游戏设计）。
(function (NX) {
  'use strict';
  const B = [
    { id: 'r3', name: '巴西3R', members: ['Ronaldo', 'Rivaldo', 'Ronaldinho'], effect: 'combo_attack', era: '2002 巴西' },
    { id: 'milanwall', name: '米兰钢铁防线', members: ['Paolo Maldini', 'Alessandro Nesta', 'Jaap Stam', 'Cafu'], effect: 'combo_iron', era: '2004–06 AC米兰' },
    { id: 'tree', name: '米兰圣诞树', members: ['Andriy Shevchenko', 'Kaká', 'Clarence Seedorf', 'Andrea Pirlo'], effect: 'combo_pass', era: '2003–05 AC米兰' },
    { id: 'treble99', name: '曼联三冠王阵容', members: ['David Beckham', 'Paul Scholes', 'Roy Keane', 'Ryan Giggs', 'Dwight Yorke', 'Andy Cole'], effect: 'combo_wing', era: '1998–99 曼联' },
    { id: 'pepcity', name: '瓜迪奥拉曼城体系', members: ['Kevin De Bruyne', 'Rodri', 'Bernardo Silva', 'Kyle Walker', 'Rúben Dias'], effect: 'combo_pass', era: '2020–23 曼城' },
    { id: 'heavymetal', name: '利物浦重金属足球', members: ['Mohamed Salah', 'Sadio Mané', 'Roberto Firmino'], effect: 'combo_attack', era: '2017–22 利物浦' },
    { id: 'atmwall', name: '马德里竞技铁血防守', members: ['Diego Godín', 'Koke', 'Jan Oblak', 'Filipe Luís', 'Juanfran'], effect: 'combo_iron', era: '2014–19 马德里竞技' },
    { id: 'bvbyouth', name: '多特蒙德青春风暴', members: ['Mario Götze', 'Marco Reus', 'Robert Lewandowski', 'Mats Hummels'], effect: 'combo_attack', era: '2012–13 多特蒙德' },
    { id: 'foxes', name: '莱斯特城奇迹', members: ['Jamie Vardy', 'Riyad Mahrez', "N'Golo Kanté"], effect: 'combo_attack', era: '2015–16 莱斯特城' },
    { id: 'b04', name: '勒沃库森不败体系', members: ['Florian Wirtz', 'Granit Xhaka', 'Álex Grimaldo', 'Jeremie Frimpong'], effect: 'combo_balance', era: '2023–24 勒沃库森' },
    { id: 'galacticos', name: '皇马银河战舰', members: ['Zinedine Zidane', 'Luís Figo', 'Ronaldo', 'Raúl'], effect: 'combo_attack', era: '2002–03 皇家马德里' },
    { id: 'istanbul', name: '伊斯坦布尔之夜', members: ['Steven Gerrard', 'Xabi Alonso', 'Jamie Carragher'], effect: 'combo_balance', era: '2004–05 利物浦' },
  ];
  for (const b of B) if (!NX.REAL.BONDS.find(x => x.id === b.id)) NX.REAL.BONDS.push(b);
})(globalThis.NX = globalThis.NX || {});
