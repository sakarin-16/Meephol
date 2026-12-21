import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from './db.js'
import { useGardenId } from '../GardenContext.js'
import { activityCostLines } from '../lib/costs.js'
import { ledgersByProduct } from '../lib/stock.js'

// ทุกตาราง (รวมแถวที่ลบแล้ว) ของสวนนี้ — ฟังก์ชันคำนวณเป็นผู้กรองเอง
const useAll = (table) => {
  const g = useGardenId()
  return useLiveQuery(() => db[table].where({ gardenId: g }).toArray(), [g, table])
}
const live = (rows) => rows?.filter((r) => !r.deletedAt)
// คืน array เดิมจนกว่าข้อมูลจะเปลี่ยน (กัน effect ที่พึ่ง array ทำงานซ้ำทุกครั้งที่ render)
const useLive = (rows) => useMemo(() => live(rows), [rows])

export const useGarden = () => {
  const g = useGardenId()
  return useLiveQuery(() => db.gardens.get(g), [g])
}
export const usePlotsAll = () => useAll('plots')
export const usePlots = () => useLive(usePlotsAll())
export const useProductsAll = () => useAll('products')
export const useProducts = () => useLive(useProductsAll())
export const useMovesAll = () => useAll('stockMoves')
export const useActivitiesAll = () => useAll('activities')
export const useActivities = () => useLive(useActivitiesAll())
export const useActivityTypes = () => {
  const rows = useLive(useAll('activityTypes'))
  return useMemo(() => rows?.slice().sort((a, b) => a.order - b.order), [rows])
}

export function useLedgers() {
  const moves = useMovesAll()
  return useMemo(() => (moves ? ledgersByProduct(moves) : null), [moves])
}

// รายการต้นทุนของทุกงาน (คิดใหม่ทุกครั้งที่ข้อมูลเปลี่ยน)
export function useCostLines() {
  const activities = useActivitiesAll()
  const moves = useMovesAll()
  const products = useProductsAll()
  const plots = usePlotsAll()
  return useMemo(() => {
    if (!activities || !moves || !products || !plots) return null
    return activityCostLines({ activities, moves, products, plots })
  }, [activities, moves, products, plots])
}
