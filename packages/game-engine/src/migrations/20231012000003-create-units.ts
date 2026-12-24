import { Db } from 'mongodb'

import connectToDatabase, { disconnectFromDatabase } from '../infrastructure/mongodb/Database'
import researchRepository from '../infrastructure/mongodb/repositories/researchesRepository'
import createInitialGarrisons from '../application/universe/createInitialGarrisons'
import units from '../assets/units/units'
import unitRepository from '../infrastructure/mongodb/repositories/unitRepository'

export async function up() {
  await connectToDatabase()

  const researches = await researchRepository.findResearches()

  const unitsWithRequisites = units.map((unit) => ({
    ...unit,
    requirements: {
      researches: unit.requirements.researches.map(({ level, research: playerResearch }) => ({
        level,
        research: researches.find((research) => research.name === playerResearch.name)!
      }))
    }
  }))

  await unitRepository.insertUnits(unitsWithRequisites)

  // the planets exist since the first migration, but their garrisons need the units
  await createInitialGarrisons()

  return await disconnectFromDatabase()
}

export async function down(db: Db) {
  await db.collection('playerunits').deleteMany({ player: null })
  return await db.collection('units').deleteMany({})
}
