import { IUnit } from '../../../domain/types/IUnit'

// TIE Fighter (Star Fighter)
const tieFighter: IUnit = {
  name: 'SPACESHIP_TIE_FIGHTER_NAME',
  description: 'SPACESHIP_TIE_FIGHTER_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 60,
  energyCost: 40,
  buildBaseTime: 30_000,

  stats: {
    attack: 90,
    shield: 0,
    health: 130,
    speed: 120,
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

// Star Destroyer (Destroyer)
const starDestroyer: IUnit = {
  name: 'SPACESHIP_STAR_DESTROYER_NAME',
  description: 'SPACESHIP_STAR_DESTROYER_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 40_000,
  energyCost: 9_000,
  buildBaseTime: 44_000_000,

  stats: {
    attack: 20_000,
    shield: 18_000,
    health: 48_000,
    speed: 700,
    cargo: 15_000,
    starFighterCapacity: 150,
    troopsCapacity: 500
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

const kuatUnits: IUnit[] = [tieFighter, starDestroyer]

export default kuatUnits
