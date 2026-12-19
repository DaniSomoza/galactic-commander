// copy of game-engine/src/configuration/getMongoUri.ts (the auth microservice does not depend on
// the game-engine package)
// MongoDB connection string of the services.
// - MONGO_URI has priority (e.g. a MongoDB Atlas "mongodb+srv://..." URI in production).
// - Without it, the URI of the local docker-compose MongoDB is built from MONGO_USERNAME,
//   MONGO_PASSWORD, MONGO_HOST (default "mongo") and MONGO_PORT.
// The database name is not part of the URI: each service sets it with the dbName option.
function getMongoUri(env: NodeJS.ProcessEnv = process.env): string {
  if (env.MONGO_URI) {
    return env.MONGO_URI
  }

  const { MONGO_USERNAME, MONGO_PASSWORD, MONGO_HOST = 'mongo', MONGO_PORT = '27017' } = env

  if (!MONGO_USERNAME || !MONGO_PASSWORD) {
    throw new Error('MONGO_URI or MONGO_USERNAME and MONGO_PASSWORD must be defined')
  }

  const credentials = `${encodeURIComponent(MONGO_USERNAME)}:${encodeURIComponent(MONGO_PASSWORD)}`

  return `mongodb://${credentials}@${MONGO_HOST}:${MONGO_PORT}/?authSource=admin`
}

export default getMongoUri
