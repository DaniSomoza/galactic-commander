import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import GroupIcon from '@mui/icons-material/Group'
import RocketIcon from '@mui/icons-material/Rocket'

import { FleetUnitsType } from 'game-api-microservice/src/types/Fleets'

import { useTranslations } from '../../store/TranslationContext'

export function FleetTypeLabel({ fleetType = '' }: { fleetType?: string }) {
  const { translate } = useTranslations()

  return (
    <Paper variant="outlined">
      <Typography
        variant="body1"
        sx={{
          fontSize: 12,
          textAlign: 'center',
          padding: 0.5
        }}
      >
        {translate(fleetType)}
      </Typography>
    </Paper>
  )
}

export function AmountOfUnitsLabel({ fleetUnits }: { fleetUnits: FleetUnitsType[] }) {
  const spaceships = fleetUnits.reduce((troops, { unit, amount }) => {
    if (unit.type === 'SPACESHIP') {
      return troops + amount
    }

    return troops
  }, 0)

  const troops = fleetUnits.reduce((troops, { unit, amount }) => {
    if (unit.type === 'TROOP') {
      return troops + amount
    }

    return troops
  }, 0)

  return (
    <Paper variant="outlined">
      <Stack
        direction={'row'}
        sx={{
          alignItems: 'center',
          gap: 1,
          padding: 0.5,
          paddingRight: 1
        }}
      >
        <Stack
          direction={'row'}
          sx={{
            alignItems: 'center',
            gap: 0.5
          }}
        >
          <RocketIcon fontSize="small" />
          <Typography
            variant="body1"
            sx={{
              fontSize: 12,
              textAlign: 'center'
            }}
          >
            {spaceships}
          </Typography>
        </Stack>

        <Stack
          direction={'row'}
          sx={{
            alignItems: 'center',
            gap: 0.5
          }}
        >
          <GroupIcon fontSize="small" />
          <Typography
            variant="body1"
            sx={{
              fontSize: 12,
              textAlign: 'center'
            }}
          >
            {troops}
          </Typography>
        </Stack>
      </Stack>
    </Paper>
  )
}
