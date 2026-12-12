/**
 * Local persistence for completed transcripts in the browser via IndexedDB.
 *
 * Keeps transcripts safe across tab discards, refreshes, and browser restarts
 * without ever uploading anything to a server.
 */

import type { Transcript } from './models'

export interface SavedJob {
  id: string
  name: string
  stem: string
  modelId: string
  language: string
  duration: number
  elapsed: number
  savedAt: number
  transcript: Transcript
  mom?: string
}

const DB_NAME = 't-meet-web'
const DB_VERSION = 1
const STORE = 'transcripts'
const MAX_SAVED = 30

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function loadSavedJobs(): Promise<SavedJob[]> {
  const db = await openDB()
  if (!db) return []
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly')
      const req = tx.objectStore(STORE).getAll()
      req.onsuccess = () => {
        const rows = (req.result as SavedJob[]) ?? []
        rows.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
        resolve(rows)
      }
      req.onerror = () => resolve([])
    } catch {
      resolve([])
    }
  })
}

export async function saveJob(entry: SavedJob): Promise<void> {
  const db = await openDB()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      store.put(entry)
      const allReq = store.getAll()
      allReq.onsuccess = () => {
        const rows = (allReq.result as SavedJob[]) ?? []
        if (rows.length > MAX_SAVED) {
          rows.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
          for (const old of rows.slice(MAX_SAVED)) {
            store.delete(old.id)
          }
        }
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function deleteSavedJob(id: string): Promise<void> {
  const db = await openDB()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(id)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}
