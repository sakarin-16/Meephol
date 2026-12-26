import { num } from './format.js'

let cachedThaiVoice = null
let voicesWired = false
let activeUtterance = null

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  )
}

function pickThaiVoice(synth) {
  let list = []
  try {
    list = synth.getVoices?.() || []
  } catch {
    return null
  }
  const thVoices = list.filter((v) => v.lang?.toLowerCase().startsWith('th'))
  if (!thVoices.length) return null
  return (
    thVoices.find((v) => v.localService && v.lang?.toLowerCase() === 'th-th') ||
    thVoices.find((v) => v.localService) ||
    thVoices.find((v) => v.lang?.toLowerCase() === 'th-th') ||
    thVoices[0]
  )
}

export function warmVoices() {
  if (!isSpeechSupported()) return null
  const synth = window.speechSynthesis
  cachedThaiVoice = pickThaiVoice(synth)
  if (!voicesWired) {
    voicesWired = true
    const refresh = () => {
      cachedThaiVoice = pickThaiVoice(synth)
    }
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', refresh)
    } else if ('onvoiceschanged' in synth) {
      synth.onvoiceschanged = refresh
    }
  }
  return cachedThaiVoice
}

export function formatWeightSpeech(netKg, gradeName = '') {
  const cleanNum = num(netKg).replace(/,/g, '')
  const prefix = gradeName ? `${gradeName} ` : ''
  return `${prefix}${cleanNum} กิโล`
}

// พูดข้อความภาษาไทยให้ทำงานได้บน iOS Safari / PWA และ Android Chrome:
// 1) ต้องเรียกแบบ synchronous ภายใน user tap gesture (ก่อน await ใด ๆ)
// 2) ห้ามเรียก synth.cancel() ตอนที่ไม่ได้พูดอยู่ (บั๊ก iOS/Chrome ทำให้เสียงถัดไปเงียบ)
// 3) เก็บ reference ของ utterance กัน Safari GC ตัดเสียงกลางคัน
export function speakThai(text) {
  if (!text || !isSpeechSupported()) return false
  const synth = window.speechSynthesis
  try {
    if (synth.paused) synth.resume()
    if (synth.speaking || synth.pending) synth.cancel()

    const voice = cachedThaiVoice || pickThaiVoice(synth)
    if (voice) cachedThaiVoice = voice

    const u = new window.SpeechSynthesisUtterance(String(text))
    u.lang = voice?.lang || 'th-TH'
    u.rate = 1.0
    u.volume = 1.0
    if (voice) u.voice = voice

    activeUtterance = u
    const clear = () => {
      if (activeUtterance === u) activeUtterance = null
    }
    u.onend = clear
    u.onerror = clear

    synth.speak(u)
    return true
  } catch {
    return false
  }
}

// ปลดล็อก SpeechSynthesis บนมือถือทันทีตอนผู้ใช้แตะเปิดสวิตช์เสียง
export function unlockSpeech(confirmText = 'เปิดเสียงแล้ว') {
  warmVoices()
  return speakThai(confirmText)
}

export function stopSpeech() {
  if (!isSpeechSupported()) return
  const synth = window.speechSynthesis
  try {
    if (synth.speaking || synth.pending) synth.cancel()
  } catch { /* ignore */ }
  activeUtterance = null
}

// สำหรับรีเซ็ตสถานะใน unit test
export function _resetSpeechState() {
  cachedThaiVoice = null
  voicesWired = false
  activeUtterance = null
}
