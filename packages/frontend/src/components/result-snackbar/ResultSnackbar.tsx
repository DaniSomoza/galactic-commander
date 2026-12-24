import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'

import { ExplorePlanetResult } from '../../hooks/useExplorePlanet'

type ResultSnackbarProps = {
  result?: ExplorePlanetResult
  onClose: () => void
}

function ResultSnackbar({ result, onClose }: ResultSnackbarProps) {
  return (
    <Snackbar
      open={!!result}
      autoHideDuration={6_000}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Alert onClose={onClose} severity={result?.severity} variant="filled">
        {result?.message}
      </Alert>
    </Snackbar>
  )
}

export default ResultSnackbar
