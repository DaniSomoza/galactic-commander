import { Db } from 'mongodb'

import specialPlanets from '../assets/planets/specialPlanets'
import arrakisUnits from '../assets/units/specials/arrakisUnits'
import computedBonus from '../domain/bonus/computedBonus'
import { SPECIAL_PLANET_QUALITY } from '../domain/planets/placeSpecialPlanets'
import calculateResourceProduction from '../domain/resources/calculateResourceProduction'

// New production of the special planets, and new build time of the Sandworm.
export async function up(db: Db) {
  const planets = db.collection('planets')
  const engine = await db
    .collection<{ _id: string; lastProcessedTime: number }>('engine')
    .findOne({ _id: 'engine' })

  for (const { name, resourceQuality = SPECIAL_PLANET_QUALITY } of specialPlanets) {
    const planet = await planets.findOne({
      isSpecial: true,
      name,
      resourceQuality: { $ne: resourceQuality }
    })
    if (!planet) {
      continue
    }

    // The production is calculated later, with the quality of that moment. So what the planet has
    // produced until now is paid here, with the old one. Later seconds belong to the engine.
    const { resources, lastResourceProductionTime } = planet
    const second = Math.max(engine?.lastProcessedTime ?? 0, lastResourceProductionTime)
    const owner = await db.collection('players').findOne({ 'planets.colonies': planet._id })
    const bonus = owner ? computedBonus(owner.perks, 'RESOURCE_PRODUCTION_BONUS') : undefined

    await planets.updateOne(
      { _id: planet._id },
      {
        $set: {
          resourceQuality,
          resources: calculateResourceProduction(
            second,
            resources,
            lastResourceProductionTime,
            planet.resourceQuality,
            bonus
          ),
          lastResourceProductionTime: second
        }
      }
    )
  }

  const { name, buildBaseTime } = arrakisUnits.find(({ type }) => type === 'DEFENSE')!
  await db.collection('units').updateOne({ name }, { $set: { buildBaseTime } })
}
