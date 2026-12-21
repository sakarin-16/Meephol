import { describe, it, expect } from 'vitest'
import { parseCoords, isShortMapLink, formatCoords } from '../src/lib/coords.js'

const near = (r, lat, lng) => {
  expect(r).not.toBeNull()
  expect(r.lat).toBeCloseTo(lat, 5)
  expect(r.lng).toBeCloseTo(lng, 5)
}

describe('parseCoords', () => {
  it('reads decimal "lat, lng" as Google copies it', () => {
    near(parseCoords('13.756331, 100.501765'), 13.756331, 100.501765)
  })

  it('reads decimal with only a space, or extra spaces', () => {
    near(parseCoords('  13.7563   100.5018 '), 13.7563, 100.5018)
    near(parseCoords('13.7563,100.5018'), 13.7563, 100.5018)
  })

  it('reads negative decimals', () => {
    near(parseCoords('-33.8688, 151.2093'), -33.8688, 151.2093)
  })

  it('reads degrees-minutes-seconds as Google shows it', () => {
    near(parseCoords(`13°45'22.8"N 100°30'06.4"E`), 13 + 45 / 60 + 22.8 / 3600, 100 + 30 / 60 + 6.4 / 3600)
  })

  it('reads DMS with typographic marks and S/W as negative', () => {
    near(parseCoords('33°52′07.7″S 151°12′33.5″W'), -(33 + 52 / 60 + 7.7 / 3600), -(151 + 12 / 60 + 33.5 / 3600))
  })

  it('reads a Google Maps link with @lat,lng', () => {
    near(parseCoords('https://www.google.com/maps/@13.7563309,100.5017651,17z'), 13.7563309, 100.5017651)
  })

  it('prefers the exact place point !3d!4d over the view @ in a place link', () => {
    near(
      parseCoords('https://www.google.com/maps/place/X/@13.70,100.40,15z/data=!3m1!4b1!4m6!3m5!8m2!3d13.7563!4d100.5018'),
      13.7563, 100.5018,
    )
  })

  it('reads a Google Maps link with q=lat,lng', () => {
    near(parseCoords('https://maps.google.com/?q=13.7563,100.5018'), 13.7563, 100.5018)
  })

  it('rejects text that is not coordinates', () => {
    expect(parseCoords('สวนลุงมี')).toBeNull()
    expect(parseCoords('')).toBeNull()
    expect(parseCoords('13.75')).toBeNull()
  })

  it('rejects values out of range', () => {
    expect(parseCoords('100.5, 13.7')).toBeNull()
    expect(parseCoords('13.7, 200.5')).toBeNull()
  })
})

describe('isShortMapLink', () => {
  it('spots Google short share links, which carry no coordinates', () => {
    expect(isShortMapLink('https://maps.app.goo.gl/AbCd123')).toBe(true)
    expect(isShortMapLink('https://goo.gl/maps/AbCd123')).toBe(true)
    expect(isShortMapLink('13.7, 100.5')).toBe(false)
  })
})

describe('formatCoords', () => {
  it('formats to six decimals like Google', () => {
    expect(formatCoords(13.7563309, 100.5017651)).toBe('13.756331, 100.501765')
  })
})
