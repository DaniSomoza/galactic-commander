import mongoose, { Schema } from 'mongoose'

import { IEngineFailure } from '../../../domain/types/IEngineStats'

const schema = new Schema<IEngineFailure>(
  {
    // id of the task
    _id: { type: String, required: true },
    type: { type: String, required: true },
    error: { type: String, required: true },
    attempts: { type: Number, required: true },
    firstFailedAt: { type: Number, required: true },
    lastFailedAt: { type: Number, required: true }
  },
  { versionKey: false }
)

export default mongoose.model<IEngineFailure>('EngineFailure', schema, 'engine_failures')
