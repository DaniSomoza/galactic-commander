import mongoose, { Schema, Model, Types, Document } from 'mongoose'
import { IPlayerUnits } from '../../../domain/types/IPlayerUnits'
import { IPlanetDocument } from './PlanetModel'
import { IUnitDocument } from './UnitModel'
import { IPlayerDocument } from './PlayerModel'

const PlanetUnitsSchema = new Schema(
  {
    unit: { type: Schema.Types.ObjectId, ref: 'Unit' },
    amount: { type: Number }
  },
  { _id: false }
)

const PlayerUnitsSchema = new Schema({
  // null for the neutral units of the initial garrisons
  player: { type: Schema.Types.ObjectId, ref: 'Player', default: null },
  stationedAt: Number,
  units: [PlanetUnitsSchema],
  planet: { type: Schema.Types.ObjectId, ref: 'Planet', required: true }
})

// units of a player in a planet and units in a planet (playerUnitsRepository)
PlayerUnitsSchema.index({ player: 1, planet: 1 })
PlayerUnitsSchema.index({ planet: 1 })

export interface IPlayerUnitsDocument extends IPlayerUnits, Document {
  _id: Types.ObjectId

  player: IPlayerDocument | null

  units: {
    amount: number
    unit: IUnitDocument
  }[]

  planet: IPlanetDocument
}

const PlayerUnitsModel: Model<IPlayerUnitsDocument> = mongoose.model<IPlayerUnitsDocument>(
  'PlayerUnits',
  PlayerUnitsSchema
)

export default PlayerUnitsModel
