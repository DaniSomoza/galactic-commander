import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { PlayerType } from 'game-api-microservice/src/types/Player'
import { TaskLogUnitsType } from 'game-api-microservice/src/types/TaskLog'
import { UnitType } from 'game-api-microservice/src/types/Unit'

import isPlayerCapturedShip from '../../utils/isPlayerCapturedShip'
import UnitCard from '../unit-card/UnitCard'
import UnknownUnitCard from '../unit-card/UnknownUnitCard'

export type FleetDetail = {
  label: string
  value: string
  color?: 'success' | 'error'
}

type FleetDetailsProps = {
  units: (TaskLogUnitsType & { unit: Partial<Pick<UnitType, 'raceName' | 'isSpecial'>> })[]
  // the owner, to mark the captured ships
  player?: PlayerType
  invisibleUnits?: number
  details: FleetDetail[]
}

// The expanded view of a fleet: its data and a card for each kind of unit.
function FleetDetails({ units, player, invisibleUnits = 0, details }: FleetDetailsProps) {
  return (
    <Stack sx={{ gap: 1.5 }}>
      <Stack direction={'row'} component="dl" sx={{ gap: 3, flexWrap: 'wrap', margin: 0 }}>
        {details.map(({ label, value, color }) => (
          <Stack key={label} sx={{ gap: 0.25 }}>
            <Typography component="dt" variant="caption" color="text.secondary">
              {label}
            </Typography>
            <Typography component="dd" variant="body2" color={color} sx={{ margin: 0 }}>
              {value}
            </Typography>
          </Stack>
        ))}
      </Stack>

      <Stack
        direction={'row'}
        sx={{
          gap: 1,
          flexWrap: 'wrap'
        }}
      >
        {units.map(({ unit, amount }, index) => (
          <UnitCard
            // a build queue can repeat a unit
            key={`${unit.name}-${index}`}
            unit={unit}
            amount={amount}
            height={120}
            width={120}
            isAvailable
            isCaptured={!!player && isPlayerCapturedShip(unit, player)}
          />
        ))}
        {Array.from({ length: invisibleUnits }).map((_, index) => (
          <UnknownUnitCard key={`unknown-unit-${index}`} />
        ))}
      </Stack>
    </Stack>
  )
}

export default FleetDetails
