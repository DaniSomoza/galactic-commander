import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { PlanetType } from 'game-api-microservice/src/types/Planet'
import { UnitTypes } from 'game-api-microservice/src/types/Unit'
import isPlanetCoordinates from 'game-engine/src/domain/planets/isPlanetCoordinates'
import isHeroAlreadyBuild from 'game-engine/src/domain/units/isHeroAlreadyBuild'

import { abandonPlanet } from '../../endpoints/game/planetEndpoints'
import { usePlayer } from '../../store/PlayerContext'
import { usePlayerResources } from '../../store/PlayerResourcesContext'
import { useTranslations } from '../../store/TranslationContext'
import formatNumber from '../../utils/formatNumber'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import waitTaskToFinish from '../../utils/waitTaskToFinish'

type AbandonPlanetDialogProps = {
  planet: PlanetType
  onClose: () => void
}

function AbandonPlanetDialog({ planet, onClose }: AbandonPlanetDialogProps) {
  const { translate } = useTranslations()
  const { player, loadPlayer } = usePlayer()
  const { resources } = usePlayerResources()

  const [isAbandoning, setIsAbandoning] = useState(false)
  const [hasError, setHasError] = useState(false)

  const planetLabel = formatCoordinatesLabel(planet.coordinates)
  const units =
    player?.units.find((garrison) => isPlanetCoordinates(garrison.planet, planet.coordinates))
      ?.units ?? []

  // the heroes of a special planet are lost with it, wherever they are
  const lostHeroes = planet.units.filter((unit) =>
    isHeroAlreadyBuild(unit, player?.units ?? [], player?.fleets)
  )
  const keptUnits = units.filter(({ unit }) => !lostHeroes.some(({ name }) => name === unit.name))

  function amountOf(type: UnitTypes) {
    const amount = keptUnits.reduce(
      (total, { unit, amount }) => total + (unit.type === type ? amount : 0),
      0
    )
    return formatNumber(amount, true)
  }

  const colony = player?.planets.colonies.find((colony) =>
    isPlanetCoordinates(colony, planet.coordinates)
  )
  const isLost = hasError && !colony

  const { troops, spaceships, defenses } = (colony ?? planet).unitBuild
  const activeBuilds = [troops, spaceships, defenses].filter(({ activeBuild }) => activeBuild)

  const heroNames = lostHeroes.map(({ name }) => translate(name)).join(', ')

  const consequences = [
    translate('ABANDON_PLANET_STOCK', formatNumber(resources[planetLabel] ?? 0, true)),
    translate('ABANDON_PLANET_DEFENSES', amountOf('DEFENSE')),
    translate('ABANDON_PLANET_BUILDS', activeBuilds.length),
    translate('ABANDON_PLANET_SHIPS', amountOf('SPACESHIP')),
    translate('ABANDON_PLANET_TROOPS', amountOf('TROOP')),
    ...(heroNames ? [translate('ABANDON_PLANET_HEROES', heroNames)] : [])
  ]

  async function confirm() {
    setIsAbandoning(true)
    setHasError(false)
    try {
      const {
        data: { task }
      } = await abandonPlanet(planet.coordinates)
      const { status } = await waitTaskToFinish(task.taskId)
      if (status === 'ERROR') {
        throw new Error('abandon rejected')
      }
      onClose()
      await refreshPlayer()
    } catch {
      setHasError(true)
      // the planet may have been lost, and the interface would still show it as a colony
      await refreshPlayer()
      setIsAbandoning(false)
    }
  }

  // A failed refresh does not change the result of the order.
  async function refreshPlayer() {
    try {
      await loadPlayer()
    } catch {
      // the next refresh of the player shows it
    }
  }

  return (
    <Dialog
      open
      onClose={isAbandoning ? undefined : onClose}
      aria-labelledby="abandon-planet-title"
    >
      <DialogTitle id="abandon-planet-title">
        {translate('ABANDON_PLANET_TITLE', planetLabel)}
      </DialogTitle>

      <DialogContent>
        <Stack spacing={1}>
          {!isLost && (
            <>
              <Typography>{translate('ABANDON_PLANET_DESCRIPTION')}</Typography>
              <Stack component="ul" spacing={0.5} sx={{ margin: 0, paddingLeft: 3 }}>
                {consequences.map((consequence) => (
                  <Typography
                    key={consequence}
                    component="li"
                    variant="body2"
                    color="textSecondary"
                  >
                    {consequence}
                  </Typography>
                ))}
              </Stack>
            </>
          )}
          {hasError && <Alert severity="error">{translate('ABANDON_PLANET_ERROR')}</Alert>}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={isAbandoning}>
          {translate(isLost ? 'ABANDON_PLANET_CLOSE' : 'ABANDON_PLANET_KEEP')}
        </Button>
        {!isLost && (
          <Button color="error" onClick={confirm} disabled={isAbandoning}>
            {translate('ABANDON_PLANET_CONFIRM')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

export default AbandonPlanetDialog
