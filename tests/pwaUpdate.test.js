import { describe, it, expect } from 'vitest'
import { isUserEditingUi } from '../src/lib/pwaUpdate.js'

describe('isUserEditingUi', () => {
  it('returns false when no dialog is open and focus is on body', () => {
    const doc = {
      querySelector: () => null,
      activeElement: { tagName: 'BODY', isContentEditable: false },
    }
    expect(isUserEditingUi(doc)).toBe(false)
  })

  it('returns true when a sheet or dialog is open', () => {
    const doc = {
      querySelector: (sel) => (sel.includes('.sheet') ? {} : null),
      activeElement: { tagName: 'BODY', isContentEditable: false },
    }
    expect(isUserEditingUi(doc)).toBe(true)
  })

  it('returns true when an input, textarea, select, or contentEditable is focused', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      const doc = {
        querySelector: () => null,
        activeElement: { tagName, isContentEditable: false },
      }
      expect(isUserEditingUi(doc)).toBe(true)
    }
    const editableDoc = {
      querySelector: () => null,
      activeElement: { tagName: 'DIV', isContentEditable: true },
    }
    expect(isUserEditingUi(editableDoc)).toBe(true)
  })
})
