// Armazenamento de fotos do modo demo: IndexedDB (compartilhado entre as abas do mesmo navegador).
export interface BlobStore {
  put(path: string, blob: Blob): Promise<void>
  get(path: string): Promise<Blob | null>
  remove(path: string): Promise<void>
}

export class MemoryBlobStore implements BlobStore {
  private m = new Map<string, Blob>()
  async put(path: string, blob: Blob) { this.m.set(path, blob) }
  async get(path: string) { return this.m.get(path) ?? null }
  async remove(path: string) { this.m.delete(path) }
}

export class IdbBlobStore implements BlobStore {
  private dbP: Promise<IDBDatabase> | null = null
  private db(): Promise<IDBDatabase> {
    if (!this.dbP) {
      this.dbP = new Promise((res, rej) => {
        const r = indexedDB.open('nd-fotos', 1)
        r.onupgradeneeded = () => r.result.createObjectStore('blobs')
        r.onsuccess = () => res(r.result)
        r.onerror = () => rej(r.error)
      })
    }
    return this.dbP
  }
  private async tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.db()
    return new Promise((res, rej) => {
      const t = db.transaction('blobs', mode)
      const rq = fn(t.objectStore('blobs'))
      t.oncomplete = () => res(rq.result)
      t.onerror = () => rej(t.error)
      t.onabort = () => rej(t.error)
    })
  }
  async put(path: string, blob: Blob) { await this.tx('readwrite', (s) => s.put(blob, path)) }
  async get(path: string) { return ((await this.tx('readonly', (s) => s.get(path))) as Blob | undefined) ?? null }
  async remove(path: string) { await this.tx('readwrite', (s) => s.delete(path)) }
}
