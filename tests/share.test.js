import { test, expect } from 'vitest'
import { shareOrDownload } from '../src/lib/share.js'

const file = { name: 'bill.pdf' }
const env = (shareImpl) => {
  const calls = { downloaded: 0 }
  return {
    calls,
    deps: { canShare: () => true, share: shareImpl, download: () => { calls.downloaded++ } },
  }
}

test('falls back to download when the phone refuses to share (e.g. iOS NotAllowedError)', async () => {
  const { calls, deps } = env(async () => { throw Object.assign(new Error('no'), { name: 'NotAllowedError' }) })
  expect(await shareOrDownload(file, deps)).toBe('downloaded')
  expect(calls.downloaded).toBe(1)
})

test('does nothing more when the user cancels the share sheet', async () => {
  const { calls, deps } = env(async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }) })
  expect(await shareOrDownload(file, deps)).toBe('cancelled')
  expect(calls.downloaded).toBe(0)
})

test('shares when it can, downloads when sharing files is unsupported', async () => {
  const a = env(async () => {})
  expect(await shareOrDownload(file, a.deps)).toBe('shared')
  const b = env(async () => {})
  expect(await shareOrDownload(file, { ...b.deps, canShare: () => false })).toBe('downloaded')
  expect(b.calls.downloaded).toBe(1)
})
