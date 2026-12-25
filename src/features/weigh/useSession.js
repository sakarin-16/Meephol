import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db.js'
import { useGardenId } from '../../GardenContext.js'
import { ensureOpenSession } from './session.js'

export function useOpenSession() {
  const gardenId = useGardenId()
  const [id, setId] = useState(null)
  useEffect(() => {
    let alive = true
    setId(null)
    ensureOpenSession(gardenId).then((sid) => { if (alive) setId(sid) })
    return () => { alive = false }
  }, [gardenId])
  const s = useLiveQuery(() => (id ? db.weighSessions.get(id) : undefined), [id])
  // ถ้ารอบนี้ถูกออกบิลหรือถูกลบไปแล้ว (เช่น จากอีกหน้าหรือซิงก์คลาวด์) ให้เปิดรอบใหม่
  useEffect(() => {
    let alive = true
    if (s && (s.status !== 'open' || s.deletedAt)) {
      ensureOpenSession(gardenId).then((sid) => { if (alive) setId(sid) })
    }
    return () => { alive = false }
  }, [s, gardenId])
  return s && s.status === 'open' && !s.deletedAt ? s : null
}
