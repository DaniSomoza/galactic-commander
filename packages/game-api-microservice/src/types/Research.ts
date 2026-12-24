import { IBonus } from 'game-engine/dist/domain/types/IBonus'

import { CancelResearchTaskType, StartResearchTaskType, TaskType } from './Task'

export type ResearchType = {
  name: string
  description: string
  raceName: string
  bonus: IBonus
  initialTime: number
  resourceCost: number
  isTroopsPopulationResearch: boolean
  isFleetEnergyResearch: boolean
}

export type StartResearchData = {
  researchName: string

  executeTaskAt?: number
}

export type updateResearchQueueData = {
  researchQueue: string[]
}

export type CancelResearchData = { taskId: string }

export type startResearchResponseType = { task: TaskType<StartResearchTaskType> }
export type updateResearchQueueResponseType = { task: TaskType<'UPDATE_RESEARCH_QUEUE'> }
export type cancelResearchResponseType = { task: TaskType<CancelResearchTaskType> }
