// 存档系统：IndexedDB 存储、校验和（损坏检测）、版本迁移、复制/重命名/删除
(function (NX) {
  'use strict';
  const DB = 'football-nexus', STORE = 'saves';
  function strip(k, v) { return k && k[0] === '_' ? undefined : v instanceof Set ? undefined : v; }
  function serialize(w) {
    const data = JSON.stringify(w, strip);
    return { data, checksum: NX.hashStr(data).toString(16), size: data.length };
  }
  // ======== 版本迁移表：key = 源 saveVersion ========
  // 规则（强制）：迁移只能“增加/修正”，不得重置玩家资金、阵容、合同、资产、赛季进度与历史；
  // 每个迁移必须幂等，可对同一存档重复执行；新增内容要融入已有世界（不与现有球员/身份冲突）。
  const MIGRATIONS = {
    0: w => { w.saveVersion = 1; return w; },
    // v1 → v2（0.3.0 转会市场革命）：补充可接触人才池、原创球星专属技能、新增真实球员年代版本、市场状态与非卖品修正
    1: w => {
      const { r, save } = NX.World.rngOf(w);
      w.settings = w.settings || {};
      w.market = w.market || {};
      for (const c of Object.values(w.clubs)) { if (!c.loanOut) c.loanOut = Object.values(w.players).filter(p => p.loan && p.loan.from === c.id).map(p => p.id); }
      const realAdded = NX.Talent.integrateReal(w, r);
      const res = NX.Talent.seed(w, r);
      w.market.migratedV2 = { realAdded, made: res.made, at: w.year * 100 + w.week };
      save(); w.saveVersion = 2; return w;
    },
    // v2 → v3（0.4.0 足球宇宙）：FOOTLOOP 装备库（每名本队球员免费一双学院级球鞋）、个人档案、足球集团、收藏市场、人物关系、颁奖记录
    2: w => {
      w.mode = w.mode || 'club';
      if (NX.Gear) { NX.Gear.init(w); NX.Gear.seedStarter(w); }
      if (NX.Empire) { NX.Empire.initProfile(w); NX.Empire.initGroup(w); }
      if (NX.World2) { NX.World2.initCollect(w); if (w.mode !== 'national') NX.World2.initRel(w); }
      w.awards = w.awards || {};
      w.saveVersion = 3; return w;
    },
    // v3 → v4（0.5.0 AUTHENTICITY）：NEXUS OS 新 App 的状态按需创建；历史数据库里的知名球员年代版本以自由球员 / 传奇身份加入旧世界。
    // 不改动已有球员、员工、合同、资产、成绩和聊天记录；同一人物已在世界中的不会再加入（保留旧存档里已有的身份与合同）。
    3: w => {
      const { r, save } = NX.World.rngOf(w);
      w.os = w.os || {};
      if (w.mode !== 'national' && NX.History && NX.HistoryDB) {
        const DB = NX.HistoryDB; const seen = new Set(Object.values(w.players).filter(p => p.real).map(p => p.person));
        const cands = [];
        DB.seasons.forEach((s, si) => { for (const row of s.p) { const P = DB.people[row[0]]; if (P && P[4] >= 70 && !seen.has(P[2])) cands.push([si, row, P[4]]); } });
        cands.sort((a, b) => b[2] - a[2]);
        let added = 0; const ids = [];
        for (const [si, row] of cands) { if (added >= 40) break; const e = NX.History.entryFromSeason(si, row); if (!e || seen.has(e.person)) continue; seen.add(e.person); w.realUsed[e.person] = e.key;
          const p = NX.World.makeReal(w, r, e); p.club = null; p.contractEnd = null; p.mkt = { kind: 'legend', since: w.year * 100 + w.week, until: w.year * 100 + w.week + 40 }; if (!w.freeAgents.includes(p.id)) w.freeAgents.push(p.id); ids.push(p.id); added++; }
        w.market = w.market || {}; w.market.migratedV4 = { added, at: w.year * 100 + w.week };
        if (added && w.inbox) w.inbox.unshift({ id: 'v4hist', type: 'info', y: w.year, wk: w.week, title: `历史数据库更新：${added} 名真实球员年代版本进入自由市场`, body: '来自维基百科赛季名单的新年代版本已经以自由球员身份加入你的世界，可以在 NEXUS MARKET 的“传奇专区”和“自由球员”里找到。已在你世界里的球员身份与合同保持不变。' });
      }
      save(); w.saveVersion = 4; return w;
    },
    // v4 → v5（0.6.0）：联赛结构标记、欧冠联赛与真实俱乐部扩充（只改 AI 原创俱乐部，不动玩家俱乐部和玩家持股的俱乐部）
    4: w => {
      if (!w.structure) w.structure = 1; // 旧存档继续使用 NEXUS 四级联赛金字塔（升降级照旧）；欧冠联赛从下个赛季开始
      const { r, save } = NX.World.rngOf(w);
      w.market = w.market || {};
      if (!w.market.migratedV5 && NX.History) {
        const held = new Set(Object.keys((w.group && w.group.holdings) || {}));
        const present = new Set(Object.values(w.clubs).map(c => c.realKey).filter(Boolean));
        const pool = NX.History.clubs().filter(hc => !present.has(hc.key) && !NX.REAL.CLUBS[hc.key]).sort((a, b) => b.seasons.length - a.seasons.length);
        const tierLeague = t => w.leagues.find(L => L.tier === t);
        const victims = [];
        for (const t of [0, 1]) { const L = tierLeague(t); if (!L) continue; for (const id of L.clubs) { const c = w.clubs[id]; if (c && !c.real && id !== w.userClub && !held.has(id)) victims.push(c); } }
        const converted = [];
        for (const c of victims.slice(0, 10)) {
          const hc = pool.shift(); if (!hc) break;
          const ys = hc.seasons.map(x => x.y).filter(y => y <= w.year); const y = ys.length ? Math.max(...ys) : hc.seasons[hc.seasons.length - 1].y;
          const was = c.name; const res = NX.History.convertClub(w, c, hc.key, y, r, { mode: 'cross' });
          if (res && res.ok) { converted.push(`${was} → ${c.name}（${c.historical.season}）`); try { NX.Club.autoLineup(w, c); } catch (e) { } }
        }
        w.market.migratedV5 = { n: converted.length, at: w.year * 100 + w.week };
        if (w.inbox) w.inbox.unshift({ id: 'v5', type: 'info', y: w.year, wk: w.week, title: `0.6.0 更新：${converted.length} 家真实俱乐部加入你的世界，欧冠联赛下赛季开打`, body: `${converted.join('；')}。原俱乐部的球员已成为自由球员（你的俱乐部、阵容、资金和资产都没有变化）。下个赛季起：顶级联赛前 12 名和次级联赛前 4 名参加欧冠联赛（小组赛 + 淘汰赛）。` });
      }
      save(); w.saveVersion = 5; return w;
    },
  };
  // 迁移前后的关键数据快照：用于验证迁移没有破坏玩家资产
  function fingerprint(w) {
    const uc = w.clubs[w.userClub] || {};
    return { userClub: w.userClub, money: uc.money, debt: uc.debt, squad: (uc.squad || []).slice().sort().join(','), year: w.year, week: w.week, seasons: (w.history && w.history.seasons || []).length, transfers: (w.history && w.history.transfers || []).length, facilities: JSON.stringify(uc.facilities || {}), contracts: (uc.squad || []).map(id => (w.players[id] || {}).contractEnd).join(',') };
  }
  function migrate(w) {
    const log = [];
    let v = w.saveVersion || 0;
    if (v > NX.SAVE_VERSION) throw new Error(`存档版本 v${v} 高于当前游戏支持的 v${NX.SAVE_VERSION}，请更新游戏`);
    const before = fingerprint(w);
    while (v < NX.SAVE_VERSION) { if (!MIGRATIONS[v]) throw new Error('缺少存档迁移脚本：v' + v); w = MIGRATIONS[v](w); log.push(`v${v}→v${v + 1}`); v = w.saveVersion; }
    if (log.length) {
      const after = fingerprint(w);
      const broken = Object.keys(before).filter(k => before[k] !== after[k]);
      if (broken.length) throw new Error('迁移校验失败（玩家数据被改变：' + broken.join('、') + '），已保留原始存档');
    }
    if (NX.Talent) NX.Talent.rehydrate(w);
    if (NX.World2) NX.World2.rehydrateEvo(w);
    w.version = NX.VERSION;
    return { w, log };
  }
  function makeRecord(w, id, name, kind) {
    const s = serialize(w);
    const uc = w.clubs[w.userClub];
    return { id, name: name || w.name, kind: kind || 'manual', worldId: w.seed, version: NX.VERSION, saveVersion: NX.SAVE_VERSION, updated: Date.now(), club: w.mode === 'national' && w.nation && NX.Nation ? `${NX.Nation.BY[w.nation.code].flag} ${NX.Nation.BY[w.nation.code].name} 国家队` : uc ? uc.name : '-', mode: w.mode || 'club', year: w.year, week: w.week, checksum: s.checksum, size: s.size, data: s.data };
  }
  function restore(rec) {
    if (!rec || typeof rec.data !== 'string') throw new Error('存档结构无效');
    if (NX.hashStr(rec.data).toString(16) !== rec.checksum) throw new Error('存档已损坏：校验和不匹配');
    let w;
    try { w = JSON.parse(rec.data); } catch (e) { throw new Error('存档已损坏：JSON 解析失败'); }
    if (!w.players || !w.clubs || !w.leagues || !w.userClub) throw new Error('存档内容不完整');
    return migrate(w);
  }
  // ---- IndexedDB ----
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (typeof indexedDB === 'undefined') return rej(new Error('当前环境不支持 IndexedDB'));
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  function tx(mode, fn) { return db().then(d => new Promise((res, rej) => { const t = d.transaction(STORE, mode); const st = t.objectStore(STORE); const out = fn(st); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); })); }
  const IDB = {
    async put(rec) { await tx('readwrite', st => st.put(rec)); return rec; },
    get: id => db().then(d => new Promise((res, rej) => { const r = d.transaction(STORE).objectStore(STORE).get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })),
    del: id => tx('readwrite', st => st.delete(id)),
    list: () => db().then(d => new Promise((res, rej) => { const r = d.transaction(STORE).objectStore(STORE).getAll(); r.onsuccess = () => res(r.result.map(x => { const { data, ...meta } = x; return meta; }).sort((a, b) => b.updated - a.updated)); r.onerror = () => rej(r.error); })),
  };
  const worldOwners = new WeakMap();
  // 配置了登录服务：账号云存档（带本机缓存）；没有配置（本地文件 / 自行托管 / 测试）：只用本机 IndexedDB
  const cloudOn = () => !!(NX.CloudSaves && NX.Account && NX.Account.configured);
  const storage = () => cloudOn() ? NX.CloudSaves : IDB;
  const Save = {
    serialize, restore, migrate, makeRecord, fingerprint, MIGRATIONS,
    async save(w, id, name, kind) {
      if (cloudOn()) {
        const user = NX.Account.current()?.user;
        if (!user || (worldOwners.has(w) && worldOwners.get(w) !== user)) throw new Error('存档账号已变更');
        worldOwners.set(w, user);
      }
      const rec = makeRecord(w, id || ('s_' + w.seed + '_' + Date.now()), name, kind);
      return await storage().put(rec) || rec;
    },
    async autosave(w) { return Save.save(w, 'auto_' + w.seed, (w.name || '') + '（自动存档）', 'auto'); },
    // 读档：旧版本存档先自动备份原始记录（原样保留，不修改、不删除），再迁移；迁移失败时原始存档保持不变
    async load(id) {
      const user = NX.Account?.current()?.user;
      const rec = await storage().get(id); if (!rec) throw new Error('存档不存在');
      let bak = null;
      if ((rec.saveVersion || 0) < NX.SAVE_VERSION || rec.version !== NX.VERSION) bak = await Save.backup(rec, 'update');
      try { const r = restore(rec); if (user) worldOwners.set(r.w, user); r.backupId = bak && bak.id; return r; }
      catch (e) { const err = new Error(e.message + (bak ? `。原始存档未被修改，备份：${bak.name}` : '')); err.backupId = bak && bak.id; throw err; }
    },
    async backup(rec, why) {
      const id = 'bak_' + rec.id + '_v' + (rec.saveVersion || 0) + '_' + Date.now().toString(36);
      const b = Object.assign({}, rec, { id, kind: 'backup', backupOf: rec.id, backupWhy: why || 'manual', backupAt: Date.now(), name: `${rec.name}（备份 · ${rec.version || '旧版本'} · 存档 v${rec.saveVersion || 0}）` });
      await storage().put(b);
      // 每个存档最多保留 5 份更新备份（只清理同一存档最旧的备份，不碰正式存档）
      const all = (await storage().list()).filter(x => x.kind === 'backup' && x.backupOf === rec.id).sort((a, c) => c.backupAt - a.backupAt);
      for (const old of all.slice(5)) await storage().del(old.id);
      return b;
    },
    // 从备份恢复：创建一份新的存档（不覆盖任何现有存档）
    async restoreBackup(bakId) {
      const rec = await storage().get(bakId); if (!rec) throw new Error('备份不存在');
      const c = Object.assign({}, rec, { id: 'rst_' + (rec.backupOf || rec.id) + '_' + Date.now().toString(36), kind: 'manual', name: rec.name.replace(/（备份.*）/, '') + '（从备份恢复）', updated: Date.now() });
      delete c.backupOf; delete c.backupWhy; delete c.backupAt;
      return await storage().put(c) || c;
    },
    list: () => storage().list(),
    async remove(id) { await storage().del(id); },
    async rename(id, name) { const rec = await storage().get(id); rec.name = name; rec.updated = Date.now(); await storage().put(rec); },
    async copy(id) { const rec = await storage().get(id); const c = Object.assign({}, rec, { id: rec.id + '_copy' + Date.now().toString(36), name: rec.name + '（副本）', kind: 'manual', updated: Date.now() }); await storage().put(c); return c; },

  };
  NX.Save = Save;
})(globalThis.NX = globalThis.NX || {});
