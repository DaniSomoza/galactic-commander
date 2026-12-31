import mongoose from 'mongoose'

import MessageModel from '../infrastructure/mongodb/models/MessageModel'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import { up } from '../migrations/20261231000002-delete-exploration-reports'
import { getFleetTestContext } from './helpers/fleetTestHelpers'

const migrate = () => up(mongoose.connection.db! as unknown as Parameters<typeof up>[0])

it('deletes the exploration reports of every player and nothing else', async () => {
  const { player, toPlanet } = await getFleetTestContext()
  await PlanetModel.updateOne({ _id: toPlanet._id }, { exploredBy: [String(player._id)] })
  const planets = await PlanetModel.find().lean()
  const others = ['BATTLE_REPORT_MESSAGE', 'FLEET_ERROR_MESSAGE', 'CONQUEST_MESSAGE']
  const types = [...others, 'EXPLORATION_REPORT_MESSAGE']
  await MessageModel.insertMany(
    ['one', 'two'].flatMap((playerId) =>
      [true, false].flatMap((isRead) =>
        types.map((type) => ({ playerId, type, isRead, data: { value: 1 }, createdAt: 1 }))
      )
    )
  )
  const kept = await MessageModel.find({ type: { $ne: 'EXPLORATION_REPORT_MESSAGE' } }).lean()
  expect(kept).toHaveLength(12)

  // the second time it finds nothing to do
  for (let time = 0; time < 2; time++) {
    await migrate()
    expect(await MessageModel.find().lean()).toEqual(kept)
    expect(await PlanetModel.find().lean()).toEqual(planets)
  }
})
