import { Route } from '../configuration/Server'
import {
  TRANSPORT_FLEET_PATH,
  ATTACK_FLEET_PATH,
  COLONIZE_FLEET_PATH,
  CONQUEST_FLEET_PATH,
  DEPLOY_FLEET_PATH,
  EXPLORE_PLANET_FLEET_PATH,
  INCOMING_FLEETS_PATH,
  RECALL_FLEET_PATH,
  STOP_EXPLORATION_PATH
} from './constants'
import fleetController from '../controllers/fleetController'

const incomingFleetsRoute: Route = {
  url: INCOMING_FLEETS_PATH,
  method: 'GET',
  handler: fleetController.getIncomingFleets
}

const explorePlanetRoute: Route = {
  url: EXPLORE_PLANET_FLEET_PATH,
  method: 'POST',
  handler: fleetController.explorePlanet
}

const deployRoute: Route = {
  url: DEPLOY_FLEET_PATH,
  method: 'POST',
  handler: fleetController.deploy
}

const transportRoute: Route = {
  url: TRANSPORT_FLEET_PATH,
  method: 'POST',
  handler: fleetController.transport
}

const attackRoute: Route = {
  url: ATTACK_FLEET_PATH,
  method: 'POST',
  handler: fleetController.attack
}

const colonizeRoute: Route = {
  url: COLONIZE_FLEET_PATH,
  method: 'POST',
  handler: fleetController.colonize
}

const conquestRoute: Route = {
  url: CONQUEST_FLEET_PATH,
  method: 'POST',
  handler: fleetController.conquest
}

const recallRoute: Route = {
  url: RECALL_FLEET_PATH,
  method: 'POST',
  handler: fleetController.recall
}

const stopExplorationRoute: Route = {
  url: STOP_EXPLORATION_PATH,
  method: 'POST',
  handler: fleetController.stopExploration
}

export default [
  incomingFleetsRoute,
  explorePlanetRoute,
  deployRoute,
  transportRoute,
  attackRoute,
  colonizeRoute,
  conquestRoute,
  recallRoute,
  stopExplorationRoute
]
