import { ServerHealth } from 'game-engine/dist/domain/engine/getServerHealth'
import { EngineSummary } from 'game-engine/dist/domain/engine/summarizeEngineHours'
import { IEngineFailure, SecondStats } from 'game-engine/dist/domain/types/IEngineStats'

export type ServerPeriodType = EngineSummary & {
  // tasks that threw an unexpected exception, each one counted once
  failedTasks: number
  slowest: SecondStats[]
}

export type FailingTaskType = Omit<IEngineFailure, '_id'> & { taskId: string }

// Only totals: the page is for every player, so it never has names, planets or data of the tasks.
export type ServerStatusType = {
  checkedAt: number
  health: ServerHealth
  lastProcessedTime: number
  lagMs: number
  pendingTasks: number
  overdueTasks: number
  // pending tasks that failed several times: they stop the whole game
  failingTasks: FailingTaskType[]
  // work that had to finish and will not finish alone
  blocked: { fleets: number; researches: number; builds: number }
  // second that the engine cannot complete, with the work of all its attempts
  blockedSecond: SecondStats | null
  // The totals are saved by hours, so they start at the beginning of the first one.
  // The slowest seconds are the ones of the exact last 24 hours.
  lastDayFrom: number
  lastDay: ServerPeriodType
  total: ServerPeriodType
}

export type getServerStatusResponseType = { status: ServerStatusType }
