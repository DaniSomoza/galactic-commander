import getRandomNumber from '../shared/getRandomNumber'

function getRandomPlanet<T>(planets: T[]): T {
  const randomIndex = getRandomNumber(0, planets.length - 1)

  return planets[randomIndex]
}

export default getRandomPlanet
