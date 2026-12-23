import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'

let mockRemoteGardens = []
let mockRemoteRecords = []
let mockRemoteSettings = []
let mockPushedSettings = []
let mockFetchGate = null

vi.mock('../src/lib/supabase.js', () => {
  const makeQuery = (table) => {
    let rangeFrom = null
    let rangeTo = null
    const exec = async () => {
      if (mockFetchGate) await mockFetchGate
      let rows = []
      if (table === 'gardens') rows = [...mockRemoteGardens]
      else if (table === 'garden_records') rows = [...mockRemoteRecords]
      else if (table === 'user_settings') rows = [...mockRemoteSettings]
      if (rangeFrom != null && rangeTo != null) {
        rows = rows.slice(rangeFrom, rangeTo + 1)
      }
      return { data: rows, error: null }
    }
    const q = {
      eq: () => q,
      order: () => q,
      range: (f, t) => {
        rangeFrom = f
        rangeTo = t
        return q
      },
      then: (resolve, reject) => exec().then(resolve, reject),
    }
    return q
  }

  const from = (table) => ({
    upsert: async (rows) => {
      if (table === 'user_settings') mockPushedSettings.push(...(Array.isArray(rows) ? rows : [rows]))
      return { error: null }
    },
    select: () => makeQuery(table),
  })
  return {
    isCloudEnabled: true,
    supabase: { from },
  }
})

import { db, seedIfEmpty } from '../src/db/db.js'
import { insert, update, getSetting, setSetting } from '../src/db/repo.js'
import {
  resetLocalDataForGuest,
  syncWithCloud,
  hasStaleSyncedData,
} from '../src/lib/sync.js'

beforeEach(async () => {
  mockRemoteGardens = []
  mockRemoteRecords = []
  mockRemoteSettings = []
  mockPushedSettings = []
  mockFetchGate = null
  await db.delete()
  await db.open()
})

