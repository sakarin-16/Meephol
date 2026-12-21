import { useMemo } from 'react'
import { useActivities, useActivityTypes, useCostLines, useMovesAll, usePlotsAll, useProductsAll } from '../../db/hooks.js'
import { buildSummaries } from './summary.js'

export function useSummaries() {
  const activities = useActivities()
  const types = useActivityTypes()
  const plotsAll = usePlotsAll()
  const moves = useMovesAll()
  const products = useProductsAll()
  const lines = useCostLines()
  return useMemo(() => {
    if (!activities || !types || !plotsAll || !moves || !products || !lines) return null
    return buildSummaries({ activities, types, plotsAll, moves, products, lines })
      .sort((a, b) => (a.activity.date === b.activity.date ? b.activity.createdAt - a.activity.createdAt : a.activity.date < b.activity.date ? 1 : -1))
  }, [activities, types, plotsAll, moves, products, lines])
}
