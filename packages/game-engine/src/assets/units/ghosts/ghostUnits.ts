import { IUnit } from '../../../domain/types/IUnit'
import GHOST_COMPUTING_RESEARCH from '../../researches/ghosts/ghost-computing-research'
import GHOST_DEFENSE_ATTACK_RESEARCH from '../../researches/ghosts/ghost-defense-attack-research'
import GHOST_DEFENSE_BUILDING_RESEARCH from '../../researches/ghosts/ghost-defense-building-research'
import GHOST_DEFENSE_HULL_RESEARCH from '../../researches/ghosts/ghost-defense-hull-research'
import GHOST_DEFENSE_SHIELD_RESEARCH from '../../researches/ghosts/ghost-defense-shield-research'
import GHOST_FLEET_ATTACK_RESEARCH from '../../researches/ghosts/ghost-fleet-attack-research'
import GHOST_FLEET_BUILDING_RESEARCH from '../../researches/ghosts/ghost-fleet-building-research'
import GHOST_FLEET_CARGO_RESEARCH from '../../researches/ghosts/ghost-fleet-cargo-research'
import GHOST_FLEET_ENERGY_RESEARCH from '../../researches/ghosts/ghost-fleet-energy-research'
import GHOST_FLEET_HULL_RESEARCH from '../../researches/ghosts/ghost-fleet-hull-research'
import GHOST_FLEET_SHIELD_RESEARCH from '../../researches/ghosts/ghost-fleet-shield-research'
import GHOST_FLEET_SPEED_RESEARCH from '../../researches/ghosts/ghost-fleet-speed-research'
import GHOST_TROOPS_ATTACK_RESEARCH from '../../researches/ghosts/ghost-troops-attack-research'
import GHOST_TROOPS_HEALTH_RESEARCH from '../../researches/ghosts/ghost-troops-health-research'
import GHOST_TROOPS_POPULATION_RESEARCH from '../../researches/ghosts/ghost-troops-population-research'
import GHOST_TROOPS_SHIELD_RESEARCH from '../../researches/ghosts/ghost-troops-shield-research'
import GHOST_TROOPS_TRAINING_RESEARCH from '../../researches/ghosts/ghost-troops-training-research'

