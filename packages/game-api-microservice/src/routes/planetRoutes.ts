import { Route } from '../configuration/Server'
import planetController from '../controllers/planetController'
import { ABANDON_PLANET_PATH, EXPLORED_PLANETS_PATH } from './constants'

const abandonPlanetRoute: Route = {
  url: ABANDON_PLANET_PATH,
  method: 'POST',
  handler: planetController.abandonPlanet
}

const getExploredPlanetsRoute: Route = {
  url: EXPLORED_PLANETS_PATH,
  method: 'GET',
  handler: planetController.getExploredPlanets
}

const planetRoutes = [abandonPlanetRoute, getExploredPlanetsRoute]

export default planetRoutes
