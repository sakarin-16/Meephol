// ตรรกะผสานข้อมูลออฟไลน์กับคลาวด์แบบฟังก์ชันล้วน (Last-Write-Wins ตาม updatedAt)

/**
 * เทียบรายการในเครื่องกับบนคลาวด์ด้วย id และ updatedAt
 * - ถ้าตัวบนคลาวด์ใหม่กว่าหรือเท่ากัน (เวลาเท่ากันให้คลาวด์ชนะเพื่อลู่เข้าค่าเดียวกัน) → ดึงลงเครื่อง
 * - ถ้าตัวในเครื่องใหม่กว่า หรือยังไม่มีบนคลาวด์ → ส่งขึ้นคลาวด์
 */
export function mergeRecords(localRows = [], remoteRows = []) {
  const localMap = new Map(localRows.map((r) => [r.id, r]))
  const remoteMap = new Map(remoteRows.map((r) => [r.id, r]))
  const toPutLocal = []
  const toPushRemote = []

  for (const r of remoteRows) {
    const l = localMap.get(r.id)
    if (!l || (r.updatedAt ?? 0) > (l.updatedAt ?? 0)) {
      toPutLocal.push(r)
    } else if ((l.updatedAt ?? 0) > (r.updatedAt ?? 0)) {
      toPushRemote.push(l)
    }
  }

  for (const l of localRows) {
    if (!remoteMap.has(l.id)) {
      toPushRemote.push(l)
    }
  }

  return { toPutLocal, toPushRemote }
}

/**
 * ตัดสินใจว่าจะใช้สวนไหนเมื่อผู้ใช้ล็อกอินครั้งแรกบนเครื่องนี้
 * - ถ้าบนคลาวด์มีสวนอยู่แล้ว และเครื่องนี้มีเพียงสวนเริ่มต้นที่ยังว่างเปล่า (ไม่มีแปลง/งาน/สินค้า/บิล)
 *   ให้สลับไปใช้สวนจากคลาวด์แทน เพื่อไม่ให้สวนเปล่าซ้ำซ้อน
 * - นอกนั้นให้ผสานข้อมูลทั้งสองฝั่งเข้าด้วยกัน (ไม่ลบข้อมูลที่ผู้ใช้จดไว้)
 */
export function chooseSyncStrategy({ localGardens = [], remoteGardens = [], localUserItemCount = 0 }) {
  const activeRemote = remoteGardens.filter((g) => !g.deletedAt)
  const activeLocal = localGardens.filter((g) => !g.deletedAt)

  if (activeRemote.length === 0) {
    return { mode: 'merge', targetGardenId: activeLocal[0]?.id ?? null }
  }

  const remoteIds = new Set(remoteGardens.map((g) => g.id))
  const hasOverlap = activeLocal.some((g) => remoteIds.has(g.id))

  if (!hasOverlap && localUserItemCount === 0 && activeLocal.length <= 1) {
    return { mode: 'adopt-remote', targetGardenId: activeRemote[0].id }
  }

  return { mode: 'merge', targetGardenId: activeRemote[0].id }
}
