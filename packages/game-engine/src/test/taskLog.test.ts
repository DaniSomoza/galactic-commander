import getTaskModel from '../infrastructure/mongodb/models/TaskModel'
import FleetModel from '../infrastructure/mongodb/models/FleetModel'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import taskRepository from '../infrastructure/mongodb/repositories/taskRepository'
import {
  addUnitsToPlanet,
  createStartFleetTestTask,
  getFleetTestContext,
  processTestTasks
} from './helpers/fleetTestHelpers'
import { testRaceProbeUnit } from './mocks/unitMocks'

const tasks = getTaskModel()

it('keeps a copy of both legs of a flight and lists them for its player', async () => {
  const context = await getFleetTestContext()
  const { player, fromPlanet, toPlanet, state } = context
  const playerId = String(player._id)
  await PlanetModel.updateOne({ _id: toPlanet._id }, { exploredBy: [] })
  const probe = { unitName: testRaceProbeUnit.name, amount: 1 }
  await addUnitsToPlanet(player, fromPlanet, [probe])
  const start = await createStartFleetTestTask(context, [probe])
  await processTestTasks([start], state)

  const arrival = await tasks.findOne({ parentTaskId: String(start._id) }).orFail()
  const flight = {
    fromPlanetId: String(fromPlanet._id),
    toPlanetId: String(toPlanet._id),
    fleetType: 'EXPLORE_FLEET_TYPE',
    units: [probe],
    resources: 0,
    isReturning: false
  }
  expect(arrival).toMatchObject({ playerId, flight })
  // the payload that the engine validates does not change
  expect(arrival.data).toEqual({ fleetId: expect.any(String) })

  await processTestTasks([arrival], state)
  expect((await tasks.findById(arrival._id).orFail()).result!.outcome).toBe('EXPLORED')
  const back = await tasks.findOne({ parentTaskId: String(arrival._id) }).orFail()
  expect(back).toMatchObject({
    playerId,
    flight: {
      fromPlanetId: flight.toPlanetId,
      toPlanetId: flight.fromPlanetId,
      units: [probe],
      isReturning: true
    }
  })
  // landing empties the fleet, but not the log
  await processTestTasks([back], state)
  expect((await tasks.findById(back._id).orFail()).result).toEqual({ outcome: 'RETURNED' })
  expect((await FleetModel.findOne({ taskId: String(back._id) }))?.units ?? []).toHaveLength(0)
  const log = await taskRepository.findPlayerTasks(
    playerId,
    { statuses: ['PROCESSED'] },
    { skip: 0, limit: 10 }
  )
  expect(log.total).toBe(3)
  expect(log.tasks.map(({ _id }) => String(_id))).toEqual(
    [back, arrival, start].map(({ _id }) => String(_id))
  )
  expect(log.tasks[0].flight!.units).toEqual([probe])
  const range = { skip: 0, limit: 10 }
  const filter = { statuses: ['PROCESSED' as const], types: ['START_FLEET_UNITS_TASK' as const] }
  expect((await taskRepository.findPlayerTasks(playerId, filter, range)).total).toBe(1)
})
