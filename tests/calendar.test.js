import { describe, it, expect } from 'vitest'
import { monthGrid, periodRange, inPeriod, shiftDate, periodSummary, heatLevel, groupByDate } from '../src/lib/calendar.js'

const s = (date, typeId, cost = 0, extra = {}) => ({
  activity: { id: `${date}-${typeId}-${cost}`, date, typeId },
  typeName: { water: 'รดน้ำ', fert: 'ใส่ปุ๋ย', spray: 'พ่นยา' }[typeId],
  icon: { water: '💧', fert: '🌱', spray: '🧴' }[typeId],
  cost,
  ...extra,
})

describe('monthGrid', () => {
  it('lays December 2026 out Sunday-first with blanks before the 1st (a Tuesday)', () => {
    const g = monthGrid(2026, 11)
    expect(g[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(g.at(-1)).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null])
    expect(g.every((w) => w.length === 7)).toBe(true)
  })

  it('handles a leap February', () => {
    const days = monthGrid(2028, 1).flat().filter(Boolean)
    expect(days).toHaveLength(29)
    expect(days.at(-1)).toBe('2028-02-29')
  })
})

describe('periodRange / inPeriod', () => {
  it('gives the bounds of a year, month and day', () => {
    expect(periodRange('year', '2026-12-20')).toEqual({ start: '2026-01-01', end: '2026-12-31' })
    expect(periodRange('month', '2026-02-10')).toEqual({ start: '2026-02-01', end: '2026-02-28' })
    expect(periodRange('day', '2026-12-20')).toEqual({ start: '2026-12-20', end: '2026-12-20' })
  })

  it('tests membership by date string', () => {
    expect(inPeriod('month', '2026-12-20', '2026-12-01')).toBe(true)
    expect(inPeriod('month', '2026-12-20', '2026-11-30')).toBe(false)
  })
})

describe('shiftDate', () => {
  it('moves by year, month and day', () => {
    expect(shiftDate('year', '2026-12-20', -1)).toBe('2025-12-20')
    expect(shiftDate('month', '2026-12-20', 1)).toBe('2027-01-20')
    expect(shiftDate('day', '2026-12-31', 1)).toBe('2027-01-01')
  })

  it('clamps to the last day when the next month is shorter', () => {
    expect(shiftDate('month', '2026-01-31', 1)).toBe('2026-02-28')
    expect(shiftDate('year', '2028-02-29', 1)).toBe('2029-02-28')
  })
})

describe('groupByDate', () => {
  it('buckets work by date', () => {
    const m = groupByDate([s('2026-12-20', 'water'), s('2026-12-20', 'fert'), s('2026-12-19', 'water')])
    expect(m.get('2026-12-20')).toHaveLength(2)
    expect(m.get('2026-12-19')).toHaveLength(1)
  })
})

describe('periodSummary', () => {
  it('counts jobs, days worked, cost and jobs per type, most frequent first', () => {
    const r = periodSummary([
      s('2026-12-20', 'water'), s('2026-12-19', 'water'), s('2026-12-19', 'fert', 840.5), s('2026-12-18', 'water', 0),
      s('2026-12-18', 'spray', 120.25),
    ])
    expect(r.count).toBe(5)
    expect(r.days).toBe(3)
    expect(r.cost).toBe(960.75)
    expect(r.byType.map((t) => [t.typeId, t.count])).toEqual([['water', 3], ['fert', 1], ['spray', 1]])
    expect(r.byType[0]).toMatchObject({ name: 'รดน้ำ', icon: '💧' })
  })

  it('is empty for no work', () => {
    expect(periodSummary([])).toEqual({ count: 0, days: 0, cost: 0, byType: [] })
  })
})

describe('heatLevel', () => {
  it('maps job counts to 0..4', () => {
    expect([0, 1, 2, 3, 4, 9].map(heatLevel)).toEqual([0, 1, 2, 3, 4, 4])
  })
})
