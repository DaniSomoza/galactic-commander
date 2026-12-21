import { Db } from 'mongodb'

const cannon = { type: 'DEFENSE', name: 'DEFENSE_PIRATE_LASER_CANNON_NAME' }
export async function up(db: Db) {
  await db
    .collection('units')
    .updateMany({ ...cannon, subtype: 'DEFENSE' }, { $set: { subtype: 'ORBITAL_DEFENSE' } })
}
export async function down(db: Db) {
  await db
    .collection('units')
    .updateMany({ ...cannon, subtype: 'ORBITAL_DEFENSE' }, { $set: { subtype: 'DEFENSE' } })
}
