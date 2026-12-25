import { IUnit } from '../../domain/types/IUnit'
import humanUnits from './humans/humanUnits'
import independentUnits from './independent/independentUnits'
import pirateUnits from './pirates/pirateUnits'
import specialUnits from './specials/specialUnits'

const units: IUnit[] = [...pirateUnits, ...humanUnits, ...specialUnits, ...independentUnits]

export default units
