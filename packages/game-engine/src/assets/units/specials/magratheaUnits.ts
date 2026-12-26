import { IUnit } from '../../../domain/types/IUnit'

// Slartibartfast (Hero Infantry)
const slartibartfastHero: IUnit = {
  name: 'TROOP_SLARTIBARTFAST_HERO_NAME',
  description: 'TROOP_SLARTIBARTFAST_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 4_000,
  energyCost: 0,
  buildBaseTime: 1_500_000,

  stats: {
    attack: 10,
    shield: 20,
    health: 150,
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
    EXTRA_PLANETS_BONUS: 2
  }
}

const magratheaUnits: IUnit[] = [slartibartfastHero]

export default magratheaUnits
