import { IUnit } from '../../../domain/types/IUnit'
import HUMAN_COMPUTING_RESEARCH from '../../researches/humans/human-computing-research'
import HUMAN_DEFENSE_ATTACK_RESEARCH from '../../researches/humans/human-defense-attack-research'
import HUMAN_DEFENSE_BUILDING_RESEARCH from '../../researches/humans/human-defense-building-research'
import HUMAN_DEFENSE_HULL_RESEARCH from '../../researches/humans/human-defense-hull-research'
import HUMAN_DEFENSE_SHIELD_RESEARCH from '../../researches/humans/human-defense-shield-research'
import HUMAN_FLEET_ATTACK_RESEARCH from '../../researches/humans/human-fleet-attack-research'
import HUMAN_FLEET_BUILDING_RESEARCH from '../../researches/humans/human-fleet-building-research'
import HUMAN_FLEET_CARGO_RESEARCH from '../../researches/humans/human-fleet-cargo-research'
import HUMAN_FLEET_ENERGY_RESEARCH from '../../researches/humans/human-fleet-energy-research'
import HUMAN_FLEET_HULL_RESEARCH from '../../researches/humans/human-fleet-hull-research'
import HUMAN_FLEET_SHIELD_RESEARCH from '../../researches/humans/human-fleet-shield-research'
import HUMAN_FLEET_SPEED_RESEARCH from '../../researches/humans/human-fleet-speed-research'
import HUMAN_TROOPS_ATTACK_RESEARCH from '../../researches/humans/human-troops-attack-research'
import HUMAN_TROOPS_HEALTH_RESEARCH from '../../researches/humans/human-troops-health-research'
import HUMAN_TROOPS_POPULATION_RESEARCH from '../../researches/humans/human-troops-population-research'
import HUMAN_TROOPS_SHIELD_RESEARCH from '../../researches/humans/human-troops-shield-research'
import HUMAN_TROOPS_TRAINING_RESEARCH from '../../researches/humans/human-troops-training-research'

