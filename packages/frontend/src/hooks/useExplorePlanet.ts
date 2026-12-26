import { useCallback, useMemo } from 'react'

import { PlanetCoordinatesType } from 'game-api-microservice/src/types/Planet'
import { EXPLORE_FLEET_UNITS_AMOUNT } from 'game-engine/src/domain/fleets/isValidExploreFleet'

import { useFleet } from '../store/FleetContext'
import { usePlayer } from '../store/PlayerContext'
import { useTranslations } from '../store/TranslationContext'
import formatCoordinatesLabel from '../utils/formatPlanetCoordinates'
import translateFleetError from '../utils/translateFleetError'

export type ExplorePlanetResult = {
  severity: 'success' | 'error'
  message: string
}

// explore fleets only contain a single probe and no resources.
function useExplorePlanet() {
  const { translate } = useTranslations()
  const { selectedPlanet } = usePlayer()
  const { explorePlanetFleet, unitsInThePlanet, currentPlayerFleets, maxPlayerFleets } = useFleet()

  const probesInThePlanet = useMemo(
    () => unitsInThePlanet.filter(({ unit, amount }) => unit.subtype === 'PROBE' && amount > 0),
    [unitsInThePlanet]
  )

  const amountOfProbesInThePlanet = probesInThePlanet.reduce(
    (amountOfProbes, { amount }) => amountOfProbes + amount,
    0
  )

  const hasFleetSlotsAvailable = currentPlayerFleets < maxPlayerFleets

  const explorePlanet = useCallback(
    async (
      probeName: string,
      toPlanetCoordinates: PlanetCoordinatesType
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
          toPlanetCoordinates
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
    probesInThePlanet,
    amountOfProbesInThePlanet,
    hasFleetSlotsAvailable,
    currentPlayerFleets,
    maxPlayerFleets
  }
}

export default useExplorePlanet
