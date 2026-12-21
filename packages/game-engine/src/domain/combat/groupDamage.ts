import type { effective } from './combat'

type Unit = ReturnType<typeof effective>
export type Front = { health: number; shield: number }

// Only the front unit may be wounded. Resolve all complete units in one division.
export function applyVolley(
  unit: Unit,
  front: Front,
  count: number,
  power: number,
  piercing: boolean
) {
  const absorbed = piercing ? 0 : Math.min(power, front.shield)
  const damage = Math.min(power - absorbed, front.health)
  front.shield -= absorbed
  front.health -= damage
  if (front.health > 0) {
    return { absorbed, damage, kills: 0, excess: 0 }
  }
  const shield = piercing ? 0 : unit.shield
  const remaining = power - absorbed - damage
  const full = Math.min(count - 1, Math.floor(remaining / (unit.health + shield)))
  const kills = full + 1
  const tail = remaining - full * (unit.health + shield)
  const excess = kills === count ? tail : 0
  const partial = tail - excess
  const blocked = Math.min(shield, partial)
  front.shield = kills === count ? 0 : unit.shield - blocked
  front.health = kills === count ? 0 : unit.health - (partial - blocked)
  return {
    absorbed: absorbed + full * shield + blocked,
    damage: damage + full * unit.health + partial - blocked,
    kills,
    excess
  }
}