// Imperial Recruit (Troop)
const imperialRecruit: IUnit = {
  name: 'TROOP_HUMAN_IMPERIAL_RECRUIT_NAME',
  description: 'TROOP_HUMAN_IMPERIAL_RECRUIT_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 20,
  energyCost: 0,
  buildBaseTime: 70_000,

  stats: {
    attack: 8,
    shield: 2,
    health: 10,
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
      { level: 1, research: HUMAN_TROOPS_ATTACK_RESEARCH },
      { level: 1, research: HUMAN_TROOPS_SHIELD_RESEARCH },
      { level: 1, research: HUMAN_TROOPS_HEALTH_RESEARCH },
      { level: 2, research: HUMAN_TROOPS_POPULATION_RESEARCH },
      { level: 1, research: HUMAN_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Infantry (Troop)
const imperialInfantry: IUnit = {
  name: 'TROOP_HUMAN_IMPERIAL_INFANTRY_NAME',
  description: 'TROOP_HUMAN_IMPERIAL_INFANTRY_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 100,
  energyCost: 0,
  buildBaseTime: 180_000,

  stats: {
    attack: 17,
    shield: 6,
    health: 20,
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
      { level: 10, research: HUMAN_TROOPS_ATTACK_RESEARCH },
      { level: 10, research: HUMAN_TROOPS_SHIELD_RESEARCH },
      { level: 11, research: HUMAN_TROOPS_HEALTH_RESEARCH },
      { level: 10, research: HUMAN_TROOPS_POPULATION_RESEARCH },
      { level: 10, research: HUMAN_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Paratroopers (Troop)
const imperialParatroopers: IUnit = {
  name: 'TROOP_HUMAN_IMPERIAL_PARATROOPERS_NAME',
  description: 'TROOP_HUMAN_IMPERIAL_PARATROOPERS_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 150,
  energyCost: 0,
  buildBaseTime: 250_000,

  stats: {
    attack: 20,
    shield: 5,
    health: 19,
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
  isAirborne: true,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 12, research: HUMAN_TROOPS_ATTACK_RESEARCH },
      { level: 11, research: HUMAN_TROOPS_SHIELD_RESEARCH },
      { level: 12, research: HUMAN_TROOPS_HEALTH_RESEARCH },
      { level: 12, research: HUMAN_TROOPS_POPULATION_RESEARCH },
      { level: 13, research: HUMAN_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Heavy Infantry (Troop)
const imperialHeavyInfantry: IUnit = {
  name: 'TROOP_HUMAN_IMPERIAL_HEAVY_INFANTRY_NAME',
  description: 'TROOP_HUMAN_IMPERIAL_HEAVY_INFANTRY_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 250,
  energyCost: 0,
  buildBaseTime: 400_000,

  stats: {
    attack: 34,
    shield: 9,
    health: 37,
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
      { level: 14, research: HUMAN_TROOPS_ATTACK_RESEARCH },
      { level: 14, research: HUMAN_TROOPS_SHIELD_RESEARCH },
      { level: 14, research: HUMAN_TROOPS_HEALTH_RESEARCH },
      { level: 14, research: HUMAN_TROOPS_POPULATION_RESEARCH },
      { level: 13, research: HUMAN_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Captain Aurelio Kane (Troop Hero)
const aurelioKaneHero: IUnit = {
  name: 'TROOP_HUMAN_AURELIO_KANE_HERO_NAME',
  description: 'TROOP_HUMAN_AURELIO_KANE_HERO_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 1_000,
  energyCost: 0,
  buildBaseTime: 480_000,

  stats: {
    attack: 110,
    shield: 50,
    health: 240,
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
      { level: 5, research: HUMAN_TROOPS_ATTACK_RESEARCH },
      { level: 4, research: HUMAN_TROOPS_SHIELD_RESEARCH },
      { level: 5, research: HUMAN_TROOPS_HEALTH_RESEARCH },
      { level: 6, research: HUMAN_TROOPS_POPULATION_RESEARCH },
      { level: 6, research: HUMAN_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_TRAINING_BONUS: 20,
    TROOPS_HEALTH_BONUS: 10
  }
}

// Captain Marcus Varn (Troop Hero)
const marcusVarnHero: IUnit = {
  name: 'TROOP_HUMAN_MARCUS_VARN_HERO_NAME',
  description: 'TROOP_HUMAN_MARCUS_VARN_HERO_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 220,
    shield: 80,
    health: 650,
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
  isAirborne: true,
  isSpecial: false,
  hasShieldPiercing: true,

  requirements: {
    researches: [
      { level: 12, research: HUMAN_TROOPS_ATTACK_RESEARCH },
      { level: 11, research: HUMAN_TROOPS_SHIELD_RESEARCH },
      { level: 12, research: HUMAN_TROOPS_HEALTH_RESEARCH },
      { level: 11, research: HUMAN_TROOPS_POPULATION_RESEARCH },
      { level: 11, research: HUMAN_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_ATTACK_BONUS: 20,
    TROOPS_HEALTH_BONUS: 10
  }
}

// Imperial Probe (Spaceship)
const imperialProbe: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_PROBE_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_PROBE_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'PROBE',

  resourceCost: 100,
  energyCost: 25,
  buildBaseTime: 90_000,

  stats: {
    attack: 1,
    shield: 0,
    health: 10,
    speed: 8_000,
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
      { level: 1, research: HUMAN_COMPUTING_RESEARCH },
      { level: 1, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 1, research: HUMAN_FLEET_SPEED_RESEARCH },
      { level: 1, research: HUMAN_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Fighter (Spaceship)
const imperialFighter: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_FIGHTER_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_FIGHTER_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 75,
  energyCost: 50,
  buildBaseTime: 75_000,

  stats: {
    attack: 70,
    shield: 30,
    health: 210,
    speed: 80,
    cargo: 50,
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
      { level: 1, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 1, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 2, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 2, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 1, research: HUMAN_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Frigate (Spaceship)
const imperialFrigate: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_FRIGATE_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_FRIGATE_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 1_000,
  energyCost: 375,
  buildBaseTime: 1_000_000,

  stats: {
    attack: 350,
    shield: 300,
    health: 1_000,
    speed: 800,
    cargo: 500,
    starFighterCapacity: 10,
    troopsCapacity: 25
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
      { level: 2, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 3, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 3, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 4, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 3, research: HUMAN_FLEET_SPEED_RESEARCH },
      { level: 3, research: HUMAN_FLEET_CARGO_RESEARCH },
      { level: 3, research: HUMAN_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Assault Fighter (Star Fighter)
const imperialAssaultFighter: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_ASSAULT_FIGHTER_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_ASSAULT_FIGHTER_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 240,
  energyCost: 115,
  buildBaseTime: 240_000,

  stats: {
    attack: 200,
    shield: 90,
    health: 480,
    speed: 80,
    cargo: 100,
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
      { level: 12, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 12, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 12, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 11, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 11, research: HUMAN_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Eagle Fighter (Star Fighter)
const imperialEagleFighter: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_EAGLE_FIGHTER_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_EAGLE_FIGHTER_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 770,
  energyCost: 240,
  buildBaseTime: 770_000,

  stats: {
    attack: 490,
    shield: 370,
    health: 1_100,
    speed: 80,
    cargo: 525,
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
      { level: 14, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 14, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 14, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 13, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 13, research: HUMAN_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Cruiser (Cruiser)
const imperialCruiser: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_CRUISER_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_CRUISER_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 1_200,
  energyCost: 400,
  buildBaseTime: 1_200_000,

  stats: {
    attack: 525,
    shield: 390,
    health: 1_150,
    speed: 1_120,
    cargo: 1_300,
    starFighterCapacity: 0,
    troopsCapacity: 19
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
      { level: 10, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 9, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 10, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 10, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 10, research: HUMAN_FLEET_BUILDING_RESEARCH },
      { level: 9, research: HUMAN_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Heavy Cruiser (Cruiser)
const imperialHeavyCruiser: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_HEAVY_CRUISER_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_HEAVY_CRUISER_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 3_600,
  energyCost: 900,
  buildBaseTime: 3_600_000,

  stats: {
    attack: 1_400,
    shield: 1_100,
    health: 3_250,
    speed: 1_120,
    cargo: 3_500,
    starFighterCapacity: 0,
    troopsCapacity: 52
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
      { level: 13, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 13, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 13, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 13, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 13, research: HUMAN_FLEET_BUILDING_RESEARCH },
      { level: 13, research: HUMAN_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial War Frigate (Frigate)
const imperialWarFrigate: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_WAR_FRIGATE_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_WAR_FRIGATE_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 2_700,
  energyCost: 900,
  buildBaseTime: 2_700_000,

  stats: {
    attack: 905,
    shield: 840,
    health: 2_500,
    speed: 800,
    cargo: 1_650,
    starFighterCapacity: 23,
    troopsCapacity: 57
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
      { level: 10, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 10, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 10, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 11, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 10, research: HUMAN_FLEET_BUILDING_RESEARCH },
      { level: 9, research: HUMAN_FLEET_SPEED_RESEARCH },
      { level: 9, research: HUMAN_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Grand Frigate (Frigate)
const imperialGrandFrigate: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_GRAND_FRIGATE_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_GRAND_FRIGATE_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 10_000,
  energyCost: 2_500,
  buildBaseTime: 10_000_000,

  stats: {
    attack: 3_050,
    shield: 2_800,
    health: 8_450,
    speed: 800,
    cargo: 5_500,
    starFighterCapacity: 76,
    troopsCapacity: 195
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
      { level: 13, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 13, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 14, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 14, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 13, research: HUMAN_FLEET_BUILDING_RESEARCH },
      { level: 12, research: HUMAN_FLEET_SPEED_RESEARCH },
      { level: 12, research: HUMAN_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Destroyer (Destroyer)
const imperialDestroyer: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_DESTROYER_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_DESTROYER_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 5_400,
  energyCost: 1_800,
  buildBaseTime: 5_400_000,

  stats: {
    attack: 3_200,
    shield: 2_400,
    health: 7_150,
    speed: 480,
    cargo: 3_400,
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
      { level: 11, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 10, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 11, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 11, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 11, research: HUMAN_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Colossus (Destroyer)
const imperialColossus: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_COLOSSUS_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_COLOSSUS_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 18_000,
  energyCost: 4_500,
  buildBaseTime: 18_000_000,

  stats: {
    attack: 9_600,
    shield: 7_250,
    health: 21_500,
    speed: 480,
    cargo: 10_500,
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
      { level: 14, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 13, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 14, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 14, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 14, research: HUMAN_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Carrier (Carrier)
const imperialCarrier: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_CARRIER_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_CARRIER_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 4_500,
  energyCost: 1_500,
  buildBaseTime: 4_500_000,

  stats: {
    attack: 195,
    shield: 575,
    health: 1_750,
    speed: 640,
    cargo: 7_600,
    starFighterCapacity: 125,
    troopsCapacity: 190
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
      { level: 7, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 9, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 10, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 11, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 11, research: HUMAN_FLEET_BUILDING_RESEARCH },
      { level: 8, research: HUMAN_FLEET_SPEED_RESEARCH },
      { level: 10, research: HUMAN_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Grand Carrier (Carrier)
const imperialGrandCarrier: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_GRAND_CARRIER_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_GRAND_CARRIER_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 16_000,
  energyCost: 4_000,
  buildBaseTime: 16_000_000,

  stats: {
    attack: 625,
    shield: 1_850,
    health: 5_600,
    speed: 640,
    cargo: 24_500,
    starFighterCapacity: 400,
    troopsCapacity: 615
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
      { level: 11, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 12, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 13, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 14, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 14, research: HUMAN_FLEET_BUILDING_RESEARCH },
      { level: 12, research: HUMAN_FLEET_SPEED_RESEARCH },
      { level: 13, research: HUMAN_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Star Fortress (Battle Station)
const imperialStarFortress: IUnit = {
  name: 'SPACESHIP_HUMAN_IMPERIAL_STAR_FORTRESS_NAME',
  description: 'SPACESHIP_HUMAN_IMPERIAL_STAR_FORTRESS_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'BATTLE_STATION',

  resourceCost: 48_000,
  energyCost: 12_000,
  buildBaseTime: 48_000_000,

  stats: {
    attack: 23_500,
    shield: 24_000,
    health: 71_500,
    speed: 240,
    cargo: 10_500,
    starFighterCapacity: 160,
    troopsCapacity: 315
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
      { level: 15, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 14, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 15, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 15, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 14, research: HUMAN_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Aquila (Frigate Hero)
const aquilaHero: IUnit = {
  name: 'SPACESHIP_HUMAN_AQUILA_HERO_NAME',
  description: 'SPACESHIP_HUMAN_AQUILA_HERO_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 20_000,
  energyCost: 3_500,
  buildBaseTime: 16_000_000,

  stats: {
    attack: 8_100,
    shield: 7_500,
    health: 22_500,
    speed: 800,
    cargo: 14_500,
    starFighterCapacity: 200,
    troopsCapacity: 515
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
      { level: 11, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 12, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 11, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 12, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 11, research: HUMAN_FLEET_BUILDING_RESEARCH },
      { level: 11, research: HUMAN_FLEET_SPEED_RESEARCH },
      { level: 10, research: HUMAN_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_SHIELD_BONUS: 15,
    FLEET_SPEED_BONUS: 10,
    STEALTH_FLEETS_DETECTION_BONUS: true
  }
}

// Terra Invicta (Battle Station Hero)
const terraInvictaHero: IUnit = {
  name: 'SPACESHIP_HUMAN_TERRA_INVICTA_HERO_NAME',
  description: 'SPACESHIP_HUMAN_TERRA_INVICTA_HERO_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'BATTLE_STATION',

  resourceCost: 100_000,
  energyCost: 15_000,
  buildBaseTime: 80_000_000,

  stats: {
    attack: 53_500,
    shield: 53_000,
    health: 160_000,
    speed: 240,
    cargo: 23_500,
    starFighterCapacity: 355,
    troopsCapacity: 710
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
      { level: 15, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 15, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 15, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 15, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 14, research: HUMAN_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_SHIELD_BONUS: 10,
    FLEET_HULL_BONUS: 10,
    EXTRA_PLANETS_BONUS: 1
  }
}

// Imperial Machine Gun (Ground Defense)
const imperialMachineGun: IUnit = {
  name: 'DEFENSE_HUMAN_IMPERIAL_MACHINE_GUN_NAME',
  description: 'DEFENSE_HUMAN_IMPERIAL_MACHINE_GUN_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 200,
  energyCost: 0,
  buildBaseTime: 100_000,

  stats: {
    attack: 45,
    shield: 45,
    health: 100,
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
      { level: 2, research: HUMAN_DEFENSE_ATTACK_RESEARCH },
      { level: 2, research: HUMAN_DEFENSE_SHIELD_RESEARCH },
      { level: 3, research: HUMAN_DEFENSE_HULL_RESEARCH },
      { level: 3, research: HUMAN_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Bunker (Ground Defense)
const imperialBunker: IUnit = {
  name: 'DEFENSE_HUMAN_IMPERIAL_BUNKER_NAME',
  description: 'DEFENSE_HUMAN_IMPERIAL_BUNKER_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 1_200,
  energyCost: 0,
  buildBaseTime: 600_000,

  stats: {
    attack: 110,
    shield: 130,
    health: 300,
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
      { level: 11, research: HUMAN_DEFENSE_ATTACK_RESEARCH },
      { level: 11, research: HUMAN_DEFENSE_SHIELD_RESEARCH },
      { level: 11, research: HUMAN_DEFENSE_HULL_RESEARCH },
      { level: 11, research: HUMAN_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Citadel (Ground Defense)
const imperialCitadel: IUnit = {
  name: 'DEFENSE_HUMAN_IMPERIAL_CITADEL_NAME',
  description: 'DEFENSE_HUMAN_IMPERIAL_CITADEL_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 6_000,
  energyCost: 0,
  buildBaseTime: 3_000_000,

  stats: {
    attack: 370,
    shield: 480,
    health: 1_100,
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
      { level: 15, research: HUMAN_DEFENSE_ATTACK_RESEARCH },
      { level: 15, research: HUMAN_DEFENSE_SHIELD_RESEARCH },
      { level: 15, research: HUMAN_DEFENSE_HULL_RESEARCH },
      { level: 15, research: HUMAN_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Missile Battery (Orbital Defense)
const imperialMissileBattery: IUnit = {
  name: 'DEFENSE_HUMAN_IMPERIAL_MISSILE_BATTERY_NAME',
  description: 'DEFENSE_HUMAN_IMPERIAL_MISSILE_BATTERY_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 300,
  energyCost: 0,
  buildBaseTime: 150_000,

  stats: {
    attack: 180,
    shield: 160,
    health: 370,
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
      { level: 2, research: HUMAN_DEFENSE_ATTACK_RESEARCH },
      { level: 2, research: HUMAN_DEFENSE_SHIELD_RESEARCH },
      { level: 3, research: HUMAN_DEFENSE_HULL_RESEARCH },
      { level: 3, research: HUMAN_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Railgun (Orbital Defense)
const imperialRailgun: IUnit = {
  name: 'DEFENSE_HUMAN_IMPERIAL_RAILGUN_NAME',
  description: 'DEFENSE_HUMAN_IMPERIAL_RAILGUN_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 1_500,
  energyCost: 0,
  buildBaseTime: 750_000,

  stats: {
    attack: 820,
    shield: 710,
    health: 1_650,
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
      { level: 11, research: HUMAN_DEFENSE_ATTACK_RESEARCH },
      { level: 11, research: HUMAN_DEFENSE_SHIELD_RESEARCH },
      { level: 11, research: HUMAN_DEFENSE_HULL_RESEARCH },
      { level: 11, research: HUMAN_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Imperial Ion Cannon (Orbital Defense)
const imperialIonCannon: IUnit = {
  name: 'DEFENSE_HUMAN_IMPERIAL_ION_CANNON_NAME',
  description: 'DEFENSE_HUMAN_IMPERIAL_ION_CANNON_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 8_000,
  energyCost: 0,
  buildBaseTime: 4_000_000,

  stats: {
    attack: 3_450,
    shield: 3_200,
    health: 7_500,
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
      { level: 15, research: HUMAN_DEFENSE_ATTACK_RESEARCH },
      { level: 15, research: HUMAN_DEFENSE_SHIELD_RESEARCH },
      { level: 15, research: HUMAN_DEFENSE_HULL_RESEARCH },
      { level: 15, research: HUMAN_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Aegis (Orbital Defense Hero)
const aegisHero: IUnit = {
  name: 'DEFENSE_HUMAN_AEGIS_HERO_NAME',
  description: 'DEFENSE_HUMAN_AEGIS_HERO_DESCRIPTION',

  raceName: 'HUMANS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 50_000,
  energyCost: 0,
  buildBaseTime: 20_000_000,

  stats: {
    attack: 13_000,
    shield: 12_500,
    health: 28_000,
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
      { level: 16, research: HUMAN_DEFENSE_ATTACK_RESEARCH },
      { level: 16, research: HUMAN_DEFENSE_SHIELD_RESEARCH },
      { level: 16, research: HUMAN_DEFENSE_HULL_RESEARCH },
      { level: 16, research: HUMAN_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    DEFENSES_SHIELD_BONUS: 20,
    DEFENSES_ATTACK_BONUS: 10
  }
}

const humanTroops: IUnit[] = [
  imperialRecruit,
  imperialInfantry,
  imperialParatroopers,
  imperialHeavyInfantry,
  aurelioKaneHero,
  marcusVarnHero
]

const humanSpaceships: IUnit[] = [
  imperialProbe,
  imperialFighter,
  imperialAssaultFighter,
  imperialEagleFighter,
  imperialCruiser,
  imperialHeavyCruiser,
  imperialFrigate,
  imperialWarFrigate,
  imperialGrandFrigate,
  imperialDestroyer,
  imperialColossus,
  imperialCarrier,
  imperialGrandCarrier,
  imperialStarFortress,
  aquilaHero,
  terraInvictaHero
]

const humanDefenses: IUnit[] = [
  imperialMachineGun,
  imperialBunker,
  imperialCitadel,
  imperialMissileBattery,
  imperialRailgun,
  imperialIonCannon,
  aegisHero
]

const humanUnits = [...humanTroops, ...humanSpaceships, ...humanDefenses]

export default humanUnits
