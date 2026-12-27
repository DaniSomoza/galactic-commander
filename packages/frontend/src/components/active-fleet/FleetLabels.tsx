import type { ReactNode } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import GroupIcon from '@mui/icons-material/Group'
import RocketIcon from '@mui/icons-material/Rocket'
import FortIcon from '@mui/icons-material/Fort'

import { TaskLogUnitsType } from 'game-api-microservice/src/types/TaskLog'

import { useTranslations } from '../../store/TranslationContext'

type FleetTypeLabelProps = {
  fleetType: string
  // allied (success) or hostile (error) fleets of other players
  color?: 'success' | 'error'
  tooltip?: string
}

export function FleetTypeLabel({ fleetType, color, tooltip = '' }: FleetTypeLabelProps) {
  const { translate } = useTranslations()

  return (
    <Tooltip title={tooltip} arrow>
      <Paper variant="outlined" sx={{ borderColor: color ? `${color}.main` : undefined }}>
        <Typography
          variant="body1"
          color={color}
          sx={{
            fontSize: 12,
            textAlign: 'center',
            padding: 0.5
          }}
        >
          {translate(fleetType)}
        </Typography>
      </Paper>
    </Tooltip>
  )
}

type AmountOfUnitsLabelProps = {
  fleetUnits: TaskLogUnitsType[]
  // units the player cannot detect: they can be ships or troops
  invisibleUnits?: number
}

// Ships and troops of a fleet (and defenses, only when there are any).
export function AmountOfUnitsLabel({ fleetUnits, invisibleUnits = 0 }: AmountOfUnitsLabelProps) {
  function amountOf(type: TaskLogUnitsType['unit']['type']) {
    return fleetUnits.reduce(
      (total, { unit, amount }) => total + (unit.type === type ? amount : 0),
      0
    )
  }
  // "?" or "x + ?" when hidden units may be of this type
  function withHidden(amount: number) {
    if (!invisibleUnits) {
      return String(amount)
    }
    return amount ? `${amount} + ?` : '?'
  }

  const defenses = amountOf('DEFENSE')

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
        <UnitsAmount
          icon={<RocketIcon fontSize="small" />}
          amount={withHidden(amountOf('SPACESHIP'))}
        />
        <UnitsAmount icon={<GroupIcon fontSize="small" />} amount={withHidden(amountOf('TROOP'))} />
        {defenses > 0 && (
          <UnitsAmount icon={<FortIcon fontSize="small" />} amount={String(defenses)} />
        )}
      </Stack>
    </Paper>
  )
}

function UnitsAmount({ icon, amount }: { icon: ReactNode; amount: string }) {
  return (
    <Stack
      direction={'row'}
      sx={{
        alignItems: 'center',
        gap: 0.5
      }}
    >
      {icon}
      <Typography
        variant="body1"
        sx={{
          fontSize: 12,
          textAlign: 'center'
        }}
      >
        {amount}
      </Typography>
    </Stack>
  )
}
