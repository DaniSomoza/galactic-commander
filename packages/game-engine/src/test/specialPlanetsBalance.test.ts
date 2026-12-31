import mongoose from 'mongoose'

import specialPlanets from '../assets/planets/specialPlanets'
import arrakisUnits from '../assets/units/specials/arrakisUnits'
import EngineState from '../infrastructure/mongodb/models/EngineState'
import PlanetModel from '../infrastructure/mongodb/models/PlanetModel'
import PlayerModel from '../infrastructure/mongodb/models/PlayerModel'
import UnitModel from '../infrastructure/mongodb/models/UnitModel'
import { up } from '../migrations/20261231000001-special-planets-balance'
import { getFleetTestContext } from './helpers/fleetTestHelpers'

const HOUR = 3_600_000
const NOW = 490_000 * HOUR
const [arrakis, kamino] = specialPlanets
const sandworm = arrakisUnits[2]

const migrate = () => up(mongoose.connection.db! as unknown as Parameters<typeof up>[0])
const getPlanets = () => PlanetModel.find().sort({ _id: 1 }).lean()

// An owned Arrakis and a neutral Kamino, with the values of the version 0.0.1.
async function setup() {
  const { player, fromPlanet, toPlanet } = await getFleetTestContext()
  await EngineState.updateOne({ _id: 'engine' }, { lastProcessedTime: NOW })
  const state = { isSpecial: true, resources: 500, lastResourceProductionTime: NOW - HOUR }
  await PlanetModel.updateOne(
    { _id: toPlanet._id },
    { ...state, name: arrakis.name, ownerId: String(player._id), resourceQuality: 1_000 }
  )
  const content = (await PlanetModel.findById(fromPlanet._id).lean())!
  const neutral = await PlanetModel.create({
    ...content,
    ...state,
    _id: new mongoose.Types.ObjectId(),
    name: kamino.name,
    coordinates: { ...content.coordinates, planet: 12 },
    ownerId: null,
    isPrincipal: false,
    resourceQuality: 100
  })
  await PlayerModel.updateOne(
    { _id: player._id },
    {
      $push: { 'planets.colonies': toPlanet._id },
      perks: [{ name: 'perk', type: 'RACE', bonus: { RESOURCE_PRODUCTION_BONUS: 50 } }]
    }
  )
  await UnitModel.create({ ...sandworm, buildBaseTime: 150_000 })
  return { owned: toPlanet._id, neutral: neutral._id }
}

it('changes the production and keeps what was already produced with the old one', async () => {
  const { owned, neutral } = await setup()
  const before = await getPlanets()

  await migrate()

  const paid = { lastResourceProductionTime: NOW }
  // one hour of 1,000% with a bonus of 50%, and one hour of 100%
  expect(await PlanetModel.findById(owned)).toMatchObject({
    ...paid,
    resourceQuality: 300,
    resources: 500 + 54_000
  })
  expect(await PlanetModel.findById(neutral)).toMatchObject({
    ...paid,
    resourceQuality: 200,
    resources: 500 + 3_600
  })
  expect((await UnitModel.findOne({ name: sandworm.name }))!.buildBaseTime).toBe(1_800_000)

  const isOther = ({ _id }: { _id: unknown }) =>
    ![String(owned), String(neutral)].includes(String(_id))
  expect((await getPlanets()).filter(isOther)).toEqual(before.filter(isOther))
})

it('changes nothing the second time', async () => {
  await setup()
  await migrate()
  await EngineState.updateOne({ _id: 'engine' }, { lastProcessedTime: NOW + HOUR })
  const before = await getPlanets()

  await migrate()

  expect(await getPlanets()).toEqual(before)
})

it('never moves the clock of a planet backwards', async () => {
  const { owned } = await setup()
  await PlanetModel.updateOne({ _id: owned }, { lastResourceProductionTime: NOW + HOUR })

  await migrate()

  expect(await PlanetModel.findById(owned)).toMatchObject({
    resourceQuality: 300,
    resources: 500,
    lastResourceProductionTime: NOW + HOUR
  })
})
