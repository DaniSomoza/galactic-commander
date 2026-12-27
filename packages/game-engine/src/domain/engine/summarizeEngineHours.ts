import { EngineRecord, IEngineHour } from '../types/IEngineStats'
import { getPercentile } from './durationHistogram'

export type EngineSummary = {
  processed: number
  rejected: number
  failedCycles: number
  seconds: number
  slowSeconds: number
  meanMs: number
  // approximate, see getPercentile
  p95Ms: number
  p99Ms: number
  longest?: EngineRecord
  maxLag?: EngineRecord
  mostTasks?: EngineRecord
}

function getHighest(records: (EngineRecord | undefined)[]) {
  return records.reduce(
    (highest, record) => (record && record.value > (highest?.value ?? -1) ? record : highest),
    undefined
  )
}

function summarizeEngineHours(hours: Omit<IEngineHour, 'slowest'>[]): EngineSummary {
  const add = (
    field: 'processed' | 'rejected' | 'failedCycles' | 'seconds' | 'slowSeconds' | 'totalMs'
  ) => hours.reduce((sum, hour) => sum + (hour[field] ?? 0), 0)

  const histogram: Record<string, number> = {}
  for (const hour of hours) {
    for (const [range, amount] of Object.entries(hour.histogram ?? {})) {
      histogram[range] = (histogram[range] ?? 0) + amount
    }
  }
  const seconds = add('seconds')
  const longest = getHighest(hours.map((hour) => hour.longest))
  const longestMs = longest?.value ?? 0

  return {
    processed: add('processed'),
    rejected: add('rejected'),
    failedCycles: add('failedCycles'),
    seconds,
    slowSeconds: add('slowSeconds'),
    meanMs: seconds ? add('totalMs') / seconds : 0,
    p95Ms: getPercentile(histogram, 95, longestMs),
    p99Ms: getPercentile(histogram, 99, longestMs),
    longest,
    maxLag: getHighest(hours.map((hour) => hour.maxLag)),
    mostTasks: getHighest(hours.map((hour) => hour.mostTasks))
  }
}

export default summarizeEngineHours
