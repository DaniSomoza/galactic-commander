import { FleetTypes } from '../types/IFleet'

// A conquest fleet is a deployment that can also start a countdown.
export default function staysAtDestination(type: FleetTypes) {
  return type === 'DEPLOY_FLEET_TYPE' || type === 'CONQUEST_FLEET_TYPE'
}
