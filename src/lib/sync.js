import { db, seedIfEmpty, setActiveGardenId } from '../db/db.js'
import { getSetting, setSetting } from '../db/repo.js'
import { applyTheme } from '../theme.js'
import { supabase } from './supabase.js'
import { mergeRecords, chooseSyncStrategy } from './syncMerge.js'

export const SYNC_COLLECTIONS = [
  'plots', 'trees', 'activityTypes', 'activities',
  'products', 'stockMoves', 'photos', 'weighSessions', 'bills',
]

const USER_DATA_COLLECTIONS = ['plots', 'activities', 'products', 'stockMoves', 'weighSessions', 'bills']
const SYNC_SETTINGS = ['theme', 'billLogo', 'weighVoice', 'productCategories']
const ACCOUNT_SETTINGS = ['lastSyncAt', 'lastBackupAt', 'billLogo', 'productCategories', 'lastUserId', 'activeGardenId']
const MAX_PHOTO_BYTES = 2 * 1024 * 1024
const FETCH_PAGE_SIZE = 1000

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

/**
 * ดึงข้อมูลจาก Supabase แบบแบ่งหน้า (ทีละ 1,000 แถว) เพื่อไม่ให้ข้อมูลขาดเมื่อมีแถวเกิน 1,000 รายการ
 */
async function fetchAllRows(table, eqCol, eqVal, orderCol = 'id') {
  const all = []
  for (let from = 0; ; from += FETCH_PAGE_SIZE) {
    let q = supabase.from(table).select('*').eq(eqCol, eqVal)
    if (typeof q.order === 'function') q = q.order(orderCol, { ascending: true })
    if (typeof q.range === 'function') q = q.range(from, from + FETCH_PAGE_SIZE - 1)
    const { data, error } = await q
    if (error) throw error
    if (!data || data.length === 0) break
    all.push(...data)
    if (data.length < FETCH_PAGE_SIZE || typeof q.range !== 'function') break
  }
  return all
}

async function upsertInChunks(table, rows, onConflict) {
  const SIZE = 100
  for (let i = 0; i < rows.length; i += SIZE) {
    const chunk = rows.slice(i, i + SIZE)
    const { error } = await supabase.from(table).upsert(chunk, { onConflict })
    if (error) throw error
  }
}

/**
 * เขียนแถวจากคลาวด์ลงตารางในเครื่องแบบปลอดภัย: เช็ก updatedAt ล่าสุดใน transaction อีกรอบ
 * เพื่อกันไม่ให้ข้อมูลที่ผู้ใช้เพิ่งแก้ไขระหว่างรอบซิงก์ถูกค่าเก่าจากคลาวด์เขียนทับ
 */
async function putNewerOnly(table, rows) {
  for (const row of rows) {
    const cur = await table.get(row.id)
    if (!cur || (row.updatedAt ?? 0) > (cur.updatedAt ?? 0)) {
      await table.put(row)
    }
  }
}

