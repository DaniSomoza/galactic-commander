import mongoose from 'mongoose'

// every query and save executed inside runInTransaction uses the transaction session
// automatically (Mongoose AsyncLocalStorage): the repositories do not need a session parameter
mongoose.set('transactionAsyncLocalStorage', true)

// Executes the function in a MongoDB transaction (requires a replica set): all the changes are
// committed together or none of them is. Transient errors (write conflicts, primary elections...)
// retry the whole function, so it must read again everything it needs from the database.
// Note: operations inside a transaction must be sequential (no Promise.all).
async function runInTransaction<Result>(fn: () => Promise<Result>): Promise<Result> {
  return mongoose.connection.transaction(() => fn())
}

export default runInTransaction
