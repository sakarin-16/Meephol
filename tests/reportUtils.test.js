import { describe, it, expect } from 'vitest'
import {
  activeProductBuys,
  previousPeriodRange,
  periodDelta,
  categoryBreakdown,
  topProductsByCost,
  plotDrilldownItems,
  annotatePurchaseHistory,
  buildReportCsv,
} from '../src/lib/reportUtils.js'

describe('previousPeriodRange', () => {
  it('wraps January back to December of previous year', () => {
    expect(previousPeriodRange({ mode: 'month', year: 2026, month: 1 })).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
      label: 'จากเดือนก่อน',
    })
  })

  it('handles leap-year February and regular months', () => {
    expect(previousPeriodRange({ mode: 'month', year: 2024, month: 3 })).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
      label: 'จากเดือนก่อน',
    })
  })

  it('computes previous year and equal-length custom range', () => {
    expect(previousPeriodRange({ mode: 'year', year: 2026 })).toEqual({
      from: '2025-01-01',
      to: '2025-12-31',
      label: 'จากปีก่อน',
    })
    expect(previousPeriodRange({ mode: 'custom', from: '2026-03-10', to: '2026-03-19' })).toEqual({
      from: '2026-02-28',
      to: '2026-03-09',
      label: 'จากช่วงก่อนหน้า',
    })
  })
})

describe('periodDelta', () => {
  it('handles increase, decrease, flat, new spend, and zero-zero', () => {
    expect(periodDelta(1200, 1000)).toEqual({ diff: 200, pct: 20, direction: 'up' })
    expect(periodDelta(850, 1000)).toEqual({ diff: -150, pct: -15, direction: 'down' })
    expect(periodDelta(500, 500)).toEqual({ diff: 0, pct: 0, direction: 'flat' })
    expect(periodDelta(350, 0)).toEqual({ diff: 350, pct: null, direction: 'new' })
    expect(periodDelta(0, 0)).toEqual({ diff: 0, pct: null, direction: 'none' })
  })
})

describe('categoryBreakdown & topProductsByCost', () => {
  it('aggregates default and custom categories sorted descending with percentages', () => {
    const rows = [
      { byCategory: { 'ปุ๋ย': 300, 'ฮอร์โมน': 100, 'ค่าใช้จ่ายอื่น': 0 } },
      { byCategory: { 'ปุ๋ย': 100, 'ยาและสารเคมี': 100 } },
    ]
    const res = categoryBreakdown(rows, ['ปุ๋ย', 'ยาและสารเคมี', 'ฮอร์โมน', 'ค่าใช้จ่ายอื่น'])
    expect(res.total).toBe(600)
    expect(res.items[0]).toEqual({ category: 'ปุ๋ย', amount: 400, pct: 66.7 })
    expect(res.items.map((x) => x.category)).toEqual(['ปุ๋ย', 'ยาและสารเคมี', 'ฮอร์โมน'])
  })

  it('ranks top products by allocated spend and counts distinct activities', () => {
    const products = [
      { id: 'p1', name: 'ปุ๋ย 15-15-15', category: 'ปุ๋ย' },
      { id: 'p2', name: 'ยาเพลี้ย', category: 'ยาและสารเคมี' },
      { id: 'p3', name: 'แคลเซียม', category: 'ฮอร์โมน' },
      { id: 'p4', name: 'สารจับใบ', category: 'อื่น ๆ' },
    ]
    const lines = [
      { activityId: 'a1', date: '2026-12-05', productId: 'p1', amount: 150 },
      { activityId: 'a1', date: '2026-12-05', productId: 'p1', amount: 250 }, // same activity split across 2 plots
      { activityId: 'a2', date: '2026-12-10', productId: 'p2', amount: 600 },
      { activityId: 'a3', date: '2026-12-12', productId: 'p3', amount: 100 },
      { activityId: 'a4', date: '2026-12-15', productId: 'p4', amount: 50 },
      { activityId: 'a5', date: '2026-11-20', productId: 'p4', amount: 999 }, // outside range
    ]
    const top = topProductsByCost(lines, products, { from: '2026-12-01', to: '2026-12-31', limit: 3 })
    expect(top.map((x) => [x.name, x.total, x.uses])).toEqual([
      ['ยาเพลี้ย', 600, 1],
      ['ปุ๋ย 15-15-15', 400, 1],
      ['แคลเซียม', 100, 1],
    ])
  })
})

describe('plotDrilldownItems', () => {
  it('groups lines by activity for a selected plot sorted newest first', () => {
    const lines = [
      { activityId: 'a1', date: '2026-12-02', plotId: 'plot-1', category: 'ปุ๋ย', productId: 'p1', amount: 200 },
      { activityId: 'a1', date: '2026-12-02', plotId: 'plot-1', category: 'ค่าใช้จ่ายอื่น', amount: 100 },
      { activityId: 'a2', date: '2026-12-15', plotId: 'plot-1', category: 'ยาและสารเคมี', productId: 'p2', amount: 350 },
      { activityId: 'a3', date: '2026-12-16', plotId: 'plot-2', category: 'ปุ๋ย', productId: 'p1', amount: 500 },
    ]
    const res = plotDrilldownItems(lines, {
      plotId: 'plot-1',
      from: '2026-12-01',
      to: '2026-12-31',
      activities: [
        { id: 'a1', typeId: 't1', note: 'ใส่รอบแรก' },
        { id: 'a2', typeId: 't2', note: '' },
      ],
      types: [
        { id: 't1', name: 'ใส่ปุ๋ย', icon: '🌱' },
        { id: 't2', name: 'พ่นยา', icon: '🧴' },
      ],
      products: [
        { id: 'p1', name: 'ตรากระต่าย' },
        { id: 'p2', name: 'อะบาเมกติน' },
      ],
    })
    expect(res.total).toBe(650)
    expect(res.items).toHaveLength(2)
    expect(res.items[0].date).toBe('2026-12-15')
    expect(res.items[1].total).toBe(300)
    expect(res.items[1].parts.map((p) => p.label)).toEqual(['ตรากระต่าย', 'ค่าใช้จ่ายอื่น'])
  })
})

