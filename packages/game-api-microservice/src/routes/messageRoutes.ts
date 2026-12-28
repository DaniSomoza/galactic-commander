import { Route } from '../configuration/Server'
import messageController from '../controllers/messageController'
import {
  BATTLE_REPORTS_PATH,
  MESSAGES_PATH,
  MESSAGES_DELETE_PATH,
  MESSAGES_READ_PATH,
  MESSAGES_UNREAD_PATH
} from './constants'

const getMessagesRoute: Route = {
  url: MESSAGES_PATH,
  method: 'GET',
  handler: messageController.getMessages
}

const getUnreadMessagesRoute: Route = {
  url: MESSAGES_UNREAD_PATH,
  method: 'GET',
  handler: messageController.getUnreadMessages
}

const getMessageRoute: Route = {
  url: `${MESSAGES_PATH}/:id`,
  method: 'GET',
  handler: messageController.getMessage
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
  getUnreadMessagesRoute,
  getMessageRoute,
  markMessagesAsReadRoute,
  deleteMessagesRoute
]

export default messageRoutes
