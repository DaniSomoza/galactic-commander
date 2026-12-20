import { createTask, ParentTask } from '../taskFactory'
import { ITask, START_RESEARCH_TASK_TYPE, StartResearchTaskType } from '../../../domain/types/ITask'
import getSecond from '../../../domain/shared/getSecond'

function createStartResearchTask(
  universeId: string,
  playerId: string,
  researchId: string,
  executeTaskAt?: number,
  parent?: ParentTask
): ITask<StartResearchTaskType> {
  const task = createTask({
    type: START_RESEARCH_TASK_TYPE,

    universeId,

    data: {
      playerId,
      researchId
    },

    executeTaskAt: executeTaskAt == null ? null : getSecond(executeTaskAt),
    parent
  })
  if (parent) {
    task.fromQueue = true
  }
  return task
}

export default createStartResearchTask
