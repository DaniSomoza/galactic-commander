import { Db } from 'mongodb'

import specialPlanets from '../assets/planets/specialPlanets'

// The image of a planet is saved with it, so the new ones have to be copied from the catalogue.
export async function up(db: Db) {
  for (const { name, imgUrl } of specialPlanets) {
    await db.collection('planets').updateOne({ isSpecial: true, name }, { $set: { imgUrl } })
  }
}
