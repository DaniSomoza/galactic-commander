import mongoose from 'mongoose'

import UniverseModel from '../models/UniverseModel'

async function findUniverses() {
  return UniverseModel.find({}).exec()
}

async function findUniverseByName(name: string) {
  return UniverseModel.findOne({ name }).exec()
}

async function findUniverseById(universeId: string) {
  return UniverseModel.findOne({ _id: universeId }).exec()
}

async function updateLastProcessedTime(
  universeId: mongoose.Types.ObjectId,
  lastProcessedTime: number
) {
  return UniverseModel.updateOne({ _id: universeId }, { $max: { lastProcessedTime } }).exec()
}

// Atomically takes the processing lock of the universe (only one engine cycle, or engine replica,
// can process a universe at the same time). An expired lock (e.g. the engine crashed while it was
// processing the universe) can be taken again. Returns null if the universe is locked.
async function acquireProcessingLock(
  universeId: mongoose.Types.ObjectId,
  lockId: string,
  now: number,
  lockDuration: number
) {
  return UniverseModel.findOneAndUpdate(
    {
      _id: universeId,
      $or: [
        { isProcessingInProgress: false },
        { processingLockExpiresAt: null },
        { processingLockExpiresAt: { $lte: now } }
      ]
    },
    {
      $set: {
        isProcessingInProgress: true,
        processingLockId: lockId,
        processingLockExpiresAt: now + lockDuration
      }
    },
    { returnDocument: 'after' }
  ).exec()
}

// A conditional write in the same transaction fences out a previous owner. A read alone
// could see a stale snapshot. Increment the version even for two writes in the same millisecond.
async function guardProcessingLock(
  universeId: mongoose.Types.ObjectId,
  lockId: string,
  duration: number
) {
  const now = Date.now()
  const { matchedCount } = await UniverseModel.updateOne(
    { _id: universeId, processingLockId: lockId, processingLockExpiresAt: { $gt: now } },
    { $inc: { __v: 1 }, $set: { processingLockExpiresAt: now + duration } }
  ).exec()
  if (!matchedCount) {
    throw new Error(`processing lock lost for universe ${universeId.toString()}`)
  }
}

// Stores the last processed second and extends the lock. Returns false if the lock is not owned
// anymore (it expired and another engine cycle took it)
async function renewProcessingLock(
  universeId: mongoose.Types.ObjectId,
  lockId: string,
  lastProcessedTime: number,
  now: number,
  lockDuration: number
) {
  const { matchedCount } = await UniverseModel.updateOne(
    { _id: universeId, processingLockId: lockId },
    { $max: { lastProcessedTime }, $set: { processingLockExpiresAt: now + lockDuration } }
  ).exec()

  return matchedCount === 1
}

// Releases the lock (only if it is still owned) and optionally stores the last processed second
async function releaseProcessingLock(
  universeId: mongoose.Types.ObjectId,
  lockId: string,
  lastProcessedTime?: number
) {
  const { matchedCount } = await UniverseModel.updateOne(
    { _id: universeId, processingLockId: lockId },
    {
      $set: {
        isProcessingInProgress: false,
        processingLockId: null,
        processingLockExpiresAt: null
      },
      ...(lastProcessedTime !== undefined ? { $max: { lastProcessedTime } } : {})
    }
  ).exec()

  return matchedCount === 1
}

const universeRepository = {
  findUniverses,
  findUniverseById,
  findUniverseByName,
  updateLastProcessedTime,
  acquireProcessingLock,
  guardProcessingLock,
  renewProcessingLock,
  releaseProcessingLock
}

export default universeRepository
