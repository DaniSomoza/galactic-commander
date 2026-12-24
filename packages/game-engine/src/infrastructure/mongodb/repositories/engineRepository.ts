import EngineState from '../models/EngineState'
import getSecond from '../../../domain/shared/getSecond'

const id = 'engine'

async function initialize() {
  await EngineState.updateOne(
    { _id: id },
    { $setOnInsert: { lastProcessedTime: getSecond(Date.now()) } },
    { upsert: true }
  )
}

function getState() {
  return EngineState.findById(id).orFail().exec()
}

function updateLastProcessedTime(lastProcessedTime: number) {
  return EngineState.updateOne({ _id: id }, { $max: { lastProcessedTime } }).exec()
}

// Only one cycle can take the lock. A crashed worker's lease expires.
async function acquireProcessingLock(lockId: string, now: number, lockDuration: number) {
  return EngineState.findOneAndUpdate(
    {
      _id: id,
      $or: [{ processingLockExpiresAt: null }, { processingLockExpiresAt: { $lte: now } }]
    },
    {
      $set: {
        processingLockId: lockId,
        processingLockExpiresAt: now + lockDuration
      }
    },
    { returnDocument: 'after' }
  ).exec()
}

// A conditional write in the same transaction fences out a previous owner. A read alone
// could see a stale snapshot. Increment the version even for two writes in the same millisecond.
async function guardProcessingLock(lockId: string, duration: number) {
  const now = Date.now()
  const { matchedCount } = await EngineState.updateOne(
    { _id: id, processingLockId: lockId, processingLockExpiresAt: { $gt: now } },
    { $inc: { __v: 1 }, $set: { processingLockExpiresAt: now + duration } }
  ).exec()
  if (!matchedCount) {
    throw new Error('Processing lock lost')
  }
}

// Stores the last processed second and extends the lock. Returns false if the lock is not owned
// anymore (it expired and another engine cycle took it)
async function renewProcessingLock(
  lockId: string,
  lastProcessedTime: number,
  now: number,
  lockDuration: number
) {
  const { matchedCount } = await EngineState.updateOne(
    { _id: id, processingLockId: lockId },
    { $max: { lastProcessedTime }, $set: { processingLockExpiresAt: now + lockDuration } }
  ).exec()

  return matchedCount === 1
}

// Releases the lock (only if it is still owned) and optionally stores the last processed second
async function releaseProcessingLock(lockId: string, lastProcessedTime?: number) {
  const { matchedCount } = await EngineState.updateOne(
    { _id: id, processingLockId: lockId },
    {
      $set: {
        processingLockId: null,
        processingLockExpiresAt: null
      },
      ...(lastProcessedTime !== undefined ? { $max: { lastProcessedTime } } : {})
    }
  ).exec()

  return matchedCount === 1
}

const engineRepository = {
  initialize,
  getState,
  updateLastProcessedTime,
  acquireProcessingLock,
  guardProcessingLock,
  renewProcessingLock,
  releaseProcessingLock
}

export default engineRepository
