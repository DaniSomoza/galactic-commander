import mongoose, { Schema } from 'mongoose'

import { SecondStats } from '../../../domain/types/IEngineStats'

// A single document with the second that the engine has not completed yet.
const schema = new Schema<{ _id: string; stats: SecondStats }>(
  { _id: String, stats: Schema.Types.Mixed },
  { versionKey: false }
)

export default mongoose.model('EngineOpenSecond', schema, 'engine_open_second')
