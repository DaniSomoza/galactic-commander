import { IUnit } from '../../domain/types/IUnit'
import { createCapturedUnit } from '../../domain/units/capturedUnits'
import cyborgUnits from './cyborgs/cyborgUnits'
import fotoxUnits from './fotox/fotoxUnits'
import ghostUnits from './ghosts/ghostUnits'
import humanUnits from './humans/humanUnits'
import independentUnits from './independent/independentUnits'
import pirateUnits from './pirates/pirateUnits'
import specialUnits from './specials/specialUnits'

const originalUnits: IUnit[] = [
  ...pirateUnits,
  ...humanUnits,
  ...cyborgUnits,
  ...fotoxUnits,
  ...ghostUnits,
  ...specialUnits,
  ...independentUnits
]

const capturedUnits = originalUnits.filter((unit) => unit.isCapturable).map(createCapturedUnit)

const units = [...originalUnits, ...capturedUnits]

export default units
