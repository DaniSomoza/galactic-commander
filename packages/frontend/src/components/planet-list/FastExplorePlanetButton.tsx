import { useState } from 'react'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import TravelExploreIcon from '@mui/icons-material/TravelExplore'

import { PlanetType } from 'game-api-microservice/src/types/Planet'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'

import useExplorePlanet, { ExplorePlanetResult } from '../../hooks/useExplorePlanet'
import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'

type FastExplorePlanetButtonProps = {
  planet: PlanetType
  onExplorePlanet: (result: ExplorePlanetResult) => void
}

// sends a single probe to the planet
function FastExplorePlanetButton({ planet, onExplorePlanet }: FastExplorePlanetButtonProps) {
  const { translate } = useTranslations()
  const { selectedPlanet } = usePlayer()
  const {
    explorePlanet,
    probesInThePlanet,
    amountOfProbesInThePlanet,
    hasFleetSlotsAvailable,
    currentPlayerFleets,
    maxPlayerFleets
  } = useExplorePlanet()

  const [disableActions, setDisableActions] = useState(false)

  const probeUnit = probesInThePlanet[0]?.unit

  const isSelectedPlanet =
    !!selectedPlanet && isPlanetCoordinates(planet, selectedPlanet.coordinates)

  async function fastExplorePlanetFleet() {
    if (probeUnit) {
      setDisableActions(true)
      const result = await explorePlanet(probeUnit.name, planet.coordinates)
      onExplorePlanet(result)
      setDisableActions(false)
    }
  }

  const tooltip = !hasFleetSlotsAvailable
    ? translate('EXPLORE_PLANET_NO_FLEETS_AVAILABLE', currentPlayerFleets, maxPlayerFleets)
    : !probeUnit
      ? translate('EXPLORE_PLANET_NO_PROBES_AVAILABLE')
      : translate('FAST_EXPLORE_PLANET_LABEL', amountOfProbesInThePlanet)

  return (
    <Tooltip title={tooltip}>
      <span>
        <IconButton
          aria-label={translate(
            'FAST_EXPLORE_PLANET_BUTTON',
            formatCoordinatesLabel(planet.coordinates)
          )}
          size="small"
          disabled={!probeUnit || !hasFleetSlotsAvailable || disableActions || isSelectedPlanet}
          onClick={fastExplorePlanetFleet}
        >
          <TravelExploreIcon fontSize="inherit" />
        </IconButton>
      </span>
    </Tooltip>
  )
}

export default FastExplorePlanetButton
