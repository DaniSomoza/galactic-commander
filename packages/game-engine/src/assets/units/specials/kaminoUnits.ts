import { IUnit } from '../../../domain/types/IUnit'

// Clone Trooper (Infantry)
const cloneTrooper: IUnit = {
  name: 'TROOP_CLONE_TROOPER_NAME',
  description: 'TROOP_CLONE_TROOPER_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 110,
  energyCost: 0,
  buildBaseTime: 60_000,

  stats: {
    attack: 22,
    shield: 7,
    health: 23,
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

// Boba Fett (Hero Infantry)
const bobaFettHero: IUnit = {
  name: 'TROOP_BOBA_FETT_HERO_NAME',
  description: 'TROOP_BOBA_FETT_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 200,
    shield: 60,
    health: 380,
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
    TROOPS_ATTACK_BONUS: 10,
    TROOPS_TRAINING_BONUS: 20
  }
}

const kaminoUnits: IUnit[] = [cloneTrooper, bobaFettHero]

export default kaminoUnits
