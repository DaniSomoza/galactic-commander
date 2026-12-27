import { IEngineFailure, IEngineHour, SecondStats } from '../../../domain/types/IEngineStats'
import EngineFailureModel from '../models/EngineFailureModel'
import EngineHourModel from '../models/EngineHourModel'
import EngineOpenSecondModel from '../models/EngineOpenSecondModel'
import FleetModel from '../models/FleetModel'
import PlanetModel from '../models/PlanetModel'
import PlayerModel from '../models/PlayerModel'
import getTaskModel from '../models/TaskModel'
import getStartOfHour from '../../../domain/engine/getStartOfHour'
import { PENDING_TASK_STATUS } from '../../../domain/types/ITask'

// Details that an hour keeps, so its size does not depend on the number of slow seconds.
export const SLOWEST_PER_HOUR = 20

const BUILD_LINES = ['troops', 'spaceships', 'defenses']

// Adds the work done since the last time to what the hour already has.
async function addToHour({
  _id,
  histogram,
  slowest,
  longest,
  maxLag,
  mostTasks,
  ...counters
}: IEngineHour) {
  const ranges = Object.entries(histogram).map(([range, amount]) => [`histogram.${range}`, amount])
  await EngineHourModel.updateOne(
    { _id },
    {
      $inc: { ...counters, ...Object.fromEntries(ranges) },
      ...(longest ? { $max: { longest, maxLag, mostTasks } } : {}),
      $push: { slowest: { $each: slowest, $sort: { durationMs: -1 }, $slice: SLOWEST_PER_HOUR } }
    },
    { upsert: true }
  ).exec()
}

async function addFailure({
  _id,
  type,
  error,
  attempts,
  firstFailedAt,
  lastFailedAt
}: IEngineFailure) {
  await EngineFailureModel.updateOne(
    { _id },
    {
      $set: { type, error },
      $inc: { attempts },
      $min: { firstFailedAt },
      $max: { lastFailedAt }
    },
    { upsert: true }
  ).exec()
}

// The details of the slowest seconds are not kept for the whole game, the totals are.
async function deleteDetails(before: number) {
  await EngineHourModel.updateMany(
    { _id: { $lt: before }, slowest: { $exists: true } },
    { $unset: { slowest: 1 } }
  ).exec()
}

const openSecondId = 'open'

async function saveOpenSecond(stats: SecondStats) {
  await EngineOpenSecondModel.updateOne(
    { _id: openSecondId },
    { $set: { stats } },
    { upsert: true }
  ).exec()
}

async function findOpenSecond() {
  const document = await EngineOpenSecondModel.findById(openSecondId).lean().exec()
  return document?.stats ?? null
}

// Finds and deletes it, so only one engine continues with it.
async function takeOpenSecond() {
  const document = await EngineOpenSecondModel.findByIdAndDelete(openSecondId).lean().exec()
  return document?.stats ?? null
}

function findHours() {
  return EngineHourModel.find().select('-slowest').sort({ _id: 1 }).lean().exec()
}

// By the real time when the engine worked on them. The first hour can have older ones.
function findSlowestSeconds(from: number, limit: number) {
  return EngineHourModel.aggregate<SecondStats>([
    { $match: { _id: { $gte: getStartOfHour(from) } } },
    { $unwind: '$slowest' },
    { $replaceRoot: { newRoot: '$slowest' } },
    { $match: { endedAt: { $gte: from } } },
    { $sort: { durationMs: -1 } },
    { $limit: limit }
  ]).exec()
}

function countFailures(from: number) {
  return EngineFailureModel.countDocuments({ lastFailedAt: { $gte: from } }).exec()
}

function findRepeatedFailures(attempts: number) {
  return EngineFailureModel.find({ attempts: { $gte: attempts } })
    .sort({ lastFailedAt: -1 })
    .lean()
    .exec()
}

async function countPendingTasks() {
  return getTaskModel().countDocuments({ status: PENDING_TASK_STATUS }).exec()
}

// An order without date must run at once, so it counts from its creation.
async function countOverdueTasks(time: number) {
  return getTaskModel()
    .countDocuments({
      status: PENDING_TASK_STATUS,
      $or: [
        { executeTaskAt: { $lt: time } },
        { executeTaskAt: null, createdAt: { $lt: new Date(time) } }
      ]
    })
    .exec()
}

// Work that had to finish before a second that the engine already completed, so nothing will
// finish it. A stopped or slow engine does not have any.
async function countBlockedWork(lastProcessedTime: number) {
  const isBlocked = { $lt: lastProcessedTime }
  const fleets = await FleetModel.countDocuments({
    isFinished: false,
    isStationed: false,
    arriveAt: isBlocked
  }).exec()
  const researches = await PlayerModel.countDocuments({
    'researches.activeResearch.executeTaskAt': isBlocked
  }).exec()
  let builds = 0
  for (const line of BUILD_LINES) {
    builds += await PlanetModel.countDocuments({
      [`unitBuild.${line}.activeBuild.executeTaskAt`]: isBlocked
    }).exec()
  }
  return { fleets, researches, builds }
}

const engineStatsRepository = {
  countPendingTasks,
  countOverdueTasks,
  countBlockedWork,
  addToHour,
  addFailure,
  deleteDetails,
  saveOpenSecond,
  findOpenSecond,
  takeOpenSecond,
  findHours,
  findSlowestSeconds,
  countFailures,
  findRepeatedFailures
}

export default engineStatsRepository
