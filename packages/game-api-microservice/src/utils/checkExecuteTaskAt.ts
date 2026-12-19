import BadRequestError from 'auth-microservice/dist/errors/BadRequestError'

// scheduled tasks can only be executed in the future. The game state (resources, units, fleets...)
// is not validated here: it is validated by the game engine when the task is executed
function checkExecuteTaskAt(executeTaskAt?: number) {
  if (executeTaskAt !== undefined && executeTaskAt < new Date().getTime()) {
    throw new BadRequestError('invalid schedule', { executeTaskAt })
  }
}

export default checkExecuteTaskAt
