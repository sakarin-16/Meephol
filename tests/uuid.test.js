import { describe, it, expect } from 'vitest'
import { uuid } from '../src/lib/uuid.js'

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('uuid', () => {
  it('uses the browser randomUUID when it exists', () => {
    expect(uuid({ randomUUID: () => 'from-browser' })).toBe('from-browser')
  })

  // เปิดผ่านที่อยู่ Wi-Fi แบบ http:// เบราว์เซอร์ไม่มี randomUUID ให้ แต่ยังมี getRandomValues
  it('builds a v4 id from getRandomValues when randomUUID is missing', () => {
    const c = { getRandomValues: (a) => globalThis.crypto.getRandomValues(a) }
    const ids = new Set(Array.from({ length: 200 }, () => uuid(c)))
    expect(ids.size).toBe(200)
    for (const id of ids) expect(id).toMatch(V4)
  })
})
