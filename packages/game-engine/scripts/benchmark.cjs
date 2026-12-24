// Run from packages/game-engine after building. Only the temporary replica set is used.
const { MongoMemoryReplSet } = require('mongodb-memory-server')
const mongoose = require('mongoose')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { mock } = require('node:test')

const net = require('node:net')

// Direct connections keep replica-set discovery from bypassing the proxy.
async function delayedMongo(uri) {
  const target = new URL(uri)
  const port = Number(target.port)
  const server = net.createServer((client) => {
    const mongo = net.connect(port, target.hostname)
    client.setNoDelay()
    mongo.setNoDelay()
    function forward(from, to) {
      from.on('data', (chunk) => setTimeout(() => to.write(chunk), 1))
      from.on('error', () => to.destroy())
      from.on('close', () => to.destroy())
    }
    forward(client, mongo)
    forward(mongo, client)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  target.port = String(server.address().port)
  target.searchParams.set('directConnection', 'true')
  return { server, uri: target.href }
}

async function run() {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  process.env.MONGO_URI = mongo.getUri()
  process.env.MONGO_GAME_DB = 'benchmark'
  process.env.ENGINE_LOG_LEVEL = 'silent'
  const client = await mongoose.mongo.MongoClient.connect(process.env.MONGO_URI)
  const db = client.db('benchmark')
  const proxy = process.env.BENCH_LATENCY ? await delayedMongo(process.env.MONGO_URI) : null
  try {
    for (const file of fs
      .readdirSync('dist/migrations')
      .filter((x) => x.endsWith('.js'))
      .sort()) {
      await require('../dist/migrations/' + file).up(db)
    }
    await mongoose.connect(proxy?.uri ?? process.env.MONGO_URI, {
      dbName: 'benchmark',
      monitorCommands: true
    })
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
      console.log({
        label,
        tasks: ids.length,
        ms,
        commands,
        tasksPerSecond: Number(((1000 * ids.length) / ms).toFixed(2)),
        commandsPerTask: Number((commands / ids.length).toFixed(2))
      })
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
    mock.timers.tick(10000)
    await measure(
      'scout send',
      'START_FLEET_UNITS_TASK',
      builds.map(({ playerId, planetId }, i) => ({
        playerId,
        fromPlanetId: planetId,
        toPlanetId: builds[(i + 1) % builds.length].planetId,
        fleetType: 'EXPLORE_FLEET_TYPE',
        units: [{ unit: { name: unit.name }, amount: 1 }],
        resources: 0
      }))
    )
    mock.timers.tick(60000)
    // Synchronize travel times so each cycle measures exactly one arrival batch.
    const arriveAt = Math.floor(Date.now() / 1000) * 1000
    await db
      .collection('fleets')
      .updateMany({ isFinished: false }, { $set: { duration: 60000, arriveAt } })
    await tasks.updateMany({ status: 'PENDING' }, { $set: { executeTaskAt: arriveAt } })
    await measure('explore')
    mock.timers.tick(60000)
    await measure('return')
    const research = await db
      .collection('researches')
      .findOne({ name: 'PIRATE_FLEET_ATTACK_RESEARCH_NAME' })
    mock.timers.tick(10000)
    await measure(
      'research',
      'START_RESEARCH_TASK',
      builds.map(({ playerId }) => ({ playerId, researchId: String(research._id) }))
    )
    mock.timers.tick(86400000)
    await measure('finish research')

    // Each player attacks the next player's garrison at the same instant.
    const ship = await db.collection('units').findOne({ subtype: 'CRUISER' })
    assert.equal(await db.collection('playerunits').countDocuments(), players.length)
    await db
      .collection('playerunits')
      .updateMany({}, { $set: { units: [{ unit: ship._id, amount: 10 }] } })
    mock.timers.tick(60000)
    const battleAt = Math.floor(Date.now() / 1000) * 1000
    const flights = players.map((player, i) => ({
      _id: new mongoose.Types.ObjectId(),
      playerId: String(player._id),
      fromPlanet: player.planets.principal,
      toPlanet: players[(i + 1) % players.length].planets.principal,
      units: [{ unit: ship._id, amount: 10 }],
      resources: 0,
      fleetType: 'ATTACK_FLEET_TYPE',
      isReturning: false,
      isStationed: false,
      isFinished: false,
      startedAt: battleAt - 60000,
      arriveAt: battleAt,
      duration: 60000,
      taskId: String(new mongoose.Types.ObjectId())
    }))
    await db.collection('fleets').insertMany(flights)
    await tasks.insertMany(
      flights.map((fleet) => ({
        _id: new mongoose.Types.ObjectId(fleet.taskId),
        ...createTask({
          type: 'FINISH_FLEET_UNITS_TASK',
          executeTaskAt: battleAt,
          data: { fleetId: String(fleet._id) }
        })
      }))
    )
    await measure('battle')

    // Each player conquers a neutral planet. Every countdown ends at the same instant.
    const troop = await db.collection('units').findOne({ type: 'TROOP' })
    const neutral = await db.collection('planets').find({ ownerId: null }).limit(60).toArray()
    await db.collection('races').updateMany({}, { $set: { maxPlanetsAllowed: 9 } })
    mock.timers.tick(60000)
    const landingAt = Math.floor(Date.now() / 1000) * 1000
    const conquests = players.map((player, i) => ({
      ...flights[i],
      _id: new mongoose.Types.ObjectId(),
      toPlanet: neutral[i]._id,
      units: [
        { unit: ship._id, amount: 1 },
        { unit: troop._id, amount: 1 }
      ],
      fleetType: 'CONQUEST_FLEET_TYPE',
      startedAt: landingAt - 60000,
      arriveAt: landingAt,
      taskId: String(new mongoose.Types.ObjectId())
    }))
    await tasks.updateMany({ status: 'PENDING' }, { $set: { status: 'CANCELLED' } })
    await db.collection('fleets').insertMany(conquests)
    await tasks.insertMany(
      conquests.map((fleet) => ({
        _id: new mongoose.Types.ObjectId(fleet.taskId),
        ...createTask({
          type: 'FINISH_FLEET_UNITS_TASK',
          executeTaskAt: landingAt,
          data: { fleetId: String(fleet._id) }
        })
      }))
    )
    await measure('conquest start')
    mock.timers.tick(86400000)
    await measure('conquest end')
    assert.equal(
      await db
        .collection('planets')
        .countDocuments({ _id: { $in: neutral.map((p) => p._id) }, ownerId: { $ne: null } }),
      60
    )
  } finally {
    mock.timers.reset()
    await mongoose.disconnect()
    await client.close()
    proxy?.server.close()
    await mongo.stop()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
