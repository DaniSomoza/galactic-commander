import { IUnit } from '../../../domain/types/IUnit'
import PIRATE_COMPUTING_RESEARCH from '../../researches/pirates/pirate-computing-research'
import PIRATE_DEFENSE_ATTACK_RESEARCH from '../../researches/pirates/pirate-defense-attack-research'
import PIRATE_DEFENSE_BUILDING_RESEARCH from '../../researches/pirates/pirate-defense-building-research'
import PIRATE_DEFENSE_HULL_RESEARCH from '../../researches/pirates/pirate-defense-hull-research'
import PIRATE_DEFENSE_SHIELD_RESEARCH from '../../researches/pirates/pirate-defense-shield-research'
import PIRATE_FLEET_ATTACK_RESEARCH from '../../researches/pirates/pirate-fleet-attack-research'
import PIRATE_FLEET_BUILDING_RESEARCH from '../../researches/pirates/pirate-fleet-building-research'
import PIRATE_FLEET_CARGO_RESEARCH from '../../researches/pirates/pirate-fleet-cargo-research'
import PIRATE_FLEET_ENERGY_RESEARCH from '../../researches/pirates/pirate-fleet-energy-research'
import PIRATE_FLEET_HULL_RESEARCH from '../../researches/pirates/pirate-fleet-hull-research'
import PIRATE_FLEET_SHIELD_RESEARCH from '../../researches/pirates/pirate-fleet-shield-research'
import PIRATE_FLEET_SPEED_RESEARCH from '../../researches/pirates/pirate-fleet-speed-research'
import PIRATE_TROOPS_ATTACK_RESEARCH from '../../researches/pirates/pirate-troops-attack-research'
import PIRATE_TROOPS_HEALTH_RESEARCH from '../../researches/pirates/pirate-troops-health-research'
import PIRATE_TROOPS_POPULATION_RESEARCH from '../../researches/pirates/pirate-troops-population-research'
import PIRATE_TROOPS_SHIELD_RESEARCH from '../../researches/pirates/pirate-troops-shield-research'
import PIRATE_TROOPS_TRAINING_RESEARCH from '../../researches/pirates/pirate-troops-training-research'

