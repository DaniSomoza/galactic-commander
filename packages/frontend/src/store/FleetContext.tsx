import type { JSX } from 'react'
import { createContext, useCallback, useContext, useMemo } from 'react'

import { DeployFleetData, FleetType, FleetUnitsType } from 'game-api-microservice/src/types/Fleets'
import { PlanetCoordinatesType } from 'game-api-microservice/src/types/Planet'
import { TaskType } from 'game-api-microservice/src/types/Task'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'
import getMaxPlayerFleets from 'game-engine/src/domain/fleets/getMaxPlayerFleets'

import * as fleetsEndpoints from '../endpoints/game/fleetsEndpoints'
import { usePlayer } from './PlayerContext'
import waitTaskToFinish from '../utils/waitTaskToFinish'
import waitTaskToStart from '../utils/waitTaskToStart'

const initialContext = {
  fleets: [],
  maxPlayerFleets: 0,
  currentPlayerFleets: 0,
  unitsInThePlanet: [],
  transportFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  attackFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  colonizeFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  conquestFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  deployFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  explorePlanetFleet: () => Promise.resolve({} as TaskType<'START_FLEET_UNITS_TASK'>),
  recallFleet: () => Promise.resolve(),
  stopExploration: () => Promise.resolve()
}

type fleetContextValue = {
  fleets: FleetType[]
  maxPlayerFleets: number
  currentPlayerFleets: number
  unitsInThePlanet: FleetUnitsType[]
  transportFleet: (order: DeployFleetData) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  attackFleet: (order: DeployFleetData) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  colonizeFleet: (order: DeployFleetData) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  conquestFleet: (order: DeployFleetData) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  deployFleet: (order: DeployFleetData) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  explorePlanetFleet: (
    fleetUnits: {
      unitName: string
      amount: number
    }[],
    fromPlanetCoordinates: PlanetCoordinatesType,
    toPlanetCoordinates: PlanetCoordinatesType,
    executeTaskAt?: number,
    isAutomatic?: boolean
  ) => Promise<TaskType<'START_FLEET_UNITS_TASK'>>
  // the finish task of the flight
  recallFleet: (taskId: string) => Promise<void>
  // the probe completes the flight and does not leave again
  stopExploration: (taskId: string) => Promise<void>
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
  const { player, selectedPlanet, loadPlayer } = usePlayer()

  const fleets = useMemo(() => player?.fleets.filter((fleet) => !fleet.isStationed) ?? [], [player])

  const unitsInThePlanet = useMemo(() => {
    if (!selectedPlanet || !player) {
      return []
    }

    const planetUnits = player.units.find(({ planet }) =>
      isPlanetCoordinates(planet, selectedPlanet.coordinates)
    )

    return planetUnits?.units || []
  }, [player, selectedPlanet])

  async function sendFleet(endpoint: typeof fleetsEndpoints.deployFleet, order: DeployFleetData) {
    const {
      data: { task }
    } = await endpoint(order)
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
      executeTaskAt?: number,
      isAutomatic?: boolean
    ) => {
      const response = await fleetsEndpoints.explorePlanetFleet(
        fleetUnits,
        fromPlanetCoordinates,
        toPlanetCoordinates,
        executeTaskAt,
        isAutomatic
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
    [loadPlayer]
  )

  const recallFleet = useCallback(
    async (taskId: string) => {
      const {
        data: { task }
      } = await fleetsEndpoints.recallFleet(taskId)
      const { status } = await waitTaskToFinish(task.taskId)
      await loadPlayer()
      if (status === 'ERROR') {
        throw new Error('recall rejected')
      }
    },
    [loadPlayer]
  )

  const stopExploration = useCallback(
    async (taskId: string) => {
      const {
        data: { task }
      } = await fleetsEndpoints.stopExploration(taskId)
      const { status } = await waitTaskToFinish(task.taskId)
      await loadPlayer()
      if (status === 'ERROR') {
        throw new Error('stop rejected')
      }
    },
    [loadPlayer]
  )

  const maxPlayerFleets = player ? getMaxPlayerFleets(player) : 1
  const currentPlayerFleets = fleets.length

  const value = {
    fleets,
    maxPlayerFleets,
    currentPlayerFleets,
    unitsInThePlanet,
    deployFleet: sendFleet.bind(null, fleetsEndpoints.deployFleet),
    transportFleet: sendFleet.bind(null, fleetsEndpoints.transportFleet),
    attackFleet: sendFleet.bind(null, fleetsEndpoints.attackFleet),
    colonizeFleet: sendFleet.bind(null, fleetsEndpoints.colonizeFleet),
    conquestFleet: sendFleet.bind(null, fleetsEndpoints.conquestFleet),
    explorePlanetFleet,
    recallFleet,
    stopExploration
  }

  return <fleetContext.Provider value={value}>{children}</fleetContext.Provider>
}

export { useFleet, FleetProvider }
