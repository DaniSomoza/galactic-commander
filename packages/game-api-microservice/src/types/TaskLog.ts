import { AllianceCommand } from 'game-engine/dist/domain/types/IAlliance'
import { TaskResult } from 'game-engine/dist/domain/types/ITask'
import { FleetTypes } from './Fleets'
import { PlanetType } from './Planet'
import { ResearchType } from './Research'
import { TaskStatus, TaskTypesTypes } from './Task'
import { UnitType } from './Unit'

// FINISHED: every task that is not pending
export const taskLogStatuses = ['FINISHED', 'PROCESSED', 'ERROR', 'CANCELLED', 'PENDING'] as const
export type TaskLogStatus = (typeof taskLogStatuses)[number]

export const taskLogCategories = ['FLEET', 'RESEARCH', 'BUILD', 'PLANET', 'ALLIANCE'] as const
export type TaskLogCategory = (typeof taskLogCategories)[number]

// from and to limit the execution date (the planned one for the pending tasks)
export type TaskLogQuery = {
  status: TaskLogStatus
  category?: TaskLogCategory
  from?: number
  to?: number
  page: number
}

export type TaskLogPlanetType = Pick<PlanetType, 'name' | 'imgUrl' | 'coordinates'>

// Only what the log draws. An order can name a unit that the player has not discovered, so the log
// never has its stats, cost or bonus.
export type TaskLogUnitsType = {
  unit: Pick<UnitType, 'name' | 'type' | 'isHero'>
  amount: number
}

// What a task did or will do. Each type of task only has some of the fields.
export type TaskLogDetailsType = {
  planet?: TaskLogPlanetType

  fromPlanet?: TaskLogPlanetType
  toPlanet?: TaskLogPlanetType
  fleetType?: FleetTypes
  isReturning?: boolean
  isRecalled?: boolean
  isAutomatic?: boolean
  // cargo of the fleet
  resources?: number
  deposit?: number

  units?: TaskLogUnitsType[]
  // Only in a departure that was not equal to its order: what the player had requested
  requested?: { units?: TaskLogUnitsType[]; resources?: number }
  researches?: Pick<ResearchType, 'name'>[]

  resourceCost?: number
  duration?: number

  alliance?: { action: AllianceCommand['action']; target?: string }
}

// What the action achieved, apart from the status of the task: a lost battle is a processed task.
export type TaskLogResultType = Omit<TaskResult, 'losses' | 'landed' | 'departed'> & {
  losses?: TaskLogUnitsType[]
  landed?: TaskLogUnitsType[]
}

export type TaskLogEntryType = {
  taskId: string
  type: TaskTypesTypes
  status: TaskStatus
  createdAt: number
  executeTaskAt: number | null
  processedAt: number | null
  errorDetails: string | null
  details: TaskLogDetailsType
  result: TaskLogResultType
}

export type getTasksResponseType = { tasks: TaskLogEntryType[]; total: number; pages: number }