describe('logout, pagination, settings LWW & mid-sync safety', () => {
  it('resetLocalDataForGuest clears products, stock moves, and account settings while keeping theme', async () => {
    const g1 = await seedIfEmpty()
    const prod = await insert('products', { gardenId: g1, name: 'ตรากระต่าย', unit: 'กก.', category: 'ปุ๋ย' })
    await insert('stockMoves', { gardenId: g1, productId: prod.id, kind: 'buy', qty: 100, unitCost: 12, date: '2026-12-22' })
    await setSetting('lastSyncAt', Date.now())
    await setSetting('lastUserId', 'user-1')
    await setSetting('theme', 'dark')

    const g2 = await resetLocalDataForGuest()

    expect(g2).not.toBe(g1)
    expect(await db.products.count()).toBe(0)
    expect(await db.stockMoves.count()).toBe(0)
    expect(await db.gardens.count()).toBe(1)
    expect(await getSetting('lastSyncAt')).toBeNull()
    expect(await getSetting('lastUserId')).toBeNull()
    expect(await getSetting('theme')).toBe('dark')
  })

  it('hasStaleSyncedData detects leftover synced data from both v0.6.1 (lastSyncAt only) and v0.6.2 (lastUserId)', async () => {
    expect(await hasStaleSyncedData()).toBe(false)

    await setSetting('lastSyncAt', Date.now())
    expect(await hasStaleSyncedData()).toBe(true)

    await resetLocalDataForGuest()
    expect(await hasStaleSyncedData()).toBe(false)

    await setSetting('lastUserId', 'user-1')
    expect(await hasStaleSyncedData()).toBe(true)
  })

  it('in-flight syncWithCloud cannot repopulate old stock after resetLocalDataForGuest runs', async () => {
    await seedIfEmpty()
    const now = Date.now()
    mockRemoteGardens = [{
      id: 'cloud-g1',
      owner_id: 'user-1',
      name: 'สวนเก่า',
      data: {},
      created_at_ms: now,
      updated_at_ms: now,
      deleted_at_ms: null,
    }]
    mockRemoteRecords = [{
      id: 'prod-1',
      garden_id: 'cloud-g1',
      owner_id: 'user-1',
      collection: 'products',
      payload: { name: 'หัวข้อสินค้า', unit: 'กก.', category: 'ปุ๋ย' },
      created_at_ms: now,
      updated_at_ms: now,
      deleted_at_ms: null,
    }]

    let releaseFetch
    mockFetchGate = new Promise((r) => { releaseFetch = r })

    const syncPromise = syncWithCloud({ id: 'user-1', email: 'a@b.com' })

    const freshGardenId = await resetLocalDataForGuest()

    releaseFetch()
    const res = await syncPromise

    expect(res.cancelled).toBe(true)
    expect(await db.products.count()).toBe(0)
    expect(await getSetting('lastUserId')).toBeNull()
    expect(await getSetting('lastSyncAt')).toBeNull()
    expect((await db.gardens.toArray()).map((g) => g.id)).toEqual([freshGardenId])
  })

  it('switching to a different account clears previous account stock without cancelling new sync', async () => {
    const g1 = await seedIfEmpty()
    await insert('products', { gardenId: g1, name: 'ปุ๋ยบัญชีเก่า', unit: 'กก.', category: 'ปุ๋ย' })
    await setSetting('lastUserId', 'user-1')
    await setSetting('lastSyncAt', Date.now())

    const now = Date.now()
    mockRemoteGardens = [{
      id: 'cloud-g2',
      owner_id: 'user-2',
      name: 'สวนบัญชีใหม่',
      data: {},
      created_at_ms: now,
      updated_at_ms: now,
      deleted_at_ms: null,
    }]
    mockRemoteRecords = [{
      id: 'prod-u2',
      garden_id: 'cloud-g2',
      owner_id: 'user-2',
      collection: 'products',
      payload: { name: 'ปุ๋ยบัญชีใหม่', unit: 'กก.', category: 'ปุ๋ย' },
      created_at_ms: now,
      updated_at_ms: now,
      deleted_at_ms: null,
    }]

    const res = await syncWithCloud({ id: 'user-2', email: 'u2@b.com' })

    expect(res.ok).toBe(true)
    expect(res.cancelled).toBeUndefined()
    expect(res.switchedGardenId).toBe('cloud-g2')
    const products = await db.products.toArray()
    expect(products.map((p) => p.name)).toEqual(['ปุ๋ยบัญชีใหม่'])
    expect(await getSetting('lastUserId')).toBe('user-2')
  })

  it('paginates cloud fetches beyond 1,000 rows without losing records', async () => {
    await seedIfEmpty()
    const now = Date.now()
    mockRemoteGardens = [{
      id: 'cloud-big',
      owner_id: 'user-big',
      name: 'สวนใหญ่',
      data: {},
      created_at_ms: now,
      updated_at_ms: now,
      deleted_at_ms: null,
    }]
    mockRemoteRecords = Array.from({ length: 1250 }, (_, i) => ({
      id: `rec-${String(i).padStart(4, '0')}`,
      garden_id: 'cloud-big',
      owner_id: 'user-big',
      collection: 'products',
      payload: { name: `สินค้า ${i}`, unit: 'กก.', category: 'ปุ๋ย' },
      created_at_ms: now,
      updated_at_ms: now,
      deleted_at_ms: null,
    }))

    const res = await syncWithCloud({ id: 'user-big', email: 'big@b.com' })
    expect(res.ok).toBe(true)
    expect(await db.products.count()).toBe(1250)
    expect(await getSetting('activeGardenId')).toBe('cloud-big')
  })

  it('syncs updated user settings bidirectionally via Last-Write-Wins', async () => {
    await seedIfEmpty()
    const tOld = Date.now() - 10_000
    const tNew = Date.now() + 10_000

    await db.settings.put({ key: 'theme', value: 'dark', updatedAt: tNew })
    await db.settings.put({ key: 'productCategories', value: ['เก่า'], updatedAt: tOld })
    mockRemoteSettings = [
      { user_id: 'user-set', key: 'theme', value: 'light', updated_at: new Date(tOld).toISOString() },
      { user_id: 'user-set', key: 'productCategories', value: ['ฮอร์โมน'], updated_at: new Date(tNew).toISOString() },
    ]

    const res = await syncWithCloud({ id: 'user-set', email: 's@b.com' })
    expect(res.ok).toBe(true)
    // Newer local theme pushes to cloud
    expect(mockPushedSettings.find((s) => s.key === 'theme')?.value).toBe('dark')
    // Newer remote productCategories pulls down to local
    expect(await getSetting('productCategories')).toEqual(['ฮอร์โมน'])
  })

  it('does not overwrite a fresher local edit made while sync fetch was in flight', async () => {
    const g = await seedIfEmpty()
    const t0 = Date.now() - 5000
    const tRemote = Date.now() - 1000
    const prod = { id: 'p-race', gardenId: g, name: 'ชื่อเดิม', unit: 'กก.', category: 'ปุ๋ย', createdAt: t0, updatedAt: t0, deletedAt: null }
    await db.products.add(prod)

    mockRemoteGardens = [{
      id: g,
      owner_id: 'user-race',
      name: 'สวนของฉัน',
      data: {},
      created_at_ms: t0,
      updated_at_ms: t0,
      deleted_at_ms: null,
    }]
    mockRemoteRecords = [{
      id: 'p-race',
      garden_id: g,
      owner_id: 'user-race',
      collection: 'products',
      payload: { name: 'ชื่อจากคลาวด์', unit: 'กก.', category: 'ปุ๋ย' },
      created_at_ms: t0,
      updated_at_ms: tRemote,
      deleted_at_ms: null,
    }]

    let releaseFetch
    mockFetchGate = new Promise((r) => { releaseFetch = r })

    const syncPromise = syncWithCloud({ id: 'user-race', email: 'r@b.com' })

    // User edits the product while cloud fetch is still in flight (updatedAt = now > tRemote)
    await update('products', 'p-race', { name: 'ชื่อที่เพิ่งแก้สดๆ' })

    releaseFetch()
    const res = await syncPromise

    expect(res.ok).toBe(true)
    expect((await db.products.get('p-race')).name).toBe('ชื่อที่เพิ่งแก้สดๆ')
  })
})
