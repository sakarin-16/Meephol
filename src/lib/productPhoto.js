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
