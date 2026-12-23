import { model, Schema } from 'mongoose'

const schema = new Schema({
  name: { type: String, required: true },
  founder: { type: String, required: true },
  members: [String],
  cover: { type: String, default: '' },
  description: { type: String, default: '' }
})
schema.index({ members: 1 }, { unique: true })
schema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })
export default model('Alliance', schema)
