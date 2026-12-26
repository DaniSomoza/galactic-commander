import { IUnit } from '../../../domain/types/IUnit'

// Spartan-II (Infantry)
const spartanIi: IUnit = {
  name: 'TROOP_SPARTAN_II_NAME',
  description: 'TROOP_SPARTAN_II_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 420,
  energyCost: 0,
  buildBaseTime: 600_000,

  stats: {
    attack: 54,
    shield: 34,
    health: 38,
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

// Master Chief (Hero Infantry)
const masterChiefHero: IUnit = {
  name: 'TROOP_MASTER_CHIEF_HERO_NAME',
  description: 'TROOP_MASTER_CHIEF_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 275,
    shield: 180,
    health: 480,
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
    TROOPS_ATTACK_BONUS: 15,
    TROOPS_SHIELD_BONUS: 15
  }
}

const reachUnits: IUnit[] = [spartanIi, masterChiefHero]

export default reachUnits
