import mongoose from 'mongoose'

import UnitModel from '../models/UnitModel'
import { IUnit } from '../../../domain/types/IUnit'

async function findUnits() {
  return UnitModel.find({}).exec()
}

async function findUnitById(unitId: mongoose.Types.ObjectId) {
  return UnitModel.findById(unitId).exec()
}

async function findUnitByName(name: string) {
  return UnitModel.findOne({ name }).exec()
}

async function findHeroes(unitIds: string[]) {
  return UnitModel.find({ _id: { $in: unitIds }, isHero: true }).exec()
}

async function findUnitsByIdOrName(unitIds: string[], names: string[]) {
  return UnitModel.find({ $or: [{ _id: { $in: unitIds } }, { name: { $in: names } }] }).exec()
}

async function insertUnits(units: IUnit[]) {
  return UnitModel.insertMany(units)
}

const unitRepository = {
  findUnits,
  findHeroes,
  findUnitsByIdOrName,
  insertUnits,
  findUnitById,
  findUnitByName
}

export default unitRepository
