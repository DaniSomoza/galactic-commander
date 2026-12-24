import { Route } from '../configuration/Server'
import researchController from '../controllers/researchController'
import { RESEARCH_CANCEL_PATH, RESEARCH_PATH, RESEARCH_QUEUE_PATH } from './constants'

const startResearchRoute: Route = {
  url: RESEARCH_PATH,
  method: 'POST',
  handler: researchController.startResearch
}

const updateResearchQueue: Route = {
  url: RESEARCH_QUEUE_PATH,
  method: 'POST',
  handler: researchController.updateResearchQueue
}

const cancelResearch: Route = {
  url: RESEARCH_CANCEL_PATH,
  method: 'POST',
  handler: researchController.cancelResearch
}

// TODO: implement update/re-schedule research task

const researchRoutes = [startResearchRoute, updateResearchQueue, cancelResearch]

export default researchRoutes
