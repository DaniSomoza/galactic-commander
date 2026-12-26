import type { effective } from './combat'
import type { Front } from './groupDamage'

// Organic ships heal as one body: the group recovers a part of all the hull it has lost. The
// wounded ship at the front heals first, and the rest brings back destroyed ships.
// A group without any ship left cannot recover.
export default function regenerateGroup(
  unit: Pick<ReturnType<typeof effective>, 'health' | 'regeneration'>,
  front: Front,
  alive: number,
  initial: number
) {
  if (!alive || !unit.regeneration) {
    return { health: 0, revived: 0 }
  }

  const hull = (alive - 1) * unit.health + front.health
  const lost = initial * unit.health - hull
  const health = Math.floor((lost * unit.regeneration) / 100)
  const regenerated = hull + health
  const survivors = Math.ceil(regenerated / unit.health)
  front.health = regenerated - (survivors - 1) * unit.health

  return { health, revived: survivors - alive }
}
