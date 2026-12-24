import getRandomNumber from '../shared/getRandomNumber'

function getInitialResources(resourceQuality: number): number {
  return getRandomNumber(100, resourceQuality * 100)
}

export default getInitialResources
