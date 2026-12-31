// Cost of the queues whose items cannot start. Run from packages/game-engine after building:
//   node scripts/benchmarkQueues.cjs [path of the build, default dist]
// Only the temporary replica set is used. Compare two builds with the same machine and options.
const { MongoMemoryReplSet } = require('mongodb-memory-server')
const mongoose = require('mongoose')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const dist = path.resolve(process.argv[2] ?? 'dist')
const RUNS = Number(process.env.BENCH_RUNS ?? 10)
// the scenarios with many players or long queues are slow, so they have fewer runs
const CROWD_RUNS = Number(process.env.BENCH_CROWD_RUNS ?? 3)
const load = (file) => require(path.join(dist, file))

// Each player finishes a work of every kind in the same second, and then its queue continues.
const KINDS = ['research', 'troops', 'spaceships', 'defenses']
const scenarios = [
  ...KINDS.flatMap((kind) => [
    { kinds: [kind], rejections: 0, valid: 1 },
    { kinds: [kind], rejections: 20, valid: 0 },
    { kinds: [kind], rejections: 50, valid: 0 },
    { kinds: [kind], rejections: 100, valid: 0 },
    { kinds: [kind], rejections: 99, valid: 1 }
  ]),
  // the longest ones are over the limit of rejections of a transaction
  ...['research', 'troops'].flatMap((kind) => [
    { kinds: [kind], rejections: 150, valid: 1 },
    { kinds: [kind], rejections: 1000, valid: 1 },
    { kinds: [kind], rejections: 6000, valid: 1 }
  ]),
  // two queues of the same player compete for the same resources
  { kinds: ['research', 'troops'], rejections: 20, valid: 0 },
  { kinds: ['research'], rejections: 20, valid: 0, players: 20 },
  { kinds: ['troops'], rejections: 20, valid: 0, players: 20 },
  { kinds: ['research'], rejections: 50, valid: 0, players: 50 },
  { kinds: ['troops'], rejections: 50, valid: 0, players: 50 }
].map((scenario) => ({ players: 1, ...scenario }))

const isSlow = ({ players, rejections }) => players > 1 || rejections > 100

const UNITS = {
  troops: { type: 'TROOP', cheap: 'TROOP_PIRATE_CADET_NAME' },
  spaceships: { type: 'SPACESHIP', cheap: 'SPACESHIP_PIRATE_SCRAP_FIGHTER_NAME' },
  defenses: { type: 'DEFENSE', cheap: 'DEFENSE_PIRATE_LASER_CANNON_NAME' }
}

const counters = {}
function resetCounters() {
  Object.assign(counters, {
    commands: 0,
    started: 0,
    committed: 0,
    aborted: 0,
    batches: 0,
    longestTransactionMs: 0,
    secondMs: 0,
    processed: 0,
    rejected: 0
  })
}

// Count the work with the functions that the engine itself uses.
function observe() {
  const client = mongoose.connection.getClient()
  let transactionStart
  client.on('commandStarted', ({ commandName, command }) => {
    transactionStart = command.startTransaction ? performance.now() : transactionStart
    counters.commands++
    counters.started += command.startTransaction ? 1 : 0
    counters.committed += commandName === 'commitTransaction' ? 1 : 0
    counters.aborted += commandName === 'abortTransaction' ? 1 : 0
  })
  client.on('commandSucceeded', ({ commandName }) => {
    if (commandName === 'commitTransaction') {
      const duration = Math.round(performance.now() - transactionStart)
      counters.longestTransactionMs = Math.max(counters.longestTransactionMs, duration)
    }
  })
  const taskRepository = load('infrastructure/mongodb/repositories/taskRepository').default
  const { getPendingTasks } = taskRepository
  taskRepository.getPendingTasks = (second) => {
    counters.batches++
    return getPendingTasks(second)
  }
  const stats = load('infrastructure/metrics/engineStats')
  const { measureSecond, countTask } = stats
  stats.countTask = (type, outcome) => {
    counters[outcome]++
    countTask(type, outcome)
  }
  stats.measureSecond = async (second, work) => {
    const start = performance.now()
    await measureSecond(second, work)
    counters.secondMs += performance.now() - start
  }
}

function percentile(values, part) {
  const sorted = [...values].sort((a, b) => a - b)
  return Math.round(sorted[Math.ceil(sorted.length * part) - 1])
}

