import { TaskType } from './ITask'

// A value and the simulation second where it happened. MongoDB compares the fields in this order,
// so $max keeps the highest value.
export type EngineRecord = { value: number; second: number }

// Real work of one simulation second with tasks. The same second can be processed more than once:
// an order without date runs in the last processed second.
export type SecondStats = {
  second: number
  startedAt: number
  durationMs: number
  // real time minus the simulation second
  lagStartMs: number
  lagEndMs: number
  // processed and rejected tasks
  tasks: number
  tasksByType: Partial<Record<TaskType, number>>
  rejected: number
  // extra attempts of the transactions
  retries: number
  battles: number
  // players and units that fought in those battles
  battlePlayers: number
  battleUnits: number
}

// Everything that the engine did in one real hour.
export interface IEngineHour {
  _id: number
  processed: number
  rejected: number
  failedCycles: number
  // seconds with tasks, and the time spent on them
  seconds: number
  totalMs: number
  // seconds that took more than one second
  slowSeconds: number
  // seconds by duration: the position in DURATION_LIMITS, or the next one for the slowest
  histogram: Record<string, number>
  longest?: EngineRecord
  maxLag?: EngineRecord
  mostTasks?: EngineRecord
  slowest: SecondStats[]
}

// A task that threw an unexpected exception. It stays pending and the engine tries it again.
export interface IEngineFailure {
  _id: string
  type: TaskType
  // class of the exception, never its message: it can have data of the players
  error: string
  attempts: number
  firstFailedAt: number
  lastFailedAt: number
}
