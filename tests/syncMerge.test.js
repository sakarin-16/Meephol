import { describe, it, expect } from 'vitest'
import { mergeRecords, chooseSyncStrategy } from '../src/lib/syncMerge.js'

describe('mergeRecords', () => {
  it('pushes local-only rows and pulls remote-only rows', () => {
    const local = [{ id: 'a', name: 'Local', updatedAt: 100 }]
    const remote = [{ id: 'b', name: 'Remote', updatedAt: 100 }]
    const { toPutLocal, toPushRemote } = mergeRecords(local, remote)
    expect(toPutLocal).toEqual([remote[0]])
    expect(toPushRemote).toEqual([local[0]])
  })

  it('picks newer updatedAt on conflict and skips equal timestamps', () => {
    const local = [
      { id: '1', name: 'LocalNewer', updatedAt: 200 },
      { id: '2', name: 'LocalOlder', updatedAt: 100 },
      { id: '3', name: 'Same', updatedAt: 150 },
    ]
    const remote = [
      { id: '1', name: 'RemoteOlder', updatedAt: 150 },
      { id: '2', name: 'RemoteNewer', updatedAt: 250 },
      { id: '3', name: 'Same', updatedAt: 150 },
    ]
    const { toPutLocal, toPushRemote } = mergeRecords(local, remote)
    expect(toPushRemote).toEqual([local[0]])
    expect(toPutLocal).toEqual([remote[1]])
  })

  it('propagates soft deletes when deletedAt bumped updatedAt', () => {
    const local = [{ id: 'x', deletedAt: null, updatedAt: 100 }]
    const remote = [{ id: 'x', deletedAt: 300, updatedAt: 300 }]
    const { toPutLocal, toPushRemote } = mergeRecords(local, remote)
    expect(toPutLocal).toEqual([remote[0]])
    expect(toPushRemote).toEqual([])
  })
})

describe('chooseSyncStrategy', () => {
  it('adopts remote garden when device only has an empty seeded garden', () => {
    const res = chooseSyncStrategy({
      localGardens: [{ id: 'local-empty', deletedAt: null }],
      remoteGardens: [{ id: 'cloud-1', deletedAt: null }],
      localUserItemCount: 0,
    })
    expect(res).toEqual({ mode: 'adopt-remote', targetGardenId: 'cloud-1', consolidateFromGardenId: null })
  })

  it('consolidates guest records into remote garden instead of hiding them in a 2nd garden', () => {
    const res = chooseSyncStrategy({
      localGardens: [{ id: 'local-real', deletedAt: null }],
      remoteGardens: [{ id: 'cloud-1', deletedAt: null }],
      localUserItemCount: 3,
    })
    expect(res).toEqual({ mode: 'merge', targetGardenId: 'cloud-1', consolidateFromGardenId: 'local-real' })
  })

  it('picks earliest createdAt remote garden deterministically regardless of UUID order', () => {
    const res = chooseSyncStrategy({
      localGardens: [{ id: 'local-empty', deletedAt: null }],
      remoteGardens: [
        { id: 'aaaa-newer', createdAt: 2000, deletedAt: null },
        { id: 'zzzz-oldest', createdAt: 1000, deletedAt: null },
      ],
      localUserItemCount: 0,
    })
    expect(res.targetGardenId).toBe('zzzz-oldest')
  })

  it('merges when cloud has no gardens yet (first signup from guest)', () => {
    const res = chooseSyncStrategy({
      localGardens: [{ id: 'guest-1', deletedAt: null }],
      remoteGardens: [],
      localUserItemCount: 2,
    })
    expect(res).toEqual({ mode: 'merge', targetGardenId: 'guest-1', consolidateFromGardenId: null })
  })

  it('merges when local and remote share the same garden id', () => {
    const res = chooseSyncStrategy({
      localGardens: [{ id: 'same-1', deletedAt: null }],
      remoteGardens: [{ id: 'same-1', deletedAt: null }],
      localUserItemCount: 0,
    })
    expect(res).toEqual({ mode: 'merge', targetGardenId: 'same-1', consolidateFromGardenId: null })
  })
})
