// Browser cache is scoped to one project and authenticated account. The cloud is authoritative.
(function (NX) {
  'use strict';
  const A = NX.Account;
  if (!A.configured) return;
  let database;
  const seen = new Map();
  const slot = (user, id) => user + '/' + id;
  const headers = { Prefer: 'return=representation' };
  const filter = id => '&save_id=eq.' + encodeURIComponent(id);
  const select = '?select=save_id,revision,meta';
  const send = (user, query, options) => A.saveRequest(user, query + '&owner_id=eq.' + encodeURIComponent(user), options);

  function open() {
    if (!database) database = new Promise((resolve, reject) => {
      const req = indexedDB.open('football-nexus-cloud:' + A.scope, 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore('careers', { keyPath: ['user', 'id'] });
        store.createIndex('user', 'user');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch(error => { database = null; throw error; });
    return database;
  }
  async function cache(mode, operation) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('careers', mode);
      const req = operation(tx.objectStore('careers'));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  }
  const cached = (user, id) => cache('readonly', st => st.get([user, id]));
  const cacheList = user => cache('readonly', st => st.index('user').getAll(user));
  const putCache = entry => cache('readwrite', st => st.put(entry));
  const delCache = (user, id) => cache('readwrite', st => st.delete([user, id]));

  // Another tab can make a new offline edit after the list snapshot.
  // Recheck and delete within a single readwrite transaction.
  function pruneSnapshot(user, snapshot) {
    return cache('readwrite', store => {
      const key = [user, snapshot.id];
      const request = store.get(key);
      request.onsuccess = () => {
        const current = request.result;
        if (current && !current.pending && current.base === snapshot.base) store.delete(key);
      };
      return request;
    });
  }

  let tail = Promise.resolve();
  function withAccount(action) {
    const user = A.current()?.user;
    if (!user) return Promise.reject(new Error('请先登录邮箱账号'));
    const run = async () => {
      if (A.current()?.user !== user) throw new Error('登录会话已变更');
      const result = await action(user);
      if (A.current()?.user !== user) throw new Error('登录会话已变更');
      return result;
    };
    const work = tail.then(() => navigator.locks ? navigator.locks.request(A.scope + ':saves:' + user, run) : run());
    tail = work.catch(() => {});
    return work;
  }

  async function remoteGet(user, id, data = true) {
    const [row] = await send(user, select + (data ? ',payload' : '') + filter(id));
    return row;
  }
  async function writeCloud(user, entry, id = entry.id, expected = entry.base) {
    const { data, ...meta } = { ...entry.rec, id };
    const revision = id === entry.id ? entry.revision : crypto.randomUUID();
    const body = { revision, meta, payload: data };
    if (!expected) {
      try {
        const created = await A.saveRequest(user, '?select=save_id', { method: 'POST', headers, body: { ...body, save_id: id } });
        if (created.length !== 1 || created[0]?.save_id !== id) {
          throw Object.assign(new Error('云端尚未确认存档'), { offline: true });
        }
        return revision;
      } catch (error) {
        if (error.status !== 409) throw error;
        if ((await remoteGet(user, id, false))?.revision === revision) return revision;
        return null;
      }
    }
    const rows = await send(user, '?select=save_id' + filter(id) + '&revision=eq.' + expected, { method: 'PATCH', headers, body });
    if ((rows.length === 1 && rows[0]?.save_id === id) || (await remoteGet(user, id, false))?.revision === revision) return revision;
    return null;
  }
  async function syncOne(user, entry) {
    const revision = await writeCloud(user, entry);
    if (revision) {
      await putCache({ ...entry, base: revision, pending: false });
      if (!seen.has(slot(user, entry.id)) || seen.get(slot(user, entry.id)) === entry.revision) seen.set(slot(user, entry.id), revision);
      return;
    }
    // Reuse this ID after an interrupted response. A retry cannot multiply the conflict copies.
    const id = 'conflict_' + entry.revision;
    const copy = { ...entry.rec, id, name: entry.rec.name + '（同步冲突副本）' };
    const copyRevision = await writeCloud(user, { ...entry, id, rec: copy }, id, null);
    if (!copyRevision) throw new Error('同步冲突副本无法保存');
    await putCache({ user, id, rec: copy, base: copyRevision, pending: false });
    await delCache(user, entry.id);
    seen.set(slot(user, id), copyRevision);
    window.dispatchEvent(new CustomEvent('nx-save-conflict', { detail: { oldId: entry.id, newId: id, worldId: entry.rec.worldId } }));
    return copy;
  }

  async function sync(user) {
    for (const entry of await cacheList(user)) if (entry.pending) await syncOne(user, entry);
  }

  const CloudSaves = {
    sync: () => withAccount(sync),
    put: rec => withAccount(async user => {
      const prior = await cached(user, rec.id);
      // Keep the original base revision across multiple offline edits.
      const known = seen.get(slot(user, rec.id));
      const base = prior?.pending && (!known || known === prior.revision) ? prior.base : known || prior?.base || null;
      const entry = { user, id: rec.id, rec, base, revision: crypto.randomUUID(), pending: true };
      // Automatic save slots can be reused on a new device without first being opened.
      if (!prior) {
        try {
          const remote = await remoteGet(user, rec.id, false);
          if (remote && rec.kind === 'auto') entry.base = remote.revision;
        } catch (error) { if (!error.offline) throw error; }
      }
      await putCache(entry);
      seen.set(slot(user, rec.id), entry.revision);
      try { return await syncOne(user, entry) || rec; }
      catch (error) {
        if (error.offline) return { ...rec, syncPending: true };
        throw error;
      }
    }),
    get: id => withAccount(async user => {
      let local = await cached(user, id);
      try {
        if (local?.pending) {
          // If another device won the write, open this device's edits under their new ID.
          const copy = await syncOne(user, local);
          if (copy) return copy;
          local = await cached(user, id);
        }
        const row = await remoteGet(user, id);
        if (!row) { if (local) await delCache(user, id); return; }
        const rec = { ...row.meta, data: row.payload };
        await putCache({ user, id, rec, base: row.revision, pending: false });
        seen.set(slot(user, id), row.revision);
        return rec;
      } catch (error) {
        if (!error.offline) throw error;
        if (!local) throw new Error('此存档还未缓存，请联网读取一次');
        seen.set(slot(user, id), local.pending ? local.revision : local.base);
        return local.rec;
      }
    }),
    list: () => withAccount(async user => {
      try {
        await sync(user);
        const rows = [];
        for (let offset = 0;; offset += 250) {
          const page = await send(user, select + '&order=save_id&limit=250&offset=' + offset);
          rows.push(...page);
          if (page.length < 250) break;
        }
        const ids = new Set(rows.map(row => row.save_id));
        for (const entry of await cacheList(user)) if (!entry.pending && !ids.has(entry.id)) await pruneSnapshot(user, entry);
        return rows.map(row => row.meta).sort((a, b) => b.updated - a.updated);
      } catch (error) {
        if (!error.offline) throw error;
        return (await cacheList(user)).map(({ rec, pending }) => {
          const { data, ...meta } = rec;
          return { ...meta, syncPending: pending };
        }).sort((a, b) => b.updated - a.updated);
      }
    }),
    del: id => withAccount(async user => {
      await send(user, '?select=save_id' + filter(id), { method: 'DELETE', headers });
      await delCache(user, id);
      seen.delete(slot(user, id));
    }),
  };
  NX.CloudSaves = CloudSaves;
})(globalThis.NX = globalThis.NX || {});
