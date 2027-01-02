/* The database in the browser (IndexedDB). */

const STORES = ['list', 'data', 'routes'];
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export let db = null;
export const ready = new Promise((ok) => {
  try {
    const q = indexedDB.open('rsp', 1);
    q.onupgradeneeded = () => {
      for (const s of STORES) q.result.createObjectStore(s, { keyPath: 'id' });
    };
    q.onsuccess = () => ok((db = q.result));
    q.onerror = () => ok(null);
  } catch (e) {
    ok(null);
  }
});
export const transaction = (fn) =>
  new Promise((ok, no) => {
    const t = db.transaction(STORES, 'readwrite');
    t.oncomplete = () => ok();
    t.onabort = () => no(t.error || Error('aborted'));
    fn(...STORES.map((s) => t.objectStore(s)));
  });
const request = (s, m, ...a) =>
  new Promise((ok, no) => {
    const q = db
      .transaction(s)
      .objectStore(s)
      [m](...a);
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  });
export const dbGet = (s, id) => request(s, 'get', id);
export const dbList = () => request('list', 'getAll');
