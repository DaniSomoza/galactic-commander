import { Box, ButtonBase, Stack, Typography } from '@mui/material'
import type { PlanetType } from 'game-api-microservice/src/types/Planet'
import { useTranslations } from '../../store/TranslationContext'
import label from '../../utils/formatPlanetCoordinates'

type Props = {
  origin: PlanetType
  destinations: PlanetType[]
  destination: string
  disabled: boolean
  onSelect: (planet: PlanetType) => void
}

function PlanetThumbnail({ planet }: { planet: PlanetType }) {
  return (
    <Box component="span" sx={{ display: 'block', width: '100%', position: 'relative' }}>
      <Box
        component="img"
        src={planet.imgUrl}
        alt={planet.name}
        sx={{
          width: '100%',
          aspectRatio: '1',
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

export default function FleetPlanets({
  origin,
  destinations,
  destination,
  disabled,
  onSelect
}: Props) {
  const { translate: t } = useTranslations()
  return (
    <Stack direction="row" sx={{ gap: 2, alignItems: 'flex-start' }}>
      <Stack sx={{ width: 88, flexShrink: 0, gap: 0.5 }}>
        <Typography variant="subtitle2">{t('DEPLOY_FROM')}</Typography>
        <Box sx={{ p: '2px' }}>
          <PlanetThumbnail planet={origin} />
        </Box>
        <Typography variant="caption" noWrap title={origin.name} align="center">
          {origin.name}
        </Typography>
      </Stack>
      <Stack sx={{ minWidth: 0, flex: 1, gap: 0.5 }}>
        <Typography variant="subtitle2">{t('FLEET_DESTINATION')}</Typography>
        {destinations.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t('FLEET_MANUAL')}
          </Typography>
        ) : (
          <Stack
            direction="row"
            sx={{ gap: 1, overflowX: 'auto', scrollSnapType: 'x proximity', pb: 0.5 }}
          >
            {destinations.map((planet) => {
              const address = label(planet.coordinates)
              const selected = address === destination
              return (
                <ButtonBase
                  key={address}
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={t('FLEET_GO_TO', planet.name, address)}
                  onClick={() => onSelect(planet)}
                  sx={{
                    flexDirection: 'column',
                    flex: '0 0 clamp(80px, calc((100% - 24px) / 4), 96px)',
                    minWidth: 0,
                    scrollSnapAlign: 'start',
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
                      borderColor: selected ? 'primary.main' : 'transparent'
                    }}
                  >
                    <PlanetThumbnail planet={planet} />
                  </Box>
                  <Typography
                    component="span"
                    variant="caption"
                    noWrap
                    title={planet.name}
                    sx={{ maxWidth: '100%', color: selected ? 'primary.main' : 'text.primary' }}
                  >
                    {planet.name}
                  </Typography>
                </ButtonBase>
              )
            })}
          </Stack>
        )}
      </Stack>
    </Stack>
  )
}
