import { IUnit } from '../../../domain/types/IUnit'
import CYBORG_COMPUTING_RESEARCH from '../../researches/cyborgs/cyborg-computing-research'
import CYBORG_DEFENSE_ATTACK_RESEARCH from '../../researches/cyborgs/cyborg-defense-attack-research'
import CYBORG_DEFENSE_BUILDING_RESEARCH from '../../researches/cyborgs/cyborg-defense-building-research'
import CYBORG_DEFENSE_HULL_RESEARCH from '../../researches/cyborgs/cyborg-defense-hull-research'
import CYBORG_DEFENSE_SHIELD_RESEARCH from '../../researches/cyborgs/cyborg-defense-shield-research'
import CYBORG_FLEET_ATTACK_RESEARCH from '../../researches/cyborgs/cyborg-fleet-attack-research'
import CYBORG_FLEET_BUILDING_RESEARCH from '../../researches/cyborgs/cyborg-fleet-building-research'
import CYBORG_FLEET_CARGO_RESEARCH from '../../researches/cyborgs/cyborg-fleet-cargo-research'
import CYBORG_FLEET_ENERGY_RESEARCH from '../../researches/cyborgs/cyborg-fleet-energy-research'
import CYBORG_FLEET_HULL_RESEARCH from '../../researches/cyborgs/cyborg-fleet-hull-research'
import CYBORG_FLEET_SHIELD_RESEARCH from '../../researches/cyborgs/cyborg-fleet-shield-research'
import CYBORG_FLEET_SPEED_RESEARCH from '../../researches/cyborgs/cyborg-fleet-speed-research'
import CYBORG_TROOPS_ATTACK_RESEARCH from '../../researches/cyborgs/cyborg-troops-attack-research'
import CYBORG_TROOPS_HEALTH_RESEARCH from '../../researches/cyborgs/cyborg-troops-health-research'
import CYBORG_TROOPS_POPULATION_RESEARCH from '../../researches/cyborgs/cyborg-troops-population-research'
import CYBORG_TROOPS_SHIELD_RESEARCH from '../../researches/cyborgs/cyborg-troops-shield-research'
import CYBORG_TROOPS_TRAINING_RESEARCH from '../../researches/cyborgs/cyborg-troops-training-research'

