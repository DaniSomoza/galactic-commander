import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { changelog, currentVersion } from '../../data/changelog'
import { useTranslations } from '../../store/TranslationContext'

const formatDate = (date: string) => date.split('-').reverse().join('/')

function GameChangelogPage() {
  const { translate } = useTranslations()

  return (
    <Stack sx={{ gap: 2 }}>
      <Typography variant="h5" component="h1">
        {translate('CHANGELOG_TITLE')}
      </Typography>

      {changelog.map(({ version, date, title, changes }) => {
        const isCurrent = version === currentVersion

        return (
          <Paper
            key={version}
            component="article"
            variant="outlined"
            sx={{ padding: 2, borderColor: isCurrent ? 'primary.main' : undefined }}
          >
            <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="h6" component="h2">
                {version}
              </Typography>
              {isCurrent && (
                <Chip size="small" color="primary" label={translate('CHANGELOG_CURRENT')} />
              )}
              <Typography variant="body2" color="textSecondary">
                {formatDate(date)}
              </Typography>
            </Stack>
            <Typography>{title}</Typography>
            <Divider sx={{ marginY: 1 }} />
            <Typography component="ul" variant="body2" sx={{ margin: 0, paddingLeft: 2.5 }}>
              {changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </Typography>
          </Paper>
        )
      })}
    </Stack>
  )
}

export default GameChangelogPage
