import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'

import { RaceType } from 'game-api-microservice/src/types/Race'

import RaceImage from '../race-image/RaceImage'
import { useTranslations } from '../../store/TranslationContext'

type RaceSelectorProps = {
  races: RaceType[]
  selectedRace: RaceType
  onSelectRace: (race: RaceType) => void
}

function RaceSelector({ races, selectedRace, onSelectRace }: RaceSelectorProps) {
  const { translate } = useTranslations()

  const availableRaces = races.filter((race) => race.isAvailable)
  const unavailableRaces = races.filter((race) => !race.isAvailable)

  return (
    <Box
      role="group"
      aria-label={translate('CREATE_PLAYER_SELECT_RACE')}
      sx={{
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))'
      }}
    >
      {[...availableRaces, ...unavailableRaces].map((race) => {
        const isSelected = race.name === selectedRace.name

        return (
          <Card
            key={race.name}
            variant="outlined"
            sx={{
              opacity: race.isAvailable ? 1 : 0.5,
              borderColor: isSelected ? 'primary.main' : undefined,
              boxShadow: (theme) =>
                isSelected ? `0 0 0 1px ${theme.palette.primary.main}` : undefined
            }}
          >
            <CardActionArea
              disabled={!race.isAvailable}
              aria-pressed={isSelected}
              onClick={() => onSelectRace(race)}
            >
              <RaceImage raceName={race.name} height="90px" />
              <Box sx={{ padding: 1, textAlign: 'center' }}>
                <Typography sx={{ textTransform: 'capitalize' }}>{translate(race.name)}</Typography>
                {!race.isAvailable && (
                  <Typography variant="caption" color="textSecondary">
                    {translate('CREATE_PLAYER_COMING_SOON')}
                  </Typography>
                )}
              </Box>
            </CardActionArea>
          </Card>
        )
      })}
    </Box>
  )
}

export default RaceSelector
