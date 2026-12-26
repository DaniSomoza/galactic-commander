import { IUnit } from '../../../domain/types/IUnit'

// Wraith Hive Ship (Destroyer)
const hive: IUnit = {
  name: 'SPACESHIP_WRAITH_HIVE_NAME',
  description: 'SPACESHIP_WRAITH_HIVE_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 34_000,
  energyCost: 7_000,
  buildBaseTime: 36_000_000,

  stats: {
    attack: 12_500,
    shield: 0,
    health: 40_000,
    speed: 900,
    cargo: 8_000,
    starFighterCapacity: 200,
    troopsCapacity: 300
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

const athosUnits: IUnit[] = [hive]

export default athosUnits
