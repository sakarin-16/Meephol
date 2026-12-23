import { db, seedIfEmpty } from '../db/db.js'
import { getSetting, setSetting } from '../db/repo.js'
import { supabase } from './supabase.js'
import { mergeRecords, chooseSyncStrategy } from './syncMerge.js'

export const SYNC_COLLECTIONS = [
  'plots', 'trees', 'activityTypes', 'activities',
  'products', 'stockMoves', 'photos', 'weighSessions', 'bills',
]

const USER_DATA_COLLECTIONS = ['plots', 'activities', 'products', 'stockMoves', 'weighSessions', 'bills']
const SYNC_SETTINGS = ['theme', 'billLogo', 'weighVoice', 'productCategories']
const ACCOUNT_SETTINGS = ['lastSyncAt', 'lastBackupAt', 'billLogo', 'productCategories', 'lastUserId']
const MAX_PHOTO_BYTES = 2 * 1024 * 1024

let syncEpoch = 0
let inFlight = null

/**
 * ยกเลิกผลลัพธ์ของรอบซิงก์ที่กำลังค้างอยู่ในเครือข่าย (ใช้ตอนออกจากระบบหรือรีเซ็ตข้อมูลในเครื่อง)
 * เพื่อกันไม่ให้คำตอบจากคลาวด์ที่มาถึงทีหลังเขียนข้อมูลเก่ากลับลง IndexedDB
 */
export function invalidateSync() {
  syncEpoch += 1
  inFlight = null
}

/**
 * ตรวจว่าในเครื่องมีร่องรอยข้อมูลที่เคยซิงก์จากบัญชีคลาวด์ค้างอยู่หรือไม่
 * (รองรับทั้งรุ่นเก่าที่เก็บเฉพาะ lastSyncAt และรุ่นใหม่ที่เก็บ lastUserId)
 */
export async function hasStaleSyncedData() {
  const [lastUserId, lastSyncAt] = await Promise.all([
    getSetting('lastUserId', null),
    getSetting('lastSyncAt', null),
  ])
  return Boolean(lastUserId || lastSyncAt)
}

async function clearLocalTablesForGuest() {
  const tables = [db.gardens, ...SYNC_COLLECTIONS.map((c) => db[c]), db.settings]
  await db.transaction('rw', tables, async () => {
    await db.gardens.clear()
    for (const c of SYNC_COLLECTIONS) await db[c].clear()
    for (const key of ACCOUNT_SETTINGS) await db.settings.delete(key)
  })
  return seedIfEmpty()
}

/**
 * ล้างข้อมูลสวน/สต็อก/งาน/บิลในเครื่องทั้งหมด แล้วสร้างสวนเริ่มต้นว่าง ๆ สำหรับโหมดทดลอง (Guest)
 * คงไว้เฉพาะค่าธีมสว่าง/มืด และยกเลิกรอบซิงก์ที่ค้างอยู่ทั้งหมด
 */
export async function resetLocalDataForGuest() {
  invalidateSync()
  return clearLocalTablesForGuest()
}

