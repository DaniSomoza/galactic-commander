import mongoose, { Schema } from 'mongoose'

const schema = new Schema({
  _id: { type: String, default: 'engine' },
  lastProcessedTime: { type: Number, required: true },
  processingLockId: { type: String, default: null },
  processingLockExpiresAt: { type: Number, default: null }
})

export default mongoose.model('EngineState', schema, 'engine')
