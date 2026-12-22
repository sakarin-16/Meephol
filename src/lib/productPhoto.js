// รูปสินค้าในสต็อก: ย่อด้านยาวไม่เกิน 640px แปลงเป็น JPEG data URL ขนาดเบา ใช้ได้ออฟไลน์และซิงก์ขึ้นคลาวด์ได้ทันที

export function fitPhotoSize(w, h, maxSide = 640) {
  const s = Math.min(1, maxSide / Math.max(w || 1, h || 1))
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) }
}

export async function imageFileToProductPhoto(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('อ่านรูปไม่ได้ กรุณาลองเลือกรูปอื่น'))
      i.src = url
    })
    const { w, h } = fitPhotoSize(img.naturalWidth, img.naturalHeight, 640)
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return c.toDataURL('image/jpeg', 0.78)
  } finally {
    URL.revokeObjectURL(url)
  }
}

// รูปโปรไฟล์: ครอปเป็นสี่เหลี่ยมจัตุรัสตรงกลางขนาด 240×240 px น้ำหนักเบา (~10–20 KB)
export async function imageFileToAvatar(file, size = 240) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('อ่านรูปไม่ได้ กรุณาลองเลือกรูปอื่น'))
      i.src = url
    })
    const sw = img.naturalWidth
    const sh = img.naturalHeight
    const side = Math.min(sw, sh)
    const sx = Math.floor((sw - side) / 2)
    const sy = Math.floor((sh - side) / 2)
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
    return c.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(url)
  }
}
