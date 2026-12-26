import { IUnit } from '../../../domain/types/IUnit'

// Fremen (Troop)
const fremen: IUnit = {
  name: 'TROOP_FREMEN_NAME',
  description: 'TROOP_FREMEN_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 200,
  energyCost: 0,
  buildBaseTime: 300_000,

  stats: {
    attack: 50,
    shield: 10,
    health: 45,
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

// Lisan al Gaib (Hero Troop)
const lisanAlGaibHero: IUnit = {
  name: 'TROOP_LISAN_AL_GAIB_HERO_NAME',
  description: 'TROOP_LISAN_AL_GAIB_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 500,
  buildBaseTime: 800_000,

  stats: {
    attack: 280,
    shield: 90,
    health: 900,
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
    TROOPS_ATTACK_BONUS: 40,
    TROOPS_HEALTH_BONUS: 30,
    RESOURCE_PRODUCTION_BONUS: 25
  }
}

// Sandworm (Ground Defense)
const sandworm: IUnit = {
  name: 'DEFENSE_SANDWORM_NAME',
  description: 'DEFENSE_SANDWORM_DESCRIPTION',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 900,
  energyCost: 100,
  buildBaseTime: 150_000,

  stats: {
    attack: 260,
    shield: 40,
    health: 600,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {}
}

const arrakisUnits: IUnit[] = [fremen, lisanAlGaibHero, sandworm]

export default arrakisUnits
