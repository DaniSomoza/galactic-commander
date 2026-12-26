import { IUnit } from '../../../domain/types/IUnit'

// Protoss Zealot (Infantry)
const zealot: IUnit = {
  name: 'TROOP_ZEALOT_NAME',
  description: 'TROOP_ZEALOT_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 230,
  energyCost: 0,
  buildBaseTime: 300_000,

  stats: {
    attack: 36,
    shield: 28,
    health: 20,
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

// Protoss Carrier (Carrier)
const protossCarrier: IUnit = {
  name: 'SPACESHIP_PROTOSS_CARRIER_NAME',
  description: 'SPACESHIP_PROTOSS_CARRIER_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 18_000,
  energyCost: 4_000,
  buildBaseTime: 18_000_000,

  stats: {
    attack: 3_500,
    shield: 4_000,
    health: 4_500,
    speed: 900,
    cargo: 8_000,
    starFighterCapacity: 380,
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

// Artanis (Hero Infantry)
const artanisHero: IUnit = {
  name: 'TROOP_ARTANIS_HERO_NAME',
  description: 'TROOP_ARTANIS_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_500,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 250,
    shield: 220,
    health: 260,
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
    FLEET_SHIELD_REGENERATION_BONUS: 10,
    TROOPS_SHIELD_BONUS: 10
  }
}

const aiurUnits: IUnit[] = [zealot, protossCarrier, artanisHero]

export default aiurUnits
