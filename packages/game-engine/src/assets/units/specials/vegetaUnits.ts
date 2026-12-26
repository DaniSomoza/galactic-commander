import { IUnit } from '../../../domain/types/IUnit'

// Saiyan Warrior (Infantry)
const saiyan: IUnit = {
  name: 'TROOP_SAIYAN_NAME',
  description: 'TROOP_SAIYAN_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 320,
  energyCost: 0,
  buildBaseTime: 400_000,

  stats: {
    attack: 68,
    shield: 0,
    health: 50,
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

// Prince Vegeta (Hero Infantry)
const princeVegetaHero: IUnit = {
  name: 'TROOP_PRINCE_VEGETA_HERO_NAME',
  description: 'TROOP_PRINCE_VEGETA_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 270,
    shield: 60,
    health: 550,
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
  hasShieldPiercing: true,

  requirements: { researches: [] },

  specials: [],

  bonus: {
    TROOPS_ATTACK_BONUS: 25,
    TROOPS_HEALTH_BONUS: 10
  }
}

const vegetaUnits: IUnit[] = [saiyan, princeVegetaHero]

export default vegetaUnits
