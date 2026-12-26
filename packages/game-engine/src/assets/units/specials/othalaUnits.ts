import { IUnit } from '../../../domain/types/IUnit'

// O'Neill Battleship (Destroyer)
const oneill: IUnit = {
  name: 'SPACESHIP_ONEILL_NAME',
  description: 'SPACESHIP_ONEILL_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 30_000,
  energyCost: 6_000,
  buildBaseTime: 30_000_000,

  stats: {
    attack: 13_000,
    shield: 22_000,
    health: 18_000,
    speed: 2_200,
    cargo: 5_000,
    starFighterCapacity: 0,
    troopsCapacity: 100
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {}
}

// Thor, Supreme Commander (Hero Infantry)
const thorHero: IUnit = {
  name: 'TROOP_THOR_HERO_NAME',
  description: 'TROOP_THOR_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 1_200_000,

  stats: {
    attack: 80,
    shield: 150,
    health: 200,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: true,
  isInvisible: false,
  isOrganic: false,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {
    FLEET_SHIELD_BONUS: 15,
    FLEET_ATTACK_BONUS: 10
  }
}

const othalaUnits: IUnit[] = [oneill, thorHero]

export default othalaUnits
