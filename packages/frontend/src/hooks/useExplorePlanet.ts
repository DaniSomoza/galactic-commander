import { useCallback, useMemo } from 'react'

import { PlanetCoordinatesType } from 'game-api-microservice/src/types/Planet'
import { UnitType } from 'game-api-microservice/src/types/Unit'
import { EXPLORE_FLEET_UNITS_AMOUNT } from 'game-engine/src/domain/fleets/isValidExploreFleet'

import { useFleet } from '../store/FleetContext'
import { usePlayer } from '../store/PlayerContext'
import { useTranslations } from '../store/TranslationContext'
import formatCoordinatesLabel from '../utils/formatPlanetCoordinates'
import formatTimestamp from '../utils/formatTimestamp'
import translateFleetError from '../utils/translateFleetError'

export type ExplorePlanetResult = {
  severity: 'success' | 'error'
  message: string
}

export type ProbeOption = {
  unit: UnitType
  // amount of probes currently available in the selected planet (it can be 0)
  amount: number
}

// explore fleets only contain a single probe and no resources.
// The game state (probes in the planet, fleet slots) is validated by the game engine when the task
// is executed, so the player can schedule explorations with probes that are not built yet
function useExplorePlanet() {
  const { translate } = useTranslations()
  const { selectedPlanet, units } = usePlayer()
  const { explorePlanetFleet, unitsInThePlanet, currentPlayerFleets, maxPlayerFleets } = useFleet()

  const probesInThePlanet = useMemo(
    () => unitsInThePlanet.filter(({ unit, amount }) => unit.subtype === 'PROBE' && amount > 0),
    [unitsInThePlanet]
  )

  const amountOfProbesInThePlanet = probesInThePlanet.reduce(
    (amountOfProbes, { amount }) => amountOfProbes + amount,
    0
  )

  // all the probes that the player can build or has in the planet
  const probeOptions = useMemo<ProbeOption[]>(() => {
    const probeUnits = [...units, ...unitsInThePlanet.map(({ unit }) => unit)].filter(
      (unit) => unit.subtype === 'PROBE'
    )

    const uniqueProbeUnits = probeUnits.filter(
      (unit, index) => probeUnits.findIndex(({ name }) => name === unit.name) === index
    )

    return uniqueProbeUnits.map((unit) => ({
      unit,
      amount:
        probesInThePlanet.find((planetProbe) => planetProbe.unit.name === unit.name)?.amount || 0
    }))
  }, [units, unitsInThePlanet, probesInThePlanet])

  const hasFleetSlotsAvailable = currentPlayerFleets < maxPlayerFleets

  const explorePlanet = useCallback(
    async (
      probeName: string,
      toPlanetCoordinates: PlanetCoordinatesType,
      executeTaskAt?: number,
      isAutomatic?: boolean
    ): Promise<ExplorePlanetResult> => {
      const planetCoordinates = formatCoordinatesLabel(toPlanetCoordinates)

      if (!selectedPlanet) {
        return {
          severity: 'error',
          message: translate('EXPLORE_PLANET_ERROR', planetCoordinates, '')
        }
      }

      try {
        const exploreFleet = [{ unitName: probeName, amount: EXPLORE_FLEET_UNITS_AMOUNT }]
        const task = await explorePlanetFleet(
          exploreFleet,
          selectedPlanet.coordinates,
          toPlanetCoordinates,
          executeTaskAt,
          isAutomatic
        )

        if (task.status === 'ERROR') {
          return {
            severity: 'error',
            message: translate(
              'EXPLORE_PLANET_ERROR',
              planetCoordinates,
              translateFleetError(task.errorDetails || '', translate)
            )
          }
        }

        if (executeTaskAt) {
          return {
            severity: 'success',
            message: translate(
              'EXPLORE_PLANET_SCHEDULED',
              planetCoordinates,
              formatTimestamp(executeTaskAt)
            )
          }
        }

        return {
          severity: 'success',
          message: translate('EXPLORE_PLANET_SUCCESS', planetCoordinates)
        }
      } catch (error) {
        const errorMessage =
          (error as { response?: { data?: { error?: string } } })?.response?.data?.error || ''

        return {
          severity: 'error',
          message: translate('EXPLORE_PLANET_ERROR', planetCoordinates, errorMessage)
        }
      }
    },
    [selectedPlanet, explorePlanetFleet, translate]
  )

  return {
    explorePlanet,
    probeOptions,
    probesInThePlanet,
    amountOfProbesInThePlanet,
    hasFleetSlotsAvailable,
    currentPlayerFleets,
    maxPlayerFleets
  }
}

export default useExplorePlanet
