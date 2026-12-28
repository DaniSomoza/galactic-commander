import { IFleet } from '../types/IFleet'
import isPlanetCoordinates from '../planets/isPlanetCoordinates'
import staysAtDestination from './staysAtDestination'

type Journey = Pick<IFleet, 'isStationed' | 'isReturning' | 'fleetType' | 'fromPlanet' | 'toPlanet'>

// If the journey of a fleet ends on its destination. The other fleets return to another planet,
// except the successful colonizations, which are only known when the mission is settled.
export default function staysOnPlanet(fleet: Journey) {
  const isLocalMission = isPlanetCoordinates(fleet.fromPlanet, fleet.toPlanet.coordinates)
  return (
    fleet.isStationed || fleet.isReturning || staysAtDestination(fleet.fleetType) || isLocalMission
  )
}
