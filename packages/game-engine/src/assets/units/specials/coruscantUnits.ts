import { IUnit } from '../../../domain/types/IUnit'

// Jedi Knight (Infantry)
const jediKnight: IUnit = {
  name: 'TROOP_JEDI_KNIGHT_NAME',
  description: 'TROOP_JEDI_KNIGHT_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 600,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 45,
    shield: 40,
    health: 30,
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

// Master Yoda (Hero Infantry)
const yodaHero: IUnit = {
  name: 'TROOP_YODA_HERO_NAME',
  description: 'TROOP_YODA_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 1_200_000,

  stats: {
    attack: 230,
    shield: 250,
    health: 250,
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
    RESEARCH_BONUS: 15,
    TROOPS_SHIELD_BONUS: 15
  }
}

const coruscantUnits: IUnit[] = [jediKnight, yodaHero]

export default coruscantUnits
