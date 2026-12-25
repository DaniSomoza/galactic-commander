import { SpecialType } from './Special'
import { AbandonPlanetTaskType, TaskType } from './Task'
import { BuildUnitsQueueType, BuildUnitsType, UnitType } from './Unit'

export type PlanetCoordinatesType = {
  galaxy: number
  sector: number
  system: number
  planet: number
}

// An active conquest. It never says which units take part.
export type ConquestType = {
  conqueror: string
  allianceName?: string
  endsAt: number
}

export type PlanetOwnerType = {
  username: string
  allianceName?: string
}

export type PlanetType = {
  name: string
  // only the special planets
  description?: string

  ownerId: string | null
  colonizedAt: number

  imgUrl: string

  resources: number
  resourceQuality: number
  lastResourceProductionTime: number

  coordinates: PlanetCoordinatesType

  isSpecial: boolean
  isPrincipal: boolean
  isUnderConquer: boolean
  isExplored: boolean

  // only in the galaxy page, for explored planets
  conquests?: ConquestType[]

  // only in the planets section, for planets with an owner
  owner?: PlanetOwnerType

  specials: SpecialType[]

  unitBuild: {
    troops: {
      activeBuild?: BuildUnitsType
      queue: BuildUnitsQueueType[]
    }
    spaceships: {
      activeBuild?: BuildUnitsType
      queue: BuildUnitsQueueType[]
    }
    defenses: {
      activeBuild?: BuildUnitsType
      queue: BuildUnitsQueueType[]
    }
  }

  exploredBy: []

  // units of a special planet, only for its owner
  units: UnitType[]
}

export type AbandonPlanetData = { planetCoordinates: PlanetCoordinatesType }

export type abandonPlanetResponseType = { task: TaskType<AbandonPlanetTaskType> }

export type getGalaxyResponseType = { planets: PlanetType[] }

export const planetTabs = ['OWN', 'ALLY', 'ENEMY', 'NEUTRAL', 'SPECIAL'] as const
export type PlanetTab = (typeof planetTabs)[number]

export type ExploredPlanetsQuery = { tab: PlanetTab; page: number }

// total counts the planets of the tab that the player has explored
export type getExploredPlanetsResponseType = {
  planets: PlanetType[]
  total: number
  pages: number
}
