import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'

let mockRemoteGardens = []
let mockRemoteRecords = []
let mockFetchGate = null

vi.mock('../src/lib/supabase.js', () => {
  const from = (table) => ({
    upsert: async () => ({ error: null }),
    select: () => ({
      eq: async () => {
        if (mockFetchGate) await mockFetchGate
        if (table === 'gardens') return { data: mockRemoteGardens, error: null }
        if (table === 'garden_records') return { data: mockRemoteRecords, error: null }
        if (table === 'user_settings') return { data: [], error: null }
        return { data: [], error: null }
      },
    }),
  })
  return {
    isCloudEnabled: true,
    supabase: { from },
  }
})

import { db, seedIfEmpty } from '../src/db/db.js'
import { insert, getSetting, setSetting } from '../src/db/repo.js'
import {
  resetLocalDataForGuest,
  syncWithCloud,
  hasStaleSyncedData,
} from '../src/lib/sync.js'

beforeEach(async () => {
  mockRemoteGardens = []
  mockRemoteRecords = []
  mockFetchGate = null
  await db.delete()
  await db.open()
})

describe('logout & guest cleanup', () => {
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

    // Pause remote fetch to simulate sync in flight when user signs out
    let releaseFetch
    mockFetchGate = new Promise((r) => { releaseFetch = r })

    const syncPromise = syncWithCloud({ id: 'user-1', email: 'a@b.com' })

    // User logs out while sync is still fetching from cloud
    const freshGardenId = await resetLocalDataForGuest()

    // Now the stale network fetch resolves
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
})
