import { billingKeys } from './model'
import type { Card } from './model'
import type { Asset } from './Library'
declare global {
  interface Window {
    wallet?: {
      load(): Promise<string | null>
      save(data: string, expected: string | null): Promise<void>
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
  revision?: string
  recovery?: { salt: string; iv: string; box: string; fields?: string[] }
}
const enc = new TextEncoder()
const b64 = (buffer: Uint8Array) => {
  let out = ''
  for (let i = 0; i < buffer.length; i += 32768)
    out += String.fromCharCode(...buffer.subarray(i, i + 32768))
  return btoa(out)
}
const bytes = (v: string) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0))
const randomSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)))
const randomIV = () => crypto.getRandomValues(new Uint8Array(12))
export type RecoveryField = { name: string; value: string }
export const maxFields = 12
const clean = (s: string) => s.trim().normalize('NFC')
export function fieldError(rows: RecoveryField[]) {
  if (!rows.length || rows.length > maxFields) return '请设置 1 至 12 项辅助信息'
  const names = rows.map(({ name }) => clean(name).toLowerCase())
  if (names.some((n) => !n || n.length > 48)) return '请填写有效的字段名'
  if (new Set(names).size !== names.length) return '字段名不能重复'
  if (rows.some(({ value }) => !clean(value) || value.length > 256)) return '请填写所有字段值'
}
// One credential for the entire dictionary. No per-answer verifier is stored.
function recoverySecret(rows: RecoveryField[]) {
  if (fieldError(rows)) throw Error()
  return JSON.stringify(rows.map(({ name, value }) => [clean(name), clean(value)]))
}
export function recoveryFields(source: string): string[] {
  const { v, recovery } = JSON.parse(source)
  const fields = recovery?.fields
  if (
    v !== 3 ||
    !Array.isArray(fields) ||
    !fields.length ||
    fields.length > maxFields ||
    fields.some((s) => typeof s !== 'string' || !s.trim() || s.length > 48 || /[\r\n]/.test(s)) ||
    new Set(fields.map((s) => clean(s).toLowerCase())).size !== fields.length
  )
    return []
  return fields
}
async function derive(
  password: string,
  salt: string,
  role: 'session' | 'temporary' | 'wrapping' = 'session',
) {
  const seed = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: bytes(salt) },
    seed,
    { name: 'AES-GCM', length: 256 },
    role === 'temporary',
    role === 'wrapping' ? ['wrapKey', 'unwrapKey'] : ['encrypt', 'decrypt'],
  )
}
function wrappingParams(salt: string, iv: Uint8Array<ArrayBuffer>) {
  return { name: 'AES-GCM', iv, additionalData: enc.encode('OneDeck/fields/v3/' + salt) }
}
export async function createKey(password: string, rows: RecoveryField[] = []): Promise<Key> {
  // Rotate the data key even when only the auxiliary information changes.
  const salt = randomSalt()
  if (!rows.length) return { key: await derive(password, salt), salt }
  const fields = rows.map(({ name }) => clean(name))
  const recoverySalt = randomSalt()
  const iv = randomIV()
  const [temporary, wrapping] = await Promise.all([
    derive(password, salt, 'temporary'),
    derive(recoverySecret(rows), recoverySalt, 'wrapping'),
  ])
  const params = wrappingParams(salt, iv)
  const box = await crypto.subtle.wrapKey('raw', temporary, wrapping, params)
  // Keep only a non-extractable key in the unlocked session.
  const key = await unwrap(box, wrapping, params)
  return {
    key,
    salt,
    recovery: { fields, salt: recoverySalt, iv: b64(iv), box: b64(new Uint8Array(box)) },
  }
}
function unwrap(box: BufferSource, wrapping: CryptoKey, params: AesGcmParams) {
  return crypto.subtle.unwrapKey('raw', box, wrapping, params, 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ])
}
function payloadParams(iv: Uint8Array<ArrayBuffer>, { salt, recovery }: Key) {
  if (!recovery) return { name: 'AES-GCM', iv }
  const additionalData = enc.encode(
    JSON.stringify(
      recovery.fields
        ? [3, salt, recovery.fields, recovery.salt, recovery.iv, recovery.box]
        : [2, salt, recovery.salt, recovery.iv, recovery.box],
    ),
  )
  return { name: 'AES-GCM', iv, additionalData }
}
export async function seal(cards: Card[], credentials: Key, assets: Asset[] = []) {
  const { key, salt, recovery } = credentials
  const index = new Map(assets.map((a, i) => [a.src, '@' + i]))
  const packed = cards.map((c) => ({
    ...c,
    art: index.get(c.art) ?? c.art,
    logo: c.logo ? (index.get(c.logo) ?? c.logo) : undefined,
  }))
  const iv = randomIV()
  const cipher = await crypto.subtle.encrypt(
    payloadParams(iv, credentials),
    key,
    enc.encode(JSON.stringify({ cards: packed, assets })),
  )
  return JSON.stringify({
    v: recovery?.fields ? 3 : recovery ? 2 : 1,
    salt,
    recovery,
    iv: b64(iv),
    box: b64(new Uint8Array(cipher)),
  })
}
export async function openVault(secret: string | RecoveryField[], source: string) {
  const { v, salt, iv, box, recovery } = JSON.parse(source)
  if (
    (v !== 1 && v !== 2 && v !== 3) ||
    typeof salt !== 'string' ||
    bytes(salt).length !== 16 ||
    bytes(iv).length !== 12
  )
    throw Error()
  if (
    v !== 1 &&
    (!recovery ||
      (v === 3 ? !recoveryFields(source).length : recovery.fields !== undefined) ||
      bytes(recovery.salt).length !== 16 ||
      bytes(recovery.iv).length !== 12 ||
      bytes(recovery.box).length !== 48)
  )
    throw Error()
  let key: CryptoKey
  if (typeof secret !== 'string') {
    if (v !== 3) throw Error()
    const wrapping = await derive(recoverySecret(secret), recovery.salt, 'wrapping')
    key = await unwrap(bytes(recovery.box), wrapping, wrappingParams(salt, bytes(recovery.iv)))
  } else key = await derive(secret, salt)
  const credentials: Key = { key, salt, revision: iv, recovery: v !== 1 ? recovery : undefined }
  const plain = await crypto.subtle.decrypt(payloadParams(bytes(iv), credentials), key, bytes(box))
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
function browserDB(write?: string, expected: string | null = null) {
  return new Promise<string | null>((resolve, reject) => {
    // Keep existing browser vaults accessible after the OneDeck rename.
    const req = indexedDB.open('MyCards', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('vault')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction('vault', write ? 'readwrite' : 'readonly'),
        s = tx.objectStore('vault')
      const result = s.get('data')
      if (write)
        result.onsuccess = () => {
          // Compare inside the transaction so a stale tab cannot undo a reset.
          if ((result.result ? JSON.parse(result.result).iv : null) !== expected) tx.abort()
          else s.put(write, 'data')
        }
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
export const write = async (data: string, credentials: Key, expected: string | null) => {
  if (window.wallet) await window.wallet.save(data, expected)
  else await browserDB(data, expected)
  credentials.revision = JSON.parse(data).iv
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
