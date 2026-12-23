import { Db } from 'mongodb'

// Schema defaults do not apply to countDocuments on pre-orbit flights.
export async function up(db: Db) {
  await db
    .collection('fleets')
    .updateMany(
      { isFinished: false, isStationed: { $exists: false } },
      { $set: { isStationed: false } }
    )
}

export async function down(db: Db) {
  await db
    .collection('fleets')
    .updateMany({ isFinished: false, isStationed: false }, { $unset: { isStationed: '' } })
}
