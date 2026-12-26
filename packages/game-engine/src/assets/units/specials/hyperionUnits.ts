import { IUnit } from '../../../domain/types/IUnit'

// The Shrike (Hero Infantry)
const shrikeHero: IUnit = {
  name: 'TROOP_SHRIKE_HERO_NAME',
  description: 'TROOP_SHRIKE_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 5_000,
  energyCost: 0,
  buildBaseTime: 1_500_000,

  stats: {
    attack: 600,
    shield: 0,
    health: 900,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: true,
  isInvisible: true,
  isOrganic: false,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: true,

  requirements: { researches: [] },

  specials: [],

  bonus: {
    TROOPS_ATTACK_BONUS: 5
  }
}

const hyperionUnits: IUnit[] = [shrikeHero]

export default hyperionUnits
