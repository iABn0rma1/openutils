export interface Doc {
  id: string
  title: string
  text: string
  updated: number
}

let opening: Promise<IDBDatabase> | undefined
const open = () =>
  (opening ??= new Promise((resolve, reject) => {
    const r = indexedDB.open('openutils-markdown', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' })
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => {
      opening = undefined
      reject(r.error)
    }
  }))

async function use<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('docs', mode)
    const r = fn(tx.objectStore('docs'))
    tx.oncomplete = () => resolve(r.result)
    tx.onabort = tx.onerror = () => reject(tx.error ?? r.error)
  })
}

export const listDocs = async () => (await use<Doc[]>('readonly', (s) => s.getAll())).sort((a, b) => b.updated - a.updated)
export const saveDoc = (d: Doc) => use('readwrite', (s) => s.put(d))
export const deleteDoc = (id: string) => use('readwrite', (s) => s.delete(id))