// Pirate Cadet (Troop)
const pirateCadet: IUnit = {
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
  isOrganic: false,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 3, research: PIRATE_TROOPS_ATTACK_RESEARCH },
      { level: 1, research: PIRATE_TROOPS_SHIELD_RESEARCH },
      { level: 2, research: PIRATE_TROOPS_HEALTH_RESEARCH },
      { level: 1, research: PIRATE_TROOPS_POPULATION_RESEARCH },
      { level: 1, research: PIRATE_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Pirate Officer (Troop)
const pirateOfficer: IUnit = {
  name: 'TROOP_PIRATE_OFFICER_NAME',
  description: 'TROOP_PIRATE_OFFICER_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 75,
  energyCost: 0,
  buildBaseTime: 200_000,

  stats: {
    attack: 20,
    shield: 0,
    health: 15,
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
      { level: 12, research: PIRATE_TROOPS_ATTACK_RESEARCH },
      { level: 11, research: PIRATE_TROOPS_SHIELD_RESEARCH },
      { level: 11, research: PIRATE_TROOPS_HEALTH_RESEARCH },
      { level: 10, research: PIRATE_TROOPS_POPULATION_RESEARCH },
      { level: 8, research: PIRATE_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Corsair (Troop)
const pirateCorsair: IUnit = {
  name: 'TROOP_PIRATE_CORSAIR_NAME',
  description: 'TROOP_PIRATE_CORSAIR_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 125,
  energyCost: 0,
  buildBaseTime: 300_000,

  stats: {
    attack: 25,
    shield: 4,
    health: 21,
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
      { level: 15, research: PIRATE_TROOPS_ATTACK_RESEARCH },
      { level: 14, research: PIRATE_TROOPS_SHIELD_RESEARCH },
      { level: 12, research: PIRATE_TROOPS_HEALTH_RESEARCH },
      { level: 11, research: PIRATE_TROOPS_POPULATION_RESEARCH },
      { level: 8, research: PIRATE_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Jack Spacerow (Hero Troop)
const pirateJackSpacerowHero: IUnit = {
  name: 'TROOP_PIRATE_JACK_SPACEROW_HERO_NAME',
  description: 'TROOP_PIRATE_JACK_SPACEROW_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 1_125,
  energyCost: 0,
  buildBaseTime: 500_000,

  stats: {
    attack: 130,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 8, research: PIRATE_TROOPS_ATTACK_RESEARCH },
      { level: 5, research: PIRATE_TROOPS_SHIELD_RESEARCH },
      { level: 9, research: PIRATE_TROOPS_HEALTH_RESEARCH },
      { level: 4, research: PIRATE_TROOPS_POPULATION_RESEARCH },
      { level: 6, research: PIRATE_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_ATTACK_BONUS: 30,
    TROOPS_HEALTH_BONUS: 15,
    TROOPS_SHIELD_BONUS: 10
  }
}

// Barba Negra Blackbeard (Hero Troop)
const pirateBlackbeardHero: IUnit = {
  name: 'TROOP_PIRATE_BLACKBEARD_HERO_NAME',
  description: 'TROOP_PIRATE_BLACKBEARD_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_800,
  energyCost: 0,
  buildBaseTime: 800_000,

  stats: {
    attack: 230,
    shield: 80,
    health: 750,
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
      { level: 12, research: PIRATE_TROOPS_ATTACK_RESEARCH },
      { level: 7, research: PIRATE_TROOPS_SHIELD_RESEARCH },
      { level: 11, research: PIRATE_TROOPS_HEALTH_RESEARCH },
      { level: 9, research: PIRATE_TROOPS_POPULATION_RESEARCH },
      { level: 7, research: PIRATE_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_ATTACK_BONUS: 35,
    TROOPS_HEALTH_BONUS: 25,
    TROOPS_SHIELD_BONUS: 15
  }
}

// Luna Bane (Hero Troop)
const pirateLunaBaneHero: IUnit = {
  name: 'TROOP_PIRATE_LUNA_BANE_HERO_NAME',
  description: 'TROOP_PIRATE_LUNA_BANE_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_800,
  energyCost: 0,
  buildBaseTime: 800_000,

  stats: {
    attack: 200,
    shield: 80,
    health: 700,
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
      { level: 10, research: PIRATE_TROOPS_ATTACK_RESEARCH },
      { level: 8, research: PIRATE_TROOPS_SHIELD_RESEARCH },
      { level: 8, research: PIRATE_TROOPS_HEALTH_RESEARCH },
      { level: 9, research: PIRATE_TROOPS_POPULATION_RESEARCH },
      { level: 8, research: PIRATE_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_ATTACK_BONUS: 35,
    TROOPS_HEALTH_BONUS: 25,
    TROOPS_SHIELD_BONUS: 15
  }
}

// Henry Every (Rey de los piratas) (Hero Troop)
const pirateHenryEveryHero: IUnit = {
  name: 'TROOP_PIRATE_HENRY_EVERY_HERO_NAME',
  description: 'TROOP_PIRATE_HENRY_EVERY_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 1_125,
  energyCost: 0,
  buildBaseTime: 500_000,

  stats: {
    attack: 130,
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
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 8, research: PIRATE_TROOPS_ATTACK_RESEARCH },
      { level: 5, research: PIRATE_TROOPS_SHIELD_RESEARCH },
      { level: 9, research: PIRATE_TROOPS_HEALTH_RESEARCH },
      { level: 4, research: PIRATE_TROOPS_POPULATION_RESEARCH },
      { level: 6, research: PIRATE_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_ATTACK_BONUS: 30,
    TROOPS_HEALTH_BONUS: 15,
    TROOPS_SHIELD_BONUS: 10
  }
}

// Pirate Recon Drone (Spaceship)
const pirateReconDrone: IUnit = {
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
      { level: 2, research: PIRATE_COMPUTING_RESEARCH },
      { level: 1, research: PIRATE_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Pirate Scrap Fighter (Spaceship)
const pirateScrapFighter: IUnit = {
  name: 'SPACESHIP_PIRATE_SCRAP_FIGHTER_NAME',
  description: 'SPACESHIP_PIRATE_SCRAP_FIGHTER_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  energyCost: 75,
  resourceCost: 120,
  buildBaseTime: 80_000,

  stats: {
    attack: 80,
    shield: 10,
    health: 200,
    speed: 90,
    cargo: 40,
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
      { level: 1, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 2, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 1, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 1, research: PIRATE_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Pirate Star fighter (Spaceship)
const pirateStarFighter: IUnit = {
  name: 'SPACESHIP_PIRATE_STAR_FIGHTER_NAME',
  description: 'SPACESHIP_PIRATE_STAR_FIGHTER_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  energyCost: 115,
  resourceCost: 240,
  buildBaseTime: 335_000,

  stats: {
    attack: 170,
    shield: 35,
    health: 470,
    speed: 120,
    cargo: 270,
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
      { level: 12, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 9, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 12, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 11, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 11, research: PIRATE_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Pirate Cruiser (Spaceship)
const pirateCruiser: IUnit = {
  name: 'SPACESHIP_PIRATE_CRUISER_NAME',
  description: 'SPACESHIP_PIRATE_CRUISER_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  energyCost: 400,
  resourceCost: 1_200,
  buildBaseTime: 1_700_000,

  stats: {
    attack: 455,
    shield: 95,
    health: 1_250,
    speed: 1_680,
    cargo: 1_650,
    starFighterCapacity: 0,
    troopsCapacity: 17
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
      { level: 10, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 6, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 10, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 10, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 10, research: PIRATE_FLEET_BUILDING_RESEARCH },
      { level: 9, research: PIRATE_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

const pirateBrigantine: IUnit = {
  name: 'SPACESHIP_PIRATE_BRIGANTINE_NAME',
  description: 'SPACESHIP_PIRATE_BRIGANTINE_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  energyCost: 375,
  resourceCost: 1_000,
  buildBaseTime: 1_400_000,

  stats: {
    attack: 300,
    shield: 78,
    health: 1_050,
    speed: 1_200,
    cargo: 815,
    starFighterCapacity: 7,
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
      { level: 2, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 2, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 3, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 4, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 3, research: PIRATE_FLEET_BUILDING_RESEARCH },
      { level: 3, research: PIRATE_FLEET_SPEED_RESEARCH },
      { level: 3, research: PIRATE_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Pirate Imperial Corsair Frigate (Spaceship)
const pirateImperialCorsairFrigate: IUnit = {
  name: 'SPACESHIP_PIRATE_IMPERIAL_CORSAIR_FRIGATE_NAME',
  description: 'SPACESHIP_PIRATE_IMPERIAL_CORSAIR_FRIGATE_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  energyCost: 900,
  resourceCost: 2_700,
  buildBaseTime: 3_800_000,

  stats: {
    attack: 785,
    shield: 205,
    health: 2_700,
    speed: 1_200,
    cargo: 2_150,
    starFighterCapacity: 20,
    troopsCapacity: 50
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
      { level: 10, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 7, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 10, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 11, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 10, research: PIRATE_FLEET_BUILDING_RESEARCH },
      { level: 9, research: PIRATE_FLEET_SPEED_RESEARCH },
      { level: 9, research: PIRATE_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Queen Anne's Revenge Hero Frigate (Spaceship)
const pirateQueenAnneRevengeHero: IUnit = {
  name: 'SPACESHIP_PIRATE_QUEEN_ANNES_REVENGE_HERO_NAME',
  description: 'SPACESHIP_PIRATE_QUEEN_ANNES_REVENGE_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  energyCost: 5_000,
  resourceCost: 20_000,
  buildBaseTime: 22_500_000,

  stats: {
    attack: 6_600,
    shield: 1_700,
    health: 22_500,
    speed: 1_600,
    cargo: 18_500,
    starFighterCapacity: 120,
    troopsCapacity: 150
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
      { level: 11, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 9, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 11, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 12, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 11, research: PIRATE_FLEET_BUILDING_RESEARCH },
      { level: 11, research: PIRATE_FLEET_SPEED_RESEARCH },
      { level: 10, research: PIRATE_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_ATTACK_BONUS: 15,
    FLEET_SHIELD_BONUS: 10,
    FLEET_CARGO_BONUS: 20,
    FLEET_SPEED_BONUS: 25,
    FLEET_CAPTURE_BONUS: 10
  }
}

// Royal Fortune Hero Frigate (Spaceship)
const pirateRoyalFortuneHero: IUnit = {
  name: 'SPACESHIP_PIRATE_ROYAL_FORTUNE_HERO_NAME',
  description: 'SPACESHIP_PIRATE_ROYAL_FORTUNE_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  energyCost: 8_000,
  resourceCost: 30_000,
  buildBaseTime: 33_500_000,

  stats: {
    attack: 18_000,
    shield: 4_650,
    health: 61_500,
    speed: 1_700,
    cargo: 50_000,
    starFighterCapacity: 150,
    troopsCapacity: 200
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
      { level: 14, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 11, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 14, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 14, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 13, research: PIRATE_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_ATTACK_BONUS: 30,
    FLEET_SHIELD_BONUS: 10,
    FLEET_CARGO_BONUS: 10,
    FLEET_SPEED_BONUS: 35
  }
}

// The Stellar Spectre Hero Frigate (Spaceship)
const pirateStellarSpectreHero: IUnit = {
  name: 'SPACESHIP_PIRATE_THE_STELLAR_SPECTRE_HERO_NAME',
  description: 'SPACESHIP_PIRATE_THE_STELLAR_SPECTRE_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  energyCost: 10_000,
  resourceCost: 50_000,
  buildBaseTime: 56_000_000,

  stats: {
    attack: 23_000,
    shield: 5_900,
    health: 78_000,
    speed: 1_800,
    cargo: 68_500,
    starFighterCapacity: 180,
    troopsCapacity: 250
  },

  isHero: true,
  isInvisible: true,
  isOrganic: false,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 15, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 12, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 15, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 15, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 14, research: PIRATE_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [
    // TODO: ADD A SPECIAL: STEALTH FLEETS 30 mins, cooldown: 1 week
  ],

  bonus: {
    FLEET_ATTACK_BONUS: 30,
    FLEET_SHIELD_BONUS: 10,
    FLEET_SPEED_BONUS: 35,
    FLEET_CAPTURE_BONUS: 10
  }
}

// Pirate Galleon (Frigate)
const pirateGalleon: IUnit = {
  name: 'SPACESHIP_PIRATE_GALLEON_NAME',
  description: 'SPACESHIP_PIRATE_GALLEON_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 10_000,
  energyCost: 2_500,
  buildBaseTime: 14_000_000,

  stats: {
    attack: 2_500,
    shield: 650,
    health: 8_650,
    speed: 1_200,
    cargo: 6_800,
    starFighterCapacity: 62,
    troopsCapacity: 160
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
      { level: 13, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 10, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 14, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 14, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 13, research: PIRATE_FLEET_BUILDING_RESEARCH },
      { level: 12, research: PIRATE_FLEET_SPEED_RESEARCH },
      { level: 12, research: PIRATE_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Wandering Hideout (Carrier)
const pirateWanderingHideout: IUnit = {
  name: 'SPACESHIP_PIRATE_WANDERING_HIDEOUT_NAME',
  description: 'SPACESHIP_PIRATE_WANDERING_HIDEOUT_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 4_500,
  energyCost: 1_500,
  buildBaseTime: 6_300_000,

  stats: {
    attack: 170,
    shield: 140,
    health: 1_850,
    speed: 960,
    cargo: 9_900,
    starFighterCapacity: 105,
    troopsCapacity: 165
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
      { level: 7, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 6, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 10, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 11, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 11, research: PIRATE_FLEET_BUILDING_RESEARCH },
      { level: 8, research: PIRATE_FLEET_SPEED_RESEARCH },
      { level: 10, research: PIRATE_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Whydah (Frigate Hero): the first ship of the pirates that carries troops and fighters
const pirateWhydahHero: IUnit = {
  name: 'SPACESHIP_PIRATE_WHYDAH_HERO_NAME',
  description: 'SPACESHIP_PIRATE_WHYDAH_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 600,
  energyCost: 200,
  buildBaseTime: 670_000,

  stats: {
    attack: 160,
    shield: 40,
    health: 560,
    speed: 1_200,
    cargo: 800,
    starFighterCapacity: 6,
    troopsCapacity: 20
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
      { level: 1, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 1, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 1, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 2, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 1, research: PIRATE_FLEET_BUILDING_RESEARCH },
      { level: 1, research: PIRATE_FLEET_SPEED_RESEARCH },
      { level: 2, research: PIRATE_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_CARGO_BONUS: 10
  }
}

// The Fancy (Star Fighter Hero)
const pirateFancyHero: IUnit = {
  name: 'SPACESHIP_PIRATE_FANCY_HERO_NAME',
  description: 'SPACESHIP_PIRATE_FANCY_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 1_200,
  energyCost: 300,
  buildBaseTime: 1_350_000,

  stats: {
    attack: 890,
    shield: 185,
    health: 2_500,
    speed: 120,
    cargo: 1_450,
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
      { level: 4, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 3, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 4, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 5, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 5, research: PIRATE_FLEET_BUILDING_RESEARCH },
      { level: 5, research: PIRATE_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_ATTACK_BONUS: 10,
    FLEET_SPEED_BONUS: 10,
    FLEET_CAPTURE_BONUS: 10
  }
}

// Libertalia (Battle Station Hero)
const pirateLibertaliaHero: IUnit = {
  name: 'SPACESHIP_PIRATE_LIBERTALIA_HERO_NAME',
  description: 'SPACESHIP_PIRATE_LIBERTALIA_HERO_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'BATTLE_STATION',

  resourceCost: 40_000,
  energyCost: 6_000,
  buildBaseTime: 45_000_000,

  stats: {
    attack: 11_000,
    shield: 3_100,
    health: 41_000,
    speed: 360,
    cargo: 7_350,
    starFighterCapacity: 74,
    troopsCapacity: 145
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
      { level: 11, research: PIRATE_FLEET_ATTACK_RESEARCH },
      { level: 9, research: PIRATE_FLEET_SHIELD_RESEARCH },
      { level: 11, research: PIRATE_FLEET_HULL_RESEARCH },
      { level: 12, research: PIRATE_FLEET_ENERGY_RESEARCH },
      { level: 11, research: PIRATE_FLEET_BUILDING_RESEARCH },
      { level: 11, research: PIRATE_FLEET_SPEED_RESEARCH },
      { level: 10, research: PIRATE_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    MAX_FLEETS_ALLOWED_BONUS: 1,
    RESOURCE_PRODUCTION_BONUS: 10,
    STEALTH_FLEETS_DETECTION_BONUS: true
  }
}

// Pirate Defense (Defense)
const pirateLaserCannon: IUnit = {
  name: 'DEFENSE_PIRATE_LASER_CANNON_NAME',
  description: 'DEFENSE_PIRATE_LASER_CANNON_DESCRIPTION',

  raceName: 'PIRATES_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 200,
  energyCost: 0,
  buildBaseTime: 140_000,

  stats: {
    attack: 42,
    shield: 6,
    health: 75,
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
      { level: 3, research: PIRATE_DEFENSE_BUILDING_RESEARCH },
      { level: 3, research: PIRATE_DEFENSE_ATTACK_RESEARCH },
      { level: 2, research: PIRATE_DEFENSE_HULL_RESEARCH },
      { level: 1, research: PIRATE_DEFENSE_SHIELD_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

const pirateTroops: IUnit[] = [
  pirateCadet,
  pirateOfficer,
  pirateCorsair,
  pirateJackSpacerowHero,
  pirateBlackbeardHero,
  pirateLunaBaneHero,
  pirateHenryEveryHero
]

const pirateSpaceships: IUnit[] = [
  pirateReconDrone,
  pirateScrapFighter,
  pirateStarFighter,
  pirateCruiser,
  pirateBrigantine,
  pirateImperialCorsairFrigate,
  pirateGalleon,
  pirateWanderingHideout,
  pirateWhydahHero,
  pirateFancyHero,
  pirateLibertaliaHero,
  pirateQueenAnneRevengeHero,
  pirateRoyalFortuneHero,
  pirateStellarSpectreHero
]

const pirateDefenses: IUnit[] = [pirateLaserCannon]

const pirateUnits = [...pirateTroops, ...pirateSpaceships, ...pirateDefenses]

export default pirateUnits
