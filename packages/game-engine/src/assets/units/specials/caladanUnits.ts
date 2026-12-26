import { IUnit } from '../../../domain/types/IUnit'

// Atreides Soldier (Infantry)
const atreidesSoldier: IUnit = {
  name: 'TROOP_ATREIDES_SOLDIER_NAME',
  description: 'TROOP_ATREIDES_SOLDIER_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 150,
  energyCost: 0,
  buildBaseTime: 200_000,

  stats: {
    attack: 26,
    shield: 14,
    health: 26,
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

// Ornithopter (Star Fighter)
const ornithopter: IUnit = {
  name: 'SPACESHIP_ORNITHOPTER_NAME',
  description: 'SPACESHIP_ORNITHOPTER_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 260,
  energyCost: 120,
  buildBaseTime: 200_000,

  stats: {
    attack: 230,
    shield: 0,
    health: 600,
    speed: 110,
    cargo: 60,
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

// Lady Jessica (Hero Infantry)
const ladyJessicaHero: IUnit = {
  name: 'TROOP_LADY_JESSICA_HERO_NAME',
  description: 'TROOP_LADY_JESSICA_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 160,
    shield: 90,
    health: 280,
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
    TROOPS_HEALTH_BONUS: 15,
    TROOPS_POPULATION_BONUS: 15
  }
}

const caladanUnits: IUnit[] = [atreidesSoldier, ornithopter, ladyJessicaHero]

export default caladanUnits
