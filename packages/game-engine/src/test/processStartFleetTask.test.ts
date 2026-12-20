import mongoose from 'mongoose'

import fleetRepository from '../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../infrastructure/mongodb/repositories/playerUnitsRepository'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import MessageModel from '../infrastructure/mongodb/models/MessageModel'
import { AVAILABLE_PLANET_TEST_1, PRINCIPAL_PLANET_TEST_1 } from './mocks/planetMocks'
import messageRepository from '../infrastructure/mongodb/repositories/messageRepository'
import { FLEET_ERROR_MESSAGE_TYPE, FleetErrorMessageData } from '../domain/types/IMessage'
import {
  ERROR_TASK_STATUS,
  FINISH_FLEET_TASK_TYPE,
  FinishFleetTaskData,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS,
  StartFleetTaskType
} from '../domain/types/ITask'
import {
  testRaceDefenseUnit,
  testRaceProbeUnit,
  testRaceSpaceshipUnit,
  testRaceTroopUnit
} from './mocks/unitMocks'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'

async function getProcessedTask(taskId: mongoose.Types.ObjectId) {
  return taskRepository.findTaskById<StartFleetTaskType>(taskId)
}

describe('process start fleet task', () => {
  describe('explore fleets', () => {
    it('process a valid explore planet fleet', async () => {
      const context = await getFleetTestContext()
      const { universe, player, fromPlanet, toPlanet } = context

      await addUnitsToPlanet(player, fromPlanet, [{ unitName: testRaceProbeUnit.name, amount: 3 }])

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([task], universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe(null)

      // units removed from the planet
      const playerUnitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        player._id.toString(),
        fromPlanet._id.toString()
      )

      expect(playerUnitsInThePlanet!.units[0].unit.name).toBe(testRaceProbeUnit.name)
      expect(playerUnitsInThePlanet!.units[0].amount).toBe(2)

      // new fleet created
      const fleets = await fleetRepository.findFleetsByPlayerId(player._id.toString())

      expect(fleets).toHaveLength(1)

      const [fleet] = fleets

      // fleet duration: distance (50_000 + 20_000) / probe speed (10_000) = 7 seconds
      const expectedDuration = 7_000

      expect(fleet.fleetType).toBe('EXPLORE_FLEET_TYPE')
      expect(fleet.isReturning).toBe(false)
      expect(fleet.isFinished).toBe(false)
      expect(fleet.fromPlanet._id.toString()).toBe(fromPlanet._id.toString())
      expect(fleet.toPlanet._id.toString()).toBe(toPlanet._id.toString())
      expect(fleet.units).toHaveLength(1)
      expect(fleet.units[0].unit.name).toBe(testRaceProbeUnit.name)
      expect(fleet.units[0].amount).toBe(1)
      expect(fleet.duration).toBe(expectedDuration)
      expect(fleet.startedAt).toBe(universe.lastProcessedTime)
      expect(fleet.arriveAt).toBe(universe.lastProcessedTime + expectedDuration)
      expect(fleet.resources).toBe(0)

      // finish fleet task created
      const [finishFleetTask] = await taskRepository.getPendingTasksByType(
        universe._id,
        fleet.arriveAt,
        FINISH_FLEET_TASK_TYPE
      )

      expect(fleet.taskId).toBe(finishFleetTask._id.toString())
      expect(finishFleetTask.status).toBe(PENDING_TASK_STATUS)
      expect(finishFleetTask.executeTaskAt).toBe(fleet.arriveAt)

      const finishFleetTaskData = finishFleetTask.data as FinishFleetTaskData

      expect(finishFleetTaskData.playerId).toBe(player._id.toString())
      expect(finishFleetTaskData.fromPlanetId).toBe(fromPlanet._id.toString())
      expect(finishFleetTaskData.toPlanetId).toBe(toPlanet._id.toString())
      expect(finishFleetTaskData.fleetId).toBe(fleet._id.toString())
      expect(finishFleetTaskData.isReturning).toBe(false)
      expect(finishFleetTaskData.units[0].unit.name).toBe(testRaceProbeUnit.name)
      expect(finishFleetTaskData.units[0].amount).toBe(1)
    })

    it('removes the unit from the planet if all the units are sent', async () => {
      const context = await getFleetTestContext()
      const { universe, player, fromPlanet } = context

      await addUnitsToPlanet(player, fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 1 },
        { unitName: testRaceTroopUnit.name, amount: 5 }
      ])

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([task], universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)

      const playerUnitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        player._id.toString(),
        fromPlanet._id.toString()
      )

      expect(playerUnitsInThePlanet!.units).toHaveLength(1)
      expect(playerUnitsInThePlanet!.units[0].unit.name).toBe(testRaceTroopUnit.name)
    })

    it('task error if more than one probe is sent in an explore fleet', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 2 }
      ])

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 2 }
      ])

      await processTestTasks([task], context.universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid explore fleet units')

      // units are not removed from the planet
      const playerUnitsInThePlanet = await playerUnitsRepository.findPlayerUnitsInThePlanet(
        context.player._id.toString(),
        context.fromPlanet._id.toString()
      )
      expect(playerUnitsInThePlanet!.units[0].amount).toBe(2)
    })

    it('task error if resources are included in an explore fleet', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      const task = await createStartFleetTestTask(
        context,
        [{ unitName: testRaceProbeUnit.name, amount: 1 }],
        'EXPLORE_FLEET_TYPE',
        10
      )

      await processTestTasks([task], context.universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid explore fleet resources')

      const fleets = await fleetRepository.findFleetsByPlayerId(context.player._id.toString())
      expect(fleets).toHaveLength(0)
    })

    it('task error if the player has no units in the planet', async () => {
      const context = await getFleetTestContext()

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([task], context.universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid units in the planet')
    })

    it('task error if the player has not enough units in the planet', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 2 }
      ])

      await processTestTasks([task], context.universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid units in the planet')

      const fleets = await fleetRepository.findFleetsByPlayerId(context.player._id.toString())
      expect(fleets).toHaveLength(0)
    })

    it('task error if defenses are present in the fleet', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 1 },
        { unitName: testRaceDefenseUnit.name, amount: 1 }
      ])

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 },
        { unitName: testRaceDefenseUnit.name, amount: 1 }
      ])

      await processTestTasks([task], context.universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid units in the planet')
    })

    it('task error if no spaceships are present in the fleet', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceTroopUnit.name, amount: 1 }
      ])

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceTroopUnit.name, amount: 1 }
      ])

      await processTestTasks([task], context.universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid units in the planet')
    })

    it('task error if non probe units are present in an explore fleet', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 1 },
        { unitName: testRaceSpaceshipUnit.name, amount: 1 }
      ])

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 },
        { unitName: testRaceSpaceshipUnit.name, amount: 1 }
      ])

      await processTestTasks([task], context.universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid explore fleet units')
    })

    it('task error if the player has no fleet slots available', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 2 }
      ])

      // base player fleets: 1
      const firstTask = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([firstTask], context.universe)

      expect((await getProcessedTask(firstTask._id))!.status).toBe(PROCESSED_TASK_STATUS)

      const secondTask = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([secondTask], context.universe)

      const processedTask = await getProcessedTask(secondTask._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid amount of active fleets')
    })

    it('allows more fleets with the MAX_FLEETS_ALLOWED_BONUS', async () => {
      const context = await getFleetTestContext()

      await PlayerModel.updateOne(
        { _id: context.player._id },
        {
          $push: {
            perks: {
              bonus: { MAX_FLEETS_ALLOWED_BONUS: 1 },
              sourceId: 'test',
              sourceName: 'test',
              type: 'Research'
            }
          }
        }
      )

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 2 }
      ])

      const firstTask = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])
      const secondTask = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([firstTask, secondTask], context.universe)

      expect((await getProcessedTask(firstTask._id))!.status).toBe(PROCESSED_TASK_STATUS)
      expect((await getProcessedTask(secondTask._id))!.status).toBe(PROCESSED_TASK_STATUS)

      const fleets = await fleetRepository.findFleetsByPlayerId(context.player._id.toString())
      expect(fleets).toHaveLength(2)
    })

    it('task error if the target planet is the same as the origin planet', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      const task = await createStartFleetTestTask({ ...context, toPlanet: context.fromPlanet }, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([task], context.universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid planet')
    })

    it('task error if the player is not valid', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      const invalidPlayer = new PlayerModel({ _id: new mongoose.Types.ObjectId() })

      const task = await createStartFleetTestTask({ ...context, player: invalidPlayer }, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([task], context.universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(processedTask!.errorDetails).toBe('invalid player')
    })
  })

  describe('fleet errors', () => {
    it('sends a message to the player if the fleet could not depart', async () => {
      const context = await getFleetTestContext()
      const { universe, player } = context

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([task], universe)

      const processedTask = await getProcessedTask(task._id)
      expect(processedTask!.status).toBe(ERROR_TASK_STATUS)

      const messages = await messageRepository.findMessagesByPlayerId(player._id.toString())

      expect(messages).toHaveLength(1)

      const [fleetErrorMessage] = messages

      expect(fleetErrorMessage.type).toBe(FLEET_ERROR_MESSAGE_TYPE)
      expect(fleetErrorMessage.isRead).toBe(false)
      expect(fleetErrorMessage.createdAt).toBe(universe.lastProcessedTime)

      const messageData = fleetErrorMessage.data as FleetErrorMessageData

      expect(messageData.taskId).toBe(task._id.toString())
      expect(messageData.fleetType).toBe('EXPLORE_FLEET_TYPE')
      expect(messageData.errorDetails).toBe('invalid units in the planet')
      expect(messageData.fromPlanetCoordinates).toEqual(PRINCIPAL_PLANET_TEST_1.coordinates)
      expect(messageData.toPlanetCoordinates).toEqual(AVAILABLE_PLANET_TEST_1.coordinates)
      expect(messageData.units).toEqual([{ unitName: testRaceProbeUnit.name, amount: 1 }])
      expect(messageData.resources).toBe(0)
      expect(messageData.failedAt).toBe(universe.lastProcessedTime)
    })

    it('does not send messages for valid fleets', async () => {
      const context = await getFleetTestContext()

      await addUnitsToPlanet(context.player, context.fromPlanet, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      const task = await createStartFleetTestTask(context, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([task], context.universe)

      const messages = await messageRepository.findMessagesByPlayerId(context.player._id.toString())
      expect(messages).toHaveLength(0)
    })

    it('does not send messages if the player is not valid', async () => {
      const context = await getFleetTestContext()

      const invalidPlayer = new PlayerModel({ _id: new mongoose.Types.ObjectId() })

      const task = await createStartFleetTestTask({ ...context, player: invalidPlayer }, [
        { unitName: testRaceProbeUnit.name, amount: 1 }
      ])

      await processTestTasks([task], context.universe)

      expect((await getProcessedTask(task._id))!.status).toBe(ERROR_TASK_STATUS)
      expect(await MessageModel.countDocuments({})).toBe(0)
    })
  })

  describe('scheduled fleets', () => {
    it('processes a scheduled fleet with the units available at the execution time', async () => {
      const context = await getFleetTestContext()
      const { universe, player, fromPlanet } = context

      const executeTaskAt = universe.lastProcessedTime + 30_000

      // no units in the planet when the task is created
      const task = await createStartFleetTestTask(
        context,
        [{ unitName: testRaceProbeUnit.name, amount: 1 }],
        'EXPLORE_FLEET_TYPE',
        0,
        executeTaskAt
      )

      // the probe is built before the execution time
      await addUnitsToPlanet(player, fromPlanet, [{ unitName: testRaceProbeUnit.name, amount: 1 }])

      await processTestTasks([task], universe)

      const processedTask = await getProcessedTask(task._id)

      expect(processedTask!.status).toBe(PROCESSED_TASK_STATUS)
      expect(processedTask!.processedAt).toBe(executeTaskAt)

      const [fleet] = await fleetRepository.findFleetsByPlayerId(player._id.toString())
      expect(fleet.startedAt).toBe(executeTaskAt)
    })

    it('the scheduled fleets do not reserve units', async () => {
      const context = await getFleetTestContext()
      const { universe, player, fromPlanet } = context

      await PlayerModel.updateOne(
        { _id: player._id },
        {
          $push: {
            perks: {
              bonus: { MAX_FLEETS_ALLOWED_BONUS: 1 },
              sourceId: 'test',
              sourceName: 'test',
              type: 'Research'
            }
          }
        }
      )

      // only one probe in the planet
      await addUnitsToPlanet(player, fromPlanet, [{ unitName: testRaceProbeUnit.name, amount: 1 }])

      const executeTaskAt = universe.lastProcessedTime + 30_000

      const firstTask = await createStartFleetTestTask(
        context,
        [{ unitName: testRaceProbeUnit.name, amount: 1 }],
        'EXPLORE_FLEET_TYPE',
        0,
        executeTaskAt
      )
      const secondTask = await createStartFleetTestTask(
        context,
        [{ unitName: testRaceProbeUnit.name, amount: 1 }],
        'EXPLORE_FLEET_TYPE',
        0,
        executeTaskAt
      )

      await processTestTasks([firstTask, secondTask], universe)

      expect((await getProcessedTask(firstTask._id))!.status).toBe(PROCESSED_TASK_STATUS)

      const failedTask = await getProcessedTask(secondTask._id)
      expect(failedTask!.status).toBe(ERROR_TASK_STATUS)
      expect(failedTask!.errorDetails).toBe('invalid units in the planet')

      const [fleetErrorMessage] = await messageRepository.findMessagesByPlayerId(
        player._id.toString()
      )
      expect(fleetErrorMessage.type).toBe(FLEET_ERROR_MESSAGE_TYPE)
      expect((fleetErrorMessage.data as FleetErrorMessageData).taskId).toBe(
        secondTask._id.toString()
      )
    })
  })
})
