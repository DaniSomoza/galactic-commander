import { IUnit } from '../../../domain/types/IUnit'

// Babylon 5 (Hero Battle Station)
const babylon5Hero: IUnit = {
  name: 'SPACESHIP_BABYLON_5_HERO_NAME',
  description: 'SPACESHIP_BABYLON_5_HERO_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'BATTLE_STATION',

  resourceCost: 45_000,
  energyCost: 8_000,
  buildBaseTime: 36_000_000,

  stats: {
    attack: 14_500,
    shield: 17_000,
    health: 49_000,
    speed: 200,
    cargo: 20_000,
    starFighterCapacity: 300,
    troopsCapacity: 600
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
    MAX_FLEETS_ALLOWED_BONUS: 1,
    FLEET_SHIELD_BONUS: 10,
    RESOURCE_PRODUCTION_BONUS: 10
  }
}

// Londo Mollari (Hero Infantry)
const londoMollariHero: IUnit = {
  name: 'TROOP_LONDO_MOLLARI_HERO_NAME',
  description: 'TROOP_LONDO_MOLLARI_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_500,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 90,
    shield: 60,
    health: 300,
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
    RESOURCE_PRODUCTION_BONUS: 15,
    TROOPS_TRAINING_BONUS: 15
  }
}

const epsilonIiiUnits: IUnit[] = [babylon5Hero, londoMollariHero]

export default epsilonIiiUnits
