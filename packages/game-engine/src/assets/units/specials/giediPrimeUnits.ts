import { IUnit } from '../../../domain/types/IUnit'

// Harkonnen Soldier (Infantry)
const harkonnenSoldier: IUnit = {
  name: 'TROOP_HARKONNEN_SOLDIER_NAME',
  description: 'TROOP_HARKONNEN_SOLDIER_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 25,
  energyCost: 0,
  buildBaseTime: 25_000,

  stats: {
    attack: 11,
    shield: 2,
    health: 13,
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

// Baron Harkonnen (Hero Infantry)
const baronHarkonnenHero: IUnit = {
  name: 'TROOP_BARON_HARKONNEN_HERO_NAME',
  description: 'TROOP_BARON_HARKONNEN_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_500,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 60,
    shield: 150,
    health: 400,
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
    RESOURCE_PRODUCTION_BONUS: 20,
    TROOPS_TRAINING_BONUS: 10
  }
}

const giediPrimeUnits: IUnit[] = [harkonnenSoldier, baronHarkonnenHero]

export default giediPrimeUnits
