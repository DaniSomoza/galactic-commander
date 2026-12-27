import mongoose, { Schema } from 'mongoose'

import { IEngineHour } from '../../../domain/types/IEngineStats'

// Written by engineStatsRepository only with operators, so several engines can share an hour.
const schema = new Schema<IEngineHour>(
  {
    // start of the hour
    _id: { type: Number, required: true },
    processed: Number,
    rejected: Number,
    failedCycles: Number,
    seconds: Number,
    totalMs: Number,
    slowSeconds: Number,
    histogram: Schema.Types.Mixed,
    longest: Schema.Types.Mixed,
    maxLag: Schema.Types.Mixed,
    mostTasks: Schema.Types.Mixed,
    slowest: Schema.Types.Mixed
  },
  { versionKey: false }
)

export default mongoose.model<IEngineHour>('EngineHour', schema, 'engine_hours')
