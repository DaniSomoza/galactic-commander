import StatusCodes from 'http-status-codes'
import { Types } from 'mongoose'

import {
  AVAILABLE_PLANET_TEST_1,
  PRINCIPAL_PLANET_TEST_1
} from 'game-engine/dist/test/mocks/planetMocks'
import {
  testInvisibleUnit,
  testRaceProbeUnit,
  testRaceSpaceshipUnit
} from 'game-engine/dist/test/mocks/unitMocks'
import FleetModel from 'game-engine/dist/infrastructure/mongodb/models/FleetModel'
import PlayerModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerModel'
import PlanetModel from 'game-engine/dist/infrastructure/mongodb/models/PlanetModel'
import Alliance from 'game-engine/dist/infrastructure/mongodb/models/AllianceModel'
import planetRepository from 'game-engine/dist/infrastructure/mongodb/repositories/planetRepository'
import unitRepository from 'game-engine/dist/infrastructure/mongodb/repositories/unitRepository'
import { FleetTypes } from 'game-engine/dist/domain/types/IFleet'

import PlayerUnitsModel from 'game-engine/dist/infrastructure/mongodb/models/PlayerUnitsModel'

import { ForeignUnitsType, IncomingFleetType } from '../types/Fleets'
import { testServer } from './helpers/testServer'
import { addTestUnitsToPlanet, getTestAuthHeader, getTestPlayer } from './helpers/testData'

function getIncomingFleets(authorization = getTestAuthHeader()) {
  return testServer.server.inject({
    method: 'GET',
    url: '/fleet/incoming',
    headers: authorization ? { authorization } : {}
  })
}

async function readIncomingFleets(): Promise<IncomingFleetType[]> {
  const response = await getIncomingFleets()
  expect(response.statusCode).toEqual(StatusCodes.OK)
  return JSON.parse(response.body).fleets
}

async function readForeignUnits(): Promise<ForeignUnitsType[]> {
  const response = await getIncomingFleets()
  expect(response.statusCode).toEqual(StatusCodes.OK)
  return JSON.parse(response.body).foreignUnits
}

async function createSurfaceUnits(
  playerId: string,
  coordinates: typeof PRINCIPAL_PLANET_TEST_1.coordinates,
  units: { unitName: string; amount: number }[]
) {
  const allUnits = await unitRepository.findUnits()
  const planet = await planetRepository.findPlanetByCoordinates(coordinates)
  const garrison = new PlayerUnitsModel({
    planet: planet!._id,
    units: units.map(({ unitName, amount }) => ({
      unit: allUnits.find((unit) => unit.name === unitName)!._id,
      amount
    }))
  })
  // only the id: the player may have been deleted
  garrison.set('player', playerId)
  return garrison.save()
}

async function createOtherPlayer(username: string) {
  const { player } = await getTestPlayer()
  return PlayerModel.create({
    ...player.toObject(),
    _id: new Types.ObjectId(),
    user: { username, email: username + '@test.org' }
  })
}

type FlightOptions = {
  playerId: string
  fromCoordinates?: typeof PRINCIPAL_PLANET_TEST_1.coordinates
  toCoordinates?: typeof PRINCIPAL_PLANET_TEST_1.coordinates
  fleetType?: FleetTypes
  units?: { unitName: string; amount: number }[]
  resources?: number
  isStationed?: boolean
  isFinished?: boolean
}

async function createFlight({
  playerId,
  fromCoordinates = AVAILABLE_PLANET_TEST_1.coordinates,
  toCoordinates = PRINCIPAL_PLANET_TEST_1.coordinates,
  fleetType = 'ATTACK_FLEET_TYPE',
  units = [{ unitName: testRaceSpaceshipUnit.name, amount: 3 }],
  resources = 0,
  isStationed = false,
  isFinished = false
}: FlightOptions) {
  const allUnits = await unitRepository.findUnits()
  const fromPlanet = await planetRepository.findPlanetByCoordinates(fromCoordinates)
  const toPlanet = await planetRepository.findPlanetByCoordinates(toCoordinates)
  return FleetModel.create({
    playerId,
    units: units.map(({ unitName, amount }) => ({
      unit: allUnits.find((unit) => unit.name === unitName)!._id,
      amount
    })),
    isReturning: false,
    isFinished,
    isStationed,
    fromPlanet: fromPlanet!._id,
    toPlanet: toPlanet!._id,
    startedAt: 1_000,
    arriveAt: 60_000,
    duration: 59_000,
    fleetType,
    resources
  })
}

