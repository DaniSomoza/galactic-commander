import Server from './configuration/Server'
import authRoutes from './routes/authRoutes'
import connectToDatabase from './configuration/Database'
import getFrontendOrigins from './utils/getFrontendOrigins'
import { getJWTSecret } from './lib/jwt'
import stopGracefully from './lib/stopGracefully'

async function main() {
  // fail on startup if the JWT secret is not defined
  getJWTSecret()

  await connectToDatabase()

  const serverOptions = { logger: true, trustProxy: process.env.TRUST_PROXY === 'true' }
  const origins = getFrontendOrigins()
  const authServer = new Server(serverOptions)

  authServer.configureCors(origins)
  await authServer.configureRateLimit()
  authServer.addRoutes(authRoutes)

  const port = 3_000
  const host = '0.0.0.0'

  stopGracefully(authServer.server)
  authServer.start(host, port)
}

main()