export async function syncWithCloud(user, { onGardenSwitch, waitForFresh = false } = {}) {
  if (!supabase || !user) return { ok: false, skipped: true }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, offline: true }
  if (inFlight) {
    if (!waitForFresh) return inFlight
    try { await inFlight } catch { /* run fresh pass after inFlight finishes */ }
  }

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
      onGardenSwitch?.(switchedGardenId)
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

    // 2. Fetch ALL cloud gardens & records for this user (paginated beyond 1,000 rows)
    const [remoteGardenRows, remoteRecRows] = await Promise.all([
      fetchAllRows('gardens', 'owner_id', ownerId),
      fetchAllRows('garden_records', 'owner_id', ownerId),
    ])
    if (isCancelled()) return { ok: false, cancelled: true }

    const remoteGardens = remoteGardenRows.map(fromCloudGarden)
    const remoteByCol = Object.fromEntries(SYNC_COLLECTIONS.map((c) => [c, []]))
    for (const r of remoteRecRows) {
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
      // รวมข้อมูลจากสวนทดลอง (Guest) เข้าสวนหลักบนคลาวด์ แทนการสร้างสวนที่ 2 ที่เข้าไม่ถึง
      let workingLocalGardens = localGardens
      let workingLocalByCol = localByCol
      if (strategy.consolidateFromGardenId && strategy.targetGardenId) {
        const srcId = strategy.consolidateFromGardenId
        const dstId = strategy.targetGardenId
        const remoteTypesInDst = (remoteByCol.activityTypes || []).filter((t) => t.gardenId === dstId && !t.deletedAt)
        const remoteTypeByName = new Map(remoteTypesInDst.map((t) => [t.name, t.id]))
        const typeIdMap = new Map()
        const remappedTypes = []
        for (const t of localByCol.activityTypes || []) {
          if (t.gardenId !== srcId) {
            remappedTypes.push(t)
            continue
          }
          const matchedRemoteId = remoteTypeByName.get(t.name)
          if (matchedRemoteId) {
            typeIdMap.set(t.id, matchedRemoteId)
          } else {
            remappedTypes.push({ ...t, gardenId: dstId })
          }
        }
        const nextLocalByCol = { ...localByCol, activityTypes: remappedTypes }
        for (const c of SYNC_COLLECTIONS) {
          if (c === 'activityTypes') continue
          nextLocalByCol[c] = (localByCol[c] || []).map((row) => {
            if (row.gardenId !== srcId) return row
            const remapped = { ...row, gardenId: dstId }
            if (c === 'activities' && typeIdMap.has(remapped.typeId)) {
              remapped.typeId = typeIdMap.get(remapped.typeId)
            }
            return remapped
          })
        }
        workingLocalGardens = localGardens.filter((g) => g.id !== srcId)
        workingLocalByCol = nextLocalByCol
        await db.transaction('rw', [db.gardens, ...SYNC_COLLECTIONS.map((c) => db[c])], async () => {
          if (isCancelled()) return
          await db.gardens.delete(srcId)
          for (const c of SYNC_COLLECTIONS) {
            await db[c].clear()
            if (workingLocalByCol[c].length) await db[c].bulkPut(workingLocalByCol[c])
          }
        })
        if (isCancelled()) return { ok: false, cancelled: true }
        switchedGardenId = dstId
      }

      // Bidirectional Last-Write-Wins merge
      const gMerge = mergeRecords(workingLocalGardens, remoteGardens)
      const colMerges = {}
      for (const c of SYNC_COLLECTIONS) {
        colMerges[c] = mergeRecords(workingLocalByCol[c], remoteByCol[c])
      }

      // Apply cloud updates to local Dexie first (guarded against mid-sync local edits)
      const anyLocalPut = gMerge.toPutLocal.length > 0 || SYNC_COLLECTIONS.some((c) => colMerges[c].toPutLocal.length > 0)
      if (anyLocalPut) {
        await db.transaction('rw', [db.gardens, ...SYNC_COLLECTIONS.map((c) => db[c])], async () => {
          if (isCancelled()) return
          if (gMerge.toPutLocal.length) await putNewerOnly(db.gardens, gMerge.toPutLocal)
          for (const c of SYNC_COLLECTIONS) {
            if (colMerges[c].toPutLocal.length) await putNewerOnly(db[c], colMerges[c].toPutLocal)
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

      if (strategy.targetGardenId && !workingLocalGardens.some((g) => g.id === strategy.targetGardenId && !g.deletedAt)) {
        switchedGardenId = strategy.targetGardenId
      }
    }

    if (switchedGardenId) {
      await setActiveGardenId(switchedGardenId)
      onGardenSwitch?.(switchedGardenId)
    }

    // 4. Sync lightweight user settings (Last-Write-Wins by updatedAt)
    const { data: remoteSettings, error: settingsErr } = await supabase.from('user_settings').select('*').eq('user_id', ownerId)
    if (settingsErr) throw settingsErr
    if (isCancelled()) return { ok: false, cancelled: true }
    const remoteSetMap = new Map((remoteSettings || []).map((s) => [s.key, s]))
    const settingsToPush = []
    for (const key of SYNC_SETTINGS) {
      const localRow = await db.settings.get(key)
      const remoteRow = remoteSetMap.get(key)
      const localMs = Number(localRow?.updatedAt) || 0
      const remoteMs = remoteRow?.updated_at ? (Date.parse(remoteRow.updated_at) || 0) : 0
      if (localRow && (!remoteRow || localMs > remoteMs)) {
        settingsToPush.push({
          user_id: ownerId,
          key,
          value: localRow.value,
          updated_at: new Date(localMs || Date.now()).toISOString(),
        })
      } else if (remoteRow && (!localRow || remoteMs > localMs)) {
        if (isCancelled()) return { ok: false, cancelled: true }
        await db.settings.put({ key, value: remoteRow.value, updatedAt: remoteMs })
        if (key === 'theme') applyTheme(remoteRow.value)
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

/**
 * ส่งข้อมูลที่กู้คืนจากไฟล์สำรองขึ้นแทนที่บนคลาวด์อย่างสมบูรณ์ (soft-delete รายการบนคลาวด์ที่ไม่มีในไฟล์สำรอง)
 * เพื่อให้หลังรีโหลดแล้วข้อมูลที่กู้คืนไม่ถูกคลาวด์เก่าเขียนทับกลับ
 */
export async function pushFullRestoreToCloud(user) {
  if (!supabase || !user) return { ok: false, skipped: true }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('ต้องเชื่อมต่ออินเทอร์เน็ตเพื่อกู้คืนข้อมูลขึ้นบัญชีคลาวด์')
  }
  invalidateSync()
  const ownerId = user.id
  const now = Date.now()

  const [remoteGardenRows, remoteRecRows] = await Promise.all([
    fetchAllRows('gardens', 'owner_id', ownerId),
    fetchAllRows('garden_records', 'owner_id', ownerId),
  ])

  const localGardens = await db.gardens.toArray()
  const localGardenIds = new Set(localGardens.map((g) => g.id))

  // ดันสวนที่กู้คืนขึ้นคลาวด์ก่อน (FK parent)
  if (localGardens.length) {
    await upsertInChunks('gardens', localGardens.map((g) => toCloudGarden({ ...g, updatedAt: now }, ownerId)), 'id')
    await upsertInChunks('garden_members', localGardens.map((g) => ({
      garden_id: g.id,
      user_id: ownerId,
      role: 'owner',
    })), 'garden_id,user_id')
  }

  // รวมรายการที่กู้คืนทั้งหมด + soft-delete รายการเก่าบนคลาวด์ที่ไม่อยู่ในไฟล์สำรอง
  const localRecIds = new Set()
  const toPushCloud = []
  for (const c of SYNC_COLLECTIONS) {
    const rows = await db[c].toArray()
    for (const row of rows) {
      localRecIds.add(row.id)
      if (row.gardenId) toPushCloud.push(await toCloudRecord(c, { ...row, updatedAt: now }, ownerId))
    }
  }
  for (const r of remoteRecRows) {
    if (!localRecIds.has(r.id) && r.deleted_at_ms == null) {
      toPushCloud.push({ ...r, updated_at_ms: now, deleted_at_ms: now })
    }
  }
  if (toPushCloud.length) {
    await upsertInChunks('garden_records', toPushCloud, 'id')
  }

  // soft-delete สวนเก่าบนคลาวด์ที่ไม่มีในไฟล์สำรอง
  const obsoleteGardens = remoteGardenRows
    .filter((g) => !localGardenIds.has(g.id) && g.deleted_at_ms == null)
    .map((g) => ({ ...g, updated_at_ms: now, deleted_at_ms: now }))
  if (obsoleteGardens.length) {
    await upsertInChunks('gardens', obsoleteGardens, 'id')
  }

  // ซิงก์ settings ที่กู้คืนขึ้นคลาวด์ด้วยเวลาปัจจุบัน
  const settingsToPush = []
  for (const key of SYNC_SETTINGS) {
    const localRow = await db.settings.get(key)
    if (localRow) {
      settingsToPush.push({
        user_id: ownerId,
        key,
        value: localRow.value,
        updated_at: new Date(now).toISOString(),
      })
    }
  }
  if (settingsToPush.length) {
    await upsertInChunks('user_settings', settingsToPush, 'user_id,key')
  }

  await setSetting('lastSyncAt', now)
  await setSetting('lastUserId', ownerId)
  return { ok: true, syncedAt: now }
}
