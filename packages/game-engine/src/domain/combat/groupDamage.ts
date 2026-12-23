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

  // The old front fell. Count intact units destroyed by the remaining power in bulk.
  const shieldPerUnit = piercing ? 0 : unit.shield
  const powerPerKill = unit.health + shieldPerUnit
  const remainingPower = power - absorbed - damage
  const intactKills = Math.min(count - 1, Math.floor(remainingPower / powerPerKill))
  const kills = 1 + intactKills
  const leftover = remainingPower - intactKills * powerPerKill
  const totalAbsorbed = absorbed + intactKills * shieldPerUnit
  const totalDamage = damage + intactKills * unit.health

  // Only a completely destroyed stack can pass damage to another target.
  if (kills === count) {
    front.shield = 0
    front.health = 0
    return { absorbed: totalAbsorbed, damage: totalDamage, kills, excess: leftover }
  }

  // The first survivor becomes the new front and takes the rest of the volley.
  const blocked = Math.min(shieldPerUnit, leftover)
  front.shield = unit.shield - blocked
  front.health = unit.health - (leftover - blocked)
  return {
    absorbed: totalAbsorbed + blocked,
    damage: totalDamage + leftover - blocked,
    kills,
    excess: 0
  }
}
