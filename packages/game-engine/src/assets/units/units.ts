import { IUnit } from '../../domain/types/IUnit'
import cyborgUnits from './cyborgs/cyborgUnits'
import fotoxUnits from './fotox/fotoxUnits'
import ghostUnits from './ghosts/ghostUnits'
import humanUnits from './humans/humanUnits'
import independentUnits from './independent/independentUnits'
import pirateUnits from './pirates/pirateUnits'
import specialUnits from './specials/specialUnits'

const units: IUnit[] = [
  ...pirateUnits,
  ...humanUnits,
  ...cyborgUnits,
  ...fotoxUnits,
  ...ghostUnits,
  ...specialUnits,
  ...independentUnits
]

export default units
