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
