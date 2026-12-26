import { describe, it, expect, vi } from 'vitest'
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

  it('fetchPosts queries community_likes using composite key (post_id, user_id) without nonexistent id column', async () => {
    const calls = []
    const makeChain = (table) => {
      const rec = { table, selectCols: '', orders: [] }
      calls.push(rec)
      const chain = {
        select(cols) { rec.selectCols = cols; return chain },
        eq() { return chain },
        in() { return chain },
        order(col) { rec.orders.push(col); return chain },
        limit() { return chain },
        range() { return chain },
        then(res) {
          if (table === 'community_posts') return res({ data: [{ id: 'p1', body: 'hi' }], error: null })
          if (table === 'community_likes') return res({ data: [{ post_id: 'p1', user_id: 'u1' }], error: null })
          if (table === 'community_comments') return res({ data: [{ id: 'c1', post_id: 'p1' }], error: null })
          return res({ data: [], error: null })
        },
      }
      return chain
    }
    vi.resetModules()
    vi.doMock('../src/lib/supabase.js', () => ({
      supabase: { from: (table) => makeChain(table) },
    }))
    const { fetchPosts } = await import('../src/lib/community.js')
    const posts = await fetchPosts({ userId: 'u1' })
    expect(posts).toHaveLength(1)
    expect(posts[0].likeCount).toBe(1)
    expect(posts[0].liked).toBe(true)
    expect(posts[0].commentCount).toBe(1)
    const likeCalls = calls.filter((c) => c.table === 'community_likes')
    for (const c of likeCalls) {
      const cols = c.selectCols.split(',').map((s) => s.trim())
      expect(cols).not.toContain('id')
      expect(c.orders).not.toContain('id')
    }
    vi.doUnmock('../src/lib/supabase.js')
  })
})
