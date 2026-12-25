import mongoose, { Schema, Model, Document } from 'mongoose'

import { IConquest, IPlanet } from '../../../domain/types/IPlanet'
import { BuildUnitsQueueSchema, BuildUnitsSchema, IUnitDocument } from './UnitModel'

const ConquestSchema = new Schema(
  {
    playerId: { type: String, required: true },
    startedAt: { type: Number, required: true },
    endsAt: { type: Number, required: true },
    taskId: { type: String, required: true }
  },
  { _id: false }
)

const PlanetSchema: Schema = new Schema(
  {
    name: { type: String, required: true },
    description: String,
    imgUrl: { type: String, required: true },
    ownerId: {
      type: String,
      required: false,
      default: null
    },
    lastBattleAt: Number,
    colonizedAt: { type: Number },
    resources: { type: Number, required: true },
    resourceQuality: { type: Number, required: true },
    lastResourceProductionTime: { type: Number, required: true },
    coordinates: {
      galaxy: { type: Number, required: true },
      sector: { type: Number, required: true },
      system: { type: Number, required: true },
      planet: { type: Number, required: true }
    },
    isSpecial: { type: Boolean, required: true, default: false },
    isPrincipal: { type: Boolean, required: true, default: false },
    isExplored: { type: Boolean, required: true, default: false },
    conquests: [ConquestSchema],
    specials: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Special',
        required: false
      }
    ],
    unitBuild: {
      troops: {
        activeBuild: {
          type: BuildUnitsSchema,
          required: false,
          default: undefined
        },
        queue: [{ type: BuildUnitsQueueSchema }]
      },
      spaceships: {
        activeBuild: {
          type: BuildUnitsSchema,
          required: false,
          default: undefined
        },
        queue: [{ type: BuildUnitsQueueSchema }]
      },
      defenses: {
        activeBuild: {
          type: BuildUnitsSchema,
          required: false,
          default: undefined
        },
        queue: [{ type: BuildUnitsQueueSchema }]
      }
    },
    units: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Unit',
        required: true
      }
    ],
    exploredBy: [{ type: String, default: [] }]
  },
  {
    timestamps: true
  }
)

// planets by coordinates and by system (planetRepository)
PlanetSchema.index({
  'coordinates.galaxy': 1,
  'coordinates.sector': 1,
  'coordinates.system': 1,
  'coordinates.planet': 1
})

// Planets explored by a player (planetRepository.findExploredPlanets).
PlanetSchema.index({ exploredBy: 1 })

// Only planets under conquest are indexed (planetRepository.findConquestsInSight).
PlanetSchema.index({ 'conquests.endsAt': 1 }, { sparse: true })

export interface IPlanetDocument extends IPlanet, Document {
  _id: mongoose.Types.ObjectId

  lastBattleAt?: number
  conquests: IConquest[]
  units: IUnitDocument[]

  exploredBy: string[]
}

const PlanetModel: Model<IPlanetDocument> = mongoose.model<IPlanetDocument>('Planet', PlanetSchema)

export default PlanetModel
