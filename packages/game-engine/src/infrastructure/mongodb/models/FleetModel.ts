import mongoose, { Schema, Model, Types, Document } from 'mongoose'

import { IFleet } from '../../../domain/types/IFleet'
import { IPlanetDocument } from './PlanetModel'
import { IUnitDocument } from './UnitModel'

const FleetUnitsSchema = new Schema(
  {
    unit: { type: Schema.Types.ObjectId, ref: 'Unit' },
    amount: { type: Number }
  },
  { _id: false }
)

export const FleetSchema = new Schema({
  playerId: { type: String, required: true },

  isStationed: { type: Boolean, default: false },
  stationedAt: Number,
  deposit: Number,
  units: [FleetUnitsSchema],

  isReturning: { type: Boolean, required: true, default: false },
  isRecalled: { type: Boolean, default: false },
  isAutomatic: { type: Boolean, default: false },
  isFinished: { type: Boolean, required: true, default: false },

  fromPlanet: { type: Schema.Types.ObjectId, ref: 'Planet', required: true },
  toPlanet: { type: Schema.Types.ObjectId, ref: 'Planet', required: true },

  arriveAt: { type: Number, required: true },
  startedAt: { type: Number, required: true },
  duration: { type: Number, required: true },

  fleetType: { type: String, required: true },
  resources: { type: Number, required: true, default: 0 },
  taskId: { type: String, required: false }
})

// One orbit per player and planet. The player index also covers the flight count.
FleetSchema.index(
  { toPlanet: 1, playerId: 1 },
  { unique: true, partialFilterExpression: { isStationed: true, isFinished: false } }
)
FleetSchema.index({ playerId: 1, isFinished: 1, isStationed: 1 })
// Flights arriving at or leaving a planet (fleetRepository.findFlightsOfOthers).
FleetSchema.index({ toPlanet: 1, isFinished: 1, isStationed: 1 })
FleetSchema.index({ fromPlanet: 1, isFinished: 1, isStationed: 1 })

export interface IFleetDocument extends IFleet, Document {
  _id: Types.ObjectId

  units: {
    amount: number
    unit: IUnitDocument
  }[]

  fromPlanet: IPlanetDocument
  toPlanet: IPlanetDocument
}

const FleetModel: Model<IFleetDocument> = mongoose.model<IFleetDocument>('Fleet', FleetSchema)

export default FleetModel
