// ย่อรูปให้ด้านยาวสุดไม่เกิน maxSide แล้วบันทึกเป็น JPEG
export async function resizeImage(file, maxSide = 1280) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d').drawImage(bmp, 0, 0, w, h)
  bmp.close?.()
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8))
}
