import { Db } from 'mongodb'

import specialPlanets from '../assets/planets/specialPlanets'
import generatePlanets from '../domain/planets/generatePlanets'
import placeSpecialPlanets from '../domain/planets/placeSpecialPlanets'
import connectToDatabase, { disconnectFromDatabase } from '../infrastructure/mongodb/Database'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'

// TODO: add specials

export async function up() {
  await connectToDatabase()

  const planets = placeSpecialPlanets(generatePlanets(), specialPlanets)

  await planetRepository.insertPlanets(planets)

  return await disconnectFromDatabase()
}

export async function down(db: Db) {
  return await db.collection('planets').deleteMany({})
}
