import { IUnit } from '../../../domain/types/IUnit'

// Klingon Warrior (Infantry)
const klingonWarrior: IUnit = {
  name: 'TROOP_KLINGON_WARRIOR_NAME',
  description: 'TROOP_KLINGON_WARRIOR_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 140,
  energyCost: 0,
  buildBaseTime: 200_000,

  stats: {
    attack: 32,
    shield: 2,
    health: 30,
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

// Bird of Prey (Frigate)
const birdOfPrey: IUnit = {
  name: 'SPACESHIP_BIRD_OF_PREY_NAME',
  description: 'SPACESHIP_BIRD_OF_PREY_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 3_000,
  energyCost: 900,
  buildBaseTime: 2_700_000,

  stats: {
    attack: 1_500,
    shield: 700,
    health: 2_000,
    speed: 1_500,
    cargo: 1_500,
    starFighterCapacity: 0,
    troopsCapacity: 50
  },

  isHero: false,
  isInvisible: true,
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

// Worf (Hero Infantry)
const worfHero: IUnit = {
  name: 'TROOP_WORF_HERO_NAME',
  description: 'TROOP_WORF_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_200,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 250,
    shield: 20,
    health: 500,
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
    TROOPS_ATTACK_BONUS: 10,
    FLEET_ATTACK_BONUS: 10
  }
}

const qonosUnits: IUnit[] = [klingonWarrior, birdOfPrey, worfHero]

export default qonosUnits
