import { IFleet } from '../types/IFleet'
import { IPlanet } from '../types/IPlanet'

// The automatic explorations discover many planets. They only report the relevant ones.
export default function shouldCreateExplorationReport(
  fleet: Pick<IFleet, 'isAutomatic'>,
  planet: Pick<IPlanet, 'isSpecial' | 'ownerId'>
) {
  return !fleet.isAutomatic || planet.isSpecial || planet.ownerId !== null
}
