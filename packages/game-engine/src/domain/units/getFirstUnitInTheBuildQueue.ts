import { BuildUnitsQueueType } from '../types/IUnit'

function getFirstUnitInTheBuildQueue<T extends { name: string; _id: { toString(): string } }>(
  player: { race: { units: T[] } },
  planet: { units: T[] },
  nextBuildUnits?: BuildUnitsQueueType
): T | undefined {
  if (nextBuildUnits) {
    const raceUnit = player.race.units.find((raceUnit) => raceUnit.name === nextBuildUnits.unitName)
    const specialPlanetUnit = planet.units.find(
      (planetUnit) => planetUnit.name === nextBuildUnits.unitName
    )

    return raceUnit || specialPlanetUnit
  }
}

export default getFirstUnitInTheBuildQueue
