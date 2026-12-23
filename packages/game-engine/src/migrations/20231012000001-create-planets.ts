import { Db } from 'mongodb'

import generatePlanets from '../domain/planets/generatePlanets'
import connectToDatabase, { disconnectFromDatabase } from '../infrastructure/mongodb/Database'
import planetRepository from '../infrastructure/mongodb/repositories/planetRepository'

// TODO: add specials planets
// TODO: add specials
// TODO: add special units

export async function up() {
  await connectToDatabase()

  const planets = generatePlanets()

  await planetRepository.insertPlanets(planets)

  return await disconnectFromDatabase()
}

export async function down(db: Db) {
  return await db.collection('planets').deleteMany({})
}
