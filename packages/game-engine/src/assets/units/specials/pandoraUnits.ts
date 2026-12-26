import { IUnit } from '../../../domain/types/IUnit'

// Na'vi Warrior (Infantry)
const naviWarrior: IUnit = {
  name: 'TROOP_NAVI_WARRIOR_NAME',
  description: 'TROOP_NAVI_WARRIOR_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 130,
  energyCost: 0,
  buildBaseTime: 180_000,

  stats: {
    attack: 28,
    shield: 0,
    health: 36,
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

// Mountain Banshee (Star Fighter)
const mountainBanshee: IUnit = {
  name: 'SPACESHIP_MOUNTAIN_BANSHEE_NAME',
  description: 'SPACESHIP_MOUNTAIN_BANSHEE_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 90,
  energyCost: 50,
  buildBaseTime: 60_000,

  stats: {
    attack: 85,
    shield: 0,
    health: 260,
    speed: 110,
    cargo: 20,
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

// Toruk Makto (Hero Infantry)
const torukMaktoHero: IUnit = {
  name: 'TROOP_TORUK_MAKTO_HERO_NAME',
  description: 'TROOP_TORUK_MAKTO_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_000,
  energyCost: 0,
  buildBaseTime: 800_000,

  stats: {
    attack: 200,
    shield: 0,
    health: 450,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: true,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {
    TROOPS_HEALTH_BONUS: 10,
    FLEET_HULL_BONUS: 10
  }
}

const pandoraUnits: IUnit[] = [naviWarrior, mountainBanshee, torukMaktoHero]

export default pandoraUnits
