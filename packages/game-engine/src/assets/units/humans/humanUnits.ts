import { IUnit } from '../../../domain/types/IUnit'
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

  resourceCost: 85,
  energyCost: 0,
  buildBaseTime: 160_000,

  stats: {
    attack: 15,
    shield: 5,
    health: 18,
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
      { level: 5, research: HUMAN_TROOPS_ATTACK_RESEARCH },
      { level: 4, research: HUMAN_TROOPS_SHIELD_RESEARCH },
      { level: 6, research: HUMAN_TROOPS_HEALTH_RESEARCH },
      { level: 6, research: HUMAN_TROOPS_POPULATION_RESEARCH },
      { level: 5, research: HUMAN_TROOPS_TRAINING_RESEARCH }
    ]
  },

  specials: [],

  bonus: {}
}

const humanUnits: IUnit[] = [imperialRecruit, imperialInfantry]

export default humanUnits
