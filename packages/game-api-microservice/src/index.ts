import Server from './configuration/Server'
import gameApiRoutes from './routes/gameApiRoutes'
import connectToDatabase from './configuration/Database'
import getFrontendOrigins from './utils/getFrontendOrigins'
import { getJWTSecret } from 'auth-microservice/dist/lib/jwt'
import stopGracefully from 'auth-microservice/dist/lib/stopGracefully'

async function main() {
  // fail on startup if the JWT secret (used to validate the sessions) is not defined
  getJWTSecret()

  await connectToDatabase()

  const serverOptions = { logger: true }
  const origins = getFrontendOrigins()
  const gameApiServer = new Server(serverOptions)

  gameApiServer.configureCors(origins)
  gameApiServer.addRoutes(gameApiRoutes)

  const port = 3_000
  const host = '0.0.0.0'

  stopGracefully(gameApiServer.server)
  gameApiServer.start(host, port)
}

main()
