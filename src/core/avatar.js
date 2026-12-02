// 程序化人物头像与原创队徽（基于随机种子，同一人物永远稳定）。
// 预留 AI 头像接口：NX.Avatar.provider 若被设置为外部图像服务，将优先返回其图片 URL（第一阶段未接入任何外部服务）。
(function (NX) {
  'use strict';
  const SKIN = ['#f6d3b8', '#eac09c', '#d9a57c', '#bf8a60', '#9a6744', '#74482c', '#55331f'];
  const HAIR = ['#141110', '#2b1d14', '#4a2f1b', '#6e4424', '#a8743f', '#d8b26a', '#b5482a', '#e9e2d0'];
  const REGION_SKIN = { NGA: [4, 6], GHA: [4, 6], BRA: [1, 5], JPN: [0, 2], CHN: [0, 2], KOR: [0, 2], MEX: [1, 4], ESP: [0, 3], ITA: [0, 3], POR: [0, 3], TUR: [1, 3], ARG: [0, 3], USA: [0, 6] };
  const cache = new Map();
  function face(seed, opts = {}) {
    const key = seed + '|' + (opts.age || 0) + '|' + (opts.c1 || '') + (opts.size || 96);
    if (cache.has(key)) return cache.get(key);
    const r = new NX.RNG('face:' + seed);
    const range = REGION_SKIN[opts.region] || [0, 5];
    const skin = SKIN[r.int(range[0], range[1])];
    const dark = SKIN.indexOf(skin) >= 4;
    let hairC = dark ? HAIR[r.int(0, 1)] : HAIR[r.weighted([0, 1, 2, 3, 4, 5, 6], i => [5, 5, 4, 3, 2, 1.5, 0.7][i])];
    const age = opts.age || 25;
    const grey = age >= 34 ? Math.min(1, (age - 33) / 8) : 0;
    if (grey > 0.5 && r.chance(grey)) hairC = HAIR[7];
    const hairStyle = r.weighted(['short', 'buzz', 'afro', 'long', 'mohawk', 'curly', 'bald', 'swept', 'bun'], s => ({ short: 6, buzz: 4, afro: dark ? 4 : 0.3, long: 1.6, mohawk: 1, curly: 2.5, bald: age > 30 ? 2 : 0.6, swept: 4, bun: 0.8 }[s]));
    const jaw = r.float(0.82, 1.0), fw = r.float(27, 31), fh = r.float(33, 37);
    const eyeY = r.float(46, 49), eyeGap = r.float(9, 11.5), eyeS = r.float(1.8, 2.6);
    const brow = r.float(-0.25, 0.25), browW = r.float(1.6, 3);
    const beard = r.weighted(['none', 'stubble', 'full', 'goatee', 'mous'], s => ({ none: 6, stubble: 3, full: age > 24 ? 2 : 0.3, goatee: 1.2, mous: 0.8 }[s]));
    const mouth = r.weighted(['smile', 'flat', 'grin', 'smirk'], s => ({ smile: 4, flat: 3, grin: 1.5, smirk: 1.5 }[s]));
    const nose = r.float(4, 7);
    const c1 = opts.c1 || '#0a2a4a', c2 = opts.c2 || '#33d1ff';
    const bgA = opts.bg || '#071425';
    const id = 'f' + NX.hashStr(key).toString(36);
    const cx = 50, cy = 48;
    const shade = 'rgba(0,0,0,0.12)';
    let hair = '';
    switch (hairStyle) {
      case 'short': hair = `<path d="M${cx - fw} ${cy - 2} Q${cx - fw - 2} ${cy - fh - 4} ${cx} ${cy - fh - 6} Q${cx + fw + 2} ${cy - fh - 4} ${cx + fw} ${cy - 2} Q${cx + fw - 4} ${cy - fh + 6} ${cx} ${cy - fh + 2} Q${cx - fw + 4} ${cy - fh + 6} ${cx - fw} ${cy - 2}Z" fill="${hairC}"/>`; break;
      case 'buzz': hair = `<path d="M${cx - fw + 1} ${cy - 6} Q${cx} ${cy - fh - 6} ${cx + fw - 1} ${cy - 6} Q${cx} ${cy - fh} ${cx - fw + 1} ${cy - 6}Z" fill="${hairC}" opacity=".75"/>`; break;
      case 'afro': hair = `<ellipse cx="${cx}" cy="${cy - fh + 4}" rx="${fw + 9}" ry="${fh * 0.75}" fill="${hairC}"/>`; break;
      case 'long': hair = `<path d="M${cx - fw - 3} ${cy + 22} Q${cx - fw - 8} ${cy - fh - 6} ${cx} ${cy - fh - 6} Q${cx + fw + 8} ${cy - fh - 6} ${cx + fw + 3} ${cy + 22} L${cx + fw - 3} ${cy + 20} Q${cx + fw} ${cy - fh + 6} ${cx} ${cy - fh + 3} Q${cx - fw} ${cy - fh + 6} ${cx - fw + 3} ${cy + 20}Z" fill="${hairC}"/>`; break;
      case 'mohawk': hair = `<path d="M${cx - 6} ${cy - fh + 4} Q${cx} ${cy - fh - 16} ${cx + 6} ${cy - fh + 4}Z" fill="${hairC}"/>`; break;
      case 'curly': hair = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 + i / 8); return `<circle cx="${cx + Math.cos(a) * (fw - 1)}" cy="${cy - 8 + Math.sin(a) * (fh - 2)}" r="${r.float(6, 8)}" fill="${hairC}"/>`; }).join(''); break;
      case 'swept': hair = `<path d="M${cx - fw} ${cy - 4} Q${cx - fw} ${cy - fh - 8} ${cx + 6} ${cy - fh - 7} Q${cx + fw + 4} ${cy - fh - 2} ${cx + fw} ${cy - 2} Q${cx + 8} ${cy - fh + 4} ${cx - fw + 6} ${cy - fh + 9}Z" fill="${hairC}"/>`; break;
      case 'bun': hair = `<circle cx="${cx}" cy="${cy - fh - 6}" r="7" fill="${hairC}"/><path d="M${cx - fw} ${cy - 3} Q${cx} ${cy - fh - 8} ${cx + fw} ${cy - 3} Q${cx} ${cy - fh + 2} ${cx - fw} ${cy - 3}Z" fill="${hairC}"/>`; break;
      default: hair = '';
    }
    const ey = cy + eyeY - 48;
    let beardSvg = '';
    if (beard === 'stubble') beardSvg = `<path d="M${cx - fw * jaw + 2} ${cy + 8} Q${cx} ${cy + fh * jaw + 4} ${cx + fw * jaw - 2} ${cy + 8} Q${cx} ${cy + fh * jaw - 4} ${cx - fw * jaw + 2} ${cy + 8}Z" fill="${hairC}" opacity=".28"/>`;
    if (beard === 'full') beardSvg = `<path d="M${cx - fw * jaw} ${cy + 4} Q${cx} ${cy + fh * jaw + 8} ${cx + fw * jaw} ${cy + 4} Q${cx + 8} ${cy + 16} ${cx} ${cy + 15} Q${cx - 8} ${cy + 16} ${cx - fw * jaw} ${cy + 4}Z" fill="${hairC}" opacity=".9"/>`;
    if (beard === 'goatee') beardSvg = `<path d="M${cx - 5} ${cy + 20} Q${cx} ${cy + 30} ${cx + 5} ${cy + 20}Z" fill="${hairC}"/>`;
    if (beard === 'mous') beardSvg = `<path d="M${cx - 7} ${cy + 15} Q${cx} ${cy + 12} ${cx + 7} ${cy + 15} Q${cx} ${cy + 14} ${cx - 7} ${cy + 15}Z" fill="${hairC}" stroke="${hairC}" stroke-width="1.6"/>`;
    const mY = cy + 19;
    const mouthSvg = { smile: `<path d="M${cx - 6} ${mY} Q${cx} ${mY + 5} ${cx + 6} ${mY}" stroke="#5a2a22" stroke-width="1.6" fill="none" stroke-linecap="round"/>`, flat: `<path d="M${cx - 5} ${mY + 1} L${cx + 5} ${mY + 1}" stroke="#5a2a22" stroke-width="1.6" stroke-linecap="round"/>`, grin: `<path d="M${cx - 7} ${mY - 1} Q${cx} ${mY + 7} ${cx + 7} ${mY - 1}Z" fill="#fff" stroke="#5a2a22" stroke-width="1.2"/>`, smirk: `<path d="M${cx - 5} ${mY + 1} Q${cx + 2} ${mY + 3} ${cx + 6} ${mY - 2}" stroke="#5a2a22" stroke-width="1.6" fill="none" stroke-linecap="round"/>` }[mouth];
    const wr = age >= 32 ? `<path d="M${cx - eyeGap - 7} ${ey + 3} l-3 1.5 M${cx + eyeGap + 7} ${ey + 3} l3 1.5" stroke="${shade}" stroke-width="1"/>` : '';
    const size = opts.size || 96;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><defs><radialGradient id="${id}b" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="${c2}" stop-opacity=".35"/><stop offset="1" stop-color="${bgA}"/></radialGradient><clipPath id="${id}c"><rect width="100" height="100" rx="10"/></clipPath></defs><g clip-path="url(#${id}c)"><rect width="100" height="100" fill="url(#${id}b)"/><path d="M0 100 Q50 ${70 + jaw * 4} 100 100Z" fill="${c1}"/><path d="M14 100 Q50 80 86 100" fill="${c1}" stroke="${c2}" stroke-width="2.5"/><path d="M42 82 L50 92 L58 82" fill="none" stroke="${c2}" stroke-width="2"/><rect x="${cx - 6}" y="${cy + 22}" width="12" height="12" fill="${skin}"/><rect x="${cx - 6}" y="${cy + 26}" width="12" height="4" fill="${shade}"/>${hairStyle === 'long' ? hair : ''}<ellipse cx="${cx - fw}" cy="${cy + 2}" rx="3.5" ry="5.5" fill="${skin}"/><ellipse cx="${cx + fw}" cy="${cy + 2}" rx="3.5" ry="5.5" fill="${skin}"/><path d="M${cx - fw} ${cy - 6} Q${cx - fw} ${cy - fh} ${cx} ${cy - fh} Q${cx + fw} ${cy - fh} ${cx + fw} ${cy - 6} L${cx + fw * jaw} ${cy + 14} Q${cx} ${cy + fh * jaw + 2} ${cx - fw * jaw} ${cy + 14}Z" fill="${skin}"/>${beardSvg}<g fill="#fff"><ellipse cx="${cx - eyeGap}" cy="${ey}" rx="${eyeS + 1.6}" ry="${eyeS * 0.75}"/><ellipse cx="${cx + eyeGap}" cy="${ey}" rx="${eyeS + 1.6}" ry="${eyeS * 0.75}"/></g><g fill="#1b120c"><circle cx="${cx - eyeGap}" cy="${ey}" r="${eyeS * 0.7}"/><circle cx="${cx + eyeGap}" cy="${ey}" r="${eyeS * 0.7}"/></g><g stroke="${hairC === HAIR[7] ? '#aaa' : hairC}" stroke-width="${browW}" stroke-linecap="round"><line x1="${cx - eyeGap - 4}" y1="${ey - 5 + brow * 6}" x2="${cx - eyeGap + 4}" y2="${ey - 5 - brow * 6}"/><line x1="${cx + eyeGap - 4}" y1="${ey - 5 - brow * 6}" x2="${cx + eyeGap + 4}" y2="${ey - 5 + brow * 6}"/></g><path d="M${cx} ${ey + 2} L${cx - 2.5} ${ey + 2 + nose + 4} Q${cx} ${ey + nose + 7.5} ${cx + 2.5} ${ey + 2 + nose + 4}" fill="none" stroke="${shade}" stroke-width="1.5"/>${mouthSvg}${wr}${hairStyle !== 'long' ? hair : ''}</g></svg>`;
    if (cache.size > 3000) cache.clear();
    cache.set(key, svg);
    return svg;
  }
  // 原创队徽
  function badge(seed, c1, c2, initials, size = 48) {
    const r = new NX.RNG('badge:' + seed);
    const shape = r.int(0, 3), pattern = r.int(0, 4), icon = r.int(0, 5);
    const id = 'b' + NX.hashStr(seed).toString(36);
    const shapes = ['M50 4 L92 18 L88 62 Q50 98 50 98 Q12 80 8 62 L4 18Z', 'M50 4 A46 46 0 1 0 50.1 4Z', 'M50 4 L96 50 L50 96 L4 50Z', 'M14 6 H86 Q94 6 94 14 V56 Q94 86 50 96 Q6 86 6 56 V14 Q6 6 14 6Z'];
    const pats = [
      '', `<rect x="0" y="0" width="50" height="100" fill="${c2}" opacity=".85"/>`,
      Array.from({ length: 5 }, (_, i) => `<rect x="${i * 20 + 5}" y="0" width="10" height="100" fill="${c2}" opacity=".8"/>`).join(''),
      `<path d="M0 30 L100 60 L100 80 L0 50Z" fill="${c2}" opacity=".85"/>`, `<rect x="0" y="40" width="100" height="20" fill="${c2}" opacity=".85"/>`,
    ];
    const icons = [
      '<path d="M50 30 L56 44 L71 45 L59 54 L63 69 L50 61 L37 69 L41 54 L29 45 L44 44Z" fill="#fff"/>',
      '<circle cx="50" cy="50" r="13" fill="none" stroke="#fff" stroke-width="4"/><circle cx="50" cy="50" r="4" fill="#fff"/>',
      '<path d="M50 28 L64 50 L50 72 L36 50Z" fill="#fff"/>', '<path d="M34 64 L50 30 L66 64Z" fill="none" stroke="#fff" stroke-width="4"/>',
      '<path d="M38 36 h24 v8 h-8 v24 h-8 v-24 h-8z" fill="#fff"/>', '<path d="M30 50 Q50 20 70 50 Q50 80 30 50Z" fill="none" stroke="#fff" stroke-width="4"/>',
    ];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><defs><clipPath id="${id}"><path d="${shapes[shape]}"/></clipPath></defs><g clip-path="url(#${id})"><rect width="100" height="100" fill="${c1}"/>${pats[pattern]}<rect width="100" height="100" fill="rgba(0,0,0,.18)"/>${icons[icon]}<text x="50" y="88" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="13" fill="#fff">${NX.U.esc(initials)}</text></g><path d="${shapes[shape]}" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="3"/></svg>`;
  }
  NX.Avatar = { face, badge, provider: null, isAI: false };
})(globalThis.NX = globalThis.NX || {});
