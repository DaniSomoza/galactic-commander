import { Document } from 'mongoose'

import { IUnit } from '../../domain/types/IUnit'

// converts a mongoose unit document into a plain object (useful to store it in Mixed fields)
function toPlainUnit(unit: IUnit | (IUnit & Document)): IUnit {
  if (unit instanceof Document) {
    return unit.toObject() as IUnit
  }

  return unit
}

export default toPlainUnit
