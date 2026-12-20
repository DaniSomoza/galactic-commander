function getPlayerUnit<T extends { name: string; _id: { toString(): string } }>(
  player: { race: { units: T[] } },
  unitId: string,
  planet: { units: T[] }
): T | undefined {
  const raceUnit = player.race.units.find((raceUnit) => raceUnit._id.toString() === unitId)
  const specialPlanetUnit = planet.units.find((planetUnit) => planetUnit._id.toString() === unitId)

  const unit = raceUnit || specialPlanetUnit

  return unit
}

export default getPlayerUnit