// Battle Droid (Troop)
const battleDroid: IUnit = {
  name: 'TROOP_CYBORG_BATTLE_DROID_NAME',
  description: 'TROOP_CYBORG_BATTLE_DROID_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 10,
  energyCost: 0,
  buildBaseTime: 30_000,

  stats: {
    attack: 5,
    shield: 1,
    health: 7,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 1, research: CYBORG_TROOPS_ATTACK_RESEARCH },
      { level: 1, research: CYBORG_TROOPS_SHIELD_RESEARCH },
      { level: 1, research: CYBORG_TROOPS_HEALTH_RESEARCH },
      { level: 2, research: CYBORG_TROOPS_POPULATION_RESEARCH },
      { level: 1, research: CYBORG_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Piercer Droid (Troop)
const piercerDroid: IUnit = {
  name: 'TROOP_CYBORG_PIERCER_DROID_NAME',
  description: 'TROOP_CYBORG_PIERCER_DROID_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 25,
  energyCost: 0,
  buildBaseTime: 60_000,

  stats: {
    attack: 7,
    shield: 1,
    health: 7,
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
  isSpecial: false,
  hasShieldPiercing: true,

  requirements: {
    researches: [
      { level: 6, research: CYBORG_TROOPS_ATTACK_RESEARCH },
      { level: 3, research: CYBORG_TROOPS_SHIELD_RESEARCH },
      { level: 5, research: CYBORG_TROOPS_HEALTH_RESEARCH },
      { level: 7, research: CYBORG_TROOPS_POPULATION_RESEARCH },
      { level: 6, research: CYBORG_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Assault Droid (Troop)
const assaultDroid: IUnit = {
  name: 'TROOP_CYBORG_ASSAULT_DROID_NAME',
  description: 'TROOP_CYBORG_ASSAULT_DROID_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 50,
  energyCost: 0,
  buildBaseTime: 90_000,

  stats: {
    attack: 11,
    shield: 2,
    health: 13,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 10, research: CYBORG_TROOPS_ATTACK_RESEARCH },
      { level: 9, research: CYBORG_TROOPS_SHIELD_RESEARCH },
      { level: 11, research: CYBORG_TROOPS_HEALTH_RESEARCH },
      { level: 11, research: CYBORG_TROOPS_POPULATION_RESEARCH },
      { level: 10, research: CYBORG_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Replicant (Troop)
const replicant: IUnit = {
  name: 'TROOP_CYBORG_REPLICANT_NAME',
  description: 'TROOP_CYBORG_REPLICANT_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 280,
  energyCost: 0,
  buildBaseTime: 420_000,

  stats: {
    attack: 34,
    shield: 7,
    health: 38,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 14, research: CYBORG_TROOPS_ATTACK_RESEARCH },
      { level: 13, research: CYBORG_TROOPS_SHIELD_RESEARCH },
      { level: 14, research: CYBORG_TROOPS_HEALTH_RESEARCH },
      { level: 15, research: CYBORG_TROOPS_POPULATION_RESEARCH },
      { level: 13, research: CYBORG_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Unit Zero (Troop Hero)
const unitZeroHero: IUnit = {
  name: 'TROOP_CYBORG_UNIT_ZERO_HERO_NAME',
  description: 'TROOP_CYBORG_UNIT_ZERO_HERO_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 850,
  energyCost: 0,
  buildBaseTime: 360_000,

  stats: {
    attack: 90,
    shield: 30,
    health: 210,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 5, research: CYBORG_TROOPS_ATTACK_RESEARCH },
      { level: 4, research: CYBORG_TROOPS_SHIELD_RESEARCH },
      { level: 5, research: CYBORG_TROOPS_HEALTH_RESEARCH },
      { level: 6, research: CYBORG_TROOPS_POPULATION_RESEARCH },
      { level: 6, research: CYBORG_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_TRAINING_BONUS: 25
  }
}

// The Oracle (Troop Hero)
const oracleHero: IUnit = {
  name: 'TROOP_CYBORG_ORACLE_HERO_NAME',
  description: 'TROOP_CYBORG_ORACLE_HERO_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_600,
  energyCost: 0,
  buildBaseTime: 700_000,

  stats: {
    attack: 190,
    shield: 60,
    health: 620,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 12, research: CYBORG_TROOPS_ATTACK_RESEARCH },
      { level: 10, research: CYBORG_TROOPS_SHIELD_RESEARCH },
      { level: 12, research: CYBORG_TROOPS_HEALTH_RESEARCH },
      { level: 12, research: CYBORG_TROOPS_POPULATION_RESEARCH },
      { level: 11, research: CYBORG_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_POPULATION_BONUS: 15,
    TROOPS_ATTACK_BONUS: 10
  }
}

// Nova, the First Replicant (Troop Hero)
const novaHero: IUnit = {
  name: 'TROOP_CYBORG_NOVA_HERO_NAME',
  description: 'TROOP_CYBORG_NOVA_HERO_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 4_500,
  energyCost: 0,
  buildBaseTime: 1_000_000,

  stats: {
    attack: 270,
    shield: 80,
    health: 860,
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
  isSpecial: false,
  hasShieldPiercing: true,

  requirements: {
    researches: [
      { level: 15, research: CYBORG_TROOPS_ATTACK_RESEARCH },
      { level: 13, research: CYBORG_TROOPS_SHIELD_RESEARCH },
      { level: 15, research: CYBORG_TROOPS_HEALTH_RESEARCH },
      { level: 15, research: CYBORG_TROOPS_POPULATION_RESEARCH },
      { level: 14, research: CYBORG_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_ATTACK_BONUS: 20,
    TROOPS_HEALTH_BONUS: 15
  }
}

// Scout Drone (Probe)
const scoutDrone: IUnit = {
  name: 'SPACESHIP_CYBORG_SCOUT_DRONE_NAME',
  description: 'SPACESHIP_CYBORG_SCOUT_DRONE_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'PROBE',

  resourceCost: 80,
  energyCost: 25,
  buildBaseTime: 60_000,

  stats: {
    attack: 1,
    shield: 0,
    health: 10,
    speed: 10_000,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 1, research: CYBORG_COMPUTING_RESEARCH },
      { level: 1, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 1, research: CYBORG_FLEET_SPEED_RESEARCH },
      { level: 1, research: CYBORG_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Swarm Drone (Star Fighter)
const swarmDrone: IUnit = {
  name: 'SPACESHIP_CYBORG_SWARM_DRONE_NAME',
  description: 'SPACESHIP_CYBORG_SWARM_DRONE_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 36,
  energyCost: 30,
  buildBaseTime: 22_000,

  stats: {
    attack: 46,
    shield: 14,
    health: 125,
    speed: 100,
    cargo: 49,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 1, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 1, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 2, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 2, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 1, research: CYBORG_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Hunter Drone (Star Fighter)
const hunterDrone: IUnit = {
  name: 'SPACESHIP_CYBORG_HUNTER_DRONE_NAME',
  description: 'SPACESHIP_CYBORG_HUNTER_DRONE_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 115,
  energyCost: 69,
  buildBaseTime: 69_000,

  stats: {
    attack: 125,
    shield: 36,
    health: 325,
    speed: 100,
    cargo: 130,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 12, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 11, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 12, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 11, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 11, research: CYBORG_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Exterminator Drone (Star Fighter)
const exterminatorDrone: IUnit = {
  name: 'SPACESHIP_CYBORG_EXTERMINATOR_DRONE_NAME',
  description: 'SPACESHIP_CYBORG_EXTERMINATOR_DRONE_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 370,
  energyCost: 145,
  buildBaseTime: 220_000,

  stats: {
    attack: 300,
    shield: 90,
    health: 810,
    speed: 100,
    cargo: 320,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 14, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 13, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 14, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 13, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 13, research: CYBORG_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Piercer Cruiser (Cruiser)
const piercerCruiser: IUnit = {
  name: 'SPACESHIP_CYBORG_PIERCER_CRUISER_NAME',
  description: 'SPACESHIP_CYBORG_PIERCER_CRUISER_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 575,
  energyCost: 240,
  buildBaseTime: 345_000,

  stats: {
    attack: 285,
    shield: 85,
    health: 760,
    speed: 1_400,
    cargo: 770,
    starFighterCapacity: 0,
    troopsCapacity: 12
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: true,

  requirements: {
    researches: [
      { level: 10, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 8, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 10, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 10, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 10, research: CYBORG_FLEET_BUILDING_RESEARCH },
      { level: 9, research: CYBORG_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Annihilator Cruiser (Cruiser)
const annihilatorCruiser: IUnit = {
  name: 'SPACESHIP_CYBORG_ANNIHILATOR_CRUISER_NAME',
  description: 'SPACESHIP_CYBORG_ANNIHILATOR_CRUISER_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 1_750,
  energyCost: 540,
  buildBaseTime: 1_050_000,

  stats: {
    attack: 740,
    shield: 225,
    health: 2_000,
    speed: 1_400,
    cargo: 2_000,
    starFighterCapacity: 0,
    troopsCapacity: 30
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: true,

  requirements: {
    researches: [
      { level: 13, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 12, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 13, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 13, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 13, research: CYBORG_FLEET_BUILDING_RESEARCH },
      { level: 13, research: CYBORG_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Modular Frigate (Frigate)
const modularFrigate: IUnit = {
  name: 'SPACESHIP_CYBORG_MODULAR_FRIGATE_NAME',
  description: 'SPACESHIP_CYBORG_MODULAR_FRIGATE_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 485,
  energyCost: 225,
  buildBaseTime: 290_000,

  stats: {
    attack: 195,
    shield: 72,
    health: 645,
    speed: 1_000,
    cargo: 355,
    starFighterCapacity: 5,
    troopsCapacity: 12
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 2, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 3, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 3, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 4, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 3, research: CYBORG_FLEET_BUILDING_RESEARCH },
      { level: 3, research: CYBORG_FLEET_SPEED_RESEARCH },
      { level: 3, research: CYBORG_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Assembly Frigate (Frigate)
const assemblyFrigate: IUnit = {
  name: 'SPACESHIP_CYBORG_ASSEMBLY_FRIGATE_NAME',
  description: 'SPACESHIP_CYBORG_ASSEMBLY_FRIGATE_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 1_300,
  energyCost: 540,
  buildBaseTime: 780_000,

  stats: {
    attack: 545,
    shield: 205,
    health: 1_800,
    speed: 1_000,
    cargo: 990,
    starFighterCapacity: 14,
    troopsCapacity: 35
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 10, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 9, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 10, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 11, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 10, research: CYBORG_FLEET_BUILDING_RESEARCH },
      { level: 9, research: CYBORG_FLEET_SPEED_RESEARCH },
      { level: 9, research: CYBORG_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Matrix Frigate (Frigate)
const matrixFrigate: IUnit = {
  name: 'SPACESHIP_CYBORG_MATRIX_FRIGATE_NAME',
  description: 'SPACESHIP_CYBORG_MATRIX_FRIGATE_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 4_800,
  energyCost: 1_500,
  buildBaseTime: 2_900_000,

  stats: {
    attack: 1_750,
    shield: 660,
    health: 5_950,
    speed: 1_000,
    cargo: 3_200,
    starFighterCapacity: 44,
    troopsCapacity: 110
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 13, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 12, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 14, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 14, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 13, research: CYBORG_FLEET_BUILDING_RESEARCH },
      { level: 12, research: CYBORG_FLEET_SPEED_RESEARCH },
      { level: 12, research: CYBORG_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Autonomous Destroyer (Destroyer)
const autonomousDestroyer: IUnit = {
  name: 'SPACESHIP_CYBORG_AUTONOMOUS_DESTROYER_NAME',
  description: 'SPACESHIP_CYBORG_AUTONOMOUS_DESTROYER_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 2_650,
  energyCost: 1_100,
  buildBaseTime: 1_600_000,

  stats: {
    attack: 1_750,
    shield: 530,
    health: 4_750,
    speed: 600,
    cargo: 2_100,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: true,

  requirements: {
    researches: [
      { level: 11, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 9, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 11, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 11, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 11, research: CYBORG_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Omega Destroyer (Destroyer)
const omegaDestroyer: IUnit = {
  name: 'SPACESHIP_CYBORG_OMEGA_DESTROYER_NAME',
  description: 'SPACESHIP_CYBORG_OMEGA_DESTROYER_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 8_650,
  energyCost: 2_700,
  buildBaseTime: 5_200_000,

  stats: {
    attack: 5_000,
    shield: 1_500,
    health: 13_500,
    speed: 600,
    cargo: 5_950,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: true,

  requirements: {
    researches: [
      { level: 14, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 12, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 14, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 14, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 14, research: CYBORG_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Hive Carrier (Carrier)
const hiveCarrier: IUnit = {
  name: 'SPACESHIP_CYBORG_HIVE_CARRIER_NAME',
  description: 'SPACESHIP_CYBORG_HIVE_CARRIER_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 2_150,
  energyCost: 900,
  buildBaseTime: 1_300_000,

  stats: {
    attack: 115,
    shield: 140,
    health: 1_300,
    speed: 800,
    cargo: 4_600,
    starFighterCapacity: 74,
    troopsCapacity: 115
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 7, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 8, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 10, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 11, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 11, research: CYBORG_FLEET_BUILDING_RESEARCH },
      { level: 8, research: CYBORG_FLEET_SPEED_RESEARCH },
      { level: 10, research: CYBORG_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Great Hive (Carrier)
const greatHive: IUnit = {
  name: 'SPACESHIP_CYBORG_GREAT_HIVE_NAME',
  description: 'SPACESHIP_CYBORG_GREAT_HIVE_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 7_700,
  energyCost: 2_400,
  buildBaseTime: 4_600_000,

  stats: {
    attack: 360,
    shield: 435,
    health: 3_900,
    speed: 800,
    cargo: 14_000,
    starFighterCapacity: 230,
    troopsCapacity: 355
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 11, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 13, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 14, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 14, research: CYBORG_FLEET_BUILDING_RESEARCH },
      { level: 12, research: CYBORG_FLEET_SPEED_RESEARCH },
      { level: 13, research: CYBORG_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// War Core (Battle Station)
const warCore: IUnit = {
  name: 'SPACESHIP_CYBORG_WAR_CORE_NAME',
  description: 'SPACESHIP_CYBORG_WAR_CORE_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'BATTLE_STATION',

  resourceCost: 23_000,
  energyCost: 7_200,
  buildBaseTime: 14_000_000,

  stats: {
    attack: 13_500,
    shield: 5_600,
    health: 50_000,
    speed: 300,
    cargo: 6_100,
    starFighterCapacity: 91,
    troopsCapacity: 185
  },

  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 15, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 13, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 15, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 15, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 14, research: CYBORG_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Alpha Link (Carrier Hero)
const alphaLinkHero: IUnit = {
  name: 'SPACESHIP_CYBORG_ALPHA_LINK_HERO_NAME',
  description: 'SPACESHIP_CYBORG_ALPHA_LINK_HERO_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 12_000,
  energyCost: 2_000,
  buildBaseTime: 5_750_000,

  stats: {
    attack: 780,
    shield: 930,
    health: 8_350,
    speed: 800,
    cargo: 30_500,
    starFighterCapacity: 495,
    troopsCapacity: 765
  },

  isHero: true,
  isInvisible: false,
  isOrganic: false,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 11, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 11, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 12, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 11, research: CYBORG_FLEET_BUILDING_RESEARCH },
      { level: 11, research: CYBORG_FLEET_SPEED_RESEARCH },
      { level: 10, research: CYBORG_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_BUILDING_BONUS: 20,
    FLEET_ATTACK_BONUS: 15,
    STEALTH_FLEETS_DETECTION_BONUS: true
  }
}

// Doomsday (Destroyer Hero)
const doomsdayHero: IUnit = {
  name: 'SPACESHIP_CYBORG_DOOMSDAY_HERO_NAME',
  description: 'SPACESHIP_CYBORG_DOOMSDAY_HERO_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 45_000,
  energyCost: 6_000,
  buildBaseTime: 21_500_000,

  stats: {
    attack: 28_000,
    shield: 8_300,
    health: 75_000,
    speed: 600,
    cargo: 33_000,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: true,
  isInvisible: false,
  isOrganic: false,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: true,

  requirements: {
    researches: [
      { level: 15, research: CYBORG_FLEET_ATTACK_RESEARCH },
      { level: 14, research: CYBORG_FLEET_SHIELD_RESEARCH },
      { level: 15, research: CYBORG_FLEET_HULL_RESEARCH },
      { level: 15, research: CYBORG_FLEET_ENERGY_RESEARCH },
      { level: 14, research: CYBORG_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_SHIELD_PIERCING_BONUS: true,
    FLEET_ATTACK_BONUS: 20
  }
}

// Automatic Turret (Ground Defense)
const automaticTurret: IUnit = {
  name: 'DEFENSE_CYBORG_AUTOMATIC_TURRET_NAME',
  description: 'DEFENSE_CYBORG_AUTOMATIC_TURRET_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 160,
  energyCost: 0,
  buildBaseTime: 60_000,

  stats: {
    attack: 42,
    shield: 12,
    health: 110,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 2, research: CYBORG_DEFENSE_ATTACK_RESEARCH },
      { level: 2, research: CYBORG_DEFENSE_SHIELD_RESEARCH },
      { level: 3, research: CYBORG_DEFENSE_HULL_RESEARCH },
      { level: 3, research: CYBORG_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Armored Sentinel (Ground Defense)
const armoredSentinel: IUnit = {
  name: 'DEFENSE_CYBORG_ARMORED_SENTINEL_NAME',
  description: 'DEFENSE_CYBORG_ARMORED_SENTINEL_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 950,
  energyCost: 0,
  buildBaseTime: 350_000,

  stats: {
    attack: 95,
    shield: 40,
    health: 310,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: CYBORG_DEFENSE_ATTACK_RESEARCH },
      { level: 10, research: CYBORG_DEFENSE_SHIELD_RESEARCH },
      { level: 11, research: CYBORG_DEFENSE_HULL_RESEARCH },
      { level: 11, research: CYBORG_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Laser Array (Orbital Defense)
const laserArray: IUnit = {
  name: 'DEFENSE_CYBORG_LASER_ARRAY_NAME',
  description: 'DEFENSE_CYBORG_LASER_ARRAY_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 240,
  energyCost: 0,
  buildBaseTime: 90_000,

  stats: {
    attack: 150,
    shield: 45,
    health: 390,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 2, research: CYBORG_DEFENSE_ATTACK_RESEARCH },
      { level: 2, research: CYBORG_DEFENSE_SHIELD_RESEARCH },
      { level: 3, research: CYBORG_DEFENSE_HULL_RESEARCH },
      { level: 3, research: CYBORG_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Plasma Array (Orbital Defense)
const plasmaArray: IUnit = {
  name: 'DEFENSE_CYBORG_PLASMA_ARRAY_NAME',
  description: 'DEFENSE_CYBORG_PLASMA_ARRAY_DESCRIPTION',

  raceName: 'CYBORGS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 1_200,
  energyCost: 0,
  buildBaseTime: 450_000,

  stats: {
    attack: 680,
    shield: 200,
    health: 1_750,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: CYBORG_DEFENSE_ATTACK_RESEARCH },
      { level: 10, research: CYBORG_DEFENSE_SHIELD_RESEARCH },
      { level: 11, research: CYBORG_DEFENSE_HULL_RESEARCH },
      { level: 11, research: CYBORG_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

const cyborgTroops: IUnit[] = [
  battleDroid,
  piercerDroid,
  assaultDroid,
  replicant,
  unitZeroHero,
  oracleHero,
  novaHero
]

const cyborgSpaceships: IUnit[] = [
  scoutDrone,
  swarmDrone,
  hunterDrone,
  exterminatorDrone,
  piercerCruiser,
  annihilatorCruiser,
  modularFrigate,
  assemblyFrigate,
  matrixFrigate,
  autonomousDestroyer,
  omegaDestroyer,
  hiveCarrier,
  greatHive,
  warCore,
  alphaLinkHero,
  doomsdayHero
]

const cyborgDefenses: IUnit[] = [automaticTurret, armoredSentinel, laserArray, plasmaArray]

const cyborgUnits = [...cyborgTroops, ...cyborgSpaceships, ...cyborgDefenses]

export default cyborgUnits
