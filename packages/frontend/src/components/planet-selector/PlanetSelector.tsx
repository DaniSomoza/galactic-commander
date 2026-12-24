import { styled } from '@mui/material/styles'
import Select from '@mui/material/Select'
import OutlinedInput from '@mui/material/OutlinedInput'
import Typography from '@mui/material/Typography'
import MenuItem from '@mui/material/MenuItem'
import Skeleton from '@mui/material/Skeleton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'

import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import { useTranslations } from '../../store/TranslationContext'
import { usePlayer } from '../../store/PlayerContext'
import Image from '../image/Image'

const SelectorInput = styled(OutlinedInput)(() => ({
  '& .MuiInputBase-input': {
    padding: '0'
  }
}))

function PlanetSelector() {
  const { player, selectedPlanet, selectPlanet } = usePlayer()
  const { translate } = useTranslations()
  if (!player || !selectedPlanet) {
    return <Skeleton variant="rounded" width={132} height={32} />
  }
  const { principal, colonies } = player.planets
  const home = formatCoordinatesLabel(principal.coordinates)
  const planets = [
    principal,
    ...colonies.filter((planet) => formatCoordinatesLabel(planet.coordinates) !== home)
  ]

  return (
    <Paper sx={{ height: '32px' }}>
      <Select
        id="select-planet-selector"
        value={formatCoordinatesLabel(selectedPlanet.coordinates)}
        onChange={(event) => selectPlanet(event.target.value)}
        inputProps={{ 'aria-label': translate('PLANET_SELECTOR_LABEL') }}
        input={<SelectorInput id="select-planet-input" />}
        renderValue={(address) => (
          <Stack direction="row" spacing={1} sx={{ pr: 1, alignItems: 'center' }}>
            <Image src={selectedPlanet.imgUrl} alt="" height="32px" width="32px" border />
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              {address}
            </Typography>
          </Stack>
        )}
      >
        {planets.map((planet) => {
          const address = formatCoordinatesLabel(planet.coordinates)
          return (
            <MenuItem key={address} value={address} sx={{ gap: 1.5 }}>
              <Image src={planet.imgUrl} alt="" height="40px" width="40px" border />
              <Stack>
                <Typography variant="body2">{translate(planet.name || address)}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {address}
                  {address === home && ' · ' + translate('EXPLORATION_REPORT_PRINCIPAL_PLANET')}
                </Typography>
              </Stack>
            </MenuItem>
          )
        })}
      </Select>
    </Paper>
  )
}

export default PlanetSelector
