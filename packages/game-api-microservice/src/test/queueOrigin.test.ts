import getTaskModel from 'game-engine/dist/infrastructure/mongodb/models/TaskModel'
import {
  START_RESEARCH_TASK_TYPE,
  START_BUILD_UNITS_TASK_TYPE
} from 'game-engine/dist/domain/types/ITask'
import { PLAYER_TEST_1_PIRATE } from 'game-engine/dist/test/mocks/playerMocks'
import { PRINCIPAL_PLANET_TEST_1 } from 'game-engine/dist/test/mocks/planetMocks'
import { testRaceProbeUnit } from 'game-engine/dist/test/mocks/unitMocks'
import UNIVERSE_TEST_MOCK from 'game-engine/dist/test/mocks/universeMocks'
import research from 'game-engine/dist/assets/researches/pirates/pirate-fleet-attack-research'
import researchService from '../services/researchService'
import buildUnitsService from '../services/buildUnitsService'

it('distinguishes starts from idle queues from direct player commands', async () => {
  const account = {
    username: PLAYER_TEST_1_PIRATE.user.username,
    universeName: UNIVERSE_TEST_MOCK.name
  }
  const planetCoordinates = PRINCIPAL_PLANET_TEST_1.coordinates
  const build = { unitName: testRaceProbeUnit.name, amount: 2 }

  await researchService.updateResearchQueue({ ...account, researchQueue: [research.name] })
  await buildUnitsService.updateBuildUnitsQueue({
    ...account,
    planetCoordinates,
    unitType: 'SPACESHIP',
    buildUnitsQueue: [build]
  })
  await researchService.startResearch({ ...account, researchName: research.name })
  await buildUnitsService.startBuildUnits({ ...account, planetCoordinates, ...build })

  for (const type of [START_RESEARCH_TASK_TYPE, START_BUILD_UNITS_TASK_TYPE] as const) {
    const tasks = await getTaskModel().find({ type }).sort({ _id: 1 })
    expect(tasks).toHaveLength(2)
    expect(tasks[0].fromQueue).toBe(true)
    expect(tasks[0].parentTaskId).toBeNull()
    expect(tasks[1].fromQueue).toBeFalsy()
  }
})
