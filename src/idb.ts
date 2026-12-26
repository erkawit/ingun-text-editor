/** Small key-value store for things too large for localStorage: unsaved text and Claude chats. */
const db = new Promise<IDBDatabase>((res, rej) => {
  const r = indexedDB.open('ingun', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => res(r.result)
  r.onerror = () => rej(r.error)
})
const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => {
  const s = (await db).transaction('kv', mode).objectStore('kv')
  return new Promise<T>((res, rej) => { const r = f(s); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
}
export const kvGet = <T>(k: string) => run<T | undefined>('readonly', (s) => s.get(k))
export const kvSet = (k: string, v: unknown) => run('readwrite', (s) => s.put(v, k))
