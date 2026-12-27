import { useEffect, useState } from 'react'

import {
  TaskType,
  TaskTypesTypes,
  ERROR_TASK_STATUS,
  PENDING_TASK_STATUS,
  PROCESSED_TASK_STATUS
} from 'game-api-microservice/src/types/Task'

import { getTask } from '../endpoints/game/taskEndpoints'

// Asks for a task until it is not pending. A temporary error does not stop it.
function useTaskTracking(taskId?: string, intervalTime = 1_000) {
  const [lastTask, setLastTask] = useState<TaskType<TaskTypesTypes>>()

  useEffect(() => {
    if (!taskId) {
      return
    }
    let timer: ReturnType<typeof setTimeout>
    let isTracking = true

    async function checkTask(taskId: string) {
      try {
        const { task } = (await getTask(taskId)).data
        if (!isTracking) {
          return
        }
        setLastTask(task)
        if (task.status !== PENDING_TASK_STATUS) {
          return
        }
      } catch {
        // temporary error, ask again
      }
      if (isTracking) {
        timer = setTimeout(() => checkTask(taskId), intervalTime)
      }
    }

    checkTask(taskId)

    return () => {
      isTracking = false
      clearTimeout(timer)
    }
  }, [taskId, intervalTime])

  // the result of a previous task is not the one of this task
  const task = lastTask?.taskId === taskId ? lastTask : undefined

  return {
    isTaskProcessed: task?.status === PROCESSED_TASK_STATUS,
    isTaskError: task?.status === ERROR_TASK_STATUS
  }
}

export default useTaskTracking
