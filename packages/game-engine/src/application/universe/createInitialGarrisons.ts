import generateGarrison, { MIN_GARRISON_QUALITY } from '../../domain/planets/generateGarrison'
import getSecond from '../../domain/shared/getSecond'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import unitRepository from '../../infrastructure/mongodb/repositories/unitRepository'

// Part of the creation of the universe: the planets and the units must already exist.
async function createInitialGarrisons() {
  const units = await unitRepository.findUnits()
  const planets = await planetRepository.findPlanetsByQuality(MIN_GARRISON_QUALITY)
  const unitIdByName = new Map(units.map((unit) => [unit.name, unit._id]))
  // Dated, so its troops control the surface of the neutral planet from the first round.
  const stationedAt = getSecond(Date.now())

  await playerUnitsRepository.insertIndependentUnits(
    planets.map((planet) => ({
      planet: planet._id,
      stationedAt,
      units: generateGarrison(planet.resourceQuality).map(({ unitName, amount }) => ({
        unit: unitIdByName.get(unitName)!,
        amount
      }))
    }))
  )
}

export default createInitialGarrisons
