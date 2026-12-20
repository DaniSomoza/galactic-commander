import { IBonus } from 'game-engine/dist/domain/types/IBonus'

import { PlanetType } from './Planet'
import { RaceType } from './Race'
import { ResearchType } from './Research'
import { NewPlayerTaskType, TaskType } from './Task'
import { FleetType } from './Fleets'
import { PlayerUnitsType } from './PlayerUnits'

export type PlayerPerkType = {
  bonus: IBonus
  sourceId: string
  sourceName: string
  type: 'Planet' | 'Special' | 'Unit' | 'Research' | 'Race'
}

export type PlayerResearchType = {
  research: ResearchType
  level: number
}

export type PlayerType = {
  user: {
    username: string
    email: string
  }
  race: RaceType

  universeId: string

  planets: {
    principal: PlanetType
    colonies: PlanetType[]
  }

  perks: PlayerPerkType[]

  researches: {
    researched: PlayerResearchType[]

    queue: string[]

    activeResearch?: {
      research: ResearchType
      level: number
      executeTaskAt: number
      taskId: string
    }
  }

  fleets: FleetType[]

  units: PlayerUnitsType[]
}

export type PlayerData = {
  username: string
  email: string
  isActivated: boolean
  raceName: string
  universeName: string
}

export type createPlayerResponseType = { task: TaskType<NewPlayerTaskType> }
export type getPlayerResponseType = { pendingQueueWork: boolean; player: PlayerType }
