import { IUnit } from '../../../domain/types/IUnit'
import FOTOX_COMPUTING_RESEARCH from '../../researches/fotox/fotox-computing-research'
import FOTOX_DEFENSE_ATTACK_RESEARCH from '../../researches/fotox/fotox-defense-attack-research'
import FOTOX_DEFENSE_BUILDING_RESEARCH from '../../researches/fotox/fotox-defense-building-research'
import FOTOX_DEFENSE_HULL_RESEARCH from '../../researches/fotox/fotox-defense-hull-research'
import FOTOX_FLEET_ATTACK_RESEARCH from '../../researches/fotox/fotox-fleet-attack-research'
import FOTOX_FLEET_BUILDING_RESEARCH from '../../researches/fotox/fotox-fleet-building-research'
import FOTOX_FLEET_CARGO_RESEARCH from '../../researches/fotox/fotox-fleet-cargo-research'
import FOTOX_FLEET_ENERGY_RESEARCH from '../../researches/fotox/fotox-fleet-energy-research'
import FOTOX_FLEET_HULL_RESEARCH from '../../researches/fotox/fotox-fleet-hull-research'
import FOTOX_FLEET_SPEED_RESEARCH from '../../researches/fotox/fotox-fleet-speed-research'
import FOTOX_TROOPS_ATTACK_RESEARCH from '../../researches/fotox/fotox-troops-attack-research'
import FOTOX_TROOPS_HEALTH_RESEARCH from '../../researches/fotox/fotox-troops-health-research'
import FOTOX_TROOPS_POPULATION_RESEARCH from '../../researches/fotox/fotox-troops-population-research'
import FOTOX_TROOPS_TRAINING_RESEARCH from '../../researches/fotox/fotox-troops-training-research'

