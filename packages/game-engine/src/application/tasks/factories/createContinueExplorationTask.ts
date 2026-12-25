import { createTask, ParentTask } from '../taskFactory'
import { CONTINUE_EXPLORATION_TASK_TYPE } from '../../../domain/types/ITask'
import { IFleetDocument } from '../../../infrastructure/mongodb/models/FleetModel'

// The return must not have landed yet, because landing empties the fleet.
function createContinueExplorationTask(
  finishTask: ParentTask,
  returnFlight: IFleetDocument,
  second: number
) {
  return createTask({
    type: CONTINUE_EXPLORATION_TASK_TYPE,
    data: {
      playerId: returnFlight.playerId,
      fromPlanetId: String(returnFlight.toPlanet._id),
      exploredPlanetId: String(returnFlight.fromPlanet._id),
      units: returnFlight.units.map(({ unit, amount }) => ({ unit: unit.toObject(), amount }))
    },
    executeTaskAt: second,
    parent: finishTask
  })
}

export default createContinueExplorationTask
