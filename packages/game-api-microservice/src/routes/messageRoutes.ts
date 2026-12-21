import { Route } from '../configuration/Server'
import messageController from '../controllers/messageController'
import {
  BATTLE_REPORTS_PATH,
  MESSAGES_PATH,
  MESSAGES_DELETE_PATH,
  MESSAGES_READ_PATH
} from './constants'

const getMessagesRoute: Route = {
  url: MESSAGES_PATH,
  method: 'GET',
  handler: messageController.getMessages
}

const markMessagesAsReadRoute: Route = {
  url: MESSAGES_READ_PATH,
  method: 'POST',
  handler: messageController.markMessagesAsRead
}

const deleteMessagesRoute: Route = {
  url: MESSAGES_DELETE_PATH,
  method: 'POST',
  handler: messageController.deleteMessages
}

const messageRoutes: Route[] = [
  { url: BATTLE_REPORTS_PATH + '/:id', method: 'GET', handler: messageController.getBattleReport },
  getMessagesRoute,
  markMessagesAsReadRoute,
  deleteMessagesRoute
]

export default messageRoutes
