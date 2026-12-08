// الوضع المستقل على الهاتف: نفس منطق الخادم (lib/api.js) يعمل داخل التطبيق،
// والبيانات تُحفظ في IndexedDB على الهاتف (مع localStorage احتياطاً).
(function () {
  'use strict';
  const DB_NAME = 'governor-tours';
  const KEY = 'db';
  const LS_KEY = 'gt.local.db';

  function idb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbGet(k) {
    const db = await idb();
    return new Promise((resolve, reject) => {
      const r = db.transaction('kv').objectStore('kv').get(k);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function idbPut(k, v) {
    const db = await idb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(v, k);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  const adapter = {
    async save(db) {
      const json = JSON.stringify(db);
      try { await idbPut(KEY, json); } catch (e) {
        console.error('IndexedDB:', e);
        try { localStorage.setItem(LS_KEY, json); } catch (e2) { console.error('localStorage:', e2); throw e2; }
      }
    },
    async snapshot(label, db) {
      try { await idbPut('snap-' + label, JSON.stringify(db)); } catch {}
    },
  };

  let api = null;
  let store = null;
  const user = { id: 'local', username: 'phone', fullName: 'مستخدم الهاتف', role: 'admin', active: true };

  async function init() {
    if (api) return;
    let raw = null;
    try { raw = await idbGet(KEY); } catch (e) { console.error(e); }
    if (!raw) { try { raw = localStorage.getItem(LS_KEY); } catch {} }
    let db = null;
    try { db = raw ? JSON.parse(raw) : null; } catch { db = null; }
    store = new GT_store.Store(db, adapter);
    api = GT_api.createApi(store, {});
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {}
  }

  async function request(method, url, body, raw) {
    await init();
    const u = new URL(url, 'http://local');
    const query = Object.fromEntries(u.searchParams.entries());
    if (u.pathname === '/api/setup-needed') return { needed: false };
    if (u.pathname === '/api/me') return { user };
    if (u.pathname === '/api/logout') return { ok: true };
    const out = await api.handle({ method, path: u.pathname, query, body: raw || body, user });
    if (out.status >= 400) throw new Error(out.json.error || 'خطأ');
    if (out.file) {
      const blob = new Blob([out.file.data], { type: out.file.type });
      return { __file: true, blob, name: out.file.name };
    }
    return out.json;
  }

  self.GT_local = { request, user, flush: () => store && store.saveNow() };
  // حفظ فوري عند إخفاء التطبيق
  document.addEventListener('visibilitychange', () => { if (document.hidden && store) store.saveNow(); });
})();
