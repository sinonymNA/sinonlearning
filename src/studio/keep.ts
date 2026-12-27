// A database in the browser that outlives a nap. Phones close it behind the
// page's back when the app is put away, and every use of the old connection
// then fails: so a lost one is opened again, and the work tried again.
export type Keep = { ready: () => Promise<boolean>; use: <T>(store: string, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) => Promise<T> };

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export const isFull = (e: unknown) => (e as Error | null)?.name === "QuotaExceededError";

export function keep(name: string, build: (db: IDBDatabase) => void, factory: () => IDBFactory = () => indexedDB): Keep {
  let opening: Promise<IDBDatabase> | null = null;
  const open = () =>
    (opening ??= new Promise<IDBDatabase>((ok, no) => {
      const req = factory().open(name, 1);
      req.onupgradeneeded = () => build(req.result);
      req.onsuccess = () => {
        req.result.onclose = () => { opening = null; };
        ok(req.result);
      };
      req.onerror = () => no(req.error);
      // Safari sometimes never answers after a nap.
      setTimeout(() => no(new Error("The browser's storage did not answer")), 6000);
    }).catch((e) => { opening = null; throw e; }));
  // Kept once the transaction is, not when the request is: a full disk only says so at the end.
  const once = async <T,>(store: string, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) => {
    const db = await open();
    return new Promise<T>((ok, no) => {
      const t = db.transaction(store, mode), r = work(t.objectStore(store));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => no(t.error ?? r.error ?? new Error("The browser gave up on saving"));
    });
  };
  return {
    ready: () => open().then(() => true, () => false),
    async use(store, mode, work) {
      for (let go = 0; ; go++) {
        try {
          return await once(store, mode, work);
        } catch (e) {
          if (isFull(e) || go >= 3) throw e;
          opening?.then((db) => db.close(), () => {});
          opening = null;
          await wait([30, 250, 900][go]);
        }
      }
    },
  };
}
