import processTasks from 'game-engine/dist/application/engine/processTasks'
import playerService from '../services/playerService'
import taskService from '../services/taskService'
import Player from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import Planet from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import PlayerUnits from 'game-engine/dist/infrastructure/mongodb/models/PlayerUnitsModel'
import Universe from 'game-engine/dist/infrastructure/mongodb/models/UniverseModel'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import { FINISH_BUILD_UNITS_TASK_TYPE } from 'game-engine/dist/domain/types/ITask'
import { PLAYER_TEST_1_PIRATE } from 'game-engine/dist/test/mocks/playerMocks'
import {
  AVAILABLE_PLANET_TEST_1,
  PRINCIPAL_PLANET_TEST_1
} from 'game-engine/dist/test/mocks/planetMocks'
import { testRaceProbeUnit, testRaceDefenseUnit } from 'game-engine/dist/test/mocks/unitMocks'
import UNIVERSE_TEST_MOCK from 'game-engine/dist/test/mocks/universeMocks'
import attack from 'game-engine/dist/assets/researches/pirates/pirate-fleet-attack-research'
import hull from 'game-engine/dist/assets/researches/pirates/pirate-fleet-hull-research'
import researchService from '../services/researchService'
import buildUnitsService from '../services/buildUnitsService'

const account = {
  username: PLAYER_TEST_1_PIRATE.user.username,
  universeName: UNIVERSE_TEST_MOCK.name
}
const planetCoordinates = PRINCIPAL_PLANET_TEST_1.coordinates
const tasks = getTaskModel()
const research = (...researchQueue: string[]) =>
  researchService.updateResearchQueue({ ...account, researchQueue })
const build = (...amounts: number[]) =>
  buildUnitsService.updateBuildUnitsQueue({
    ...account,
    planetCoordinates,
    unitType: 'SPACESHIP',
    buildUnitsQueue: amounts.map((amount) => ({ unitName: testRaceProbeUnit.name, amount }))
  })
async function step(count = 1) {
  const first = await tasks.findOne({ status: 'PENDING' }).sort({ executeTaskAt: 1 })
  const pending = await tasks
    .find({ status: 'PENDING', executeTaskAt: first?.executeTaskAt })
    .sort({ _id: 1 })
  expect(pending).toHaveLength(count)
  await processTasks(pending, (await Universe.findOne())!)
}

it('charges each batch once after concurrent and sequential retries', async () => {
  await Promise.all([build(1, 2), build(1, 2)])
  await build(1, 2)
  await step(3)
  await step()
  await step()
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(0)
  const finishes = await getTaskModel<typeof FINISH_BUILD_UNITS_TASK_TYPE>()
    .find({ type: FINISH_BUILD_UNITS_TASK_TYPE })
    .sort({ _id: 1 })
  expect(finishes.map((task) => task.data.build.resourceCost)).toEqual([100, 200])
  expect((await PlayerUnits.findOne())!.units[0].amount).toBe(3)
})

it('preserves deliberate repeated levels while ignoring duplicate queue submissions', async () => {
  const submit = () => research(attack.name, attack.name, hull.name)
  await Promise.all([submit(), submit()])
  await submit()
  await step(3)
  const state = (await Player.findOne())!.researches
  expect(state.activeResearch?.level).toBe(1)
  expect(state.queue).toEqual([attack.name, hull.name])
  await step()
  expect((await Player.findOne())!.researches.activeResearch?.level).toBe(2)
  await step()
  await step()
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(0)
})

it('serializes single-item starts even when the stored tail is empty and accepts later edits', async () => {
  await Promise.all([research(attack.name), research(attack.name)])
  await research(hull.name)
  await step(3)
  expect((await Player.findOne())!.researches.queue).toEqual([hull.name])
  await research(attack.name)
  await step()
  await step()
  expect((await Player.findOne())!.researches.activeResearch?.level).toBe(2)
})

it('allows different build categories to start independently', async () => {
  await Promise.all([build(1), build(1)])
  await buildUnitsService.updateBuildUnitsQueue({
    ...account,
    planetCoordinates,
    unitType: 'DEFENSE',
    buildUnitsQueue: [{ unitName: testRaceDefenseUnit.name, amount: 1 }]
  })
  await step(3)
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(2)
})

const read = () => playerService.getPlayer(account.username, account.universeName)

