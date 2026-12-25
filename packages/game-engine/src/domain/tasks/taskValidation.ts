import { allianceNamePattern } from '../types/IAlliance'
import { fleetTypes } from '../types/IFleet'
import Joi from 'joi'
import {
  ITask,
  TaskType,
  UPDATE_RESEARCH_QUEUE,
  UPDATE_BUILD_UNITS_QUEUE,
  NEW_PLAYER_TASK_TYPE,
  START_RESEARCH_TASK_TYPE,
  FINISH_RESEARCH_TASK_TYPE,
  START_BUILD_UNITS_TASK_TYPE,
  FINISH_BUILD_UNITS_TASK_TYPE,
  CANCEL_RESEARCH_TASK_TYPE,
  CANCEL_BUILD_UNITS_TASK_TYPE,
  START_FLEET_TASK_TYPE,
  FINISH_FLEET_TASK_TYPE,
  RECALL_FLEET_TASK_TYPE,
  STOP_EXPLORATION_TASK_TYPE,
  CONTINUE_EXPLORATION_TASK_TYPE,
  ABANDON_PLANET_TASK_TYPE,
  FINISH_CONQUEST_TASK_TYPE
} from '../types/ITask'
import GameEngineError from '../errors/GameEngineError'

const id = Joi.string().hex().length(24).required()
const value = Joi.number().min(0).max(Number.MAX_SAFE_INTEGER).required()
const amount = value.integer().positive()
const research = { playerId: id, researchId: id }
const build = { unitId: id, amount }
const units = Joi.array()
  .items(
    Joi.object({
      unit: Joi.object({ name: Joi.string().required() }).unknown().required(),
      amount
    })
  )
  .min(1)
  .unique('unit.name')
  .required()
const flight = {
  playerId: id,
  fromPlanetId: id,
  toPlanetId: id,
  units,
  resources: value.integer(),
  deposit: value.integer().optional(),
  fleetType: Joi.string()
    .valid(...fleetTypes)
    .required(),
  isAutomatic: Joi.boolean().when('fleetType', {
    not: 'EXPLORE_FLEET_TYPE',
    then: Joi.forbidden()
  })
}

// The uploader converts raster images to a single bounded PNG.
const cover = Joi.string()
  .allow('')
  .max(280000)
  .pattern(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/)
  .custom((value: string, helpers) => {
    const png = Buffer.from(value.slice(22), 'base64')
    if (
      png.length < 33 ||
      png.subarray(0, 16).toString('hex') !== '89504e470d0a1a0a0000000d49484452' ||
      !png.readUInt32BE(16) ||
      !png.readUInt32BE(20) ||
      png.readUInt32BE(16) > 960 ||
      png.readUInt32BE(20) > 360
    ) {
      return helpers.error('any.invalid')
    }
    return value
  })
export const allianceCommand = Joi.alternatives()
  .try(
    Joi.object({
      action: Joi.valid('create').required(),
      name: Joi.string().trim().min(2).max(40).pattern(allianceNamePattern).required()
    }),
    Joi.object({
      action: Joi.valid('invite', 'kick').required(),
      allianceId: id,
      target: Joi.string().trim().max(80).required()
    }),
    Joi.object({
      action: Joi.valid('edit').required(),
      allianceId: id,
      description: Joi.string().allow('').max(2000).required(),
      cover: cover.required()
    }),
    Joi.object({ action: Joi.valid('accept').required(), messageId: id }),
    Joi.object({ action: Joi.valid('leave').required(), allianceId: id })
  )
  .required()

export const schemas = {
  ALLIANCE_TASK: Joi.object({ playerId: id, command: allianceCommand }),
  [UPDATE_RESEARCH_QUEUE]: Joi.object({
    playerId: id,
    queue: Joi.array().items(Joi.string()).required()
  }),
  [UPDATE_BUILD_UNITS_QUEUE]: Joi.object({
    playerId: id,
    planetId: id,
    unitType: Joi.string().valid('DEFENSE', 'TROOP', 'SPACESHIP').required(),
    queue: Joi.array()
      .items(Joi.object({ unitName: Joi.string().required(), amount }))
      .required()
  }),
  [NEW_PLAYER_TASK_TYPE]: Joi.object({
    username: Joi.string().required(),
    email: Joi.string().required(),
    raceId: id
  }),
  [START_RESEARCH_TASK_TYPE]: Joi.object(research),
  [FINISH_RESEARCH_TASK_TYPE]: Joi.object({
    ...research,
    researchDuration: value,
    researchResourceCost: value
  }),
  [START_BUILD_UNITS_TASK_TYPE]: Joi.object({
    playerId: id,
    planetId: id,
    build: Joi.object(build).required()
  }),
  [FINISH_BUILD_UNITS_TASK_TYPE]: Joi.object({
    playerId: id,
    planetId: id,
    build: Joi.object({
      ...build,
      unitType: Joi.string().valid('DEFENSE', 'TROOP', 'SPACESHIP').required(),
      energy: value.optional(),
      duration: value,
      resourceCost: value
    }).required()
  }),
  [CANCEL_RESEARCH_TASK_TYPE]: Joi.object({ playerId: id, finishTaskId: id }),
  [CANCEL_BUILD_UNITS_TASK_TYPE]: Joi.object({ playerId: id, planetId: id, finishTaskId: id }),
  [START_FLEET_TASK_TYPE]: Joi.object(flight),
  [FINISH_FLEET_TASK_TYPE]: Joi.object({ fleetId: id }),
  [RECALL_FLEET_TASK_TYPE]: Joi.object({ playerId: id, fleetId: id, finishTaskId: id }),
  [STOP_EXPLORATION_TASK_TYPE]: Joi.object({ playerId: id, fleetId: id, finishTaskId: id }),
  [CONTINUE_EXPLORATION_TASK_TYPE]: Joi.object({
    playerId: id,
    fromPlanetId: id,
    exploredPlanetId: id,
    units
  }),
  [ABANDON_PLANET_TASK_TYPE]: Joi.object({ playerId: id, planetId: id }),
  [FINISH_CONQUEST_TASK_TYPE]: Joi.object({ planetId: id })
} satisfies Record<TaskType, Joi.ObjectSchema>

export function validateTask(task: ITask<TaskType>): GameEngineError | undefined {
  if (!Object.prototype.hasOwnProperty.call(schemas, task.type)) {
    return new GameEngineError('UNKNOWN_TASK')
  }
  if (task.schemaVersion !== undefined && task.schemaVersion !== 1) {
    return new GameEngineError('UNSUPPORTED_TASK_VERSION')
  }
  if (
    !task.data ||
    schemas[task.type].validate(task.data, { convert: false }).error ||
    (task.executeTaskAt !== null &&
      (!Number.isSafeInteger(task.executeTaskAt) || task.executeTaskAt < 0))
  ) {
    return new GameEngineError('INVALID_TASK')
  }
}
