type Entry<U> = { unit: U; amount: number }

export default function mergeUnits<U extends { name: string }>(
  ...groups: Entry<U>[][]
): Entry<U>[] {
  const merged = new Map<string, Entry<U>>()
  for (const group of groups) {
    for (const { unit, amount } of group) {
      const entry = merged.get(unit.name)
      if (entry) {
        entry.amount += amount
      } else {
        merged.set(unit.name, { unit, amount })
      }
    }
  }
  return [...merged.values()].filter((entry) => entry.amount > 0)
}
