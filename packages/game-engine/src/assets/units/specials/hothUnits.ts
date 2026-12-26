import { IUnit } from '../../../domain/types/IUnit'

// Echo Base Turret (Ground Defense)
const echoBaseTurret: IUnit = {
  name: 'DEFENSE_ECHO_BASE_TURRET_NAME',
  description: 'DEFENSE_ECHO_BASE_TURRET_DESCRIPTION',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 800,
  energyCost: 0,
  buildBaseTime: 400_000,

  stats: {
    attack: 220,
    shield: 100,
    health: 450,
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

// Planetary Ion Cannon (Orbital Defense)
const planetaryIonCannon: IUnit = {
  name: 'DEFENSE_PLANETARY_ION_CANNON_NAME',
  description: 'DEFENSE_PLANETARY_ION_CANNON_DESCRIPTION',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 4_000,
  energyCost: 0,
  buildBaseTime: 2_000_000,

  stats: {
    attack: 3_200,
    shield: 2_000,
    health: 3_800,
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

const hothUnits: IUnit[] = [echoBaseTurret, planetaryIonCannon]

export default hothUnits
