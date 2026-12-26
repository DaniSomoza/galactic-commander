import { IUnit } from '../../../domain/types/IUnit'

// Nuclear Force Field (Orbital Defense)
const terminusForceField: IUnit = {
  name: 'DEFENSE_TERMINUS_FORCE_FIELD_NAME',
  description: 'DEFENSE_TERMINUS_FORCE_FIELD_DESCRIPTION',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 2_500,
  energyCost: 0,
  buildBaseTime: 1_200_000,

  stats: {
    attack: 700,
    shield: 7_000,
    health: 1_500,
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

// Hari Seldon (Hero Infantry)
const hariSeldonHero: IUnit = {
  name: 'TROOP_HARI_SELDON_HERO_NAME',
  description: 'TROOP_HARI_SELDON_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 1_200_000,

  stats: {
    attack: 1,
    shield: 50,
    health: 100,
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
    RESEARCH_BONUS: 25,
    RESOURCE_PRODUCTION_BONUS: 10
  }
}

const terminusUnits: IUnit[] = [terminusForceField, hariSeldonHero]

export default terminusUnits