// Fotox Larva (Troop)
const larva: IUnit = {
  name: 'TROOP_FOTOX_LARVA_NAME',
  description: 'TROOP_FOTOX_LARVA_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 35,
  energyCost: 0,
  buildBaseTime: 90_000,

  stats: {
    attack: 13,
    shield: 0,
    health: 17,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 1, research: FOTOX_TROOPS_ATTACK_RESEARCH },
      { level: 1, research: FOTOX_TROOPS_HEALTH_RESEARCH },
      { level: 2, research: FOTOX_TROOPS_POPULATION_RESEARCH },
      { level: 1, research: FOTOX_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Fotox Warrior (Troop)
const warrior: IUnit = {
  name: 'TROOP_FOTOX_WARRIOR_NAME',
  description: 'TROOP_FOTOX_WARRIOR_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 150,
  energyCost: 0,
  buildBaseTime: 220_000,

  stats: {
    attack: 26,
    shield: 0,
    health: 30,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 10, research: FOTOX_TROOPS_ATTACK_RESEARCH },
      { level: 12, research: FOTOX_TROOPS_HEALTH_RESEARCH },
      { level: 10, research: FOTOX_TROOPS_POPULATION_RESEARCH },
      { level: 10, research: FOTOX_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Fotox Titan (Troop)
const titan: IUnit = {
  name: 'TROOP_FOTOX_TITAN_NAME',
  description: 'TROOP_FOTOX_TITAN_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 300,
  energyCost: 0,
  buildBaseTime: 420_000,

  stats: {
    attack: 44,
    shield: 0,
    health: 44,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 14, research: FOTOX_TROOPS_ATTACK_RESEARCH },
      { level: 15, research: FOTOX_TROOPS_HEALTH_RESEARCH },
      { level: 14, research: FOTOX_TROOPS_POPULATION_RESEARCH },
      { level: 13, research: FOTOX_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Xal, the Firstborn (Troop Hero)
const xalHero: IUnit = {
  name: 'TROOP_FOTOX_XAL_HERO_NAME',
  description: 'TROOP_FOTOX_XAL_HERO_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 1_100,
  energyCost: 0,
  buildBaseTime: 500_000,

  stats: {
    attack: 130,
    shield: 0,
    health: 310,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 5, research: FOTOX_TROOPS_ATTACK_RESEARCH },
      { level: 5, research: FOTOX_TROOPS_HEALTH_RESEARCH },
      { level: 6, research: FOTOX_TROOPS_POPULATION_RESEARCH },
      { level: 6, research: FOTOX_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_HEALTH_BONUS: 20
  }
}

// Matriarch Nhea (Troop Hero)
const nheaHero: IUnit = {
  name: 'TROOP_FOTOX_NHEA_HERO_NAME',
  description: 'TROOP_FOTOX_NHEA_HERO_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 210,
    shield: 0,
    health: 760,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 12, research: FOTOX_TROOPS_ATTACK_RESEARCH },
      { level: 13, research: FOTOX_TROOPS_HEALTH_RESEARCH },
      { level: 11, research: FOTOX_TROOPS_POPULATION_RESEARCH },
      { level: 11, research: FOTOX_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_POPULATION_BONUS: 20,
    TROOPS_HEALTH_REGENERATION_BONUS: 10
  }
}

// Wandering Eye (Probe)
const wanderingEye: IUnit = {
  name: 'SPACESHIP_FOTOX_WANDERING_EYE_NAME',
  description: 'SPACESHIP_FOTOX_WANDERING_EYE_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'PROBE',

  resourceCost: 100,
  energyCost: 25,
  buildBaseTime: 90_000,

  stats: {
    attack: 1,
    shield: 0,
    health: 10,
    speed: 9_000,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 1, research: FOTOX_COMPUTING_RESEARCH },
      { level: 1, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 1, research: FOTOX_FLEET_SPEED_RESEARCH },
      { level: 1, research: FOTOX_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Stinger (Star Fighter)
const stinger: IUnit = {
  name: 'SPACESHIP_FOTOX_STINGER_NAME',
  description: 'SPACESHIP_FOTOX_STINGER_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 83,
  energyCost: 55,
  buildBaseTime: 75_000,

  stats: {
    attack: 68,
    shield: 0,
    health: 205,
    speed: 100,
    cargo: 44,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 2, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 2, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 2, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 1, research: FOTOX_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Star Mantis (Star Fighter)
const starMantis: IUnit = {
  name: 'SPACESHIP_FOTOX_STAR_MANTIS_NAME',
  description: 'SPACESHIP_FOTOX_STAR_MANTIS_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 265,
  energyCost: 125,
  buildBaseTime: 240_000,

  stats: {
    attack: 165,
    shield: 0,
    health: 485,
    speed: 100,
    cargo: 110,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 12, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 13, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 11, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 11, research: FOTOX_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Solar Hornet (Star Fighter)
const solarHornet: IUnit = {
  name: 'SPACESHIP_FOTOX_SOLAR_HORNET_NAME',
  description: 'SPACESHIP_FOTOX_SOLAR_HORNET_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 850,
  energyCost: 265,
  buildBaseTime: 765_000,

  stats: {
    attack: 440,
    shield: 0,
    health: 1_350,
    speed: 100,
    cargo: 255,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 14, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 15, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 13, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 13, research: FOTOX_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Star Predator (Cruiser)
const predator: IUnit = {
  name: 'SPACESHIP_FOTOX_PREDATOR_NAME',
  description: 'SPACESHIP_FOTOX_PREDATOR_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 1_300,
  energyCost: 440,
  buildBaseTime: 1_150_000,

  stats: {
    attack: 430,
    shield: 0,
    health: 1_300,
    speed: 1_400,
    cargo: 640,
    starFighterCapacity: 0,
    troopsCapacity: 19
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 10, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 11, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 10, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 10, research: FOTOX_FLEET_BUILDING_RESEARCH },
      { level: 9, research: FOTOX_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Alpha Predator (Cruiser)
const alphaPredator: IUnit = {
  name: 'SPACESHIP_FOTOX_ALPHA_PREDATOR_NAME',
  description: 'SPACESHIP_FOTOX_ALPHA_PREDATOR_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 3_950,
  energyCost: 990,
  buildBaseTime: 3_550_000,

  stats: {
    attack: 1_250,
    shield: 0,
    health: 3_650,
    speed: 1_400,
    cargo: 1_600,
    starFighterCapacity: 0,
    troopsCapacity: 48
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 13, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 14, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 13, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 13, research: FOTOX_FLEET_BUILDING_RESEARCH },
      { level: 13, research: FOTOX_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Star Jellyfish (Frigate)
const starJellyfish: IUnit = {
  name: 'SPACESHIP_FOTOX_STAR_JELLYFISH_NAME',
  description: 'SPACESHIP_FOTOX_STAR_JELLYFISH_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 1_100,
  energyCost: 415,
  buildBaseTime: 990_000,

  stats: {
    attack: 290,
    shield: 0,
    health: 1_100,
    speed: 1_000,
    cargo: 320,
    starFighterCapacity: 9,
    troopsCapacity: 22
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 2, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 3, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 4, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 3, research: FOTOX_FLEET_BUILDING_RESEARCH },
      { level: 3, research: FOTOX_FLEET_SPEED_RESEARCH },
      { level: 3, research: FOTOX_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Star Nautilus (Frigate)
const nautilus: IUnit = {
  name: 'SPACESHIP_FOTOX_NAUTILUS_NAME',
  description: 'SPACESHIP_FOTOX_NAUTILUS_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 2_950,
  energyCost: 990,
  buildBaseTime: 2_650_000,

  stats: {
    attack: 735,
    shield: 0,
    health: 2_700,
    speed: 1_000,
    cargo: 820,
    starFighterCapacity: 23,
    troopsCapacity: 57
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 10, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 11, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 11, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 10, research: FOTOX_FLEET_BUILDING_RESEARCH },
      { level: 9, research: FOTOX_FLEET_SPEED_RESEARCH },
      { level: 9, research: FOTOX_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Star Kraken (Frigate)
const starKraken: IUnit = {
  name: 'SPACESHIP_FOTOX_STAR_KRAKEN_NAME',
  description: 'SPACESHIP_FOTOX_STAR_KRAKEN_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 11_000,
  energyCost: 2_750,
  buildBaseTime: 9_900_000,

  stats: {
    attack: 2_600,
    shield: 0,
    health: 9_650,
    speed: 1_000,
    cargo: 2_550,
    starFighterCapacity: 70,
    troopsCapacity: 175
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 13, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 15, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 14, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 13, research: FOTOX_FLEET_BUILDING_RESEARCH },
      { level: 12, research: FOTOX_FLEET_SPEED_RESEARCH },
      { level: 12, research: FOTOX_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Behemoth (Destroyer)
const behemoth: IUnit = {
  name: 'SPACESHIP_FOTOX_BEHEMOTH_NAME',
  description: 'SPACESHIP_FOTOX_BEHEMOTH_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 6_000,
  energyCost: 2_000,
  buildBaseTime: 5_400_000,

  stats: {
    attack: 2_600,
    shield: 0,
    health: 7_750,
    speed: 600,
    cargo: 1_700,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 12, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 11, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 11, research: FOTOX_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Sun Eater (Destroyer)
const sunEater: IUnit = {
  name: 'SPACESHIP_FOTOX_SUN_EATER_NAME',
  description: 'SPACESHIP_FOTOX_SUN_EATER_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 20_000,
  energyCost: 4_950,
  buildBaseTime: 18_000_000,

  stats: {
    attack: 8_200,
    shield: 0,
    health: 25_000,
    speed: 600,
    cargo: 4_750,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 14, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 15, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 14, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 14, research: FOTOX_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Wandering Nest (Carrier)
const wanderingNest: IUnit = {
  name: 'SPACESHIP_FOTOX_WANDERING_NEST_NAME',
  description: 'SPACESHIP_FOTOX_WANDERING_NEST_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 4_950,
  energyCost: 1_650,
  buildBaseTime: 4_450_000,

  stats: {
    attack: 160,
    shield: 0,
    health: 1_950,
    speed: 800,
    cargo: 3_800,
    starFighterCapacity: 125,
    troopsCapacity: 190
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 7, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 11, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 11, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 11, research: FOTOX_FLEET_BUILDING_RESEARCH },
      { level: 8, research: FOTOX_FLEET_SPEED_RESEARCH },
      { level: 10, research: FOTOX_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Great Nest (Carrier)
const greatNest: IUnit = {
  name: 'SPACESHIP_FOTOX_GREAT_NEST_NAME',
  description: 'SPACESHIP_FOTOX_GREAT_NEST_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 17_500,
  energyCost: 4_400,
  buildBaseTime: 16_000_000,

  stats: {
    attack: 550,
    shield: 0,
    health: 6_600,
    speed: 800,
    cargo: 11_500,
    starFighterCapacity: 365,
    troopsCapacity: 565
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 14, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 14, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 14, research: FOTOX_FLEET_BUILDING_RESEARCH },
      { level: 12, research: FOTOX_FLEET_SPEED_RESEARCH },
      { level: 13, research: FOTOX_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Living World (Battle Station)
const livingWorld: IUnit = {
  name: 'SPACESHIP_FOTOX_LIVING_WORLD_NAME',
  description: 'SPACESHIP_FOTOX_LIVING_WORLD_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'BATTLE_STATION',

  resourceCost: 52_000,
  energyCost: 13_000,
  buildBaseTime: 47_000_000,

  stats: {
    attack: 18_500,
    shield: 0,
    health: 75_000,
    speed: 300,
    cargo: 4_750,
    starFighterCapacity: 145,
    troopsCapacity: 285
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 15, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 16, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 15, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 14, research: FOTOX_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Leviathan (Frigate Hero)
const leviathanHero: IUnit = {
  name: 'SPACESHIP_FOTOX_LEVIATHAN_HERO_NAME',
  description: 'SPACESHIP_FOTOX_LEVIATHAN_HERO_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 20_000,
  energyCost: 3_500,
  buildBaseTime: 14_500_000,

  stats: {
    attack: 5_550,
    shield: 0,
    health: 20_500,
    speed: 1_000,
    cargo: 4_950,
    starFighterCapacity: 135,
    troopsCapacity: 345
  },

  isHero: true,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 12, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 12, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 11, research: FOTOX_FLEET_BUILDING_RESEARCH },
      { level: 11, research: FOTOX_FLEET_SPEED_RESEARCH },
      { level: 10, research: FOTOX_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_HULL_BONUS: 10,
    FLEET_HULL_REGENERATION_BONUS: 10
  }
}

// Living Aurora (Battle Station Hero)
const livingAuroraHero: IUnit = {
  name: 'SPACESHIP_FOTOX_LIVING_AURORA_HERO_NAME',
  description: 'SPACESHIP_FOTOX_LIVING_AURORA_HERO_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'BATTLE_STATION',

  resourceCost: 90_000,
  energyCost: 14_000,
  buildBaseTime: 65_000_000,

  stats: {
    attack: 30_000,
    shield: 0,
    health: 120_000,
    speed: 300,
    cargo: 6_650,
    starFighterCapacity: 200,
    troopsCapacity: 400
  },

  isHero: true,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 15, research: FOTOX_FLEET_ATTACK_RESEARCH },
      { level: 16, research: FOTOX_FLEET_HULL_RESEARCH },
      { level: 15, research: FOTOX_FLEET_ENERGY_RESEARCH },
      { level: 14, research: FOTOX_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_ATTACK_BONUS: 5,
    FLEET_HULL_REGENERATION_BONUS: 10,
    STEALTH_FLEETS_DETECTION_BONUS: true
  }
}

// Venomous Spines (Ground Defense)
const venomousSpines: IUnit = {
  name: 'DEFENSE_FOTOX_VENOMOUS_SPINES_NAME',
  description: 'DEFENSE_FOTOX_VENOMOUS_SPINES_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 180,
  energyCost: 0,
  buildBaseTime: 80_000,

  stats: {
    attack: 42,
    shield: 0,
    health: 130,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 2, research: FOTOX_DEFENSE_ATTACK_RESEARCH },
      { level: 3, research: FOTOX_DEFENSE_HULL_RESEARCH },
      { level: 3, research: FOTOX_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Earth Maw (Ground Defense)
const earthMaw: IUnit = {
  name: 'DEFENSE_FOTOX_EARTH_MAW_NAME',
  description: 'DEFENSE_FOTOX_EARTH_MAW_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 1_100,
  energyCost: 0,
  buildBaseTime: 500_000,

  stats: {
    attack: 105,
    shield: 0,
    health: 370,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: FOTOX_DEFENSE_ATTACK_RESEARCH },
      { level: 12, research: FOTOX_DEFENSE_HULL_RESEARCH },
      { level: 11, research: FOTOX_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Explosive Spores (Orbital Defense)
const explosiveSpores: IUnit = {
  name: 'DEFENSE_FOTOX_EXPLOSIVE_SPORES_NAME',
  description: 'DEFENSE_FOTOX_EXPLOSIVE_SPORES_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 270,
  energyCost: 0,
  buildBaseTime: 120_000,

  stats: {
    attack: 160,
    shield: 0,
    health: 440,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 2, research: FOTOX_DEFENSE_ATTACK_RESEARCH },
      { level: 3, research: FOTOX_DEFENSE_HULL_RESEARCH },
      { level: 3, research: FOTOX_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Solar Flower (Orbital Defense)
const solarFlower: IUnit = {
  name: 'DEFENSE_FOTOX_SOLAR_FLOWER_NAME',
  description: 'DEFENSE_FOTOX_SOLAR_FLOWER_DESCRIPTION',

  raceName: 'FOTOX_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 1_350,
  energyCost: 0,
  buildBaseTime: 600_000,

  stats: {
    attack: 700,
    shield: 0,
    health: 2_000,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: FOTOX_DEFENSE_ATTACK_RESEARCH },
      { level: 12, research: FOTOX_DEFENSE_HULL_RESEARCH },
      { level: 11, research: FOTOX_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

const fotoxTroops: IUnit[] = [larva, warrior, titan, xalHero, nheaHero]

const fotoxSpaceships: IUnit[] = [
  wanderingEye,
  stinger,
  starMantis,
  solarHornet,
  predator,
  alphaPredator,
  starJellyfish,
  nautilus,
  starKraken,
  behemoth,
  sunEater,
  wanderingNest,
  greatNest,
  livingWorld,
  leviathanHero,
  livingAuroraHero
]

const fotoxDefenses: IUnit[] = [venomousSpines, earthMaw, explosiveSpores, solarFlower]

const fotoxUnits = [...fotoxTroops, ...fotoxSpaceships, ...fotoxDefenses]

export default fotoxUnits
