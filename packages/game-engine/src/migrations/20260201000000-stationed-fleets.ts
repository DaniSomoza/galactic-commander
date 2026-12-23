import { Db, MongoClient, ObjectId } from 'mongodb'
import fitSurvivors from '../domain/fleets/fitSurvivors'
import { IUnit } from '../domain/types/IUnit'

// Run before starting the engine. A per-garrison transaction makes retries safe.
export async function up(db: Db, client: MongoClient) {
  const surfaces = db.collection<{
    player: ObjectId
    planet: ObjectId
    stationedAt?: number
    units: { unit: ObjectId; amount: number }[]
  }>('playerunits')
  const catalog = await db.collection<IUnit>('units').find().toArray()
  const byId = new Map(catalog.map((unit) => [String(unit._id), unit]))
  const universes = await db
    .collection('universes')
    .find({}, { projection: { lastProcessedTime: 1 } })
    .toArray()
  const seconds = new Map(universes.map((u) => [String(u._id), Number(u.lastProcessedTime)]))
  for await (const row of surfaces.find({ stationedAt: { $exists: false } })) {
    const planet = await db.collection('planets').findOne({ _id: row.planet })
    const since = seconds.get(planet?.universeId)
    if (!planet || since === undefined) {
      throw new Error('Missing planet or universe for ' + row._id)
    }
    const playerId = String(row.player)
    const entries = row.units.map(({ unit, amount }) => {
      const found = byId.get(String(unit))
      if (!found) {
        throw new Error('Unknown garrison unit ' + unit)
      }
      return { unit: found, amount }
    })
    // Independent NPC garrisons have no player or fleet slots.
    const player = await db
      .collection('players')
      .findOne({ _id: row.player, universeId: planet.universeId }, { projection: { _id: 1 } })
    const home = !player || planet.ownerId === playerId
    const fit = fitSurvivors(
      { units: entries, resources: 0 },
      entries,
      0,
      [],
      home ? 'land' : 'orbit'
    )
    const ids = ({ unit, amount }: (typeof entries)[number]) => ({ unit: unit._id, amount })
    await client.withSession((session) =>
      session.withTransaction(async () => {
        const updated = await surfaces.updateOne(
          { _id: row._id, stationedAt: { $exists: false } },
          { $set: { stationedAt: since, units: fit.excess.map(ids) } },
          { session }
        )
        if (updated.modifiedCount && fit.units.length) {
          await db.collection('fleets').insertOne(
            {
              playerId,
              units: fit.units.map(ids),
              isStationed: true,
              stationedAt: since,
              isFinished: false,
              isReturning: false,
              fromPlanet: row.planet,
              toPlanet: row.planet,
              startedAt: since,
              arriveAt: since,
              duration: 0,
              fleetType: 'DEPLOY_FLEET_TYPE',
              resources: 0
            },
            { session }
          )
        }
      })
    )
  }
}

export async function down() {
  throw new Error('Restore the pre-migration backup. Fleets may already have moved.')
}
