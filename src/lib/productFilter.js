const thCollator = new Intl.Collator('th', { numeric: true, sensitivity: 'base' })

/**
 * เรียงรายชื่อสินค้าตามตัวอักษรภาษาไทย/อังกฤษ และเรียงตัวเลขสูตรปุ๋ยอย่างเป็นธรรมชาติ (เช่น 0-52-34, 8-24-24, 13-0-46)
 */
export function sortProductsTh(products = []) {
  return [...products].sort((a, b) => thCollator.compare((a?.name || '').trim(), (b?.name || '').trim()))
}

/**
 * ค้นหาและกรองสินค้าตามคำค้น (รองรับหลายคำแยกด้วยเว้นวรรค ทั้งไทย/อังกฤษ ในชื่อ หมวด และหมายเหตุ)
 * พร้อมเรียงตามตัวอักษรให้อัตโนมัติ
 */
export function filterProducts(products = [], query = '', category = 'ทั้งหมด') {
  const tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean)
  const filtered = products.filter((p) => {
    if (category && category !== 'ทั้งหมด' && (p.category || 'อื่น ๆ') !== category) return false
    if (!tokens.length) return true
    const hay = `${p.name || ''} ${p.category || ''} ${p.note || ''}`.toLowerCase()
    return tokens.every((tk) => hay.includes(tk))
  })
  return sortProductsTh(filtered)
}
