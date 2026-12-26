import {
  GALAXIES,
  IPlanet,
  PLANETS_PER_SYSTEM,
  SECTORS_PER_GALAXIES,
  SYSTEM_PER_SECTORS
} from '../types/IPlanet'
import getRandomNumber from '../shared/getRandomNumber'
import getSecond from '../shared/getSecond'
import generatePlanetNames from './generatePlanetNames'
import getInitialResources from './getInitialResources'
import getPlanetImgUrl from './getPlanetImgUrl'

// TODO: add more galaxies based on number of players, time, etc... (and send an email notification for it)
function generatePlanets(): IPlanet[] {
  const planets: IPlanet[] = []
  const names = generatePlanetNames(
    GALAXIES * SECTORS_PER_GALAXIES * SYSTEM_PER_SECTORS * PLANETS_PER_SYSTEM
  )

  for (let galaxy = 1; galaxy <= GALAXIES; galaxy++) {
    for (let sector = 1; sector <= SECTORS_PER_GALAXIES; sector++) {
      for (let system = 1; system <= SYSTEM_PER_SECTORS; system++) {
        for (let planet = 1; planet <= PLANETS_PER_SYSTEM; planet++) {
          const resourceQuality = getRandomNumber(10, 100)

          planets.push({
            name: names[planets.length],
            imgUrl: getPlanetImgUrl(resourceQuality),
            ownerId: null,
            colonizedAt: 0,
            resources: getInitialResources(resourceQuality),
            resourceQuality,
            lastResourceProductionTime: getSecond(new Date().getTime()),
            coordinates: {
              galaxy,
              sector,
              system,
              planet
            },
            isSpecial: false,
            isPrincipal: false,
            isExplored: false,
            specials: [],
            unitBuild: {
              troops: {
                queue: []
              },
              spaceships: {
                queue: []
              },
              defenses: {
                queue: []
              }
            },
            exploredBy: [],
            units: []
          })
        }
      }
    }
  }

  return planets
}

export default generatePlanets
