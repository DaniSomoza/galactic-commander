import { Route } from '../configuration/Server'
import { DEPLOY_FLEET_PATH, EXPLORE_PLANET_FLEET_PATH } from './constants'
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

export default [explorePlanetRoute, deployRoute]
