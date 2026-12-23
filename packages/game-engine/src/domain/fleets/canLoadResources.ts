import { IPlanet } from '../types/IPlanet'

export default function canLoadResources(planet: Pick<IPlanet, 'ownerId'>, playerId: string) {
  return planet.ownerId === playerId
}