afterEach(async () => {
  await Alliance.deleteMany({})
})

describe('incoming fleets', () => {
  it('shows enemy flights to an owned planet without their cargo or invisible units', async () => {
    const enemy = await createOtherPlayer('enemy')
    await createFlight({
      playerId: enemy._id.toString(),
      resources: 500,
      units: [
        { unitName: testRaceSpaceshipUnit.name, amount: 3 },
        { unitName: testInvisibleUnit.name, amount: 2 }
      ]
    })

    const [fleet, ...others] = await readIncomingFleets()

    expect(others).toHaveLength(0)
    expect(fleet).toMatchObject({
      username: 'enemy',
      direction: 'incoming',
      isAllied: false,
      fleetType: 'ATTACK_FLEET_TYPE',
      arriveAt: 60_000,
      invisibleUnits: 1,
      units: [{ amount: 3, unit: { name: testRaceSpaceshipUnit.name } }]
    })
    expect(fleet.resources).toBeUndefined()
    expect(fleet.toPlanet.coordinates).toEqual(PRINCIPAL_PLANET_TEST_1.coordinates)
    // the origin was never explored by the viewer
    expect(fleet.fromPlanet.isExplored).toBe(false)
    expect(JSON.stringify(fleet)).not.toContain(testInvisibleUnit.name)
  })

  it('does not reveal that the exploration of another player is automatic', async () => {
    const enemy = await createOtherPlayer('enemy')
    const { _id } = await createFlight({
      playerId: enemy._id.toString(),
      fleetType: 'EXPLORE_FLEET_TYPE',
      units: [{ unitName: testRaceProbeUnit.name, amount: 1 }]
    })
    await FleetModel.updateOne({ _id }, { isAutomatic: true })

    const [fleet] = await readIncomingFleets()

    expect(fleet.fleetType).toBe('EXPLORE_FLEET_TYPE')
    expect(fleet).not.toHaveProperty('isAutomatic')
  })

  it('reveals invisible enemy units with the detection bonus', async () => {
    const { player } = await getTestPlayer()
    player.perks.push({
      type: 'Unit',
      sourceName: 'detector',
      sourceId: 'detector',
      bonus: { STEALTH_FLEETS_DETECTION_BONUS: true }
    } as (typeof player.perks)[number])
    await player.save()
    const enemy = await createOtherPlayer('enemy')
    await createFlight({
      playerId: enemy._id.toString(),
      units: [{ unitName: testInvisibleUnit.name, amount: 2 }]
    })

    const [fleet] = await readIncomingFleets()

    expect(fleet.invisibleUnits).toBe(0)
    expect(fleet.units).toMatchObject([{ amount: 2, unit: { name: testInvisibleUnit.name } }])
    expect(fleet.resources).toBeUndefined()
  })

  it('shares the cargo and every unit of allied fleets', async () => {
    const { player } = await getTestPlayer()
    const ally = await createOtherPlayer('ally')
    await Alliance.create({
      name: 'Together',
      members: [player._id.toString(), ally._id.toString()],
      founder: player._id.toString()
    })
    await createFlight({
      playerId: ally._id.toString(),
      fleetType: 'DEPLOY_FLEET_TYPE',
      resources: 500,
      units: [{ unitName: testInvisibleUnit.name, amount: 2 }]
    })

    const [fleet] = await readIncomingFleets()

    expect(fleet).toMatchObject({
      username: 'ally',
      allianceName: 'Together',
      isAllied: true,
      resources: 500,
      invisibleUnits: 0,
      units: [{ amount: 2, unit: { name: testInvisibleUnit.name } }]
    })
  })

  it('shows flights to a foreign planet only while the viewer has units there', async () => {
    const enemy = await createOtherPlayer('enemy')
    await createFlight({
      playerId: enemy._id.toString(),
      toCoordinates: AVAILABLE_PLANET_TEST_1.coordinates
    })

    // exploring the planet is not enough
    const planet = await planetRepository.findPlanetByCoordinates(
      AVAILABLE_PLANET_TEST_1.coordinates
    )
    const { player } = await getTestPlayer()
    planet!.exploredBy.push(player._id.toString())
    await planet!.save()
    expect(await readIncomingFleets()).toHaveLength(0)

    // an empty garrison is not enough either
    const garrison = await addTestUnitsToPlanet(AVAILABLE_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 0 }
    ])
    expect(await readIncomingFleets()).toHaveLength(0)

    garrison.units[0].amount = 1
    await garrison.save()
    const [fleet] = await readIncomingFleets()
    expect(fleet.toPlanet).toMatchObject({
      coordinates: AVAILABLE_PLANET_TEST_1.coordinates,
      isExplored: true
    })
  })

  it('shows flights to a foreign planet where the viewer has a fleet in orbit', async () => {
    const { player } = await getTestPlayer()
    const enemy = await createOtherPlayer('enemy')
    await createFlight({
      playerId: player._id.toString(),
      toCoordinates: AVAILABLE_PLANET_TEST_1.coordinates,
      fleetType: 'DEPLOY_FLEET_TYPE',
      isStationed: true
    })
    await createFlight({
      playerId: enemy._id.toString(),
      toCoordinates: AVAILABLE_PLANET_TEST_1.coordinates
    })

    expect(await readIncomingFleets()).toMatchObject([{ username: 'enemy' }])
  })

  it('shows flights leaving a watched planet until they arrive', async () => {
    const enemy = await createOtherPlayer('enemy')
    const otherCoordinates = { ...AVAILABLE_PLANET_TEST_1.coordinates, planet: 9 }
    await PlanetModel.create({
      ...AVAILABLE_PLANET_TEST_1,
      name: 'other_planet',
      coordinates: otherCoordinates
    })
    await addTestUnitsToPlanet(AVAILABLE_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 1 }
    ])
    // from the planet where the viewer has units to a planet the viewer does not watch
    await createFlight({
      playerId: enemy._id.toString(),
      fromCoordinates: AVAILABLE_PLANET_TEST_1.coordinates,
      toCoordinates: otherCoordinates
    })
    // between two planets the viewer does not watch
    await createFlight({
      playerId: enemy._id.toString(),
      fromCoordinates: otherCoordinates,
      toCoordinates: otherCoordinates
    })

    const fleets = await readIncomingFleets()

    expect(fleets).toHaveLength(1)
    expect(fleets[0]).toMatchObject({ username: 'enemy', direction: 'outgoing' })
    expect(fleets[0].fromPlanet.coordinates).toEqual(AVAILABLE_PLANET_TEST_1.coordinates)
    expect(fleets[0].toPlanet.coordinates).toEqual(otherCoordinates)
  })

  it('ignores units and fleets whose references no longer exist', async () => {
    const enemy = await createOtherPlayer('enemy')
    const fleet = await createFlight({ playerId: enemy._id.toString() })
    // a unit removed from the catalog
    fleet.units.push({ unit: new Types.ObjectId(), amount: 5 } as never)
    await fleet.save()
    // a flight to a planet that no longer exists
    const lost = await createFlight({ playerId: enemy._id.toString() })
    await FleetModel.updateOne({ _id: lost._id }, { $set: { fromPlanet: new Types.ObjectId() } })

    const fleets = await readIncomingFleets()

    expect(fleets).toHaveLength(1)
    expect(fleets[0]).toMatchObject({
      fleetId: fleet._id.toString(),
      invisibleUnits: 0,
      units: [{ amount: 3, unit: { name: testRaceSpaceshipUnit.name } }]
    })
  })

  it('omits own fleets, parked fleets and finished flights', async () => {
    const { player } = await getTestPlayer()
    const enemy = await createOtherPlayer('enemy')
    await createFlight({ playerId: player._id.toString() })
    await createFlight({ playerId: enemy._id.toString(), isStationed: true })
    await createFlight({ playerId: enemy._id.toString(), isFinished: true })

    expect(await readIncomingFleets()).toHaveLength(0)
  })

  it('requires a session and a player', async () => {
    expect((await getIncomingFleets('')).statusCode).toEqual(StatusCodes.UNAUTHORIZED)

    const stranger = await getIncomingFleets(getTestAuthHeader('stranger', 'stranger@test.org'))
    expect(stranger.statusCode).toEqual(StatusCodes.NOT_FOUND)
  })
})

