import { describe, it, expect } from 'vitest'
import { generateRoomCode, normalizeRoomCode, liveChannelName, buildLiveShareUrl, buildLivePayload } from '../src/lib/liveWeigh.js'

describe('liveWeigh helpers', () => {
  it('generates 6-char unambiguous room codes', () => {
    const code = generateRoomCode()
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/)
  })

  it('normalizes user-typed room codes with spaces/dashes/lowercase', () => {
    expect(normalizeRoomCode('k4m-8p2')).toBe('K4M8P2')
    expect(normalizeRoomCode(' ab 34 xy ')).toBe('AB34XY')
    expect(normalizeRoomCode('123')).toBe('')
  })

  it('builds channel name and share URL', () => {
    expect(liveChannelName('k4m8p2')).toBe('weigh:live:K4M8P2')
    expect(buildLiveShareUrl('https://meephol.com/', 'k4m8p2')).toBe('https://meephol.com/weigh/live/K4M8P2')
  })

  it('builds a live broadcast payload from a weigh session', () => {
    const session = {
      crop: 'หมอนทอง',
      tareKg: 3,
      currentGradeId: 'g1',
      grades: [
        { id: 'g1', name: 'เกรด A', pricePerKg: 140 },
        { id: 'g2', name: 'เกรด B', pricePerKg: 110 },
      ],
      baskets: [
        { id: 'b1', gradeId: 'g1', scaleKg: 45.5, tareKg: 3 },
        { id: 'b2', gradeId: 'g2', scaleKg: 33, tareKg: 3 },
      ],
    }
    const p = buildLivePayload(session, '48.2', { id: 'b2', netKg: 30, gradeName: 'เกรด B' })
    expect(p.crop).toBe('หมอนทอง')
    expect(p.gradeName).toBe('เกรด A')
    expect(p.netKg).toBe(45.2)
    expect(p.totals.count).toBe(2)
    expect(p.totals.kg).toBe(72.5)
    expect(p.totals.byGrade).toEqual([
      { name: 'เกรด A', count: 1, kg: 42.5 },
      { name: 'เกรด B', count: 1, kg: 30 },
    ])
    expect(p.baskets).toHaveLength(2)
    expect(p.lastAdded.netKg).toBe(30)
  })
})
