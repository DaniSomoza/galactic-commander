import HUMAN_COMPUTING_RESEARCH from './humans/human-computing-research'
import HUMAN_DEFENSE_ATTACK_RESEARCH from './humans/human-defense-attack-research'
import HUMAN_DEFENSE_BUILDING_RESEARCH from './humans/human-defense-building-research'
import HUMAN_DEFENSE_HULL_RESEARCH from './humans/human-defense-hull-research'
import HUMAN_DEFENSE_SHIELD_RESEARCH from './humans/human-defense-shield-research'
import HUMAN_FLEET_ATTACK_RESEARCH from './humans/human-fleet-attack-research'
import HUMAN_FLEET_BUILDING_RESEARCH from './humans/human-fleet-building-research'
import HUMAN_FLEET_CARGO_RESEARCH from './humans/human-fleet-cargo-research'
import HUMAN_FLEET_ENERGY_RESEARCH from './humans/human-fleet-energy-research'
import HUMAN_FLEET_HULL_RESEARCH from './humans/human-fleet-hull-research'
import HUMAN_FLEET_SHIELD_RESEARCH from './humans/human-fleet-shield-research'
import HUMAN_FLEET_SPEED_RESEARCH from './humans/human-fleet-speed-research'
import HUMAN_MINING_RESEARCH from './humans/human-mining-research'
import HUMAN_RESEARCH_RESEARCH from './humans/human-research-research'
import HUMAN_TROOPS_ATTACK_RESEARCH from './humans/human-troops-attack-research'
import HUMAN_TROOPS_HEALTH_RESEARCH from './humans/human-troops-health-research'
import HUMAN_TROOPS_POPULATION_RESEARCH from './humans/human-troops-population-research'
import HUMAN_TROOPS_SHIELD_RESEARCH from './humans/human-troops-shield-research'
import HUMAN_TROOPS_TRAINING_RESEARCH from './humans/human-troops-training-research'
import PIRATE_COMPUTING_RESEARCH from './pirates/pirate-computing-research'
import PIRATE_DEFENSE_ATTACK_RESEARCH from './pirates/pirate-defense-attack-research'
import PIRATE_DEFENSE_BUILDING_RESEARCH from './pirates/pirate-defense-building-research'
import PIRATE_DEFENSE_HULL_RESEARCH from './pirates/pirate-defense-hull-research'
import PIRATE_DEFENSE_SHIELD_RESEARCH from './pirates/pirate-defense-shield-research'
import PIRATE_FLEET_ATTACK_RESEARCH from './pirates/pirate-fleet-attack-research'
import PIRATE_FLEET_BUILDING_RESEARCH from './pirates/pirate-fleet-building-research'
import PIRATE_FLEET_CARGO_RESEARCH from './pirates/pirate-fleet-cargo-research'
import PIRATE_FLEET_ENERGY_RESEARCH from './pirates/pirate-fleet-energy-research'
import PIRATE_FLEET_HULL_RESEARCH from './pirates/pirate-fleet-hull-research'
import PIRATE_FLEET_SHIELD_RESEARCH from './pirates/pirate-fleet-shield-research'
import PIRATE_FLEET_SPEED_RESEARCH from './pirates/pirate-fleet-speed-research'
import PIRATE_MINING_RESEARCH from './pirates/pirate-mining-research'
import PIRATE_RESEARCH_RESEARCH from './pirates/pirate-research-research'
import PIRATE_TROOPS_ATTACK_RESEARCH from './pirates/pirate-troops-attack-research'
import PIRATE_TROOPS_HEALTH_RESEARCH from './pirates/pirate-troops-health-research'
import PIRATE_TROOPS_POPULATION_RESEARCH from './pirates/pirate-troops-population-research'
import PIRATE_TROOPS_SHIELD_RESEARCH from './pirates/pirate-troops-shield-research'
import PIRATE_TROOPS_TRAINING_RESEARCH from './pirates/pirate-troops-training-research'

export const pirateResearches = [
  PIRATE_COMPUTING_RESEARCH,
  PIRATE_MINING_RESEARCH,
  PIRATE_RESEARCH_RESEARCH,
  PIRATE_FLEET_ATTACK_RESEARCH,
  PIRATE_FLEET_SHIELD_RESEARCH,
  PIRATE_FLEET_HULL_RESEARCH,
  PIRATE_FLEET_ENERGY_RESEARCH,
  PIRATE_FLEET_SPEED_RESEARCH,
  PIRATE_FLEET_BUILDING_RESEARCH,
  PIRATE_FLEET_CARGO_RESEARCH,
  PIRATE_TROOPS_ATTACK_RESEARCH,
  PIRATE_TROOPS_SHIELD_RESEARCH,
  PIRATE_TROOPS_HEALTH_RESEARCH,
  PIRATE_TROOPS_POPULATION_RESEARCH,
  PIRATE_TROOPS_TRAINING_RESEARCH,
  PIRATE_DEFENSE_ATTACK_RESEARCH,
  PIRATE_DEFENSE_SHIELD_RESEARCH,
  PIRATE_DEFENSE_HULL_RESEARCH,
  PIRATE_DEFENSE_BUILDING_RESEARCH
]

export const humanResearches = [
  HUMAN_COMPUTING_RESEARCH,
  HUMAN_MINING_RESEARCH,
  HUMAN_RESEARCH_RESEARCH,
  HUMAN_FLEET_ATTACK_RESEARCH,
  HUMAN_FLEET_SHIELD_RESEARCH,
  HUMAN_FLEET_HULL_RESEARCH,
  HUMAN_FLEET_ENERGY_RESEARCH,
  HUMAN_FLEET_SPEED_RESEARCH,
  HUMAN_FLEET_BUILDING_RESEARCH,
  HUMAN_FLEET_CARGO_RESEARCH,
  HUMAN_TROOPS_ATTACK_RESEARCH,
  HUMAN_TROOPS_SHIELD_RESEARCH,
  HUMAN_TROOPS_HEALTH_RESEARCH,
  HUMAN_TROOPS_POPULATION_RESEARCH,
  HUMAN_TROOPS_TRAINING_RESEARCH,
  HUMAN_DEFENSE_ATTACK_RESEARCH,
  HUMAN_DEFENSE_SHIELD_RESEARCH,
  HUMAN_DEFENSE_HULL_RESEARCH,
  HUMAN_DEFENSE_BUILDING_RESEARCH
]

// TODO: ADD ALL RESEARCHES !!!

const researches = [...pirateResearches, ...humanResearches]

export default researches
