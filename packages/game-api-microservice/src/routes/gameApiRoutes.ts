import allianceController from '../controllers/allianceController'
import getRanking from '../controllers/rankingController'
import { ALLIANCE_PATH, RANKING_PATH } from './constants'
import { Route } from '../configuration/Server'
import playerRoutes from './playerRoutes'
import researchRoutes from './researchRoutes'
import buildUnitsRoutes from './buildUnitsRoutes'
import gameInfoRoutes from './gameInfoRoutes'
import taskRoutes from './taskRoutes'
import galaxyRoutes from './galaxyRoutes'
import planetRoutes from './planetRoutes'
import fleetRoutes from './FleetRoutes'
import messageRoutes from './messageRoutes'

const gameApiRoutes: Route[] = [
  { url: ALLIANCE_PATH, method: 'GET', handler: allianceController },
  { url: ALLIANCE_PATH, method: 'POST', handler: allianceController },
  { url: RANKING_PATH, method: 'GET', handler: getRanking },
  ...playerRoutes,
  ...researchRoutes,
  ...buildUnitsRoutes,
  ...gameInfoRoutes,
  ...taskRoutes,
  ...galaxyRoutes,
  ...planetRoutes,
  ...fleetRoutes,
  ...messageRoutes
]

export default gameApiRoutes
