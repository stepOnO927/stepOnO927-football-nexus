// 存档系统：IndexedDB 存储、校验和（损坏检测）、版本迁移、导入导出、复制/重命名/删除
(function (NX) {
  'use strict';
  const DB = 'football-nexus', STORE = 'saves';
  function strip(k, v) { return k && k[0] === '_' ? undefined : v instanceof Set ? undefined : v; }
  function serialize(w) {
    const data = JSON.stringify(w, strip);
    return { data, checksum: NX.hashStr(data).toString(16), size: data.length };
  }
  // 版本迁移表：key = 源 saveVersion
  const MIGRATIONS = {
    // 0: w => { ...; w.saveVersion = 1; return w; }
  };
  function migrate(w) {
    const log = [];
    let v = w.saveVersion || 0;
    while (v < NX.SAVE_VERSION) { if (!MIGRATIONS[v]) throw new Error('缺少存档迁移脚本：v' + v); w = MIGRATIONS[v](w); log.push(`v${v}→v${v + 1}`); v = w.saveVersion; }
    if (v > NX.SAVE_VERSION) throw new Error(`存档版本 v${v} 高于当前游戏支持的 v${NX.SAVE_VERSION}，请更新游戏`);
    return { w, log };
  }
  function makeRecord(w, id, name, kind) {
    const s = serialize(w);
    const uc = w.clubs[w.userClub];
    return { id, name: name || w.name, kind: kind || 'manual', worldId: w.seed, version: NX.VERSION, saveVersion: NX.SAVE_VERSION, updated: Date.now(), club: uc ? uc.name : '-', year: w.year, week: w.week, checksum: s.checksum, size: s.size, data: s.data };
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
    put: rec => tx('readwrite', st => st.put(rec)),
    get: id => db().then(d => new Promise((res, rej) => { const r = d.transaction(STORE).objectStore(STORE).get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })),
    del: id => tx('readwrite', st => st.delete(id)),
    list: () => db().then(d => new Promise((res, rej) => { const r = d.transaction(STORE).objectStore(STORE).getAll(); r.onsuccess = () => res(r.result.map(x => { const { data, ...meta } = x; return meta; }).sort((a, b) => b.updated - a.updated)); r.onerror = () => rej(r.error); })),
  };
  const Save = {
    serialize, restore, migrate, makeRecord,
    async save(w, id, name, kind) { const rec = makeRecord(w, id || ('s_' + w.seed + '_' + Date.now()), name, kind); await IDB.put(rec); return rec; },
    async autosave(w) { return Save.save(w, 'auto_' + w.seed, (w.name || '') + '（自动存档）', 'auto'); },
    async load(id) { const rec = await IDB.get(id); if (!rec) throw new Error('存档不存在'); return restore(rec); },
    list: () => IDB.list(),
    async remove(id) { await IDB.del(id); },
    async rename(id, name) { const rec = await IDB.get(id); rec.name = name; rec.updated = Date.now(); await IDB.put(rec); },
    async copy(id) { const rec = await IDB.get(id); const c = Object.assign({}, rec, { id: rec.id + '_copy' + Date.now().toString(36), name: rec.name + '（副本）', kind: 'manual', updated: Date.now() }); await IDB.put(c); return c; },
    async exportJSON(id) { const rec = await IDB.get(id); return JSON.stringify({ format: 'football-nexus-save', rec }); },
    async importJSON(text) {
      let obj; try { obj = JSON.parse(text); } catch (e) { throw new Error('文件不是有效的 JSON'); }
      if (!obj || obj.format !== 'football-nexus-save' || !obj.rec) throw new Error('不是 FOOTBALL NEXUS 存档文件');
      const { w, log } = restore(obj.rec);
      const rec = makeRecord(w, 'imp_' + Date.now().toString(36), obj.rec.name + '（导入）', 'manual');
      await IDB.put(rec); return { rec, migrated: log };
    },
  };
  NX.Save = Save;
})(globalThis.NX = globalThis.NX || {});
