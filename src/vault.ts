import { billingKeys } from './model'
import type { Card } from './model'
import type { Asset } from './Library'
declare global {
  interface Window {
    wallet?: {
      load(): Promise<string | null>
      save(data: string): Promise<void>
      copy(value: string): Promise<void>
      clear(): Promise<void>
      onLock(cb: () => void): () => void
      backup(): Promise<boolean>
    }
  }
}
export interface Key {
  key: CryptoKey
  salt: string
}
const enc = new TextEncoder()
const b64 = (buffer: Uint8Array) => {
  let out = ''
  for (let i = 0; i < buffer.length; i += 32768)
    out += String.fromCharCode(...buffer.subarray(i, i + 32768))
  return btoa(out)
}
const bytes = (v: string) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0))
export async function derive(
  password: string,
  salt = b64(crypto.getRandomValues(new Uint8Array(16))),
): Promise<Key> {
  const seed = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: bytes(salt) },
    seed,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  return { key, salt }
}
export async function seal(cards: Card[], { key, salt }: Key, assets: Asset[] = []) {
  const index = new Map(assets.map((a, i) => [a.src, '@' + i]))
  const packed = cards.map((c) => ({
    ...c,
    art: index.get(c.art) ?? c.art,
    logo: c.logo ? (index.get(c.logo) ?? c.logo) : undefined,
  }))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(JSON.stringify({ cards: packed, assets })),
  )
  return JSON.stringify({ v: 1, salt, iv: b64(iv), box: b64(new Uint8Array(cipher)) })
}
export async function openVault(password: string, source: string) {
  const { v, salt, iv, box } = JSON.parse(source)
  if (v !== 1 || typeof salt !== 'string' || bytes(salt).length !== 16 || bytes(iv).length !== 12)
    throw Error()
  const credentials = await derive(password, salt)
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes(iv) },
    credentials.key,
    bytes(box),
  )
  const data = JSON.parse(new TextDecoder().decode(plain))
  const assets: Asset[] = data.assets ?? []
  if (
    !Array.isArray(assets) ||
    assets.some(
      (a) =>
        !['logo', 'art'].includes(a.kind) ||
        typeof a.name !== 'string' ||
        !/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(a.src),
    )
  )
    throw Error()
  const unpack = (s: string) => (s.startsWith('@') ? assets[Number(s.slice(1))].src : s)
  const cards: Card[] = (Array.isArray(data) ? data : data.cards).map((c: Card) => ({
    ...c,
    art: unpack(c.art),
    logo: c.logo ? unpack(c.logo) : undefined,
  }))
  if (
    !Array.isArray(cards) ||
    !cards.every(
      (c) =>
        [
          'id',
          'bank',
          'number',
          'holder',
          'type',
          'network',
          'expiry',
          'cvv',
          'art',
          'note',
          'address',
        ].every((k) => typeof c[k as keyof Card] === 'string') &&
        typeof c.favorite === 'boolean' &&
        (c.billing === undefined || billingKeys.every((k) => typeof c.billing?.[k] === 'string')),
    )
  )
    throw Error()
  return { cards, credentials, assets }
}
function browserDB(write?: string) {
  return new Promise<string | null>((resolve, reject) => {
    // Keep existing browser vaults accessible after the OneDeck rename.
    const req = indexedDB.open('MyCards', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('vault')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction('vault', write ? 'readwrite' : 'readonly'),
        s = tx.objectStore('vault')
      const result = write ? s.put(write, 'data') : s.get('data')
      tx.oncomplete = () => {
        db.close()
        resolve(result.result ?? null)
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
    }
  })
}
export const read = () => (window.wallet ? window.wallet.load() : browserDB())
export const write = async (data: string) => {
  if (window.wallet) await window.wallet.save(data)
  else await browserDB(data)
}
export async function backup() {
  if (window.wallet) return window.wallet.backup()
  const data = await read()
  if (!data) throw Error()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }))
  a.download = 'OneDeck-' + new Date().toISOString().slice(0, 10) + '.onedeck'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  return true
}