// Shade (Troop)
const shade: IUnit = {
  name: 'TROOP_GHOST_SHADE_NAME',
  description: 'TROOP_GHOST_SHADE_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 25,
  energyCost: 0,
  buildBaseTime: 75_000,

  stats: {
    attack: 9,
    shield: 8,
    health: 4,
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
      { level: 1, research: GHOST_TROOPS_ATTACK_RESEARCH },
      { level: 1, research: GHOST_TROOPS_SHIELD_RESEARCH },
      { level: 1, research: GHOST_TROOPS_HEALTH_RESEARCH },
      { level: 2, research: GHOST_TROOPS_POPULATION_RESEARCH },
      { level: 1, research: GHOST_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Ghost Stalker (Troop)
const stalker: IUnit = {
  name: 'TROOP_GHOST_STALKER_NAME',
  description: 'TROOP_GHOST_STALKER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 110,
  energyCost: 0,
  buildBaseTime: 190_000,

  stats: {
    attack: 18,
    shield: 17,
    health: 9,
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
      { level: 10, research: GHOST_TROOPS_ATTACK_RESEARCH },
      { level: 11, research: GHOST_TROOPS_SHIELD_RESEARCH },
      { level: 10, research: GHOST_TROOPS_HEALTH_RESEARCH },
      { level: 10, research: GHOST_TROOPS_POPULATION_RESEARCH },
      { level: 10, research: GHOST_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Soul Reaper (Troop)
const soulReaper: IUnit = {
  name: 'TROOP_GHOST_SOUL_REAPER_NAME',
  description: 'TROOP_GHOST_SOUL_REAPER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 250,
  energyCost: 0,
  buildBaseTime: 400_000,

  stats: {
    attack: 34,
    shield: 28,
    health: 16,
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
      { level: 14, research: GHOST_TROOPS_ATTACK_RESEARCH },
      { level: 15, research: GHOST_TROOPS_SHIELD_RESEARCH },
      { level: 13, research: GHOST_TROOPS_HEALTH_RESEARCH },
      { level: 14, research: GHOST_TROOPS_POPULATION_RESEARCH },
      { level: 13, research: GHOST_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Whisper (Troop Hero)
const whisperHero: IUnit = {
  name: 'TROOP_GHOST_WHISPER_HERO_NAME',
  description: 'TROOP_GHOST_WHISPER_HERO_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 1_000,
  energyCost: 0,
  buildBaseTime: 480_000,

  stats: {
    attack: 110,
    shield: 85,
    health: 190,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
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
      { level: 5, research: GHOST_TROOPS_ATTACK_RESEARCH },
      { level: 4, research: GHOST_TROOPS_SHIELD_RESEARCH },
      { level: 5, research: GHOST_TROOPS_HEALTH_RESEARCH },
      { level: 6, research: GHOST_TROOPS_POPULATION_RESEARCH },
      { level: 6, research: GHOST_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_SHIELD_BONUS: 20
  }
}

// The Veiled Lady (Troop Hero)
const veiledLadyHero: IUnit = {
  name: 'TROOP_GHOST_VEILED_LADY_HERO_NAME',
  description: 'TROOP_GHOST_VEILED_LADY_HERO_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 3_000,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 220,
    shield: 88,
    health: 560,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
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
      { level: 12, research: GHOST_TROOPS_ATTACK_RESEARCH },
      { level: 12, research: GHOST_TROOPS_SHIELD_RESEARCH },
      { level: 11, research: GHOST_TROOPS_HEALTH_RESEARCH },
      { level: 11, research: GHOST_TROOPS_POPULATION_RESEARCH },
      { level: 11, research: GHOST_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    TROOPS_SHIELD_BONUS: 15,
    TROOPS_SHIELD_REGENERATION_BONUS: 20,
    TROOPS_ATTACK_BONUS: 15
  }
}

// Will-o'-the-Wisp (Probe)
const willOWisp: IUnit = {
  name: 'SPACESHIP_GHOST_WILL_O_WISP_NAME',
  description: 'SPACESHIP_GHOST_WILL_O_WISP_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'PROBE',

  resourceCost: 100,
  energyCost: 25,
  buildBaseTime: 90_000,

  stats: {
    attack: 1,
    shield: 0,
    health: 10,
    speed: 13_000,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 1, research: GHOST_COMPUTING_RESEARCH },
      { level: 1, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 1, research: GHOST_FLEET_SPEED_RESEARCH },
      { level: 1, research: GHOST_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Anima (Star Fighter)
const anima: IUnit = {
  name: 'SPACESHIP_GHOST_ANIMA_NAME',
  description: 'SPACESHIP_GHOST_ANIMA_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 75,
  energyCost: 50,
  buildBaseTime: 75_000,

  stats: {
    attack: 69,
    shield: 115,
    health: 94,
    speed: 130,
    cargo: 47,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 1, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 1, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 2, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 2, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 1, research: GHOST_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Phantom Fighter (Star Fighter)
const phantomFighter: IUnit = {
  name: 'SPACESHIP_GHOST_PHANTOM_FIGHTER_NAME',
  description: 'SPACESHIP_GHOST_PHANTOM_FIGHTER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 240,
  energyCost: 115,
  buildBaseTime: 240_000,

  stats: {
    attack: 185,
    shield: 310,
    health: 255,
    speed: 130,
    cargo: 125,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 12, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 13, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 11, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 11, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 11, research: GHOST_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Apparition Fighter (Star Fighter)
const apparitionFighter: IUnit = {
  name: 'SPACESHIP_GHOST_APPARITION_FIGHTER_NAME',
  description: 'SPACESHIP_GHOST_APPARITION_FIGHTER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'STAR_FIGHTER',

  resourceCost: 770,
  energyCost: 240,
  buildBaseTime: 770_000,

  stats: {
    attack: 480,
    shield: 795,
    health: 650,
    speed: 130,
    cargo: 325,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 14, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 15, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 13, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 13, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 13, research: GHOST_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Gloom Cruiser (Cruiser)
const gloomCruiser: IUnit = {
  name: 'SPACESHIP_GHOST_GLOOM_CRUISER_NAME',
  description: 'SPACESHIP_GHOST_GLOOM_CRUISER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 1_200,
  energyCost: 400,
  buildBaseTime: 1_200_000,

  stats: {
    attack: 470,
    shield: 775,
    health: 635,
    speed: 1_820,
    cargo: 695,
    starFighterCapacity: 0,
    troopsCapacity: 10
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 10, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 10, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 9, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 10, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 10, research: GHOST_FLEET_BUILDING_RESEARCH },
      { level: 9, research: GHOST_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Eclipse Cruiser (Cruiser)
const eclipseCruiser: IUnit = {
  name: 'SPACESHIP_GHOST_ECLIPSE_CRUISER_NAME',
  description: 'SPACESHIP_GHOST_ECLIPSE_CRUISER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CRUISER',

  resourceCost: 3_600,
  energyCost: 900,
  buildBaseTime: 3_600_000,

  stats: {
    attack: 1_300,
    shield: 2_150,
    health: 1_750,
    speed: 1_820,
    cargo: 1_950,
    starFighterCapacity: 0,
    troopsCapacity: 29
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 13, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 14, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 12, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 13, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 13, research: GHOST_FLEET_BUILDING_RESEARCH },
      { level: 13, research: GHOST_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Mist Frigate (Frigate)
const mistFrigate: IUnit = {
  name: 'SPACESHIP_GHOST_MIST_FRIGATE_NAME',
  description: 'SPACESHIP_GHOST_MIST_FRIGATE_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 1_000,
  energyCost: 375,
  buildBaseTime: 1_000_000,

  stats: {
    attack: 310,
    shield: 630,
    health: 515,
    speed: 1_300,
    cargo: 320,
    starFighterCapacity: 4,
    troopsCapacity: 11
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 2, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 3, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 3, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 4, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 3, research: GHOST_FLEET_BUILDING_RESEARCH },
      { level: 3, research: GHOST_FLEET_SPEED_RESEARCH },
      { level: 3, research: GHOST_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Penumbra Frigate (Frigate)
const penumbraFrigate: IUnit = {
  name: 'SPACESHIP_GHOST_PENUMBRA_FRIGATE_NAME',
  description: 'SPACESHIP_GHOST_PENUMBRA_FRIGATE_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 2_700,
  energyCost: 900,
  buildBaseTime: 2_700_000,

  stats: {
    attack: 870,
    shield: 1_750,
    health: 1_450,
    speed: 1_300,
    cargo: 895,
    starFighterCapacity: 12,
    troopsCapacity: 31
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 10, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 11, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 9, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 11, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 10, research: GHOST_FLEET_BUILDING_RESEARCH },
      { level: 9, research: GHOST_FLEET_SPEED_RESEARCH },
      { level: 9, research: GHOST_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Twilight Frigate (Frigate)
const twilightFrigate: IUnit = {
  name: 'SPACESHIP_GHOST_TWILIGHT_FRIGATE_NAME',
  description: 'SPACESHIP_GHOST_TWILIGHT_FRIGATE_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 10_000,
  energyCost: 2_500,
  buildBaseTime: 10_000_000,

  stats: {
    attack: 3_000,
    shield: 6_000,
    health: 4_950,
    speed: 1_300,
    cargo: 3_050,
    starFighterCapacity: 42,
    troopsCapacity: 105
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 13, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 14, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 13, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 14, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 13, research: GHOST_FLEET_BUILDING_RESEARCH },
      { level: 12, research: GHOST_FLEET_SPEED_RESEARCH },
      { level: 12, research: GHOST_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Torment Destroyer (Destroyer)
const tormentDestroyer: IUnit = {
  name: 'SPACESHIP_GHOST_TORMENT_DESTROYER_NAME',
  description: 'SPACESHIP_GHOST_TORMENT_DESTROYER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 5_400,
  energyCost: 1_800,
  buildBaseTime: 5_400_000,

  stats: {
    attack: 2_750,
    shield: 4_600,
    health: 3_750,
    speed: 780,
    cargo: 1_850,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 11, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 10, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 11, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 11, research: GHOST_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Abyss Destroyer (Destroyer)
const abyssDestroyer: IUnit = {
  name: 'SPACESHIP_GHOST_ABYSS_DESTROYER_NAME',
  description: 'SPACESHIP_GHOST_ABYSS_DESTROYER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 18_000,
  energyCost: 4_500,
  buildBaseTime: 18_000_000,

  stats: {
    attack: 8_500,
    shield: 14_000,
    health: 11_500,
    speed: 780,
    cargo: 5_700,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 14, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 14, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 13, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 14, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 14, research: GHOST_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Crypt Carrier (Carrier)
const cryptCarrier: IUnit = {
  name: 'SPACESHIP_GHOST_CRYPT_CARRIER_NAME',
  description: 'SPACESHIP_GHOST_CRYPT_CARRIER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 4_500,
  energyCost: 1_500,
  buildBaseTime: 4_500_000,

  stats: {
    attack: 225,
    shield: 1_450,
    health: 1_200,
    speed: 1_040,
    cargo: 4_150,
    starFighterCapacity: 67,
    troopsCapacity: 105
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 7, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 10, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 9, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 11, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 11, research: GHOST_FLEET_BUILDING_RESEARCH },
      { level: 8, research: GHOST_FLEET_SPEED_RESEARCH },
      { level: 10, research: GHOST_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Catacomb Carrier (Carrier)
const catacombCarrier: IUnit = {
  name: 'SPACESHIP_GHOST_CATACOMB_CARRIER_NAME',
  description: 'SPACESHIP_GHOST_CATACOMB_CARRIER_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'CARRIER',

  resourceCost: 16_000,
  energyCost: 4_000,
  buildBaseTime: 16_000_000,

  stats: {
    attack: 735,
    shield: 4_850,
    health: 3_950,
    speed: 1_040,
    cargo: 13_500,
    starFighterCapacity: 220,
    troopsCapacity: 340
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 11, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 13, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 12, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 14, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 14, research: GHOST_FLEET_BUILDING_RESEARCH },
      { level: 12, research: GHOST_FLEET_SPEED_RESEARCH },
      { level: 13, research: GHOST_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Star Mausoleum (Battle Station)
const starMausoleum: IUnit = {
  name: 'SPACESHIP_GHOST_STAR_MAUSOLEUM_NAME',
  description: 'SPACESHIP_GHOST_STAR_MAUSOLEUM_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'BATTLE_STATION',

  resourceCost: 48_000,
  energyCost: 12_000,
  buildBaseTime: 48_000_000,

  stats: {
    attack: 21_500,
    shield: 46_500,
    health: 38_000,
    speed: 390,
    cargo: 5_850,
    starFighterCapacity: 88,
    troopsCapacity: 175
  },

  isHero: false,
  isInvisible: true,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,

  requirements: {
    researches: [
      { level: 15, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 15, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 14, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 15, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 14, research: GHOST_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Banshee (Frigate Hero)
const bansheeHero: IUnit = {
  name: 'SPACESHIP_GHOST_BANSHEE_HERO_NAME',
  description: 'SPACESHIP_GHOST_BANSHEE_HERO_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'FRIGATE',

  resourceCost: 3_500,
  energyCost: 700,
  buildBaseTime: 2_800_000,

  stats: {
    attack: 780,
    shield: 1_600,
    health: 1_300,
    speed: 1_300,
    cargo: 800,
    starFighterCapacity: 11,
    troopsCapacity: 28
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
      { level: 4, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 4, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 4, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 5, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 5, research: GHOST_FLEET_BUILDING_RESEARCH },
      { level: 5, research: GHOST_FLEET_SPEED_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_SPEED_BONUS: 10
  }
}

// Requiem (Destroyer Hero)
const requiemHero: IUnit = {
  name: 'SPACESHIP_GHOST_REQUIEM_HERO_NAME',
  description: 'SPACESHIP_GHOST_REQUIEM_HERO_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'DESTROYER',

  resourceCost: 20_000,
  energyCost: 3_500,
  buildBaseTime: 16_000_000,

  stats: {
    attack: 10_000,
    shield: 17_000,
    health: 14_000,
    speed: 780,
    cargo: 6_850,
    starFighterCapacity: 0,
    troopsCapacity: 0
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
      { level: 11, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 13, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 10, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 12, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 11, research: GHOST_FLEET_BUILDING_RESEARCH },
      { level: 11, research: GHOST_FLEET_SPEED_RESEARCH },
      { level: 10, research: GHOST_FLEET_CARGO_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_SHIELD_BONUS: 10,
    FLEET_SHIELD_REGENERATION_BONUS: 15
  }
}

// Necropolis (Battle Station Hero)
const necropolisHero: IUnit = {
  name: 'SPACESHIP_GHOST_NECROPOLIS_HERO_NAME',
  description: 'SPACESHIP_GHOST_NECROPOLIS_HERO_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'SPACESHIP',
  subtype: 'BATTLE_STATION',

  resourceCost: 90_000,
  energyCost: 13_000,
  buildBaseTime: 72_000_000,

  stats: {
    attack: 41_500,
    shield: 92_000,
    health: 75_500,
    speed: 390,
    cargo: 11_500,
    starFighterCapacity: 170,
    troopsCapacity: 340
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
      { level: 15, research: GHOST_FLEET_ATTACK_RESEARCH },
      { level: 16, research: GHOST_FLEET_SHIELD_RESEARCH },
      { level: 14, research: GHOST_FLEET_HULL_RESEARCH },
      { level: 15, research: GHOST_FLEET_ENERGY_RESEARCH },
      { level: 14, research: GHOST_FLEET_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {
    FLEET_ATTACK_BONUS: 10,
    FLEET_ENERGY_BONUS: 10,
    FLEET_SHIELD_BONUS: 10
  }
}

// Spectral Trap (Ground Defense)
const spectralTrap: IUnit = {
  name: 'DEFENSE_GHOST_SPECTRAL_TRAP_NAME',
  description: 'DEFENSE_GHOST_SPECTRAL_TRAP_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 190,
  energyCost: 0,
  buildBaseTime: 95_000,

  stats: {
    attack: 42,
    shield: 80,
    health: 55,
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
      { level: 2, research: GHOST_DEFENSE_ATTACK_RESEARCH },
      { level: 2, research: GHOST_DEFENSE_SHIELD_RESEARCH },
      { level: 3, research: GHOST_DEFENSE_HULL_RESEARCH },
      { level: 3, research: GHOST_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Cursed Beacon (Orbital Defense)
const cursedBeacon: IUnit = {
  name: 'DEFENSE_GHOST_CURSED_BEACON_NAME',
  description: 'DEFENSE_GHOST_CURSED_BEACON_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 290,
  energyCost: 0,
  buildBaseTime: 145_000,

  stats: {
    attack: 165,
    shield: 290,
    health: 190,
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
      { level: 2, research: GHOST_DEFENSE_ATTACK_RESEARCH },
      { level: 2, research: GHOST_DEFENSE_SHIELD_RESEARCH },
      { level: 3, research: GHOST_DEFENSE_HULL_RESEARCH },
      { level: 3, research: GHOST_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

// Dark Prism (Orbital Defense)
const darkPrism: IUnit = {
  name: 'DEFENSE_GHOST_DARK_PRISM_NAME',
  description: 'DEFENSE_GHOST_DARK_PRISM_DESCRIPTION',

  raceName: 'GHOSTS_RACE_NAME',

  type: 'DEFENSE',
  subtype: 'ORBITAL_DEFENSE',

  resourceCost: 1_450,
  energyCost: 0,
  buildBaseTime: 720_000,

  stats: {
    attack: 730,
    shield: 1_250,
    health: 850,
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
      { level: 11, research: GHOST_DEFENSE_ATTACK_RESEARCH },
      { level: 12, research: GHOST_DEFENSE_SHIELD_RESEARCH },
      { level: 10, research: GHOST_DEFENSE_HULL_RESEARCH },
      { level: 11, research: GHOST_DEFENSE_BUILDING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

const ghostTroops: IUnit[] = [shade, stalker, soulReaper, whisperHero, veiledLadyHero]

const ghostSpaceships: IUnit[] = [
  willOWisp,
  anima,
  phantomFighter,
  apparitionFighter,
  gloomCruiser,
  eclipseCruiser,
  mistFrigate,
  penumbraFrigate,
  twilightFrigate,
  tormentDestroyer,
  abyssDestroyer,
  cryptCarrier,
  catacombCarrier,
  starMausoleum,
  bansheeHero,
  requiemHero,
  necropolisHero
]

const ghostDefenses: IUnit[] = [spectralTrap, cursedBeacon, darkPrism]

const ghostUnits = [...ghostTroops, ...ghostSpaceships, ...ghostDefenses]

export default ghostUnits
