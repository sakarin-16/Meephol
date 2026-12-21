import { describe, it, expect } from 'vitest'
import { searchPlaces, placeUrl } from '../src/lib/geocode.js'

const KHLUNG = {
  place_id: 258129474,
  name: 'อำเภอขลุง',
  display_name: 'อำเภอขลุง, วันยาว, จังหวัดจันทบุรี, 22110, ประเทศไทย',
  lat: '12.4543683',
  lon: '102.2238394',
  boundingbox: ['12.2858558', '12.8138576', '102.1475037', '102.4911673'],
  addresstype: 'town',
}
const TEMPLE = {
  place_id: 1,
  name: '',
  display_name: 'วัดเขาสุกิม, ท่าหลวง, อำเภอมะขาม, จังหวัดจันทบุรี, ประเทศไทย',
  lat: '12.79',
  lon: '102.19',
  boundingbox: ['12.789', '12.791', '102.189', '102.191'],
  addresstype: 'amenity',
}

describe('placeUrl', () => {
  it('asks OpenStreetMap in Thai, limited to Thailand', () => {
    const u = new URL(placeUrl('วัด เขาสุกิม'))
    expect(u.origin + u.pathname).toBe('https://nominatim.openstreetmap.org/search')
    expect(u.searchParams.get('q')).toBe('วัด เขาสุกิม')
    expect(u.searchParams.get('countrycodes')).toBe('th')
    expect(u.searchParams.get('accept-language')).toBe('th')
    expect(u.searchParams.get('format')).toBe('jsonv2')
  })
})

describe('searchPlaces', () => {
  it('turns results into a name, a short area line and a position', async () => {
    const r = await searchPlaces('ขลุง', { fetchJson: async () => [KHLUNG] })
    expect(r).toEqual([{
      id: 258129474,
      name: 'อำเภอขลุง',
      detail: 'วันยาว, จังหวัดจันทบุรี',
      lat: 12.4543683,
      lng: 102.2238394,
      bounds: [[12.2858558, 102.1475037], [12.8138576, 102.4911673]],
    }])
  })

  it('uses the first part of the address when the place has no name', async () => {
    const [r] = await searchPlaces('เขาสุกิม', { fetchJson: async () => [TEMPLE] })
    expect(r.name).toBe('วัดเขาสุกิม')
    expect(r.detail).toBe('ท่าหลวง, อำเภอมะขาม, จังหวัดจันทบุรี')
  })

  it('does not ask for a blank or one-letter search', async () => {
    let called = false
    const fetchJson = async () => { called = true; return [] }
    expect(await searchPlaces('  ', { fetchJson })).toEqual([])
    expect(await searchPlaces('ก', { fetchJson })).toEqual([])
    expect(called).toBe(false)
  })

  it('passes network failures on to the caller', async () => {
    const fetchJson = async () => { throw new TypeError('Failed to fetch') }
    await expect(searchPlaces('ขลุง', { fetchJson })).rejects.toThrow('Failed to fetch')
  })
})
