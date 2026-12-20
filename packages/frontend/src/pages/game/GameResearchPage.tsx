import Alert from '@mui/material/Alert'
import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import label from '../../utils/formatPlanetCoordinates'
import Stack from '@mui/material/Stack'

import ResearchQueue from '../../components/research-queue/ResearchQueue'
import ResearchList from '../../components/research-list/ResearchList'

function GameResearchPage() {
  const { player, selectedPlanet } = usePlayer()
  const { translate } = useTranslations()
  return (
    <Stack
      direction={'column'}
      sx={{
        gap: 2
      }}
    >
      {player &&
        selectedPlanet &&
        label(selectedPlanet.coordinates) !== label(player.planets.principal.coordinates) && (
          <Alert severity="info">
            {translate('RESEARCH_HOME_COST', label(player.planets.principal.coordinates))}
          </Alert>
        )}
      <ResearchQueue />

      <ResearchList />
    </Stack>
  )
}

export default GameResearchPage
