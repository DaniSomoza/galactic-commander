// Run from packages/game-engine after building. Only the temporary replica set is used.
const { MongoMemoryReplSet } = require('mongodb-memory-server')
const mongoose = require('mongoose')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { mock } = require('node:test')

async function run() {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  process.env.MONGO_URI = mongo.getUri()
  process.env.MONGO_GAME_DB = 'benchmark'
  process.env.ENGINE_LOG_LEVEL = 'silent'
  const client = await mongoose.mongo.MongoClient.connect(process.env.MONGO_URI)
  const db = client.db('benchmark')
  try {
    for (const file of fs
      .readdirSync('dist/migrations')
      .filter((x) => x.endsWith('.js'))
      .sort()) {
      await require('../dist/migrations/' + file).up(db)
    }
    await mongoose.connect(process.env.MONGO_URI, { dbName: 'benchmark', monitorCommands: true })
    for (const m of ['Research', 'Unit', 'Fleet', 'PlayerUnits', 'Message']) {
      require('../dist/infrastructure/mongodb/models/' + m + 'Model')
    }
    const cycle = require('../dist/application/engine/game-engine').default
    const repo = require('../dist/infrastructure/mongodb/repositories/engineRepository').default
    const { createTask } = require('../dist/application/tasks/taskFactory')
    await repo.initialize()
    const race = await db.collection('races').findOne({ name: 'PIRATES_RACE_NAME' })
    const unit = await db.collection('units').findOne({ raceName: race.name, subtype: 'PROBE' })
    const tasks = db.collection('tasks')
    let commands = 0
    mongoose.connection.getClient().on('commandStarted', () => {
      commands++
    })
    mock.timers.enable({ apis: ['Date'], now: Date.now() })
    async function measure(label, type, data) {
      if (data) {
        await tasks.insertMany(
          data.map((d) =>
            createTask({ type, data: d, executeTaskAt: Math.floor(Date.now() / 1000) * 1000 })
          )
        )
      }
      const ids = (await tasks.find({ status: 'PENDING' }).toArray()).map((t) => t._id)
      assert.equal(ids.length, 60)
      commands = 0
      const start = performance.now()
      await cycle()
      const ms = Math.round(performance.now() - start)
      assert.equal(
        await tasks.countDocuments({ _id: { $in: ids }, status: 'PROCESSED' }),
        ids.length
      )
      console.log({ label, tasks: ids.length, ms, commands })
    }
    await measure(
      'join',
      'NEW_PLAYER_TASK',
      Array.from({ length: 60 }, (_, i) => ({
        username: 'user' + i,
        email: 'a' + i + '@example.com',
        raceId: String(race._id)
      }))
    )
    await db
      .collection('players')
      .updateMany({}, { $set: { 'researches.researched': unit.requirements.researches } })
    const players = await db.collection('players').find().toArray()
    const builds = players.map((p) => ({
      playerId: String(p._id),
      planetId: String(p.planets.principal),
      build: { unitId: String(unit._id), amount: 1 }
    }))
    mock.timers.tick(10000)
    await measure('build', 'START_BUILD_UNITS_TASK_TYPE', builds)
    mock.timers.tick(86400000)
    await measure('finish')
    mock.timers.tick(10000)
    await measure(
      'send',
      'START_FLEET_UNITS_TASK',
      builds.map(({ playerId, planetId }) => ({
        playerId,
        fromPlanetId: planetId,
        toPlanetId: planetId,
        fleetType: 'ATTACK_FLEET_TYPE',
        units: [{ unit: { name: unit.name }, amount: 1 }],
        resources: 0
      }))
    )
    mock.timers.tick(86400000)
    await measure('attack')
  } finally {
    mock.timers.reset()
    await mongoose.disconnect()
    await client.close()
    await mongo.stop()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
