import { model, Schema } from 'mongoose'

const schema = new Schema({
  universeId: { type: String, required: true },
  name: { type: String, required: true },
  founder: { type: String, required: true },
  members: [String],
  cover: { type: String, default: '' },
  description: { type: String, default: '' }
})
schema.index({ universeId: 1, members: 1 }, { unique: true })
schema.index({ universeId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })
export default model('Alliance', schema)