async function blobToDataUrl(blob) {
  if (!blob || blob.size > MAX_PHOTO_BYTES) return null
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`
}

function dataUrlToBlob(url) {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(url || '')
  if (!m) return null
  const bin = atob(m[3])
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: m[1] || 'image/jpeg' })
}

async function serializeRow(collection, row) {
  if (collection !== 'photos') return row
  const blobUrl = row.blob instanceof Blob ? await blobToDataUrl(row.blob) : (typeof row.blob === 'string' ? row.blob : null)
  return { ...row, blob: blobUrl }
}

function deserializeRow(collection, row) {
  if (collection !== 'photos') return row
  return { ...row, blob: typeof row.blob === 'string' ? dataUrlToBlob(row.blob) : row.blob ?? null }
}

function toCloudGarden(g, ownerId) {
  const { id, name, createdAt, updatedAt, deletedAt, ...rest } = g
  return {
    id,
    owner_id: ownerId,
    name: name || 'สวนของฉัน',
    data: rest,
    created_at_ms: createdAt ?? Date.now(),
    updated_at_ms: updatedAt ?? Date.now(),
    deleted_at_ms: deletedAt ?? null,
  }
}

function fromCloudGarden(row) {
  return {
    ...(row.data || {}),
    id: row.id,
    gardenId: row.id,
    name: row.name,
    createdAt: Number(row.created_at_ms),
    updatedAt: Number(row.updated_at_ms),
    deletedAt: row.deleted_at_ms != null ? Number(row.deleted_at_ms) : null,
  }
}

async function toCloudRecord(collection, row, ownerId) {
  const payload = await serializeRow(collection, row)
  return {
    id: row.id,
    garden_id: row.gardenId,
    owner_id: ownerId,
    collection,
    payload,
    created_at_ms: row.createdAt ?? Date.now(),
    updated_at_ms: row.updatedAt ?? Date.now(),
    deleted_at_ms: row.deletedAt ?? null,
  }
}

function fromCloudRecord(row) {
  const base = deserializeRow(row.collection, row.payload || {})
  return {
    ...base,
    id: row.id,
    gardenId: row.garden_id,
    createdAt: Number(row.created_at_ms),
    updatedAt: Number(row.updated_at_ms),
    deletedAt: row.deleted_at_ms != null ? Number(row.deleted_at_ms) : null,
  }
}

async function upsertInChunks(table, rows, onConflict) {
  const SIZE = 100
  for (let i = 0; i < rows.length; i += SIZE) {
    const chunk = rows.slice(i, i + SIZE)
    const { error } = await supabase.from(table).upsert(chunk, { onConflict })
    if (error) throw error
  }
}

export async function syncWithCloud(user) {
  if (!supabase || !user) return { ok: false, skipped: true }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, offline: true }
  if (inFlight) return inFlight

  const myEpoch = syncEpoch
  const isCancelled = () => myEpoch !== syncEpoch

  const run = (async () => {
    const ownerId = user.id
    // กันข้อมูลปนข้ามบัญชี: ถ้าในเครื่องมีแคชของบัญชีอื่นค้างอยู่ ให้ล้างก่อนซิงก์บัญชีใหม่
    const prevUserId = await getSetting('lastUserId', null)
    if (isCancelled()) return { ok: false, cancelled: true }
    let switchedGardenId = null
    if (prevUserId && prevUserId !== ownerId) {
      switchedGardenId = await clearLocalTablesForGuest()
      if (isCancelled()) return { ok: false, cancelled: true }
    }

    const displayName = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'ผู้ใช้มีผล'
    const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture || null

    // 1. Ensure profile exists (never overwrite user's custom display_name / avatar_url)
    let pendingPrivacyAt = null
    try { pendingPrivacyAt = typeof localStorage !== 'undefined' ? localStorage.getItem('pendingPrivacyAcceptedAt') : null } catch { /* ignore */ }
    const profilePayload = {
      id: ownerId,
      display_name: displayName,
      avatar_url: avatarUrl,
      updated_at: new Date().toISOString(),
    }
    if (pendingPrivacyAt) profilePayload.privacy_accepted_at = pendingPrivacyAt
    const { error: profErr } = await supabase.from('profiles').upsert(profilePayload, { onConflict: 'id', ignoreDuplicates: true })
    if (!profErr && pendingPrivacyAt) {
      try { localStorage.removeItem('pendingPrivacyAcceptedAt') } catch { /* ignore */ }
    }
    if (isCancelled()) return { ok: false, cancelled: true }

    // 2. Fetch cloud gardens & records for this user
    const [{ data: remoteGardenRows, error: gErr }, { data: remoteRecRows, error: rErr }] = await Promise.all([
      supabase.from('gardens').select('*').eq('owner_id', ownerId),
      supabase.from('garden_records').select('*').eq('owner_id', ownerId),
    ])
    if (isCancelled()) return { ok: false, cancelled: true }
    if (gErr) throw gErr
    if (rErr) throw rErr

    const remoteGardens = (remoteGardenRows || []).map(fromCloudGarden)
    const remoteByCol = Object.fromEntries(SYNC_COLLECTIONS.map((c) => [c, []]))
    for (const r of remoteRecRows || []) {
      if (remoteByCol[r.collection]) remoteByCol[r.collection].push(fromCloudRecord(r))
    }

    // 3. Read local state
    const localGardens = await db.gardens.toArray()
    const localByCol = {}
    let localUserItemCount = 0
    for (const c of SYNC_COLLECTIONS) {
      const rows = await db[c].toArray()
      localByCol[c] = rows
      if (USER_DATA_COLLECTIONS.includes(c)) {
        localUserItemCount += rows.filter((r) => !r.deletedAt).length
      }
    }
    if (isCancelled()) return { ok: false, cancelled: true }

    const strategy = chooseSyncStrategy({ localGardens, remoteGardens, localUserItemCount })

    if (strategy.mode === 'adopt-remote') {
      // Fresh device logging into an existing account → replace empty seed with cloud data
      await db.transaction('rw', [db.gardens, ...SYNC_COLLECTIONS.map((c) => db[c])], async () => {
        if (isCancelled()) return
        await db.gardens.clear()
        if (remoteGardens.length) await db.gardens.bulkPut(remoteGardens)
        for (const c of SYNC_COLLECTIONS) {
          await db[c].clear()
          if (remoteByCol[c].length) await db[c].bulkPut(remoteByCol[c])
        }
      })
      if (isCancelled()) return { ok: false, cancelled: true }
      switchedGardenId = strategy.targetGardenId
    } else {
      // Bidirectional Last-Write-Wins merge
      const gMerge = mergeRecords(localGardens, remoteGardens)
      const colMerges = {}
      for (const c of SYNC_COLLECTIONS) {
        colMerges[c] = mergeRecords(localByCol[c], remoteByCol[c])
      }

      // Apply cloud updates to local Dexie first
      const anyLocalPut = gMerge.toPutLocal.length > 0 || SYNC_COLLECTIONS.some((c) => colMerges[c].toPutLocal.length > 0)
      if (anyLocalPut) {
        await db.transaction('rw', [db.gardens, ...SYNC_COLLECTIONS.map((c) => db[c])], async () => {
          if (isCancelled()) return
          if (gMerge.toPutLocal.length) await db.gardens.bulkPut(gMerge.toPutLocal)
          for (const c of SYNC_COLLECTIONS) {
            if (colMerges[c].toPutLocal.length) await db[c].bulkPut(colMerges[c].toPutLocal)
          }
        })
        if (isCancelled()) return { ok: false, cancelled: true }
      }

      // Push local gardens to cloud first (FK parent)
      if (gMerge.toPushRemote.length) {
        await upsertInChunks('gardens', gMerge.toPushRemote.map((g) => toCloudGarden(g, ownerId)), 'id')
        await upsertInChunks('garden_members', gMerge.toPushRemote.map((g) => ({
          garden_id: g.id,
          user_id: ownerId,
          role: 'owner',
        })), 'garden_id,user_id')
        if (isCancelled()) return { ok: false, cancelled: true }
      }

      // Push local records across all collections in batches
      const toPushCloud = []
      for (const c of SYNC_COLLECTIONS) {
        for (const row of colMerges[c].toPushRemote) {
          if (row.gardenId) toPushCloud.push(await toCloudRecord(c, row, ownerId))
        }
      }
      if (toPushCloud.length) {
        await upsertInChunks('garden_records', toPushCloud, 'id')
        if (isCancelled()) return { ok: false, cancelled: true }
      }

      if (strategy.targetGardenId && !localGardens.some((g) => g.id === strategy.targetGardenId && !g.deletedAt)) {
        switchedGardenId = strategy.targetGardenId
      }
    }

    // 4. Sync lightweight user settings
    const { data: remoteSettings } = await supabase.from('user_settings').select('*').eq('user_id', ownerId)
    if (isCancelled()) return { ok: false, cancelled: true }
    const remoteSetMap = new Map((remoteSettings || []).map((s) => [s.key, s]))
    const settingsToPush = []
    for (const key of SYNC_SETTINGS) {
      const localRow = await db.settings.get(key)
      const remoteRow = remoteSetMap.get(key)
      if (localRow && !remoteRow) {
        settingsToPush.push({ user_id: ownerId, key, value: localRow.value, updated_at: new Date().toISOString() })
      } else if (!localRow && remoteRow) {
        if (isCancelled()) return { ok: false, cancelled: true }
        await db.settings.put({ key, value: remoteRow.value })
      }
    }
    if (settingsToPush.length) {
      await upsertInChunks('user_settings', settingsToPush, 'user_id,key')
    }

    if (isCancelled()) return { ok: false, cancelled: true }
    const syncedAt = Date.now()
    await setSetting('lastSyncAt', syncedAt)
    await setSetting('lastUserId', ownerId)
    return { ok: true, syncedAt, switchedGardenId }
  })()

  inFlight = run
  try {
    return await run
  } finally {
    if (inFlight === run) inFlight = null
  }
}
