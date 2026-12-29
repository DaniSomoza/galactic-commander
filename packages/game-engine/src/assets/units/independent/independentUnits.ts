import { IUnit } from '../../../domain/types/IUnit'

// Units of the initial garrisons. They have no race, so no player can build them, but the fighters
// can be captured. Their cost only decides the points for destroying them.
const base = {
  energyCost: 0,
  buildBaseTime: 0,

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: []
  },

  specials: [],

  bonus: {}
}

// Militia (Troop)
const militia: IUnit = {
  ...base,
  name: 'TROOP_INDEPENDENT_MILITIA_NAME',
  description: 'TROOP_INDEPENDENT_MILITIA_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 15,

  stats: {
    attack: 5,
    shield: 0,
    health: 10,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  }
}

// Guard (Troop)
const guard: IUnit = {
  ...base,
  name: 'TROOP_INDEPENDENT_GUARD_NAME',
  description: 'TROOP_INDEPENDENT_GUARD_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 30,

  stats: {
    attack: 10,
    shield: 0,
    health: 15,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  }
}

// Mercenary (Troop)
const mercenary: IUnit = {
  ...base,
  name: 'TROOP_INDEPENDENT_MERCENARY_NAME',
  description: 'TROOP_INDEPENDENT_MERCENARY_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 60,

  stats: {
    attack: 15,
    shield: 0,
    health: 20,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  }
}

// Patrol Fighter (Spaceship)
const patrolFighter: IUnit = {
  ...base,
  name: 'SPACESHIP_INDEPENDENT_PATROL_FIGHTER_NAME',
  description: 'SPACESHIP_INDEPENDENT_PATROL_FIGHTER_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  isCapturable: true,

  resourceCost: 60,
  energyCost: 30,

  stats: {
    attack: 40,
    shield: 0,
    health: 120,
    speed: 45,
    cargo: 20,
    starFighterCapacity: 0,
    troopsCapacity: 0
  }
}

// Interceptor (Spaceship)
const interceptor: IUnit = {
  ...base,
  name: 'SPACESHIP_INDEPENDENT_INTERCEPTOR_NAME',
  description: 'SPACESHIP_INDEPENDENT_INTERCEPTOR_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  isCapturable: true,

  resourceCost: 120,
  energyCost: 55,

  stats: {
    attack: 80,
    shield: 10,
    health: 200,
    speed: 50,
    cargo: 40,
    starFighterCapacity: 0,
    troopsCapacity: 0
  }
}

// From the weakest to the strongest: the first ones are more common in the garrisons.
export const independentTroops: IUnit[] = [militia, guard, mercenary]

export const independentFighters: IUnit[] = [patrolFighter, interceptor]

const independentUnits = [...independentTroops, ...independentFighters]

export default independentUnits
