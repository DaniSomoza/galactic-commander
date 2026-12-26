import { IUnit } from '../../../domain/types/IUnit'

// Aurora Battleship (Destroyer)
const aurora: IUnit = {
  name: 'SPACESHIP_AURORA_NAME',
  description: 'SPACESHIP_AURORA_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 24_000,
  energyCost: 4_500,
  buildBaseTime: 26_000_000,

  stats: {
    attack: 11_000,
    shield: 9_000,
    health: 22_000,
    speed: 1_200,
    cargo: 8_000,
    starFighterCapacity: 0,
    troopsCapacity: 100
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

const taranisUnits: IUnit[] = [aurora]

export default taranisUnits
