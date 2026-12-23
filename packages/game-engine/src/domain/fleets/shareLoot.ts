// Largest remainder method. Input order (ascending task id) breaks ties.
export default function shareLoot(stock: number, capacities: number[]) {
  const total = capacities.reduce((sum, capacity) => sum + BigInt(capacity), 0n)
  if (total === 0n) {
    return capacities.map(() => 0)
  }
  const available = BigInt(Math.floor(stock))
  const loot = available < total ? available : total
  // Quota products may exceed Number.MAX_SAFE_INTEGER even for valid fleets.
  const quotas = capacities.map((capacity) => BigInt(capacity) * loot)
  const shares = quotas.map((quota) => Number(quota / total))
  const left = Number(loot) - shares.reduce((sum, share) => sum + share, 0)
  const ranked = quotas
    .map((quota, index) => ({ index, remainder: quota % total }))
    .sort((a, b) => Number(b.remainder - a.remainder))
  for (const { index } of ranked.slice(0, left)) {
    shares[index]++
  }
  return shares
}
