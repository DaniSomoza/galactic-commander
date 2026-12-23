import type { IBonus } from '../types/IBonus'
import type { IUnit } from '../types/IUnit'

export const roles = ['troop', 'fighter', 'cruiser', 'ship', 'orbital', 'ground'] as const
export type Role = (typeof roles)[number]
export type CombatUnit = {
  name: string
  role: Role
  attack: number
  health: number
  shield: number
  cost: number
  airborne: boolean
  organic: boolean
  piercing: boolean
  invisible: boolean
}
export type Force = {
  player: string
  side: string
  surface?: boolean
  source: string
  landing: boolean
  bonuses: IBonus[]
  units: { unit: CombatUnit; amount: number }[]
}
export function combatUnit(
  unit: Pick<
    IUnit,
    | 'name'
    | 'type'
    | 'subtype'
    | 'stats'
    | 'resourceCost'
    | 'isOrganic'
    | 'isAirborne'
    | 'hasShieldPiercing'
    | 'isInvisible'
  >
): CombatUnit {
  const role =
    unit.type === 'DEFENSE'
      ? unit.subtype === 'GROUND_DEFENSE'
        ? 'ground'
        : 'orbital'
      : unit.type === 'TROOP'
        ? 'troop'
        : unit.subtype === 'STAR_FIGHTER'
          ? 'fighter'
          : unit.subtype === 'CRUISER'
            ? 'cruiser'
            : 'ship'
  return {
    name: unit.name,
    role,
    attack: unit.stats.attack,
    health: unit.stats.health,
    shield: unit.stats.shield,
    cost: unit.resourceCost,
    organic: !!unit.isOrganic,
    airborne: !!unit.isAirborne,
    piercing: !!unit.hasShieldPiercing,
    invisible: !!unit.isInvisible
  }
}

export function effective(unit: CombatUnit, bonuses: IBonus[]) {
  const group =
    unit.role === 'troop'
      ? 'TROOPS'
      : unit.role === 'ground' || unit.role === 'orbital'
        ? 'DEFENSES'
        : 'FLEET'
  const bonus = (key: keyof IBonus) => bonuses.reduce((sum, b) => sum + Number(b[key] ?? 0), 0)
  const scale = (value: number, rate: number) => Math.floor((value * Math.max(0, rate)) / 100)
  const organic = group === 'FLEET' && unit.organic
  const health = Math.max(
    1,
    scale(
      unit.health,
      100 + bonus(group === 'TROOPS' ? 'TROOPS_HEALTH_BONUS' : `${group}_HULL_BONUS`)
    )
  )
  const shield = organic ? 0 : scale(unit.shield, 100 + bonus(`${group}_SHIELD_BONUS`))
  return {
    ...unit,
    health,
    shield,
    attack: scale(unit.attack, 100 + bonus(`${group}_ATTACK_BONUS`)),
    piercing: unit.piercing || bonus(`${group}_SHIELD_PIERCING_BONUS`) > 0,
    shieldRecovery: scale(shield, bonus(`${group}_SHIELD_REGENERATION_BONUS`)),
    recovery: scale(
      health,
      organic
        ? bonus('FLEET_HULL_REGENERATION_BONUS')
        : group === 'TROOPS'
          ? bonus('TROOPS_HEALTH_REGENERATION_BONUS')
          : 0
    )
  }
}

const ships: Role[] = ['fighter', 'cruiser', 'ship']
const allShips: Role[] = [...ships, 'orbital']
export const targets: Record<Role, Role[]> = {
  troop: ['troop', 'fighter', 'cruiser', 'ground', 'orbital'],
  fighter: [...allShips, 'troop'],
  cruiser: [...allShips, 'troop'],
  ship: allShips,
  orbital: ships,
  ground: ['troop']
}
