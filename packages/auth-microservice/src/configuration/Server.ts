import Fastify, { FastifyInstance, RouteOptions } from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'

class Server {
  server: FastifyInstance

  constructor(serverOptions: ServerOptions) {
    this.server = Fastify(serverOptions)
  }

  start(host: string, port: number) {
    this.server.listen({ host, port })
  }

  configureCors(origins: string[]) {
    this.server.register(cors, {
      origin: origins,
      methods: ['GET', 'PUT', 'POST', 'DELETE']
    })
  }

  // enables the rate limits defined in the routes (config.rateLimit).
  // It must be awaited before adding the routes
  async configureRateLimit() {
    await this.server.register(rateLimit, {
      global: false,
      errorResponseBuilder: (_request, context) => ({
        statusCode: context.statusCode,
        error: 'too many requests',
        details: { retryAfter: context.after }
      })
    })
  }

  addRoutes(routes: RouteOptions[]) {
    routes.map((route) => {
      this.server.route(route)
    })
  }
}

type ServerOptions = {
  logger: boolean
  // only behind a reverse proxy: the client IP (rate limits) is read from X-Forwarded-For
  trustProxy?: boolean
}

export type Route = RouteOptions

export default Server
