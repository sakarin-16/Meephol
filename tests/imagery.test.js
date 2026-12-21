import { describe, it, expect } from 'vitest'
import { tileXY, deepestImageryZoom } from '../src/lib/imagery.js'

const SPOT = [12.906944, 101.794278] // สวนที่ Esri มีภาพถึงซูม 18

// ทำตัวแทน tilemap ของ Esri: ตอบ data [1] ถ้าซูมนั้นมีภาพ
const fakeTilemap = (hasUpTo, calls = []) => async (url) => {
  calls.push(url)
  const z = Number(url.match(/tilemap\/(\d+)\//)[1])
  return { data: [z <= hasUpTo ? 1 : 0], valid: true }
}

describe('tileXY', () => {
  it('matches Esri tile numbers for the spot', () => {
    expect(tileXY(...SPOT, 18)).toEqual({ x: 205196, y: 121592 })
    expect(tileXY(...SPOT, 19)).toEqual({ x: 410392, y: 243185 })
  })
})

describe('deepestImageryZoom', () => {
  it('returns the deepest zoom that has real photos', async () => {
    expect(await deepestImageryZoom(...SPOT, { fetchJson: fakeTilemap(18) })).toBe(18)
  })

  it('returns the top zoom when it has photos', async () => {
    expect(await deepestImageryZoom(...SPOT, { fetchJson: fakeTilemap(19) })).toBe(19)
  })

  it('falls back to the lowest zoom checked when none have photos', async () => {
    expect(await deepestImageryZoom(...SPOT, { fetchJson: fakeTilemap(12), min: 16 })).toBe(16)
  })

  it('asks Esri with level/row/col order', async () => {
    const calls = []
    await deepestImageryZoom(...SPOT, { fetchJson: fakeTilemap(19, calls) })
    expect(calls[0]).toBe(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tilemap/19/243185/410392/1/1',
    )
  })

  it('returns null when offline so the map keeps its setting', async () => {
    const fetchJson = async () => { throw new TypeError('Failed to fetch') }
    expect(await deepestImageryZoom(...SPOT, { fetchJson })).toBeNull()
  })
})
