import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  isSpeechSupported,
  warmVoices,
  speakThai,
  unlockSpeech,
  stopSpeech,
  formatWeightSpeech,
  _resetSpeechState,
} from '../src/lib/speech.js'

describe('speech helper (mobile-safe Thai TTS)', () => {
  let mockSynth
  let spoken

  beforeEach(() => {
    _resetSpeechState()
    spoken = []
    mockSynth = {
      speaking: false,
      pending: false,
      paused: false,
      getVoices: vi.fn(() => [
        { name: 'English', lang: 'en-US', localService: true },
        { name: 'Google Thai', lang: 'th-TH', localService: false },
        { name: 'Kanya', lang: 'th-TH', localService: true },
      ]),
      speak: vi.fn((u) => { spoken.push(u) }),
      cancel: vi.fn(),
      resume: vi.fn(),
      addEventListener: vi.fn(),
    }
    class MockUtterance {
      constructor(text) {
        this.text = text
        this.lang = ''
        this.voice = null
        this.rate = 1
        this.volume = 1
      }
    }
    vi.stubGlobal('window', {
      speechSynthesis: mockSynth,
      SpeechSynthesisUtterance: MockUtterance,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('formats weight cleanly without commas for natural Thai speech', () => {
    expect(formatWeightSpeech(42.5)).toBe('42.5 กิโล')
    expect(formatWeightSpeech(1250.5)).toBe('1250.5 กิโล')
    expect(formatWeightSpeech(38, 'เกรด AB')).toBe('เกรด AB 38 กิโล')
  })

  it('does NOT call cancel() when idle (prevents iOS Safari silent-drop bug)', () => {
    expect(isSpeechSupported()).toBe(true)
    const ok = speakThai('42.5 กิโล')
    expect(ok).toBe(true)
    expect(mockSynth.cancel).not.toHaveBeenCalled()
    expect(mockSynth.speak).toHaveBeenCalledTimes(1)
    expect(spoken[0].text).toBe('42.5 กิโล')
    expect(spoken[0].lang).toBe('th-TH')
    expect(spoken[0].voice?.name).toBe('Kanya')
  })

  it('cancels previous speech only when speaking or pending, and resumes if paused', () => {
    mockSynth.speaking = true
    mockSynth.paused = true
    speakThai('30 กิโล')
    expect(mockSynth.resume).toHaveBeenCalledTimes(1)
    expect(mockSynth.cancel).toHaveBeenCalledTimes(1)
    expect(mockSynth.speak).toHaveBeenCalledTimes(1)
  })

  it('unlockSpeech warms voices and speaks confirmation synchronously', () => {
    const ok = unlockSpeech('เปิดเสียงแล้ว')
    expect(ok).toBe(true)
    expect(mockSynth.addEventListener).toHaveBeenCalledWith('voiceschanged', expect.any(Function))
    expect(spoken[0].text).toBe('เปิดเสียงแล้ว')
  })

  it('stopSpeech cancels only when active', () => {
    stopSpeech()
    expect(mockSynth.cancel).not.toHaveBeenCalled()
    mockSynth.speaking = true
    stopSpeech()
    expect(mockSynth.cancel).toHaveBeenCalledTimes(1)
  })

  it('returns false gracefully when speechSynthesis is unavailable', () => {
    vi.stubGlobal('window', {})
    expect(isSpeechSupported()).toBe(false)
    expect(speakThai('42 กิโล')).toBe(false)
    expect(warmVoices()).toBeNull()
  })
})
