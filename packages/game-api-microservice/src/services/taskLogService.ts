import {
  CANCELLED_TASK_STATUS,
  ERROR_TASK_STATUS,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS,
  TaskStatus,
  TaskType
} from 'game-engine/dist/domain/types/ITask'
import { ITaskDocument } from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import messageRepository from 'game-engine/dist/infrastructure/mongodb/repositories/messageRepository'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'
import unitRepository from 'game-engine/dist/infrastructure/mongodb/repositories/unitRepository'

import {
  getTasksResponseType,
  TaskLogCategory,
  TaskLogQuery,
  TaskLogStatus
} from '../types/TaskLog'
import cleanTaskLogFields from '../utils/cleanTaskLogFields'
import getTaskLogDetails from '../utils/getTaskLogDetails'
import findPlayer from './findPlayer'

export const TASKS_PER_PAGE = 20

const STATUSES: Record<TaskLogStatus, TaskStatus[]> = {
  FINISHED: [PROCESSED_TASK_STATUS, ERROR_TASK_STATUS, CANCELLED_TASK_STATUS],
  PROCESSED: [PROCESSED_TASK_STATUS],
  ERROR: [ERROR_TASK_STATUS],
  CANCELLED: [CANCELLED_TASK_STATUS],
  PENDING: [PENDING_TASK_STATUS]
}

const TYPES: Record<TaskLogCategory, TaskType[]> = {
  FLEET: [
    'START_FLEET_UNITS_TASK',
    'FINISH_FLEET_UNITS_TASK',
    'RECALL_FLEET_TASK',
    'STOP_EXPLORATION_TASK',
    'CONTINUE_EXPLORATION_TASK'
  ],
  RESEARCH: [
    'START_RESEARCH_TASK',
    'FINISH_RESEARCH_TASK',
    'CANCEL_RESEARCH_TASK',
    'UPDATE_RESEARCH_QUEUE'
  ],
  BUILD: [
    'START_BUILD_UNITS_TASK_TYPE',
    'FINISH_BUILD_UNITS_TASK',
    'CANCEL_BUILD_UNITS_TASK',
    'UPDATE_BUILD_UNITS_QUEUE'
  ],
  PLANET: ['ABANDON_PLANET_TASK'],
  ALLIANCE: ['ALLIANCE_TASK']
}

// Only tasks of the player. The end of a conquest has no owner, so it is never listed: not even
// its beneficiary can see that task.
async function getTasks({
  username,
  status,
  category,
  from,
  to,
  page
}: TaskLogQuery & { username: string }): Promise<getTasksResponseType> {
  const player = await findPlayer(username)
  const playerId = player._id.toString()
  const { tasks, total } = await taskRepository.findPlayerTasks(
    playerId,
    { statuses: STATUSES[status], types: category && TYPES[category], from, to },
    { skip: (page - 1) * TASKS_PER_PAGE, limit: TASKS_PER_PAGE }
  )

  const cancelledTasks = await findCancelledTasks(playerId, tasks)
  const entries = tasks.map((task) => ({
    task,
    details: getTaskLogDetails(task, cancelledTasks.get(getCancelledTaskId(task) ?? ''))
  }))

  const planets = await planetRepository.findPlanetsByIds(
    unique(
      entries.flatMap(({ details }) => [details.planetId, details.fromPlanetId, details.toPlanetId])
    )
  )
  const units = entries.flatMap(({ details }) => details.units ?? [])
  const results = entries.flatMap(({ task: { result } }) => [
    ...(result?.losses ?? []),
    ...(result?.landed ?? [])
  ])
  const catalog = await unitRepository.findUnitsByIdOrName(
    unique(units.map(({ unitId }) => unitId)),
    unique([...units, ...results].map(({ unitName }) => unitName))
  )

  const reports = await findReports(playerId, tasks)

  return {
    tasks: entries.map((entry) =>
      cleanTaskLogFields(entry, { player, planets, units: catalog, reports })
    ),
    total,
    pages: Math.ceil(total / TASKS_PER_PAGE)
  }
}

// The battle and exploration reports of the tasks that are still in the inbox of the player.
async function findReports(playerId: string, tasks: ITaskDocument[]) {
  const reportIds = unique(tasks.map(({ result }) => result?.reportId))
  const messageIds = unique(tasks.map(({ result }) => result?.explorationMessageId))
  if (!reportIds.length && !messageIds.length) {
    return new Set<string>()
  }
  const messages = await messageRepository.findReportReferences(playerId, { reportIds, messageIds })
  return new Set(messages.map(({ _id, data }) => data?.reportId ?? _id.toString()))
}

// The orders that cancel a work or recall a fleet only have the id of its finish task.
async function findCancelledTasks(playerId: string, tasks: ITaskDocument[]) {
  const taskIds = unique(tasks.map(getCancelledTaskId))
  const cancelledTasks = await taskRepository.findPlayerTasksByIds(playerId, taskIds)
  return new Map(cancelledTasks.map((task) => [task._id.toString(), task]))
}

function getCancelledTaskId({ data }: ITaskDocument) {
  return 'finishTaskId' in data ? data.finishTaskId : undefined
}

function unique(values: (string | undefined)[]) {
  return [...new Set(values.filter((value) => value !== undefined))]
}

export default { getTasks }
