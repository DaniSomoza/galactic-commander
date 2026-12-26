import { IUnit } from '../../../domain/types/IUnit'

// Nexus-6 Replicant (Infantry)
const nexus6: IUnit = {
  name: 'TROOP_NEXUS_6_NAME',
  description: 'TROOP_NEXUS_6_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 500,
  energyCost: 0,
  buildBaseTime: 700_000,

  stats: {
    attack: 70,
    shield: 10,
    health: 70,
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

// Roy Batty (Hero Infantry)
const royBattyHero: IUnit = {
  name: 'TROOP_ROY_BATTY_HERO_NAME',
  description: 'TROOP_ROY_BATTY_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 270,
    shield: 60,
    health: 600,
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
    TROOPS_ATTACK_BONUS: 15,
    TROOPS_SHIELD_PIERCING_BONUS: true
  }
}

const tannhauserGateUnits: IUnit[] = [nexus6, royBattyHero]

export default tannhauserGateUnits
