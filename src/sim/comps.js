// 赛事：国内杯赛（每个国家独立）、欧冠联赛（小组赛 + 淘汰赛）、快速模拟
// 依赖 season.js 中的 roundRobin / table 等基础函数（通过 NX.Season 访问，运行时才调用）。
(function (NX) {
  'use strict';
  const { clamp } = NX.U;
  const CUP_WEEKS = [3, 7, 11, 15, 19, 23];
  const roundName = n => n <= 2 ? '决赛' : n <= 4 ? '半决赛' : n <= 8 ? '1/4 决赛' : n <= 16 ? '1/8 决赛' : n <= 32 ? '1/16 决赛' : '第一轮';
  const rep = (w, id) => (w.clubs[id] ? w.clubs[id].reputation : 0);

  // ---------- 杯赛（通用） ----------
  // 旧存档（结构 v1）只有一个 NEXUS 杯，保存在 w.season.cup；新世界每个国家一个杯赛，保存在 w.season.cups[国家]
  function allCups(w) {
    const s = w.season; if (!s) return [];
    if (s.cups) return Object.values(s.cups);
    if (s.cup) { const c = s.cup; if (!c.id) { c.id = 'NX'; c.legacy = true; } return [c]; }
    return [];
  }
  function cupById(w, id) { return allCups(w).find(c => c.id === id) || null; }
  function userCup(w) { return allCups(w).find(c => c.clubs ? c.clubs.includes(w.userClub) : true) || null; }
  function cupWeeks(c) { return c.weeks || CUP_WEEKS; }
  function cupKey(c, ri, i) { return c.legacy ? `C:${ri}:${i}` : `C:${c.id}:${ri}:${i}`; }
  // 新世界：按国家建立杯赛，所有级别的俱乐部都参加；低级别球队先踢第一轮，顶级强队轮空
  function makeCup(w, rng, id, name, ids, country) {
    const N = ids.length; let P = 1; while (P * 2 <= N) P *= 2;
    const order = ids.slice().sort((a, b) => tierOf(w, a) - tierOf(w, b) || rep(w, b) - rep(w, a));
    const byes = N > P ? order.slice(0, 2 * P - N) : [];
    const play = rng.shuffle(ids.filter(x => !byes.includes(x)));
    const r1 = []; for (let i = 0; i + 1 < play.length; i += 2) r1.push([play[i], play[i + 1]]);
    const nRounds = Math.round(Math.log2(P)) + (N > P ? 1 : 0);
    const weeks = CUP_WEEKS.slice(Math.max(0, CUP_WEEKS.length - nRounds));
    const names = []; let teams = N > P ? 2 * (N - P) : N; for (let i = 0; i < nRounds; i++) { names.push(i === 0 && N > P ? '第一轮' : roundName(teams)); teams = i === 0 && N > P ? P : teams / 2; }
    return { id, name, country, clubs: ids.slice(), weeks, names, rounds: [r1], byes, results: [], winner: null };
  }
  function tierOf(w, id) { const c = w.clubs[id]; const L = c && w.leagues.find(l => l.id === c.league); return L ? L.tier : 9; }
  function cupRoundName(c, ri) { return c.names ? c.names[ri] : NX.Season.CUP_NAMES[ri]; }
  function initCups(w, rng) {
    if (w.structure !== 2) return false;
    const D = NX.LeagueDef; w.season.cups = {};
    for (const C of D.COUNTRIES) {
      if (!C.cup) continue;
      const ids = w.leagues.filter(L => L.country === C.code).flatMap(L => L.clubs);
      if (ids.length >= 4) w.season.cups[C.code] = makeCup(w, rng, C.code, C.cup, ids, C.code);
    }
    return true;
  }
  function cupFixtures(w, week) {
    const out = [];
    for (const c of allCups(w)) {
      const ri = cupWeeks(c).indexOf(week); if (ri < 0 || !c.rounds[ri]) continue;
      c.rounds[ri].forEach(([h, a], i) => out.push({ key: cupKey(c, ri, i), comp: 'cup', cup: c.id, round: ri, home: h, away: a, final: ri === cupWeeks(c).length - 1 }));
    }
    return out;
  }
  function advanceCups(w, rng) {
    for (const c of allCups(w)) {
      if (c.legacy) continue; // 旧 NEXUS 杯沿用 season.js 原有逻辑
      const W = cupWeeks(c), ri = W.indexOf(w.week); if (ri < 0 || !c.rounds[ri] || c.winner) continue;
      const res = c.results.filter(r => r.round === ri).map(r => r.winner);
      if (ri === W.length - 1) { c.winner = res[0] || null; const cl = w.clubs[c.winner]; if (cl) { cl.cups = (cl.cups || 0) + 1; NX.News.add(w, 'title', `${cl.name} 夺得 ${c.name} 冠军！`, `${w.year} 赛季 ${c.name} 决赛落幕。`, { club: cl.id }); } continue; }
      if (c.rounds[ri + 1]) continue;
      let teams = res.slice(); if (ri === 0) teams = teams.concat(c.byes);
      rng.shuffle(teams);
      const next = []; for (let i = 0; i + 1 < teams.length; i += 2) next.push([teams[i], teams[i + 1]]);
      c.rounds[ri + 1] = next;
    }
  }

  // ---------- 欧冠联赛 ----------
  function lastTable(w, lid) {
    const last = (w.history.seasons || [])[w.history.seasons.length - 1];
    if (last && last.tables && last.tables[lid]) return last.tables[lid].map(r => r.id).filter(id => w.clubs[id]);
    return null;
  }
  function qualify(w) {
    const out = [];
    const strengthOf = id => { try { return NX.Club.strength(w, w.clubs[id]) * 2 + rep(w, id) * 0.3; } catch (e) { return rep(w, id); } };
    const pick = (lid, n) => { const L = w.leagues.find(l => l.id === lid); if (!L) return; let ids = lastTable(w, lid) || L.clubs.slice().sort((a, b) => strengthOf(b) - strengthOf(a)); ids = ids.filter(id => !out.includes(id)); out.push(...ids.slice(0, n)); };
    if (w.structure === 2) { for (const C of NX.LeagueDef.COUNTRIES.concat([NX.LeagueDef.INTL])) pick(C.code + '1', C.cl); }
    else { pick('L0', 12); pick('L1', 4); }
    // 补足 16 队
    if (out.length < 16) { const rest = w.leagues.filter(L => L.tier === 0).flatMap(L => L.clubs).filter(id => !out.includes(id)).sort((a, b) => strengthOf(b) - strengthOf(a)); out.push(...rest.slice(0, 16 - out.length)); }
    return out.slice(0, 16);
  }
  function initCL(w, rng) {
    const D = NX.LeagueDef.CL; const teams = qualify(w); if (teams.length < 16) { w.season.cl = null; return; }
    // 分档抽签：按实力分 4 档，每组每档一队；同一国家尽量不同组
    const sv = id => { try { return NX.Club.strength(w, w.clubs[id]) * 2 + rep(w, id) * 0.3; } catch (e) { return rep(w, id); } };
    const seeded = teams.slice().sort((a, b) => sv(b) - sv(a));
    const pots = [0, 1, 2, 3].map(i => rng.shuffle(seeded.slice(i * 4, i * 4 + 4)));
    const groups = [[], [], [], []];
    const ctry = id => { const c = w.clubs[id]; const L = c && w.leagues.find(l => l.id === c.league); return (L && L.country) || c.country; };
    pots.forEach((pot, pi) => { for (const id of pot) { const open = [0, 1, 2, 3].filter(g => groups[g].length === pi); open.sort((a, b) => groups[a].filter(x => ctry(x) === ctry(id)).length - groups[b].filter(x => ctry(x) === ctry(id)).length); groups[open.length ? open[0] : groups.findIndex(G => G.length < 4)].push(id); } });
    const gfix = [[], [], [], [], [], []];
    groups.forEach(G => { const rr = NX.Season.roundRobin(G, rng); rr.forEach((games, md) => gfix[md].push(...games)); });
    const gtab = {}; teams.forEach(id => { gtab[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }; });
    w.season.cl = { name: D.name, teams, groups, gfix, gtab, ko: [], results: [], winner: null };
    for (const id of teams) { const c = w.clubs[id]; const bonus = 15e6; c.money += bonus; NX.Club.book(c, 'income', 'prize', bonus, '欧冠参赛奖金'); }
    const uc = w.clubs[w.userClub]; if (teams.includes(w.userClub)) NX.News.add(w, 'title', `${uc.name} 参加本赛季${D.name}`, `小组抽签已完成，参赛奖金 €15M 已到账。`, { club: uc.id });
  }
  function clGroupTable(w, gi) { const cl = w.season.cl; return cl.groups[gi].map(id => Object.assign({ id, gd: cl.gtab[id].gf - cl.gtab[id].ga }, cl.gtab[id])).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || rep(w, b.id) - rep(w, a.id)); }
  function clFixtures(w, week) {
    const cl = w.season.cl; if (!cl) return [];
    const D = NX.LeagueDef.CL, out = [];
    const md = D.groupWeeks.indexOf(week);
    if (md >= 0) cl.gfix[md].forEach(([h, a], i) => out.push({ key: `CL:G:${md}:${i}`, comp: 'cl', stage: 'group', md, home: h, away: a }));
    const ki = D.koWeeks.indexOf(week);
    if (ki >= 0 && cl.ko[ki]) cl.ko[ki].forEach(([h, a], i) => out.push({ key: `CL:K:${ki}:${i}`, comp: 'cl', stage: 'ko', round: ki, home: h, away: a, final: ki === D.koWeeks.length - 1 }));
    return out;
  }
  const PRIZE = { win: 2.8e6, draw: 0.9e6, ko: [10e6, 12.5e6, 15.5e6], champ: 20e6 };
  function clResult(w, f, hs, as, winnerId) {
    const cl = w.season.cl; if (!cl) return;
    cl.results.push({ stage: f.stage, md: f.md, round: f.round, h: f.home, a: f.away, hs, as, winner: winnerId });
    const pay = (id, amt, memo) => { const c = w.clubs[id]; if (c) { c.money += amt; NX.Club.book(c, 'income', 'prize', amt, memo); } };
    if (f.stage === 'group') {
      const H = cl.gtab[f.home], A = cl.gtab[f.away];
      H.p++; A.p++; H.gf += hs; H.ga += as; A.gf += as; A.ga += hs;
      if (hs > as) { H.w++; A.l++; H.pts += 3; pay(f.home, PRIZE.win, '欧冠小组赛胜利'); }
      else if (hs < as) { A.w++; H.l++; A.pts += 3; pay(f.away, PRIZE.win, '欧冠小组赛胜利'); }
      else { H.d++; A.d++; H.pts++; A.pts++; pay(f.home, PRIZE.draw, '欧冠小组赛平局'); pay(f.away, PRIZE.draw, '欧冠小组赛平局'); }
    } else if (winnerId) pay(winnerId, PRIZE.ko[f.round] || 0, '欧冠晋级奖金');
  }
  function advanceCL(w, rng) {
    const cl = w.season.cl; if (!cl || cl.winner) return;
    const D = NX.LeagueDef.CL;
    if (w.week === D.groupWeeks[D.groupWeeks.length - 1] && !cl.ko[0]) {
      const T = [0, 1, 2, 3].map(gi => clGroupTable(w, gi));
      cl.ko[0] = [[T[0][0].id, T[1][1].id], [T[1][0].id, T[0][1].id], [T[2][0].id, T[3][1].id], [T[3][0].id, T[2][1].id]];
      const uc = w.userClub; const inKO = cl.ko[0].some(p => p.includes(uc));
      if (cl.teams.includes(uc)) NX.News.add(w, 'title', inKO ? `${w.clubs[uc].name} 小组出线，晋级${D.name}淘汰赛！` : `${w.clubs[uc].name} 止步${D.name}小组赛`, inKO ? `1/4 决赛将在第 ${D.koWeeks[0]} 周进行（单场决胜，小组第一主场）。` : '下赛季再来。', { club: uc });
      return;
    }
    const ki = D.koWeeks.indexOf(w.week); if (ki < 0 || !cl.ko[ki]) return;
    const win = cl.results.filter(r => r.stage === 'ko' && r.round === ki).map(r => r.winner);
    if (ki === D.koWeeks.length - 1) {
      cl.winner = win[0] || null; const c = w.clubs[cl.winner];
      if (c) { c.cl = (c.cl || 0) + 1; NX.Club.book(c, 'income', 'prize', PRIZE.champ, '欧冠冠军奖金'); c.money += PRIZE.champ; NX.News.add(w, 'title', `${c.name} 夺得 ${w.year} 赛季${D.name}冠军！`, '欧洲之巅。冠军奖金 €20M。', { club: c.id }); c.squad.forEach(id => { const p = w.players[id]; if (p && p.stats.apps >= 1) p.honors.push(`${w.year} ${D.name}冠军`); }); }
      return;
    }
    if (cl.ko[ki + 1]) return;
    const next = []; for (let i = 0; i + 1 < win.length; i += 2) next.push([win[i], win[i + 1]]);
    cl.ko[ki + 1] = next;
  }

  // ---------- 快速模拟（与玩家无关、玩家所在联赛之外的比赛） ----------
  // 用球队实力估算进球期望，按泊松分布抽取比分，再把进球 / 助攻 / 出场分配给首发球员。
  // 让世界可以容纳更多联赛而不拖慢每周推进；玩家的比赛、玩家所在联赛、欧冠都仍然用完整比赛引擎。
  function poisson(rng, lam) { const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= rng.next(); } while (p > L && k < 12); return k - 1; }
  function quickSim(w, f, rng) {
    const hc = w.clubs[f.home], ac = w.clubs[f.away];
    const sh = NX.Club.strength(w, hc), sa = NX.Club.strength(w, ac);
    const lh = clamp(1.4 * Math.exp((sh - sa) / 14) + (f.final ? 0 : 0.18), 0.2, 4.5), la = clamp(1.15 * Math.exp((sa - sh) / 14), 0.15, 4.2);
    let hs = poisson(rng, lh), as = poisson(rng, la);
    let pens = null, winner = hs > as ? 0 : hs < as ? 1 : -1;
    const ko = f.comp === 'cup' || (f.comp === 'cl' && f.stage === 'ko');
    if (winner < 0 && ko) { const ph = 3 + Math.round(rng.next() * 2), pa = 3 + Math.round(rng.next() * 2); pens = ph === pa ? [ph + 1, pa] : [ph, pa]; winner = pens[0] > pens[1] ? 0 : 1; }
    const S = { _quick: true, teams: [{ score: hs }, { score: as }], result: { winner, pens }, events: [], pairs: {}, hl: null, _ps: [] };
    [hc, ac].forEach((c, ti) => {
      NX.Club.validateLineup(w, c);
      const xi = c.lineup.slots.map(id => w.players[id]).filter(Boolean);
      const goals = ti ? as : hs;
      const atk = p => ({ ST: 6, CF: 6, LW: 4, RW: 4, CAM: 3.5, LM: 2.5, RM: 2.5, CM: 1.6, CDM: 0.7, LB: 0.6, RB: 0.6, CB: 0.5, GK: 0 }[p.pos] || 1) * (0.5 + p.ovr / 100);
      const st = {}; xi.forEach(p => { st[p.id] = { mins: 90, goals: 0, assists: 0, rating: 6.2 + (p.ovr - 70) / 40 + rng.next() * 0.8 }; });
      for (let g = 0; g < goals; g++) {
        const sc = rng.weighted(xi, atk); if (!sc) continue; st[sc.id].goals++; st[sc.id].rating += 0.9;
        S.events.push({ type: 'goal', min: 1 + Math.floor(rng.next() * 90), scorer: sc.id });
        if (rng.next() < 0.75) { const as_ = rng.weighted(xi.filter(x => x !== sc), p => atk(p) + 1.5); if (as_) { st[as_.id].assists++; st[as_.id].rating += 0.5; } }
      }
      const conceded = ti ? hs : as; xi.forEach(p => { if (['GK', 'CB', 'LB', 'RB'].includes(p.pos)) st[p.id].rating += conceded === 0 ? 0.6 : -0.25 * conceded; });
      const won = winner === ti; xi.forEach(p => { st[p.id].rating = clamp(+(st[p.id].rating + (won ? 0.3 : winner === 1 - ti ? -0.3 : 0)).toFixed(1), 4, 10); S._ps.push({ pid: p.id, team: ti, st: st[p.id], stamina: clamp((p.fitness || 100) - 22 - rng.next() * 8, 30, 100), injured: rng.next() < 0.012, red: rng.next() < 0.006, yellow: rng.next() < 0.11 ? 1 : 0 }); });
    });
    return S;
  }
  // 哪些比赛走快速模拟：结构 v2，两队都不是玩家，且不在玩家所在联赛，也不是欧冠
  function useQuick(w, f) {
    if (w.structure !== 2 || f.comp === 'cl') return false;
    if (f.home === w.userClub || f.away === w.userClub) return false;
    const uc = w.clubs[w.userClub]; const lid = uc && uc.league;
    if (f.comp === 'league' && f.lid === lid) return false;
    return true;
  }

  // ---------- 显示用 ----------
  function fixtureTitle(w, f) {
    if (f.comp === 'continental') return NX.Season.fixtureName(f, w.week);
    if (f.comp === 'cup') { const c = cupById(w, f.cup || 'NX') || allCups(w)[0]; return c ? `${c.name} ${cupRoundName(c, f.round)}` : '杯赛'; }
    if (f.comp === 'cl') return f.stage === 'group' ? `${NX.LeagueDef.CL.name} 小组赛第 ${f.md + 1} 轮` : `${NX.LeagueDef.CL.name} ${NX.LeagueDef.CL.koNames[f.round]}`;
    const L = w.leagues.find(l => l.id === f.lid); return `${L ? L.name : '联赛'} 第 ${f.round || w.week} 轮`;
  }
  NX.Comps = { CUP_WEEKS, allCups, cupById, userCup, cupWeeks, cupKey, cupRoundName, makeCup, initCups, cupFixtures, advanceCups, qualify, initCL, clGroupTable, clFixtures, clResult, advanceCL, quickSim, useQuick, fixtureTitle };
})(globalThis.NX = globalThis.NX || {});
