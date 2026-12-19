// eslint-disable-next-line @typescript-eslint/no-require-imports
require('dotenv').config({ path: '../../.env' })

// the migrations run from the built code (see migrationsDir)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const getMongoUri = require('./dist/configuration/getMongoUri').default

const { MONGO_GAME_DB } = process.env

const config = {
  mongodb: {
    // MONGO_URI or the local docker-compose MongoDB (see src/configuration/getMongoUri.ts)
    url: getMongoUri(),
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
