import mongoose from 'mongoose'
import runInTransaction from '../infrastructure/mongodb/runInTransaction'
import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../infrastructure/mongodb/repositories/fleetRepository'
import messageRepository from '../infrastructure/mongodb/repositories/messageRepository'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'
import playerUnitsRepository from '../infrastructure/mongodb/repositories/playerUnitsRepository'
import raceRepository from '../infrastructure/mongodb/repositories/raceRepository'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import pirates from '../assets/races/pirates'
import { AVAILABLE_PLANET_TEST_1, PRINCIPAL_PLANET_TEST_1 } from './mocks/planetMocks'
import {
  EXPLORATION_REPORT_MESSAGE_TYPE,
  ExplorationReportMessageData
} from '../domain/types/IMessage'
import {
  ERROR_TASK_STATUS,
  FINISH_FLEET_TASK_TYPE,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS
} from '../domain/types/ITask'
import { testInvisibleUnit, testRaceProbeUnit, testRaceSpaceshipUnit } from './mocks/unitMocks'
import {
  FleetTestContext,
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'

// explore fleets always contain a single probe
async function startExploreFleet(context: FleetTestContext, probesInThePlanet = 1) {
  await addUnitsToPlanet(context.player, context.fromPlanet, [
    { unitName: testRaceProbeUnit.name, amount: probesInThePlanet }
  ])

  const startTask = await createStartFleetTestTask(context, [
    { unitName: testRaceProbeUnit.name, amount: 1 }
  ])

  await processTestTasks([startTask], context.state)

  const [fleet] = await fleetRepository.findFleetsByPlayerId(context.player._id.toString())

  const [finishFleetTask] = await taskRepository.getPendingTasksByType(
    fleet.arriveAt,
    FINISH_FLEET_TASK_TYPE
  )

  return { fleet, finishFleetTask }
}

async function createPlanetOwner(context: FleetTestContext) {
  const race = (await raceRepository.findRaceByName(pirates.name))!

  const owner = await PlayerModel.create({
    user: { username: 'planet_owner_test', email: 'planet_owner@test.com' },
    race,
    planets: {
      principal: context.toPlanet,
      colonies: [context.toPlanet]
    },
    perks: [],
    researches: { researched: [], queue: [] }
  })

  context.toPlanet.ownerId = owner._id.toString()
  context.toPlanet.resources = 1_000
  context.toPlanet.lastResourceProductionTime = context.state.lastProcessedTime
  await context.toPlanet.save()

  return owner
}

describe('process finish fleet task', () => {
  it('runs fleet and garrison populate reads sequentially inside a transaction', async () => {
    const context = await getFleetTestContext()
    const { fleet } = await startExploreFleet(context, 2)
    const playerId = context.player._id.toString()
    const planetId = context.fromPlanet._id.toString()

    // Measure driver reads, since one awaited Mongoose query can launch several of them.
    const cursor = mongoose.mongo.FindCursor.prototype
    const toArray = cursor.toArray
    let active = 0
    let peak = 0
    const reads = jest.spyOn(cursor, 'toArray').mockImplementation(async function (
      this: mongoose.mongo.FindCursor
    ) {
      active++
      peak = Math.max(peak, active)
      try {
        return await toArray.call(this)
      } finally {
        active--
      }
    })

    try {
      await runInTransaction(async () => {
        await fleetRepository.findFleetById(fleet._id.toString())
        await fleetRepository.findFleetsByPlayerId(playerId)
        await playerUnitsRepository.findPlayerUnits(playerId)
        await playerUnitsRepository.findPlayerUnitsInThePlanet(playerId, planetId)
        await playerUnitsRepository.findUnitsInThePlanet(planetId)
      })
      expect(reads.mock.calls.length).toBeGreaterThan(5)
      expect(peak).toBe(1)
    } finally {
      reads.mockRestore()
    }
  })

  describe('explore fleets', () => {
    it('rejects legacy snapshot fields before settlement', async () => {
      const context = await getFleetTestContext()
      const { fleet, finishFleetTask } = await startExploreFleet(context)
      await finishFleetTask.updateOne({ $set: { 'data.resources': 0 } })
      const task = await getTaskModel().findById(finishFleetTask._id).orFail()
      await processTestTasks([task], context.state)
      expect((await taskRepository.findTaskById(task._id))?.errorCode).toBe('INVALID_TASK')
      expect((await fleetRepository.findFleetById(String(fleet._id)))?.isFinished).toBe(false)
    })

    it.each(['missing', 'finished', 'stationed', 'superseded', 'wrong time'])(
      'rejects a %s flight without changing the fleet or planet',
      async (state) => {
        const context = await getFleetTestContext()
        const { fleet, finishFleetTask } = await startExploreFleet(context)
        if (state === 'missing') {
          await fleet.deleteOne()
        } else {
          await fleet.updateOne({
            isFinished: state === 'finished',
            isStationed: state === 'stationed',
            taskId: state === 'superseded' ? String(new mongoose.Types.ObjectId()) : fleet.taskId,
            arriveAt: state === 'wrong time' ? fleet.arriveAt + 1000 : fleet.arriveAt
          })
        }
        const readFlight = () => fleetRepository.findFleetById(String(fleet._id))
        const before = (await readFlight())?.toObject()
        await processTestTasks([finishFleetTask], context.state)
        expect((await taskRepository.findTaskById(finishFleetTask._id))?.errorCode).toBe(
          'INVALID_FLEET'
        )
        expect((await readFlight())?.toObject()).toEqual(before)
        expect(await getTaskModel().countDocuments({ type: FINISH_FLEET_TASK_TYPE })).toBe(1)
        expect(
          await messageRepository.findMessagesByPlayerId(fleet.playerId, { skip: 0, limit: 20 })
        ).toHaveLength(0)
        expect(
          (await planetRepository.findPlanetById(String(context.toPlanet._id)))?.isExplored
        ).toBe(false)
      }
    )

    it('rejects a second finish task for the same flight without creating another return', async () => {
      const context = await getFleetTestContext()
      const { fleet, finishFleetTask } = await startExploreFleet(context)
      const duplicate = await getTaskModel().create({
        ...finishFleetTask.toObject(),
        _id: undefined
      })
      await processTestTasks([duplicate], context.state)
      expect(await taskRepository.findTaskById(duplicate._id)).toMatchObject({
        status: ERROR_TASK_STATUS,
        errorCode: 'INVALID_FLEET'
      })
      expect((await fleetRepository.findFleetById(fleet._id.toString()))!.isFinished).toBe(false)
      await processTestTasks([finishFleetTask], context.state)
      const active = await fleetRepository.findFleetsByPlayerId(context.player._id.toString())
      expect(active).toHaveLength(1)
      expect(active[0].isReturning).toBe(true)
    })

    it('process a valid explore fleet arrival', async () => {
      const context = await getFleetTestContext()
      const { state, player, fromPlanet, toPlanet } = context

      const { fleet, finishFleetTask } = await startExploreFleet(context)

      await processTestTasks([finishFleetTask], state)

      const processedTask = await taskRepository.findTaskById(finishFleetTask._id)

      expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe(null)

      // the original fleet is finished
      const finishedFleet = await fleetRepository.findFleetById(fleet._id.toString())
      expect(finishedFleet!.isFinished).toBe(true)

      // returning fleet is created
      const [returningFleet] = await fleetRepository.findFleetsByPlayerId(player._id.toString())

      expect(returningFleet.isReturning).toBe(true)
      expect(returningFleet.isFinished).toBe(false)
      expect(returningFleet.fromPlanet._id.toString()).toBe(toPlanet._id.toString())
      expect(returningFleet.toPlanet._id.toString()).toBe(fromPlanet._id.toString())
      expect(returningFleet.startedAt).toBe(fleet.arriveAt)
      expect(returningFleet.arriveAt).toBe(fleet.arriveAt + fleet.duration)
      expect(returningFleet.units[0].unit.name).toBe(testRaceProbeUnit.name)
      expect(returningFleet.units[0].amount).toBe(1)

      // returning fleet task is created
      const [returningFleetTask] = await taskRepository.getPendingTasksByType(
        returningFleet.arriveAt,
        FINISH_FLEET_TASK_TYPE
      )

      expect(returningFleetTask.status).toBe(PENDING_TASK_STATUS)
      expect(returningFleetTask._id.toString()).toBe(returningFleet.taskId)

      expect(returningFleetTask.data).toEqual({ fleetId: String(returningFleet._id) })

      // planet explored by the player
      const exploredPlanet = await planetRepository.findPlanetById(toPlanet._id.toString())
      expect(exploredPlanet!.isExplored).toBe(true)
      expect([...exploredPlanet!.exploredBy]).toEqual([player._id.toString()])

      // exploration report created
      const messages = await messageRepository.findMessagesByPlayerId(player._id.toString(), {
        skip: 0,
        limit: 20
      })

      expect(messages).toHaveLength(1)

      const [explorationReport] = messages

      expect(explorationReport.type).toBe(EXPLORATION_REPORT_MESSAGE_TYPE)
      expect(explorationReport.isRead).toBe(false)
      expect(explorationReport.createdAt).toBe(fleet.arriveAt)

      const reportData = explorationReport.data as ExplorationReportMessageData

      expect(reportData.fleetId).toBe(fleet._id.toString())
      expect(reportData.exploredAt).toBe(fleet.arriveAt)
      expect(reportData.fromPlanetCoordinates).toEqual(PRINCIPAL_PLANET_TEST_1.coordinates)
      expect(reportData.planet.name).toBe(toPlanet.name)
      expect(reportData.planet.coordinates).toEqual(AVAILABLE_PLANET_TEST_1.coordinates)
      // a neutral planet of 100% that produces since the second 0
      expect(reportData.planet.resources).toBe(fleet.arriveAt / 1_000)
      expect(reportData.planet.resourceQuality).toBe(toPlanet.resourceQuality)
      expect(reportData.planet.owner).toBe(null)
      expect(reportData.units).toEqual([])

      expect(await messageRepository.countUnreadMessages(player._id.toString())).toBe(1)
    })

    it('does not duplicate the player in the exploredBy planet field', async () => {
      const context = await getFleetTestContext()

      context.toPlanet.exploredBy = [context.player._id.toString()]
      await context.toPlanet.save()

      const { finishFleetTask } = await startExploreFleet(context)

      await processTestTasks([finishFleetTask], context.state)

      const exploredPlanet = await planetRepository.findPlanetById(context.toPlanet._id.toString())
      expect([...exploredPlanet!.exploredBy]).toEqual([context.player._id.toString()])
    })

    it('includes the owner, the resources and the visible units of the planet in the report', async () => {
      const context = await getFleetTestContext()
      const { state, player, toPlanet } = context

      const owner = await createPlanetOwner(context)

      await addUnitsToPlanet(owner, toPlanet, [
        { unitName: testRaceSpaceshipUnit.name, amount: 10 },
        { unitName: testInvisibleUnit.name, amount: 1 }
      ])

      const { fleet, finishFleetTask } = await startExploreFleet(context)

      await processTestTasks([finishFleetTask], state)

      const [explorationReport] = await messageRepository.findMessagesByPlayerId(
        player._id.toString(),
        { skip: 0, limit: 20 }
      )

      const reportData = explorationReport.data as ExplorationReportMessageData

      expect(reportData.planet.owner).toEqual({
        playerId: owner._id.toString(),
        username: owner.user.username,
        raceName: pirates.name
      })

      // resources produced since the last production time (1 resource per second, 100% quality)
      // (the last production time of the planet is the fleet start time)
      const elapsedSeconds = (fleet.arriveAt - fleet.startedAt) / 1_000
      expect(reportData.planet.resources).toBe(1_000 + elapsedSeconds)

      // invisible units are detected, but without name, type or amount
      expect(reportData.units).toHaveLength(1)
      expect(reportData.units[0].playerId).toBe(owner._id.toString())
      expect(reportData.units[0].username).toBe(owner.user.username)
      expect(reportData.units[0].raceName).toBe(pirates.name)
      expect(reportData.units[0].units).toHaveLength(1)
      expect(reportData.units[0].units[0].unit.name).toBe(testRaceSpaceshipUnit.name)
      expect(reportData.units[0].units[0].amount).toBe(10)
      expect(reportData.units[0].invisibleUnits).toBe(1)
      expect(JSON.stringify(reportData)).not.toContain(testInvisibleUnit.name)

      // the planet owner do not receive the report
      const ownerMessages = await messageRepository.findMessagesByPlayerId(owner._id.toString(), {
        skip: 0,
        limit: 20
      })
      expect(ownerMessages).toHaveLength(0)
    })

    it('detects invisible units with the STEALTH_FLEETS_DETECTION_BONUS', async () => {
      const context = await getFleetTestContext()
      const { state, player, toPlanet } = context

      await PlayerModel.updateOne(
        { _id: player._id },
        {
          $push: {
            perks: {
              bonus: { STEALTH_FLEETS_DETECTION_BONUS: true },
              sourceId: 'test',
              sourceName: 'test',
              type: 'Research'
            }
          }
        }
      )

      const owner = await createPlanetOwner(context)

      await addUnitsToPlanet(owner, toPlanet, [{ unitName: testInvisibleUnit.name, amount: 1 }])

      const { finishFleetTask } = await startExploreFleet(context)

      await processTestTasks([finishFleetTask], state)

      const [explorationReport] = await messageRepository.findMessagesByPlayerId(
        player._id.toString(),
        { skip: 0, limit: 20 }
      )

      const reportData = explorationReport.data as ExplorationReportMessageData

      expect(reportData.units).toHaveLength(1)
      expect(reportData.units[0].units[0].unit.name).toBe(testInvisibleUnit.name)
      expect(reportData.units[0].units[0].amount).toBe(1)
      expect(reportData.units[0].invisibleUnits).toBe(0)
    })
    it('includes the players with only invisible units in the report', async () => {
      const context = await getFleetTestContext()
      const { state, player, toPlanet } = context

      const owner = await createPlanetOwner(context)

      await addUnitsToPlanet(owner, toPlanet, [{ unitName: testInvisibleUnit.name, amount: 3 }])

      const { finishFleetTask } = await startExploreFleet(context)

      await processTestTasks([finishFleetTask], state)

      const [explorationReport] = await messageRepository.findMessagesByPlayerId(
        player._id.toString(),
        { skip: 0, limit: 20 }
      )

      const reportData = explorationReport.data as ExplorationReportMessageData

      expect(reportData.units).toHaveLength(1)
      expect(reportData.units[0].playerId).toBe(owner._id.toString())
      expect(reportData.units[0].units).toEqual([])
      expect(reportData.units[0].invisibleUnits).toBe(1)
    })
  })

  describe('returning fleets', () => {
    it('restores the units in the origin planet when the fleet returns', async () => {
      const context = await getFleetTestContext()
      const { state, player, fromPlanet } = context

      const { finishFleetTask } = await startExploreFleet(context, 2)

      // the probe is not in the planet during the travel
      const unitsDuringTheTravel = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        player._id.toString(),
        fromPlanet._id.toString()
      )
      expect(unitsDuringTheTravel!.units[0].amount).toBe(1)

      // fleet arrives to the explored planet
      await processTestTasks([finishFleetTask], state)

      const [returningFleet] = await fleetRepository.findFleetsByPlayerId(player._id.toString())

      const [returningFleetTask] = await taskRepository.getPendingTasksByType(
        returningFleet.arriveAt,
        FINISH_FLEET_TASK_TYPE
      )

      // fleet returns to the origin planet
      await processTestTasks([returningFleetTask], state)

      const processedTask = await taskRepository.findTaskById(returningFleetTask._id)
      expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)

      const finishedReturningFleet = await fleetRepository.findFleetById(
        returningFleet._id.toString()
      )
      expect(finishedReturningFleet!.isFinished).toBe(true)

      // no active fleets
      const activeFleets = await fleetRepository.findFleetsByPlayerId(player._id.toString())
      expect(activeFleets).toHaveLength(0)

      const unitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        player._id.toString(),
        fromPlanet._id.toString()
      )

      expect(unitsInThePlanet!.units).toHaveLength(1)
      expect(unitsInThePlanet!.units[0].unit.name).toBe(testRaceProbeUnit.name)
      expect(unitsInThePlanet!.units[0].amount).toBe(2)

      // only one exploration report
      const messages = await messageRepository.findMessagesByPlayerId(player._id.toString(), {
        skip: 0,
        limit: 20
      })
      expect(messages).toHaveLength(1)
    })
  })
})
