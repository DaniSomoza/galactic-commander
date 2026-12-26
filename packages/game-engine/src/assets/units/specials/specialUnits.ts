import { IUnit } from '../../../domain/types/IUnit'
import specialPlanets from '../../planets/specialPlanets'

// Units of the special planets. They have no race and need no researches: only the owner of the
// planet can build them, and only there.
const specialUnits: IUnit[] = specialPlanets.flatMap(({ units }) => units)

export default specialUnits
