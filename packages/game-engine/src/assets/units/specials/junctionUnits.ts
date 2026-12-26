import { IUnit } from '../../../domain/types/IUnit'

// Guild Heighliner (Carrier)
const heighliner: IUnit = {
  name: 'SPACESHIP_HEIGHLINER_NAME',
  description: 'SPACESHIP_HEIGHLINER_DESCRIPTION',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 80_000,
  energyCost: 4_000,
  buildBaseTime: 259_200_000,

  stats: {
    attack: 50,
    shield: 2_000,
    health: 30_000,
    speed: 6_000,
    cargo: 1_000_000,
    starFighterCapacity: 3_000,
    troopsCapacity: 6_000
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

// Guild Navigator (Hero Infantry)
const guildNavigatorHero: IUnit = {
  name: 'TROOP_GUILD_NAVIGATOR_HERO_NAME',
  description: 'TROOP_GUILD_NAVIGATOR_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 1_200_000,

  stats: {
    attack: 20,
    shield: 50,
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
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {
    FLEET_SPEED_BONUS: 25,
    MAX_FLEETS_ALLOWED_BONUS: 1
  }
}

const junctionUnits: IUnit[] = [heighliner, guildNavigatorHero]

export default junctionUnits
