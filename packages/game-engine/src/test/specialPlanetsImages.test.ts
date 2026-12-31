import mongoose from 'mongoose'

import specialPlanets from '../assets/planets/specialPlanets'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import { up } from '../migrations/20261231000003-special-planets-images'
import { getFleetTestContext } from './helpers/fleetTestHelpers'

const kamino = specialPlanets.find(({ name }) => name === 'PLANET_KAMINO_NAME')!

const migrate = () => up(mongoose.connection.db! as unknown as Parameters<typeof up>[0])
const getPlanets = () => PlanetModel.find().sort({ _id: 1 }).lean()

it('only changes the image of the special planets, and nothing the second time', async () => {
  const { fromPlanet, toPlanet } = await getFleetTestContext()
  const old = { imgUrl: '/planets/planet_100_1.jpg', name: kamino.name }
  await PlanetModel.updateOne({ _id: toPlanet._id }, { ...old, isSpecial: true, resources: 700 })
  // an ordinary planet, even with the same name
  await PlanetModel.updateOne({ _id: fromPlanet._id }, old)
  const before = await getPlanets()

  await migrate()

  const after = await getPlanets()
  expect(after).toEqual(
    before.map((planet) =>
      String(planet._id) === String(toPlanet._id) ? { ...planet, imgUrl: kamino.imgUrl } : planet
    )
  )
  expect(kamino.imgUrl).toBe('/planets/special/kamino.jpeg')

  await migrate()
  expect(await getPlanets()).toEqual(after)
})
