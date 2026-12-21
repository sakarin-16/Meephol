// โลโก้หัวบิลที่ผู้ใช้เลือกเอง: ย่อแล้วเก็บเป็น data URL (PNG เก็บพื้นใสไว้ได้)

export function fitSize(w, h, maxW = 640, maxH = 320) {
  const s = Math.min(1, maxW / w, maxH / h)
  return { w: Math.round(w * s), h: Math.round(h * s) }
}

export async function imageFileToLogo(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('อ่านรูปไม่ได้'))
      i.src = url
    })
    const { w, h } = fitSize(img.naturalWidth, img.naturalHeight)
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d').drawImage(img, 0, 0, w, h)
    return c.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
