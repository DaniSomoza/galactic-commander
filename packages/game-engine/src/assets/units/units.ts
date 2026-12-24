import { IUnit } from '../../domain/types/IUnit'
import independentUnits from './independent/independentUnits'
import pirateUnits from './pirates/pirateUnits'
import specialUnits from './specials/specialUnits'

const units: IUnit[] = [...pirateUnits, ...specialUnits, ...independentUnits]

export default units
