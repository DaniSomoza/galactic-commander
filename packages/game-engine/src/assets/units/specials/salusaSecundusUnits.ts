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

const salusaSecundusUnits: IUnit[] = [sardaukar]

export default salusaSecundusUnits
