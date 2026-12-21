import mongoose, { Model, Schema, Document } from 'mongoose'

import { IPoint } from '../../../domain/types/IPoint'

const PointSchema = new Schema({
  playerId: { type: String, required: true },
  taskId: { type: String, required: true },

  points: { type: Number, required: true },

  sourceId: { type: String, required: true },
  sourceName: { type: String, required: true },

  type: { type: String, required: true },

  second: { type: Number, required: true }
})

PointSchema.index({ playerId: 1, points: 1 })

export interface IPointDocument extends IPoint, Document {
  _id: mongoose.Types.ObjectId
}

const PointModel: Model<IPointDocument> = mongoose.model<IPointDocument>('Point', PointSchema)

export default PointModel
