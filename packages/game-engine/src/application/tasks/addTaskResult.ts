import { TaskResult } from '../../domain/types/ITask'

// Kept in memory until the status of the task is saved in the same transaction.
export default function addTaskResult(task: { result?: TaskResult }, changes: TaskResult) {
  task.result = { ...task.result, ...changes }
}
