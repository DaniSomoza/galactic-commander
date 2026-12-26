import { IUnit } from '../../../domain/types/IUnit'

// Arachnid Warrior (Infantry)
const arachnid: IUnit = {
  name: 'TROOP_ARACHNID_NAME',
  description: 'TROOP_ARACHNID_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 12,
  energyCost: 0,
  buildBaseTime: 12_000,

  stats: {
    attack: 12,
    shield: 0,
    health: 11,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {}
}

// Plasma Bug (Orbital Defense)
const plasmaBug: IUnit = {
  name: 'DEFENSE_PLASMA_BUG_NAME',
  description: 'DEFENSE_PLASMA_BUG_DESCRIPTION',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 1_000,
  energyCost: 0,
  buildBaseTime: 400_000,

  stats: {
    attack: 900,
    shield: 0,
    health: 1_500,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {}
}

const klendathuUnits: IUnit[] = [arachnid, plasmaBug]

export default klendathuUnits
