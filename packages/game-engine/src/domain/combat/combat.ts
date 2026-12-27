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
  capturable: boolean
  // the player who fights with it took it from another race
  captured?: boolean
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
// Every organic ship recovers this percentage of the hull lost by its group between rounds.
export const ORGANIC_REGENERATION_RATE = 10

function combatRole(unit: Pick<IUnit, 'type' | 'subtype'>): Role {
  if (unit.type === 'DEFENSE') {
    return unit.subtype === 'GROUND_DEFENSE' ? 'ground' : 'orbital'
  }
  if (unit.type === 'TROOP') {
    return 'troop'
  }
  if (unit.subtype === 'STAR_FIGHTER') {
    return 'fighter'
  }
  if (unit.subtype === 'CRUISER') {
    return 'cruiser'
  }
  return 'ship'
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
    | 'isCapturable'
  >
): CombatUnit {
  const role = combatRole(unit)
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
    invisible: !!unit.isInvisible,
    capturable: !!unit.isCapturable
  }
}

export function effective(unit: CombatUnit, bonuses: IBonus[]) {
  let group: 'TROOPS' | 'DEFENSES' | 'FLEET' = 'FLEET'
  if (unit.role === 'troop') {
    group = 'TROOPS'
  } else if (unit.role === 'ground' || unit.role === 'orbital') {
    group = 'DEFENSES'
  }
  const bonus = (key: keyof IBonus) => bonuses.reduce((sum, b) => sum + Number(b[key] ?? 0), 0)
  const scale = (value: number, rate: number) => Math.floor((value * Math.max(0, rate)) / 100)
  const organic = group === 'FLEET' && unit.organic
  const healthBonus =
    group === 'TROOPS' ? bonus('TROOPS_HEALTH_BONUS') : bonus(`${group}_HULL_BONUS`)
  const health = Math.max(1, scale(unit.health, 100 + healthBonus))
  const recoveryRate = group === 'TROOPS' ? bonus('TROOPS_HEALTH_REGENERATION_BONUS') : 0
  const regeneration = organic
    ? ORGANIC_REGENERATION_RATE + bonus('FLEET_HULL_REGENERATION_BONUS')
    : 0
  const shield = organic ? 0 : scale(unit.shield, 100 + bonus(`${group}_SHIELD_BONUS`))
  return {
    ...unit,
    health,
    shield,
    attack: scale(unit.attack, 100 + bonus(`${group}_ATTACK_BONUS`)),
    piercing: unit.piercing || bonus(`${group}_SHIELD_PIERCING_BONUS`) > 0,
    shieldRecovery: scale(shield, bonus(`${group}_SHIELD_REGENERATION_BONUS`)),
    recovery: scale(health, recoveryRate),
    regeneration: Math.min(100, Math.max(0, regeneration))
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
