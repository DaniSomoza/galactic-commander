const { existsSync } = require('node:fs')
const { resolve } = require('node:path')

// local development: load the .env file of the monorepo root (native Node.js API, it does not
// override the variables already defined). In Docker the variables come from the environment
const envFile = resolve(__dirname, '../../.env')

if (existsSync(envFile)) {
  process.loadEnvFile(envFile)
}

const { MONGO_URI, MONGO_USERNAME, MONGO_PASSWORD, MONGO_PORT, MONGO_GAME_DB } = process.env

const config = {
  mongodb: {
    // MONGO_URI (e.g. MongoDB Atlas) or the local docker-compose MongoDB
    url: MONGO_URI || `mongodb://${MONGO_USERNAME}:${MONGO_PASSWORD}@mongo:${MONGO_PORT}`,
    databaseName: MONGO_GAME_DB
  },

  // The migrations dir, can be an relative or absolute path. Only edit this when really necessary.
  migrationsDir: 'dist/migrations',

  // The mongodb collection where the applied changes are stored. Only edit this when really necessary.
  changelogCollectionName: 'changelog',

  // The file extension to create migrations and search for in migration dir
  migrationFileExtension: '.js',

  // Enable the algorithm to create a checksum of the file contents and use that in the comparison to determine
  // if the file should be run.  Requires that scripts are coded to be run multiple times.
  useFileHash: false,

  // Don't change this, unless you know what you're doing
  moduleSystem: 'commonjs'
}

module.exports = config
