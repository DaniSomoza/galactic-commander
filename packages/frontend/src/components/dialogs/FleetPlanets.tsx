import { Box, ButtonBase, Stack, Typography } from '@mui/material'
import type { PlanetType } from 'game-api-microservice/src/types/Planet'
import { useTranslations } from '../../store/TranslationContext'
import label from '../../utils/formatPlanetCoordinates'

type Props = {
  planets: PlanetType[]
  selected: string
  role: 'origin' | 'destination'
  disabled: boolean
  onSelect: (planet: PlanetType) => void
}
function PlanetThumbnail({ planet, name }: { planet: PlanetType; name: string }) {
  return (
    <Box component="span" sx={{ display: 'block', width: '100%', position: 'relative' }}>
      <Box
        component="img"
        src={planet.imgUrl}
        alt={name}
        sx={{
          width: 120,
          height: 120,
          objectFit: 'cover',
          display: 'block',
          borderRadius: 1
        }}
      />
      <Typography
        component="span"
        variant="caption"
        sx={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
          color: 'common.white',
          background: 'linear-gradient(transparent, rgba(0,0,0,.92) 55%)',
          pt: 1.5,
          pb: 0.25,
          borderRadius: 1
        }}
      >
        {label(planet.coordinates)}
      </Typography>
    </Box>
  )
}

export default function FleetPlanets({ planets, selected, role, disabled, onSelect }: Props) {
  const { translate: t } = useTranslations()
  return (
    <Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap', pb: 0.5 }}>
      {planets.map((planet) => {
        const address = label(planet.coordinates)
        const active = address === selected
        const name = t(planet.name || 'FLEET_UNKNOWN')
        return (
          <ButtonBase
            key={address}
            disabled={disabled}
            aria-pressed={active}
            aria-label={t(role === 'origin' ? 'FLEET_START_AT' : 'FLEET_GO_TO', name, address)}
            onClick={() => onSelect(planet)}
            sx={{
              flexDirection: 'column',
              flex: '0 0 124px',
              minWidth: 0,

              justifyContent: 'flex-start',
              gap: 0.5,
              '&:hover .planet, &.Mui-focusVisible .planet': { borderColor: 'primary.light' }
            }}
          >
            <Box
              component="span"
              className="planet"
              sx={{
                width: '100%',
                border: 2,
                borderRadius: 1.5,
                borderColor: active ? 'primary.main' : 'transparent'
              }}
            >
              <PlanetThumbnail planet={planet} name={name} />
            </Box>
            <Typography
              component="span"
              variant="caption"
              noWrap
              title={name}
              sx={{ maxWidth: '100%', color: active ? 'primary.main' : 'text.primary' }}
            >
              {name}
            </Typography>
          </ButtonBase>
        )
      })}
    </Stack>
  )
}
