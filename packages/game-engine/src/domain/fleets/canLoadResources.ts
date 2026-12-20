import { IPlanet } from '../types/IPlanet'

export default function canLoadResources(
  planet: Pick<IPlanet, 'ownerId' | 'exploredBy'>,
  playerId: string
) {
  return (
    planet.ownerId === playerId || (planet.ownerId === null && planet.exploredBy.includes(playerId))
  )
}
