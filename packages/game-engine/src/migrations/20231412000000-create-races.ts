import { Db } from 'mongodb'

import races from '../assets/races/races'
import connectToDatabase, { disconnectFromDatabase } from '../infrastructure/mongodb/Database'
import researchRepository from '../infrastructure/mongodb/repositories/researchesRepository'
import raceRepository from '../infrastructure/mongodb/repositories/raceRepository'
import unitRepository from '../infrastructure/mongodb/repositories/unitRepository'

export async function up() {
  await connectToDatabase()

  const researches = await researchRepository.findResearches()
  const units = await unitRepository.findUnits()

  // add researches to each race
  const racesWithResearchesAndUnits = races.map((race) => ({
    ...race,
    researches: researches.filter((research) => research.raceName === race.name),
    units: units.filter((unit) => unit.raceName === race.name)
  }))

  await raceRepository.insertRaces(racesWithResearchesAndUnits)

  return await disconnectFromDatabase()
}

export async function down(db: Db) {
  return await db.collection('races').deleteMany({})
}
