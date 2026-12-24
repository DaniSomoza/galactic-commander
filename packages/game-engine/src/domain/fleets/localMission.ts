import { FleetTypes } from '../types/IFleet'

export default function localMission(type: FleetTypes) {
  return (
    type === 'ATTACK_FLEET_TYPE' ||
    type === 'TRANSPORT_FLEET_TYPE' ||
    type === 'CONQUEST_FLEET_TYPE'
  )
}
