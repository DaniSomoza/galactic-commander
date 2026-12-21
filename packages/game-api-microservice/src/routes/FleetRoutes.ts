import { Route } from '../configuration/Server'
import { COLONIZE_FLEET_PATH, DEPLOY_FLEET_PATH, EXPLORE_PLANET_FLEET_PATH } from './constants'
import fleetController from '../controllers/fleetController'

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

const colonizeRoute: Route = {
  url: COLONIZE_FLEET_PATH,
  method: 'POST',
  handler: fleetController.colonize
}

export default [explorePlanetRoute, deployRoute, colonizeRoute]
