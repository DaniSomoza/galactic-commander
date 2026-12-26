import { IUnit } from '../../../domain/types/IUnit'

// Autobot (Infantry)
const autobot: IUnit = {
  name: 'TROOP_AUTOBOT_NAME',
  description: 'TROOP_AUTOBOT_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 450,
  energyCost: 0,
  buildBaseTime: 650_000,

  stats: {
    attack: 48,
    shield: 25,
    health: 60,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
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

// Optimus Prime (Hero Infantry)
const optimusPrimeHero: IUnit = {
  name: 'TROOP_OPTIMUS_PRIME_HERO_NAME',
  description: 'TROOP_OPTIMUS_PRIME_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_500,
  energyCost: 0,
  buildBaseTime: 1_000_000,

  stats: {
    attack: 260,
    shield: 200,
    health: 680,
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
    TROOPS_HEALTH_BONUS: 15,
    DEFENSES_HULL_BONUS: 10
  }
}

const cybertronUnits: IUnit[] = [autobot, optimusPrimeHero]

export default cybertronUnits
