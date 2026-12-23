import type { BattleResult } from './resolveBattle'

// Index the resolver's allocation once. Preserve manifest order for seat allocation.
export default function survivorsBySource(stacks: BattleResult['stacks']) {
  const counts = new Map<string, Map<string, number>>()
  for (const { unit, origins } of stacks) {
    for (const { source, alive } of origins) {
      const byUnit = counts.get(source) ?? new Map<string, number>()
      byUnit.set(unit.name, alive)
      counts.set(source, byUnit)
    }
  }

  return function survivors<U extends { name: string }>(entries: { unit: U }[], source: string) {
    const byUnit = counts.get(source)
    return entries.flatMap(({ unit }) => {
      const amount = byUnit?.get(unit.name)
      return amount ? [{ unit, amount }] : []
    })
  }
}
