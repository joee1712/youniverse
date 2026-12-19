import { createContext, useContext } from 'react'
import type { World } from './world'
export const Model = createContext<World | null>(null)
export function useWorld() {
  return useContext(Model)!
}
