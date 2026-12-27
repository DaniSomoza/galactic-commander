import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'

import { TaskLogResultType } from 'game-api-microservice/src/types/TaskLog'

import { useTranslations } from '../../store/TranslationContext'

const battleColor = { WON: 'success', LOST: 'error', DRAW: 'warning' } as const

// What the action achieved. The icon of the task shows its status, which is another thing.
function TaskOutcome({ result }: { result: TaskLogResultType }) {
  const { translate } = useTranslations()
  const { battle, fate, outcome } = result

  return (
    <Stack sx={{ gap: 0.5, alignItems: 'flex-end' }}>
      {battle && (
        <Chip
          size="small"
          variant="outlined"
          color={battleColor[battle]}
          label={translate(`TASK_LOG_BATTLE_${battle}`)}
        />
      )}
      {fate && (
        <Chip
          size="small"
          variant="outlined"
          color={fate === 'DESTROYED' ? 'error' : 'default'}
          label={translate(`TASK_LOG_FATE_${fate}`)}
        />
      )}
      {outcome && (
        <Chip
          size="small"
          variant="outlined"
          color={outcome === 'MISSION_FAILED' ? 'error' : 'default'}
          label={translate(`TASK_LOG_OUTCOME_${outcome}`)}
        />
      )}
    </Stack>
  )
}

export default TaskOutcome
