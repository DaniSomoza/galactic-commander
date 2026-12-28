import { FastifyInstance } from 'fastify'
import mongoose from 'mongoose'

// When Docker stops the service (e.g. a new deploy), the requests in progress finish before the
// database is closed. It does not call process.exit: Node.js ends by itself when nothing is pending,
// so an activation email that is being sent is not lost.
function stopGracefully(server: FastifyInstance) {
  const stop = async () => {
    await server.close()
    await mongoose.disconnect()
  }

  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
}

export default stopGracefully