async function run() {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  process.env.MONGO_URI = mongo.getUri()
  process.env.MONGO_GAME_DB = 'benchmark'
  process.env.ENGINE_LOG_LEVEL = 'silent'
  const client = await mongoose.mongo.MongoClient.connect(process.env.MONGO_URI)
  const db = client.db('benchmark')
  try {
    const migrations = fs.readdirSync(path.join(dist, 'migrations')).sort()
    for (const file of migrations.filter((name) => name.endsWith('.js'))) {
      await load('migrations/' + file).up(db)
    }
    await mongoose.connect(process.env.MONGO_URI, { dbName: 'benchmark', monitorCommands: true })
    for (const name of ['Research', 'Unit', 'Fleet', 'PlayerUnits', 'Message']) {
      load(`infrastructure/mongodb/models/${name}Model`)
    }
    observe()
    const cycle = load('application/engine/game-engine').default
    const { createTask } = load('application/tasks/taskFactory')
    await load('infrastructure/mongodb/repositories/engineRepository').default.initialize()

    const race = await db.collection('races').findOne({ name: 'PIRATES_RACE_NAME' })
    const researches = await db.collection('researches').find({ raceName: race.name }).toArray()
    const units = await db.collection('units').find({ raceName: race.name }).toArray()
    const [expensive, cheap] = researches

    await db.collection('tasks').insertMany(
      Array.from({ length: 50 }, (_, i) =>
        createTask({
          type: 'NEW_PLAYER_TASK',
          data: { username: 'user' + i, email: `a${i}@example.com`, raceId: String(race._id) }
        })
      )
    )
    await cycle()
    const players = await db.collection('players').find().toArray()
    assert.equal(players.length, 50)

    let second

    // The expensive items cost more than the resources, which only pay the cheap one.
    async function prepare(player, { kinds, rejections, valid }) {
      const playerId = String(player._id)
      const planetId = String(player.planets.principal)
      const planet = { 'unitBuild.troops': { queue: [] } }
      planet['unitBuild.spaceships'] = { queue: [] }
      planet['unitBuild.defenses'] = { queue: [] }
      const state = { 'researches.queue': [], 'researches.activeResearch': null, perks: [] }
      state['researches.researched'] = researches
        .filter(({ _id }) => _id !== cheap._id)
        .map(({ _id }) => ({ research: _id, level: 10 }))
      planet.resources = 0
      planet.lastResourceProductionTime = second

      for (const kind of kinds) {
        const taskId = new mongoose.Types.ObjectId()
        if (kind === 'research') {
          state['researches.activeResearch'] = {
            research: expensive._id,
            level: 11,
            executeTaskAt: second,
            taskId: String(taskId)
          }
          state['researches.queue'] = [
            ...Array(rejections).fill(expensive.name),
            ...Array(valid).fill(cheap.name)
          ]
          planet.resources = valid ? cheap.resourceCost : 0
          await insertFinish(taskId, 'FINISH_RESEARCH_TASK', {
            playerId,
            researchId: String(expensive._id),
            researchDuration: 1000,
            researchResourceCost: 1
          })
          continue
        }
        const { type, cheap: name } = UNITS[kind]
        const unit = units.find((item) => item.name === name)
        const build = {
          unitId: String(unit._id),
          unitType: type,
          amount: 1,
          energy: 0,
          resourceCost: unit.resourceCost
        }
        const item = (amount) => ({ unitName: name, amount })
        planet['unitBuild.' + kind] = {
          activeBuild: {
            ...build,
            unitName: name,
            executeTaskAt: second,
            taskId: String(taskId)
          },
          queue: [...Array(rejections).fill(item(2)), ...Array(valid).fill(item(1))]
        }
        planet.resources = valid ? unit.resourceCost : 0
        await insertFinish(taskId, 'FINISH_BUILD_UNITS_TASK', {
          playerId,
          planetId,
          build: { ...build, duration: 1000 }
        })
      }
      await db.collection('players').updateOne({ _id: player._id }, { $set: state })
      await db.collection('planets').updateOne({ _id: player.planets.principal }, { $set: planet })
    }

    async function insertFinish(_id, type, data) {
      await db
        .collection('tasks')
        .insertOne({ _id, ...createTask({ type, data, executeTaskAt: second }) })
    }

    async function measure(scenario) {
      const { kinds, rejections, valid } = scenario
      second = Math.floor(Date.now() / 1000) * 1000
      await db.collection('tasks').deleteMany({})
      await db.collection('points').deleteMany({})
      await db.collection('playerunits').updateMany({}, { $set: { units: [] } })
      for (const player of players.slice(0, scenario.players)) {
        await prepare(player, scenario)
      }
      const { collection } = load('infrastructure/mongodb/models/EngineState').default
      await db
        .collection(collection.name)
        .updateOne({}, { $set: { lastProcessedTime: second - 1000 } })
      resetCounters()
      const pending = { status: 'PENDING', executeTaskAt: second }
      let cycleMs = 0
      // the longest queues can need several cycles
      do {
        const start = performance.now()
        await cycle()
        cycleMs += performance.now() - start
      } while (await db.collection('tasks').countDocuments(pending))

      // Both builds must reach the same state, with a record of every rejection.
      const queues = scenario.players * kinds.length
      const inTheSecond = { processedAt: second }
      const tasks = db.collection('tasks')
      assert.equal(
        await tasks.countDocuments({ ...inTheSecond, status: 'ERROR' }),
        queues * rejections
      )
      assert.equal(counters.rejected, queues * rejections)
      // a slow build can also finish the valid item, in a later second
      assert.equal(
        await tasks.countDocuments({ ...inTheSecond, status: 'PROCESSED' }),
        queues * (1 + valid)
      )
      return { ...counters, cycleMs }
    }

    await measure(scenarios[0]) // warm up
    await measure(scenarios[3])
    const results = []
    for (const scenario of scenarios) {
      const samples = []
      for (let i = 0; i < (isSlow(scenario) ? CROWD_RUNS : RUNS); i++) {
        samples.push(await measure(scenario))
      }
      const times = (key) => samples.map((sample) => sample[key])
      const { commands, started, committed, aborted, batches, processed, rejected } = samples.at(-1)
      results.push({
        queues: scenario.kinds.join(' + '),
        players: scenario.players,
        items: `${scenario.rejections} + ${scenario.valid}`,
        secondP50: percentile(times('secondMs'), 0.5),
        secondP95: percentile(times('secondMs'), 0.95),
        cycleP50: percentile(times('cycleMs'), 0.5),
        cycleP95: percentile(times('cycleMs'), 0.95),
        commands,
        started,
        committed,
        aborted,
        batches,
        longestTransactionP50: percentile(times('longestTransactionMs'), 0.5),
        processed,
        rejected
      })
    }
    console.table(results)
    if (process.env.BENCH_JSON) {
      fs.writeFileSync(process.env.BENCH_JSON, JSON.stringify(results))
    }
  } finally {
    await mongoose.disconnect()
    await client.close()
    await mongo.stop()
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
