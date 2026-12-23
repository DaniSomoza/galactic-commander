import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Divider from '@mui/material/Divider'
import Chip from '@mui/material/Chip'
import Tooltip from '@mui/material/Tooltip'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import { green, orange } from '@mui/material/colors'

import { ExplorationReportMessageDataType } from 'game-api-microservice/src/types/Message'

import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import formatTimestamp from '../../utils/formatTimestamp'
import formatNumber from '../../utils/formatNumber'
import Image from '../image/Image'
import UnitCard from '../unit-card/UnitCard'

type ExplorationReportProps = {
  report: ExplorationReportMessageDataType
}

function ExplorationReport({ report }: ExplorationReportProps) {
  const { translate } = useTranslations()

  const { planet, units, exploredAt, fromPlanetCoordinates } = report

  const planetCoordinates = formatCoordinatesLabel(planet.coordinates)

  return (
    <Stack
      data-testid="exploration-report"
      sx={{
        gap: 2
      }}
    >
      <Typography variant="h6" component="h2">
        {translate('EXPLORATION_REPORT_TITLE', planet.name, planetCoordinates)}
      </Typography>

      <Typography
        variant="body2"
        sx={{
          color: 'text.secondary'
        }}
      >
        {translate(
          'EXPLORATION_REPORT_SUBTITLE',
          formatTimestamp(exploredAt),
          formatCoordinatesLabel(fromPlanetCoordinates)
        )}
      </Typography>

      {/* Planet info */}
      <Stack
        direction={'row'}
        sx={{
          gap: 2,
          alignItems: 'flex-start'
        }}
      >
        <Image src={planet.imgUrl} alt={planet.name} height={'160px'} width={'160px'} border />

        <Stack
          sx={{
            gap: 1,
            flexGrow: 1
          }}
        >
          <ReportField label={translate('EXPLORATION_REPORT_PLANET_NAME')} value={planet.name} />

          <ReportField
            label={translate('EXPLORATION_REPORT_PLANET_COORDINATES')}
            value={planetCoordinates}
          />

          <ReportField
            label={translate('EXPLORATION_REPORT_PLANET_OWNER')}
            value={
              planet.owner
                ? `${planet.owner.username} (${translate(planet.owner.raceName)})`
                : translate('EXPLORATION_REPORT_NO_OWNER')
            }
          />

          <ReportField
            label={translate('EXPLORATION_REPORT_PLANET_RESOURCES')}
            value={formatNumber(planet.resources, true)}
          />

          <ReportField
            label={translate('EXPLORATION_REPORT_PLANET_RESOURCE_QUALITY')}
            value={`${planet.resourceQuality}%`}
            color={planet.resourceQuality > 50 ? green[600] : orange[600]}
          />

          <Stack
            direction={'row'}
            sx={{
              gap: 1,
              flexWrap: 'wrap'
            }}
          >
            {planet.isPrincipal && (
              <Chip size="small" label={translate('EXPLORATION_REPORT_PRINCIPAL_PLANET')} />
            )}
            {planet.isSpecial && (
              <Chip
                size="small"
                color="info"
                label={translate('EXPLORATION_REPORT_SPECIAL_PLANET')}
              />
            )}
            {planet.isUnderConquer && (
              <Chip
                size="small"
                color="warning"
                label={translate('EXPLORATION_REPORT_UNDER_CONQUER_PLANET')}
              />
            )}
            {planet.specials.map((special) => (
              <Chip key={special.name} size="small" color="info" label={translate(special.name)} />
            ))}
          </Stack>
        </Stack>
      </Stack>

      <Divider />

      {/* Units in the planet */}
      <Typography variant="subtitle1" component="h3">
        {translate('EXPLORATION_REPORT_UNITS_TITLE')}
      </Typography>

      {units.length === 0 && (
        <Typography
          variant="body2"
          sx={{
            color: 'text.secondary'
          }}
        >
          {translate('EXPLORATION_REPORT_NO_UNITS')}
        </Typography>
      )}

      {units.map((playerUnits) => (
        <Paper key={playerUnits.playerId + String(!!playerUnits.orbit)} variant="outlined">
          <Box
            sx={{
              padding: 1
            }}
          >
            <Typography
              variant="body2"
              sx={{
                fontWeight: 500,
                paddingBottom: 1
              }}
            >
              {translate(
                'EXPLORATION_REPORT_PLAYER_UNITS',
                playerUnits.username + ' · ' + translate(playerUnits.orbit ? 'ORBIT' : 'SURFACE'),
                translate(playerUnits.raceName)
              )}
            </Typography>

            <Stack
              direction={'row'}
              sx={{
                gap: 1,
                flexWrap: 'wrap'
              }}
            >
              {playerUnits.units.map(({ unit, amount }) => (
                <UnitCard
                  key={unit.name}
                  unit={unit}
                  amount={amount}
                  height={120}
                  width={120}
                  isAvailable
                />
              ))}

              {/* invisible units: no name, type or amount is revealed */}
              {Array.from({ length: playerUnits.invisibleUnits }).map((_, index) => (
                <UnknownUnitCard key={`unknown-unit-${index}`} />
              ))}
            </Stack>
          </Box>
        </Paper>
      ))}
    </Stack>
  )
}

export default ExplorationReport

function UnknownUnitCard() {
  const { translate } = useTranslations()

  return (
    <Tooltip title={translate('EXPLORATION_REPORT_UNKNOWN_UNIT_TOOLTIP')} arrow>
      <Paper variant="outlined" data-testid="unknown-unit-card">
        <Stack
          sx={{
            height: 120,
            width: 120,
            justifyContent: 'center',
            alignItems: 'center',
            gap: 1
          }}
        >
          <VisibilityOffIcon color="disabled" fontSize="large" />
          <Typography
            variant="body2"
            sx={{
              fontSize: 12,
              textAlign: 'center'
            }}
          >
            {translate('EXPLORATION_REPORT_UNKNOWN_UNIT')}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              fontSize: 12,
              fontWeight: 500
            }}
          >
            ?
          </Typography>
        </Stack>
      </Paper>
    </Tooltip>
  )
}

type ReportFieldProps = {
  label: string
  value: string
  color?: string
}

function ReportField({ label, value, color }: ReportFieldProps) {
  return (
    <Stack
      direction={'row'}
      sx={{
        gap: 1
      }}
    >
      <Typography
        variant="body2"
        sx={{
          color: 'text.secondary',
          minWidth: 160
        }}
      >
        {label}
      </Typography>
      <Typography
        variant="body2"
        color={color}
        sx={{
          fontWeight: 500
        }}
      >
        {value}
      </Typography>
    </Stack>
  )
}