it('exposes pending work on reload, then active orders and editable waiting lists', async () => {
  const { task } = await research(attack.name, hull.name)
  await build(1, 2)
  expect((await taskService.getTask(account.username, task.taskId)).task.status).toBe('PENDING')
  const before = await read()
  expect(before.pendingQueueWork).toBe(true)
  expect(before.player.researches.queue).toEqual([])
  expect(before.player.planets.principal.unitBuild.spaceships.queue).toEqual([])
  await step(2)
  const { pendingQueueWork, player } = await read()
  expect(pendingQueueWork).toBe(false)
  expect(player.researches.activeResearch?.research.name).toBe(attack.name)
  expect(player.researches.queue).toEqual([hull.name])
  const ships = player.planets.principal.unitBuild.spaceships
  expect(ships.activeBuild).toMatchObject({ unitName: testRaceProbeUnit.name, amount: 1 })
  expect(ships.queue).toMatchObject([{ unitName: testRaceProbeUnit.name, amount: 2 }])
  await research()
  await build()
  await step(2)
  const updated = (await read()).player
  expect(updated.researches.queue).toEqual([])
  expect(updated.researches.activeResearch?.taskId).toBe(player.researches.activeResearch?.taskId)
  expect(updated.planets.principal.unitBuild.spaceships.queue).toEqual([])
  expect(updated.planets.principal.unitBuild.spaceships.activeBuild?.taskId).toBe(
    ships.activeBuild?.taskId
  )
})

it('rejects a stale planet owner before modifying the queue', async () => {
  const { task } = await build(1, 2)
  await Planet.updateOne({ coordinates: planetCoordinates }, { ownerId: null })
  await step()
  expect((await tasks.findById(task.taskId))?.errorCode).toBe('INVALID_PLANET_OWNER')
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(0)
})

it('resumes a queued research after a direct order takes the slot', async () => {
  await researchService.startResearch({ ...account, researchName: hull.name })
  await research(attack.name)
  await research(attack.name)
  const pending = await tasks.find({ status: 'PENDING' })
  expect(pending).toHaveLength(3)
  await processTasks(pending, (await Universe.findOne())!)
  expect((await Player.findOne())!.researches.queue).toEqual([attack.name])
  await step()
  await step()
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(0)
  expect((await Player.findOne())!.researches.researched).toHaveLength(2)
})

it('continues past an unaffordable batch and releases the slot after completion', async () => {
  await Planet.updateOne({ coordinates: planetCoordinates }, { resources: 120 })
  await build(2, 1)
  await build(2, 1)
  await step(2)
  expect((await read()).pendingQueueWork).toBe(true)
  expect(await tasks.countDocuments({ errorCode: 'NO_RESOURCES_AVAILABLE' })).toBe(1)
  await step()
  await step()
  expect((await PlayerUnits.findOne())!.units[0].amount).toBe(1)
  await build(1)
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(1)
})

it('runs independent shipyards and resource balances while sharing one research slot', async () => {
  const owner = (await Player.findOne())!
  const colonyCoordinates = AVAILABLE_PLANET_TEST_1.coordinates
  const colony = (await Planet.findOneAndUpdate(
    { coordinates: colonyCoordinates },
    {
      ownerId: String(owner._id),
      exploredBy: [String(owner._id)],
      resources: 800,
      resourceQuality: 50,
      lastResourceProductionTime: 0
    }
  ))!
  await Player.updateOne({ _id: owner._id }, { $push: { 'planets.colonies': colony._id } })
  await Planet.updateOne(
    { coordinates: planetCoordinates },
    { resources: 1000, lastResourceProductionTime: 0 }
  )
  await build(1, 3)
  await buildUnitsService.updateBuildUnitsQueue({
    ...account,
    planetCoordinates: colonyCoordinates,
    unitType: 'SPACESHIP',
    buildUnitsQueue: [2, 4].map((amount) => ({ unitName: testRaceProbeUnit.name, amount }))
  })
  await research(attack.name, hull.name)
  await step(3)
  const { player } = await read()
  const [home, second] = player.planets.colonies
  expect(home.unitBuild.spaceships).toMatchObject({
    activeBuild: { amount: 1 },
    queue: [{ amount: 3 }]
  })
  expect(second.unitBuild.spaceships).toMatchObject({
    activeBuild: { amount: 2 },
    queue: [{ amount: 4 }]
  })
  expect(home.resources).toBe(1000 + 1 - 100 - attack.resourceCost)
  expect(second.resources).toBe(800 + 0.5 - 200)
  expect(player.researches.activeResearch?.research.name).toBe(attack.name)
  expect(player.researches.queue).toEqual([hull.name])
  await researchService.startResearch({ ...account, researchName: hull.name })
  await step()
  expect(await tasks.countDocuments({ errorCode: 'PLAYER_ALREADY_RESEARCHING' })).toBe(1)
})
