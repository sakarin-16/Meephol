import { describe, it, expect } from 'vitest'
import { classifyPath } from '../src/lib/analytics.js'

describe('classifyPath', () => {
  it('normalizes dynamic UUID routes to clean feature groups without leaking IDs', () => {
    expect(classifyPath('/')).toEqual({ route: '/', group: 'today' })
    expect(classifyPath('/activity/new/abc-123')).toEqual({ route: '/activity/new', group: 'activity' })
    expect(classifyPath('/activity/9e3fea06-2d06')).toEqual({ route: '/activity/:id', group: 'activity' })
    expect(classifyPath('/stock/9e3fea06-2d06')).toEqual({ route: '/stock/:id', group: 'stock' })
    expect(classifyPath('/weigh/live/ABC123')).toEqual({ route: '/weigh/live', group: 'weigh_live' })
    expect(classifyPath('/weigh/bill/bill-99')).toEqual({ route: '/weigh/bill/:id', group: 'weigh_bill' })
    expect(classifyPath('/posts')).toEqual({ route: '/posts', group: 'community' })
    expect(classifyPath('/reports/')).toEqual({ route: '/reports', group: 'reports' })
  })
})