describe('units of other players on watched planets', () => {
  it('shows enemy orbits on an owned planet without their cargo or invisible units', async () => {
    const enemy = await createOtherPlayer('enemy')
    await createFlight({
      playerId: enemy._id.toString(),
      fleetType: 'DEPLOY_FLEET_TYPE',
      isStationed: true,
      resources: 700,
      units: [
        { unitName: testRaceSpaceshipUnit.name, amount: 4 },
        { unitName: testInvisibleUnit.name, amount: 1 }
      ]
    })

    const [orbit, ...others] = await readForeignUnits()

    expect(others).toHaveLength(0)
    expect(orbit).toMatchObject({
      username: 'enemy',
      isAllied: false,
      isOrbit: true,
      invisibleUnits: 1,
      units: [{ amount: 4, unit: { name: testRaceSpaceshipUnit.name } }]
    })
    expect(orbit.resources).toBeUndefined()
    expect(orbit.planet.coordinates).toEqual(PRINCIPAL_PLANET_TEST_1.coordinates)
    expect(JSON.stringify(orbit)).not.toContain(testInvisibleUnit.name)
    // a parked fleet is not an incoming flight
    expect(await readIncomingFleets()).toHaveLength(0)
  })

  it('shares the cargo and every unit of allied orbits', async () => {
    const { player } = await getTestPlayer()
    const ally = await createOtherPlayer('ally')
    await Alliance.create({
      name: 'Together',
      members: [player._id.toString(), ally._id.toString()],
      founder: player._id.toString()
    })
    await createFlight({
      playerId: ally._id.toString(),
      fleetType: 'DEPLOY_FLEET_TYPE',
      isStationed: true,
      resources: 700,
      units: [{ unitName: testInvisibleUnit.name, amount: 1 }]
    })

    expect(await readForeignUnits()).toMatchObject([
      {
        username: 'ally',
        allianceName: 'Together',
        isAllied: true,
        isOrbit: true,
        resources: 700,
        invisibleUnits: 0,
        units: [{ amount: 1, unit: { name: testInvisibleUnit.name } }]
      }
    ])
  })

  it.each([
    ['a deleted player', new Types.ObjectId()],
    ['an initial garrison', null]
  ])('shows units of other players and of %s on the surface', async (_name, independent) => {
    const enemy = await createOtherPlayer('enemy')
    await createSurfaceUnits(enemy._id.toString(), PRINCIPAL_PLANET_TEST_1.coordinates, [
      { unitName: testRaceSpaceshipUnit.name, amount: 2 }
    ])
    const garrison = await createSurfaceUnits(
      new Types.ObjectId().toString(),
      PRINCIPAL_PLANET_TEST_1.coordinates,
      [{ unitName: testRaceProbeUnit.name, amount: 1 }]
    )
    await PlayerUnitsModel.updateOne({ _id: garrison._id }, { player: independent })
    // an empty garrison is ignored
    await createSurfaceUnits(enemy._id.toString(), PRINCIPAL_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 0 }
    ])

    const foreignUnits = await readForeignUnits()

    expect(foreignUnits).toHaveLength(2)
    expect(foreignUnits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ username: 'enemy', isOrbit: false, isAllied: false }),
        expect.objectContaining({ username: 'NPC #2', isOrbit: false, isAllied: false })
      ])
    )
    expect(foreignUnits.every(({ resources }) => resources === undefined)).toBe(true)
  })

  it('hides garrisons and orbits whose only units no longer exist', async () => {
    const enemy = await createOtherPlayer('enemy')
    const garrison = await createSurfaceUnits(
      enemy._id.toString(),
      PRINCIPAL_PLANET_TEST_1.coordinates,
      [{ unitName: testRaceSpaceshipUnit.name, amount: 2 }]
    )
    const orbit = await createFlight({
      playerId: enemy._id.toString(),
      fleetType: 'DEPLOY_FLEET_TYPE',
      isStationed: true
    })
    // their only unit is removed from the catalog
    const missingUnit = new Types.ObjectId()
    await PlayerUnitsModel.updateOne(
      { _id: garrison._id },
      { $set: { 'units.0.unit': missingUnit } }
    )
    await FleetModel.updateOne({ _id: orbit._id }, { $set: { 'units.0.unit': missingUnit } })

    expect(await readForeignUnits()).toHaveLength(0)
  })

  it('shows units on a foreign planet only while the viewer has units there', async () => {
    const enemy = await createOtherPlayer('enemy')
    await createFlight({
      playerId: enemy._id.toString(),
      toCoordinates: AVAILABLE_PLANET_TEST_1.coordinates,
      fleetType: 'DEPLOY_FLEET_TYPE',
      isStationed: true
    })
    expect(await readForeignUnits()).toHaveLength(0)

    await addTestUnitsToPlanet(AVAILABLE_PLANET_TEST_1.coordinates, [
      { unitName: testRaceProbeUnit.name, amount: 1 }
    ])

    // the units of the viewer are deployments, never foreign units
    expect(await readForeignUnits()).toMatchObject([{ username: 'enemy', isOrbit: true }])
  })
})

