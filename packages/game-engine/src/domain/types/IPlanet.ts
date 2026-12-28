import { ISpecial } from './ISpecial'
import { BuildUnitsQueueType, BuildUnitsType, IUnit } from './IUnit'

export const GALAXIES = 3
export const SECTORS_PER_GALAXIES = 8
export const SYSTEM_PER_SECTORS = 10
export const PLANETS_PER_SYSTEM = 12

// TODO: implement deep space ?

export type IPlanetCoordinates = {
  galaxy: number
  sector: number
  system: number
  planet: number
}

// TODO: implement moons ??

// The countdown of a conquest. Each side can have one per planet.
export interface IConquest {
  // receives the planet if the conquest succeeds
  playerId: string
  startedAt: number
  endsAt: number
  taskId: string
}

// Content of a special planet. Its name and description are translation keys.
export interface ISpecialPlanet {
  name: string
  description: string
  imgUrl: string
  // only if it is not the usual one (SPECIAL_PLANET_QUALITY)
  resourceQuality?: number
  // built only there and only by its owner
  units: IUnit[]
}

export interface IPlanet {
  name: string
  // only the special planets
  description?: string

  imgUrl: string

  ownerId: string | null
  colonizedAt: number

  resources: number
  resourceQuality: number
  lastResourceProductionTime: number

  coordinates: IPlanetCoordinates

  isSpecial: boolean
  isPrincipal: boolean
  isExplored: boolean

  specials: ISpecial[]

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

  units: IUnit[]

  exploredBy: string[]
}
