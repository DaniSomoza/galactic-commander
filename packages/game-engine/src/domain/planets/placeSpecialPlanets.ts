import getInitialResources from './getInitialResources'
import getRandomNumber from '../shared/getRandomNumber'
import { IPlanet, ISpecialPlanet } from '../types/IPlanet'

export const SPECIAL_PLANET_QUALITY = 200
// the quality only changes the production: they start with the resources of a planet of 100%
const INITIAL_RESOURCES_QUALITY = 100

// Turns random planets of a new universe into the special ones. Any planet can be chosen, once.
// Their units are linked later, because they do not exist in the database yet.
function placeSpecialPlanets(planets: IPlanet[], specialPlanets: ISpecialPlanet[]): IPlanet[] {
  const placed = [...planets]
  const freeIndexes = planets.map((_planet, index) => index)

  for (const { name, description, imgUrl, resourceQuality } of specialPlanets) {
    const [index] = freeIndexes.splice(getRandomNumber(0, freeIndexes.length - 1), 1)
    placed[index] = {
      ...placed[index],
      name,
      description,
      imgUrl,
      isSpecial: true,
      resourceQuality: resourceQuality ?? SPECIAL_PLANET_QUALITY,
      resources: getInitialResources(INITIAL_RESOURCES_QUALITY)
    }
  }

  return placed
}

export default placeSpecialPlanets
