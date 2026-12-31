import { TaskType } from './ITask'

// A value and the simulation second where it happened. MongoDB compares the fields in this order,
// so $max keeps the highest value.
export type EngineRecord = { value: number; second: number }

// Real work of one simulation second with tasks. The engine can need several batches and attempts to
// complete it: an order without date runs in the last processed second, and an unexpected exception
// repeats the tasks that were not confirmed. All of them are added here.
export type SecondStats = {
  second: number
  // version of the game that did the last work. Without it in local, and before the v0.0.2
  version?: string
  // real time of the first and the last work
  startedAt: number
  endedAt: number
  // time spent working, without the waits between cycles
  durationMs: number
  // real time minus the simulation second, at the first and the last work. It only grows
  lagStartMs: number
  lagEndMs: number
  // processed and rejected tasks. A task without commit is not here
  tasks: number
  tasksByType: Partial<Record<TaskType, number>>
  rejected: number
  // times that MongoDB repeated a transaction, whatever the number of its tasks
  retries: number
  // attempts of the second that ended with an unexpected exception
  failures: number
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
