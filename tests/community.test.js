import { describe, it, expect } from 'vitest'
import { formatPostTime, resolveAuthorName } from '../src/lib/community.js'

describe('community helpers', () => {
  it('formats relative Thai timestamps accurately', () => {
    const now = Date.UTC(2026, 11, 22, 5, 30, 0)
    expect(formatPostTime(new Date(now - 20_000).toISOString(), now)).toBe('เมื่อสักครู่')
    expect(formatPostTime(new Date(now - 15 * 60_000).toISOString(), now)).toBe('15 นาทีที่แล้ว')
    expect(formatPostTime(new Date(now - 3 * 3600_000).toISOString(), now)).toBe('3 ชั่วโมงที่แล้ว')
    expect(formatPostTime(new Date(now - 48 * 3600_000).toISOString(), now)).toContain('ธ.ค.')
  })

  it('resolves display names for admin, custom garden, metadata, and fallback', () => {
    expect(resolveAuthorName({ user_metadata: { full_name: 'คุณต้อ' } }, 'สวนของฉัน', true)).toBe('ผู้ดูแล (คุณต้อ)')
    expect(resolveAuthorName({ email: 'a@b.com' }, 'สวนลุงสมชาย', false)).toBe('สวนลุงสมชาย')
    expect(resolveAuthorName({ email: 'somchai@gmail.com' }, 'สวนของฉัน', false)).toBe('somchai')
  })
})