describe('annotatePurchaseHistory', () => {
  it('computes delta vs previous purchase and flags lowest price when 2+ buys exist', () => {
    const buys = [
      { id: 'b1', date: '2026-10-01', qty: 10, totalPrice: 1000 }, // 100
      { id: 'b2', date: '2026-11-01', qty: 10, totalPrice: 850 },  // 85 (lowest, -15)
      { id: 'b3', date: '2026-12-01', qty: 10, totalPrice: 950 },  // 95 (+10)
    ]
    const res = annotatePurchaseHistory(buys)
    expect(res.map((x) => ({ id: x.move.id, p: x.unitPrice, diff: x.diff, dir: x.direction, low: x.isLowest }))).toEqual([
      { id: 'b3', p: 95, diff: 10, dir: 'up', low: false },
      { id: 'b2', p: 85, diff: -15, dir: 'down', low: true },
      { id: 'b1', p: 100, diff: null, dir: 'none', low: false },
    ])
  })

  it('does not show lowest badge when there is only 1 purchase', () => {
    const res = annotatePurchaseHistory([{ id: 'only', date: '2026-12-01', qty: 5, totalPrice: 500 }])
    expect(res[0].isLowest).toBe(false)
    expect(res[0].direction).toBe('none')
  })
})

describe('activeProductBuys', () => {
  it('excludes purchases of soft-deleted products and soft-deleted moves', () => {
    const products = [
      { id: 'p-live', name: 'ปุ๋ยใหม่', deletedAt: null },
      { id: 'p-del', name: 'ตรากระต่าย', deletedAt: 1700000000000 },
    ]
    const moves = [
      { id: 'm1', productId: 'p-live', type: 'buy', totalPrice: 500, deletedAt: null },
      { id: 'm2', productId: 'p-live', type: 'buy', totalPrice: 300, deletedAt: 1700000000000 },
      { id: 'm3', productId: 'p-del', type: 'buy', totalPrice: 14512, deletedAt: null },
      { id: 'm4', productId: 'p-live', type: 'use', totalPrice: 0, deletedAt: null },
    ]
    const res = activeProductBuys(moves, products)
    expect(res.map((m) => m.id)).toEqual(['m1'])
  })
})

describe('buildReportCsv', () => {
  it('prepends UTF-8 BOM and properly escapes commas and quotes', () => {
    const csv = buildReportCsv({
      gardenName: 'สวนทุเรียน, "ลุงต้อ"',
      rangeLabel: 'ธันวาคม 2569',
      buysTotal: 14512,
      rep: {
        total: 354.27,
        rows: [{ name: 'แปลง A', areaSqm: 3200, total: 354.27, perRai: 177.14, deleted: false }],
      },
      lines: [{ activityId: 'a1', date: '2026-12-20', plotId: '__garden', category: 'ค่าใช้จ่ายอื่น', amount: 354.27 }],
      from: '2026-12-01',
      to: '2026-12-31',
      activities: [{ id: 'a1', typeId: 't1', note: 'ค่าแรง, 2 คน' }],
      types: [{ id: 't1', name: 'ตัดแต่งกิ่ง' }],
      products: [],
      plots: [],
    })
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"สวนทุเรียน, ""ลุงต้อ"""')
    expect(csv).toContain('"ค่าแรง, 2 คน"')
    expect(csv).toContain('354.27')
  })

  it('neutralizes CSV formula injection and marks deleted plots consistently in summary and detail rows', () => {
    const csv = buildReportCsv({
      gardenName: '=SUM(A1:A5)',
      rangeLabel: 'ธันวาคม 2569',
      buysTotal: 0,
      rep: {
        total: 100,
        rows: [{ name: 'แปลงเก่า', areaSqm: 1600, total: 100, perRai: 100, deleted: true }],
      },
      lines: [{ activityId: 'a1', date: '2026-12-20', plotId: 'p-del', category: 'ค่าใช้จ่ายอื่น', amount: 100 }],
      from: '2026-12-01',
      to: '2026-12-31',
      activities: [{ id: 'a1', typeId: 't1', note: '+ค่าแรง 100' }],
      types: [{ id: 't1', name: 'ตัดแต่งกิ่ง' }],
      products: [],
      plots: [{ id: 'p-del', name: 'แปลงเก่า', deletedAt: 1700000000000 }],
    })
    expect(csv).toContain("'=SUM(A1:A5)")
    expect(csv).toContain("'+ค่าแรง 100")
    expect(csv.match(/แปลงเก่า \(ลบแล้ว\)/g)?.length).toBe(2)
  })
})

describe('negative/zero edge safety', () => {
  it('periodDelta never returns Infinity on negative current with zero previous', () => {
    const d = periodDelta(-500, 0)
    expect(d.pct).toBeNull()
    expect(Number.isFinite(d.diff)).toBe(true)
  })

  it('categoryBreakdown computes percentages against positive total without exceeding 100%', () => {
    const res = categoryBreakdown(
      [{ byCategory: { 'ปุ๋ย': 800, 'ค่าใช้จ่ายอื่น': -500 } }],
      ['ปุ๋ย', 'ค่าใช้จ่ายอื่น'],
    )
    expect(res.total).toBe(800)
    expect(res.items[0].pct).toBe(100)
  })
})
