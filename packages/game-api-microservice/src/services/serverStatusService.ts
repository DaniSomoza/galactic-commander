import mongoose from 'mongoose'

import getServerHealth, {
  NORMAL_LAG,
  REPEATED_FAILURES
} from 'game-engine/dist/domain/engine/getServerHealth'
import getStartOfHour from 'game-engine/dist/domain/engine/getStartOfHour'
import summarizeEngineHours from 'game-engine/dist/domain/engine/summarizeEngineHours'
import getSecond from 'game-engine/dist/domain/shared/getSecond'
import engineRepository from 'game-engine/dist/infrastructure/mongodb/repositories/engineRepository'
import engineStatsRepository from 'game-engine/dist/infrastructure/mongodb/repositories/engineStatsRepository'
import taskRepository from 'game-engine/dist/infrastructure/mongodb/repositories/taskRepository'

import { FailingTaskType, ServerPeriodType, ServerStatusType } from '../types/ServerStatus'

const DAY = 86_400_000
const SLOWEST_SECONDS = 10

// Every open page asks for the status, so they share the same answer for some seconds.
const CACHE_TIME = 5_000
let cache: { status: Promise<ServerStatusType>; expiresAt: number } | undefined

function getServerStatus(): Promise<ServerStatusType> {
  const now = Date.now()
  if (!cache || cache.expiresAt <= now) {
    const status = readServerStatus(now)
    cache = { status, expiresAt: now + CACHE_TIME }
    status.catch(() => {
      cache = undefined
    })
  }
  return cache.status
}

async function readServerStatus(checkedAt: number): Promise<ServerStatusType> {
  // Read the clock first: the work that finished before it is already saved.
  const { lastProcessedTime } = await engineRepository.getState()
  const second = getSecond(checkedAt)
  const lagMs = Math.max(0, second - lastProcessedTime)
  const failingTasks = await findFailingTasks()

  return {
    checkedAt,
    health: getServerHealth(lagMs, failingTasks.length > 0),
    lastProcessedTime,
    lagMs,
    pendingTasks: await engineStatsRepository.countPendingTasks(),
    overdueTasks: await engineStatsRepository.countOverdueTasks(second - NORMAL_LAG),
    failingTasks,
    blockedSecond: await findBlockedSecond(lastProcessedTime),
    blocked: await engineStatsRepository.countBlockedWork(lastProcessedTime),
    ...(await getPeriods(checkedAt - DAY))
  }
}

async function findFailingTasks(): Promise<FailingTaskType[]> {
  const failures = await engineStatsRepository.findRepeatedFailures(REPEATED_FAILURES)
  const ids = failures.map(({ _id }) => new mongoose.Types.ObjectId(_id))
  const pending = await taskRepository.findPendingByIds(ids)
  const pendingIds = new Set(pending.map(({ _id }) => _id.toString()))

  return failures
    .filter(({ _id }) => pendingIds.has(_id))
    .map(({ _id, type, error, attempts, firstFailedAt, lastFailedAt }) => ({
      taskId: _id,
      type,
      error,
      attempts,
      firstFailedAt,
      lastFailedAt
    }))
}

// The saved second can be one that the engine completed in the last minute.
async function findBlockedSecond(lastProcessedTime: number) {
  const openSecond = await engineStatsRepository.findOpenSecond()
  const isBlocked = openSecond && openSecond.failures > 0 && openSecond.second >= lastProcessedTime
  return isBlocked ? openSecond : null
}

async function getPeriods(yesterday: number) {
  const hours = await engineStatsRepository.findHours()
  const lastDayFrom = getStartOfHour(yesterday)

  const getPeriod = async (from: number): Promise<ServerPeriodType> => ({
    ...summarizeEngineHours(hours.filter(({ _id }) => _id >= getStartOfHour(from))),
    failedTasks: await engineStatsRepository.countFailures(getStartOfHour(from)),
    slowest: await engineStatsRepository.findSlowestSeconds(from, SLOWEST_SECONDS)
  })

  return { lastDayFrom, lastDay: await getPeriod(yesterday), total: await getPeriod(0) }
}

const serverStatusService = {
  getServerStatus
}

export default serverStatusService
