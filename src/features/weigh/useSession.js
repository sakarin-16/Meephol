import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db.js'
import { useGardenId } from '../../GardenContext.js'
import { ensureOpenSession } from './session.js'

export function useOpenSession() {
  const gardenId = useGardenId()
  const [id, setId] = useState(null)
  useEffect(() => {
    ensureOpenSession(gardenId).then(setId)
  }, [gardenId])
  const s = useLiveQuery(() => (id ? db.weighSessions.get(id) : undefined), [id])
  // ถ้ารอบนี้ถูกออกบิลไปแล้ว (เช่น จากอีกหน้า) ให้เปิดรอบใหม่
  useEffect(() => {
    if (s && s.status !== 'open') ensureOpenSession(gardenId).then(setId)
  }, [s, gardenId])
  return s && s.status === 'open' ? s : null
}
