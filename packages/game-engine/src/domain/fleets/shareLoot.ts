// Largest remainder method. Input order (ascending task id) breaks ties.
export default function shareLoot(stock: number, capacities: number[]) {
  const total = capacities.reduce((sum, capacity) => sum + BigInt(capacity), 0n)
  if (total === 0n) {
    return capacities.map(() => 0)
  }
  const available = BigInt(Math.floor(stock))
  const loot = available < total ? available : total
  // Quota products may exceed Number.MAX_SAFE_INTEGER even for valid fleets.
  const shares: number[] = []
  const ranked: { index: number; remainder: bigint }[] = []
  let left = Number(loot)
  for (const [index, capacity] of capacities.entries()) {
    const numerator = BigInt(capacity) * loot
    const wholeShare = Number(numerator / total)
    shares.push(wholeShare)
    left -= wholeShare
    ranked.push({ index, remainder: numerator % total })
  }

  // Each leftover unit goes to a different fleet, largest fractional share first.
  ranked.sort((a, b) => Number(b.remainder - a.remainder))
  for (const { index } of ranked.slice(0, left)) {
    shares[index]++
  }
  return shares
}
