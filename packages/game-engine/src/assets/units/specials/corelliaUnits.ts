import { IUnit } from '../../../domain/types/IUnit'

// Millennium Falcon (Hero Cruiser)
const millenniumFalconHero: IUnit = {
  name: 'SPACESHIP_MILLENNIUM_FALCON_HERO_NAME',
  description: 'SPACESHIP_MILLENNIUM_FALCON_HERO_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 6_000,
  energyCost: 800,
  buildBaseTime: 5_000_000,

  stats: {
    attack: 2_000,
    shield: 1_500,
    health: 3_000,
    speed: 4_000,
    cargo: 5_000,
    starFighterCapacity: 0,
    troopsCapacity: 30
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
    FLEET_SPEED_BONUS: 15,
    FLEET_CARGO_BONUS: 15
  }
}

const corelliaUnits: IUnit[] = [millenniumFalconHero]

export default corelliaUnits
