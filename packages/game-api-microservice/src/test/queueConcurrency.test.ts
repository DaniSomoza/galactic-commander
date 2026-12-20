import processTasks from 'game-engine/dist/application/engine/processTasks'
import Player from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import Planet from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import PlayerUnits from 'game-engine/dist/infrastructure/mongodb/models/PlayerUnitsModel'
import Universe from 'game-engine/dist/infrastructure/mongodb/models/UniverseModel'
import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import { FINISH_BUILD_UNITS_TASK_TYPE } from 'game-engine/dist/domain/types/ITask'
import { PLAYER_TEST_1_PIRATE } from 'game-engine/dist/test/mocks/playerMocks'
import { PRINCIPAL_PLANET_TEST_1 } from 'game-engine/dist/test/mocks/planetMocks'
import { testRaceProbeUnit, testRaceTroopUnit } from 'game-engine/dist/test/mocks/unitMocks'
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
async function step() {
  const pending = await tasks.find({ status: 'PENDING' }).sort({ _id: 1 })
  expect(pending).toHaveLength(1)
  await processTasks(pending, (await Universe.findOne())!)
}

it('charges each batch once after concurrent and sequential retries', async () => {
  await Promise.all([build(1, 2), build(1, 2)])
  await build(1, 2)
  await step()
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
  await step()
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
  await step()
  expect((await Player.findOne())!.researches.queue).toEqual([hull.name])
  await research(attack.name)
  await step()
  expect((await Player.findOne())!.researches.activeResearch?.level).toBe(2)
})

it('allows different build categories to start independently', async () => {
  await Promise.all([build(1), build(1)])
  await buildUnitsService.updateBuildUnitsQueue({
    ...account,
    planetCoordinates,
    unitType: 'TROOP',
    buildUnitsQueue: [{ unitName: testRaceTroopUnit.name, amount: 1 }]
  })
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(2)
})

it('rolls back the inserted start when the queue write fails', async () => {
  const save = jest.spyOn(Planet.prototype, 'save').mockRejectedValueOnce(new Error('test failure'))
  try {
    await expect(build(1, 2)).rejects.toThrow('test failure')
  } finally {
    save.mockRestore()
  }
  expect(await tasks.countDocuments()).toBe(0)
  await build(1, 2)
  await step()
})

it('resumes a queued research after a direct order takes the slot', async () => {
  await researchService.startResearch({ ...account, researchName: hull.name })
  await research(attack.name)
  await research(attack.name)
  const pending = await tasks.find({ status: 'PENDING' })
  expect(pending).toHaveLength(2)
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
  await step()
  expect(await tasks.countDocuments({ errorCode: 'NO_RESOURCES_AVAILABLE' })).toBe(1)
  await step()
  await step()
  expect((await PlayerUnits.findOne())!.units[0].amount).toBe(1)
  await build(1)
  expect(await tasks.countDocuments({ status: 'PENDING' })).toBe(1)
})
