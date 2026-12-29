import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutlined'
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutlined'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Grid from '@mui/material/Grid'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { RaceType } from 'game-api-microservice/src/types/Race'

import BonusLabel from '../bonus-label/BonusLabel'
import { useTranslations } from '../../store/TranslationContext'
import formatNumber from '../../utils/formatNumber'
import raceTraits from '../../utils/raceTraits'

type RaceDetailsProps = {
  race: RaceType
}

function RaceDetails({ race }: RaceDetailsProps) {
  const { translate } = useTranslations()

  const { strengths, weaknesses } = raceTraits[race.name]

  const stats = [
    { label: 'CREATE_PLAYER_MAX_PLANETS', value: race.maxPlanetsAllowed },
    { label: 'CREATE_PLAYER_TROOPS_POPULATION', value: race.baseTroopsPopulation },
    { label: 'CREATE_PLAYER_FLEET_ENERGY', value: formatNumber(race.baseFleetEnergy, true) }
  ]

  return (
    <Paper variant="outlined" component="section" sx={{ padding: 2 }}>
      <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography variant="h5" component="h2" sx={{ textTransform: 'capitalize', mr: 1 }}>
          {translate(race.name)}
        </Typography>

        {race.tags.map((tag) => (
          <Chip key={tag} size="small" label={translate(`RACE_TAG_${tag.toUpperCase()}`)} />
        ))}
      </Stack>

      <Typography sx={{ marginTop: 1.5 }}>{translate(race.description)}</Typography>

      <Grid container spacing={2} sx={{ marginTop: 2 }}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Traits title={translate('CREATE_PLAYER_STRENGTHS')} traits={strengths} isStrength />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <Traits title={translate('CREATE_PLAYER_WEAKNESSES')} traits={weaknesses} />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <Typography variant="subtitle2" component="h3" gutterBottom>
            {translate('CREATE_PLAYER_START')}
          </Typography>

          {stats.map(({ label, value }) => (
            <Typography key={label} variant="body2">
              {translate(label, value)}
            </Typography>
          ))}
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <Typography variant="subtitle2" component="h3" gutterBottom>
            {translate('CREATE_PLAYER_BONUS')}
          </Typography>

          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
            {Object.keys(race.bonus).map((bono) => (
              <BonusLabel key={bono} bono={bono} bonus={race.bonus} />
            ))}
          </Stack>
        </Grid>
      </Grid>
    </Paper>
  )
}

export default RaceDetails

type TraitsProps = {
  title: string
  traits: string[]
  isStrength?: boolean
}

function Traits({ title, traits, isStrength }: TraitsProps) {
  const { translate } = useTranslations()

  return (
    <>
      <Typography variant="subtitle2" component="h3" gutterBottom>
        {title}
      </Typography>

      <Box component="ul" sx={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {traits.map((trait) => (
          <Stack key={trait} component="li" direction="row" sx={{ gap: 1, marginBottom: 0.5 }}>
            {isStrength ? (
              <AddCircleOutlineIcon color="success" fontSize="small" />
            ) : (
              <RemoveCircleOutlineIcon color="error" fontSize="small" />
            )}
            <Typography variant="body2">{translate(trait)}</Typography>
          </Stack>
        ))}
      </Box>
    </>
  )
}
