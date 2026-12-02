// Message bodies and image data live in IndexedDB, not the small localStorage quota.
import type { CloudAgentChatMessage } from '@/types/agent'
let database: Promise<IDBDatabase> | undefined
function open() {
  return database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('omniflow-agent', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('messages')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => { database = undefined; reject(request.error || new Error('无法打开会话存储')) }
  })
}
export async function readMessages(id: string): Promise<CloudAgentChatMessage[] | undefined> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const request = db.transaction('messages', 'readonly').objectStore('messages').get(id)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
export async function writeMessages(id: string, messages: CloudAgentChatMessage[]) {
  const db = await open()
  const snapshot = JSON.parse(JSON.stringify(messages))
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('messages', 'readwrite')
    tx.objectStore('messages').put(snapshot, id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error || new Error('会话保存已中断'))
  })
}
export async function removeMessages(id: string) {
  const db = await open()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('messages', 'readwrite')
    tx.objectStore('messages').delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}
