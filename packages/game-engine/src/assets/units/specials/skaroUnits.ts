import { IUnit } from '../../../domain/types/IUnit'

// Dalek (Infantry)
const dalek: IUnit = {
  name: 'TROOP_DALEK_NAME',
  description: 'TROOP_DALEK_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 330,
  energyCost: 0,
  buildBaseTime: 480_000,

  stats: {
    attack: 45,
    shield: 42,
    health: 14,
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
  hasShieldPiercing: true,

  requirements: { researches: [] },

  specials: [],

  bonus: {}
}

const skaroUnits: IUnit[] = [dalek]

export default skaroUnits
