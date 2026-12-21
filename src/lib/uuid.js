// รหัสประจำแถวข้อมูล (UUID v4)
// crypto.randomUUID ใช้ได้เฉพาะ https:// หรือ localhost — เปิดผ่านที่อยู่ Wi-Fi แบบ http:// จะไม่มีให้
// จึงสร้างเองจาก getRandomValues ซึ่งมีทุกที่
export function uuid(c = globalThis.crypto) {
  if (typeof c?.randomUUID === 'function') return c.randomUUID()
  const b = c.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
