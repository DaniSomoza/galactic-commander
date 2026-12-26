import { IUnit } from '../../../domain/types/IUnit'

// D'Kyr Cruiser (Cruiser)
const vulcanCruiser: IUnit = {
  name: 'SPACESHIP_VULCAN_CRUISER_NAME',
  description: 'SPACESHIP_VULCAN_CRUISER_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 2_500,
  energyCost: 700,
  buildBaseTime: 2_400_000,

  stats: {
    attack: 1_150,
    shield: 1_200,
    health: 2_100,
    speed: 2_200,
    cargo: 2_000,
    starFighterCapacity: 0,
    troopsCapacity: 30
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

// Spock (Hero Infantry)
const spockHero: IUnit = {
  name: 'TROOP_SPOCK_HERO_NAME',
  description: 'TROOP_SPOCK_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 120,
    shield: 60,
    health: 300,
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
    RESEARCH_BONUS: 20,
    FLEET_SHIELD_BONUS: 10
  }
}

const vulcanUnits: IUnit[] = [vulcanCruiser, spockHero]

export default vulcanUnits
