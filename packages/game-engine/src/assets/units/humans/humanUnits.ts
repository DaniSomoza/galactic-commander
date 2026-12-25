import { IUnit } from '../../../domain/types/IUnit'
import HUMAN_COMPUTING_RESEARCH from '../../researches/humans/human-computing-research'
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
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 1, research: HUMAN_TROOPS_ATTACK_RESEARCH },
      { level: 1, research: HUMAN_TROOPS_SHIELD_RESEARCH },
      { level: 2, research: HUMAN_TROOPS_HEALTH_RESEARCH },
      { level: 3, research: HUMAN_TROOPS_POPULATION_RESEARCH },
      { level: 2, research: HUMAN_TROOPS_TRAINING_RESEARCH }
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
  isCapturable: true,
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
  isCapturable: true,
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

  resourceCost: 1000,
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

  resourceCost: 3000,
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
  isAirborne: false,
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
    speed: 8000,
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
      { level: 2, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 2, research: HUMAN_FLEET_SPEED_RESEARCH },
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
      { level: 2, research: HUMAN_FLEET_ATTACK_RESEARCH },
      { level: 2, research: HUMAN_FLEET_SHIELD_RESEARCH },
      { level: 2, research: HUMAN_FLEET_HULL_RESEARCH },
      { level: 3, research: HUMAN_FLEET_ENERGY_RESEARCH },
      { level: 2, research: HUMAN_FLEET_BUILDING_RESEARCH }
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

  resourceCost: 1000,
  energyCost: 375,
  buildBaseTime: 1_000_000,

  stats: {
    attack: 350,
    shield: 300,
    health: 1000,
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

const humanTroops: IUnit[] = [
  imperialRecruit,
  imperialInfantry,
  imperialHeavyInfantry,
  aurelioKaneHero,
  marcusVarnHero
]

const humanSpaceships: IUnit[] = [imperialProbe, imperialFighter, imperialFrigate]

const humanUnits = [...humanTroops, ...humanSpaceships]

export default humanUnits
