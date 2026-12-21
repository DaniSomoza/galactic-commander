import { createStore, delMany, get, keys, set, clear } from 'idb-keyval'
import type { Simulation } from './scenario'

// The index contains only timestamps and winners. Load one full simulation on demand.
export type HistoryKey = [number, string]
export function simulationHistory(account: string) {
  const store = createStore('battles.' + account, 'simulations')
  const list = async () => (await keys<HistoryKey>(store)).reverse()
  return {
    list,
    read: (key: HistoryKey) => get<Simulation>(key, store),
    clear: () => clear(store),
    async add(simulation: Simulation) {
      await set([simulation.time, simulation.result.winner ?? ''], simulation, store)
      const all = await list()
      if (all.length > 10) {
        await delMany(all.slice(10), store)
      }
      return all.slice(0, 10)
    }
  }
}
