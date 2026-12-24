import { ISpecialPlanet } from '../../domain/types/IPlanet'
import { arrakisUnits } from '../units/specials/specialUnits'

// Placed on random planets when the universe is created. Their coordinates are secret.
const specialPlanets: ISpecialPlanet[] = [
  {
    name: 'PLANET_ARRAKIS_NAME',
    description: 'PLANET_ARRAKIS_DESCRIPTION',
    imgUrl: '/planets/special/arrakis.jpeg',
    units: arrakisUnits
  }
]

export default specialPlanets
