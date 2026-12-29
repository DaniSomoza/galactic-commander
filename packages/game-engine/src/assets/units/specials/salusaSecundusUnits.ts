import { IUnit } from '../../../domain/types/IUnit'

// Sardaukar (Infantry)
const sardaukar: IUnit = {
  name: 'TROOP_SARDAUKAR_NAME',
  description: 'TROOP_SARDAUKAR_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 260,
  energyCost: 0,
  buildBaseTime: 320_000,

  stats: {
    attack: 44,
    shield: 12,
    health: 42,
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

// Duncan Idaho (Hero Infantry)
const duncanIdahoHero: IUnit = {
  name: 'TROOP_DUNCAN_IDAHO_HERO_NAME',
  description: 'TROOP_DUNCAN_IDAHO_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 280,
    shield: 60,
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
    TROOPS_ATTACK_BONUS: 20,
    TROOPS_TRAINING_BONUS: 10
  }
}

const salusaSecundusUnits: IUnit[] = [sardaukar, duncanIdahoHero]

export default salusaSecundusUnits
