// Storage on the device (IndexedDB). Each workout is its own record, so saving one never rewrites another.

const NAME = "workout-log", DB_VERSION = 1;
export const STORES = ["workouts", "templates", "exercises", "images", "meta"];
let db = null;
export const memory = { only: false }; // true when the user chose to look round without saving

function open() {
  return new Promise((resolve, reject) => {
    const q = indexedDB.open(NAME, DB_VERSION);
    // Future versions add steps here. Never delete a store that holds records.
    q.onupgradeneeded = () => STORES.forEach(s => q.result.createObjectStore(s, { keyPath: "id" }));
    q.onsuccess = () => {
      db = q.result;
      db.onversionchange = () => { db.close(); db = null; };
      db.onclose = () => { db = null; };
      resolve(db);
    };
    q.onerror = () => reject(q.error);
    q.onblocked = () => reject(new Error("Storage is in use by another tab."));
  });
}

/** Run one all-or-nothing transaction. iOS can drop the connection in the background, so retry once. */
async function run(stores, mode, work) {
  for (let attempt = 0; ; attempt++) {
    try {
      const conn = db ?? await open();
      return await new Promise((resolve, reject) => {
        const tx = conn.transaction(stores, mode);
        let result;
        tx.oncomplete = () => resolve(result);
        tx.onabort = tx.onerror = () => reject(tx.error ?? new Error("Storage failed."));
        // If any step fails, undo the whole transaction rather than keep half of it.
        try { result = work(tx); } catch (err) { reject(err); tx.abort(); }
      });
    } catch (err) {
      db = null;
      if (attempt || err?.name === "QuotaExceededError") throw err;
    }
  }
}

/** ops: { store, put } | { store, del } | { store, clear: true }. All succeed or none do. */
export async function write(ops) {
  if (memory.only || !ops.length) return;
  await run([...new Set(ops.map(o => o.store))], "readwrite", tx => {
    for (const o of ops) {
      const s = tx.objectStore(o.store);
      if (o.clear) s.clear(); else if (o.put) s.put(o.put); else s.delete(o.del);
    }
  });
}

export async function readAll(stores) {
  if (memory.only) return Object.fromEntries(stores.map(s => [s, []]));
  const reqs = await run(stores, "readonly", tx => stores.map(s => tx.objectStore(s).getAll()));
  return Object.fromEntries(stores.map((s, i) => [s, reqs[i].result]));
}

export async function readOne(store, id) {
  if (memory.only) return undefined;
  return (await run([store], "readonly", tx => tx.objectStore(store).get(id))).result;
}
