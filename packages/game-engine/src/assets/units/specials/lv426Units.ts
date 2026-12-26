import { IUnit } from '../../../domain/types/IUnit'

// Xenomorph (Infantry)
const xenomorph: IUnit = {
  name: 'TROOP_XENOMORPH_NAME',
  description: 'TROOP_XENOMORPH_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 90,
  energyCost: 0,
  buildBaseTime: 80_000,

  stats: {
    attack: 40,
    shield: 0,
    health: 16,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: true,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: true,

  requirements: { researches: [] },

  specials: [],

  bonus: {}
}

// Xenomorph Queen (Hero Infantry)
const xenomorphQueenHero: IUnit = {
  name: 'TROOP_XENOMORPH_QUEEN_HERO_NAME',
  description: 'TROOP_XENOMORPH_QUEEN_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_500,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 250,
    shield: 0,
    health: 650,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: true,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {
    TROOPS_TRAINING_BONUS: 30
  }
}

const lv426Units: IUnit[] = [xenomorph, xenomorphQueenHero]

export default lv426Units
