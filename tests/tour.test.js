import { describe, it, expect } from 'vitest'
import { TOURS, tourFor } from '../src/features/tour/tours.js'
import { placeCard } from '../src/features/tour/place.js'

describe('tours', () => {
  it('has a guide for every main page plus the welcome tour', () => {
    expect(TOURS.map((t) => t.id)).toEqual(['welcome', 'plots', 'stock', 'weigh', 'reports', 'community', 'calendar'])
  })

  it('gives every step a title and an explanation', () => {
    for (const t of TOURS) {
      expect(t.steps.length).toBeGreaterThan(1)
      for (const s of t.steps) {
        expect(s.title.trim()).not.toBe('')
        expect(s.text.trim()).not.toBe('')
      }
    }
  })

  it('finds a tour by id and returns null for an unknown one', () => {
    expect(tourFor('plots').path).toBe('/plots')
    expect(tourFor('nope')).toBeNull()
  })
})

describe('placeCard', () => {
  const vw = 375
  const vh = 812
  const card = { w: 320, h: 180 }

  it('puts the card below a target near the top', () => {
    const r = placeCard({ top: 100, bottom: 150, left: 20, right: 120 }, vw, vh, card)
    expect(r.side).toBe('below')
    expect(r.top).toBe(150 + 14)
  })

  it('puts the card above a target near the bottom', () => {
    const r = placeCard({ top: 700, bottom: 760, left: 20, right: 120 }, vw, vh, card)
    expect(r.side).toBe('above')
    expect(r.top).toBe(700 - 14 - 180)
  })

  it('keeps the card inside the screen edges', () => {
    const r = placeCard({ top: 100, bottom: 150, left: 330, right: 370 }, vw, vh, card)
    expect(r.left).toBe(vw - 320 - 12)
    const l = placeCard({ top: 100, bottom: 150, left: 0, right: 20 }, vw, vh, card)
    expect(l.left).toBe(12)
  })

  it('centres the card when there is no target', () => {
    expect(placeCard(null, vw, vh, card)).toEqual({ side: 'center', top: (vh - 180) / 2, left: (vw - 320) / 2 })
  })

  it('docks the card at the bottom when a tall target leaves no room', () => {
    expect(placeCard({ top: 150, bottom: 700, left: 0, right: 375 }, vw, vh, card)).toMatchObject({ side: 'bottom', top: vh - 180 - 12 })
  })
})
