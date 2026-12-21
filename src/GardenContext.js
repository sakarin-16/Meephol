import { createContext, useContext } from 'react'
export const GardenContext = createContext(null)
export const useGardenId = () => useContext(GardenContext)
