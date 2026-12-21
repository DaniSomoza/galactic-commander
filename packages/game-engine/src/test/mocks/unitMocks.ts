import PIRATE_TROOPS_ATTACK_RESEARCH from '../../assets/researches/pirates/pirate-troops-attack-research'
import PIRATE_TROOPS_POPULATION_RESEARCH from '../../assets/researches/pirates/pirate-troops-population-research'
import { IUnit } from '../../domain/types/IUnit'

export const testRaceTroopUnit: IUnit = {
  name: 'TROOP_PIRATE_CADET_NAME',
  description: 'TROOP_PIRATE_CADET_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 25,
  energyCost: 0,
  buildBaseTime: 100_000,

  stats: {
    attack: 10,
    shield: 0,
    health: 10,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 2, research: PIRATE_TROOPS_ATTACK_RESEARCH },
      { level: 1, research: PIRATE_TROOPS_POPULATION_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

const BASE_TEST_UNIT_FLAGS = {
  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false
}

export const testRaceProbeUnit: IUnit = {
  name: 'SPACESHIP_PIRATE_RECON_DRONE_NAME',
  description: 'SPACESHIP_PIRATE_RECON_DRONE_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'PROBE',

  resourceCost: 100,
  energyCost: 25,
  buildBaseTime: 100_000,

  stats: {
    attack: 1,
    shield: 0,
    health: 10,
    speed: 10_000,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  ...BASE_TEST_UNIT_FLAGS,

  requirements: {
    researches: []
  },

  specials: [],

  bonus: {}
}

export const testRaceSpaceshipUnit: IUnit = {
  name: 'SPACESHIP_PIRATE_CRUISER_NAME',
  description: 'SPACESHIP_PIRATE_CRUISER_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 1_000,
  energyCost: 50,
  buildBaseTime: 200_000,

  stats: {
    attack: 100,
    shield: 50,
    health: 300,
    speed: 2_000,
    cargo: 1_000,
    starFighterCapacity: 0,
    troopsCapacity: 10
  },

  ...BASE_TEST_UNIT_FLAGS,

  requirements: {
    researches: []
  },

  specials: [],

  bonus: {}
}

export const testRaceDefenseUnit: IUnit = {
  name: 'DEFENSE_PIRATE_LASER_CANNON_NAME',
  description: 'DEFENSE_PIRATE_LASER_CANNON_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 500,
  energyCost: 0,
  buildBaseTime: 100_000,

  stats: {
    attack: 50,
    shield: 50,
    health: 500,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  ...BASE_TEST_UNIT_FLAGS,

  requirements: {
    researches: []
  },

  specials: [],

  bonus: {}
}

export const testInvisibleUnit: IUnit = {
  ...testRaceSpaceshipUnit,
  name: 'SPACESHIP_PIRATE_THE_STELLAR_SPECTRE_HERO_NAME',
  description: 'SPACESHIP_PIRATE_THE_STELLAR_SPECTRE_HERO_DESCRIPTION',
  isInvisible: true
}

const ALL_UNITS_MOCK = [
  testRaceTroopUnit,
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceDefenseUnit,
  testInvisibleUnit
]

export default ALL_UNITS_MOCK
