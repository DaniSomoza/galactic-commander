import { IPlanetUnits } from '../types/IPlayerUnits'

type FleetUnitAmount = {
  unitName: string
  amount: number
}

// checks that all the units of the fleet are present in the planet with enough amount,
// that no duplicated units are present, that all amounts are positive integers,
// that no defenses are sent and that at least one spaceship is present (to travel)
function isValidFleetUnits(fleetUnits: FleetUnitAmount[], planetUnits: IPlanetUnits[]): boolean {
  if (fleetUnits.length === 0) {
    return false
  }

  const unitNames = fleetUnits.map(({ unitName }) => unitName)
  const hasDuplicatedUnits = new Set(unitNames).size !== unitNames.length

  if (hasDuplicatedUnits) {
    return false
  }

  const hasInvalidUnits = fleetUnits.some(({ unitName, amount }) => {
    const planetUnit = planetUnits.find(({ unit }) => unit.name === unitName)

    const isValidAmount = Number.isSafeInteger(amount) && amount > 0

    return (
      !isValidAmount ||
      !planetUnit ||
      amount > planetUnit.amount ||
      planetUnit.unit.type === 'DEFENSE'
    )
  })

  if (hasInvalidUnits) {
    return false
  }

  const hasSpaceships = fleetUnits.some(({ unitName }) => {
    const planetUnit = planetUnits.find(({ unit }) => unit.name === unitName)
    return planetUnit?.unit.type === 'SPACESHIP'
  })

  return hasSpaceships
}

export default isValidFleetUnits
