// Prepares MongoDB: starts the replica set and creates the users of the applications.
// release.sh runs it in every deploy. What already exists is not changed.
//
// Run with mongosh inside the mongo container, which has the password of the administrator.
// The passwords of the applications come from the environment of the command.

const MAX_WAIT = 90_000
const { MONGO_INITDB_ROOT_USERNAME, MONGO_INITDB_ROOT_PASSWORD } = process.env

const APPLICATION_USERS = [
  { database: 'auth', user: 'auth_app', pwd: process.env.AUTH_MONGO_PASSWORD },
  { database: 'game', user: 'game_app', pwd: process.env.GAME_MONGO_PASSWORD }
]

// Repeats a check until it returns a value, for a limited time
function waitFor(description, check) {
  const limit = Date.now() + MAX_WAIT

  while (Date.now() < limit) {
    const result = check()

    if (result) {
      return result
    }

    sleep(1_000)
  }

  throw new Error(`Timeout: ${description}`)
}

// The first time, the image of MongoDB creates the administrator in a temporary server that only
// listens in localhost. The name "mongo" is only answered by the final server.
function connect() {
  try {
    // mongosh only catches the error here if the value is not returned directly
    const connection = new Mongo('mongodb://mongo:27017/?directConnection=true')
    return connection
  } catch {
    return null
  }
}

function startReplicaSet(admin) {
  try {
    admin.runCommand({ replSetGetStatus: 1 })
  } catch (error) {
    // any other error is a real problem: do not touch the replica set
    if (error.codeName !== 'NotYetInitialized') {
      throw error
    }

    admin.runCommand({
      replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: 'mongo:27017' }] }
    })
    print('Replica set started')
  }
}

function createUser(connection, { database, user, pwd }) {
  const db = connection.getDB(database)

  if (!pwd) {
    throw new Error(`The password of ${user} is empty`)
  }

  if (!db.getUser(user)) {
    db.createUser({ user, pwd, roles: [{ role: 'readWrite', db: database }] })
    print(`User ${user} created`)
  }
}

function checkLogin({ database, user, pwd }) {
  try {
    const db = connect().getDB(database)
    db.auth(user, pwd)
  } catch {
    throw new Error(`The password of ${user} in production.env is not the one of the database`)
  }
}

const connection = waitFor('MongoDB does not answer', connect)
const admin = connection.getDB('admin')

try {
  admin.auth(MONGO_INITDB_ROOT_USERNAME, MONGO_INITDB_ROOT_PASSWORD)
} catch {
  throw new Error('MongoDB rejects MONGO_INITDB_ROOT_PASSWORD. See "Problems" in the guide')
}

startReplicaSet(admin)
waitFor('MongoDB is not the primary member', () => admin.hello().isWritablePrimary)

for (const user of APPLICATION_USERS) {
  createUser(connection, user)
  checkLogin(user)
}

print('MongoDB is ready')
