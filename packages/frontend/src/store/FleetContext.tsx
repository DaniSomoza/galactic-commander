import type { JSX } from 'react'
import { createContext, useCallback, useContext, useMemo } from 'react'

import { DeployFleetData, FleetType, FleetUnitsType } from 'game-api-microservice/src/types/Fleets'
import { PlanetCoordinatesType } from 'game-api-microservice/src/types/Planet'
import { TaskType } from 'game-api-microservice/src/types/Task'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'
import getMaxPlayerFleets from 'game-engine/src/domain/fleets/getMaxPlayerFleets'

import * as fleetsEndpoints from '../endpoints/game/fleetsEndpoints'
import { usePlayer } from './PlayerContext'
import { useGameInfo } from './GameInfoContext'
import waitTaskToStart from '../utils/waitTaskToStart'

const initialContext = {
  fleets: [],
  maxPlayerFleets: 0,
  currentPlayerFleets: 0,
  unitsInThePlanet: [],
  transportFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  attackFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  colonizeFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  deployFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  explorePlanetFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>)
}

type fleetContextValue = {
  fleets: FleetType[]
  maxPlayerFleets: number
  currentPlayerFleets: number
  unitsInThePlanet: FleetUnitsType[]
  transportFleet: (
    order: Omit<DeployFleetData, 'universeName'>
  ) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  attackFleet: (
    order: Omit<DeployFleetData, 'universeName'>
  ) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  colonizeFleet: (
    order: Omit<DeployFleetData, 'universeName'>
  ) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  deployFleet: (
    order: Omit<DeployFleetData, 'universeName'>
  ) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  explorePlanetFleet: (
    fleetUnits: {
      unitName: string
      amount: number
    }[],
    fromPlanetCoordinates: PlanetCoordinatesType,
    toPlanetCoordinates: PlanetCoordinatesType,
    executeTaskAt?: number
  ) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
}

const fleetContext = createContext<fleetContextValue>(initialContext)

function useFleet() {
  const context = useContext(fleetContext)

  if (!context) {
    throw new Error('useFleet should be within GameInfoContext Provider')
  }

  return context
}

type FleetProviderProps = {
  children: JSX.Element | JSX.Element[]
}

function FleetProvider({ children }: FleetProviderProps) {
  const { selectedUniverse } = useGameInfo()
  const { player, selectedPlanet, loadPlayer } = usePlayer()

  const fleets = useMemo(() => player?.fleets || [], [player])

  const unitsInThePlanet = useMemo(() => {
    if (!selectedPlanet || !player) {
      return []
    }

    const planetUnits = player.units.find(({ planet }) =>
      isPlanetCoordinates(planet, selectedPlanet.coordinates)
    )

    return planetUnits?.units || []
  }, [player, selectedPlanet])

  const universeName = selectedUniverse?.name || ''

  async function sendFleet(
    endpoint: typeof fleetsEndpoints.deployFleet,
    order: Omit<DeployFleetData, 'universeName'>
  ) {
    const {
      data: { task }
    } = await endpoint({ ...order, universeName })
    if (order.executeTaskAt) {
      return task
    }
    const result = (await waitTaskToStart(task.taskId)) as TaskType<'START_FLEET_UNITS_TASK'>
    await loadPlayer()
    return result
  }

  const explorePlanetFleet = useCallback(
    async (
      fleetUnits: {
        unitName: string
        amount: number
      }[],
      fromPlanetCoordinates: PlanetCoordinatesType,
      toPlanetCoordinates: PlanetCoordinatesType,
      executeTaskAt?: number
    ) => {
      const response = await fleetsEndpoints.explorePlanetFleet(
        fleetUnits,
        fromPlanetCoordinates,
        toPlanetCoordinates,
        universeName,
        executeTaskAt
      )

      const { task } = response.data

      // scheduled tasks are validated and executed by the game engine later
      if (executeTaskAt) {
        return task
      }

      const startedTask = (await waitTaskToStart(task.taskId)) as TaskType<'START_FLEET_UNITS_TASK'>
      await loadPlayer()
      return startedTask
    },
    [universeName, loadPlayer]
  )

  const maxPlayerFleets = player ? getMaxPlayerFleets(player) : 1
  const currentPlayerFleets = fleets.length

  const value = {
    fleets: fleets.filter((fleet) => !fleet.isStationed),
    maxPlayerFleets,
    currentPlayerFleets,

    unitsInThePlanet,

    deployFleet: sendFleet.bind(null, fleetsEndpoints.deployFleet),
    transportFleet: sendFleet.bind(null, fleetsEndpoints.transportFleet),
    attackFleet: sendFleet.bind(null, fleetsEndpoints.attackFleet),
    colonizeFleet: sendFleet.bind(null, fleetsEndpoints.colonizeFleet),
    explorePlanetFleet
  }

  return <fleetContext.Provider value={value}>{children}</fleetContext.Provider>
}

export { useFleet, FleetProvider }
