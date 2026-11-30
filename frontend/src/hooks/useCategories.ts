import { categoryApi } from '../api/endpoints'
import { useApi } from './useApi'

export function useCategories() {
  const state = useApi(() => categoryApi.list(), [])
  const all = state.data ?? []
  return { ...state, all, active: all.filter((c) => !c.archived) }
}
