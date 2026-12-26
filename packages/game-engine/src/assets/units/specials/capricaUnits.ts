import { IUnit } from '../../../domain/types/IUnit'

// Cylon Centurion (Infantry)
const cylonCenturion: IUnit = {
  name: 'TROOP_CYLON_CENTURION_NAME',
  description: 'TROOP_CYLON_CENTURION_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 120,
  energyCost: 0,
  buildBaseTime: 110_000,

  stats: {
    attack: 24,
    shield: 6,
    health: 26,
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

// Cylon Raider (Star Fighter)
const cylonRaider: IUnit = {
  name: 'SPACESHIP_CYLON_RAIDER_NAME',
  description: 'SPACESHIP_CYLON_RAIDER_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 100,
  energyCost: 55,
  buildBaseTime: 45_000,

  stats: {
    attack: 100,
    shield: 10,
    health: 250,
    speed: 100,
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

// Number Six (Hero Infantry)
const numberSixHero: IUnit = {
  name: 'TROOP_NUMBER_SIX_HERO_NAME',
  description: 'TROOP_NUMBER_SIX_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_500,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 150,
    shield: 40,
    health: 350,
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
    STEALTH_FLEETS_DETECTION_BONUS: true,
    FLEET_BUILDING_BONUS: 15
  }
}

const capricaUnits: IUnit[] = [cylonCenturion, cylonRaider, numberSixHero]

export default capricaUnits
