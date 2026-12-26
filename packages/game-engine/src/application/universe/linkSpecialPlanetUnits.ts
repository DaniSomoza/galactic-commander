import specialPlanets from '../../assets/planets/specialPlanets'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import unitRepository from '../../infrastructure/mongodb/repositories/unitRepository'

// Part of the creation of the universe: the planets and the units must already exist.
async function linkSpecialPlanetUnits(planets = specialPlanets) {
  const allUnits = await unitRepository.findUnits()

  for (const { name, units } of planets) {
    const unitIds = units.map((unit) => allUnits.find((created) => created.name === unit.name)!._id)
    await planetRepository.setSpecialPlanetUnits(name, unitIds)
  }
}

export default linkSpecialPlanetUnits