describe('conquests in sight', () => {
  const ENDS_AT = 90_000_000

  async function startConquest(ownerId: string | null) {
    const conqueror = await createOtherPlayer('conqueror')
    await PlanetModel.updateOne(
      { 'coordinates.planet': AVAILABLE_PLANET_TEST_1.coordinates.planet },
      {
        ownerId,
        exploredBy: [],
        conquests: [
          {
            playerId: String(conqueror._id),
            startedAt: 1_000,
            endsAt: ENDS_AT,
            taskId: 'secret-task'
          }
        ]
      }
    )
    return conqueror
  }

  async function readConquests() {
    const response = await getIncomingFleets()
    expect(response.statusCode).toEqual(StatusCodes.OK)
    expect(response.body).not.toContain('secret-task')
    return JSON.parse(response.body).conquests
  }

  const join = (name: string, ...members: { _id: unknown }[]) =>
    Alliance.create({
      name,
      founder: String(members[0]._id),
      members: members.map(({ _id }) => String(_id))
    })

  it('hides them from players that are not involved, even allies of the conqueror', async () => {
    const { player } = await getTestPlayer()
    const conqueror = await startConquest(null)
    await join('Raiders', conqueror, player)
    expect(await readConquests()).toEqual([])
  })

  it('shows an ally of the owner the coordinates of an unexplored planet', async () => {
    const { player } = await getTestPlayer()
    const owner = await createOtherPlayer('owner')
    const conqueror = await startConquest(String(owner._id))
    await join('Defenders', owner, player)
    await join('Raiders', conqueror)

    expect(await readConquests()).toMatchObject([
      {
        conqueror: 'conqueror',
        allianceName: 'Raiders',
        endsAt: ENDS_AT,
        planet: {
          name: '',
          isExplored: false,
          ownerId: null,
          isUnderConquer: false,
          coordinates: AVAILABLE_PLANET_TEST_1.coordinates
        }
      }
    ])
  })

  it('shows them to the owner', async () => {
    const { player } = await getTestPlayer()
    await startConquest(String(player._id))
    expect(await readConquests()).toHaveLength(1)
  })

  it('shows them to the beneficiary without units on the planet', async () => {
    const { player } = await getTestPlayer()
    await startConquest(null)
    expect(await readConquests()).toHaveLength(0)
    await PlanetModel.updateMany(
      { 'conquests.0': { $exists: true } },
      { 'conquests.0.playerId': String(player._id) }
    )
    expect(await readConquests()).toHaveLength(1)
  })

  it('shows them to a player with units on the surface or in orbit', async () => {
    const { player } = await getTestPlayer()
    await startConquest(null)
    const units = [{ unitName: testRaceSpaceshipUnit.name, amount: 1 }]
    const surface = await createSurfaceUnits(
      String(player._id),
      AVAILABLE_PLANET_TEST_1.coordinates,
      units
    )
    expect(await readConquests()).toHaveLength(1)
    await surface.deleteOne()
    expect(await readConquests()).toHaveLength(0)
    await createFlight({
      playerId: String(player._id),
      fromCoordinates: PRINCIPAL_PLANET_TEST_1.coordinates,
      toCoordinates: AVAILABLE_PLANET_TEST_1.coordinates,
      isStationed: true
    })
    expect(await readConquests()).toHaveLength(1)
  })

  it('shows them in the galaxy only after exploring the planet', async () => {
    const { player } = await getTestPlayer()
    await startConquest(null)
    const { galaxy, sector, system, planet } = AVAILABLE_PLANET_TEST_1.coordinates
    async function readPlanet() {
      const response = await testServer.server.inject({
        method: 'GET',
        url: `/galaxy?galaxy=${galaxy}&sector=${sector}&system=${system}`,
        headers: { authorization: getTestAuthHeader() }
      })
      expect(response.statusCode).toEqual(StatusCodes.OK)
      expect(response.body).not.toContain('secret-task')
      const { planets } = JSON.parse(response.body)
      return planets.find((entry: typeof AVAILABLE_PLANET_TEST_1) => {
        return entry.coordinates.planet === planet
      })
    }
    const unexplored = await readPlanet()
    expect(unexplored.conquests).toBeUndefined()
    expect(unexplored.isUnderConquer).toBe(false)

    await PlanetModel.updateMany({}, { exploredBy: [String(player._id)] })
    expect(await readPlanet()).toMatchObject({
      isUnderConquer: true,
      conquests: [{ conqueror: 'conqueror', endsAt: ENDS_AT }]
    })
  })
})
