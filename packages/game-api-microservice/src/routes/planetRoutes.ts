import { Route } from '../configuration/Server'
import planetController from '../controllers/planetController'
import { ABANDON_PLANET_PATH } from './constants'

const abandonPlanetRoute: Route = {
  url: ABANDON_PLANET_PATH,
  method: 'POST',
  handler: planetController.abandonPlanet
}

const planetRoutes = [abandonPlanetRoute]

export default planetRoutes
